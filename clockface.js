'use strict';
/*
 * 時計だけの画面：時計の種類と背景
 *  - 時計：針の時計（いつもの／リアル／駅／金と黒／ローマ数字／カラフル／シンプル／ネオン）、
 *          変わった時計（リング／24時間／十二支）、数字の時計（デジタル／LED／めくり式／ニキシー管／ことば）
 *  - 背景：今の様子（雨雲レーダー／ひまわりから見た地球／今の太陽）、月（満月／今の月）、
 *          宇宙（今の星空／太陽系の惑星／星雲／天の川／オーロラ）、地球（いつも昼／今の昼と夜／夜の地球／デジタル）、
 *          空と色（今の空の色／木の板／好きな色／好きな写真）
 * 月と地球は NASA の画像（img/ に同梱）を球に貼って描き、星は同梱の星表（img/stars.json）から描く。
 * 天体の位置は端末の時計から計算する。通信するのは「今の様子」の背景を選んだときだけ
 * （雨雲：気象庁と国土地理院、ひまわり：気象庁、太陽：NASA の SDO）。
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

    // シンプル：数字のない文字盤に、金属の目盛りと、面取りした金属の針。針と目盛りには影を付ける（文字盤は透明で、背景が見える）
    minimal: () => {
      let idx = '';
      for (let i = 0; i < 12; i++) {
        const big = i === 0;
        idx += `<g transform="rotate(${i * 30})"><rect x="${big ? -2.4 : -1.7}" y="-93" width="${big ? 4.8 : 3.4}" height="${big ? 15 : 12}" rx="${big ? 1.2 : 0.9}" fill="url(#km-idx)"/>` +
          `<rect x="${big ? -2.4 : -1.7}" y="-93" width="${big ? 2.4 : 1.7}" height="${big ? 15 : 12}" rx="${big ? 1.2 : 0.9}" fill="rgba(255,255,255,.35)"/></g>`;
      }
      let dots = '';
      for (let i = 0; i < 60; i++) {
        if (i % 5 === 0) continue;
        const a = i * 6 * RAD;
        dots += `<circle cx="${f2(Math.sin(a) * 90)}" cy="${f2(-Math.cos(a) * 90)}" r=".75" fill="rgba(255,255,255,.55)"/>`;
      }
      // 針：左右で明るさを変えて、真ん中に稜線のある面取りに見せる
      const hand = (cls, len, w, tail) =>
        `<g class="${cls}"><path d="M0,${tail} L${-w},${tail - 2} L${-w * 0.62},${-len + 4} L0,${-len} Z" fill="url(#km-l)"/>` +
        `<path d="M0,${tail} L${w},${tail - 2} L${w * 0.62},${-len + 4} L0,${-len} Z" fill="url(#km-r)"/></g>`;
      return '<defs>' +
        '<linearGradient id="km-idx" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e949b"/><stop offset=".5" stop-color="#f4f6f8"/><stop offset="1" stop-color="#7a8087"/></linearGradient>' +
        '<linearGradient id="km-l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c9ced4"/></linearGradient>' +
        '<linearGradient id="km-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9bfc6"/><stop offset="1" stop-color="#7f868e"/></linearGradient>' +
        '<radialGradient id="km-cap" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#c3c8ce"/><stop offset="1" stop-color="#6c737b"/></radialGradient>' +
        '<filter id="km-sh" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.3"/><feOffset dx="1.2" dy="2.2"/>' +
        '<feComponentTransfer><feFuncA type="linear" slope=".55"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
        '</defs>' +
        dots + `<g filter="url(#km-sh)">${idx}</g>` +
        '<g filter="url(#km-sh)">' +
        hand('cf-h', 50, 3.6, 12) + hand('cf-m', 82, 2.7, 14) +
        '<g class="cf-s"><line x1="0" y1="20" x2="0" y2="-86" stroke="#ff9f0a" stroke-width="1" stroke-linecap="round"/>' +
        '<rect x="-1.6" y="9" width="3.2" height="13" rx="1.6" fill="#ff9f0a"/></g>' +
        '<circle r="4.6" fill="url(#km-cap)"/><circle r="1.6" fill="#ff9f0a"/>' +
        '</g>';
    },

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

    // 駅のホームにあるような、白い文字盤に太い棒の目盛り
    station: () =>
      '<circle r="99" fill="#1c1e22"/><circle r="94" fill="#fbfbf8"/>' +
      ticks(60, (i) => (i % 5 === 0 ? [64, 88, 'ma'] : [81, 88, 'mi'])).replace(/class="ma"/g, 'stroke="#111" stroke-width="6.5"').replace(/class="mi"/g, 'stroke="#111" stroke-width="2.2"') +
      '<g class="cf-h"><rect x="-5.4" y="-56" width="10.8" height="72" fill="#111"/></g>' +
      '<g class="cf-m"><rect x="-3.9" y="-85" width="7.8" height="105" fill="#111"/></g>' +
      '<g class="cf-s"><line x1="0" y1="26" x2="0" y2="-82" stroke="#d0021b" stroke-width="1.8"/></g>' +
      '<circle r="3.2" fill="#d0021b"/>',

    // 金の縁と黒い文字盤
    gold: () => {
      let idx = '';
      for (let i = 0; i < 12; i++) {
        idx += i === 0
          ? '<rect x="-6.2" y="-86" width="4.6" height="18" fill="url(#kg-idx)"/><rect x="1.6" y="-86" width="4.6" height="18" fill="url(#kg-idx)"/>'
          : `<rect transform="rotate(${i * 30})" x="-2.3" y="-86" width="4.6" height="${i % 3 === 0 ? 18 : 13}" fill="url(#kg-idx)"/>`;
      }
      return '<defs><linearGradient id="kg-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7e3a1"/><stop offset=".45" stop-color="#b8892f"/><stop offset=".7" stop-color="#f0d27a"/><stop offset="1" stop-color="#6e4d12"/></linearGradient>' +
        '<radialGradient id="kg-dial" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="#2c2c31"/><stop offset="1" stop-color="#09090b"/></radialGradient>' +
        '<linearGradient id="kg-idx" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f6a22"/><stop offset=".5" stop-color="#fbe7a6"/><stop offset="1" stop-color="#8f6a22"/></linearGradient></defs>' +
        '<circle r="99" fill="url(#kg-rim)"/><circle r="91" fill="url(#kg-dial)"/>' +
        ticks(60, (i) => (i % 5 === 0 ? null : [86, 89, 'mi'])).replace(/class="mi"/g, 'stroke="#b8892f" stroke-width=".8"') + idx +
        '<g class="cf-h"><path d="M0,-50 L4.8,-8 L0,10 L-4.8,-8 Z" fill="url(#kg-idx)"/></g>' +
        '<g class="cf-m"><path d="M0,-82 L3.8,-8 L0,12 L-3.8,-8 Z" fill="url(#kg-idx)"/></g>' +
        '<g class="cf-s"><line x1="0" y1="20" x2="0" y2="-86" stroke="#f0d27a" stroke-width=".9"/></g>' +
        '<circle r="4" fill="#f0d27a"/>';
    },

    // 色とりどりの数字。外側に分の数字（5・10・15…）があるので、時計の読み方の練習にもなる
    kids: () => {
      const COL = ['#ff5a5f', '#ff9f1c', '#f4c20d', '#58c46b', '#2ec4b6', '#3a86ff', '#8338ec', '#ff006e', '#fb5607', '#06b88a', '#118ab2', '#ef476f'];
      let s = '<circle r="98" fill="#fffdf6" stroke="#ffd23f" stroke-width="4"/>' +
        ticks(60, (i) => (i % 5 === 0 ? [75, 81, 'ma'] : [78, 81, 'mi'])).replace(/class="ma"/g, 'stroke="#8d939c" stroke-width="1.8"').replace(/class="mi"/g, 'stroke="#c9ccd2" stroke-width=".9"');
      for (let i = 0; i < 12; i++) {
        const a = i * 30 * RAD;
        s += `<text x="${f2(Math.sin(a) * 88)}" y="${f2(-Math.cos(a) * 88)}" class="k-kmin">${i * 5}</text>`;
        const b = (i + 1) * 30 * RAD, x = f2(Math.sin(b) * 60), y = f2(-Math.cos(b) * 60);
        s += `<circle cx="${x}" cy="${y}" r="11.5" fill="${COL[i]}"/><text x="${x}" y="${y}" class="k-knum">${i + 1}</text>`;
      }
      return s +
        '<g class="cf-h"><line x1="0" y1="8" x2="0" y2="-40" stroke="#ff5a5f" stroke-width="8" stroke-linecap="round"/></g>' +
        '<g class="cf-m"><line x1="0" y1="10" x2="0" y2="-70" stroke="#3a86ff" stroke-width="5" stroke-linecap="round"/></g>' +
        '<g class="cf-s"><line x1="0" y1="14" x2="0" y2="-76" stroke="#444" stroke-width="1.4" stroke-linecap="round"/></g>' +
        '<circle r="5" fill="#f4c20d" stroke="#fff" stroke-width="1.5"/>';
    },

    // 時・分・秒の輪が伸びていく。真ん中に時刻
    ring: () => {
      const arc = (cls, r, w, col) => {
        const c = f2(2 * Math.PI * r);
        return `<circle r="${r}" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="${w}"/>` +
          `<circle class="${cls}" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" transform="rotate(-90)" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-c="${c}"/>`;
      };
      return arc('k-rh', 60, 12, '#ff5e8a') + arc('k-rm', 76, 10, '#43c6f0') + `<g class="k-ss">${arc('k-rs', 90, 5, '#b6f05a')}</g>` +
        '<text class="k-rt" y="-3"></text><text class="k-rsec k-ss" y="24"></text>';
    },

    // 24時間でひと回り。上が正午、下が真夜中。明るいところが今日の昼（日の出〜日の入り）
    h24: () => {
      const t = sunTimes(new Date());
      const ang = (hr) => (hr / 24 * 360 + 180) % 360;
      let s = '<defs><linearGradient id="k24-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe8a3"/><stop offset="1" stop-color="#7cc3f5"/></linearGradient></defs>' +
        '<circle r="98" fill="#0f1729" stroke="rgba(255,255,255,.3)" stroke-width="1.5"/><circle r="66" fill="#16223c"/>';
      if (t.rise != null && t.set != null) s += sector(ang(t.rise), ang(t.set), 66, 'url(#k24-day)');
      else if (t.up) s += '<circle r="66" fill="url(#k24-day)"/>';   // 白夜
      s += ticks(96, (i) => (i % 4 === 0 ? [86, 95, 'ma'] : [91, 95, 'mi'])).replace(/class="ma"/g, 'stroke="rgba(255,255,255,.85)" stroke-width="1.6"').replace(/class="mi"/g, 'stroke="rgba(255,255,255,.35)" stroke-width=".7"');
      for (let hr = 0; hr < 24; hr++) {
        const a = ang(hr) * RAD, k = hr % 6 === 0;
        s += `<text x="${f2(Math.sin(a) * 76)}" y="${f2(-Math.cos(a) * 76)}" class="k-24n${k ? ' big' : ''}">${hr}</text>`;
      }
      const hm = (h) => (h == null ? '--:--' : `${Math.floor(h)}:${pad(Math.floor((h % 1) * 60))}`);
      return s + `<text class="k-24t" y="40">日の出 ${hm(t.rise)}　日の入り ${hm(t.set)}</text>` +
        '<g class="cf-m"><line x1="0" y1="10" x2="0" y2="-90" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g>' +
        '<g class="cf-day"><line x1="0" y1="0" x2="0" y2="-52" stroke="#ffd34d" stroke-width="3.2" stroke-linecap="round"/>' +
        '<circle cy="-56" r="7.5" fill="#ffd34d" stroke="#7a5200" stroke-width="1"/></g>' +
        '<g class="cf-s"><line x1="0" y1="14" x2="0" y2="-92" stroke="#ff4d6a" stroke-width="1"/></g>' +
        '<circle r="4" fill="#fff"/>';
    },

    // 十二支の時計（昔の時刻）。上が午（正午）、下が子（真夜中）。針は1日でひと回り
    eto: () => {
      const ETO = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
      const KANA = ['ね', 'うし', 'とら', 'う', 'たつ', 'み', 'うま', 'ひつじ', 'さる', 'とり', 'いぬ', 'い'];
      const t = sunTimes(new Date());
      const ang = (hr) => (hr / 24 * 360 + 180) % 360;
      let s = '<defs><radialGradient id="ke-paper" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="#f8f1df"/><stop offset="1" stop-color="#e3d2ab"/></radialGradient>' +
        '<linearGradient id="ke-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a4e2a"/><stop offset="1" stop-color="#3b2312"/></linearGradient></defs>' +
        '<circle r="99" fill="url(#ke-rim)"/><circle r="93" fill="url(#ke-paper)"/>';
      if (t.rise != null && t.set != null) s += sector(ang(t.rise), ang(t.set), 93, 'rgba(255,190,90,.16)');   // 昼の間
      for (let i = 0; i < 12; i++) {
        const b = (180 + 15 + i * 30) * RAD;
        s += `<line x1="${f2(Math.sin(b) * 40)}" y1="${f2(-Math.cos(b) * 40)}" x2="${f2(Math.sin(b) * 93)}" y2="${f2(-Math.cos(b) * 93)}" stroke="#6b5236" stroke-width=".8"/>`;
        for (let k = 1; k < 4; k++) {
          const c = (180 + 15 + i * 30 + k * 7.5) * RAD;
          s += `<line x1="${f2(Math.sin(c) * 88)}" y1="${f2(-Math.cos(c) * 88)}" x2="${f2(Math.sin(c) * 93)}" y2="${f2(-Math.cos(c) * 93)}" stroke="#6b5236" stroke-width=".6"/>`;
        }
        const a = (180 + i * 30) * RAD;
        s += `<text x="${f2(Math.sin(a) * 72)}" y="${f2(-Math.cos(a) * 72)}" class="k-eto">${ETO[i]}</text>`;
        s += `<text x="${f2(Math.sin(a) * 54)}" y="${f2(-Math.cos(a) * 54)}" class="k-etok">${KANA[i]}</text>`;
      }
      return s + '<circle r="40" fill="none" stroke="#6b5236" stroke-width=".8"/>' +
        '<text class="k-etonow" y="21"></text><text class="k-etobell" y="32"></text>' +
        '<g class="cf-day"><path d="M0,-88 L3,-30 L1.6,0 L-1.6,0 L-3,-30 Z" fill="#8b1e1e"/></g>' +
        '<circle r="4.2" fill="#3b2312"/>';
    },
  };
  // 時計を描くときに使う：扇形
  function sector(a1, a2, r, fill) {
    const p = (a) => `${f2(Math.sin(a * RAD) * r)},${f2(-Math.cos(a * RAD) * r)}`;
    const large = ((a2 - a1 + 360) % 360) > 180 ? 1 : 0;
    return `<path d="M0,0 L${p(a1)} A${r},${r} 0 ${large} 1 ${p(a2)} Z" fill="${fill}"/>`;
  }

  // 数字の時計（HTML で作る）。data-w / data-h は文字の大きさ 1 に対する幅と高さで、fit() が画面に合わせる
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', ' ': '' };
  function segDigit(x, id) {   // 7セグメントの1けた（幅 60・高さ 100）
    const Hs = (yc) => `${x + 7},${yc} ${x + 12},${yc - 5} ${x + 38},${yc - 5} ${x + 43},${yc} ${x + 38},${yc + 5} ${x + 12},${yc + 5}`;
    const Vs = (xc, y1, y2) => `${xc},${y1 + 2} ${xc + 5},${y1 + 7} ${xc + 5},${y2 - 7} ${xc},${y2 - 2} ${xc - 5},${y2 - 7} ${xc - 5},${y1 + 7}`;
    const P = { a: Hs(10), g: Hs(50), d: Hs(90), f: Vs(x + 5, 10, 50), b: Vs(x + 45, 10, 50), e: Vs(x + 5, 50, 90), c: Vs(x + 45, 50, 90) };
    return `<g data-d="${id}">` + Object.keys(P).map((k) => `<polygon data-s="${k}" points="${P[k]}"/>`).join('') + '</g>';
  }
  const HTML = {
    digital: () => '<div class="k-dig"><span class="k-hm"></span><span class="k-ss"></span></div>',
    seg7: () => {
      const sec = settings.cfSec;
      let s = segDigit(0, 'h1') + segDigit(60, 'h2') + '<circle cx="130" cy="32" r="5.5" class="on"/><circle cx="130" cy="70" r="5.5" class="on"/>' +
        segDigit(150, 'm1') + segDigit(210, 'm2');
      let w = 270;
      if (sec) {
        s += '<g transform="translate(282,45) scale(.55)">' + segDigit(0, 's1') + segDigit(60, 's2') + '</g>';
        w = 282 + 66 + 6;
      }
      return `<div class="k-seg" data-w="${(w / 100).toFixed(2)}" data-h="1.05"><svg viewBox="-4 0 ${w + 4} 100" style="width:${((w + 4) / 100).toFixed(2)}em;height:1em"><g transform="skewX(-6) translate(6,0)">${s}</g></svg></div>`;
    },
    flip: () => {
      const sec = settings.cfSec;
      return `<div class="k-flip" data-w="${sec ? 3.5 : 2.8}" data-h="1.4"><div class="fc" data-k="h"><span></span></div><div class="fc" data-k="m"><span></span></div>` +
        (sec ? '<div class="fc fs" data-k="s"><span></span></div>' : '') + '</div>';
    },
    nixie: () => {
      const sec = settings.cfSec;
      const tube = (k) => `<span class="nx"><b data-k="${k}"></b></span>`;
      const colon = '<span class="nc"><i></i><i></i></span>';
      return `<div class="k-nixie" data-w="${sec ? 5.6 : 3.7}" data-h="1.6">${tube('h1')}${tube('h2')}${colon}${tube('m1')}${tube('m2')}` +
        (sec ? colon + tube('s1') + tube('s2') : '') + '</div>';
    },
    words: () => `<div class="k-words" data-w="4.6" data-h="${settings.cfSec ? 3.3 : 2.9}"><div class="w1"></div><div class="w2"></div><div class="w3"></div><div class="w4 k-ss"></div></div>`,
  };
  // 数字だけの時計（下の「デジタルの時刻」は出さない）
  const TEXTUAL = { digital: 1, seg7: 1, flip: 1, nixie: 1, words: 1, ring: 1 };
  const KAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const kan = (n) => (n < 10 ? (n ? KAN[n] : '零') : (n >= 20 ? KAN[Math.floor(n / 10)] : '') + '十' + KAN[n % 10]);

  let style = '', builtDay = '';
  const validStyle = (v) => (STYLES[v] || HTML[v] ? v : 'standard');
  function build() {
    style = validStyle(settings.cfStyle);
    builtDay = new Date().toDateString();
    const box = $('bc-clock');
    if (HTML[style]) box.innerHTML = HTML[style]();
    else box.innerHTML = `<svg class="cf-${style}" viewBox="-100 -100 200 200" role="img" aria-label="時計">${STYLES[style]()}</svg>`;
    big.classList.toggle('cf-is-digital', style === 'digital');
    big.classList.toggle('cf-is-html', !!HTML[style]);
    big.classList.toggle('no-sec', !settings.cfSec);
    const digital = settings.cfDigital && !TEXTUAL[style];
    big.classList.toggle('no-text', !settings.cfDate && !digital);
    syncRows();
    lastText = ''; lastVals = {};
    fit();
    tick();
  }
  // 数字の時計の文字の大きさを、画面に収まるように決める
  function fit() {
    const el = $('bc-clock').firstElementChild;
    if (!el || !el.getAttribute('data-w')) return;
    const w = parseFloat(el.getAttribute('data-w')), h = parseFloat(el.getAttribute('data-h'));
    const vw = window.innerWidth, vh = window.innerHeight;
    const room = big.classList.contains('no-text') ? 0.7 : 0.56;
    el.style.fontSize = Math.max(20, Math.min(vw * 0.88 / w, vh * room / h)).toFixed(1) + 'px';
  }

  let lastText = '', lastVals = {};
  const changed = (k, v) => { if (lastVals[k] === v) return false; lastVals[k] = v; return true; };
  const UPD = {
    digital: (d, hm, S) => {
      big.querySelector('.k-hm').textContent = hm;
      big.querySelector('.k-ss').textContent = ':' + pad(S);
    },
    ring: (d, hm, S) => {
      const M = d.getMinutes(), h = (d.getHours() % 12) + M / 60;
      const set = (cls, frac) => { const e = big.querySelector('.' + cls); const c = parseFloat(e.getAttribute('data-c')); e.setAttribute('stroke-dashoffset', f2(c * (1 - frac))); };
      set('k-rh', h / 12); set('k-rm', (M + S / 60) / 60); set('k-rs', S / 60);
      big.querySelector('.k-rt').textContent = hm;
      big.querySelector('.k-rsec').textContent = pad(S);
    },
    seg7: (d, hm, S) => {
      const H = d.getHours(), M = d.getMinutes();
      const v = { h1: H >= 10 ? String(Math.floor(H / 10)) : ' ', h2: String(H % 10), m1: String(Math.floor(M / 10)), m2: String(M % 10), s1: String(Math.floor(S / 10)), s2: String(S % 10) };
      Object.keys(v).forEach((k) => {
        if (!changed(k, v[k])) return;
        const g = big.querySelector(`[data-d="${k}"]`);
        if (!g) return;
        const on = SEG[v[k]];
        g.querySelectorAll('polygon').forEach((p) => p.setAttribute('class', on.indexOf(p.getAttribute('data-s')) >= 0 ? 'on' : ''));
      });
    },
    flip: (d, hm, S) => {
      const v = { h: String(d.getHours()), m: pad(d.getMinutes()), s: pad(S) };
      big.querySelectorAll('.fc').forEach((c) => {
        const k = c.getAttribute('data-k');
        if (!changed(k, v[k])) return;
        c.firstElementChild.textContent = v[k];
        c.classList.remove('chg'); void c.offsetWidth; c.classList.add('chg');
      });
    },
    nixie: (d, hm, S) => {
      const H = d.getHours(), M = d.getMinutes();
      const v = { h1: String(Math.floor(H / 10)), h2: String(H % 10), m1: String(Math.floor(M / 10)), m2: String(M % 10), s1: String(Math.floor(S / 10)), s2: String(S % 10) };
      big.querySelectorAll('.nx b').forEach((b) => { const k = b.getAttribute('data-k'); if (changed(k, v[k])) b.textContent = v[k]; });
    },
    words: (d, hm, S) => {
      const H = d.getHours(), M = d.getMinutes();
      const v = [H < 12 ? '午前' : '午後', kan(H % 12 === 0 && H >= 12 ? 12 : H % 12) + '時', M ? kan(M) + '分' : 'ちょうど', kan(S) + '秒'];
      if (H === 0) v[1] = '零時';
      ['.w1', '.w2', '.w3', '.w4'].forEach((sel, i) => { if (changed(sel, v[i])) big.querySelector(sel).textContent = v[i]; });
    },
    eto: (d) => {
      const BELL = ['夜九つ', '夜八つ', '暁七つ', '明け六つ', '朝五つ', '昼四つ', '昼九つ', '昼八つ', '夕七つ', '暮れ六つ', '夜五つ', '夜四つ'];
      const ETO = '子丑寅卯辰巳午未申酉戌亥';
      const i = Math.floor(((d.getHours() + d.getMinutes() / 60 + 1) % 24) / 2);
      if (!changed('eto', i)) return;
      big.querySelector('.k-etonow').textContent = ETO[i] + 'の刻';
      big.querySelector('.k-etobell').textContent = BELL[i];
    },
  };

  function tick() {
    const d = new Date();
    if ((style === 'h24' || style === 'eto') && builtDay !== d.toDateString()) { build(); return; }   // 日の出・日の入りを描き直す
    const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    const rot = (sel, deg) => { const e = big.querySelector(sel); if (e) e.setAttribute('transform', `rotate(${deg})`); };
    rot('.cf-h', f2(h * 30));
    rot('.cf-m', f2(m * 6));
    rot('.cf-s', s * 6);
    rot('.cf-day', f2(((d.getHours() + m / 60) / 24 * 360 + 180) % 360));
    const hm = `${d.getHours()}:${pad(d.getMinutes())}`;
    if (UPD[style]) UPD[style](d, hm, s);
    const date = settings.cfDate ? `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）` : '';
    const time = settings.cfDigital && !TEXTUAL[style] ? hm : '';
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
  // 今日の日の出・日の入り（時、端末の時刻で）。5分ごとに太陽の高さを調べて求める
  function sunTimes(date) {
    const p = here(), d0 = new Date(date); d0.setHours(0, 0, 0, 0);
    const T0 = d0.getTime(), H0 = -0.833;
    let rise = null, set = null, prev = sunAlt(T0, p.lat, p.lng);
    for (let k = 1; k <= 288; k++) {
      const a = sunAlt(T0 + k * 300000, p.lat, p.lng);
      const f = (H0 - prev) / (a - prev);
      if (rise == null && prev < H0 && a >= H0) rise = (k - 1 + f) / 12;
      if (set == null && prev >= H0 && a < H0) set = (k - 1 + f) / 12;
      prev = a;
    }
    return { rise, set, up: prev >= H0 };
  }
  // 月の黄経・黄緯（ラジアン）
  function moonPos(t) {
    const d = daysJ2000(t);
    const Mm = (134.963 + 13.064993 * d) * RAD, D = (297.850 + 12.190749 * d) * RAD, Ms = (357.529 + 0.98560028 * d) * RAD;
    const F = (93.272 + 13.229350 * d) * RAD;
    const lon = 218.316 + 13.176396 * d + 6.289 * Math.sin(Mm) - 1.274 * Math.sin(Mm - 2 * D) + 0.658 * Math.sin(2 * D) -
      0.186 * Math.sin(Ms) - 0.059 * Math.sin(2 * Mm - 2 * D) - 0.057 * Math.sin(Mm - 2 * D + Ms);
    return { lon: lon * RAD, lat: 5.128 * Math.sin(F) * RAD };
  }
  // 黄道座標 → 赤道座標（赤経・赤緯、ラジアン）
  function eclToEq(lon, lat) {
    const e = 23.439 * RAD;
    return {
      ra: Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(lat) * Math.sin(e), Math.cos(lon)),
      dec: Math.asin(Math.sin(lat) * Math.cos(e) + Math.cos(lat) * Math.sin(e) * Math.sin(lon)),
    };
  }
  const gmst = (t) => (280.46061837 + 360.98564736629 * daysJ2000(t)) * RAD;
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
  // 北黄極（地球の公転面の真上・北側）から見下ろした図で、画面の右が春分点の方向。惑星は左回り（反時計回り）に進む。
  // 一番外の海王星の軌道を画面の長い辺の端に合わせるので、画面の外や時計の下に隠れる惑星もある
  function drawPlanets() {
    const now = Date.now();
    const pos = PLANETS.map((p) => planetPos(p, now));
    return () => {
      starfield(Math.round(W * H / 1800), 23, 0.7);
      const cx = CX, cy = CY, u = Math.min(W, H) / 100;
      const Rmax = Math.max(cx, W - cx, cy, H - cy) - 2.4 * u;   // 海王星の軌道が画面の端に来るように
      const sc = (r) => Rmax * (0.12 + 0.88 * Math.sqrt(r / 30.1));   // 遠い惑星ほど縮める
      glow(cx, cy, 0, u * 16, '255,190,80', 0.55);
      const sg = g.createRadialGradient(cx - u, cy - u, u * 0.5, cx, cy, u * 5);
      sg.addColorStop(0, '#fffbe6'); sg.addColorStop(0.5, '#ffd36b'); sg.addColorStop(1, '#ff9d2e');
      g.beginPath(); g.arc(cx, cy, u * 5, 0, 7); g.fillStyle = sg; g.fill();
      PLANETS.forEach((p, i) => {
        g.beginPath(); g.arc(cx, cy, sc(pos[i].a), 0, 7);
        g.strokeStyle = 'rgba(160,180,220,0.22)'; g.lineWidth = 1; g.stroke();
      });
      PLANETS.forEach((p, i) => {
        const r = sc(pos[i].r), a = pos[i].lon;
        const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a), s = p[13] * u * 2.3;
        glow(x, y, s * 0.9, s * 1.9, '255,255,255', 0.06);
        const ring = p[0] === '土星';
        if (ring) {   // 輪（奥側）
          g.save(); g.translate(x, y); g.rotate(-0.35); g.scale(1, 0.34);
          g.beginPath(); g.arc(0, 0, s * 2.05, Math.PI, 2 * Math.PI); g.strokeStyle = 'rgba(230,205,140,0.75)'; g.lineWidth = s * 0.55; g.stroke();
          g.restore();
        }
        g.save(); g.beginPath(); g.arc(x, y, s, 0, 7); g.clip();
        g.fillStyle = p[12]; g.fillRect(x - s, y - s, 2 * s, 2 * s);
        if (p[0] === '木星') {   // しま模様
          g.fillStyle = 'rgba(150,95,55,0.4)';
          [-0.45, -0.15, 0.2, 0.5].forEach((k, j) => g.fillRect(x - s, y + k * s, 2 * s, s * (j % 2 ? 0.12 : 0.18)));
        }
        // 太陽の側を明るく、反対側を暗くする
        const lx = -Math.cos(a), ly = Math.sin(a);
        const gr = g.createRadialGradient(x + lx * s * 0.5, y + ly * s * 0.5, 0, x + lx * s * 0.5, y + ly * s * 0.5, s * 1.7);
        gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(0.35, 'rgba(255,255,255,0)');
        gr.addColorStop(0.7, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0.85)');
        g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s);
        g.restore();
        if (ring) {   // 輪（手前側）
          g.save(); g.translate(x, y); g.rotate(-0.35); g.scale(1, 0.34);
          g.beginPath(); g.arc(0, 0, s * 2.05, 0, Math.PI); g.strokeStyle = 'rgba(235,212,150,0.85)'; g.lineWidth = s * 0.55; g.stroke();
          g.restore();
        }
      });
      info('太陽系を北から見た図（今の位置。距離は縮めています）');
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
  function lowRes(fn, div) {   // 粗く計算してから引き伸ばす（ぼかしも兼ねる）
    const k = div || 3, w = Math.ceil(W / k), h = Math.ceil(H / k), m = Math.min(w, h);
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

  // ---- 夜の地球（街の明かり）
  async function drawEarthNight() {
    const night = await tex('earth-night.jpg');
    const day = await tex('earth-day.jpg');
    const p = here();
    return () => {
      starfield(Math.round(W * H / 2200), 13, 0.8);
      const R = Math.min(W, H) * 0.46;
      glow(CX, CY, R * 0.98, R * 1.1, '60,110,220', 0.3);
      sphere(CX, CY, R, p.lat, p.lng, (px, py, pz, vx, vy, vz, col) => {
        const lat = Math.asin(pz), lon = Math.atan2(py, px);
        const o = texAt(night, lat, lon), od = texAt(day, lat, lon), k = 0.5 + 0.5 * vz;
        const hz = Math.pow(1 - vz, 2.6) * 0.5;
        col[0] = Math.min(255, (night.d[o] * 1.35 + day.d[od] * 0.03) * k + 30 * hz);
        col[1] = Math.min(255, (night.d[o + 1] * 1.25 + day.d[od + 1] * 0.04) * k + 60 * hz);
        col[2] = Math.min(255, (night.d[o + 2] * 1.0 + day.d[od + 2] * 0.09) * k + 140 * hz);
      });
      info('夜の地球（街の明かり）・真ん中が現在地');
      credit('地球の画像：NASA');
    };
  }

  // 画像を読む（失敗したら null）。cors のときは画素を読めるようにする
  function loadImg(src, cors) {
    return new Promise((res) => {
      const i = new Image();
      if (cors) i.crossOrigin = 'anonymous';
      i.onload = () => res(i);
      i.onerror = () => res(null);
      i.src = src;
    });
  }
  async function getJSON(url) {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error(url + ' ' + r.status);
    return r.json();
  }
  const utcHM = (t) => {   // "20261228022000"（UTC）→ 端末の時刻 "11:20"
    const d = new Date(Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8), +t.slice(8, 10), +t.slice(10, 12)));
    return `${d.getHours()}:${pad(d.getMinutes())}`;
  };

  // ---- 雨雲レーダー（気象庁の高解像度降水ナウキャスト。地図は国土地理院の淡色地図を暗くして使う）
  async function drawRadar() {
    const N = 'https://www.jma.go.jp/bosai/jmatile/data/nowc';
    const list = await getJSON(`${N}/targetTimes_N1.json`);
    const times = list.filter((x) => x.basetime === x.validtime && (x.elements || []).indexOf('hrpns') >= 0).map((x) => x.basetime).sort();
    const t = times[times.length - 2] || times[times.length - 1];   // 一番新しいものは画像がそろっていないことがある
    if (!t) throw new Error('no time');
    const p = here(), z = 9, n = 256 * Math.pow(2, z);
    const wx = (p.lng + 180) / 360 * n, lr = p.lat * RAD;
    const wy = (1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n;
    const x0 = wx - CX, y0 = wy - CY, w = W, h = H;
    const jobs = [];
    for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + h) / 256); ty++) {
      for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + w) / 256); tx++) {
        jobs.push(Promise.all([
          loadImg(`https://cyberjapandata.gsi.go.jp/xyz/pale/${z}/${tx}/${ty}.png`, true),
          loadImg(`${N}/${t}/none/${t}/surf/hrpns/${z}/${tx}/${ty}.png`, false),
        ]).then((r) => ({ x: tx * 256 - x0, y: ty * 256 - y0, b: r[0], r: r[1] })));
      }
    }
    const tiles = await Promise.all(jobs);
    // 地図を暗い色に置き換える（明るい陸は濃紺、線や文字は少し明るい青灰色に）
    const mc = document.createElement('canvas');
    mc.width = Math.ceil(w); mc.height = Math.ceil(h);
    const mx = mc.getContext('2d');
    mx.fillStyle = '#fff'; mx.fillRect(0, 0, mc.width, mc.height);
    tiles.forEach((o) => { if (o.b) mx.drawImage(o.b, o.x, o.y, 256, 256); });
    try {
      const im = mx.getImageData(0, 0, mc.width, mc.height), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = 1 - (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
        const sea = d[i + 2] > d[i] + 25 ? 1 : 0;   // 海は少し青く
        d[i] = 10 + 120 * v; d[i + 1] = 16 + 128 * v + 6 * sea; d[i + 2] = 28 + 140 * v + 22 * sea;
      }
      mx.putImageData(im, 0, 0);
    } catch (e) { /* 色を変えられないときは、そのまま暗くして使う */ mx.fillStyle = 'rgba(5,10,20,0.7)'; mx.fillRect(0, 0, mc.width, mc.height); }
    return () => {
      g.drawImage(mc, 0, 0, w, h);
      tiles.forEach((o) => { if (o.r) g.drawImage(o.r, o.x, o.y, 256, 256); });
      g.beginPath(); g.arc(CX, CY, 7, 0, 7); g.strokeStyle = 'rgba(255,90,140,0.95)'; g.lineWidth = 2.5; g.stroke();
      info(`雨雲 ${utcHM(t)} 観測・真ん中が現在地`);
      credit('雨雲：気象庁　地図：国土地理院', true);
    };
  }

  // ---- ひまわりから見た地球：NASA の地球（今の昼と夜）に、ひまわりの赤外の画像（今の雲）を重ねる
  async function drawHimawari() {
    const S0 = 'https://www.jma.go.jp/bosai/himawari/data/satimg';
    const list = await getJSON(`${S0}/targetTimes_fd.json`);
    const times = list.map((x) => x.basetime).sort();
    const t = times[times.length - 2] || times[times.length - 1];
    if (!t) throw new Error('no time');
    const day = await tex('earth-day.jpg'), night = await tex('earth-night.jpg');
    // 拡大率 3 の画像（メルカトル図法）のうち、ひまわりに写る範囲（東経45度〜西経135度、北緯・南緯約80度）を並べる
    const COLS = [5, 6, 7, 0], ROWS = [1, 2, 3, 4, 5, 6];
    const cc = document.createElement('canvas'); cc.width = 256 * COLS.length; cc.height = 256 * ROWS.length;
    const cx2 = cc.getContext('2d');
    const jobs = [];
    ROWS.forEach((y, j) => COLS.forEach((x, i) => {
      jobs.push(loadImg(`${S0}/${t}/fd/${t}/B13/TBB/3/${x}/${y}.jpg`, true).then((im) => { if (im) cx2.drawImage(im, i * 256, j * 256); return im; }));
    }));
    const imgs = await Promise.all(jobs);
    if (!imgs.some(Boolean)) throw new Error('no image');
    const cloud = cx2.getImageData(0, 0, cc.width, cc.height).data, CW = cc.width, CH = cc.height;
    const s = sun(Date.now());
    const Sv = [Math.cos(s.dec) * Math.cos(s.subLon), Math.cos(s.dec) * Math.sin(s.subLon), Math.sin(s.dec)];
    return () => {
      starfield(Math.round(W * H / 2200), 17, 0.8);
      const R = Math.min(W, H) * 0.46;
      glow(CX, CY, R * 0.98, R * 1.12, '90,160,255', 0.3);
      sphere(CX, CY, R, 0, 140.7, (px, py, pz, vx, vy, vz, col) => {
        const lat = Math.asin(pz), lon = Math.atan2(py, px);
        const o = texAt(day, lat, lon);
        const cz = px * Sv[0] + py * Sv[1] + pz * Sv[2];
        const w = smooth(-0.1, 0.06, cz), lit = 0.25 + 0.75 * clamp(cz * 1.6 + 0.2, 0, 1);
        const on = texAt(night, lat, lon);
        let r = day.d[o] * lit * w + night.d[on] * (1 - w) * 1.2;
        let gg = day.d[o + 1] * lit * w + night.d[on + 1] * (1 - w) * 1.1;
        let b = day.d[o + 2] * lit * w + night.d[on + 2] * (1 - w) * 0.95;
        // 雲：画像の明るさ（赤外では冷たい雲ほど白い）
        let ld = lon / RAD; if (ld < 45) ld += 360;
        const u = Math.floor((ld - 45) / 45 * 256);
        const yt = (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * 8;
        const v = Math.floor((yt - 1) * 256);
        if (u >= 0 && u < CW && v >= 0 && v < CH) {
          const c = smooth(95, 205, cloud[(v * CW + u) * 4]) * 0.95;
          const cl = 60 + 190 * w * lit;   // 夜の雲はうっすら
          r = r * (1 - c) + cl * c; gg = gg * (1 - c) + cl * c; b = b * (1 - c) + (cl + 12) * c;
        }
        const hz = Math.pow(1 - vz, 2.4) * 0.55 * w;
        col[0] = Math.min(255, r * (1 - hz) + 110 * hz);
        col[1] = Math.min(255, gg * (1 - hz) + 170 * hz);
        col[2] = Math.min(255, b * (1 - hz) + 255 * hz);
      });
      info(`ひまわりから見た地球・雲は ${utcHM(t)} の様子`);
      credit('雲：気象庁（ひまわり）　地球：NASA', true);
    };
  }

  // ---- 今の太陽（NASA の太陽観測衛星 SDO の最新の画像、波長 171Å）
  async function drawSun() {
    const im = await loadImg(`https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0171.jpg?t=${Math.floor(Date.now() / 600000)}`, false);
    if (!im) throw new Error('sun');
    return () => {
      starfield(Math.round(W * H / 2600), 19, 0.6);
      const R = Math.min(W, H) * 0.4, size = R / 0.39;   // 画像の幅に対する太陽の半径は約 0.39
      g.save();
      g.beginPath(); g.arc(CX, CY, R * 1.15, 0, 7); g.clip();
      g.drawImage(im, CX - size / 2, CY - size / 2, size, size);
      g.restore();
      const gr = g.createRadialGradient(CX, CY, R * 1.01, CX, CY, R * 1.15);   // 縁をぼかす
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
      g.fillStyle = gr; g.beginPath(); g.arc(CX, CY, R * 1.16, 0, 7); g.fill();
      info('今の太陽（NASA の衛星 SDO の最新の画像）');
      credit('太陽の画像：NASA/SDO, AIA', true);
    };
  }

  // ---- 今の星空（現在地から見た空。上が北、左が東。5等星まで）
  let starData = null;
  async function drawStars() {
    if (!starData) starData = await getJSON('img/stars.json');
    const now = Date.now(), p = here(), phi = p.lat * RAD;
    const lst = gmst(now) + p.lng * RAD;
    const altaz = (ra, dec) => {
      const ha = lst - ra;
      const sa = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha);
      const az = Math.atan2(-Math.cos(dec) * Math.sin(ha), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.sin(phi) * Math.cos(ha));
      return [Math.asin(clamp(sa, -1, 1)), az];
    };
    // 太陽・月・惑星
    const sn = sun(now), bodies = [];
    const se = eclToEq(sn.lon, 0); bodies.push(['太陽', se.ra, se.dec, '#ffd34d', 2.4]);
    const mp = moonPos(now), me = eclToEq(mp.lon, mp.lat); bodies.push(['月', me.ra, me.dec, '#e8e6dc', 2.2]);
    const ep = planetPos(PLANETS[2], now);
    const ex = ep.r * Math.cos(ep.lon), ey = ep.r * Math.sin(ep.lon);
    [0, 1, 3, 4, 5].forEach((i) => {
      const q = planetPos(PLANETS[i], now);
      const e = eclToEq(Math.atan2(q.r * Math.sin(q.lon) - ey, q.r * Math.cos(q.lon) - ex), 0);
      bodies.push([PLANETS[i][0], e.ra, e.dec, PLANETS[i][12], 1.3]);
    });
    const sunUp = sunAlt(now, p.lat, p.lng);
    return () => {
      const u = Math.min(W, H) / 800, R = Math.min(W, H) / 2 - Math.max(20, 26 * u);   // 外側に方角の文字が入るように
      const proj = (alt, az) => { const r = R * (1 - alt / (Math.PI / 2)); return [CX - r * Math.sin(az), CY - r * Math.cos(az)]; };
      // 空（太陽が出ているときは少し明るい紺）
      const day = smooth(-12, 0, sunUp);
      const gr = g.createRadialGradient(CX, CY, 0, CX, CY, R);
      gr.addColorStop(0, `rgb(${Math.round(4 + 20 * day)},${Math.round(8 + 34 * day)},${Math.round(24 + 60 * day)})`);
      gr.addColorStop(1, `rgb(${Math.round(10 + 40 * day)},${Math.round(18 + 50 * day)},${Math.round(42 + 70 * day)})`);
      g.fillStyle = gr; g.beginPath(); g.arc(CX, CY, R, 0, 7); g.fill();
      g.strokeStyle = 'rgba(140,170,220,0.35)'; g.lineWidth = 1; g.stroke();
      g.save(); g.beginPath(); g.arc(CX, CY, R, 0, 7); g.clip();
      // 星座の線
      g.strokeStyle = 'rgba(110,160,255,0.32)'; g.lineWidth = Math.max(0.8, u);
      starData.l.forEach((ln) => {
        g.beginPath(); let pen = false;
        ln.forEach((c) => {
          const a = altaz(c[0] * RAD, c[1] * RAD);
          if (a[0] < -0.05) { pen = false; return; }
          const q = proj(a[0], a[1]);
          if (pen) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]);
          pen = true;
        });
        g.stroke();
      });
      // 星（明るさで大きさ、色指数で色を変える）
      starData.s.forEach((st) => {
        const a = altaz(st[0] * RAD, st[1] * RAD);
        if (a[0] < 0) return;
        const q = proj(a[0], a[1]), mag = st[2] / 10, bv = st[3] / 10;
        const size = Math.max(0.6, (5.4 - mag) * 0.75) * u * 1.3;
        const c = bv < 0 ? [175, 200, 255] : bv < 0.5 ? [225, 232, 255] : bv < 1.0 ? [255, 244, 225] : [255, 205, 160];
        const al = clamp(0.35 + (5 - mag) * 0.18, 0.35, 1);
        if (mag < 1.5) glow(q[0], q[1], 0, size * 3, c.join(','), 0.25);
        g.fillStyle = `rgba(${c},${f2(al)})`;
        g.beginPath(); g.arc(q[0], q[1], size / 2 + 0.3, 0, 7); g.fill();
      });
      // 太陽・月・惑星
      g.font = `${Math.max(11, Math.round(13 * u))}px system-ui, -apple-system, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'top';
      const placed = [], lh = Math.max(11, 13 * u);
      const DIRS = [['北', 0], ['東', 90], ['南', 180], ['西', 270]].map((d) => { const q = proj(-0.07, d[1] * RAD); return [d[0], q[0], q[1]]; });
      DIRS.forEach((d) => placed.push([d[1], d[2] - lh / 2, lh * 1.2]));   // 方角の文字とも重ねない
      bodies.forEach((b) => {
        const a = altaz(b[1], b[2]);
        if (a[0] < 0) return;
        const q = proj(a[0], a[1]), s = b[4] * 3 * u;
        glow(q[0], q[1], 0, s * 3.5, b[0] === '太陽' ? '255,210,80' : '255,255,255', b[0] === '太陽' ? 0.6 : 0.18);
        g.beginPath(); g.arc(q[0], q[1], s, 0, 7); g.fillStyle = b[3]; g.fill();
        // 名前が重なるときは、上・右・左の順にずらす
        const w = g.measureText(b[0]).width;
        const cand = [[q[0], q[1] + s + 3 * u], [q[0], q[1] - s - 3 * u - lh], [q[0] + s + 4 * u + w / 2, q[1] - lh / 2], [q[0] - s - 4 * u - w / 2, q[1] - lh / 2]];
        const hit = (c) => placed.some((p) => Math.abs(p[0] - c[0]) < (p[2] + w) / 2 + 2 && Math.abs(p[1] - c[1]) < lh);
        const c = cand.filter((x) => !hit(x))[0] || cand[0];
        placed.push([c[0], c[1], w]);
        g.fillStyle = 'rgba(255,236,190,0.9)'; g.fillText(b[0], c[0], c[1]);
      });
      g.restore();
      // 方角
      g.fillStyle = 'rgba(200,215,240,0.8)'; g.font = `${Math.max(12, Math.round(15 * u))}px system-ui, -apple-system, sans-serif`;
      g.textBaseline = 'middle';
      DIRS.forEach((d) => g.fillText(d[0], d[1], d[2]));
      info(sunUp > -6 ? '今の星空（明るいので実際には見えにくい時間です）' : '今の星空（現在地から見た空。上が北・左が東）');
      credit('');
    };
  }

  // ---- オーロラ（日ごとに形が変わる）
  function drawAurora() {
    const dt = new Date(), seed = dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate() + 500;
    const r = rng(seed), n1 = noise2(seed), n2 = noise2(seed + 1), n3 = noise2(seed + 2), ph = r() * 10;
    return () => {
      lowRes((x, y, col) => {
        let R0 = 2 + 6 * (y + 0.5), G0 = 6 + 10 * (y + 0.5), B0 = 18 + 22 * (y + 0.5);
        for (let k = 0; k < 2; k++) {   // 2本のカーテン
          const yc = -0.05 - k * 0.22 + 0.12 * Math.sin(x * (1.6 + k * 0.7) + ph + k * 2) + 0.12 * (fbm(n1, x * 1.3 + k * 5, k * 3, 3) - 0.5);
          const ray = Math.pow(fbm(k ? n3 : n2, x * (14 + k * 6) + 3 * fbm(n1, x * 2, y * 0.5 + k, 2), 0.4 + k, 4), 2.2) * 2.2;
          const below = y - yc;   // 下の端はくっきり、上はゆるやかに消える
          const a = below > 0 ? Math.exp(-below * below * 900) : Math.exp(below * (3.2 - k * 0.8));
          const it = clamp(ray * a * (0.9 - k * 0.25), 0, 1.4);
          const up = clamp(-below / 0.35, 0, 1);   // 上ほど紫に
          R0 += it * (40 + 170 * up); G0 += it * (240 - 170 * up); B0 += it * (120 + 90 * up);
        }
        col[0] = clamp(R0, 0, 255); col[1] = clamp(G0, 0, 255); col[2] = clamp(B0, 0, 255);
      });
      starfield(Math.round(W * H / 1400), seed, 0.7, 1.8);
      const rr = noise2(seed + 3);   // 山の影
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 4) {
        const v = fbm(rr, x / W * 4, 0.5, 4);
        g.lineTo(x, H * (0.86 - 0.12 * v) - H * 0.04 * Math.sin(x / W * 3 + ph));
      }
      g.lineTo(W, H); g.closePath(); g.fillStyle = '#020409'; g.fill();
      info(''); credit('');
    };
  }

  // ---- 木の板
  function drawWood() {
    const n1 = noise2(301), n2 = noise2(302), n3 = noise2(303);
    return () => {
      lowRes((x, y, col) => {
        const board = Math.floor((y + 2) / 0.42);   // 板の継ぎ目（横）
        const by = (y + 2) - board * 0.42, off = board * 7.3;
        const t = y * 26 + fbm(n1, x * 0.9 + off, y * 2.5 + off, 4) * 9;
        const ringv = 0.5 + 0.5 * Math.sin(t * Math.PI);
        const fiber = fbm(n2, x * 1.5 + off, y * 60, 3);
        const knot = fbm(n3, x * 3 + off, y * 3, 3);
        const k = 0.62 + 0.22 * ringv + 0.22 * (fiber - 0.5) + 0.12 * (knot - 0.5);
        const seam = by < 0.006 || by > 0.414 ? 0.45 : 1;
        col[0] = clamp(150 * k * seam, 0, 255); col[1] = clamp(98 * k * seam, 0, 255); col[2] = clamp(56 * k * seam, 0, 255);
      }, 2);
      const v = g.createRadialGradient(CX, CY, Math.min(W, H) * 0.3, CX, CY, Math.max(W, H) * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = v; g.fillRect(0, 0, W, H);
      info(''); credit('');
    };
  }

  // ---- 好きな色
  function drawColor() {
    return () => {
      g.fillStyle = settings.cfColor || '#20324d'; g.fillRect(0, 0, W, H);
      const v = g.createRadialGradient(CX, CY, Math.min(W, H) * 0.2, CX, CY, Math.max(W, H) * 0.8);
      v.addColorStop(0, 'rgba(255,255,255,0.06)'); v.addColorStop(1, 'rgba(0,0,0,0.35)');
      g.fillStyle = v; g.fillRect(0, 0, W, H);
      info(''); credit('');
    };
  }

  // ---- 好きな写真（この端末の中にだけ保存）
  const PHOTO_KEY = 'amagumo.photo';
  async function drawPhoto() {
    let src = null;
    try { src = localStorage.getItem(PHOTO_KEY); } catch (e) { /* 読めない */ }
    const im = src ? await loadImg(src, false) : null;
    return () => {
      if (!im) { info('設定の「写真を選ぶ」で写真を選んでください', true); credit(''); return; }
      const s = Math.max(W / im.width, H / im.height), w = im.width * s, h = im.height * s;
      g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
      info(''); credit('');
    };
  }

  let cosmosCanvas;
function makeCosmos(){
const canvas=document.createElement('canvas'),c=canvas.getContext('2d'),bg=canvas.cloneNode(),b=bg.getContext('2d'),T=Math.PI*2,S=Math.sin(T/18),C=Math.cos(T/18)
cosmosCanvas=canvas;canvas.width=bg.width=1920;canvas.height=bg.height=1080;let seed=17
function rand(){return (seed=seed*16807%2147483647)/2147483647}
const table=Float32Array.from({length:65536},rand)
function noise(x,y){
 let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
 u*=u*(3-2*u);v*=v*(3-2*v)
 let k=i+j*257
 return (table[k&65535]*(1-u)+table[k+1&65535]*u)*(1-v)+(table[k+257&65535]*(1-u)+table[k+258&65535]*u)*v
}
function clouds(x,y){let a=0;for(let w=.5;w>.003;w/=2){a+=noise(x,y)*w;x=x*2.07+27;y=y*2.07-13}return a}
function glow(g,x,y,r,col){let f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,col);f.addColorStop(1,'transparent');g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r)}
let sky=b.createImageData(1920,1080)
for(let y=0,k=0;y<1080;y++)for(let x=0;x<1920;x++){
 let u=x/310,v=y/260,n=clouds(u,v),m=clouds(u+n*2,v-n*2),d=(y+.52*x-1050)/280+1.8*(n-.5),a=Math.exp(-d*d)*Math.pow(m,3)*260,p=Math.sin(u*1.6)*.5+.5
 sky.data[k++]=2+a*(.22+.62*p);sky.data[k++]=5+a*(.54-.29*p);sky.data[k++]=14+a*1.06;sky.data[k++]=255
}
b.putImageData(sky,0,0)
b.globalCompositeOperation='lighter'
for(let i=0;i<9400;i++){
 let x=rand()*1920,y=rand()*1080,r=.32+rand()**9*1.42
 b.globalAlpha=.16+rand()*.78;b.fillStyle=['#b7dfff','#fff2d6','#ddeaff'][i%3];b.fillRect(x,y,r,r)
 if(r>1.64){glow(b,x,y,8,'#68adff88');if(i%9==0){b.fillRect(x-5,y,12,.65);b.fillRect(x,y-6,.65,14)}}
}
b.globalAlpha=1;b.translate(960,540)
let radii=[188,252,322,394,536,655,762,877],period=[87.97,224.7,365.26,687,4333,10759,30687,60190],phase=[.4,3.65,2.45,5.45,.75,2.8,4.04,5.9],size=[8,14,16,11,46,36,23,22]
function project(r,t){let z=r*Math.sin(t),q=1/(1-z*C/5200);return [q*r*Math.cos(t),q*z*S,q,z]}
for(let r of radii)for(let h of [0,1]){
 b.beginPath();for(let i=0;i<=360;i++){let [x,y]=project(r,(h+i/360)*Math.PI);b.lineTo(x,y)}
 b.strokeStyle=h?'#90caff4d':'#b8ddff87';b.lineWidth=1.25;b.stroke()
}
for(let i=0;i<3700;i++){let [x,y]=project(460+32*(rand()+rand()-1),rand()*T);b.fillStyle='rgba(233,207,181,'+rand()*.7+')';b.fillRect(x,y+rand()*8-4,rand()*2,1.35)}
for(let [r,col] of [[380,'#ff481577'],[200,'#ff7314cc'],[108,'#ffbc42']])glow(b,0,0,r,col)
for(let i=0;i<5200;i++){b.rotate(rand()*T);b.fillStyle='#ff9b1705';b.fillRect(48,0,rand()**4*131,1.8)}
c.translate(960,540)
const colors=[[186,174,159],[255,195,109],[36,137,243],[232,105,62],[243,205,168],[255,220,160],[133,231,235],[62,118,255],[255,196,58]]
const tiles=colors.map((rgb,i)=>{
 let a=document.createElement('canvas'),w=a.width=a.height=i===8?160:Math.ceil(size[i]*2.6),g=a.getContext('2d'),im=g.createImageData(w,w),points=[]
 for(let j=0,k=0;j<w;j++)for(let l=0;l<w;l++,k+=4){
 let x=(l+.5)*2/w-1,y=(j+.5)*2/w-1,z=Math.sqrt(1-x*x-y*y);if(!z)continue
 let u=Math.atan2(x,z),v=Math.asin(y),n=clouds(u*4,v*4),f=.68+n*.65,col=rgb
 if(i===8){col=[255,115+164*n,12+95*n**2];f=1}
 if(i===2){if(n>.52)col=[98,169,96];if(clouds(u*7+18,v*10)>.61||Math.abs(y)>.91)col=[231,249,255]}
 if([1,4,5,7].includes(i)){let t=v+(n-.5)*.14+u*.09;f=.84+.24*noise(u*.6,t*36)+.07*Math.sin(t*39);if(i===4){if(Math.cos(t*14)<-.25)col=[194,125,83];if(((x+.33)/.24)**2+((y-.29)/.10)**2<1)col=[208,97,54]}}
 points.push([k,x,y,z,...col.map(a=>a*f)])
 }
 return (t)=>{
 let dx=-Math.cos(t),dy=-S*Math.sin(t),dz=-C*Math.sin(t)
 for(let [k,x,y,z,r,g1,bl] of points){let light=i===8?1:.30+.94*Math.sqrt(Math.max(0,x*dx+y*dy+z*dz))+.19*(1-z)**3
 im.data[k]=r*light;im.data[k+1]=g1*light;im.data[k+2]=bl*light;im.data[k+3]=Math.min(255,z*z*w*65)}
 g.putImageData(im,0,0);return a}
})
const sun=tiles[8](0)
function ring(front){
 for(let j=44;j<82;j+=.65){if(j>68&&j<72)continue
 c.beginPath();c.ellipse(0,0,j,j*.29,-.31,front?0:Math.PI,front?Math.PI:T);c.lineWidth=.8;c.strokeStyle='rgba(255,222,175,'+(.34+.45*noise(j*2,1))+')';c.stroke()}
}
let start
function frame(now){
 start??=now;c.drawImage(bg,-960,-540)
 let bodies=radii.map((r,i)=>{let t=phase[i]-(now-start)*.004*T/period[i];return [...project(r,t),i,t]})
 bodies.push([0,0,1,0,8,0])
 for(let [x,y,q,z,i,t] of bodies.sort((a,b)=>a[3]-b[3])){
 let r=size[i]||53;c.save();c.translate(x,y);c.scale(q,q)
 if(i===5)ring(false)
 if(i===8){c.shadowBlur=22;c.shadowColor='#ffad24'}
 c.drawImage(i===8?sun:tiles[i](t),-r,-r,2*r,2*r)
 if(i===5)ring(true);c.restore()
 }

 }
 return frame
}
let cosmosFrame, cosmosRAF, lastCosmos=-Infinity
function drawCosmos(){
 return ()=>{
  info('太陽系の公転　1秒＝4日（大きさ・距離は模式図）'); credit('')
  cosmosFrame ??= makeCosmos()
  const token=bgToken
  function animate(now){
   if(token!==bgToken)return
   cosmosRAF=requestAnimationFrame(animate)
   if(now-lastCosmos<40)return
   lastCosmos=now
   cosmosFrame(now)
   const w=Math.min(W,H*16/9),h=w*9/16
   g.drawImage(cosmosCanvas,(W-w)/2,H*.58-h/2,w,h)
  }
  lastCosmos=-Infinity
  animate(performance.now())
 }
}
  const BG = {
    cosmos: { make: drawCosmos },
    radar: { make: drawRadar, every: 5, home: true },
    himawari: { make: drawHimawari, every: 10 },
    sun: { make: drawSun, every: 15 },
    stars: { make: drawStars, every: 2, home: true },
    aurora: { make: drawAurora, every: 0, daily: true },
    earthnight: { make: drawEarthNight, every: 0, home: true },
    wood: { make: drawWood, every: 0 },
    color: { make: drawColor, every: 0 },
    photo: { make: drawPhoto, every: 0 },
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

  // 説明（左下）と出典（右下）。「背景の説明」を外すと出さない。ただし出典の表示が必要な画像（must）と、操作の案内（force）は出す
  let infoText = '', infoForce = false, creditText = '', creditMust = false;
  function showInfo() {
    $('bc-info').textContent = settings.cfInfo || infoForce ? infoText : '';
    $('bc-credit').textContent = settings.cfInfo || creditMust ? creditText : '';
  }
  const info = (s, force) => { infoText = s; infoForce = !!force; showInfo(); };
  const credit = (s, must) => { creditText = s; creditMust = !!must; showInfo(); };

  let bgToken = 0, bgAt = 0, bgKey = '';
  async function render() {
    const type = settings.cfBg;
    cancelAnimationFrame(cosmosRAF);
    const main = big.querySelector('.bc-main');
    main.style.transform = type === 'cosmos' ? (W < H ? 'translateY(-30vh) scale(.56)' : 'translateY(-35vh) scale(.29)') : '';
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
    try { draw = await def.make(); } catch (e) {
      if (token !== bgToken) return;
      info('背景の画像を読み込めませんでした（少したってから読み直します）', true); credit('');
      if (def.every) bgAt = Date.now() - (def.every - 2) * 60000;   // 2分後に読み直す
      else setTimeout(() => { if (token === bgToken) render(); }, 120000);
      return;
    }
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
  function syncRows() {
    const st = validStyle(settings.cfStyle);
    $('row-cfdigital').classList.toggle('hidden', !!TEXTUAL[st]);
    $('lbl-cfsec').textContent = HTML[st] || st === 'ring' ? '秒' : '秒針';
    $('row-cfsec').classList.toggle('hidden', st === 'eto');
    $('row-cfcolor').classList.toggle('hidden', settings.cfBg !== 'color');
    $('row-cfphoto').classList.toggle('hidden', settings.cfBg !== 'photo');
  }
  function sync() {
    $('opt-cfstyle').value = validStyle(settings.cfStyle);
    $('opt-cfbg').value = settings.cfBg;
    $('opt-cfbright').value = settings.cfBright;
    $('opt-cfdate').checked = settings.cfDate;
    $('opt-cfdigital').checked = settings.cfDigital;
    $('opt-cfsec').checked = settings.cfSec;
    $('opt-cfinfo').checked = settings.cfInfo;
    $('opt-cfcolor').value = settings.cfColor;
    syncRows();
  }
  $('btn-settings').addEventListener('click', sync);
  const on = (id, ev, fn) => $(id).addEventListener(ev, (e) => { fn(e.target); saveSettings(); });
  on('opt-cfstyle', 'change', (t) => { settings.cfStyle = t.value; if (CLOCK_ONLY) { build(); render(); } sync(); });
  on('opt-cfbg', 'change', (t) => { settings.cfBg = t.value; syncRows(); if (CLOCK_ONLY) render(); });
  on('opt-cfinfo', 'change', (t) => { settings.cfInfo = t.checked; showInfo(); });
  on('opt-cfcolor', 'input', (t) => { settings.cfColor = t.value; if (CLOCK_ONLY && settings.cfBg === 'color') render(); });
  // 写真：長い辺を 1600px に縮め、JPEG にしてこの端末に保存する
  $('opt-cfphoto').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const note = $('cfphoto-note');
    note.textContent = '読み込んでいます…';
    const url = URL.createObjectURL(f);
    loadImg(url, false).then((im) => {
      URL.revokeObjectURL(url);
      if (!im) { note.textContent = 'この写真は読み込めませんでした'; return; }
      const k = Math.min(1, 1600 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      let q = 0.85, data = c.toDataURL('image/jpeg', q);
      while (data.length > 1800000 && q > 0.4) { q -= 0.15; data = c.toDataURL('image/jpeg', q); }
      try { localStorage.setItem(PHOTO_KEY, data); } catch (err) { note.textContent = '写真が大きすぎて保存できませんでした'; return; }
      note.textContent = '保存しました（この端末の中にだけ保存します）';
      e.target.value = '';
      if (CLOCK_ONLY && settings.cfBg === 'photo') render();
    });
  });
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
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); fit(); render(); }, 300); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  }

  return { start, render, debug: () => ({ moon: moonPhase(Date.now()), sun: sun(Date.now()), planets: PLANETS.map((p) => [p[0], planetPos(p, Date.now()).lon / RAD]) }) };
})();

if (CLOCK_ONLY) ClockFace.start();
