'use strict';
/*
 * 地震情報の表示
 *  - 検知：P2P地震情報の WebSocket（緊急地震速報〈警報〉と地震情報の発表を即時に受け取る）
 *          接続が切れていても見逃さないよう、気象庁の地震一覧も定期的に確認する
 *  - 表示：気象庁の地震情報（震度速報・震源・震度に関する情報）の震度を地図に置く
 * app.js の map / settings / $ / hm / toast / goHome / buildLegend / applyClockSize を使う。
 */
const Quake = (() => {
  const JMA_Q = 'https://www.jma.go.jp/bosai/quake/data/';
  const P2P_WS = 'wss://api.p2pquake.net/v2/ws';
  const P2P_API = 'https://api.p2pquake.net/v2/history';
  const SHOW_MS = 10 * 60 * 1000;      // 最後の発表からこの時間は地震の画面を表示する
  const EEW_MS = 3 * 60 * 1000;        // 緊急地震速報の表示時間（その後は震度の情報に切り替わる）
  const POLL_FAST = 20 * 1000;         // 地震の直後・表示中の確認間隔
  const POLL_WS_OK = 10 * 60 * 1000;   // 即時通知の接続が生きているときの確認間隔
  const POLL_WS_NG = 2 * 60 * 1000;    // 即時通知が使えないときの確認間隔
  const MAX_POINTS = 250;              // これより観測点が多いときは市区町村ごとに1点にまとめる

  // 震度の表記と色（気象庁の配色）
  const INT = {
    '1':  { rank: 1, label: '1',  bg: '#F2F2FF', fg: '#1a1a1a' },
    '2':  { rank: 2, label: '2',  bg: '#00AAFF', fg: '#ffffff' },
    '3':  { rank: 3, label: '3',  bg: '#0041FF', fg: '#ffffff' },
    '4':  { rank: 4, label: '4',  bg: '#FAE696', fg: '#1a1a1a' },
    '5-': { rank: 5, label: '5弱', bg: '#FFE600', fg: '#1a1a1a' },
    '5+': { rank: 6, label: '5強', bg: '#FF9900', fg: '#1a1a1a' },
    '6-': { rank: 7, label: '6弱', bg: '#FF2800', fg: '#ffffff' },
    '6+': { rank: 8, label: '6強', bg: '#A50021', fg: '#ffffff' },
    '7':  { rank: 9, label: '7',  bg: '#B40068', fg: '#ffffff' },
  };
  const INT_ORDER = ['1', '2', '3', '4', '5-', '5+', '6-', '6+', '7'];   // Object の数字キーは並びが変わるので順番を別に持つ
  const intOf = (s) => INT[String(s == null ? '' : s).replace(/^!/, '')] || null;
  const P2P_SCALE = { 10: '1', 20: '2', 30: '3', 40: '4', 45: '5-', 46: '5-', 50: '5+', 55: '6-', 60: '6+', 70: '7' };

  const areaByName = new Map(Object.values(QUAKE_AREAS).map(([lat, lng, name]) => [name.normalize('NFKC'), [lat, lng]]));

  const qs = new URLSearchParams(location.search);
  const TEST_INFO = qs.has('quaketest');   // 動作確認用：時間に関係なく直近の地震を表示
  const TEST_EEW = qs.has('eewtest');      // 動作確認用：直近の緊急地震速報を表示

  map.createPane('quake');
  map.getPane('quake').style.zIndex = 450;
  map.getPane('quake').style.pointerEvents = 'none';
  const layer = L.layerGroup();
  // 知らせる震度の基準（0 = 知らせない）。時計だけの画面では別の設定（clockQuake）を使う
  const KEY = CLOCK_ONLY ? 'clockQuake' : 'quake';
  const level = () => settings[KEY];
  const BACK = CLOCK_ONLY ? '時計の表示に戻る' : '雨雲の表示に戻る';

  let current = null;        // 表示中の内容 {kind:'info'|'eew', eid, rdt, until, bounds}
  const dismissed = new Set();
  let fastUntil = 0;

  // ------------------------------------------------------------ 時刻・位置
  const jst = (s) => new Date(String(s).replace(/\//g, '-').replace(' ', 'T') + (/[+Z]/.test(String(s).slice(10)) ? '' : '+09:00')).getTime();
  function parseCod(cod) {
    const m = /^([+-][\d.]+)([+-][\d.]+)([+-]\d+)?/.exec(cod || '');
    if (!m) return null;
    const depth = m[3] == null ? null : Math.abs(parseInt(m[3], 10)) / 1000;
    return { lat: parseFloat(m[1]), lng: parseFloat(m[2]), depth };
  }
  function distKm(a, b) {
    const R = 6371, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ------------------------------------------------------------ 画面
  function badge(code, cls = 'qi') {
    const it = intOf(code);
    if (!it) return '';
    return `<span class="${cls}${it.label.length > 1 ? ' wide' : ''}" style="background:${it.bg};color:${it.fg}">${it.label}</span>`;
  }

  function enter(html, cls) {
    const box = $('quake');
    box.className = 'quake ' + cls;
    box.innerHTML = html;
    document.body.classList.add('quake-mode');
    if (CLOCK_ONLY && !map.hasLayer(baseLayer)) baseLayer.addTo(map);   // 時計だけの画面では、地震のときだけ地図を出す
    $('q-close').addEventListener('click', () => { if (current) dismissed.add(current.eid); close(); });
    renderLegend();
    if (!map.hasLayer(layer)) layer.addTo(map);
    applyClockSize();
  }

  function close(stay) {
    current = null;
    layer.clearLayers();
    map.removeLayer(layer);
    $('quake').className = 'quake hidden';
    document.body.classList.remove('quake-mode');
    if (CLOCK_ONLY && map.hasLayer(baseLayer)) map.removeLayer(baseLayer);
    buildLegend();
    applyClockSize();
    if (!stay) goHome();
  }

  function renderLegend() {
    $('legend').innerHTML = '<div class="lg-title">震度</div>' +
      INT_ORDER.slice().reverse().map((k) => INT[k]).map((it) =>
        `<div class="lg-row"><span class="sw" style="background:${it.bg}"></span>${it.label}</div>`).join('');
  }

  function fit() {
    if (!current || !current.bounds) return;
    map.invalidateSize(false);   // 時計だけの画面では地図が隠れていて大きさが 0 のことがある
    const r = $('info').getBoundingClientRect();
    const side = r.width < innerWidth * 0.55;   // 情報欄が左にある（横向き）か、上にある（縦向き）か
    const lg = $('legend').getBoundingClientRect();
    map.stop();
    map.fitBounds(current.bounds, {
      paddingTopLeft: side ? [r.right + 20, 30] : [30, r.bottom + 20],
      // 凡例が右下の縦長なら右側を、iPhone のように下に横長で置かれていれば下側を空ける
      paddingBottomRight: !lg.width ? [30, 40] : lg.width > innerWidth * 0.5 ? [30, innerHeight - lg.top + 20] : [lg.width + 40, 50],
      maxZoom: current.maxZoom || 8,
    });
  }

  function epicenterMarker(lat, lng) {
    return L.marker([lat, lng], {
      pane: 'quake', interactive: false, keyboard: false, zIndexOffset: 10000,
      icon: L.divIcon({ className: '', iconSize: [40, 40], iconAnchor: [20, 20],
        html: '<svg class="epi" viewBox="0 0 40 40"><path d="M8 8L32 32M32 8L8 32"/></svg>' }),
    });
  }
  function intMarker(p) {
    const it = intOf(p.int);
    const w = it.label.length > 1 ? 32 : 22;
    return L.marker([p.lat, p.lng], {
      pane: 'quake', interactive: false, keyboard: false, zIndexOffset: it.rank * 100,
      icon: L.divIcon({ className: '', iconSize: [w, 22], iconAnchor: [w / 2, 11], html: badge(p.int) }),
    });
  }

  // ------------------------------------------------------------ 地震情報（気象庁）
  function pointsFrom(detail) {
    const obs = detail && detail.Body && detail.Body.Intensity && detail.Body.Intensity.Observation;
    if (!obs) return [];
    const pts = [];
    const byCity = new Map();
    for (const pref of obs.Pref || []) {
      for (const area of pref.Area || []) {
        if (!area.City) {   // 震度速報は地域単位
          const a = QUAKE_AREAS[area.Code];
          if (a && intOf(area.MaxInt)) pts.push({ lat: a[0], lng: a[1], int: area.MaxInt, name: area.Name, area: true });
          continue;
        }
        for (const city of area.City) {
          for (const st of city.IntensityStation || []) {
            if (!st.latlon || !intOf(st.Int)) continue;
            const p = { lat: st.latlon.lat, lng: st.latlon.lon, int: st.Int, name: st.Name };
            pts.push(p);
            const best = byCity.get(city.Code);
            if (!best || intOf(p.int).rank > intOf(best.int).rank) byCity.set(city.Code, p);
          }
        }
      }
    }
    const list = pts.length > MAX_POINTS && byCity.size ? [...byCity.values()] : pts;
    return list.sort((a, b) => intOf(a.int).rank - intOf(b.int).rank);
  }

  // 気象庁の一覧から、表示すべき地震（最新）をまとめる
  function pickEvent(list) {
    const now = Date.now();
    const groups = new Map();
    for (const e of list) {
      if (!/_VXSE5[123k]_/i.test(e.json || '')) continue;
      if (!groups.has(e.eid)) groups.set(e.eid, []);
      groups.get(e.eid).push(e);
    }
    for (const [eid, es] of groups) {   // 一覧は新しい順
      const rdt = jst(es[0].rdt);
      if (!TEST_INFO && now - rdt > SHOW_MS) continue;
      if (dismissed.has(eid)) continue;
      const withInt = es.find((e) => intOf(e.maxi) && /_VXSE5[13k]_/i.test(e.json));
      if (!withInt || intOf(withInt.maxi).rank < level()) continue;
      const hypo = es.find((e) => e.cod && /_VXSE5[23k]_/i.test(e.json));
      return { eid, rdt, intEntry: withInt, hypo, until: rdt + SHOW_MS };
    }
    return null;
  }

  async function poll() {
    if (!level()) return;
    let list;
    try {
      const res = await fetch(JMA_Q + 'list.json', { cache: 'no-cache' });
      if (!res.ok) return;
      list = await res.json();
    } catch (e) { return; }
    const ev = pickEvent(list);
    if (!ev) {
      if (current && current.kind === 'info' && Date.now() > current.until && !TEST_INFO) close();
      return;
    }
    if (current && current.kind === 'eew' && Date.now() < current.until && current.eid !== ev.eid) return;
    if (current && current.kind === 'info' && current.eid === ev.eid && current.json === ev.intEntry.json) return;
    let detail = null;
    try { detail = await (await fetch(JMA_Q + ev.intEntry.json, { cache: 'no-cache' })).json(); } catch (e) { /* 震度の詳細なしで表示 */ }
    if (!level()) return;
    showInfo(ev, detail);
  }

  function showInfo(ev, detail) {
    const e = ev.intEntry;
    const h = ev.hypo || {};
    const pos = parseCod(h.cod);
    const pts = pointsFrom(detail);
    const isPrompt = /_VXSE51_/i.test(e.json);
    const kind = isPrompt ? '震度速報' : '震源・震度情報';
    const comment = detail && detail.Body && detail.Body.Comments && detail.Body.Comments.ForecastComment
      ? detail.Body.Comments.ForecastComment.Text : '';
    const depth = !pos || pos.depth == null ? '' : pos.depth === 0 ? 'ごく浅い' : `深さ ${Math.round(pos.depth)}km`;
    const meta = [depth, h.mag && !isNaN(parseFloat(h.mag)) ? `M${h.mag}` : ''].filter(Boolean).join(' ・ ');

    // 現在地に近い観測点
    let here = '';
    if (home && pts.length) {
      let best = null, bd = Infinity;
      for (const p of pts) {
        const d = distKm(home, p);
        if (d < bd) { bd = d; best = p; }
      }
      const limit = best.area ? 40 : 25;
      if (best && bd <= limit) {
        here = `<div class="q-here">現在地付近${best.area ? 'の地域' : 'の観測点'}：${esc(best.name)} ${badge(best.int, 'qi small')}</div>`;
      }
    }

    enter(`
      <div class="q-head"><span class="q-kind">${kind}</span><span>${isNaN(jst(e.at)) ? '' : hm(jst(e.at)) + 'ごろ発生'}</span></div>
      <div class="q-main">
        ${badge(e.maxi, 'qi big')}
        <div class="q-text">
          <div class="q-label">最大震度</div>
          <div class="q-place">${esc(h.anm || e.anm || '震源は調査中')}</div>
          ${meta ? `<div class="q-meta">${meta}</div>` : ''}
        </div>
      </div>
      ${here}
      ${comment ? `<div class="q-note">${esc(comment)}</div>` : isPrompt ? '<div class="q-note">震源や各地の震度は、続けて発表される情報で詳しく表示します。</div>' : ''}
      <button id="q-close" class="btn q-close">${BACK}</button>
      <div class="q-src">気象庁の地震情報</div>`, 'info');

    layer.clearLayers();
    const latlngs = [];
    for (const p of pts) { intMarker(p).addTo(layer); latlngs.push([p.lat, p.lng]); }
    if (pos) { epicenterMarker(pos.lat, pos.lng).addTo(layer); latlngs.push([pos.lat, pos.lng]); }
    const sameView = current && current.eid === ev.eid;
    current = { kind: 'info', eid: ev.eid, json: e.json, until: ev.until,
      bounds: latlngs.length ? L.latLngBounds(latlngs).pad(0.1) : null, maxZoom: 8 };
    fastUntil = Math.max(fastUntil, ev.until);
    if (!sameView || !map.getBounds().contains(current.bounds || map.getBounds())) fit();
  }

  // ------------------------------------------------------------ 緊急地震速報（P2P地震情報）
  const seenIds = new Set();
  function onEew(m) {
    if (!level() || seenIds.has(m.id)) return;
    seenIds.add(m.id);
    const eid = m.issue && m.issue.eventId;
    if (m.cancelled) {
      if (current && current.kind === 'eew' && current.eid === eid) { close(); toast('緊急地震速報は取り消されました', 8000); }
      return;
    }
    if (dismissed.has(eid)) return;
    const eq = m.earthquake || {};
    const hy = eq.hypocenter || {};
    const areas = (m.areas || []).slice().sort((a, b) => (b.scaleFrom || 0) - (a.scaleFrom || 0));
    const top = areas.length ? P2P_SCALE[areas[0].scaleFrom] : null;
    const names = areas.map((a) => esc(a.name)).join('、');
    const origin = eq.originTime ? hm(jst(eq.originTime)) + 'ごろ発生' : '';

    enter(`
      <div class="q-head"><span class="q-kind">緊急地震速報（警報）</span><span>${origin}</span></div>
      <div class="q-alert">強い揺れに警戒してください</div>
      <div class="q-main">
        ${top ? badge(top, 'qi big') : ''}
        <div class="q-text">
          <div class="q-label">${top ? '予想される最大震度（程度以上）' : ''}</div>
          <div class="q-place">${esc(hy.name || '震源は調査中')}</div>
          ${hy.magnitude > 0 && hy.depth >= 0 ? `<div class="q-meta">深さ ${hy.depth}km ・ M${hy.magnitude}（推定）</div>` : ''}
        </div>
      </div>
      ${names ? `<div class="q-areas"><div class="q-label">強い揺れが予想される地域</div>${names}</div>` : ''}
      <button id="q-close" class="btn q-close">${BACK}</button>
      <div class="q-src">気象庁の緊急地震速報（P2P地震情報 経由）</div>`, 'eew');

    layer.clearLayers();
    const latlngs = [];
    for (const a of areas) {
      const p = areaByName.get(String(a.name).normalize('NFKC'));
      const code = P2P_SCALE[a.scaleFrom];
      if (!p || !code) continue;
      intMarker({ lat: p[0], lng: p[1], int: code }).addTo(layer);
      latlngs.push(p);
    }
    if (hy.latitude > -90 && hy.longitude > -180) {
      epicenterMarker(hy.latitude, hy.longitude).addTo(layer);
      latlngs.push([hy.latitude, hy.longitude]);
    }
    current = { kind: 'eew', eid, until: Date.now() + EEW_MS,
      bounds: latlngs.length ? L.latLngBounds(latlngs).pad(0.2) : null, maxZoom: 8 };
    fit();
    burst();
    setTimeout(() => { if (current && current.kind === 'eew' && current.eid === eid && Date.now() >= current.until) { close(); poll(); } }, EEW_MS + 500);
  }

  // ------------------------------------------------------------ 受信
  let ws = null, wsRetry = 0, wsTimer = null;
  function connect() {
    if (ws || !level() || document.visibilityState !== 'visible') return;
    try { ws = new WebSocket(P2P_WS); } catch (e) { ws = null; return reconnectLater(); }
    ws.addEventListener('open', () => { wsRetry = 0; });
    ws.addEventListener('message', (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.code === 556) onEew(m);
      else if (m.code === 551 && !(m.issue && m.issue.type === 'Foreign')) burst();
    });
    ws.addEventListener('close', () => { ws = null; reconnectLater(); });
    ws.addEventListener('error', () => { try { ws.close(); } catch (e) { /* 閉じられなくても再接続で回復 */ } });
  }
  function reconnectLater() {
    clearTimeout(wsTimer);
    if (!level()) return;
    // 同じ回線からの接続が多いと断られる（429）ので、失敗が続いたら最大5分まで間隔を空ける
    wsTimer = setTimeout(connect, Math.min(5 * 60000, 5000 * 2 ** wsRetry++));
  }
  function disconnect() {
    clearTimeout(wsTimer);
    if (ws) { const w = ws; ws = null; try { w.close(); } catch (e) { /* 無視 */ } }
  }

  // 地震の発表を受けたら、気象庁の一覧に載るまで何度か確認する
  const burstTimers = [];
  function burst() {
    fastUntil = Math.max(fastUntil, Date.now() + SHOW_MS);
    burstTimers.splice(0).forEach(clearTimeout);
    [0, 10, 25, 45, 90].forEach((s) => burstTimers.push(setTimeout(poll, s * 1000)));
  }

  let loopTimer = null;
  function loop() {
    clearTimeout(loopTimer);
    poll();
    const ms = Date.now() < fastUntil || current ? POLL_FAST : ws && ws.readyState === 1 ? POLL_WS_OK : POLL_WS_NG;
    loopTimer = setTimeout(loop, ms);
  }

  async function testEew() {
    try {
      const r = await (await fetch(`${P2P_API}?codes=556&limit=1`)).json();
      if (r[0]) { r[0].id = 'test-' + Date.now(); onEew(r[0]); }
    } catch (e) { toast('緊急地震速報の試験データを取得できませんでした'); }
  }

  function start() {
    if (!level()) return;
    connect();
    loop();
    if (TEST_EEW) testEew();
  }
  function setLevel(lv) {
    settings[KEY] = lv;
    if (!lv) { disconnect(); clearTimeout(loopTimer); if (current) close(); return; }
    connect();
    if (current && current.kind === 'info') {   // 新しい基準で表示し直す。該当がなければ元の位置へ
      close(true);
      poll().then(() => { if (!current) goHome(); });
    }
    loop();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && level()) { connect(); loop(); }
  });

  return {
    start, setLevel, fit,
    get active() { return !!current; },
  };
})();

Quake.start();
