/* =====================================================================
   Priceflag: "One price change, start to finish" (the homepage middle).

   Usage:
     <script src="./sections/pf-story.js" defer></script>
     const cleanup = window.initPfStory(host);

   Contract (same as the other section modules):
     - exactly one global: window.initPfStory
     - builds all of its own DOM inside `host`
     - injects its own <style> once, every selector prefixed .pfs-
     - returns cleanup() that removes listeners and observers
     - zero dependencies

   What it is, top to bottom, in the order a merchant who has never heard
   of us asks their questions:

     1. THE STORY. A pinned stage. One product (a ceramic mug in a demo
        store) goes through the whole life of a price change while you
        scroll: forecast, start on a few products, watch real orders, put
        back (one click, or automatically if the merchant turned that on). Left: four short steps. Right: one cream "store
        window" drawn as a single SVG, so every move is a cheap attribute
        write driven straight off scroll position (smooth to screen-record).
     2. TRY A PRICE. Pick a sample product, drag the price, read the
        break-even and the expected range in plain words.
     3. PROOF. Real-data results, stated plainly.

   Money is integer cents everywhere. Nothing random: every number on this
   page is fixed, so the page looks the same for every visitor and every
   recording. The numbers are a demo store's, not a merchant's, and the
   copy says so.

   No dot visuals: ranges are bands, progress is solid bars, orders are
   columns, the "today" marker is the climber.

   Scroll contract: the stage host is STEPS x 100vh + 100vh tall with a
   sticky 100vh stage, so index.html's demo target (span x SIM_P) works on
   it. With prefers-reduced-motion the story renders in its final state and
   the steps stack.
   ===================================================================== */
(function () {
  'use strict';

  var STYLE_ID = 'pfs-style';
  var SERIF = "'Hedvig Letters Serif', Georgia, Cambria, 'Times New Roman', serif";
  var SANS = "'Inter', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
  var NS = 'http://www.w3.org/2000/svg';

  var NAVY = '#030818', CREAM = '#f3ecde', INK = '#0d1f00', LIME = '#d8f24b',
      PAPER = '#fbf7ee', MUTE = '#6f6a5c', LINE = '#d9cfba', CORAL = '#e8603c';

  /* ------------------------------------------------------------------
     Story copy. One entry per step; `pill` is the stage's status chip.
     ------------------------------------------------------------------ */
  var STEPS = [
    { k: 'Forecast', h: 'See what it will do before it goes live.',
      p: 'Pick a product and a new price. You get a range, not a guess, and the break-even in plain words.',
      pill: 'Forecast' },
    { k: 'Start small', h: 'It starts on a few products.',
      p: 'Two products, then three, then all six. Every shopper sees the same price the whole time. We stage by product, never by visitor.',
      pill: 'Live on 2 of 6' },
    { k: 'Watch', h: 'Your real orders, checked every day.',
      p: 'Each day of sales lands against the range we expected, so you can see it working instead of hoping.',
      pill: 'Watching' },
    { k: 'Pause or put back', h: 'If it stops paying, it stops.',
      p: 'Two days below the range and the rollout pauses and emails you. Putting the old price back is one click. Or turn on automatic rollback and Priceflag puts it back for you.',
      pill: 'Paused' }
  ];

  /* The demo product. $24 -> $27 with a $9 unit cost:
     margin $15 -> $18, so break-even is 1 - 15/18 = 16.7% fewer units.
     The forecast expects 5% to 11% fewer: profit a day goes from
     12 x $15 = $180 to between 10.7 x $18 and 11.4 x $18. */
  var OLD = 2400, NEW = 2700;

  /* Profit a day, in whole dollars, over the last 28 days (fixed). */
  var HIST = [177, 179, 184, 183, 178, 177, 180, 179, 182, 187, 184, 178, 176, 179,
              183, 182, 180, 184, 186, 181, 176, 177, 182, 181, 183, 185, 181, 180];
  var BAND_LO = 192, BAND_HI = 205;

  /* Mugs sold a day after the change. Days 1-14 sit inside the expected
     range (9-14 a day); days 15 and 16 fall under it and pause the rollout. */
  var SOLD = [11, 12, 10, 13, 11, 12, 11, 10, 12, 13, 11, 12, 10, 11, 6, 5];
  var EXP_LO = 9, EXP_HI = 14, DAYS = 21;

  var PRODUCTS = ['Ceramic Mug', 'Canvas Tote', 'Wool Socks', 'Field Notebook', 'Coffee Beans', 'Linen Apron'];

  /* Try-a-price products. Cents and whole units; `e` is the range of price
     response we assume (low and high), the same kind of range the app
     shows as `assumption` before it has fitted a store's own orders. */
  var TRY = [
    { name: 'Ceramic Mug', price: 2400, cost: 900, units: 12, e: [-0.45, -1.0] },
    { name: 'Wool Socks', price: 1800, cost: 600, units: 20, e: [-0.9, -1.6] },
    { name: 'Coffee Beans', price: 2200, cost: 1100, units: 15, e: [-1.3, -2.3] }
  ];

  /* ------------------------------------------------------------------
     Small helpers.
     ------------------------------------------------------------------ */
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function seg(p, a, b) { return clamp01((p - a) / (b - a)); }
  function ease(t) { return t * t * (3 - 2 * t); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function money(cents) {
    var neg = cents < 0, c = Math.abs(cents);
    var d = Math.floor(c / 100), r = c % 100;
    return (neg ? '−' : '') + '$' + d.toLocaleString('en-US') + (r ? '.' + (r < 10 ? '0' : '') + r : '');
  }
  function moneyFixed(cents) {
    var c = Math.abs(cents), d = Math.floor(c / 100), r = c % 100;
    return (cents < 0 ? '−' : '') + '$' + d + '.' + (r < 10 ? '0' : '') + r;
  }
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  /* Phones draw the same 640-wide scene at ~0.56x, so text is scaled up and
     the longer labels swap for short ones (S(full, short)). */
  var K = 1, COMPACT = false;
  function S(full, short) { return COMPACT ? short : full; }
  function txt(parent, x, y, s, attrs) {
    var a = { x: x, y: y }; for (var k in attrs) a[k] = attrs[k];
    if (a['font-size']) a['font-size'] = Math.round(a['font-size'] * K * 10) / 10;
    var t = el('text', a, parent); t.textContent = s; return t;
  }

  /* ------------------------------------------------------------------
     Styles.
     ------------------------------------------------------------------ */
  var CSS = [
    '.pfs{color:' + CREAM + ';font-family:' + SANS + ';background:' + NAVY + ';}',
    '.pfs *{box-sizing:border-box;}',
    '.pfs-wrap{max-width:1240px;margin:0 auto;padding:0 64px;}',
    '.pfs-eyebrow{display:inline-flex;align-items:center;gap:10px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:' + LIME + ';}',
    '.pfs-eyebrow::before{content:"";width:22px;height:2px;background:' + LIME + ';border-radius:2px;}',
    '.pfs-h2{font-family:' + SERIF + ';font-weight:400;font-size:clamp(34px,4.2vw,60px);line-height:1.06;letter-spacing:-.02em;margin:18px 0 0;text-wrap:balance;}',
    '.pfs-lede{font-size:17px;line-height:1.55;color:rgba(243,236,222,.72);max-width:520px;margin:18px 0 0;}',

    /* --- story --- */
    '.pfs-intro{padding:14vh 0 4vh;}',
    '.pfs-pin{position:relative;}',
    '.pfs-stage{position:sticky;top:0;height:100vh;height:100svh;display:flex;align-items:center;overflow:hidden;}',
    '.pfs-grid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:56px;align-items:center;width:100%;padding-top:var(--pf-nav-h,42px);}',
    '.pfs-steps{position:relative;min-height:300px;}',
    '.pfs-rail{display:flex;gap:6px;margin-bottom:34px;}',
    '.pfs-rail b{position:relative;flex:1;height:3px;border-radius:3px;background:rgba(243,236,222,.16);overflow:hidden;}',
    '.pfs-rail i{position:absolute;inset:0;background:' + LIME + ';transform-origin:left;transform:scaleX(0);}',
    '.pfs-step{position:absolute;left:0;right:0;top:37px;opacity:0;will-change:opacity,transform;}',
    '.pfs-step-k{font-size:13px;color:' + LIME + ';letter-spacing:.02em;}',
    '.pfs-step-k span{color:rgba(243,236,222,.45);margin-right:10px;font-variant-numeric:tabular-nums;}',
    '.pfs-step h3{font-family:' + SERIF + ';font-weight:400;font-size:clamp(28px,3vw,42px);line-height:1.1;letter-spacing:-.015em;margin:14px 0 0;text-wrap:balance;}',
    '.pfs-step p{font-size:16px;line-height:1.6;color:rgba(243,236,222,.72);margin:16px 0 0;max-width:430px;}',
    '.pfs-win{position:relative;width:100%;border-radius:22px;background:' + CREAM + ';box-shadow:0 40px 120px -30px rgba(216,242,75,.18),0 30px 80px -20px rgba(0,0,0,.6);overflow:hidden;}',
    '.pfs-win svg{display:block;width:100%;height:auto;}',
    '.pfs-note{margin-top:14px;font-size:12px;color:rgba(243,236,222,.42);}',

    /* --- try a price --- */
    '.pfs-try{padding:16vh 0 6vh;}',
    '.pfs-try-grid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:56px;align-items:start;margin-top:48px;}',
    '.pfs-panel{background:' + CREAM + ';color:' + INK + ';border-radius:22px;padding:30px 32px 32px;}',
    '.pfs-tabs{display:flex;gap:6px;flex-wrap:wrap;}',
    '.pfs-tab{font:500 14px/1 ' + SANS + ';color:' + CREAM + ';background:transparent;border:1px solid rgba(243,236,222,.22);border-radius:999px;padding:11px 16px;cursor:pointer;transition:background .25s,color .25s,border-color .25s;}',
    '.pfs-tab:hover{border-color:rgba(243,236,222,.5);}',
    '.pfs-tab[aria-pressed="true"]{background:' + LIME + ';color:' + INK + ';border-color:' + LIME + ';}',
    '.pfs-tab:focus-visible,.pfs-step-btn:focus-visible{outline:2px solid ' + LIME + ';outline-offset:3px;}',
    '.pfs-facts{margin-top:26px;display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:rgba(243,236,222,.14);border-radius:14px;overflow:hidden;}',
    '.pfs-facts div{background:' + NAVY + ';padding:14px 16px;}',
    '.pfs-facts dt{font-size:12px;color:rgba(243,236,222,.5);}',
    '.pfs-facts dd{margin:6px 0 0;font-size:17px;font-variant-numeric:tabular-nums;}',
    '.pfs-price-row{display:flex;align-items:center;gap:14px;}',
    '.pfs-price-lab{font-size:13px;color:' + MUTE + ';}',
    '.pfs-price{font-family:' + SERIF + ';font-size:clamp(48px,5.6vw,76px);line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums;}',
    '.pfs-delta{font-size:14px;padding:6px 10px;border-radius:999px;background:rgba(13,31,0,.07);font-variant-numeric:tabular-nums;}',
    '.pfs-step-btn{width:44px;height:44px;border-radius:50%;border:1px solid rgba(13,31,0,.18);background:' + PAPER + ';color:' + INK + ';font:400 22px/1 ' + SANS + ';cursor:pointer;flex:none;}',
    '.pfs-step-btn:hover{background:#fff;}',
    '.pfs-range{-webkit-appearance:none;appearance:none;width:100%;height:44px;background:transparent;margin:18px 0 0;cursor:pointer;}',
    '.pfs-range:focus-visible{outline:2px solid ' + INK + ';outline-offset:2px;border-radius:8px;}',
    '.pfs-range::-webkit-slider-runnable-track{height:6px;border-radius:6px;background:linear-gradient(90deg,' + INK + ' var(--f,50%),rgba(13,31,0,.14) var(--f,50%));}',
    '.pfs-range::-moz-range-track{height:6px;border-radius:6px;background:rgba(13,31,0,.14);}',
    '.pfs-range::-moz-range-progress{height:6px;border-radius:6px;background:' + INK + ';}',
    '.pfs-range::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-11px;border-radius:50%;background:' + LIME + ';border:2px solid ' + INK + ';box-shadow:0 4px 12px rgba(13,31,0,.25);}',
    '.pfs-range::-moz-range-thumb{width:24px;height:24px;border-radius:50%;background:' + LIME + ';border:2px solid ' + INK + ';}',
    '.pfs-ticks{display:flex;justify-content:space-between;font-size:12px;color:' + MUTE + ';font-variant-numeric:tabular-nums;}',
    '.pfs-read{margin-top:26px;padding-top:24px;border-top:1px solid ' + LINE + ';}',
    '.pfs-be{font-family:' + SERIF + ';font-size:clamp(22px,2.2vw,28px);line-height:1.25;letter-spacing:-.01em;text-wrap:pretty;margin:0;}',
    '.pfs-be b{font-weight:400;background:linear-gradient(transparent 58%,' + LIME + ' 58%);}',
    '.pfs-exp{font-size:15px;line-height:1.55;color:#3d3a30;margin:12px 0 0;}',
    '.pfs-bar{margin-top:24px;}',
    '.pfs-bar-top{display:flex;justify-content:space-between;align-items:baseline;font-size:13px;color:' + MUTE + ';}',
    '.pfs-bar-top strong{font-size:18px;color:' + INK + ';font-weight:600;font-variant-numeric:tabular-nums;}',
    '.pfs-track{position:relative;height:44px;margin-top:10px;}',
    '.pfs-track-line{position:absolute;left:0;right:0;top:19px;height:6px;border-radius:6px;background:rgba(13,31,0,.12);}',
    '.pfs-track-band{position:absolute;top:13px;height:18px;border-radius:9px;background:#4f8a1c;transition:left .45s cubic-bezier(.16,1,.3,1),width .45s cubic-bezier(.16,1,.3,1),background .3s;}',
    '.pfs-track-band.is-bad{background:' + CORAL + ';}',
    '.pfs-track-band.is-mixed{background:linear-gradient(90deg,' + CORAL + ' var(--z,50%),#4f8a1c var(--z,50%));}',
    '.pfs-track-zero{position:absolute;top:4px;width:2px;height:36px;background:' + INK + ';border-radius:2px;transform:translateX(-1px);}',
    '.pfs-track-labs{position:relative;height:18px;font-size:12px;color:' + MUTE + ';}',
    '.pfs-track-labs span{position:absolute;transform:translateX(-50%);white-space:nowrap;}',
    '.pfs-verdict{margin-top:22px;display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:14px;background:' + PAPER + ';font-size:15px;line-height:1.45;}',
    '.pfs-verdict i{flex:none;width:10px;height:22px;border-radius:3px;background:#4f8a1c;margin-top:0;}',
    '.pfs-verdict.is-mixed i{background:#c9a227;}',
    '.pfs-verdict.is-bad i{background:' + CORAL + ';}',
    '.pfs-fine{margin-top:16px;font-size:12px;line-height:1.5;color:rgba(243,236,222,.45);max-width:420px;}',

    /* --- proof --- */
    '.pfs-proof{padding:14vh 0 10vh;}',
    '.pfs-proof-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;margin-top:48px;background:rgba(243,236,222,.14);border-radius:22px;overflow:hidden;}',
    '.pfs-proof-grid > div{background:' + NAVY + ';padding:34px 30px 36px;}',
    '.pfs-big{font-family:' + SERIF + ';font-size:clamp(52px,5.4vw,80px);line-height:1;letter-spacing:-.03em;color:' + LIME + ';font-variant-numeric:tabular-nums;}',
    '.pfs-proof h4{font-family:' + SERIF + ';font-weight:400;font-size:22px;line-height:1.25;margin:22px 0 0;}',
    '.pfs-proof p{font-size:15px;line-height:1.6;color:rgba(243,236,222,.66);margin:10px 0 0;}',
    '.pfs-proof .pfs-proof-src{margin-top:18px;font-size:12px;color:rgba(243,236,222,.4);}',

    /* --- enter --- */
    '.pfs-in{opacity:0;transform:translate3d(0,28px,0);transition:opacity .9s cubic-bezier(.16,1,.3,1),transform .9s cubic-bezier(.16,1,.3,1);}',
    '.pfs-in.is-in{opacity:1;transform:none;}',

    /* --- responsive --- */
    '@media (max-width:1023px){',
    '  .pfs-wrap{padding:0 28px;}',
    '  .pfs-grid{grid-template-columns:1fr;gap:18px;align-content:center;}',
    '  .pfs-steps{min-height:170px;}',
    '  .pfs-rail{margin-bottom:18px;}',
    '  .pfs-step{top:21px;}',
    '  .pfs-step h3{font-size:26px;margin-top:8px;}',
    '  .pfs-step p{font-size:14.5px;margin-top:8px;}',
    '  .pfs-win{max-width:640px;}',
    '  .pfs-try-grid{grid-template-columns:1fr;gap:28px;}',
    '  .pfs-proof-grid{grid-template-columns:1fr;}',
    '}',
    '@media (max-width:560px){',
    '  .pfs-wrap{padding:0 16px;}',
    '  .pfs-steps{min-height:190px;}',
    '  .pfs-step h3{font-size:23px;}',
    '  .pfs-step p{font-size:14px;line-height:1.5;}',
    '  .pfs-panel{padding:22px 18px 24px;}',
    '  .pfs-facts dd{font-size:15px;}',
    '}',
    '@media (max-height:700px) and (min-width:1024px){ .pfs-win{max-width:560px;justify-self:end;} }',
    '@media (prefers-reduced-motion:reduce){',
    '  .pfs-stage{position:relative;height:auto;padding:6vh 0;}',
    '  .pfs-steps{min-height:0;}',
    '  .pfs-step{position:relative;top:0;opacity:1!important;transform:none!important;margin-bottom:28px;}',
    '  .pfs-rail{display:none;}',
    '  .pfs-in{opacity:1;transform:none;transition:none;}',
    '  .pfs-track-band{transition:none;}',
    '}'
  ].join('\n');

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID; s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------------
     The store window: one SVG, 640 x 500 design units.
     ------------------------------------------------------------------ */
  var VW = 640, VH = 500;
  var CX0 = 56, CX1 = 600;            // chart x extent
  function buildWindow(svg) {
    var R = {};
    el('rect', { x: 0, y: 0, width: VW, height: VH, fill: CREAM }, svg);

    var defs = el('defs', {}, svg);
    var hatch = el('pattern', { id: 'pfs-hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    el('rect', { width: 6, height: 6, fill: CREAM }, hatch);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: 'rgba(13,31,0,.16)', 'stroke-width': 2 }, hatch);
    var clip = el('clipPath', { id: 'pfs-band-clip' }, defs);
    R.bandClip = el('rect', { x: 380, y: 0, width: 0, height: VH }, clip);

    /* --- header: product, tag, status --- */
    var head = el('g', {}, svg);
    // the mug
    var mug = el('g', { transform: 'translate(34 34)' }, head);
    el('rect', { x: 0, y: 0, width: 96, height: 96, rx: 18, fill: PAPER, stroke: LINE }, mug);
    el('path', { d: 'M28 34 h34 v30 a12 12 0 0 1 -12 12 h-10 a12 12 0 0 1 -12 -12 z', fill: LIME, stroke: INK, 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, mug);
    el('path', { d: 'M62 40 h5 a9 9 0 0 1 0 18 h-5', fill: 'none', stroke: INK, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, mug);
    el('path', { d: 'M37 26 q-4 -6 0 -12 M47 26 q-4 -6 0 -12', fill: 'none', stroke: INK, 'stroke-width': 1.8, 'stroke-linecap': 'round', opacity: 0.5 }, mug);
    txt(head, 150, 66, 'Ceramic Mug', { 'font-family': SERIF, 'font-size': 26, fill: INK });
    txt(head, 150, 92, S('Demo store · sells about 12 a day · costs $9', 'Sells 12 a day · costs $9'), { 'font-family': SANS, 'font-size': 13, fill: MUTE });

    // status pill
    R.pill = el('g', { transform: 'translate(150 108)' }, head);
    R.pillBg = el('rect', { x: 0, y: 0, width: 96, height: Math.round(24 * K), rx: Math.round(12 * K), fill: INK }, R.pill);
    R.pillTx = txt(R.pill, 12, 16.5 + (K - 1) * 11, 'Forecast', { 'font-family': SANS, 'font-size': 12, 'font-weight': 600, fill: LIME });

    // price tag (a physical tag, with a hole and a string)
    var tag = el('g', { transform: 'translate(470 38) rotate(4)' }, head);
    el('path', { d: 'M110 52 Q 140 30 150 -6', fill: 'none', stroke: INK, 'stroke-width': 1.5, opacity: 0.5 }, tag);
    el('path', { d: 'M0 10 a10 10 0 0 1 10 -10 h82 l22 26 v24 l-22 26 h-82 a10 10 0 0 1 -10 -10 z', fill: '#fff', stroke: INK, 'stroke-width': 2 }, tag);
    el('circle', { cx: 100, cy: 38, r: 5, fill: CREAM, stroke: INK, 'stroke-width': 1.6 }, tag);
    var tclip = el('clipPath', { id: 'pfs-tag-clip' }, defs);
    el('rect', { x: 0, y: 8, width: 92, height: 62 }, tclip);
    var tg = el('g', { 'clip-path': 'url(#pfs-tag-clip)' }, tag);
    R.tagOld = txt(tg, 46, 52, money(OLD), { 'font-family': SERIF, 'font-size': 32, fill: INK, 'text-anchor': 'middle' });
    R.tagNew = txt(tg, 46, 52, money(NEW), { 'font-family': SERIF, 'font-size': 32, fill: INK, 'text-anchor': 'middle' });
    R.tagBack = txt(tg, 46, 52, money(OLD), { 'font-family': SERIF, 'font-size': 32, fill: INK, 'text-anchor': 'middle' });

    el('line', { x1: 34, y1: 160, x2: 606, y2: 160, stroke: LINE }, svg);

    /* --- scene 1: forecast (profit a day) --- */
    var F = R.F = el('g', {}, svg);
    function fy(v) { return 400 - (v - 140) * 2.6; }
    function fx(i) { return CX0 + i * ((CX1 - CX0) / 48); }   // 28 history + 21 future slots
    txt(F, CX0, 190, 'Profit a day from this mug', { 'font-family': SANS, 'font-size': 13, fill: MUTE });
    // today's profit: the break-even line
    el('line', { x1: CX0, y1: fy(180), x2: CX1, y2: fy(180), stroke: INK, 'stroke-width': 1, opacity: 0.35 }, F);
    txt(F, CX1, fy(180) + 18, 'Today: $180', { 'font-family': SANS, 'font-size': 12, fill: MUTE, 'text-anchor': 'end' });
    // history ridge, hatch underneath
    var hd = 'M' + fx(0) + ' ' + fy(HIST[0]).toFixed(1);
    for (var i = 1; i < HIST.length; i++) {
      var i0 = Math.max(0, i - 2), i3 = Math.min(HIST.length - 1, i + 1);
      var c1x = fx(i - 1) + (fx(i) - fx(i0)) / 6, c1y = fy(HIST[i - 1]) + (fy(HIST[i]) - fy(HIST[i0])) / 6;
      var c2x = fx(i) - (fx(i3) - fx(i - 1)) / 6, c2y = fy(HIST[i]) - (fy(HIST[i3]) - fy(HIST[i - 1])) / 6;
      hd += ' C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + fx(i).toFixed(1) + ' ' + fy(HIST[i]).toFixed(1);
    }
    el('path', { d: hd + ' L' + fx(HIST.length - 1).toFixed(1) + ' 400 L' + fx(0) + ' 400 Z', fill: 'url(#pfs-hatch)', opacity: 0.9 }, F);
    el('path', { d: hd, fill: 'none', stroke: INK, 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, F);
    el('line', { x1: CX0, y1: 400, x2: CX1, y2: 400, stroke: INK, 'stroke-width': 1.2 }, F);
    // forecast wedge: opens from today's value to the band
    var x0 = fx(HIST.length - 1), xe = CX1, last = HIST[HIST.length - 1];
    var wedge = 'M' + x0.toFixed(1) + ' ' + fy(last) +
      ' C' + (x0 + 40).toFixed(1) + ' ' + fy(last) + ' ' + (x0 + 60).toFixed(1) + ' ' + fy(BAND_HI) + ' ' + (x0 + 100).toFixed(1) + ' ' + fy(BAND_HI) +
      ' L' + xe + ' ' + fy(BAND_HI) + ' L' + xe + ' ' + fy(BAND_LO) + ' L' + (x0 + 100).toFixed(1) + ' ' + fy(BAND_LO) +
      ' C' + (x0 + 60).toFixed(1) + ' ' + fy(BAND_LO) + ' ' + (x0 + 40).toFixed(1) + ' ' + fy(last) + ' ' + x0.toFixed(1) + ' ' + fy(last) + ' Z';
    var bg = el('g', { 'clip-path': 'url(#pfs-band-clip)' }, F);
    el('path', { d: wedge, fill: LIME, stroke: INK, 'stroke-width': 1.4, 'stroke-linejoin': 'round' }, bg);
    R.bandClip.setAttribute('x', x0.toFixed(1));
    R.bandW = xe - x0;
    // today divider + climber
    el('line', { x1: x0, y1: 210, x2: x0, y2: 400, stroke: INK, 'stroke-width': 1, opacity: 0.25 }, F);
    el('image', { href: 'mark.svg', x: x0 - 9, y: fy(last) - 46, width: 18, height: 34 }, F);
    txt(F, x0 - 8, 418, 'last 4 weeks', { 'font-family': SANS, 'font-size': 12, fill: MUTE, 'text-anchor': 'end' });
    txt(F, x0 + 8, 418, 'next 3 weeks at $27', { 'font-family': SANS, 'font-size': 12, fill: MUTE });
    // read-out chips
    R.fChips = el('g', { opacity: 0 }, F);
    var c1 = el('g', { transform: 'translate(56 440)' }, R.fChips);
    el('rect', { width: 262, height: 40, rx: 12, fill: INK }, c1);
    txt(c1, 14, 25, S('Expected: +$12 to +$25 a day', '+$12 to +$25 a day'), { 'font-family': SANS, 'font-size': 14, 'font-weight': 600, fill: LIME });
    var c2 = el('g', { transform: 'translate(330 440)' }, R.fChips);
    el('rect', { width: 270, height: 40, rx: 12, fill: PAPER, stroke: LINE }, c2);
    txt(c2, 14, 25, S('Break-even: sell up to 17% fewer', 'Break-even: −17%'), { 'font-family': SANS, 'font-size': 14, fill: INK });

    /* --- scene 2: rollout --- */
    var Rg = R.R = el('g', { opacity: 0 }, svg);
    txt(Rg, 56, 190, S('Who sees $27? Products, not shoppers.', 'Products, not shoppers'), { 'font-family': SANS, 'font-size': 13, fill: MUTE });
    R.tiles = [];
    for (var t = 0; t < 6; t++) {
      var col = t % 3, row = Math.floor(t / 3);
      var g = el('g', { transform: 'translate(' + (56 + col * 184) + ' ' + (206 + row * 86) + ')' }, Rg);
      var bgR = el('rect', { width: 176, height: 74, rx: 14, fill: PAPER, stroke: LINE }, g);
      var fill = el('rect', { width: 176, height: 74, rx: 14, fill: LIME, stroke: INK, 'stroke-width': 1.4, opacity: 0 }, g);
      txt(g, 16, 30, PRODUCTS[t], { 'font-family': SERIF, 'font-size': COMPACT ? 15 : 17, fill: INK });
      var st = txt(g, 16, 54, 'Waiting', { 'font-family': SANS, 'font-size': 12, fill: MUTE });
      R.tiles.push({ fill: fill, st: st, bg: bgR, on: false });
    }
    txt(Rg, 56, 410, 'Rollout', { 'font-family': SANS, 'font-size': 13, fill: MUTE });
    R.rStep = txt(Rg, 600, 410, 'Step 1 of 3 · 2 of 6 products', { 'font-family': SANS, 'font-size': 13, fill: INK, 'text-anchor': 'end', 'font-weight': 600 });
    el('rect', { x: 56, y: 422, width: 544, height: 14, rx: 7, fill: 'rgba(13,31,0,.10)' }, Rg);
    R.rBar = el('rect', { x: 56, y: 422, width: 0, height: 14, rx: 7, fill: INK }, Rg);
    // step boundaries on the bar
    el('rect', { x: 56 + 544 * 2 / 6 - 1, y: 418, width: 2, height: 22, fill: CREAM }, Rg);
    el('rect', { x: 56 + 544 * 3 / 6 - 1, y: 418, width: 2, height: 22, fill: CREAM }, Rg);
    txt(Rg, 56, 470, S('Every shopper sees the same price for the same product, every visit.', 'Same price for every shopper.'), { 'font-family': SANS, 'font-size': 13, fill: INK });

    /* --- scene 3 + 4: watch, then put back --- */
    var W = R.W = el('g', { opacity: 0 }, svg);
    function wy(u) { return 392 - u * 12.5; }
    var slot = (CX1 - CX0) / DAYS, bw = Math.round(slot * 0.5);
    R.wSlot = slot;
    txt(W, CX0, 190, 'Mugs sold a day at $27', { 'font-family': SANS, 'font-size': 13, fill: MUTE });
    // the expected range: a band across the chart
    el('rect', { x: CX0, y: wy(EXP_HI), width: CX1 - CX0, height: wy(EXP_LO) - wy(EXP_HI), fill: LIME, opacity: 0.45, rx: 4 }, W);
    el('line', { x1: CX0, y1: wy(EXP_LO), x2: CX1, y2: wy(EXP_LO), stroke: INK, 'stroke-width': 1.2 }, W);
    var lg = txt(W, CX1, 190, S('Expected range: 9 to 14 a day', 'Expected 9 to 14'), { 'font-family': SANS, 'font-size': 13, fill: INK, 'text-anchor': 'end' });
    var lw = 0; try { lw = lg.getComputedTextLength(); } catch (e) {}
    el('rect', { x: (CX1 - (lw || 180) - 8 - 14 * K).toFixed(1), y: 190 - 10 * K, width: 12 * K, height: 12 * K, rx: 3, fill: LIME }, W);
    el('line', { x1: CX0, y1: 392, x2: CX1, y2: 392, stroke: INK, 'stroke-width': 1.2 }, W);
    R.bars = [];
    for (var d = 0; d < SOLD.length; d++) {
      var bx = CX0 + d * slot + (slot - bw) / 2;
      var below = SOLD[d] < EXP_LO;
      var b = el('rect', { x: bx.toFixed(1), y: 392, width: bw, height: 0, rx: 3, fill: below ? CORAL : INK }, W);
      R.bars.push({ el: b, h: 392 - wy(SOLD[d]), x: bx });
    }
    txt(W, CX0, 412, 'Day 1', { 'font-family': SANS, 'font-size': 12, fill: MUTE });
    txt(W, CX1, 412, 'Day 21', { 'font-family': SANS, 'font-size': 12, fill: MUTE, 'text-anchor': 'end' });
    R.wClimber = el('image', { href: 'mark.svg', x: 0, y: 0, width: 16, height: 30 }, W);
    // watch caption
    R.wCap = el('g', { transform: 'translate(56 440)' }, W);
    el('rect', { width: 544, height: 40, rx: 12, fill: PAPER, stroke: LINE }, R.wCap);
    R.wCapTx = txt(R.wCap, 14, 25, 'Day 1 · inside the range', { 'font-family': SANS, 'font-size': 14, fill: INK });
    // pause alert with the merchant's one-click choice, then the journal row
    R.alert = el('g', { transform: 'translate(56 440)', opacity: 0 }, W);
    el('rect', { width: 544, height: 40, rx: 12, fill: CORAL }, R.alert);
    txt(R.alert, 14, 25, S('Paused · 2 days below the range', 'Paused'), { 'font-family': SANS, 'font-size': 14, 'font-weight': 600, fill: '#fff' });
    var bwid = Math.round(130 * K);
    R.btn = el('g', { transform: 'translate(' + (538 - bwid) + ' 6)' }, R.alert);
    R.btnBg = el('rect', { width: bwid, height: 28, rx: 9, fill: '#fff' }, R.btn);
    txt(R.btn, bwid / 2, 19 + (K - 1) * 8, 'Put $24 back', { 'font-family': SANS, 'font-size': 13, 'font-weight': 600, fill: INK, 'text-anchor': 'middle' });
    R.journal = el('g', { transform: 'translate(56 440)', opacity: 0 }, W);
    el('rect', { width: 544, height: 40, rx: 12, fill: INK }, R.journal);
    if (!COMPACT) txt(R.journal, 14, 25, 'Price journal', { 'font-family': SANS, 'font-size': 13, fill: 'rgba(243,236,222,.6)' });
    txt(R.journal, COMPACT ? 14 : 112, 25, S('Ceramic Mug  ', '') + moneyFixed(NEW) + ' → ' + moneyFixed(OLD), { 'font-family': SANS, 'font-size': 14, 'font-weight': 600, fill: CREAM });
    txt(R.journal, 530, 25, S('Shopify confirmed', 'Confirmed'), { 'font-family': SANS, 'font-size': 13, fill: LIME, 'text-anchor': 'end' });

    return R;
  }

  /* ------------------------------------------------------------------
     Drive the stage from progress p in [0, 1].
     Step windows: forecast 0-.25, start small .25-.5, watch .5-.75,
     put back .75-1. Each writes only what changed since last frame.
     ------------------------------------------------------------------ */
  function makeRenderer(R, stepEls, railEls) {
    var prev = new Map();
    function set(node, name, val) {
      var m = prev.get(node); if (!m) { m = {}; prev.set(node, m); }
      if (m[name] === val) return; m[name] = val;
      if (name === 'text') node.textContent = val;
      else if (name.charAt(0) === '$') node.style[name.slice(1)] = val;
      else node.setAttribute(name, val);
    }
    return function render(p) {
      var step = Math.min(3, Math.floor(p * 4));

      /* left column */
      for (var s = 0; s < 4; s++) {
        var c = (s + 0.5) / 4, d = Math.abs(p - c);
        // fully visible inside its window, crossfades over 4% at each edge
        var o = s === 0 && p < c ? 1 : s === 3 && p > c ? 1 : clamp01((0.125 + 0.02 - d) / 0.04);
        set(stepEls[s], '$opacity', o.toFixed(3));
        set(stepEls[s], '$transform', 'translate3d(0,' + ((1 - o) * (p < c ? 14 : -14)).toFixed(1) + 'px,0)');
        set(stepEls[s], '$pointerEvents', o > 0.5 ? 'auto' : 'none');
        set(railEls[s], '$transform', 'scaleX(' + clamp01(p * 4 - s).toFixed(3) + ')');
      }

      /* status pill */
      var pill = STEPS[step].pill;
      if (step === 1) pill = p < 0.4 ? 'Live on 2 of 6' : p < 0.47 ? 'Live on 3 of 6' : 'Live on 6 of 6';
      if (step === 2) pill = 'Watching · day ' + Math.max(1, Math.min(14, Math.ceil(seg(p, 0.54, 0.72) * 14)));
      if (step === 3) pill = p < 0.82 ? 'Below range' : p < 0.9 ? 'Paused' : 'Put back';
      set(R.pillTx, 'text', pill);
      set(R.pillBg, 'width', String(Math.round((24 + pill.length * 6.9) * K)));
      set(R.pillBg, 'fill', step === 3 && p < 0.9 ? CORAL : INK);
      set(R.pillTx, 'fill', step === 3 && p < 0.9 ? '#fff' : LIME);

      /* price tag: $24 rolls up to $27 early, $27 rolls back to $24 at the end */
      var a = ease(seg(p, 0.02, 0.06)), b = ease(seg(p, 0.9, 0.93));
      set(R.tagOld, 'transform', 'translate(0 ' + (-a * 50).toFixed(2) + ')');
      set(R.tagOld, 'opacity', (1 - a).toFixed(3));
      set(R.tagNew, 'transform', 'translate(0 ' + ((1 - a) * 50 - b * 50).toFixed(2) + ')');
      set(R.tagNew, 'opacity', (a * (1 - b)).toFixed(3));
      set(R.tagBack, 'transform', 'translate(0 ' + ((1 - b) * 50).toFixed(2) + ')');
      set(R.tagBack, 'opacity', b.toFixed(3));

      /* scenes crossfade */
      var fOn = 1 - ease(seg(p, 0.245, 0.285));
      var rOn = ease(seg(p, 0.255, 0.295)) * (1 - ease(seg(p, 0.495, 0.535)));
      var wOn = ease(seg(p, 0.505, 0.545));
      set(R.F, 'opacity', fOn.toFixed(3));
      set(R.R, 'opacity', rOn.toFixed(3));
      set(R.W, 'opacity', wOn.toFixed(3));

      /* forecast */
      // history is already true at p=0; only the forecast draws in
      set(R.bandClip, 'width', (R.bandW * easeOut(seg(p, 0.04, 0.12))).toFixed(1));
      var ch = ease(seg(p, 0.11, 0.15));
      set(R.fChips, 'opacity', ch.toFixed(3));
      set(R.fChips, 'transform', 'translate(0 ' + ((1 - ch) * 10).toFixed(1) + ')');

      /* rollout: 2 products by .32, 3 by .40, 6 by .47 */
      var lit = p < 0.3 ? 0 : p < 0.38 ? 2 : p < 0.45 ? 3 : 6;
      var barT = p < 0.3 ? 0 : p < 0.38 ? 2 / 6 * easeOut(seg(p, 0.3, 0.33)) :
        p < 0.45 ? 2 / 6 + 1 / 6 * easeOut(seg(p, 0.38, 0.41)) : 3 / 6 + 3 / 6 * easeOut(seg(p, 0.45, 0.48));
      set(R.rBar, 'width', (544 * barT).toFixed(1));
      set(R.rStep, 'text', (lit <= 2 ? 'Step 1 of 3 · 2 of 6' : lit === 3 ? 'Step 2 of 3 · 3 of 6' : 'Step 3 of 3 · 6 of 6') + S(' products', ''));
      for (var t = 0; t < 6; t++) {
        var on = t < lit;
        var since = t < 2 ? 0.3 : t < 3 ? 0.38 : 0.45;
        var to = on ? ease(seg(p, since, since + 0.025 + (t % 3) * 0.006)) : 0;
        set(R.tiles[t].fill, 'opacity', to.toFixed(3));
        set(R.tiles[t].st, 'text', on ? S('Live at the new price', 'Live at $27') : 'Waiting');
        set(R.tiles[t].st, 'fill', on ? INK : MUTE);
      }

      /* watch: days 1-14 grow, then 15-16 come in below */
      var shown = 0, shownH = 0;
      for (var d = 0; d < R.bars.length; d++) {
        var start = d < 14 ? 0.545 + d * (0.17 / 14) : 0.765 + (d - 14) * 0.03;
        var g = easeOut(seg(p, start, start + 0.02));
        var bh = R.bars[d].h * g;
        if (g > 0) { shown = d + 1; shownH = bh; }
        set(R.bars[d].el, 'height', bh.toFixed(1));
        set(R.bars[d].el, 'y', (392 - bh).toFixed(1));
      }
      var cur = Math.max(1, shown), lastBar = R.bars[cur - 1];
      var top = 392 - shownH - 36;
      set(R.wClimber, 'x', (lastBar.x + (R.wSlot * 0.5) / 2 - 8).toFixed(1));
      set(R.wClimber, 'y', top.toFixed(1));
      set(R.wCapTx, 'text', 'Day ' + cur + (cur <= 14 ? ' · inside the range' : ' · below the range'));
      var al = ease(seg(p, 0.8, 0.825)) * (1 - ease(seg(p, 0.915, 0.94)));
      var jr = ease(seg(p, 0.925, 0.955));
      // the merchant presses "Put $24 back"
      var press = seg(p, 0.875, 0.895), dip = press > 0 && press < 1 ? Math.sin(press * Math.PI) : 0;
      set(R.btnBg, 'fill', press >= 0.5 ? LIME : '#fff');
      set(R.btn, 'opacity', (1 - dip * 0.25).toFixed(3));
      set(R.alert, 'opacity', al.toFixed(3));
      set(R.journal, 'opacity', jr.toFixed(3));
      set(R.wCap, 'opacity', (1 - Math.max(al, jr)).toFixed(3));
    };
  }

  /* ------------------------------------------------------------------
     Try a price. Integer cents throughout; the range uses the product's
     low and high price response.
     ------------------------------------------------------------------ */
  function unitsAt(prod, priceCents, e) {
    // expected units a day (x100, so whole numbers) at a new price
    return Math.round(prod.units * 100 * Math.pow(priceCents / prod.price, e));
  }
  function profitDay(prod, priceCents, units100) {
    return Math.round(units100 * (priceCents - prod.cost) / 100);   // cents a day
  }
  function pct(v) { return Math.round(Math.abs(v) * 100); }

  function buildTry(root) {
    var wrap = document.createElement('div');
    wrap.className = 'pfs-wrap';
    wrap.innerHTML =
      '<div class="pfs-in"><div class="pfs-eyebrow">Try a price</div>' +
      '<h2 class="pfs-h2">Drag the price.<br>See what it would do.</h2></div>' +
      '<div class="pfs-try-grid">' +
        '<div class="pfs-in">' +
          '<p class="pfs-lede" style="margin-top:0">This is the first screen Priceflag shows you, with sample products. On your store it uses your own orders.</p>' +
          '<div class="pfs-tabs" role="group" aria-label="Sample product" style="margin-top:28px"></div>' +
          '<dl class="pfs-facts"></dl>' +
          '<p class="pfs-fine">Sample numbers from a demo store, rounded. A real forecast fits your last 180 days of orders and says how sure it is.</p>' +
        '</div>' +
        '<div class="pfs-panel pfs-in">' +
          '<div class="pfs-price-lab">New price</div>' +
          '<div class="pfs-price-row" style="margin-top:6px">' +
            '<button class="pfs-step-btn" type="button" data-d="-50" aria-label="Lower the price by 50 cents">−</button>' +
            '<div class="pfs-price" aria-live="polite"></div>' +
            '<button class="pfs-step-btn" type="button" data-d="50" aria-label="Raise the price by 50 cents">+</button>' +
            '<span class="pfs-delta"></span>' +
          '</div>' +
          '<input class="pfs-range" type="range" aria-label="New price">' +
          '<div class="pfs-ticks"><span></span><span></span></div>' +
          '<div class="pfs-read">' +
            '<p class="pfs-be"></p>' +
            '<p class="pfs-exp"></p>' +
            '<div class="pfs-bar">' +
              '<div class="pfs-bar-top"><span>Profit a day vs today</span><strong></strong></div>' +
              '<div class="pfs-track"><div class="pfs-track-line"></div><div class="pfs-track-band"></div><div class="pfs-track-zero"></div></div>' +
              '<div class="pfs-track-labs"></div>' +
            '</div>' +
            '<div class="pfs-verdict"><i></i><span></span></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    root.appendChild(wrap);

    var q = function (s) { return wrap.querySelector(s); };
    var tabs = q('.pfs-tabs'), facts = q('.pfs-facts'), range = q('.pfs-range'),
        priceEl = q('.pfs-price'), deltaEl = q('.pfs-delta'), ticks = q('.pfs-ticks').children,
        beEl = q('.pfs-be'), expEl = q('.pfs-exp'), sumEl = q('.pfs-bar-top strong'),
        band = q('.pfs-track-band'), zero = q('.pfs-track-zero'), labs = q('.pfs-track-labs'),
        verdict = q('.pfs-verdict'), vText = q('.pfs-verdict span');

    var cur = 0, price = 0;
    TRY.forEach(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pfs-tab'; b.textContent = p.name;
      b.addEventListener('click', function () { pick(i); });
      tabs.appendChild(b);
    });

    function pick(i) {
      cur = i; var p = TRY[i];
      [].forEach.call(tabs.children, function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      facts.innerHTML =
        '<div><dt>Price today</dt><dd>' + money(p.price) + '</dd></div>' +
        '<div><dt>Cost</dt><dd>' + money(p.cost) + '</dd></div>' +
        '<div><dt>Sells a day</dt><dd>' + p.units + '</dd></div>';
      var lo = Math.round(p.price * 0.75 / 50) * 50, hi = Math.round(p.price * 1.4 / 50) * 50;
      range.min = String(lo); range.max = String(hi); range.step = '50';
      ticks[0].textContent = money(lo); ticks[1].textContent = money(hi);
      setPrice(Math.round(p.price * 1.125 / 50) * 50);
    }

    function setPrice(c) {
      var p = TRY[cur];
      c = Math.max(+range.min, Math.min(+range.max, c));
      price = c; range.value = String(c);
      range.style.setProperty('--f', ((c - range.min) / (range.max - range.min) * 100).toFixed(2) + '%');
      priceEl.textContent = money(c);
      var ch = (c - p.price) / p.price;
      deltaEl.textContent = c === p.price ? 'today’s price' : (ch > 0 ? '+' : '−') + pct(ch) + '%';

      var base = profitDay(p, p.price, p.units * 100);
      var uA = unitsAt(p, c, p.e[0]), uB = unitsAt(p, c, p.e[1]);
      var pA = profitDay(p, c, uA) - base, pB = profitDay(p, c, uB) - base;
      var lo = Math.min(pA, pB), hi = Math.max(pA, pB);
      var dA = uA / (p.units * 100) - 1, dB = uB / (p.units * 100) - 1;
      var uLo = Math.min(dA, dB), uHi = Math.max(dA, dB);

      // break-even, from the margins alone
      if (c === p.price) {
        beEl.innerHTML = 'Move the price to see its break-even.';
      } else if (c <= p.cost) {
        beEl.innerHTML = 'At ' + money(c) + ' every sale <b>loses money</b>. It costs ' + money(p.cost) + '.';
      } else if (c > p.price) {
        var be = 1 - (p.price - p.cost) / (c - p.cost);
        beEl.innerHTML = 'You can sell up to <b>' + pct(be) + '% fewer</b> and still make the same profit.';
      } else {
        var need = (p.price - p.cost) / (c - p.cost) - 1;
        beEl.innerHTML = 'You need to sell <b>' + pct(need) + '% more</b> just to make the same profit.';
      }
      if (c === p.price) expEl.textContent = 'Nothing changes. Today’s profit is ' + money(base) + ' a day.';
      else if (c > p.price) expEl.textContent = 'We’d expect ' + pct(uHi) + '% to ' + pct(uLo) + '% fewer sales.';
      else expEl.textContent = 'We’d expect ' + pct(uLo) + '% to ' + pct(uHi) + '% more sales.';

      // the band on a scale of at least +/- 20% of today's daily profit
      var span = Math.max(Math.round(base * 0.2), Math.abs(lo), Math.abs(hi)) * 1.15;
      var toPct = function (v) { return 50 + (v / span) * 50; };
      var l = toPct(lo), r = toPct(hi), w = Math.max(r - l, 1.2);
      band.style.left = l.toFixed(2) + '%'; band.style.width = w.toFixed(2) + '%';
      zero.style.left = '50%';
      band.classList.toggle('is-bad', hi < 0);
      band.classList.toggle('is-mixed', lo < 0 && hi > 0);
      if (lo < 0 && hi > 0) band.style.setProperty('--z', ((50 - l) / w * 100).toFixed(1) + '%');
      var fmt = function (v) { var d = Math.round(v / 100) * 100; return (d > 0 ? '+' : '') + money(d); };
      sumEl.textContent = c === p.price ? '$0' : fmt(lo) + ' to ' + fmt(hi);
      labs.innerHTML = '<span style="left:50%">Today</span>';

      var kind = c === p.price ? 'ok' : hi < 0 ? 'bad' : lo < 0 ? 'mixed' : 'ok';
      verdict.className = 'pfs-verdict' + (kind === 'ok' ? '' : ' is-' + kind);
      vText.textContent = c === p.price ? 'Pick a price and Priceflag tells you whether it is worth testing.' :
        kind === 'ok' ? 'Worth testing. Priceflag would start it on a few products and watch the orders.' :
        kind === 'mixed' ? 'Close call: the range crosses break-even. Priceflag would take smaller steps.' :
        'Likely costs you money. Priceflag would not suggest this one.';
    }

    range.addEventListener('input', function () { setPrice(+range.value); });
    [].forEach.call(wrap.querySelectorAll('.pfs-step-btn'), function (b) {
      b.addEventListener('click', function () { setPrice(price + (+b.getAttribute('data-d'))); });
    });
    pick(0);
  }

  /* ------------------------------------------------------------------
     Proof.
     ------------------------------------------------------------------ */
  var PROOF = [
    { big: '1,619', h: 'Real price changes, tested.',
      p: 'We scored our price-response model on 1,619 real price changes from public retail sales data it never trained on. It beats assuming nothing changes.' },
    { big: '7%', h: 'More accurate, and still held back.',
      p: 'A newer model forecast real sales about 7% better but drew its safety ranges too narrow. Pausing and automatic rollback depend on those ranges, so it stayed out.' },
    { big: '1', h: 'Price for every shopper.',
      p: 'No split traffic, no per-visitor prices. Changes are staged by product and written to Shopify like an edit you made yourself.' }
  ];
  function buildProof(root) {
    var wrap = document.createElement('div');
    wrap.className = 'pfs-wrap';
    var cells = PROOF.map(function (x) {
      return '<div class="pfs-in"><div class="pfs-big">' + x.big + '</div><h4>' + x.h + '</h4><p>' + x.p + '</p></div>';
    }).join('');
    wrap.innerHTML =
      '<div class="pfs-in"><div class="pfs-eyebrow">Proof, not promises</div>' +
      '<h2 class="pfs-h2">No model ships until it beats the last one.</h2>' +
      '<p class="pfs-lede">Every forecast model is scored on real retail data and on stores where we know the right answer. Safety comes before accuracy.</p></div>' +
      '<div class="pfs-proof-grid">' + cells + '</div>' +
      '<p class="pfs-proof-src pfs-in">Results from our evaluation runs, December 2026. Public data, not merchant data.</p>';
    root.appendChild(wrap);
  }

  /* ------------------------------------------------------------------
     Init.
     ------------------------------------------------------------------ */
  window.initPfStory = function (host) {
    if (typeof host === 'string') host = document.querySelector(host);
    if (!host) return function () {};
    injectStyle();

    var root = document.createElement('div');
    root.className = 'pfs';
    host.appendChild(root);

    var still = false;
    try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

    /* intro */
    var intro = document.createElement('div');
    intro.className = 'pfs-wrap pfs-intro';
    intro.innerHTML = '<div class="pfs-in"><div class="pfs-eyebrow">How it works</div>' +
      '<h2 class="pfs-h2">One price change,<br>start to finish.</h2>' +
      '<p class="pfs-lede">Follow one mug from a demo store as its price goes from $24 to $27, and what happens when the orders stop backing it up.</p></div>';
    root.appendChild(intro);

    /* pinned story */
    var pin = document.createElement('div');
    pin.className = 'pfs-pin';
    pin.setAttribute('data-pfs-pin', '1');
    if (!still) pin.style.height = 'calc(' + (STEPS.length + 1) + ' * 100svh)';
    pin.innerHTML = '<div class="pfs-stage"><div class="pfs-wrap pfs-grid">' +
      '<div class="pfs-steps"><div class="pfs-rail">' + STEPS.map(function () { return '<b><i></i></b>'; }).join('') + '</div>' +
      STEPS.map(function (s, i) {
        return '<div class="pfs-step"><div class="pfs-step-k"><span>0' + (i + 1) + '</span>' + s.k + '</div><h3>' + s.h + '</h3><p>' + s.p + '</p></div>';
      }).join('') + '</div>' +
      '<div><div class="pfs-win"></div><div class="pfs-note">A demo store. Numbers are illustrative, not a merchant’s.</div></div>' +
      '</div></div>';
    root.appendChild(pin);

    var winEl = pin.querySelector('.pfs-win');
    var ARIA = 'A ceramic mug goes from $24 to $27. The forecast expects $12 to $25 more profit a day. It goes live on 2 products, then 3, then 6. Sales stay inside the expected range for 14 days, then fall below it for 2 days, the rollout pauses, and the price goes back to $24 with one click, or automatically if rollback is turned on.';
    var stepEls = pin.querySelectorAll('.pfs-step'), railEls = pin.querySelectorAll('.pfs-rail i');
    var render = null;
    function mountWindow() {
      COMPACT = (window.innerWidth || 1024) < 640; K = COMPACT ? 1.45 : 1;
      winEl.innerHTML = '';
      var svg = el('svg', { viewBox: '0 0 ' + VW + ' ' + VH, role: 'img', 'aria-label': ARIA });
      winEl.appendChild(svg);
      render = makeRenderer(buildWindow(svg), stepEls, railEls);
      winEl.setAttribute('data-compact', COMPACT ? '1' : '0');
    }
    mountWindow();

    /* try + proof */
    var tryS = document.createElement('div'); tryS.className = 'pfs-try'; root.appendChild(tryS); buildTry(tryS);
    var proofS = document.createElement('div'); proofS.className = 'pfs-proof'; root.appendChild(proofS); buildProof(proofS);

    /* progress */
    var raf = 0;
    function progress() {
      var r = pin.getBoundingClientRect();
      var span = r.height - (window.innerHeight || 1);
      return span > 0 ? clamp01(-r.top / span) : 1;
    }
    function frame() { raf = 0; render(still ? 1 : progress()); }
    function onScroll() {
      // rAF is starved while the document is hidden; draw directly then.
      if (document.hidden) { frame(); return; }
      if (!raf) raf = requestAnimationFrame(frame);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    function onResize() {
      if (((window.innerWidth || 1024) < 640) !== COMPACT) mountWindow();
      onScroll();
    }
    window.addEventListener('resize', onResize);
    frame();

    /* soft entrance for the static blocks */
    var ins = root.querySelectorAll('.pfs-in'), io = null, backstop;
    if (still || !('IntersectionObserver' in window)) {
      [].forEach.call(ins, function (n) { n.classList.add('is-in'); });
    } else {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px' });
      [].forEach.call(ins, function (n) { io.observe(n); });
      // never leave content hidden if the observer is starved
      backstop = setTimeout(function () {
        [].forEach.call(ins, function (n) { if (n.getBoundingClientRect().top < (window.innerHeight || 0)) n.classList.add('is-in'); });
      }, 1500);
    }

    return function cleanup() {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (raf) cancelAnimationFrame(raf);
      if (io) io.disconnect();
      clearTimeout(backstop);
      if (root.parentNode) root.parentNode.removeChild(root);
    };
  };
})();
