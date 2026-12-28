'use strict';
/*
 * 天気予報・今の気温・警報注意報・雷（すべて気象庁の公開データ。ブラウザから直接読める）
 *  - 現在地の市区町村：国土地理院の逆ジオコーダー → 気象庁の地域コード（area.json）
 *  - 天気予報：forecast/data/forecast/{府県予報区}.json
 *  - 今の気温：近くのアメダス（amedas/data/point）
 *  - 警報・注意報：warning/data/r8/{府県予報区}.json（2026年5月からの新しい形式）
 *  - 雷：雷ナウキャスト（thns）タイル。ズーム8までしか無く、中身があるのは偶数の拡大率だけ
 */
const Weather = (() => {
  const BOSAI = 'https://www.jma.go.jp/bosai';
  const qs = new URLSearchParams(location.search);
  const AREA_VER = 2;                  // 地域の求め方を変えたら上げる（保存済みの結果を作り直す）

  // 天気コード → [昼のアイコン, 夜のアイコン, 名前]（気象庁の天気予報ページの表と同じ）
  const TELOPS = {100:[100,500,'晴'],101:[101,501,'晴時々曇'],102:[102,502,'晴一時雨'],103:[102,502,'晴時々雨'],104:[104,504,'晴一時雪'],105:[104,504,'晴時々雪'],106:[102,502,'晴一時雨か雪'],107:[102,502,'晴時々雨か雪'],108:[102,502,'晴一時雨か雷雨'],110:[110,510,'晴後時々曇'],111:[110,510,'晴後曇'],112:[112,512,'晴後一時雨'],113:[112,512,'晴後時々雨'],114:[112,512,'晴後雨'],115:[115,515,'晴後一時雪'],116:[115,515,'晴後時々雪'],117:[115,515,'晴後雪'],118:[112,512,'晴後雨か雪'],119:[112,512,'晴後雨か雷雨'],120:[102,502,'晴朝夕一時雨'],121:[102,502,'晴朝の内一時雨'],122:[112,512,'晴夕方一時雨'],123:[100,500,'晴山沿い雷雨'],124:[100,500,'晴山沿い雪'],125:[112,512,'晴午後は雷雨'],126:[112,512,'晴昼頃から雨'],127:[112,512,'晴夕方から雨'],128:[112,512,'晴夜は雨'],130:[100,500,'朝の内霧後晴'],131:[100,500,'晴明け方霧'],132:[101,501,'晴朝夕曇'],140:[102,502,'晴時々雨で雷を伴う'],160:[104,504,'晴一時雪か雨'],170:[104,504,'晴時々雪か雨'],181:[115,515,'晴後雪か雨'],200:[200,200,'曇'],201:[201,601,'曇時々晴'],202:[202,202,'曇一時雨'],203:[202,202,'曇時々雨'],204:[204,204,'曇一時雪'],205:[204,204,'曇時々雪'],206:[202,202,'曇一時雨か雪'],207:[202,202,'曇時々雨か雪'],208:[202,202,'曇一時雨か雷雨'],209:[200,200,'霧'],210:[210,610,'曇後時々晴'],211:[210,610,'曇後晴'],212:[212,212,'曇後一時雨'],213:[212,212,'曇後時々雨'],214:[212,212,'曇後雨'],215:[215,215,'曇後一時雪'],216:[215,215,'曇後時々雪'],217:[215,215,'曇後雪'],218:[212,212,'曇後雨か雪'],219:[212,212,'曇後雨か雷雨'],220:[202,202,'曇朝夕一時雨'],221:[202,202,'曇朝の内一時雨'],222:[212,212,'曇夕方一時雨'],223:[201,601,'曇日中時々晴'],224:[212,212,'曇昼頃から雨'],225:[212,212,'曇夕方から雨'],226:[212,212,'曇夜は雨'],228:[215,215,'曇昼頃から雪'],229:[215,215,'曇夕方から雪'],230:[215,215,'曇夜は雪'],231:[200,200,'曇海上海岸は霧か霧雨'],240:[202,202,'曇時々雨で雷を伴う'],250:[204,204,'曇時々雪で雷を伴う'],260:[204,204,'曇一時雪か雨'],270:[204,204,'曇時々雪か雨'],281:[215,215,'曇後雪か雨'],300:[300,300,'雨'],301:[301,701,'雨時々晴'],302:[302,302,'雨時々止む'],303:[303,303,'雨時々雪'],304:[300,300,'雨か雪'],306:[300,300,'大雨'],308:[308,308,'雨で暴風を伴う'],309:[303,303,'雨一時雪'],311:[311,711,'雨後晴'],313:[313,313,'雨後曇'],314:[314,314,'雨後時々雪'],315:[314,314,'雨後雪'],316:[311,711,'雨か雪後晴'],317:[313,313,'雨か雪後曇'],320:[311,711,'朝の内雨後晴'],321:[313,313,'朝の内雨後曇'],322:[303,303,'雨朝晩一時雪'],323:[311,711,'雨昼頃から晴'],324:[311,711,'雨夕方から晴'],325:[311,711,'雨夜は晴'],326:[314,314,'雨夕方から雪'],327:[314,314,'雨夜は雪'],328:[300,300,'雨一時強く降る'],329:[300,300,'雨一時みぞれ'],340:[400,400,'雪か雨'],350:[300,300,'雨で雷を伴う'],361:[411,811,'雪か雨後晴'],371:[413,413,'雪か雨後曇'],400:[400,400,'雪'],401:[401,801,'雪時々晴'],402:[402,402,'雪時々止む'],403:[403,403,'雪時々雨'],405:[400,400,'大雪'],406:[406,406,'風雪強い'],407:[406,406,'暴風雪'],409:[403,403,'雪一時雨'],411:[411,811,'雪後晴'],413:[413,413,'雪後曇'],414:[414,414,'雪後雨'],420:[411,811,'朝の内雪後晴'],421:[413,413,'朝の内雪後曇'],422:[414,414,'雪昼頃から雨'],423:[414,414,'雪夕方から雨'],425:[400,400,'雪一時強く降る'],426:[400,400,'雪後みぞれ'],427:[400,400,'雪一時みぞれ'],450:[400,400,'雪で雷を伴う']};

  // 警報・注意報のコード → [名前, レベル]（5 = 特別警報、4 = 危険警報、3 = 警報、2 = 注意報）
  const WARN = {
    '33': ['大雨特別警報', 5], '43': ['大雨危険警報', 4], '03': ['大雨警報', 3], '10': ['大雨注意報', 2],
    '39': ['土砂災害特別警報', 5], '49': ['土砂災害危険警報', 4], '09': ['土砂災害警報', 3], '29': ['土砂災害注意報', 2],
    '38': ['高潮特別警報', 5], '48': ['高潮危険警報', 4], '08': ['高潮警報', 3], '19': ['高潮注意報', 2],
    '35': ['暴風特別警報', 5], '05': ['暴風警報', 3], '15': ['強風注意報', 2],
    '32': ['暴風雪特別警報', 5], '02': ['暴風雪警報', 3], '13': ['風雪注意報', 2],
    '36': ['大雪特別警報', 5], '06': ['大雪警報', 3], '12': ['大雪注意報', 2],
    '37': ['波浪特別警報', 5], '07': ['波浪警報', 3], '16': ['波浪注意報', 2],
    '14': ['雷注意報', 2], '17': ['融雪注意報', 2], '20': ['濃霧注意報', 2], '21': ['乾燥注意報', 2],
    '22': ['なだれ注意報', 2], '23': ['低温注意報', 2], '24': ['霜注意報', 2], '25': ['着氷注意報', 2], '26': ['着雪注意報', 2],
  };

  // 天気の画面（calm.js）へ、表示する内容が変わったことを知らせる
  const listeners = [];
  const notify = () => listeners.forEach((f) => { try { f(); } catch (e) { /* 表示側の失敗は無視 */ } });

  const getJSON = (url, opt) => fetch(url, opt || { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  });
  const ymd = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------------------------------------------------------------- 現在地の地域
  let area = store.get('wxarea', null);
  let resolving = false;

  // WX_SPLIT の境界（環）を緯度経度の配列に戻す
  function decodeRings(str) {
    return str.split(';').map((r) => {
      const a = r.split(',').map(Number);
      let x = a[0], y = a[1];
      const pts = [[x / 1000, y / 1000]];
      for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; pts.push([x / 1000, y / 1000]); }
      return pts;
    });
  }
  function inRing(lng, lat, ring) {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[i], [x2, y2] = ring[j];
      if ((y1 > lat) !== (y2 > lat) && lng < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) c = !c;
    }
    return c;
  }
  // 市区町村コード（5桁）→ 気象庁の警報の区域コード（7桁）
  function findClass20(c20s, m, lat, lng) {
    const keys = Object.keys(c20s);
    // そのまま → 政令市の区から市へ（例：14131 川崎市川崎区 → 14130、27128 大阪市中央区 → 27100）
    for (const c of [m, m.slice(0, 4) + '0', m.slice(0, 3) + '00']) {
      const cand = keys.filter((k) => k.slice(0, 5) === c);
      if (!cand.length) continue;
      if (c20s[c + '00']) return c + '00';
      if (cand.length === 1) return cand[0];
      // 1つの市町村が複数の区域に分かれている（例：横浜市北部・南部）。境界で判定し、どれにも入らなければ一番近い区域
      let best = null, bd = Infinity;
      for (const k of cand) {
        const rings = typeof WX_SPLIT !== 'undefined' && WX_SPLIT[k] ? decodeRings(WX_SPLIT[k]) : [];
        for (const r of rings) {
          if (inRing(lng, lat, r)) return k;
          for (const p of r) {
            const d = (p[0] - lng) ** 2 + (p[1] - lat) ** 2;
            if (d < bd) { bd = d; best = k; }
          }
        }
      }
      return best || cand[0];
    }
    return null;
  }

  async function resolveArea(lat, lng) {
    const [geo, areas, fcArea, amedas] = await Promise.all([
      getJSON(`https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`).catch(() => null),
      getJSON(`${BOSAI}/common/const/area.json`, {}),
      getJSON(`${BOSAI}/forecast/const/forecast_area.json`, {}),
      getJSON(`${BOSAI}/amedas/const/amedastable.json`, {}),
    ]);
    const a = { v: AREA_VER, lat, lng, at: Date.now() };
    // 気温を観測している一番近いアメダス
    const cos = Math.cos(lat * Math.PI / 180);
    let best = null, bd = Infinity;
    for (const code in amedas) {
      const s = amedas[code];
      if (!s.elems || s.elems[0] !== '1') continue;
      const d = (s.lat[0] + s.lat[1] / 60 - lat) ** 2 + ((s.lon[0] + s.lon[1] / 60 - lng) * cos) ** 2;
      if (d < bd) { bd = d; best = code; }
    }
    if (best && Math.sqrt(bd) * 111 < 40) { a.amedas = best; a.amedasName = amedas[best].kjName; }

    const muni = geo && geo.results && geo.results.muniCd;
    const c20 = muni ? findClass20(areas.class20s, String(muni).padStart(5, '0'), lat, lng) : null;
    if (c20) {
      a.class20 = c20;
      a.name = areas.class20s[c20].name;
      const c15 = areas.class20s[c20].parent;
      const c10 = areas.class15s[c15] ? areas.class15s[c15].parent : null;
      a.class10 = c10;
      a.office = c10 && areas.class10s[c10] ? areas.class10s[c10].parent : null;
      for (const off in fcArea) {
        const e = fcArea[off].find((x) => x.class10 === c10);
        if (e) { a.fcOffice = off; a.fcAmedas = e.amedas[0]; break; }
      }
    }
    return a;
  }

  async function checkArea() {
    if (!home || resolving) return;
    const moved = !area || area.v !== AREA_VER ||
      Math.abs(area.lat - home.lat) > 0.005 || Math.abs(area.lng - home.lng) > 0.005;
    const retry = area && !area.class20 && Date.now() - area.at > 60 * 60 * 1000;   // 求められなかったときは1時間後に再挑戦
    if (!moved && !retry) return;
    resolving = true;
    try {
      area = await resolveArea(home.lat, home.lng);
      store.set('wxarea', area);
      refreshAll();
    } catch (e) { /* 通信できないときは次の確認で */ }
    resolving = false;
  }

  // ---------------------------------------------------------------- 天気予報
  let fcData = null;

  function parseForecast(fc) {
    const now = new Date();
    const today = ymd(now), tomorrow = ymd(new Date(now.getTime() + 86400000));
    const days = {};
    const day = (k) => days[k] || (days[k] = { date: k, pops: [], slots: [] });
    const pick = (list, code, i) => list.find((x) => x.area.code === code) || list[i] || list[0];

    const s = fc[0].timeSeries;
    const w = pick(s[0].areas, area.class10, 0);
    const i10 = s[0].areas.indexOf(w);
    s[0].timeDefines.forEach((t, i) => {
      const d = new Date(t);
      const D = day(ymd(d));
      if (D.code == null) { D.code = w.weatherCodes[i]; D.night = d.getHours() >= 17; }
    });
    if (s[1]) {
      const p = pick(s[1].areas, area.class10, i10);
      s[1].timeDefines.forEach((t, i) => {
        const d = new Date(t);
        if (d.getTime() + 6 * 3600000 <= now.getTime() || p.pops[i] === '') return;   // 過ぎた時間帯は除く
        day(ymd(d)).pops.push(+p.pops[i]);
        day(ymd(d)).slots.push({ h: d.getHours(), pop: +p.pops[i] });
      });
    }
    if (s[2]) {
      const tp = pick(s[2].areas, area.fcAmedas, i10);
      s[2].timeDefines.forEach((t, i) => {
        const d = new Date(t), v = tp.temps[i];
        if (v === '' || v == null) return;
        if (d.getHours() === 0) day(ymd(d)).lo = v;
        else if (d.getHours() === 9) day(ymd(d)).hi = v;
      });
      // 朝の発表では、今日の最低気温の欄に最高気温と同じ値が入る（最低気温の時間が過ぎているため）
      const t0 = days[today];
      if (t0 && t0.lo != null && t0.lo === t0.hi) delete t0.lo;
    }
    // 明日の分が足りなければ週間予報で補う
    const wk = fc[1] && fc[1].timeSeries;
    if (wk) {
      const ww = pick(wk[0].areas, area.class10, 0);
      wk[0].timeDefines.forEach((t, i) => {
        const D = day(ymd(new Date(t)));
        if (D.code == null && ww.weatherCodes[i]) D.code = ww.weatherCodes[i];
        if (!D.pops.length && ww.pops && ww.pops[i] !== '' && ww.pops[i] != null) D.pops.push(+ww.pops[i]);
      });
      if (wk[1]) {
        const wt = pick(wk[1].areas, area.fcAmedas, 0);
        wk[1].timeDefines.forEach((t, i) => {
          const D = day(ymd(new Date(t)));
          if (D.date !== tomorrow) return;
          if (D.hi == null && wt.tempsMax[i] !== '') D.hi = wt.tempsMax[i];
          if (D.lo == null && wt.tempsMin[i] !== '') D.lo = wt.tempsMin[i];
        });
      }
    }
    return Object.keys(days).map(Number).filter((k) => k >= today && days[k].code).sort().slice(0, 2).map((k) => {
      const D = days[k];
      D.label = k === today ? (D.night ? '今夜' : '今日') : k === tomorrow ? '明日' : `${Math.floor(k / 100) % 100}/${k % 100}`;
      return D;
    });
  }

  // 週間予報：明後日から先の日ごとの天気・降水確率・最高／最低気温
  function parseWeek(fc) {
    const wk = fc[1] && fc[1].timeSeries;
    if (!wk) return [];
    const tomorrow = ymd(new Date(Date.now() + 86400000));
    const pick = (list, code) => list.find((x) => x.area.code === code) || list[0];
    const w = pick(wk[0].areas, area.class10);
    const t = wk[1] ? pick(wk[1].areas, area.fcAmedas) : null;
    const out = [];
    wk[0].timeDefines.forEach((s, i) => {
      const d = new Date(s);
      if (ymd(d) <= tomorrow || !w.weatherCodes[i]) return;
      const v = (a) => (a && a[i] !== '' && a[i] != null ? a[i] : null);
      out.push({ date: ymd(d), wd: d.getDay(), code: w.weatherCodes[i], pop: v(w.pops),
        hi: t ? v(t.tempsMax) : null, lo: t ? v(t.tempsMin) : null });
    });
    return out;
  }

  function renderForecast() { drawForecast(); notify(); }
  function drawForecast() {
    const el = $('wx');
    if (!settings.wx || !fcData || !area || !area.class10) { el.classList.add('hidden'); return; }
    let list;
    try { list = parseForecast(fcData); } catch (e) { el.classList.add('hidden'); return; }
    if (!list.length) { el.classList.add('hidden'); return; }
    el.innerHTML = list.map((D) => {
      const t = TELOPS[D.code] || [100, 500, ''];
      const icon = D.night && D.label === '今夜' ? t[1] : t[0];
      const pop = D.pops.length ? Math.max(...D.pops) : null;
      return `<div class="wx-day">
        <div class="wx-lbl">${D.label}<span class="wx-name">${esc(t[2])}</span></div>
        <div class="wx-row"><img class="wx-ic" alt="${esc(t[2])}" src="${BOSAI}/forecast/img/${icon}.svg">
          <div class="wx-nums">
            ${D.hi == null && D.lo == null ? '' : D.lo == null ? `<div class="wx-t"><span class="hi">${esc(D.hi)}°</span></div>` : `<div class="wx-t"><span class="hi">${D.hi != null ? esc(D.hi) + '°' : '--'}</span><span class="sep">/</span><span class="lo">${D.lo != null ? esc(D.lo) + '°' : '--'}</span></div>`}
            <div class="wx-pop">${pop != null ? '降水 ' + pop + '%' : ''}</div>
          </div></div></div>`;
    }).join('');
    el.classList.remove('hidden');
  }

  async function loadForecast() {
    if (!area || !area.fcOffice) { renderForecast(); return; }
    try { fcData = await getJSON(`${BOSAI}/forecast/data/forecast/${area.fcOffice}.json`); } catch (e) { /* 前の予報を表示し続ける */ }
    renderForecast();
  }

  // ---------------------------------------------------------------- 今の気温
  let nowTemp = null;
  function renderNow() { drawNow(); notify(); }
  function drawNow() {
    const el = $('wx-now');
    const ok = settings.wx && nowTemp != null;
    el.classList.toggle('hidden', !ok);
    if (ok) el.innerHTML = `${nowTemp.toFixed(1)}<span class="u">℃</span>`;
    if (ok) el.title = `${area.amedasName}（アメダス）`;
  }
  async function loadNow() {
    if (!area || !area.amedas) { nowTemp = null; renderNow(); return; }
    try {
      const t = (await (await fetch(`${BOSAI}/amedas/data/latest_time.txt`, { cache: 'no-cache' })).text()).trim();
      const j = new Date(new Date(t).getTime() + 9 * 3600000);   // 気象庁のファイル名・キーは日本時間
      const ds = j.getUTCFullYear() + pad(j.getUTCMonth() + 1) + pad(j.getUTCDate());
      const key = ds + pad(j.getUTCHours()) + pad(j.getUTCMinutes()) + '00';
      const data = await getJSON(`${BOSAI}/amedas/data/point/${area.amedas}/${ds}_${pad(Math.floor(j.getUTCHours() / 3) * 3)}.json`);
      // 最新の時刻に気温が無ければ、その前の値を使う
      const keys = Object.keys(data).filter((k) => k <= key).sort().reverse();
      const rec = keys.map((k) => data[k]).find((r) => r.temp && r.temp[0] != null);
      nowTemp = rec ? rec.temp[0] : null;
    } catch (e) { /* 前の値のまま */ }
    renderNow();
  }

  // ---------------------------------------------------------------- 警報・注意報
  let warnings = [];   // [{code, name, level}]
  let headlines = [];

  function renderWarn() { drawWarn(); notify(); }
  function drawWarn() {
    const el = $('warn');
    const min = settings.warn === 'warn' ? 3 : 2;
    const list = settings.warn === 'off' ? [] : warnings.filter((w) => w.level >= min);
    document.body.classList.toggle('has-warn', list.length > 0);
    el.classList.toggle('hidden', !list.length);
    if (!list.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="warn-area">${esc(area && area.name ? area.name : '現在地')}</div>` +
      list.map((w) => `<div class="wchip w${w.level}">${esc(w.name)}</div>`).join('');
  }

  async function loadWarn() {
    if (qs.has('warntest')) {
      warnings = ['03', '49', '14', '21'].map((c) => ({ code: c, name: WARN[c][0], level: WARN[c][1] })).sort((a, b) => b.level - a.level);
      headlines = ['（テスト表示）大雨による土砂災害に警戒してください。'];
      renderWarn();
      return;
    }
    if (!area || !area.office || !area.class20) { warnings = []; renderWarn(); return; }
    let data;
    try { data = await getJSON(`${BOSAI}/warning/data/r8/${area.office}.json`); } catch (e) { return; }
    const active = new Map();
    const heads = [];
    for (const r of data) {
      const items = (r.warning && r.warning.class20Items) || [];
      const it = items.find((x) => x.areaCode === area.class20);
      if (!it) continue;
      let any = false;
      for (const k of it.kinds || []) {
        if (!k.code || !WARN[k.code] || k.status === '解除' || k.status === '発表警報・注意報はなし') continue;
        active.set(k.code, { code: k.code, name: WARN[k.code][0], level: WARN[k.code][1] });
        any = true;
      }
      if (any && r.headlineText) heads.push(r.headlineText);
    }
    warnings = [...active.values()].sort((a, b) => b.level - a.level || a.code.localeCompare(b.code));
    headlines = heads;
    renderWarn();
  }
  $('warn').addEventListener('click', () => {
    if (headlines.length) toast(headlines.join(' '), 12000);
  });

  // ---------------------------------------------------------------- 雷
  const TH_NATIVE = 8;
  map.createPane('thunder');
  map.getPane('thunder').style.zIndex = 360;   // 雨雲（350）の上
  map.getPane('thunder').classList.add('leaflet-thunder-pane');
  const thCounts = new Map();
  let thBase = null, thLayer = null;

  function thLevel(r, g, b) {
    let best = 0, bd = Infinity;
    THUNDER.forEach((t, i) => {
      const d = (r - t.rgb[0]) ** 2 + (g - t.rgb[1]) ** 2 + (b - t.rgb[2]) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  const thSourceZoom = (z) => (z >= TH_NATIVE ? TH_NATIVE : Math.max(4, z % 2 === 0 ? z : z - 1));
  const thUrl = (base, z, x, y) => `${JMA}/${base}/none/${base}/surf/thns/${z}/${x}/${y}.png`;

  function renderThunderLegend() {
    let any = false;
    thCounts.forEach((n) => { if (n > 0) any = true; });
    document.body.classList.toggle('has-thunder', any && !!thLayer);
  }

  // 雨雲と同じ色が使われているので、斜めの縞模様に描き直して雨雲と見分けられるようにする
  const ThunderLayer = L.GridLayer.extend({
    createTile(coords, done) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 256;
      const zs = thSourceZoom(coords.z);
      const k = 2 ** (coords.z - zs), size = 256 / k;
      const key = `${coords.z}/${coords.x}/${coords.y}`;
      getParentTile(thUrl(this.options.base, zs, Math.floor(coords.x / k), Math.floor(coords.y / k))).then((img) => {
        const c = tile.getContext('2d');
        c.imageSmoothingEnabled = false;
        c.drawImage(img, (coords.x % k) * size, (coords.y % k) * size, size, size, 0, 0, 256, 256);
        let d;
        try { d = c.getImageData(0, 0, 256, 256); } catch (e) { done(null, tile); return; }
        const p = d.data;
        let n = 0;
        for (let i = 0; i < p.length; i += 4) {
          if (p[i + 3] < 100) { p[i + 3] = 0; continue; }
          n++;
          const px = (i >> 2) & 255, py = i >> 10;
          if ((px + py) % 12 < 6) {
            const t = THUNDER[thLevel(p[i], p[i + 1], p[i + 2])].rgb;
            p[i] = t[0]; p[i + 1] = t[1]; p[i + 2] = t[2]; p[i + 3] = 240;
          } else {
            p[i] = 30; p[i + 1] = 20; p[i + 2] = 40; p[i + 3] = 150;
          }
        }
        if (n) c.putImageData(d, 0, 0); else c.clearRect(0, 0, 256, 256);
        thCounts.set(key, n);
        renderThunderLegend();
        done(null, tile);
      }, () => done(null, tile));
      return tile;
    },
  });

  // 現在地付近（約 ±1km）の雷の活動度（0 = なし、1〜4）
  async function thunderAtHome(base) {
    if (!home) return 0;
    const { tx, ty, px, py } = tilePos(home.lat, home.lng, TH_NATIVE);
    let img;
    try { img = await loadImage(thUrl(base, TH_NATIVE, tx, ty)); } catch (e) { return 0; }
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const c = cv.getContext('2d');
    c.drawImage(img, 0, 0);
    const x0 = Math.max(0, px - 2), y0 = Math.max(0, py - 2);
    let data;
    try { data = c.getImageData(x0, y0, Math.min(256, px + 3) - x0, Math.min(256, py + 3) - y0).data; } catch (e) { return 0; }
    let lv = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] >= 100) lv = Math.max(lv, thLevel(data[i], data[i + 1], data[i + 2]) + 1);
    return lv;
  }
  let thHere = 0;
  function renderThunderHere(lv) {
    thHere = lv;
    notify();
    const el = $('rain-thunder');
    el.classList.toggle('hidden', !lv);
    if (lv) el.innerHTML = `<span class="th-sw" style="--c:${THUNDER[lv - 1].hex}"></span>${THUNDER[lv - 1].name}（雷の活動度${lv}）`;
  }

  function removeThunder() {
    if (thLayer) map.removeLayer(thLayer);
    thLayer = null; thBase = null;
    thCounts.clear();
    renderThunderLegend();
    renderThunderHere(0);
  }

  async function loadThunder() {
    if (!settings.thunder) { removeThunder(); return; }
    let base = qs.get('thundertest');
    if (!base) {
      let list;
      try { list = await getJSON(`${JMA}/targetTimes_N3.json`); } catch (e) { return; }
      const cand = list.filter((x) => x.basetime === x.validtime && x.elements.indexOf('thns') >= 0)
        .map((x) => x.basetime).sort().reverse();
      base = cand[0];
      if (!base) return;
      const t = Date.UTC(+base.slice(0, 4), +base.slice(4, 6) - 1, +base.slice(6, 8), +base.slice(8, 10), +base.slice(10, 12));
      if (Date.now() - t > 40 * 60 * 1000) { removeThunder(); return; }   // 古い情報は出さない
    }
    if (base !== thBase) {
      const old = thLayer;
      thBase = base;
      thCounts.clear();
      thLayer = new ThunderLayer({ pane: 'thunder', base, maxZoom: 18, keepBuffer: 1, updateWhenZooming: false });
      thLayer.on('tileunload', (e) => {
        thCounts.delete(`${e.coords.z}/${e.coords.x}/${e.coords.y}`);
        if (e.tile.tagName === 'CANVAS') e.tile.width = e.tile.height = 0;
      });
      if (old) thLayer.once('load', () => map.removeLayer(old));
      thLayer.addTo(map);
    }
    renderThunderHere(await thunderAtHome(base));
  }

  // ---------------------------------------------------------------- 設定
  function syncSettings() {
    $('opt-wx').checked = settings.wx;
    $('opt-warn').value = settings.warn;
    $('opt-thunder').checked = settings.thunder;
  }
  $('btn-settings').addEventListener('click', syncSettings);
  $('opt-wx').addEventListener('change', (e) => { settings.wx = e.target.checked; saveSettings(); renderForecast(); renderNow(); });
  $('opt-warn').addEventListener('change', (e) => { settings.warn = e.target.value; saveSettings(); renderWarn(); });
  $('opt-thunder').addEventListener('change', (e) => { settings.thunder = e.target.checked; saveSettings(); loadThunder(); });

  // ---------------------------------------------------------------- 定期更新
  function refreshAll() { loadForecast(); loadNow(); loadWarn(); loadThunder(); }
  function start() {
    checkArea();
    refreshAll();
    setInterval(checkArea, 60 * 1000);
    setInterval(loadForecast, 30 * 60 * 1000);
    setInterval(loadNow, 10 * 60 * 1000);
    setInterval(loadWarn, 3 * 60 * 1000);
    setInterval(loadThunder, 2 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshAll(); });
  }
  return {
    start, refreshAll,
    onChange(f) { listeners.push(f); },
    get area() { return area; },
    get nowTemp() { return nowTemp; },
    get thunderHere() { return settings.thunder ? thHere : 0; },
    // 出ている警報・注意報の一番高いレベル（設定で表示しないときは 0）
    get warnLevel() { return settings.warn === 'off' ? 0 : warnings.reduce((m, w) => Math.max(m, w.level), 0); },
    days() { try { return fcData && area && area.class10 ? parseForecast(fcData) : []; } catch (e) { return []; } },
    week() { try { return fcData && area && area.class10 ? parseWeek(fcData) : []; } catch (e) { return []; } },
    telop(code) { return TELOPS[code] || [100, 500, '']; },
    iconUrl: (n) => `${BOSAI}/forecast/img/${n}.svg`,
  };
})();
if (!CLOCK_ONLY) Weather.start();
