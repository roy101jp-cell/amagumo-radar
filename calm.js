'use strict';
/*
 * 天気の画面（雨の心配がないとき）と、雨雲レーダーとの自動切り替え
 *
 *  雨の近さの判定（すべて気象庁の公開データ）
 *   - 雨：現在地で今〜1時間以内に雨（app.js の rainSoon）、または半径3km以内に雨雲（今・30分後・60分後）
 *   - 雨が近い：「今後の雨」（降水短時間予報 rasrf、1時間ごと15時間先まで）で、設定の時間内に半径5km以内で雨、
 *               または半径30km以内に雨雲がある、近くで雷、警報以上が出ている
 *   - 上のどれかが当てはまる間と、当てはまらなくなってから1時間は雨雲レーダー。それ以外は天気の画面
 *  背景：ひまわりの雲の画像（昼はカラー、夜は赤外）に海岸線を重ねる
 *
 *  app.js の map / settings / store / home / latest / rainSoon / lastLevels / tileUrl / loadImage / nearestLevel /
 *  LEVELS / toast / goHome / schedule / IDLE_RETURN_MS と、weather.js の Weather を使う。
 */
const Calm = (() => {
  const DATA = 'https://www.jma.go.jp/bosai/jmatile/data';
  const SAT = 'https://www.jma.go.jp/bosai/himawari/data/satimg';
  const HOUR = 3600 * 1000;
  const HOLD_MS = HOUR;                 // 雨の心配がなくなってから、天気の画面に戻すまで
  const MANUAL_MS = 3 * 60 * 1000;      // 手で切り替えた画面は、この時間触らなければ自動に戻す
  const qs = new URLSearchParams(location.search);
  const TEST = qs.get('calmtest');      // 動作確認用：calm / soon / rain

  const getJSON = (url) => fetch(url, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 気象庁の時刻（UTC の YYYYMMDDHHmmss）→ ms
  const parseT = (s) => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12), +s.slice(12, 14) || 0);
  const homeKey = () => (home ? home.lat.toFixed(4) + ',' + home.lng.toFixed(4) : '');

  // ---------------------------------------------------------------- 太陽（日の出・日の入り、昼か夜か）
  const RAD = Math.PI / 180;
  function solar(d) {
    const n = d.getTime() / 86400000 + 2440587.5 - 2451545.0;
    const L = (280.460 + 0.9856474 * n) % 360;
    const g = ((357.528 + 0.9856003 * n) % 360) * RAD;
    const lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
    const eps = (23.439 - 0.0000004 * n) * RAD;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    let e = L * RAD - Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    while (e > Math.PI) e -= 2 * Math.PI;
    while (e < -Math.PI) e += 2 * Math.PI;
    return { dec, eqt: e / RAD * 4 };   // 均時差（分）
  }
  function sunAltitude(d, lat, lng) {
    const { dec, eqt } = solar(d);
    const tst = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + eqt + 4 * lng;
    const ha = (tst / 4 - 180) * RAD;
    return Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(ha)) / RAD;
  }
  function sunTimes(day, lat, lng) {
    const noon = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
    const { dec, eqt } = solar(noon);
    const c = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / (Math.cos(lat * RAD) * Math.cos(dec));
    if (c > 1 || c < -1) return null;
    const H = Math.acos(c) / RAD * 4;                        // 南中から日の出・日の入りまで（分）
    const mid = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) + (720 - 4 * lng - eqt) * 60000;
    return { rise: new Date(mid - H * 60000), set: new Date(mid + H * 60000) };
  }

  // ---------------------------------------------------------------- 半径内の雨雲を調べる
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const DIRS = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
  const dir8 = (dx, dy) => DIRS[Math.round(((Math.atan2(dx, -dy) / RAD) + 360) % 360 / 45) % 8];

  // url(z, x, y) の画像で、(lat, lng) から半径 rKm 以内の雨の強さ（minLv 以上）を調べる。
  // { lv: 最大の強さ（0 = なし）, km: 一番近い雨までの距離, dir: その方角 }、画像が1枚も読めなければ null
  async function scan(url, z, lat, lng, rKm, minLv) {
    const W = 256 * 2 ** z;
    const X = (lng + 180) / 360 * W;
    const r = lat * RAD;
    const Y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * W;
    const mpp = 40075016.686 * Math.cos(r) / W;            // 1ピクセルの長さ（m）
    const R = rKm * 1000 / mpp;
    let ok = 0, max = 0, best = Infinity, bx = 0, by = 0;
    for (let ty = Math.floor((Y - R) / 256); ty <= Math.floor((Y + R) / 256); ty++) {
      for (let tx = Math.floor((X - R) / 256); tx <= Math.floor((X + R) / 256); tx++) {
        let img;
        try { img = await loadImage(url(z, tx, ty)); } catch (e) { continue; }
        ok++;
        const x0 = Math.max(0, Math.floor(X - R - tx * 256)), x1 = Math.min(256, Math.ceil(X + R - tx * 256));
        const y0 = Math.max(0, Math.floor(Y - R - ty * 256)), y1 = Math.min(256, Math.ceil(Y + R - ty * 256));
        if (x1 <= x0 || y1 <= y0) continue;
        cx.clearRect(0, 0, 256, 256);
        cx.drawImage(img, 0, 0);
        let d;
        try { d = cx.getImageData(x0, y0, x1 - x0, y1 - y0).data; } catch (e) { ok--; continue; }
        const w = x1 - x0;
        for (let k = 0; k < d.length; k += 4) {
          if (d[k + 3] < 128) continue;
          const i = (k >> 2) % w, j = Math.floor((k >> 2) / w);
          const dx = tx * 256 + x0 + i + 0.5 - X, dy = ty * 256 + y0 + j + 0.5 - Y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > R) continue;
          const lv = nearestLevel(d[k], d[k + 1], d[k + 2]);
          if (lv < minLv) continue;
          if (lv > max) max = lv;
          if (dist < best) { best = dist; bx = dx; by = dy; }
        }
      }
    }
    if (!ok) return null;
    return max ? { lv: max, km: best * mpp / 1000, dir: dir8(bx, by) } : { lv: 0, km: null, dir: '' };
  }

  // ---------------------------------------------------------------- 雨雲レーダー（今〜1時間）
  let near = null;        // { at, key, rain: 半径3km の雨の強さ, approach: 半径30km の雨 }
  async function sampleNear() {
    if (latest == null || !home) return;
    const key = homeKey();
    if (near && near.at === latest && near.key === key) return;
    const t = latest;
    const u = (valid) => (z, x, y) => tileUrl(t, valid, z, x, y);
    let rain = 0, any = false;
    for (const m of [0, 30, 60]) {
      const s = await scan(u(t + m * 60000), 8, home.lat, home.lng, 3, 2);
      if (s) { any = true; rain = Math.max(rain, s.lv); }
    }
    const approach = await scan(u(t), 6, home.lat, home.lng, 30, 2);
    if (!any && !approach) return;    // 読めなければ前の結果のまま
    near = { at: t, key, rain, approach };
  }

  // ---------------------------------------------------------------- 今後の雨（1時間ごと、15時間先まで）
  let hours = [];          // [{ t: その1時間の終わり (ms), lv: 半径5km の雨の強さ（null = 不明） }]
  let hoursKey = '', hoursAt = 0;
  async function sampleHours() {
    if (!home) return;
    if (Date.now() - hoursAt < 5 * 60 * 1000 && hoursKey.endsWith(homeKey())) return;
    hoursAt = Date.now();
    let list;
    try { list = await getJSON(`${DATA}/rasrf/targetTimes.json`); } catch (e) { return; }
    const fc = list.filter((x) => x.validtime > x.basetime && x.elements.indexOf('rasrf') >= 0);
    const newest = (m) => fc.filter((x) => x.member === m).reduce((a, x) => (x.basetime > a ? x.basetime : a), '');
    const bi = newest('immed'), bn = newest('none');
    const a = fc.filter((x) => x.member === 'immed' && x.basetime === bi);          // 1〜6時間先（30分ごとに更新）
    const lastA = a.reduce((m, x) => (x.validtime > m ? x.validtime : m), '');
    const b = fc.filter((x) => x.member === 'none' && x.basetime === bn && x.validtime > lastA);   // 7〜15時間先
    const all = a.concat(b).sort((p, q) => (p.validtime < q.validtime ? -1 : 1));
    const key = bi + bn + homeKey();
    if (key === hoursKey || !all.length) return;
    const out = [];
    for (const x of all) {
      const s = await scan((z, tx, ty) => `${DATA}/rasrf/${x.basetime}/${x.member}/${x.validtime}/surf/rasrf/${z}/${tx}/${ty}.png`,
        6, home.lat, home.lng, 5, 2);
      out.push({ t: parseT(x.validtime), lv: s ? s.lv : null });
    }
    hours = out;
    hoursKey = key;
  }

  // ---------------------------------------------------------------- 判定
  let state = null;        // 'calm' / 'hold' / 'soon' / 'rain'（null = まだ判定できていない）
  let why = null;          // 雨雲レーダーにした理由 { title, sub }
  let lastRiskAt = store.get('calmRiskAt', 0);
  let info = {};

  const hoursSetting = () => (settings.calm === 'off' ? 3 : +settings.calm);
  function fmtTime(t) {
    const d = new Date(t), now = new Date();
    const day = d.getDate() === now.getDate() ? '' : d.getDate() === new Date(now.getTime() + 86400000).getDate() ? '明日' : `${d.getDate()}日`;
    return `${day}${d.getHours()}時`;
  }
  function decide() {
    const now = Date.now();
    const H = hoursSetting();
    // 次に雨が降りそうな時刻（その1時間の始まり）
    let next = null, nextLv = 0;
    for (const h of hours) if (h.lv > 0 && h.t > now) { next = Math.max(now, h.t - HOUR); nextLv = h.lv; break; }
    const span = hours.length ? Math.floor((hours[hours.length - 1].t - now) / HOUR) : 0;
    const soonAt = next != null && next - now < H * HOUR ? next : null;
    const approach = near && near.approach && near.approach.lv > 0 ? near.approach : null;
    const lv = typeof lastLevels !== 'undefined' && lastLevels ? lastLevels : [];
    const rainNow = rainSoon || (near && near.rain > 0);
    const thunder = Weather.thunderHere > 0;
    const warn = Weather.warnLevel >= 3;
    info = { next, nextLv, span, soonAt, approach, H };

    if (TEST) {   // 動作確認用の状態
      if (TEST === 'soon') info = { next: now + 2 * HOUR, nextLv: 2, span: 15, soonAt: now + 2 * HOUR, approach: { lv: 2, km: 18, dir: '北西' }, H };
      if (TEST === 'calm') info = { next: now + 9 * HOUR, nextLv: 2, span: 15, soonAt: null, approach: null, H };
      state = TEST === 'calm' ? 'calm' : TEST;
      why = TEST === 'rain' ? { kind: 'rain', title: '弱い雨が降っています', sub: '（テスト表示）' }
        : TEST === 'soon' ? { kind: 'soon', title: soonText(info.soonAt), sub: `雨雲まで約18km（北西）` } : null;
      return;
    }
    if (!near) return;   // 雨雲レーダーをまだ読めていない

    let w = null;
    if (rainNow) {
      const start = lv.findIndex((l) => l > 0);
      w = { kind: 'rain',
        title: lv[0] > 0 ? `${LEVELS[lv[0] - 1].name}が降っています` : start > 0 ? `約${start * 5}分後に雨が降り出す予報` : '近くで雨が降っています',
        sub: '' };
    } else if (soonAt != null || approach || thunder || warn) {
      w = { kind: 'soon',
        title: soonAt != null ? soonText(soonAt) : approach ? `雨雲が近づいています` : thunder ? '近くで雷が発生しています' : '警報が出ています',
        sub: approach ? `雨雲まで約${Math.max(1, Math.round(approach.km))}km（${approach.dir}）` : '' };
    }
    if (w) { lastRiskAt = now; store.set('calmRiskAt', now); why = w; }
    state = w ? w.kind : now - lastRiskAt < HOLD_MS ? 'hold' : 'calm';
    if (state === 'calm') why = null;
  }
  function soonText(t) {
    const n = Math.round((t - Date.now()) / HOUR);
    return n < 1 ? 'まもなく雨が降り出す予報' : `約${n}時間後（${fmtTime(t)}ごろ）から雨の予報`;
  }

  // ---------------------------------------------------------------- 画面の切り替え
  let active = false;
  let manual = null, manualAt = 0;      // 手で選んだ画面（'calm' / 'radar'）
  document.addEventListener('pointerdown', () => { manualAt = Date.now(); }, { passive: true });

  const autoCalm = () => settings.calm !== 'off' && state === 'calm';
  function apply(byUser) {
    if (manual && (Date.now() - manualAt > MANUAL_MS || (manual === 'calm') === autoCalm())) manual = null;
    const on = !!home && (manual ? manual === 'calm' : autoCalm());
    if (on !== active) {
      active = on;
      document.body.classList.toggle('calm-mode', on);
      store.set('calmMode', { on, at: Date.now() });
      if (on) { loadSat(); renderPanel(); } else removeSat();
      schedule();                       // 天気の画面ではアニメーションを止める
      if (!document.body.classList.contains('quake-mode')) {
        lastTouch = 0;
        goHome(false);
      }
      if (!on && !byUser && !manual && why && state !== 'hold') {
        toast(`${why.title}。雨雲レーダーに切り替えました`, 10000);
      }
    }
    document.body.classList.toggle('calm-sat', settings.calmBg === 'sat');
    renderModeBtn();
    renderOutlook();
    if (active) { renderStatus(); fit(); }
  }

  // 現在地が、天気の欄に隠れない場所（横向きなら右側、縦向きなら下側）の真ん中に来るようにする
  function view(animate) {
    if (!home) return;
    const z = settings.calmZoom;
    const r = $('calm').getBoundingClientRect();
    const W = map.getSize().x, Hh = map.getSize().y;
    let px = W / 2, py = Hh / 2;
    // 狭い横向きでは右端にボタンと警報が縦に並ぶので、その分を除いた所の真ん中にする
    const side = window.matchMedia('(max-width: 820px)').matches ? 150 : 0;
    if (r.width && r.width < W * 0.6) px = (r.right + W - side) / 2;
    else if (r.height) py = Math.min((r.bottom + Hh) / 2, Hh - 60);
    const p = map.project([home.lat, home.lng], z).subtract([px - W / 2, py - Hh / 2]);
    map.setView(map.unproject(p, z), z, { animate });
  }
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { fit(); if (active && !document.body.classList.contains('quake-mode')) view(false); }, 400);
  });

  // ---------------------------------------------------------------- 背景：ひまわりの雲の画像
  // 全球の画像（fd、10分ごと、ズーム5まで）を使う。日本付近の画像（jp）は細かいが、範囲の外が白や黒で塗られていて、
  // 少し広く表示すると画面の端に大きな白い四角が出るため使わない。
  const pane = (name, z, cls) => {
    map.createPane(name);
    map.getPane(name).style.zIndex = z;              // 地図（200）の上、雨雲（350）の下
    map.getPane(name).classList.add('leaflet-sat-pane', cls);
  };
  pane('satfd', 250, 'leaflet-satfd-pane');
  pane('satline', 260, 'leaflet-satline-pane');
  const lineLayer = L.tileLayer('https://www.jma.go.jp/tile/jma/sat/{z}/{x}/{y}.png', {
    pane: 'satline', minNativeZoom: 2, maxNativeZoom: 6, maxZoom: 18, opacity: 0.5, keepBuffer: 1,
  });
  let satLayer = null, satKey = '', satTime = null;

  function isDay() { return home ? sunAltitude(new Date(), home.lat, home.lng) > 12 : true; }   // 朝夕はカラーの画像が暗い
  async function loadSat() {
    if (!active || settings.calmBg !== 'sat') { removeSat(); return; }
    let list;
    try { list = await getJSON(`${SAT}/targetTimes_fd.json`); } catch (e) { return; }
    const times = list.map((x) => x.basetime).sort();
    const t = qs.get('sattime') ||                    // 動作確認用：画像の時刻（UTC）
      times[times.length - 2] || times[times.length - 1];   // 一番新しいものは画像がそろっていないことがある
    if (!t || !active || settings.calmBg !== 'sat') return;
    const tb = qs.get('satband');                      // 動作確認用：color / ir
    const ir = !(tb ? tb === 'color' : isDay());       // 昼はカラー（トゥルーカラー再現）、夜は赤外
    const band = ir ? 'B13/TBB' : 'REP/ETC';
    const key = t + band;
    if (key !== satKey || !satLayer) {
      const old = satLayer;
      satKey = key;
      satTime = parseT(t);
      satLayer = L.tileLayer(`${SAT}/${t}/fd/${t}/${band}/{z}/{x}/{y}.jpg`, {
        pane: 'satfd', minNativeZoom: 3, maxNativeZoom: 5, maxZoom: 18, keepBuffer: 1, className: ir ? 'sat-ir' : 'sat-color',
        attribution: '雲の画像：<a href="https://www.jma.go.jp/bosai/map.html#contents=himawari" target="_blank" rel="noopener">気象庁（ひまわり）</a>',
      });
      if (old) satLayer.once('load', () => { if (map.hasLayer(old)) map.removeLayer(old); });
      satLayer.addTo(map);
    }
    if (!map.hasLayer(lineLayer)) lineLayer.addTo(map);
    renderSatTime();
  }
  function removeSat() {
    if (satLayer) map.removeLayer(satLayer);
    if (map.hasLayer(lineLayer)) map.removeLayer(lineLayer);
    satLayer = null; satKey = ''; satTime = null;
    renderSatTime();
  }
  function renderSatTime() {
    const el = $('sat-time');
    el.classList.toggle('hidden', !satTime);
    if (satTime) el.textContent = `雲の画像 ${hm(satTime)}`;
  }

  // ---------------------------------------------------------------- 天気の画面の中身
  const clock = $('analog').cloneNode(true);
  clock.removeAttribute('id');
  clock.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  clock.classList.add('c-analog');
  $('c-clock').appendChild(clock);

  function renderStatus() {
    const el = $('c-status');
    const H = hoursSetting();
    let kind = 'ok', title, sub;
    if (why && state !== 'calm') { kind = why.kind; title = why.title; sub = why.sub; }
    else if (state == null) { title = '雨の予報を確認しています…'; sub = ''; }
    else {
      title = `この先${H}時間、雨の心配はありません`;
      sub = info.next != null ? `${fmtTime(info.next)}ごろから雨の予報` : info.span ? `${info.span}時間先まで雨の予報はありません` : '';
    }
    el.className = 'c-status ' + kind;
    el.innerHTML = `<span class="c-st-icon"></span><span class="c-st-text"><span class="c-st-title">${esc(title)}</span>` +
      (sub ? `<span class="c-st-sub">${esc(sub)}</span>` : '') + '</span><span class="c-st-go">雨雲 ›</span>';
  }

  function tempHtml(hi, lo) {
    if (hi == null && lo == null) return '';
    if (lo == null) return `<span class="hi">${esc(hi)}°</span>`;   // 朝の発表後は今日の最低気温が無い
    return `<span class="hi">${hi != null ? esc(hi) + '°' : '--'}</span><span class="sep">/</span><span class="lo">${lo != null ? esc(lo) + '°' : '--'}</span>`;
  }
  const SLOT = { 0: '0-6時', 6: '6-12時', 12: '12-18時', 18: '18-24時' };

  function renderPanel() {
    if (!active) return;
    const a = Weather.area;
    const t = Weather.nowTemp;
    $('c-temp').innerHTML = t != null ? `${t.toFixed(1)}<span class="u">℃</span>` : '';
    $('c-place').textContent = a && a.name ? a.name + (a.amedasName ? `（気温：${a.amedasName}）` : '') : '';
    if (home) {
      const s = sunTimes(new Date(), home.lat, home.lng);
      $('c-sun').innerHTML = s ? `<span>日の出 <b>${hm(s.rise)}</b></span><span>日の入り <b>${hm(s.set)}</b></span>` : '';
    }

    const days = Weather.days();
    $('c-days').innerHTML = days.map((D) => {
      const tl = Weather.telop(D.code);
      const icon = D.night && D.label === '今夜' ? tl[1] : tl[0];
      const slots = (D.slots || []).map((s) => `<span class="c-slot"><small>${SLOT[s.h] || s.h + '時'}</small><b>${s.pop}%</b></span>`).join('');
      return `<div class="c-day"><div class="c-lbl">${D.label}<span class="c-name">${esc(tl[2])}</span></div>
        <div class="c-row"><img class="c-ic" alt="${esc(tl[2])}" src="${Weather.iconUrl(icon)}"><div class="c-t">${tempHtml(D.hi, D.lo)}</div></div>
        ${slots ? `<div class="c-slots">${slots}</div>` : ''}</div>`;
    }).join('');
    $('c-days').classList.toggle('hidden', !days.length);

    const week = Weather.week().slice(0, 5);
    $('c-week').innerHTML = week.map((D) => {
      const tl = Weather.telop(D.code);
      const d = String(D.date % 100);
      return `<div class="c-wd${D.wd === 0 ? ' sun' : D.wd === 6 ? ' sat' : ''}"><div class="c-wdn">${d}<small>（${WEEK[D.wd]}）</small></div>
        <img class="c-wic" alt="${esc(tl[2])}" src="${Weather.iconUrl(tl[0])}">
        <div class="c-wp">${D.pop != null ? D.pop + '%' : ''}</div><div class="c-wt">${tempHtml(D.hi, D.lo)}</div></div>`;
    }).join('');
    $('c-week').classList.toggle('hidden', !week.length);
    renderStatus();
    fit();
    // 予報が届いて欄の高さが変わったら、現在地が欄に隠れないよう地図を合わせ直す（操作中は動かさない）
    const h = $('calm').offsetHeight;
    if (Math.abs(h - panelH) > 16 && !lastTouch && !document.body.classList.contains('quake-mode')) view(false);
    panelH = h;
  }
  let panelH = 0;

  // 天気の欄を画面に収める。設定の大きさ（機種ごとに保存）で表示し、入りきらなければ
  // 「自動」は少しずつ縮小しながら、週間予報 → 時間ごとの降水確率 → 日の出・日の入り → 地名 の順に省く。
  // 大きさを選んだときは縮小はせず、省くだけにする。
  const SIZE = { l: 1.15, m: 1, s: 0.85, xs: 0.72 };
  const HIDE = ['no-week', 'no-slots', 'no-sun', 'no-place'];
  function fit() {
    const el = $('calm');
    if (!active || !el.offsetHeight) return;
    const fixed = SIZE[settings.calmSize];
    const steps = fixed
      ? [0, 1, 2, 3, 4].map((n) => [fixed, n])
      : [[1, 0], [0.92, 0], [0.92, 1], [0.85, 1], [0.85, 2], [0.78, 2], [0.78, 3], [0.72, 3], [0.72, 4]];
    const over = () => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
    for (let i = 0; i < steps.length; i++) {
      const z = steps[i][0], n = steps[i][1];
      for (let j = 0; j < el.children.length; j++) el.children[j].style.zoom = z === 1 ? '' : String(z);
      HIDE.forEach((c, k) => el.classList.toggle(c, k < n));
      if (!over()) break;
    }
  }

  // 雨雲の画面の「現在地付近」の欄にも、この先の見通しを1行出す
  function renderOutlook() {
    const el = $('rain-outlook');
    const lines = [];
    if (state != null && !rainSoon) {
      if (info.approach) lines.push(`雨雲まで約${Math.max(1, Math.round(info.approach.km))}km（${info.approach.dir}）`);
      if (info.soonAt != null) lines.push(soonText(info.soonAt));
      else if (info.next != null) lines.push(`${fmtTime(info.next)}ごろから雨の予報`);
      else if (info.span) lines.push(`${info.span}時間先まで雨の予報はありません`);
    }
    el.innerHTML = lines.map(esc).join('<br>');
    el.classList.toggle('hidden', !lines.length);
  }

  // 右上の切り替えボタン（雨雲 ⇔ 天気）
  const ICON_RAIN = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 2C6.8 2 2.5 5.9 2 11h9.1v7.3a1.6 1.6 0 0 1-3.2 0V17.6H6v.7a3.5 3.5 0 0 0 7 0V11H22C21.5 5.9 17.2 2 12 2z"/></svg>';
  const ICON_SUN = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.6" fill="currentColor"/><g stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8"/></g></svg>';
  function renderModeBtn() {
    const b = $('btn-mode');
    b.innerHTML = active ? `${ICON_RAIN}<span>雨雲</span>` : `${ICON_SUN}<span>天気</span>`;
    b.setAttribute('aria-label', active ? '雨雲レーダーを表示' : '天気の画面を表示');
  }
  function toggle() {
    manual = active ? 'radar' : 'calm';
    manualAt = Date.now();
    apply(true);
  }
  $('btn-mode').addEventListener('click', toggle);
  $('c-status').addEventListener('click', toggle);

  // ---------------------------------------------------------------- 設定
  function syncSettings() {
    $('opt-calm').value = settings.calm;
    $('opt-calmbg').value = settings.calmBg;
    $('opt-calmsize').value = settings.calmSize;
  }
  $('btn-settings').addEventListener('click', syncSettings);
  $('opt-calm').addEventListener('change', (e) => {
    settings.calm = e.target.value; saveSettings(); manual = null; decide(); apply(true);
  });
  $('opt-calmbg').addEventListener('change', (e) => {
    settings.calmBg = e.target.value; saveSettings(); loadSat(); apply(true);
  });
  $('opt-calmsize').addEventListener('change', (e) => {
    settings.calmSize = e.target.value; saveSettings(); fit();
    if (active && !document.body.classList.contains('quake-mode')) view(true);
    panelH = $('calm').offsetHeight;
  });

  // ---------------------------------------------------------------- 定期処理
  let busy = false, again = false;
  async function refresh() {
    if (busy) { again = true; return; }   // 読み込み中に新しい雨雲が来たら、終わってからもう一度
    busy = true;
    try {
      do {
        again = false;
        await sampleNear();
        decide();
        apply();
        await sampleHours();
      } while (again);
    } finally { busy = false; }
    decide();
    apply();
    if (active) renderPanel();
  }
  function start() {
    // 前回が天気の画面で、それから時間がたっていなければ、雨雲の画面を一瞬出さずに天気の画面から始める
    const saved = store.get('calmMode', null);
    if (!TEST && saved && saved.on && settings.calm !== 'off' && Date.now() - saved.at < 30 * 60 * 1000 && Date.now() - lastRiskAt > HOLD_MS) {
      state = 'calm';
      apply(true);
    }
    renderModeBtn();
    Weather.onChange(() => { decide(); apply(); if (active) renderPanel(); });
    refresh();
    setInterval(refresh, 30 * 1000);                     // 雨雲は5分ごと、今後の雨は30分ごとに新しくなる（変わったときだけ読み直す）
    setInterval(() => { if (active) loadSat(); }, 10 * 60 * 1000);
    setInterval(() => { apply(); }, 10 * 1000);          // 手で切り替えた画面を自動に戻す
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { hoursAt = 0; refresh(); } });
  }

  return {
    start, view, refresh,
    recheck() { decide(); apply(); },
    get active() { return active; },
    get alert() { return state === 'rain' || state === 'soon'; },   // 雨が近い（雨雲の画面の時計を小さくする）
    get debug() { return { state, near, hours, info, manual, lastRiskAt }; },
  };
})();
if (!CLOCK_ONLY) Calm.start();
