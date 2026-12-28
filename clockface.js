'use strict';
/*
 * 時計だけの画面：時計の種類と背景
 *  - 時計：いつもの／リアル／シンプル／ローマ数字／ネオン／デジタル（数字だけ）
 *  - 背景：なし／満月／今の月／太陽系の惑星／星雲／天の川／地球（いつも昼・今の昼と夜）／デジタルな地球／今の空の色
 * 月と地球は NASA の画像（img/ に同梱）を球に貼って描き、ほかは端末の中で計算して描く。
 * 天体の位置はすべて端末の時計から計算するので、通信はしない（同梱の画像を初めて読むときだけ、このサイトから読む）。
 * app.js の settings / saveSettings / $ / pad / WEEK / home / DEFAULT_HOME / CLOCK_ONLY を使う。
 */
const ClockFace = (() => {
  const RAD = Math.PI / 180;
  const f2 = (n) => n.toFixed(2);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const big = $('bigclock');

  // ================================================================ 時計
  function ticks(n, fn) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const t = fn(i);
      if (!t) continue;
      const a = i * 360 / n * RAD, sn = Math.sin(a), cs = -Math.cos(a);
      s += `<line class="${t[2]}" x1="${f2(sn * t[0])}" y1="${f2(cs * t[0])}" x2="${f2(sn * t[1])}" y2="${f2(cs * t[1])}"/>`;
    }
    return s;
  }
  function nums(r, labels, cls) {
    let s = '';
    labels.forEach((lb, i) => {
      if (lb == null) return;
      const a = (i + 1) * 30 * RAD;
      s += `<text class="${cls}" x="${f2(Math.sin(a) * r)}" y="${f2(-Math.cos(a) * r)}">${lb}</text>`;
    });
    return s;
  }
  const lineHand = (cls, tail, len, lc) => `<g class="${cls}"><line class="${lc}" x1="0" y1="${tail}" x2="0" y2="${-len}"/></g>`;
  const N12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const STYLES = {
    standard: () =>
      '<circle class="k-face" r="97"/>' +
      ticks(60, (i) => (i % 5 === 0 ? [80, 91, 'k-ma'] : [86, 91, 'k-mi'])) +
      nums(66, N12, 'k-num') +
      lineHand('cf-h', 12, 50, 'k-h') + lineHand('cf-m', 14, 76, 'k-m') + lineHand('cf-s', 20, 84, 'k-s') +
      '<circle class="k-cap" r="5"/>',

    // 金属の縁、立体の目盛りと針、針の影、ガラスの映り込み
    real: () => {
      let idx = '';
      for (let i = 0; i < 12; i++) {
        idx += i === 0
          ? '<rect x="-6" y="-83" width="4.6" height="18" rx=".8" fill="url(#kr-idx)" stroke="#50545a" stroke-width=".5"/>' +
            '<rect x="1.4" y="-83" width="4.6" height="18" rx=".8" fill="url(#kr-idx)" stroke="#50545a" stroke-width=".5"/>'
          : `<rect transform="rotate(${i * 30})" x="-2.3" y="-83" width="4.6" height="${i % 3 === 0 ? 18 : 14}" rx=".8" fill="url(#kr-idx)" stroke="#50545a" stroke-width=".5"/>`;
      }
      return '<defs>' +
        '<linearGradient id="kr-bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfbfb"/><stop offset=".38" stop-color="#a3a8ae"/><stop offset=".62" stop-color="#eef0f2"/><stop offset="1" stop-color="#565a60"/></linearGradient>' +
        '<linearGradient id="kr-bz2" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fbfbfb"/><stop offset=".38" stop-color="#a3a8ae"/><stop offset=".62" stop-color="#eef0f2"/><stop offset="1" stop-color="#565a60"/></linearGradient>' +
        '<radialGradient id="kr-dial" cx=".42" cy=".36" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".65" stop-color="#efede7"/><stop offset="1" stop-color="#d6d2c8"/></radialGradient>' +
        '<linearGradient id="kr-idx" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d8288"/><stop offset=".5" stop-color="#f6f7f8"/><stop offset="1" stop-color="#666a70"/></linearGradient>' +
        '<linearGradient id="kr-glare" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
        '<filter id="kr-sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.4"/><feOffset dx="1.4" dy="2.4"/>' +
        '<feComponentTransfer><feFuncA type="linear" slope=".38"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
        '<clipPath id="kr-clip"><circle r="88"/></clipPath>' +
        '</defs>' +
        '<circle r="99" fill="url(#kr-bz)"/><circle r="93.5" fill="url(#kr-bz2)"/>' +
        '<circle r="89" fill="#2a2c30"/><circle r="88" fill="url(#kr-dial)"/>' +
        '<circle r="86.5" fill="none" stroke="rgba(0,0,0,.14)" stroke-width="3"/>' +
        '<circle r="85" fill="none" stroke="#3b3e43" stroke-width=".45"/>' +
        ticks(60, (i) => (i % 5 === 0 ? null : [81.5, 85, 'kr-mi'])).replace(/class="kr-mi"/g, 'stroke="#3b3e43" stroke-width=".7"') +
        `<g filter="url(#kr-sh)">${idx}</g>` +
        '<g filter="url(#kr-sh)">' +
        '<g class="cf-h"><path d="M0,-52 L5.4,-6 L0,12 Z" fill="#26292d"/><path d="M0,-52 L-5.4,-6 L0,12 Z" fill="#5d636b"/></g>' +
        '<g class="cf-m"><path d="M0,-80 L4.1,-6 L0,13 Z" fill="#26292d"/><path d="M0,-80 L-4.1,-6 L0,13 Z" fill="#5d636b"/></g>' +
        '<g class="cf-s"><line x1="0" y1="24" x2="0" y2="-84" stroke="#c8102e" stroke-width="1.1" stroke-linecap="round"/><circle cy="16" r="3.4" fill="#c8102e"/></g>' +
        '<circle r="5.6" fill="#26292d"/><circle r="2.3" fill="#c8102e"/>' +
        '</g>' +
        '<g clip-path="url(#kr-clip)"><ellipse cx="-20" cy="-48" rx="66" ry="30" transform="rotate(-24)" fill="url(#kr-glare)" opacity=".32"/></g>';
    },

    minimal: () =>
      ticks(12, (i) => [84, 93, i === 0 ? 'k-mt top' : 'k-mt']) +
      lineHand('cf-h', 0, 48, 'k-h') + lineHand('cf-m', 0, 82, 'k-m') + lineHand('cf-s', 16, 88, 'k-s') +
      '<circle r="3.4" fill="#fff"/><circle r="1.5" fill="#ff9f0a"/>',

    roman: () =>
      '<defs><linearGradient id="kro-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0dfa8"/><stop offset=".5" stop-color="#a8873f"/><stop offset="1" stop-color="#6e5420"/></linearGradient>' +
      '<radialGradient id="kro-dial" cx=".45" cy=".4" r=".75"><stop offset="0" stop-color="#fdf9ef"/><stop offset="1" stop-color="#e6dcc4"/></radialGradient></defs>' +
      '<circle r="99" fill="url(#kro-rim)"/><circle r="94" fill="url(#kro-dial)"/>' +
      '<circle r="84" fill="none" stroke="#3a3328" stroke-width=".7"/><circle r="77" fill="none" stroke="#3a3328" stroke-width=".5"/>' +
      ticks(60, (i) => [77, 84, i % 5 === 0 ? 'ma' : 'mi']).replace(/class="ma"/g, 'stroke="#3a3328" stroke-width="1.8"').replace(/class="mi"/g, 'stroke="#3a3328" stroke-width=".6"') +
      nums(61, ['I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'], 'k-rnum') +
      '<g class="cf-h"><path d="M0,-45 C3.2,-39 4.2,-31 2.6,-23 L1.6,10 L-1.6,10 L-2.6,-23 C-4.2,-31 -3.2,-39 0,-45 Z" fill="#1d1a15"/></g>' +
      '<g class="cf-m"><path d="M0,-75 L2.3,-20 L1.3,12 L-1.3,12 L-2.3,-20 Z" fill="#1d1a15"/></g>' +
      '<g class="cf-s"><line x1="0" y1="18" x2="0" y2="-80" stroke="#7a1712" stroke-width=".9"/></g>' +
      '<circle r="3.8" fill="#1d1a15"/>',

    neon: () =>
      '<circle class="k-ring" r="94"/><circle class="k-ring2" r="88"/>' +
      ticks(60, (i) => (i % 5 === 0 ? [77, 88, 'k-ma'] : [84, 88, 'k-mi'])) +
      nums(63, [null, null, 3, null, null, 6, null, null, 9, null, null, 12], 'k-num') +
      lineHand('cf-h', 8, 46, 'k-h') + lineHand('cf-m', 10, 74, 'k-m') + lineHand('cf-s', 16, 82, 'k-s') +
      '<circle class="k-cap" r="4"/>',
  };

  let style = '';
  function build() {
    style = (STYLES[settings.cfStyle] || settings.cfStyle === 'digital') ? settings.cfStyle : 'standard';
    const box = $('bc-clock');
    if (style === 'digital') {
      box.innerHTML = '<div class="k-dig"><span class="k-hm"></span><span class="k-ss"></span></div>';
    } else {
      box.innerHTML = `<svg class="cf-${style}" viewBox="-100 -100 200 200" role="img" aria-label="時計">${STYLES[style]()}</svg>`;
    }
    big.classList.toggle('cf-is-digital', style === 'digital');
    big.classList.toggle('no-sec', !settings.cfSec);
    const digital = settings.cfDigital && style !== 'digital';
    big.classList.toggle('no-text', !settings.cfDate && !digital);
    $('row-cfdigital').classList.toggle('hidden', style === 'digital');
    $('lbl-cfsec').textContent = style === 'digital' ? '秒' : '秒針';
    lastText = '';
    tick();
  }

  let lastText = '';
  function tick() {
    const d = new Date();
    const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    const rot = (sel, deg) => { const e = big.querySelector(sel); if (e) e.setAttribute('transform', `rotate(${deg})`); };
    rot('.cf-h', f2(h * 30));
    rot('.cf-m', f2(m * 6));
    rot('.cf-s', s * 6);
    const hm = `${d.getHours()}:${pad(d.getMinutes())}`;
    if (style === 'digital') {
      big.querySelector('.k-hm').textContent = hm;
      big.querySelector('.k-ss').textContent = ':' + pad(s);
    }
    const date = settings.cfDate ? `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）` : '';
    const time = settings.cfDigital && style !== 'digital' ? hm : '';
    const t = date + '|' + time;
    if (t !== lastText) { lastText = t; $('bc-date').textContent = date; $('bc-time').textContent = time; }
  }
  function loop() { tick(); setTimeout(loop, 1000 - (Date.now() % 1000) + 15); }

  // ================================================================ 天体の計算（端末の時計だけで求める簡易式）
  const daysJ2000 = (t) => t / 86400000 + 2440587.5 - 2451545.0;
  // 太陽：黄経（度）、赤緯、太陽が真上にある地点の経度
  function sun(t) {
    const d = daysJ2000(t);
    const g = (357.529 + 0.98560028 * d) * RAD;
    const q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
    const e = (23.439 - 0.00000036 * d) * RAD;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = (280.46061837 + 360.98564736629 * d) * RAD;
    return { lon: L, dec, subLon: ra - gmst };
  }
  // 月：太陽との離角（0 = 新月、180 = 満月）と月齢
  function moonPhase(t) {
    const d = daysJ2000(t);
    const Lm = 218.316 + 13.176396 * d, Mm = (134.963 + 13.064993 * d) * RAD;
    const D = (297.850 + 12.190749 * d) * RAD, Ms = (357.529 + 0.98560028 * d) * RAD;
    const lon = Lm + 6.289 * Math.sin(Mm) - 1.274 * Math.sin(Mm - 2 * D) + 0.658 * Math.sin(2 * D) -
      0.186 * Math.sin(Ms) - 0.059 * Math.sin(2 * Mm - 2 * D) - 0.057 * Math.sin(Mm - 2 * D + Ms);
    const E = ((lon - sun(t).lon / RAD) % 360 + 360) % 360;
    return { E, age: E / 360 * 29.530589, frac: (1 - Math.cos(E * RAD)) / 2 };
  }
  // 惑星：JPL の軌道要素（1800〜2050年向けの近似）から、太陽を中心にした黄道面上の位置
  const PLANETS = [
    ['水星', 0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081, '#b9b4ad', 0.8],
    ['金星', 0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418, '#ecd3a4', 1.15],
    ['地球', 1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0, '#5b9bf0', 1.2],
    ['火星', 1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343, '#e2643c', 0.95],
    ['木星', 5.20288700, -0.00011607, 0.04838624, -0.00013253, 1.30439695, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106, '#ddb07a', 2.5],
    ['土星', 9.53667594, -0.00125060, 0.05386179, -0.00050991, 2.48599187, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794, '#e6cd88', 2.1],
    ['天王星', 19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, 313.23810451, 428.48202785, 170.95427630, 0.40805281, 74.01692503, 0.04240589, '#a4e4ea', 1.55],
    ['海王星', 30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664, '#5a7fe6', 1.5],
  ];
  function planetPos(p, t) {
    const T = daysJ2000(t) / 36525;
    const a = p[1] + p[2] * T, e = p[3] + p[4] * T, I = p[5] * RAD;
    const L = p[6] + p[7] * T, peri = p[8] + p[9] * T, node = (p[10] + p[11] * T) * RAD;
    const w = peri * RAD - node;
    let M = ((L - peri) % 360) * RAD;
    let E = M + e * Math.sin(M);
    for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const cw = Math.cos(w), sw = Math.sin(w), cn = Math.cos(node), sn = Math.sin(node), ci = Math.cos(I);
    const x = (cw * cn - sw * sn * ci) * xp + (-sw * cn - cw * sn * ci) * yp;
    const y = (cw * sn + sw * cn * ci) * xp + (-sw * sn + cw * cn * ci) * yp;
    return { a, r: Math.sqrt(x * x + y * y), lon: Math.atan2(y, x) };
  }
  // 太陽の高さ（度）：今の空の色に使う
  function sunAlt(t, lat, lng) {
    const s = sun(t);
    const ha = lng * RAD - s.subLon;   // 時角（太陽が真上にある地点との経度の差）
    return Math.asin(Math.sin(lat * RAD) * Math.sin(s.dec) + Math.cos(lat * RAD) * Math.cos(s.dec) * Math.cos(ha)) / RAD;
  }
  const here = () => (home ? { lat: home.lat, lng: home.lng } : { lat: DEFAULT_HOME.lat, lng: DEFAULT_HOME.lng });

  // ================================================================ 背景
  const cv = $('bc-bg');
  const g = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1, CX = 0, CY = 0;   // CX, CY：時計の中心（月・地球・太陽系はここを中心に描く）
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function rng(seed) {   // 決まった並びの乱数（星の位置を毎回同じにする）
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function starfield(n, seed, alpha, maxR) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = r() * H, m = Math.pow(r(), 4);
      g.fillStyle = `rgba(${235 + Math.round(r() * 20)},${235 + Math.round(r() * 20)},255,${f2((0.25 + 0.75 * m) * alpha)})`;
      const s = 0.5 + m * (maxR || 1.6);
      if (s < 1.1) g.fillRect(x, y, s, s); else { g.beginPath(); g.arc(x, y, s / 2, 0, 7); g.fill(); }
    }
  }

  // 画像（同梱）をピクセルで読む
  const texCache = {};
  function tex(name) {
    if (!texCache[name]) {
      texCache[name] = new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = img.width; c.height = img.height;
          const x = c.getContext('2d');
          x.drawImage(img, 0, 0);
          res({ w: img.width, h: img.height, d: x.getImageData(0, 0, img.width, img.height).data });
        };
        img.onerror = () => { delete texCache[name]; rej(new Error('load ' + name)); };
        img.src = 'img/' + name;
      });
    }
    return texCache[name];
  }
  const texAt = (t, lat, lon) => {   // 正距円筒図法の画像（左端が西経180度）の、その地点の画素の位置
    let u = Math.floor((lon / (2 * Math.PI) + 0.5) * t.w);
    if (u >= t.w) u -= t.w; else if (u < 0) u += t.w;
    const v = clamp(Math.floor((0.5 - lat / Math.PI) * t.h), 0, t.h - 1);
    return (v * t.w + u) * 4;
  };

  // 正射図法の球を描く。中心の向き（緯度・経度）と、画素ごとの色を決める関数を渡す
  function sphere(cx, cy, R, lat0, lon0, shade) {
    const N = Math.min(Math.round(2 * R * DPR), 1100);
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const x = c.getContext('2d');
    const img = x.createImageData(N, N), out = img.data;
    const p0 = lat0 * RAD, l0 = lon0 * RAD;
    const C = [Math.cos(p0) * Math.cos(l0), Math.cos(p0) * Math.sin(l0), Math.sin(p0)];
    const E = [-Math.sin(l0), Math.cos(l0), 0];
    const Nn = [-Math.sin(p0) * Math.cos(l0), -Math.sin(p0) * Math.sin(l0), Math.cos(p0)];
    const half = N / 2, col = [0, 0, 0];
    for (let j = 0; j < N; j++) {
      const vy = 1 - (j + 0.5) / half;
      for (let i = 0; i < N; i++) {
        const vx = (i + 0.5) / half - 1;
        const rr = vx * vx + vy * vy;
        if (rr > 1) continue;
        const vz = Math.sqrt(1 - rr);
        const px = vx * E[0] + vy * Nn[0] + vz * C[0];
        const py = vx * E[1] + vy * Nn[1] + vz * C[1];
        const pz = vx * E[2] + vy * Nn[2] + vz * C[2];
        shade(px, py, pz, vx, vy, vz, col);
        const o = (j * N + i) * 4;
        out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2];
        const edge = (1 - Math.sqrt(rr)) * half;
        out[o + 3] = edge < 1.2 ? Math.round(255 * edge / 1.2) : 255;
      }
    }
    x.putImageData(img, 0, 0);
    g.drawImage(c, cx - R, cy - R, 2 * R, 2 * R);
  }
  function glow(cx, cy, r0, r1, rgb, a) {
    const gr = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
    gr.addColorStop(0, `rgba(${rgb},${a})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(cx - r1, cy - r1, r1 * 2, r1 * 2);
  }

  // ---- 月（満月 / 今の月）
  async function drawMoon(full) {
    const t = await tex('moon.jpg');
    const now = Date.now();
    const ph = moonPhase(now);
    const E = full ? 180 : ph.E;
    const L = [Math.sin(E * RAD), 0, -Math.cos(E * RAD)];   // 月を照らす向き（右が満ちていく側）
    const frac = full ? 1 : ph.frac;
    return () => {
      starfield(Math.round(W * H / 2600), 7, 0.8);
      const cx = CX, cy = CY, R = Math.min(W, H) * 0.46;
      glow(cx, cy, R * 0.95, R * 1.5, '210,220,255', f2(0.16 * frac));
      sphere(cx, cy, R, 0, 0, (px, py, pz, vx, vy, vz, col) => {
        const mu0 = vx * L[0] + vy * L[1] + vz * L[2];
        const k = smooth(-0.025, 0.045, mu0);
        const lit = mu0 > 0 ? Math.min(1.25, 2 * mu0 / (mu0 + vz + 1e-3)) : 0;   // 月の明るさは縁でも暗くなりにくい
        const b = lit * k * 1.04 + 0.03 * (1 - k);                                // 暗い側もうっすら（地球照）
        const o = texAt(t, Math.asin(pz), Math.atan2(py, px));
        col[0] = Math.min(255, t.d[o] * b); col[1] = Math.min(255, t.d[o + 1] * b); col[2] = Math.min(255, t.d[o + 2] * b * 1.02);
      });
      info(full ? '' : `月齢 ${ph.age.toFixed(1)}`);
      credit('月の画像：NASA');
    };
  }

  // ---- 地球（いつも昼 / 今の昼と夜）：真ん中が現在地
  async function drawEarth(real) {
    const day = await tex('earth-day.jpg');
    const night = real ? await tex('earth-night.jpg') : null;
    const s = sun(Date.now());
    const S = [Math.cos(s.dec) * Math.cos(s.subLon), Math.cos(s.dec) * Math.sin(s.subLon), Math.sin(s.dec)];
    const p = here();
    return () => {
      starfield(Math.round(W * H / 2200), 11, 0.85);
      const cx = CX, cy = CY, R = Math.min(W, H) * 0.46;
      glow(cx, cy, R * 0.98, R * 1.12, '90,160,255', 0.35);
      sphere(cx, cy, R, p.lat, p.lng, (px, py, pz, vx, vy, vz, col) => {
        const lat = Math.asin(pz), lon = Math.atan2(py, px);
        const o = texAt(day, lat, lon);
        let r = day.d[o], gg = day.d[o + 1], b = day.d[o + 2], w = 1, lit = 0.62 + 0.38 * vz;
        if (real) {
          const cz = px * S[0] + py * S[1] + pz * S[2];   // 太陽の高さ（sin）
          w = smooth(-0.11, 0.07, cz);
          lit = 0.22 + 0.78 * clamp(cz * 1.6 + 0.2, 0, 1);
          const tw = clamp(1 - Math.abs(cz) / 0.14, 0, 1) * w;   // 朝夕の境目を少し赤く
          const on = texAt(night, lat, lon);
          r = r * lit * w * (1 + 0.25 * tw) + night.d[on] * (1 - w) * 1.3;
          gg = gg * lit * w * (1 - 0.05 * tw) + night.d[on + 1] * (1 - w) * 1.2;
          b = b * lit * w * (1 - 0.2 * tw) + night.d[on + 2] * (1 - w) * 1.0;
        } else { r *= lit; gg *= lit; b *= lit; }
        const hz = Math.pow(1 - vz, 2.4) * 0.6 * w;   // 縁の大気
        col[0] = Math.min(255, r * (1 - hz) + 110 * hz);
        col[1] = Math.min(255, gg * (1 - hz) + 170 * hz);
        col[2] = Math.min(255, b * (1 - hz) + 255 * hz);
      });
      info(real ? '真ん中が現在地・今の昼と夜' : '真ん中が現在地');
      credit('地球の画像：NASA');
    };
  }

  // ---- デジタルな地球：陸地を点で描き、今の昼と夜で明るさを変える
  async function drawDigitalEarth() {
    const land = await tex('earth-land.png');
    const s = sun(Date.now());
    const S = [Math.cos(s.dec) * Math.cos(s.subLon), Math.cos(s.dec) * Math.sin(s.subLon), Math.sin(s.dec)];
    const p = here();
    return () => {
      const cx = CX, cy = CY, R = Math.min(W, H) * 0.46;
      const bgr = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, Math.max(W, H) * 0.7);
      bgr.addColorStop(0, '#04131f'); bgr.addColorStop(1, '#000206');
      g.fillStyle = bgr; g.fillRect(0, 0, W, H);
      glow(cx, cy, R * 0.9, R * 1.18, '0,200,255', 0.22);
      g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = 'rgba(0,40,60,0.35)'; g.fill();
      g.strokeStyle = 'rgba(80,230,255,0.55)'; g.lineWidth = 1.2; g.stroke();
      const p0 = p.lat * RAD, l0 = p.lng * RAD;
      const proj = (lat, lon) => {   // 正射図法（裏側は null）
        const cosc = Math.sin(p0) * Math.sin(lat) + Math.cos(p0) * Math.cos(lat) * Math.cos(lon - l0);
        if (cosc < 0) return null;
        return [cx + R * Math.cos(lat) * Math.sin(lon - l0), cy - R * (Math.cos(p0) * Math.sin(lat) - Math.sin(p0) * Math.cos(lat) * Math.cos(lon - l0)), cosc];
      };
      // 経線・緯線
      g.strokeStyle = 'rgba(80,230,255,0.16)'; g.lineWidth = 0.8;
      for (let la = -75; la <= 75; la += 15) {
        g.beginPath(); let pen = false;
        for (let lo = -180; lo <= 180; lo += 3) { const q = proj(la * RAD, lo * RAD); if (q) { if (pen) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); pen = true; } else pen = false; }
        g.stroke();
      }
      for (let lo = -180; lo < 180; lo += 15) {
        g.beginPath(); let pen = false;
        for (let la = -90; la <= 90; la += 3) { const q = proj(la * RAD, lo * RAD); if (q) { if (pen) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); pen = true; } else pen = false; }
        g.stroke();
      }
      // 陸地の点
      const step = 1.5, dot = Math.max(1.2, R * 0.0105);
      for (let la = -84; la <= 84; la += step) {
        const lat = la * RAD, n = Math.max(1, Math.round(360 / step * Math.cos(lat)));
        for (let k = 0; k < n; k++) {
          const lon = (k / n * 2 - 1) * Math.PI;
          const o = texAt(land, lat, lon);
          if (land.d[o] < 128) continue;
          const q = proj(lat, lon);
          if (!q) continue;
          const cz = Math.cos(lat) * Math.cos(lon) * S[0] + Math.cos(lat) * Math.sin(lon) * S[1] + Math.sin(lat) * S[2];
          const dayw = smooth(-0.08, 0.08, cz);
          const a = (0.35 + 0.65 * q[2]) * (0.35 + 0.65 * dayw);
          g.fillStyle = dayw > 0.5 ? `rgba(90,240,255,${f2(a)})` : `rgba(60,120,255,${f2(a)})`;
          g.fillRect(q[0] - dot / 2, q[1] - dot / 2, dot, dot);
        }
      }
      // 現在地
      g.beginPath(); g.arc(cx, cy, dot * 2.2, 0, 7); g.strokeStyle = 'rgba(255,90,140,0.9)'; g.lineWidth = 1.5; g.stroke();
      info('真ん中が現在地・明るい点が今の昼');
      credit('陸地：NASA の画像から作成');
    };
  }

  // ---- 太陽系の惑星（本当の位置。距離は縮めて描く）
  function drawPlanets() {
    const now = Date.now();
    const pos = PLANETS.map((p) => planetPos(p, now));
    return () => {
      starfield(Math.round(W * H / 1800), 23, 0.7);
      const cx = CX, cy = CY, Rmax = Math.min(W, H) * 0.47, u = Math.min(W, H) / 100;
      const sc = (r) => Rmax * (0.1 + 0.9 * Math.sqrt(r / 30.1));   // 遠い惑星ほど縮める
      glow(cx, cy, 0, u * 9, '255,200,90', 0.5);
      g.beginPath(); g.arc(cx, cy, u * 2.4, 0, 7); g.fillStyle = '#ffd36b'; g.fill();
      g.font = `${Math.max(10, Math.round(u * 1.9))}px system-ui, -apple-system, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'top';
      PLANETS.forEach((p, i) => {
        g.beginPath(); g.arc(cx, cy, sc(pos[i].a), 0, 7);
        g.strokeStyle = 'rgba(160,180,220,0.22)'; g.lineWidth = 1; g.stroke();
      });
      PLANETS.forEach((p, i) => {
        const r = sc(pos[i].r), a = pos[i].lon;
        const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a), s = p[13] * u;
        glow(x, y, s * 0.6, s * 2.6, '255,255,255', 0.12);
        if (p[0] === '土星') {   // 輪
          g.save(); g.translate(x, y); g.scale(1, 0.38);
          g.beginPath(); g.arc(0, 0, s * 2.1, 0, 7); g.strokeStyle = 'rgba(230,205,140,0.8)'; g.lineWidth = s * 0.45; g.stroke();
          g.restore();
        }
        const gr = g.createRadialGradient(x - s * 0.35, y - s * 0.35, s * 0.1, x, y, s);
        gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, p[12]); gr.addColorStop(1, 'rgba(0,0,0,0.85)');
        g.beginPath(); g.arc(x, y, s, 0, 7); g.fillStyle = gr; g.fill();
        g.fillStyle = 'rgba(235,240,250,0.85)';
        g.fillText(p[0], x, y + s + u * 0.6);
      });
      info('太陽系を北から見た図（距離は縮めています）');
      credit('');
    };
  }

  // ---- 雲のような模様（星雲・天の川）用のなめらかな乱数
  function noise2(seed) {
    const r = rng(seed), P = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) P[i] = r();
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) << 8, y1 = ((yi + 1) & 255) << 8;
      const a = P[y0 + x0], b = P[y0 + x1], c = P[y1 + x0], d = P[y1 + x1];
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }
  const fbm = (n, x, y, oct) => { let s = 0, a = 0.5, f = 1, t = 0; for (let o = 0; o < oct; o++) { s += a * n(x * f, y * f); t += a; a *= 0.5; f *= 2.03; } return s / t; };
  function lowRes(fn) {   // 粗く計算してから引き伸ばす（ぼかしも兼ねる）
    const w = Math.ceil(W / 3), h = Math.ceil(H / 3), m = Math.min(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), img = x.createImageData(w, h), out = img.data, col = [0, 0, 0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      fn((i - w / 2) / m, (j - h / 2) / m, col);
      const o = (j * w + i) * 4;
      out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; out[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(c, 0, 0, W, H);
  }

  // ---- 星雲（日付ごとに形と色が変わる）
  function drawNebula() {
    const dt = new Date(), seed = dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate();
    const r = rng(seed), hue = r();
    // その日の色の組み合わせ
    const PAL = [[[0.95, 0.25, 0.65], [0.15, 0.6, 0.95]], [[0.95, 0.45, 0.2], [0.3, 0.35, 0.95]], [[0.3, 0.9, 0.7], [0.75, 0.25, 0.95]], [[0.95, 0.3, 0.35], [0.95, 0.75, 0.35]]];
    const pal = PAL[Math.floor(hue * PAL.length)];
    const n1 = noise2(seed), n2 = noise2(seed + 1), n3 = noise2(seed + 2), ox = r() * 50, oy = r() * 50;
    return () => {
      lowRes((x, y, col) => {
        const wx = x * 2.2 + ox, wy = y * 2.2 + oy;
        const q = fbm(n3, wx, wy, 3);
        const a = smooth(0.38, 0.85, fbm(n1, wx + q * 1.6, wy - q * 1.2, 6));
        const b = smooth(0.42, 0.9, fbm(n2, wx * 1.3 - q, wy * 1.3 + q, 6));
        const dust = smooth(0.5, 0.72, fbm(n3, wx * 2.4 + 9, wy * 2.4, 5));
        const core = Math.pow(a * b, 2) * 1.6;
        const k = 1 - 0.7 * dust;
        col[0] = clamp((6 + 210 * Math.pow(a, 1.6) * pal[0][0] + 200 * Math.pow(b, 1.6) * pal[1][0] + 255 * core) * k, 0, 255);
        col[1] = clamp((4 + 210 * Math.pow(a, 1.6) * pal[0][1] + 200 * Math.pow(b, 1.6) * pal[1][1] + 230 * core) * k, 0, 255);
        col[2] = clamp((14 + 210 * Math.pow(a, 1.6) * pal[0][2] + 200 * Math.pow(b, 1.6) * pal[1][2] + 210 * core) * k, 0, 255);
      });
      starfield(Math.round(W * H / 900), seed, 0.9, 2.2);
      // 明るい星（光の筋）
      const rr = rng(seed + 9);
      for (let i = 0; i < 7; i++) {
        const x = rr() * W, y = rr() * H, s = (1 + rr() * 2.5) * Math.min(W, H) / 400;
        glow(x, y, 0, s * 6, '220,235,255', 0.5);
        g.strokeStyle = 'rgba(230,240,255,0.5)'; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(x - s * 9, y); g.lineTo(x + s * 9, y); g.moveTo(x, y - s * 9); g.lineTo(x, y + s * 9); g.stroke();
      }
      info(''); credit('');
    };
  }

  // ---- 天の川
  function drawMilkyWay() {
    const n1 = noise2(101), n2 = noise2(102), n3 = noise2(103), n4 = noise2(104);
    const ang = -28 * RAD, ca = Math.cos(ang), sa = Math.sin(ang);
    const band = (x, y) => {
      const u = x * ca - y * sa, v0 = x * sa + y * ca;
      const v = v0 + 0.13 * (fbm(n1, u * 1.4, 0.3, 3) - 0.5);
      const w = 0.2 + 0.08 * fbm(n2, u * 1.2, 7.7, 3);
      return { u, v, w, gg: Math.exp(-(v / w) * (v / w)) };
    };
    return () => {
      lowRes((x, y, col) => {
        const b = band(x, y);
        const core = Math.exp(-Math.pow((b.u - 0.25) / 0.55, 2));
        let glw = b.gg * (0.3 + 0.7 * fbm(n3, b.u * 4, b.v * 4, 5)) * (0.55 + 0.75 * core);
        const dl = smooth(0.5, 0.66, fbm(n4, b.u * 3.2, b.v * 6, 5)) * Math.exp(-Math.pow(b.v / (b.w * 0.5), 2));
        glw *= 1 - 0.85 * dl;
        col[0] = clamp(5 + 225 * glw * (0.85 + 0.35 * core), 0, 255);
        col[1] = clamp(7 + 205 * glw * (0.9 + 0.12 * core), 0, 255);
        col[2] = clamp(18 + 215 * glw * (1.05 - 0.35 * core), 0, 255);
      });
      // 帯に沿って星を多く
      const r = rng(77), m = Math.min(W, H), n = Math.round(W * H / 140);
      for (let i = 0; i < n; i++) {
        const x = r() * W, y = r() * H;
        const b = band((x - W / 2) / m, (y - H / 2) / m);
        if (r() > 0.18 + 0.82 * b.gg) continue;
        const k = Math.pow(r(), 5), s = 0.5 + k * 2;
        g.fillStyle = `rgba(255,${240 + Math.round(r() * 15)},${230 + Math.round(r() * 25)},${f2(0.3 + 0.7 * k)})`;
        if (s < 1.1) g.fillRect(x, y, s, s); else { g.beginPath(); g.arc(x, y, s / 2, 0, 7); g.fill(); }
      }
      info(''); credit('');
    };
  }

  // ---- 今の空の色（現在地の太陽の高さで、昼・朝焼け・夕焼け・夜を描く）
  const SKY = [   // 太陽の高さ（度）、上の色、地平線の色
    [-18, [2, 4, 10], [6, 10, 26]],
    [-12, [4, 8, 22], [20, 26, 60]],
    [-6, [14, 26, 62], [90, 62, 110]],
    [-2, [28, 52, 112], [235, 120, 80]],
    [2, [44, 90, 170], [255, 168, 96]],
    [8, [40, 110, 205], [170, 205, 240]],
    [20, [32, 112, 220], [150, 200, 250]],
    [90, [22, 96, 210], [130, 190, 250]],
  ];
  function skyColor(alt) {
    let i = 0;
    while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], t = clamp((alt - a[0]) / (b[0] - a[0]), 0, 1);
    const mix = (p, q) => p.map((v, k) => Math.round(v + (q[k] - v) * t));
    return [mix(a[1], b[1]), mix(a[2], b[2])];
  }
  function drawSky() {
    const p = here(), alt = sunAlt(Date.now(), p.lat, p.lng);
    const c = skyColor(alt);
    return () => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, `rgb(${c[0]})`);
      gr.addColorStop(0.62, `rgb(${c[0].map((v, k) => Math.round(v * 0.45 + c[1][k] * 0.55))})`);
      gr.addColorStop(1, `rgb(${c[1]})`);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const st = clamp((-alt - 5) / 8, 0, 1);
      if (st > 0) starfield(Math.round(W * H / 1500), 31, st, 1.8);
      const label = alt > 6 ? '昼' : alt > -1 ? (new Date().getHours() < 12 ? '日の出のころ' : '日の入りのころ') : alt > -12 ? (new Date().getHours() < 12 ? '夜明け前' : '夕暮れ') : '夜';
      info(`今の空（${label}・太陽の高さ ${Math.round(alt)}°）`);
      credit('');
    };
  }

  const BG = {
    fullmoon: { make: () => drawMoon(true), every: 0 },
    moon: { make: () => drawMoon(false), every: 30 },
    planets: { make: drawPlanets, every: 60 },
    nebula: { make: drawNebula, every: 0, daily: true },
    milkyway: { make: drawMilkyWay, every: 0 },
    earthday: { make: () => drawEarth(false), every: 0, home: true },
    earth: { make: () => drawEarth(true), every: 5, home: true },
    digitalearth: { make: drawDigitalEarth, every: 5, home: true },
    sky: { make: drawSky, every: 1, home: true },
  };

  const info = (s) => { $('bc-info').textContent = s; };
  const credit = (s) => { $('bc-credit').textContent = s; };

  let bgToken = 0, bgAt = 0, bgKey = '';
  async function render() {
    const type = settings.cfBg;
    const def = BG[type];
    const token = ++bgToken;
    bgAt = Date.now();
    bgKey = stateKey();
    const r = $('bc-clock').getBoundingClientRect();
    CX = r.width ? r.left + r.width / 2 : W / 2;
    CY = r.height ? r.top + r.height / 2 : H / 2;
    big.classList.toggle('has-bg', !!def);
    cv.style.opacity = settings.cfBright;
    if (!def) { g.clearRect(0, 0, W, H); info(''); credit(''); return; }
    let draw;
    try { draw = await def.make(); } catch (e) { info('背景の画像を読み込めませんでした'); return; }
    if (token !== bgToken) return;   // 読み込み中に別の背景が選ばれた
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    draw();
  }
  // 描き直しが必要か（時間の経過、日付、現在地）
  function stateKey() {
    const def = BG[settings.cfBg] || {};
    const d = new Date();
    return [settings.cfBg, def.daily ? d.toDateString() : '', def.home ? JSON.stringify(here()) : ''].join('|');
  }
  function check() {
    const def = BG[settings.cfBg];
    if (!def) return;
    if (stateKey() !== bgKey || (def.every && Date.now() - bgAt > def.every * 60000)) render();
  }

  // ================================================================ 設定
  function sync() {
    $('opt-cfstyle').value = settings.cfStyle;
    $('opt-cfbg').value = settings.cfBg;
    $('opt-cfbright').value = settings.cfBright;
    $('opt-cfdate').checked = settings.cfDate;
    $('opt-cfdigital').checked = settings.cfDigital;
    $('opt-cfsec').checked = settings.cfSec;
    $('row-cfdigital').classList.toggle('hidden', settings.cfStyle === 'digital');
    $('lbl-cfsec').textContent = settings.cfStyle === 'digital' ? '秒' : '秒針';
  }
  $('btn-settings').addEventListener('click', sync);
  const on = (id, ev, fn) => $(id).addEventListener(ev, (e) => { fn(e.target); saveSettings(); });
  on('opt-cfstyle', 'change', (t) => { settings.cfStyle = t.value; if (CLOCK_ONLY) { build(); render(); } sync(); });
  on('opt-cfbg', 'change', (t) => { settings.cfBg = t.value; if (CLOCK_ONLY) render(); });
  on('opt-cfbright', 'input', (t) => { settings.cfBright = parseFloat(t.value); cv.style.opacity = settings.cfBright; });
  on('opt-cfdate', 'change', (t) => { settings.cfDate = t.checked; if (CLOCK_ONLY) { build(); render(); } });
  on('opt-cfdigital', 'change', (t) => { settings.cfDigital = t.checked; if (CLOCK_ONLY) { build(); render(); } });
  on('opt-cfsec', 'change', (t) => { settings.cfSec = t.checked; if (CLOCK_ONLY) build(); });

  function start() {
    resize();
    build();
    loop();
    render();
    setInterval(check, 15 * 1000);
    let rt = null;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); render(); }, 300); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  }

  return { start, render, debug: () => ({ moon: moonPhase(Date.now()), sun: sun(Date.now()), planets: PLANETS.map((p) => [p[0], planetPos(p, Date.now()).lon / RAD]) }) };
})();

if (CLOCK_ONLY) ClockFace.start();
