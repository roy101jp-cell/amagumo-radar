'use strict';
/*
 * 壁掛け用 雨雲レーダー
 *  - 雨雲：気象庁 高解像度降水ナウキャスト（hrpns）タイル
 *  - 地図：国土地理院 淡色地図
 *
 * 気象庁の時刻一覧 JSON は CORS 非対応のため、タイル画像（CORS 許可あり）を
 * 試し読みして最新の観測時刻を判定する。
 */

// ---------------------------------------------------------------- 定数
const APP_VERSION = '20261228-105610';         // 公開のたびに bump-version.py で更新する（version.json と同じ値）
const JMA = 'https://www.jma.go.jp/bosai/jmatile/data/nowc';
const STEP = 5 * 60 * 1000;          // 5分
const PAST = 12;                     // 過去 60分
const FUTURE = 12;                   // 予報 60分
const RAIN_MAX_NATIVE_ZOOM = 10;
const PROBE_TILE = { z: 4, x: 14, y: 6 };   // 位置が未設定のときの存在確認用（関東付近）
const DEFAULT_HOME = { lat: 35.681, lng: 139.767, source: 'default' }; // 東京駅
const IDLE_RETURN_MS = 60 * 1000;    // 操作後この時間で元の表示に戻す
const STALE_MS = 25 * 60 * 1000;     // 観測がこれより古ければ警告
const NIGHT_FROM = 22, NIGHT_TO = 6;
const MAX_RETRY = 6;                 // 画像の読み込み失敗時の再試行回数
const RETRY_MS = 15 * 1000;          // 再試行の間隔（15秒、30秒、45秒…と延ばす）

// 気象庁の降水強度の色（タイルのパレットと一致）
const LEVELS = [
  { rgb: [242, 242, 255], hex: '#F2F2FF', range: '1未満',  name: 'ごく弱い雨' },
  { rgb: [160, 210, 255], hex: '#A0D2FF', range: '1〜5',   name: '弱い雨' },
  { rgb: [33, 140, 255],  hex: '#218CFF', range: '5〜10',  name: '雨' },
  { rgb: [0, 65, 255],    hex: '#0041FF', range: '10〜20', name: 'やや強い雨' },
  { rgb: [250, 245, 0],   hex: '#FAF500', range: '20〜30', name: '強い雨' },
  { rgb: [255, 153, 0],   hex: '#FF9900', range: '30〜50', name: '激しい雨' },
  { rgb: [255, 40, 0],    hex: '#FF2800', range: '50〜80', name: '非常に激しい雨' },
  { rgb: [180, 0, 104],   hex: '#B40068', range: '80以上', name: '猛烈な雨' },
];
// 雷ナウキャストの活動度 1〜4 の色（タイルの色）。地図には縞模様に描き直して雨雲と見分ける
const THUNDER = [
  { rgb: [250, 245, 0], hex: '#FAF500', name: '雷の可能性あり' },
  { rgb: [255, 153, 0], hex: '#FF9900', name: '雷あり' },
  { rgb: [255, 40, 0],  hex: '#FF2800', name: 'やや激しい雷' },
  { rgb: [180, 0, 104], hex: '#B40068', name: '激しい雷' },
];

// ---------------------------------------------------------------- 保存
const store = {
  get(key, def) {
    try { const v = localStorage.getItem('amagumo.' + key); return v == null ? def : JSON.parse(v); }
    catch (e) { return def; }
  },
  set(key, val) {
    try { localStorage.setItem('amagumo.' + key, JSON.stringify(val)); } catch (e) { /* 保存できなくても動作は継続 */ }
  },
};
// quake：地震の画面に切り替える最大震度（0 = 表示しない、1〜3）
// mapColor：地図の色の濃さ（0 = 白黒、1 = 元の色）。道路の緑や海の水色で雨雲が見えにくくならないよう、標準は薄めにする
// wx：天気予報と気温を出す ／ warn：警報・注意報（all = 注意報も、warn = 警報以上、off = 出さない） ／ thunder：雷を出す
// calm：雨の何時間前に雨雲レーダーへ切り替えるか（'1'・'3'・'6'、'off' = いつも雨雲レーダー）。それ以外は天気の画面
// calmBg：天気の画面の背景（sat = ひまわりの雲の画像、map = 地図） ／ calmZoom：天気の画面の地図の拡大率
// calmSize：天気の画面の欄の大きさ（auto = 画面に合わせる、l / m / s / xs）
// mode：画面（radar = 雨雲レーダーと天気、clock = 時計だけ） ／ clockQuake：時計だけの画面でも地震を知らせる最大震度（0 = 知らせない）
const settings = Object.assign({ mode: 'radar', animate: false, nightDim: true, opacity: 0.75, zoom: 9, mapColor: 0.15, quake: 3,
  wx: true, warn: 'all', thunder: true, calm: '3', calmBg: 'sat', calmZoom: 6, calmSize: 'auto', clockQuake: 0 }, store.get('settings', {}));
// ui：画面の部品ごとの表示（normal = 標準、mini = 小さく、clock = 時計だけ、hidden = 隠す）
//     〜-a：部品の透かし具合（'0' = なし、'1' = 少し、'2' = 半分、'3' = 多め）
settings.ui = Object.assign({ info: 'normal', timeline: 'normal', legend: 'normal', 'info-a': '0', 'timeline-a': '0', 'legend-a': '0' }, settings.ui);
const saveSettings = () => store.set('settings', settings);
// 時計だけの画面：天気・気温・雨雲の情報も地図も取りに行かず、時計だけを真ん中に出す（地震は設定で知らせるかを選ぶ）
const CLOCK_ONLY = settings.mode === 'clock';
let home = store.get('home', null);

// ---------------------------------------------------------------- ユーティリティ
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

function jmaTime(t) {
  const d = new Date(t);
  return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) +
         pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00';
}
function hm(t) { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function tileUrl(base, valid, z, x, y) {
  return `${JMA}/${jmaTime(base)}/none/${jmaTime(valid)}/surf/hrpns/${z}/${x}/${y}.png`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('load failed'));
    img.src = src;
  });
}
const exists = (src) => loadImage(src).then(() => true, () => false);

let toastTimer = null;
function toast(msg, ms = 4000) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
}

// ---------------------------------------------------------------- 地図
const map = L.map('map', {
  zoomControl: false,
  minZoom: 5,
  maxZoom: 13,
  zoomSnap: 1,
  fadeAnimation: false,   // タイルのフェードイン途中で透明のまま残るのを防ぐ
  attributionControl: true,
});
map.attributionControl.setPrefix(false);
const baseLayer = L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
  minZoom: 5,
  maxZoom: 18,
  attribution: '地図：<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>',
});
if (!CLOCK_ONLY) baseLayer.addTo(map);
// 雨雲は別の層（rain）にあるので、地図の層だけ色を抜く
function applyMapColor() {
  map.getPane('tilePane').style.filter = `grayscale(${(1 - settings.mapColor).toFixed(2)})`;
}
applyMapColor();
map.attributionControl.addAttribution('雨雲：<a href="https://www.jma.go.jp/bosai/nowc/" target="_blank" rel="noopener">気象庁</a>');
map.createPane('rain');
map.getPane('rain').style.zIndex = 350;
map.getPane('rain').classList.add('leaflet-rain-pane');

const hereMarker = L.marker([0, 0], {
  icon: L.divIcon({ className: '', html: '<div class="here"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }),
  interactive: false,
  keyboard: false,
});

// 現在地のマークは普段は点灯。地図が動いている間だけ点滅し、止まったらその回の点滅が終わった時点で点灯に戻る
let moving = false;
const hereEl = () => { const m = hereMarker.getElement(); return m && m.querySelector('.here'); };
map.on('movestart zoomstart', () => {
  moving = true;
  const el = hereEl();
  if (el) el.classList.add('pulse');
});
map.on('moveend', () => {
  moving = false;
  const el = hereEl();
  if (!el || !el.classList.contains('pulse')) return;
  const stop = () => { if (!moving) el.classList.remove('pulse'); };
  el.addEventListener('animationiteration', stop, { once: true });
  setTimeout(stop, 1700);   // 念のため（アニメーションの通知が来ないときも点灯に戻す）
});

function setHome(lat, lng, source) {
  home = { lat, lng, source };
  store.set('home', home);
  hereMarker.setLatLng([lat, lng]);
  if (!map.hasLayer(hereMarker)) hereMarker.addTo(map);
  renderHomeInfo();
  sampleRain();
}
function goHome(animate = true) {
  if (!home) return;
  if (typeof Calm !== 'undefined' && Calm.active) { Calm.view(animate); return; }   // 天気の画面では雲の画像を広く見せる
  map.setView([home.lat, home.lng], settings.zoom, { animate });
}

function locate(manual) {
  if (!navigator.geolocation) {
    if (manual) toast('この端末では位置情報を使えません');
    return;
  }
  if (manual) toast('現在地を取得しています…', 8000);
  navigator.geolocation.getCurrentPosition(
    (p) => {
      setHome(p.coords.latitude, p.coords.longitude, 'gps');
      goHome();
      if (manual) toast('現在地を更新しました');
    },
    (err) => {
      const reason = err.code === 1 ? '位置情報の利用が許可されていません' : '位置情報を取得できませんでした';
      if (!home || home.source === 'default') {
        setHome(DEFAULT_HOME.lat, DEFAULT_HOME.lng, 'default');
        goHome(false);
        toast(reason + '。設定の「地図の中心を基準にする」で場所を指定できます', 9000);
      } else if (manual) {
        toast(reason);
      }
    },
    { enableHighAccuracy: false, timeout: 20000, maximumAge: 30 * 60 * 1000 }
  );
}

// 操作されたら、しばらくして基準の表示に戻る
let lastTouch = 0;
['pointerdown', 'wheel', 'touchstart'].forEach((ev) =>
  $('map').addEventListener(ev, () => { lastTouch = Date.now(); }, { passive: true }));
setInterval(() => {
  if (lastTouch && Date.now() - lastTouch > IDLE_RETURN_MS && $('settings').classList.contains('hidden')) {
    lastTouch = 0;
    if (document.body.classList.contains('quake-mode')) Quake.fit(); else goHome();
  }
}, 5000);

// ---------------------------------------------------------------- 雨雲フレーム
let latest = null;            // 最新の観測時刻 (ms)
let frames = [];              // {base, valid, offset, key, entry}
const layerCache = new Map(); // key -> {layer, loaded}
let cur = -1;
let shownKey = null;

// 元画像が無い拡大率では、元画像の該当部分を切り出して 256px のキャンバスに描き、常に等倍で表示する。
// （Leaflet 標準のように CSS で何倍にも引き伸ばすと、iPad の Safari では描画上限を超えて消えることがある）
const parentCache = new Map();
function getParentTile(src) {
  let p = parentCache.get(src);
  if (!p) {
    p = loadImage(src);
    p.catch(() => parentCache.delete(src));
    parentCache.set(src, p);
    if (parentCache.size > 48) parentCache.delete(parentCache.keys().next().value);
  }
  return p;
}

// 気象庁の雨雲画像に中身があるのは偶数の拡大率（4・6・8・10）だけ。
// 奇数の拡大率は雨があっても空の透明画像が返るので、1つ下の偶数の拡大率から描く。
function sourceZoom(z) {
  if (z >= RAIN_MAX_NATIVE_ZOOM) return RAIN_MAX_NATIVE_ZOOM;
  return Math.max(4, z % 2 === 0 ? z : z - 1);
}

const RainLayer = L.TileLayer.extend({
  createTile(coords, done) {
    const zn = sourceZoom(coords.z);
    if (coords.z === zn) return L.TileLayer.prototype.createTile.call(this, coords, done);
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    tile.setAttribute('role', 'presentation');
    const k = 2 ** (coords.z - zn);
    const size = 256 / k;
    const src = L.Util.template(this._url, { z: zn, x: Math.floor(coords.x / k), y: Math.floor(coords.y / k) });
    let reported = false;
    const finish = () => { if (!reported) { reported = true; done(null, tile); } };
    const draw = (attempt) => getParentTile(attempt ? `${src}?retry=${attempt}_${Date.now()}` : src).then((img) => {
      const c = tile.getContext('2d');
      c.imageSmoothingEnabled = false;   // 雨域の境界をぼかさない
      c.clearRect(0, 0, 256, 256);
      c.drawImage(img, (coords.x % k) * size, (coords.y % k) * size, size, size, 0, 0, 256, 256);
      finish();
    }, () => {
      finish();                          // まだ配信されていない等。空のまま表示し、少し待って読み直す
      if (attempt < MAX_RETRY) {
        setTimeout(() => { if (tile.width && this._map) draw(attempt + 1); }, RETRY_MS * (attempt + 1));
      }
    });
    draw(0);
    return tile;
  },
});

// 通常タイル（ズーム10以下）の読み込み失敗も、少し待って読み直す。
// 気象庁の画像は観測時刻の直後だと拡大率ごとに順次公開されるため、最初の読み込みが失敗することがある。
function retryTile(layer, tile, coords) {
  const n = (tile._retry || 0) + 1;
  if (n > MAX_RETRY || tile.tagName !== 'IMG') return;
  tile._retry = n;
  setTimeout(() => {
    if (!layer._map || !tile.parentNode) return;   // 拡大・縮小などで外されたタイルは不要
    tile.src = layer.getTileUrl(coords) + `?retry=${n}_${Date.now()}`;
  }, RETRY_MS * n);
}

function makeLayer(base, valid) {
  const url = `${JMA}/${jmaTime(base)}/none/${jmaTime(valid)}/surf/hrpns/{z}/{x}/{y}.png`;
  const layer = new RainLayer(url, {
    pane: 'rain',
    opacity: 0,
    maxZoom: 18,
    crossOrigin: 'anonymous',
    keepBuffer: 1,
    updateWhenZooming: false,
  });
  const entry = { layer, loaded: false };
  layer.on('loading', () => { entry.loaded = false; });
  layer.on('load', () => { entry.loaded = true; });
  layer.on('tileerror', (e) => retryTile(layer, e.tile, e.coords));
  // 外したキャンバスのメモリをすぐ解放する（iOS はキャンバス用メモリの上限が厳しい）
  layer.on('tileunload', (e) => { if (e.tile.tagName === 'CANVAS') e.tile.width = e.tile.height = 0; });
  layer.addTo(map);
  return entry;
}

function buildFrames(t) {
  const list = [];
  for (let i = PAST; i >= 1; i--) list.push({ base: t - i * STEP, valid: t - i * STEP, offset: -i * 5 });
  list.push({ base: t, valid: t, offset: 0 });
  for (let i = 1; i <= FUTURE; i++) list.push({ base: t, valid: t + i * STEP, offset: i * 5 });

  const keep = new Set();
  for (const f of list) {
    f.key = f.base + '_' + f.valid;
    keep.add(f.key);
    f.entry = layerCache.get(f.key) || null;   // 画像の読み込みは必要になってから
  }
  // 新しい「現在」の読み込みが終わるまで古い表示を残すため、削除は少し遅らせる
  const stale = [...layerCache.keys()].filter((k) => !keep.has(k));
  setTimeout(() => {
    for (const k of stale) {
      if (k === shownKey) continue;
      const e = layerCache.get(k);
      if (e && !keep.has(k)) { map.removeLayer(e.layer); layerCache.delete(k); }
    }
  }, 15000);
  frames = list;
  if (settings.animate) ensureAll(); else ensureLayer(frames[nowIndex()]);
  buildTrack();
}

const nowIndex = () => PAST;

function ensureLayer(f) {
  if (!f.entry) {
    f.entry = layerCache.get(f.key) || makeLayer(f.base, f.valid);
    layerCache.set(f.key, f.entry);
  }
  return f.entry;
}
const ensureAll = () => frames.forEach(ensureLayer);

function show(i) {
  const f = frames[i];
  if (!f) return;
  if (shownKey && shownKey !== f.key) {
    const prev = layerCache.get(shownKey);
    if (prev) prev.layer.setOpacity(0);
  }
  ensureLayer(f).layer.setOpacity(settings.opacity);
  document.body.classList.toggle('frame-not-now', f.offset !== 0);   // 雷は「現在」のコマでだけ出す
  shownKey = f.key;
  cur = i;
  renderTimeline();
}

let animTimer = null;
function schedule() {
  clearTimeout(animTimer);
  if (!frames.length) return;
  // 天気の画面では動かさず、現在の雨雲だけを出す
  if (!settings.animate || document.body.classList.contains('calm-mode')) { show(nowIndex()); renderPlay(); return; }
  ensureAll();
  const f = frames[cur];
  const delay = !f ? 0 : cur === frames.length - 1 ? 2500 : f.offset === 0 ? 2000 : 450;
  animTimer = setTimeout(() => {
    let n = cur;
    for (let k = 0; k < frames.length; k++) {
      n = (n + 1) % frames.length;
      if ((frames[n].entry && frames[n].entry.loaded) || frames[n].offset === 0) break;  // 読み込み中のコマは飛ばす
    }
    show(n);
    schedule();
  }, delay);
  renderPlay();
}

// ---------------------------------------------------------------- 最新時刻の判定と更新
async function available(t, useHome = true) {
  // 画像は粗い拡大率から順に公開されるので、最後に公開される「ズーム10・現在地」の画像で確かめる
  let { z, x, y } = PROBE_TILE;
  if (home && useHome) {
    const p = tilePos(home.lat, home.lng, RAIN_MAX_NATIVE_ZOOM);
    z = RAIN_MAX_NATIVE_ZOOM; x = p.tx; y = p.ty;
  }
  const bust = '?_=' + Date.now();
  const [a, b] = await Promise.all([
    exists(tileUrl(t, t, z, x, y) + bust),
    exists(tileUrl(t, t + FUTURE * STEP, z, x, y) + bust),
  ]);
  return a && b;
}

async function findLatest(prev, useHome = true) {
  const start = Math.floor(Date.now() / STEP) * STEP;
  for (let k = 0; k < 24; k++) {
    const t = start - k * STEP;
    if (prev != null && t <= prev) return prev;
    if (await available(t, useHome)) return t;
  }
  // 現在地が気象庁の配信範囲外などで見つからないときは、関東付近の広域画像で判定し直す
  if (prev == null && useHome && home) return findLatest(prev, false);
  return prev;
}

// 気象庁の画像は、観測時刻ごとに拡大率別・予報時間別に数十秒かけて順次公開される。
// 公開前に取りに行くと 404 が返り、しかもその 404 はブラウザに長期間キャッシュされる
// （古い Last-Modified 付き・Cache-Control なし）ため、その画像がずっと表示されなくなる。
// そこで新しい観測を見つけても、全部そろうまで少し待ってから切り替える。
const GRACE_MS = 55 * 1000;
let pending = null;

let updating = false;
async function update() {
  if (updating) return;
  updating = true;
  try {
    const t = await findLatest(latest);
    if (t != null && t !== latest) {
      const first = latest == null;
      if (!first) {
        if (!pending || pending.t !== t) { pending = { t, at: Date.now() }; return; }
        if (Date.now() - pending.at < GRACE_MS) return;
      }
      pending = null;
      latest = t;
      buildFrames(t);
      if (first || !settings.animate) show(nowIndex());
      else if (cur >= frames.length) show(nowIndex());
      schedule();
      sampleRain();
      if (typeof Calm !== 'undefined') Calm.refresh();
    }
  } finally {
    updating = false;
    renderObs();
  }
}

function renderObs() {
  const el = $('obs');
  if (latest == null) {
    el.textContent = '通信できません';
    el.classList.add('warn');
    return;
  }
  const stale = Date.now() - latest > STALE_MS;
  el.textContent = hm(latest) + ' 観測' + (stale ? '（更新が止まっています）' : '');
  el.classList.toggle('warn', stale);
}

// ---------------------------------------------------------------- 現在地の雨量
const canvas = document.createElement('canvas');
canvas.width = canvas.height = 256;
const ctx = canvas.getContext('2d', { willReadFrequently: true });

function nearestLevel(r, g, b) {
  let best = 0, bestD = Infinity;
  LEVELS.forEach((lv, i) => {
    const d = (r - lv.rgb[0]) ** 2 + (g - lv.rgb[1]) ** 2 + (b - lv.rgb[2]) ** 2;
    if (d < bestD) { bestD = d; best = i + 1; }
  });
  return best;
}

function tilePos(lat, lng, z) {
  const n = 2 ** z;
  const x = (lng + 180) / 360 * n;
  const r = lat * Math.PI / 180;
  const y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
  const tx = Math.floor(x), ty = Math.floor(y);
  return { tx, ty, px: Math.floor((x - tx) * 256), py: Math.floor((y - ty) * 256) };
}

// 現在地付近（約 ±300m）の最大強度。0 = 雨なし、1〜8 = LEVELS、null = 取得失敗
async function levelAt(base, valid, lat, lng, attempt) {
  const z = RAIN_MAX_NATIVE_ZOOM;
  const { tx, ty, px, py } = tilePos(lat, lng, z);
  let img;
  const bust = attempt ? `?retry=${attempt}_${Date.now()}` : '';
  try { img = await loadImage(tileUrl(base, valid, z, tx, ty) + bust); } catch (e) { return null; }
  ctx.clearRect(0, 0, 256, 256);
  ctx.drawImage(img, 0, 0);
  const R = 2;
  const x0 = Math.max(0, px - R), y0 = Math.max(0, py - R);
  const w = Math.min(256, px + R + 1) - x0, h = Math.min(256, py + R + 1) - y0;
  let data;
  try { data = ctx.getImageData(x0, y0, w, h).data; } catch (e) { return null; }
  let max = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    max = Math.max(max, nearestLevel(data[i], data[i + 1], data[i + 2]));
  }
  return max;
}

let sampling = 0;
let sampleTimer = null;
async function sampleRain(attempt = 0) {
  if (latest == null || !home) return;
  clearTimeout(sampleTimer);
  const token = ++sampling;
  const t = latest;
  const jobs = [];
  for (let i = 0; i <= FUTURE; i++) jobs.push(levelAt(t, t + i * STEP, home.lat, home.lng, attempt));
  const levels = [];
  for (const j of jobs) levels.push(await j);
  if (token !== sampling) return;
  renderRain(levels);
  // 一部の画像がまだ配信されていなかったら、少し待って読み直す
  if (levels.some((l) => l == null) && attempt < MAX_RETRY) {
    sampleTimer = setTimeout(() => sampleRain(attempt + 1), RETRY_MS);
  }
}

function renderRain(levels) {
  const now = levels[0];
  const dot = $('rain-dot');
  let title, sub = '', fc;

  if (now == null) {
    title = '雨量を取得できません';
    fc = '';
    dot.style.background = '';
  } else if (now > 0) {
    const lv = LEVELS[now - 1];
    title = lv.name;
    sub = lv.range + ' mm/h';
    dot.style.background = lv.hex;
    const stop = levels.findIndex((l, i) => i > 0 && l === 0);
    if (stop > 0) {
      const again = levels.findIndex((l, i) => i > stop && l > 0);
      fc = `約${stop * 5}分後にやむ見込み` +
           (again > 0 ? `<br><span class="muted">約${again * 5}分後に再び降る予報</span>` : '');
    } else {
      fc = 'この先1時間は降り続く見込み';
    }
  } else {
    title = '雨は降っていません';
    dot.style.background = '';
    const start = levels.findIndex((l, i) => i > 0 && l > 0);
    if (start > 0) {
      const peak = Math.max(...levels.filter((l) => l != null));
      fc = `<strong>約${start * 5}分後</strong>に雨が降り出す予報` +
           `<br><span class="muted">最大 ${LEVELS[peak - 1].name}（${LEVELS[peak - 1].range} mm/h）</span>`;
    } else {
      fc = 'この先1時間、雨の予報はありません';
    }
  }
  // 今降っている、または1時間以内に降る予報なら、時計を小さくして雨の情報と地図を見やすくする
  rainSoon = levels.some((l) => l > 0);
  lastLevels = levels;
  applyClockSize();
  if (typeof Calm !== 'undefined') Calm.recheck();

  $('rain-title').textContent = title;
  $('rain-sub').textContent = sub;
  $('rain-forecast').innerHTML = fc;

  const strip = $('strip');
  strip.innerHTML = '';
  levels.forEach((l, i) => {
    const c = document.createElement('div');
    if (l) c.style.background = LEVELS[l - 1].hex;
    if (i === 0) c.className = 'first';
    c.title = (i === 0 ? '今' : `+${i * 5}分`) + '：' + (l == null ? '不明' : l ? LEVELS[l - 1].name : '雨なし');
    strip.appendChild(c);
  });
}

// ---------------------------------------------------------------- 表示部品
function buildTrack() {
  const track = $('tl-track');
  track.innerHTML = '';
  frames.forEach((f) => {
    const d = document.createElement('div');
    if (f.offset > 0) d.className = 'future';
    if (f.offset === 0) d.className = 'now';
    track.appendChild(d);
  });
}

function renderTimeline() {
  const f = frames[cur];
  if (!f) return;
  $('tl-time').textContent = hm(f.valid);
  const tag = $('tl-tag');
  if (f.offset === 0) { tag.textContent = '現在'; tag.className = 'tag now'; }
  else if (f.offset < 0) { tag.textContent = `${-f.offset}分前`; tag.className = 'tag'; }
  else { tag.textContent = `予報 +${f.offset}分`; tag.className = 'tag future'; }
  [...$('tl-track').children].forEach((el, i) => el.classList.toggle('active', i === cur));
}

function renderPlay() {
  $('btn-play').textContent = settings.animate ? '❚❚' : '▶';
  $('tl-track').classList.toggle('hidden', !settings.animate);
  $('timeline').classList.toggle('compact', !settings.animate);
}

function buildLegend() {
  const el = $('legend');
  el.innerHTML = '<div class="lg-title">mm/h</div>' +
    LEVELS.slice().reverse().map((lv) =>
      `<div class="lg-row"><span class="sw" style="background:${lv.hex}"></span>${lv.range}</div>`).join('') +
    // 雷（どこかで雷が出ているときだけ表示）
    '<div class="lg-th"><div class="lg-title">雷</div>' +
    THUNDER.slice().reverse().map((t) =>
      `<div class="lg-row"><span class="sw th-sw" style="--c:${t.hex}"></span>${t.name}</div>`).join('') + '</div>';
}

// ---------------------------------------------------------------- アナログ時計
const SVG_NS = 'http://www.w3.org/2000/svg';
function buildClockFace() {
  const ticks = $('ticks'), nums = $('nums');
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    const a = i * 6 * Math.PI / 180;
    const r1 = major ? 80 : 86, r2 = 91;
    const l = document.createElementNS(SVG_NS, 'line');
    l.setAttribute('x1', (Math.sin(a) * r1).toFixed(2));
    l.setAttribute('y1', (-Math.cos(a) * r1).toFixed(2));
    l.setAttribute('x2', (Math.sin(a) * r2).toFixed(2));
    l.setAttribute('y2', (-Math.cos(a) * r2).toFixed(2));
    l.setAttribute('class', 'tick ' + (major ? 'major' : 'minor'));
    ticks.appendChild(l);
  }
  for (let h = 1; h <= 12; h++) {
    const a = h * 30 * Math.PI / 180;
    const t = document.createElementNS(SVG_NS, 'text');
    t.setAttribute('x', (Math.sin(a) * 66).toFixed(2));
    t.setAttribute('y', (-Math.cos(a) * 66).toFixed(2));
    t.textContent = h;
    nums.appendChild(t);
  }
}

// 時計を小さくする条件：雨が近い、または画面を触ってから IDLE_RETURN_MS 以内（設定画面を開いている間も）
let rainSoon = false;
let lastLevels = null;   // 現在地の雨の強さ（今〜60分後、5分ごと）。天気の画面の切り替えにも使う
let clockTouchUntil = 0;
function applyClockSize() {
  if (!$('settings').classList.contains('hidden')) clockTouchUntil = Date.now() + IDLE_RETURN_MS;
  const quake = document.body.classList.contains('quake-mode');
  const mini = (settings.ui.info === 'mini' || settings.ui.info === 'clock') && !quake;
  const alert = typeof Calm !== 'undefined' && Calm.alert;   // 数時間以内に雨の予報、近くに雨雲など
  $('info').classList.toggle('compact', rainSoon || alert || quake || mini || Date.now() < clockTouchUntil);
}
document.addEventListener('pointerdown', () => { clockTouchUntil = Date.now() + IDLE_RETURN_MS; applyClockSize(); }, { passive: true });

function tickClock() {
  const d = new Date();
  const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
  // 時計は雨雲の画面と天気の画面の2つあるので、同じ印の付いたものをまとめて動かす
  const rot = (sel, deg) => document.querySelectorAll(sel).forEach((el) => el.setAttribute('transform', `rotate(${deg})`));
  rot('.hand.hour', (h * 30).toFixed(2));
  rot('.hand.min', (m * 6).toFixed(2));
  rot('.hand.sec', s * 6);
  document.querySelectorAll('.analog').forEach((el) => el.setAttribute('aria-label', `${d.getHours()}時${d.getMinutes()}分`));
  const date = `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
  document.querySelectorAll('.js-date').forEach((el) => { if (el.textContent !== date) el.textContent = date; });
  const time = `${d.getHours()}:${pad(d.getMinutes())}`;
  document.querySelectorAll('.js-time').forEach((el) => { if (el.textContent !== time) el.textContent = time; });
  applyClockSize();
  applyDim();
}
// 秒の切り替わりに合わせて針を進める
function clockLoop() { tickClock(); setTimeout(clockLoop, 1000 - (Date.now() % 1000) + 15); }

// 夜間減光（触ると2分間だけ明るく）
let undimUntil = 0;
function applyDim() {
  const h = new Date().getHours();
  const night = h >= NIGHT_FROM || h < NIGHT_TO;
  $('dim').classList.toggle('on', settings.nightDim && night && Date.now() > undimUntil);
}
document.addEventListener('pointerdown', () => { undimUntil = Date.now() + 2 * 60 * 1000; applyDim(); }, { passive: true });

// ---------------------------------------------------------------- 画面の常時表示
let wakeLock = null;
async function requestWake() {
  if (!('wakeLock' in navigator) || wakeLock || document.visibilityState !== 'visible') { renderWake(); return; }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; renderWake(); });
  } catch (e) { wakeLock = null; }
  renderWake();
}
function renderWake() {
  $('wake-info').textContent = !('wakeLock' in navigator)
    ? 'この環境では画面ロック防止機能を使えません。'
    : wakeLock ? '画面ロック防止：有効' : '画面ロック防止：無効（画面をタップすると有効になります）';
}
document.addEventListener('pointerup', requestWake, { passive: true });

// ---------------------------------------------------------------- 設定パネル
function renderHomeInfo() {
  if (!home) { $('home-info').textContent = '未設定'; return; }
  const src = home.source === 'gps' ? '現在地' : home.source === 'manual' ? '手動で指定' : '仮の位置（東京駅）';
  $('home-info').textContent = `${src}：北緯 ${home.lat.toFixed(3)}° 東経 ${home.lng.toFixed(3)}° ／ 拡大率 ${settings.zoom}（天気の画面 ${settings.calmZoom}）`;
}

function openSettings() {
  $('opt-mode').value = settings.mode;
  $('opt-animate').checked = settings.animate;
  $('opt-night').checked = settings.nightDim;
  $('opt-opacity').value = settings.opacity;
  $('opt-mapcolor').value = settings.mapColor;
  $('opt-quake').value = String(settings.quake);
  $('opt-clockquake').value = String(settings.clockQuake);
  renderHomeInfo();
  renderWake();
  $('settings').classList.remove('hidden');
}
function closeSettings() { $('settings').classList.add('hidden'); }

$('btn-settings').addEventListener('click', openSettings);
$('btn-close').addEventListener('click', closeSettings);
$('settings').addEventListener('click', (e) => { if (e.target.id === 'settings') closeSettings(); });

// 画面の切り替え（時計だけ ⇔ 雨雲レーダーと天気）は、読み込み直して始め直す
$('opt-mode').addEventListener('change', (e) => {
  settings.mode = e.target.value; saveSettings();
  location.reload();
});
$('opt-animate').addEventListener('change', (e) => { settings.animate = e.target.checked; saveSettings(); schedule(); });
$('opt-night').addEventListener('change', (e) => { settings.nightDim = e.target.checked; saveSettings(); applyDim(); });
$('opt-opacity').addEventListener('input', (e) => {
  settings.opacity = parseFloat(e.target.value); saveSettings();
  const s = layerCache.get(shownKey); if (s) s.layer.setOpacity(settings.opacity);
});
$('opt-mapcolor').addEventListener('input', (e) => {
  settings.mapColor = parseFloat(e.target.value); saveSettings(); applyMapColor();
});
// 画面の部品の表示切り替え
function applyUi() {
  for (const part of ['info', 'timeline', 'legend']) {
    for (const v of ['mini', 'clock', 'hidden']) document.body.classList.toggle(`ui-${part}-${v}`, settings.ui[part] === v);
    for (const a of ['1', '2', '3']) document.body.classList.toggle(`ui-${part}-a${a}`, settings.ui[part + '-a'] === a);
  }
  document.querySelectorAll('.seg').forEach((seg) => {
    seg.querySelectorAll('button').forEach((b) => {
      const on = settings.ui[seg.dataset.ui] === b.dataset.v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  });
  applyClockSize();
}
document.querySelectorAll('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  settings.ui[seg.dataset.ui] = b.dataset.v;
  saveSettings();
  applyUi();
}));
$('opt-quake').addEventListener('change', (e) => {
  Quake.setLevel(parseInt(e.target.value, 10)); saveSettings();
});
$('opt-clockquake').addEventListener('change', (e) => {
  const v = parseInt(e.target.value, 10);
  if (CLOCK_ONLY) Quake.setLevel(v); else settings.clockQuake = v;
  saveSettings();
});
$('btn-play').addEventListener('click', () => {
  settings.animate = !settings.animate; saveSettings();
  if (!settings.animate) show(nowIndex());
  schedule();
});
$('btn-locate').addEventListener('click', () => { closeSettings(); locate(true); });
$('btn-center').addEventListener('click', () => {
  const c = map.getCenter();
  setHome(c.lat, c.lng, 'manual');
  toast('地図の中心を基準位置にしました');
});
$('btn-zoom').addEventListener('click', () => {
  const calm = typeof Calm !== 'undefined' && Calm.active;
  if (calm) settings.calmZoom = map.getZoom(); else settings.zoom = map.getZoom();
  saveSettings(); renderHomeInfo();
  toast(`拡大率 ${map.getZoom()} を${calm ? '天気の画面の' : ''}標準にしました`);
});
$('btn-reload').addEventListener('click', () => location.reload());

// iOS Safari は user-scalable=no を無視するので、ページ全体のピンチ拡大を止める（地図のピンチは Leaflet が処理）
['gesturestart', 'gesturechange'].forEach((ev) =>
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));

// ---------------------------------------------------------------- 新しい版への自動更新
// ホーム画面から開いたアプリは開きっぱなしになり、古いファイルのまま動き続けることがある。
// 定期的に version.json を確認し、新しい版が公開されていたらファイルを取り直して読み込み直す。
const APP_FILES = ['./', 'index.html', 'style.css', 'app.js', 'wx-split.js', 'weather.js', 'calm.js', 'quake.js', 'quake-areas.js', 'manifest.webmanifest'];
let updatingApp = false;
async function checkAppUpdate() {
  if (updatingApp || document.body.classList.contains('quake-mode')) return;   // 地震の表示中は切り替えない
  let v;
  try { v = (await (await fetch('version.json?_=' + Date.now(), { cache: 'no-store' })).json()).version; } catch (e) { return; }
  if (!v || v === APP_VERSION) return;
  updatingApp = true;
  // 端末に残っている古いファイルを新しいものに置き換えてから読み込み直す
  await Promise.all([location.href, ...APP_FILES].map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
  location.reload();
}
$('app-version').textContent = APP_VERSION;
setInterval(checkAppUpdate, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkAppUpdate(); });
setTimeout(checkAppUpdate, 10 * 1000);

// ---------------------------------------------------------------- 起動
buildLegend();
buildClockFace();
applyUi();
renderPlay();
clockLoop();

// URL で場所を固定できる： ?lat=35.68&lng=139.76&zoom=9
const qs = new URLSearchParams(location.search);
const qLat = parseFloat(qs.get('lat')), qLng = parseFloat(qs.get('lng')), qZoom = parseInt(qs.get('zoom'), 10);
if (qZoom >= 5 && qZoom <= 13) settings.zoom = qZoom;
if (Number.isFinite(qLat) && Number.isFinite(qLng)) home = { lat: qLat, lng: qLng, source: 'manual' };

if (CLOCK_ONLY) {
  // 時計だけの画面。位置も雨雲も取りに行かない
  document.body.classList.add('clock-only');
  const big = $('analog').cloneNode(true);
  big.removeAttribute('id');
  big.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  big.classList.add('big-analog');
  $('bc-clock').appendChild(big);
  tickClock();
  // 地震の画面を出すときのために地図の位置だけ決めておく（地図の画像は地震のときまで読み込まない）
  map.setView(home ? [home.lat, home.lng] : [DEFAULT_HOME.lat, DEFAULT_HOME.lng], 6, { animate: false });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') requestWake(); });
} else {
  if (home) {
    hereMarker.setLatLng([home.lat, home.lng]).addTo(map);
    goHome(false);
    if (home.source === 'default') locate(false);
  } else {
    map.setView([DEFAULT_HOME.lat, DEFAULT_HOME.lng], settings.zoom);
    locate(false);
  }

  update();
  setInterval(update, 60 * 1000);
  setInterval(renderObs, 30 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { update(); requestWake(); }
  });
}
requestWake();
