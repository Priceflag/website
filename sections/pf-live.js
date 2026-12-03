/* =====================================================================
   Priceflag — live product view
   ---------------------------------------------------------------------
   Usage:   var cleanup = window.initPfLive(rootElement);
            cleanup();     // removes DOM, listeners, timers, observers

   Exactly one global: window.initPfLive. Every selector is prefixed
   `.pfl-`. Zero dependencies.

   WHAT THIS SECTION IS
   One big dashboard window on a painted backdrop. It plays a sample
   store by itself in four scenes (Home, Try a price, Live change,
   History), about 24 seconds a loop, and it is also clickable: the tabs,
   the side menu, the keys, and the price tag on "Try a price", which
   drags along its ruler and reworks the numbers as it moves.

   HOW IT IS BUILT
   The dashboard is laid out once at its design size, 1440 x 900, and the
   whole canvas is scaled to the window with one transform. On a phone
   the window becomes a camera that moves between the parts of the canvas
   that matter in each beat, so the type stays readable.

   Every beat is scheduled with timers and finished by a timer, never by
   a frame callback alone: a background tab starves requestAnimationFrame
   and the scene still has to land on its exact final state.

   COPY RULE
   A change that stops paying PAUSES and waits for the merchant. Nothing
   on this page says a price goes back by itself.
   ===================================================================== */
(function () {
  'use strict';

  var SCENES = ['Home', 'Try a price', 'Live change', 'History'];
  var DUR = [6350, 5350, 6550, 3900];   // autoplay length of each scene
  var IDLE_MS = 9000;                   // quiet time after a click before autoplay resumes
  var CW = 1440, CH = 900;

  /* hand-drawn icon paths, from the dashboard design */
  var P = {
    home: 'M3.6 20.8c2.3-3.9 4.1-7.4 6.2-11.6.3-.6.9-.5 1.2 0 1 1.9 1.7 3.4 2.6 5.3M11.9 17.2c1.5-2.4 2.6-4.1 4-6.3.3-.5.8-.5 1.1 0 2 3.4 3.5 6.3 5.4 9.8M2.8 21.1c6.9-.5 13.6-.4 20.4.1',
    tag: 'M13.6 3.7c2.6-.2 5-.3 7.6-.2.7 0 1.1.5 1.1 1.1.1 2.5.1 4.9-.1 7.4-.1.5-.2.8-.6 1.2-3 3.1-5.8 6-9 9-.5.5-1.1.5-1.6 0-2.7-2.5-5.1-4.9-7.600-7.600-.5-.5-.5-1.100 0-1.600 3-3.200 5.900-6.100 9.100-9 .3-.2.7-.3 1.100-.3ZM17.9 7.3c.5-.1 1 .3 1 .9 0 .5-.4.9-.9.9-.6 0-1-.4-1-.9 0-.5.4-.9.9-.9Z',
    flag: 'M6.2 23.1c-.1-6.7-.2-13.300 0-20M6.4 4.2c2.5-1.200 4.7-1 7 .1 2.3 1.100 4.400 1.300 6.900.2.1 3.300.1 6.400 0 9.700-2.500 1.100-4.700.9-7-.2-2.300-1.100-4.400-1.200-6.800 0',
    list: 'M5.1 5.2c5.3-.3 10.400-.3 15.700.1.2 5.200.2 10.300-.1 15.500-5.200.3-10.300.3-15.500 0-.3-5.200-.3-10.300-.1-15.600ZM9 10.100c2.700-.1 5.300-.1 8 0M9.100 13.700c2.600-.1 5.200-.1 7.800.1M9 17.200c1.600-.1 3.100-.1 4.700 0',
    undo: 'M7.3 4.2c-1.5 1.300-2.800 2.500-4.200 3.900 1.500 1.300 2.700 2.400 4.100 3.900M3.6 8.2c3.400-.3 6.300-.3 9.300.1 2.300.3 3.900 1.800 3.900 3.900 0 2.200-1.700 3.700-4 3.800-1.500.1-2.800.1-4.300 0',
    check: 'M3.2 10.600c1.700 1.600 3 3 4.400 4.800 2.700-4.300 5.400-7.700 9.200-11.200',
    x: 'M5.2 5.400c3.900 3.700 7.600 7.400 11.500 11.400M16.900 5.100c-4 3.900-7.700 7.700-11.600 11.800',
    back: 'M19 11.300c-5.300-.4-10.300-.4-15.600 0M9.200 5.200c-2.200 2-4 3.800-6 5.900 2.100 2.100 3.900 3.800 6.100 5.800',
    arrow: 'M2 9.600c8.700-1.100 17.600-1.200 28.600-.3M24.300 2.800c2.500 2.200 4.700 4.200 7.100 6.400-2.600 2.200-4.600 4-7 6.300',
    sarrow: 'M1 5.400c5-.8 10-.7 16.500-.2M13.800 1.600l4 3.600-4.200 3.200',
    clock: 'M9 16.200c3.900 0 7-3.200 7-7.100S12.900 2 9 2 2 5.200 2 9.100s3.100 7.100 7 7.100ZM9 5v4.400l2.900 1.800',
    you: 'M9 9.200c1.800 0 3.200-1.500 3.200-3.400S10.800 2.400 9 2.400 5.800 3.900 5.800 5.800 7.200 9.200 9 9.200ZM2.800 16c.6-3.400 3-5 6.300-5s5.500 1.700 6.100 5',
    spark: 'M9 1.800c.5 3.900 2.300 5.800 6.800 6.700-4.300.9-6.200 2.900-6.800 7.500-.6-4.500-2.500-6.600-6.800-7.400C6.600 7.700 8.400 5.700 9 1.800Z',
    dl: 'M9 2.500v9.200M5.2 8.200 9 11.900l3.900-3.600M3 15.300c4-.5 8-.4 12 .1',
    find: 'M6.4 11.200c2.700 0 4.800-2.100 4.800-4.700S9.100 1.800 6.400 1.800 1.700 3.900 1.700 6.500s2 4.700 4.700 4.700ZM10 10.200l3.400 3.200',
    note: 'M3.500 23.500c1.200-7.200 5-12.900 15.200-17.800M11.800 3.600c2.700.4 5 .9 7.600 1.600-.9 2.600-1.600 4.800-2.600 7.300',
    note2: 'M27 23C17 22 8 16 5 4M1.800 9.400 5 3.600l5.400 3.800'
  };
  function ic(d, w, h, sw, vb, stroke) {
    return '<svg width="' + w + '" height="' + h + '" viewBox="' + (vb || ('0 0 ' + w + ' ' + h)) + '" aria-hidden="true" focusable="false"><path d="' + d +
      '" fill="none" stroke="' + (stroke || 'currentColor') + '" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  /* ---- chart data, in the SVG's own units ---------------------------- */
  var RIDGE = [[0,268],[55,263],[82,257],[109,254],[145,246],[180,236],[218,226],[256,216],[292,198],[327,190],[363,187],[398,174],[436,168],[475,158],[507,147],[540,135]];
  var TX  = [0,106,217,327,434,540,651,760];        // Try a price: x of each $2 step, $44 to $58
  var THI = [185,167,154,88,40,31,53,97];
  var TLO = [202,180,154,123,92,128,176,211];
  var TMD = [194,174,154,106,66,79,114,154];

  function lerpAt(xs, ys, x) {
    if (x <= xs[0]) return ys[0];
    for (var i = 1; i < xs.length; i++) {
      if (x <= xs[i]) { var t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[i - 1] + (ys[i] - ys[i - 1]) * t; }
    }
    return ys[ys.length - 1];
  }
  function ridgeY(x) {
    var xs = [], ys = [];
    for (var i = 0; i < RIDGE.length; i++) { xs.push(RIDGE[i][0]); ys.push(RIDGE[i][1]); }
    return lerpAt(xs, ys, x);
  }
  function hatch() {
    // 45 degree hatch under the ridge, clipped by the fill shape below
    var d = '';
    for (var x = -260; x < 540; x += 8) d += 'M' + x + ' 268L' + (x + 270) + ' -2';
    return d;
  }
  function pts(a) { return a.map(function (p) { return p[0] + ',' + p[1]; }).join(' '); }
  function money(n) { return (n < 0 ? '−$' : '+$') + Math.abs(n).toLocaleString('en-US'); }
  function usd(n) { return '$' + n.toLocaleString('en-US'); }

  var CSS = [
  '.pfl{--paper:#F3ECDE;--raised:#FAF6EC;--sunk:#E9E0CD;--ink:#0D1F00;--soft:#4A5540;--rule:#CFC6B1;--lime:#D8F24B;',
  ' --serif:"Hedvig Letters Serif",Georgia,Cambria,"Times New Roman",serif;--sans:"Inter",system-ui,"Helvetica Neue",Arial,sans-serif;--tight:"Inter Tight","Inter",system-ui,sans-serif;',
  ' --ease:cubic-bezier(.22,1,.36,1);position:relative;box-sizing:border-box;padding:0 clamp(14px,3.4vw,48px) clamp(40px,6vw,88px);font-family:var(--sans);color:#f3ecde;}',
  '.pfl *{box-sizing:border-box;}',
  '.pfl-in{max-width:1344px;margin:0 auto;}',
  /* Wide screens: the headline above and the whole window fit in one screen,
     so the window is sized from the height that is left, not the width. */
  '@media (min-width:900px){.pfl-stage{padding-top:clamp(24px,5vh,48px)!important;padding-bottom:clamp(18px,3.4vh,30px)!important;}.pfl-app{width:100%;max-width:max(640px,calc((100vh - 370px) * 1.6));max-width:max(640px,calc((100svh - 370px) * 1.6));margin:0 auto;}}',
  /* stage */
  '.pfl-stage{position:relative;border-radius:clamp(18px,2.2vw,30px);overflow:hidden;padding:clamp(16px,5.4vw,78px) clamp(10px,5.4vw,78px) clamp(12px,2vw,26px);background:#0a1330;isolation:isolate;}',
  '.pfl-paint{position:absolute;inset:-3%;z-index:-2;background:url(uploads/paint/cloud-sea-wide.webp) center 46%/cover no-repeat;animation:pflDrift 46s ease-in-out infinite alternate;}',
  '.pfl-stage::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(3,8,24,.36),rgba(3,8,24,0) 26%,rgba(3,8,24,0) 70%,rgba(3,8,24,.34));pointer-events:none;}',
  '@keyframes pflDrift{from{transform:scale(1) translate3d(0,0,0);}to{transform:scale(1.07) translate3d(-1.2%,-1%,0);}}',
  /* the playback strip under the window */
  /* No playback controls on the page: the walkthrough just plays. The scrubber stays in the markup, hidden, because it keeps the scene timing. */
  '.pfl-scrub{display:none;}',
  '.pfl-pp{appearance:none;border:0;margin:0;padding:0;cursor:pointer;flex:none;width:36px;height:36px;border-radius:999px;display:flex;align-items:center;justify-content:center;background:rgba(3,8,24,.5);box-shadow:inset 0 0 0 1px rgba(243,236,222,.16);transition:background-color .25s ease;}',
  '.pfl-pp:hover{background:rgba(3,8,24,.8);}',
  '.pfl-segs{flex:1;display:flex;gap:5px;}',
  '.pfl-tab{position:relative;appearance:none;border:0;margin:0;padding:0;cursor:pointer;background:none;height:36px;min-width:0;}',
  '.pfl-tab::before,.pfl-tab i{content:"";position:absolute;left:0;right:0;top:50%;height:3px;margin-top:-1.500px;border-radius:3px;}',
  '.pfl-tab::before{background:rgba(243,236,222,.26);transition:background-color .2s ease;}',
  '.pfl-tab:hover::before{background:rgba(243,236,222,.45);}',
  '.pfl-tab i{background:#d8f24b;transform:scaleX(0);transform-origin:left center;}',
  '.pfl-tab.done i{transform:scaleX(1);}',
  '.pfl-tab.on.run i{animation:pflBar linear both;}',
  '.pfl-tab.on.full i{transform:scaleX(1);}',
  '@keyframes pflBar{from{transform:scaleX(0);}to{transform:scaleX(1);}}',
  '.pfl-pp:focus-visible,.pfl-tab:focus-visible,.pfl-cv button:focus-visible{outline:2px solid #d8f24b;outline-offset:2px;}',
  '.pfl-now{flex:none;min-width:11em;text-align:right;font:500 13px/1 var(--sans);color:rgba(243,236,222,.78);font-variant-numeric:tabular-nums;white-space:nowrap;}',
  '.pfl-now b{font-weight:600;color:#f3ecde;}',
  /* window + canvas */
  '.pfl-app{position:relative;border-radius:clamp(9px,1.1vw,14px);background:var(--paper);box-shadow:0 0 0 1px rgba(3,8,24,.7),0 1px 0 1px rgba(255,255,255,.18) inset,0 2px 4px rgba(0,0,0,.3),0 12px 24px -6px rgba(0,0,0,.45),0 44px 70px -18px rgba(0,0,0,.7),0 90px 140px -40px rgba(0,0,0,.85);}',
  '.pfl-chrome{position:relative;display:flex;align-items:center;height:clamp(28px,3vw,40px);padding:0 clamp(10px,1.2vw,16px);border-radius:clamp(9px,1.1vw,14px) clamp(9px,1.1vw,14px) 0 0;background:linear-gradient(180deg,#ece4d2,#e2d9c4);border-bottom:1px solid var(--rule);}',
  '.pfl-lights{display:flex;gap:clamp(5px,.6vw,8px);}',
  '.pfl-lights i{width:clamp(8px,.9vw,12px);height:clamp(8px,.9vw,12px);border-radius:50%;background:#cfc6b1;box-shadow:inset 0 0 0 1px rgba(13,31,0,.18);}',
  '.pfl-url{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:7px;height:66%;padding:0 clamp(10px,1.4vw,18px);border-radius:7px;background:rgba(250,246,236,.85);box-shadow:inset 0 0 0 1px rgba(13,31,0,.1);font:500 clamp(10px,.95vw,12.5px)/1 var(--sans);color:var(--soft);white-space:nowrap;}',
  '.pfl-url em{font-style:normal;width:.62em;height:1.14em;background:var(--ink);-webkit-mask:url(mark.svg) center/contain no-repeat;mask:url(mark.svg) center/contain no-repeat;}',
  '.pfl-win{position:relative;overflow:hidden;border-radius:0 0 clamp(9px,1.1vw,14px) clamp(9px,1.1vw,14px);background:var(--paper);}',
  '.pfl-cv{position:absolute;left:0;top:0;width:1440px;height:900px;transform-origin:0 0;background:var(--paper);color:var(--ink);font:12px/16px var(--sans);-webkit-font-smoothing:antialiased;overflow:hidden;-webkit-user-select:none;user-select:none;}',
  '.pfl-cv.cam{transition:transform .9s cubic-bezier(.6,0,.2,1);}',
  '.pfl-cv svg{flex:none;display:block;}',
  '.pfl-cv button{appearance:none;border:0;margin:0;padding:0;background:none;color:inherit;font:inherit;cursor:pointer;text-align:inherit;}',
  /* side menu */
  '.pfl-side{position:absolute;left:0;top:0;width:88px;height:900px;border-right:1px solid var(--rule);display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:28px 0;}',
  '.pfl-mark{width:26px;height:48px;background:var(--ink);-webkit-mask:url(mark.svg) center/contain no-repeat;mask:url(mark.svg) center/contain no-repeat;}',
  '.pfl-nav{position:relative;display:flex;flex-direction:column;gap:10px;}',
  '.pfl-pill{position:absolute;left:0;top:0;width:52px;height:52px;border-radius:16px;background:var(--ink);transition:transform .55s var(--ease);}',
  '.pfl-nv{position:relative;width:52px;height:52px;border-radius:16px;display:flex!important;align-items:center;justify-content:center;color:var(--ink);transition:color .3s ease,background-color .2s ease;}',
  '.pfl-nv:hover{background:rgba(13,31,0,.07);}',
  '.pfl-nv.on{color:var(--lime);background:none;}',
  '.pfl-nv.is-down{transform:scale(.92);}',
  '.pfl-av{width:40px;height:40px;border-radius:999px;border:1px solid var(--rule);background:var(--sunk);display:flex;align-items:center;justify-content:center;font:800 14px/18px var(--tight);}',
  /* scenes */
  '.pfl-sc{position:absolute;left:88px;top:0;width:1352px;height:900px;padding:36px 56px 40px;display:flex;flex-direction:column;opacity:0;visibility:hidden;transform:translate3d(0,12px,0);transition:opacity .4s ease,transform .6s var(--ease),visibility 0s linear .4s;}',
  '.pfl-sc.on{opacity:1;visibility:visible;transform:none;transition:opacity .45s ease .12s,transform .7s var(--ease) .12s,visibility 0s;}',
  '.pfl-top{display:flex;align-items:center;justify-content:space-between;width:100%;}',
  '.pfl-cap{font:900 13px/16px var(--tight);letter-spacing:.08em;text-transform:uppercase;color:var(--ink);}',
  '.pfl-cap b{font-weight:500;color:var(--soft);}',
  '.pfl-same{display:flex;align-items:center;gap:8px;font-size:13px;line-height:16px;color:var(--soft);}',
  '.pfl-same::before{content:"";width:8px;height:8px;border-radius:99px;background:var(--ink);}',
  '.pfl-serif{font-family:var(--serif);}',
  '.pfl-soft{color:var(--soft);}',
  '.pfl-abs{position:absolute;white-space:pre;}',
  /* generic entrances: [data-in] waits, .in arrives */
  '.pfl-cv [data-in]{opacity:0;transform:translate3d(0,10px,0);transition:opacity .55s ease,transform .7s var(--ease);}',
  '.pfl-cv [data-in].in{opacity:1;transform:none;}',
  '.pfl-cv .pfl-drop[data-in]{transform:translate3d(0,-22px,0) rotate(-2.4deg);transform-origin:50% 0;transition:opacity .35s ease,transform .9s cubic-bezier(.2,1.5,.4,1);}',
  '.pfl-cv .pfl-drop[data-in].in{transform:none;}',
  '.pfl-cv .pfl-grow[data-in]{opacity:1;transform:scaleX(0);transform-origin:0 50%;transition:transform .8s var(--ease);}',
  '.pfl-cv .pfl-grow[data-in].in{transform:scaleX(1);}',
  '.pfl-cv .pfl-pop[data-in]{transform:scale(.2);transition:opacity .2s ease,transform .5s cubic-bezier(.2,1.6,.4,1);}',
  '.pfl-cv .pfl-pop[data-in].in{transform:none;}',
  '.pfl-cv svg .pfl-flag{transform-box:fill-box;transform-origin:0 100%;}',
  '.pfl-cv svg .pfl-flag[data-in]{transform:scaleY(.1);transition:opacity .2s ease,transform .55s cubic-bezier(.2,1.5,.4,1);}',
  '.pfl-cv svg .pfl-flag[data-in].in{transform:none;}',
  '.pfl-cv svg .pfl-dia{transform-box:fill-box;transform-origin:50% 50%;}',
  '.pfl-noanim,.pfl-noanim *{transition:none!important;animation:none!important;}',
  /* keys */
  '.pfl-key{display:flex!important;align-items:center;justify-content:center;gap:10px;border:1.5px solid var(--ink)!important;border-radius:16px;height:58px;font:800 17px/22px var(--tight)!important;color:var(--ink);background:linear-gradient(180deg,#E9FA8A 0%,#D8F24B 46%,#C2DE2E 100%) border-box!important;box-shadow:inset 0 2px 0 rgba(255,255,255,.75),inset 0 -3px 0 rgba(13,31,0,.16),0 4px 0 var(--ink);transition:transform .12s ease,box-shadow .12s ease,filter .2s ease;}',
  '.pfl-key--paper{background:linear-gradient(180deg,#FFFFFF 0%,#FAF6EC 50%,#EDE5D3 100%) border-box!important;box-shadow:inset 0 2px 0 rgba(255,255,255,.9),inset 0 -3px 0 rgba(13,31,0,.1),0 4px 0 var(--ink);}',
  '.pfl-key:hover{filter:brightness(1.04);transform:translateY(-1px);}',
  '.pfl-key.is-down,.pfl-key:active{transform:translateY(3px);box-shadow:inset 0 2px 0 rgba(255,255,255,.5),inset 0 -1px 0 rgba(13,31,0,.16),0 1px 0 var(--ink);}',
  /* price tag card */
  '.pfl-tagc{position:relative;display:flex;flex-direction:column;background:var(--raised);border:1.5px solid var(--ink);border-radius:28px 28px 20px 20px;box-shadow:0 2px 0 var(--ink),0 18px 30px -18px rgba(13,31,0,.35);padding:54px 28px 28px;}',
  '.pfl-tagc::before{content:"";position:absolute;left:176px;top:18px;width:20px;height:20px;border-radius:99px;border:1.5px solid var(--ink);background:var(--paper);}',
  '.pfl-was{font:44px/48px var(--serif);color:var(--soft);text-decoration:line-through;text-decoration-thickness:1.5px;}',
  '.pfl-now{font:84px/76px var(--serif);letter-spacing:-.03em;color:var(--ink);font-variant-numeric:tabular-nums;}',
  /* cursor */
  '.pfl-cur{position:absolute;left:0;top:0;width:34px;height:34px;z-index:20;pointer-events:none;opacity:0;transform:translate3d(900px,700px,0);transition:transform 1.15s cubic-bezier(.55,.05,.2,1),opacity .35s ease;filter:drop-shadow(0 4px 6px rgba(13,31,0,.35));}',
  '.pfl-cur.vis{opacity:1;}',
  '.pfl-cur::after{content:"";position:absolute;left:-17px;top:-17px;width:40px;height:40px;border-radius:99px;border:2px solid var(--ink);opacity:0;transform:scale(.3);}',
  '.pfl-cur.tap::after{animation:pflTap .5s ease-out;}',
  '@keyframes pflTap{0%{opacity:.7;transform:scale(.3);}100%{opacity:0;transform:scale(1.25);}}',
  /* try a price */
  '.pfl-rig{position:absolute;left:0;top:0;width:0;height:0;transition:transform .32s var(--ease);will-change:transform;}',
  '.pfl-rig.drag{transition:none;}',
  '.pfl-ptag{position:absolute;left:-95px;top:0;width:190px;height:152px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border:1.5px solid var(--ink);border-radius:26px 26px 18px 18px;background:linear-gradient(180deg,#FFFFFF 0%,#FAF6EC 55%,#EFE7D5 100%) border-box;box-shadow:inset 0 2px 0 rgba(255,255,255,.9),inset 0 -4px 0 rgba(13,31,0,.1),0 5px 0 var(--ink),0 24px 30px -16px rgba(13,31,0,.4);cursor:grab;}',
  '.pfl-ptag b{font:400 104px/96px var(--serif);letter-spacing:-.03em;font-variant-numeric:tabular-nums;}',
  '.pfl-grip{display:flex;gap:5px;}.pfl-grip i{width:2px;height:10px;border-radius:1px;background:var(--ink);}',
  '.pfl-hit{position:absolute;left:-40px;top:-6px;width:840px;height:250px;cursor:grab;touch-action:pan-y;}',
  '.pfl-hit:active,.pfl-hit.drag{cursor:grabbing;}',
  '.pfl-guide{position:absolute;top:236px;left:0;height:270px;border-left:2px solid var(--ink);transition:transform .32s var(--ease);}',
  '.pfl-lbl{position:absolute;left:0;top:0;padding:2px 6px;border-radius:6px;font:800 15px/18px var(--tight);white-space:nowrap;z-index:3;transition:transform .32s var(--ease),opacity .2s ease;}',
  '.pfl-drag .pfl-guide,.pfl-drag .pfl-lbl{transition:none;}',
  '.pfl-step{display:flex;gap:18px;}',
  '.pfl-step>i{flex:none;width:16px;display:flex;flex-direction:column;align-items:center;}',
  '.pfl-step>i::before{content:"";flex:none;width:16px;height:16px;border-radius:99px;background:var(--ink);}',
  '.pfl-step.first>i::before{background:var(--lime);border:1.5px solid var(--ink);}',
  '.pfl-step:not(.last)>i::after{content:"";flex:1;border-left:2px solid var(--ink);}',
  '.pfl-step>div{display:flex;flex-direction:column;gap:2px;padding-bottom:22px;}',
  '.pfl-step .k{font-size:14px;line-height:18px;color:var(--soft);}',
  '.pfl-step .v{font:44px/44px var(--serif);font-variant-numeric:tabular-nums;}',
  '.pfl-step .v span{font-size:24px;color:var(--soft);}',
  '.pfl-step .d{font-size:14px;line-height:20px;}',
  /* live change */
  '.pfl-seg{height:44px;display:flex;align-items:center;overflow:hidden;white-space:nowrap;font:800 14px/18px var(--tight);transition:width .8s var(--ease),padding .8s var(--ease),border-width .3s ease;}',
  '.pfl-log{display:flex;gap:16px;padding:11px 0;border-top:1px solid var(--rule);font-size:14px;line-height:18px;}',
  '.pfl-log span{flex:none;width:52px;color:var(--soft);}',
  /* history */
  '.pfl-fchip{border:1.5px solid var(--rule);border-radius:999px;padding:9px 16px;font:500 13px/16px var(--sans);color:var(--ink);}',
  '.pfl-fchip.on{background:var(--ink);border-color:var(--ink);color:var(--paper);font-weight:600;}',
  '.pfl-day{display:flex;align-items:center;gap:12px;padding:18px 0 8px;font:800 11px/14px var(--tight);letter-spacing:.14em;}',
  '.pfl-day::after{content:"";flex:1;height:1px;background:var(--rule);}',
  '.pfl-row{display:flex;align-items:center;gap:18px;padding:11px 14px;border:1.5px solid transparent;border-bottom:1px solid var(--rule);font-size:13px;line-height:16px;transition:background-color .4s ease,border-color .4s ease,box-shadow .4s ease,border-radius .4s ease;}',
  '.pfl-row.hot{background:var(--raised);border:1.5px solid var(--ink);border-radius:14px;box-shadow:0 2px 0 var(--ink);}',
  '.pfl-row .tm{flex:none;width:62px;color:var(--soft);}',
  '.pfl-row .nm{flex:none;width:196px;display:flex;flex-direction:column;gap:2px;}',
  '.pfl-row .nm b{font-size:15px;line-height:18px;font-weight:600;}',
  '.pfl-row .nm span{font-size:12px;color:var(--soft);}',
  '.pfl-row .pr{flex:none;width:150px;display:flex;align-items:baseline;gap:8px;font-family:var(--serif);}',
  '.pfl-row .pr s{font-size:20px;line-height:24px;color:var(--soft);text-decoration-thickness:1px;}',
  '.pfl-row .pr b{font-size:28px;line-height:1;font-weight:400;}',
  '.pfl-row .by{flex:none;width:150px;display:flex;align-items:center;gap:8px;}',
  '.pfl-row .wy{flex:1;color:var(--soft);}',
  '.pfl-tl{display:flex;gap:12px;}',
  '.pfl-tl>i{flex:none;width:12px;display:flex;flex-direction:column;align-items:center;}',
  '.pfl-tl>i::before{content:"";flex:none;width:10px;height:10px;border-radius:50%;border:1.5px solid var(--ink);background:var(--raised);}',
  '.pfl-tl.last>i::before{background:var(--ink);}',
  '.pfl-tl:not(.last)>i::after{content:"";flex:1;width:1.5px;background:var(--ink);}',
  '.pfl-tl>div{display:flex;flex-direction:column;gap:2px;padding-bottom:10px;font-size:12px;line-height:16px;color:var(--soft);}',
  '.pfl-tl>div b{font-size:13px;font-weight:600;color:var(--ink);}',
  '.pfl-pc{background:var(--sunk);border-radius:999px;padding:5px 10px;font-size:12px;line-height:16px;}',
  /* phone */
  '@media (max-width:720px){.pfl-now{min-width:0;}.pfl-now span{display:none;}.pfl-scrub{gap:10px;}}',
  '@media (prefers-reduced-motion: reduce){.pfl-paint{animation:none;}.pfl-cv *,.pfl-cv{transition:none!important;animation:none!important;}.pfl-tab i{display:none;}}'
  ].join('\n');

  /* ------------------------------------------------------------------ */
  function navHTML() {
    var icons = [ic(P.home, 26, 26, 1.9), ic(P.tag, 26, 26, 1.9), ic(P.flag, 26, 26, 1.9), ic(P.list, 26, 26, 1.9)];
    var h = '<div class="pfl-side"><div class="pfl-mark"></div><div class="pfl-nav"><div class="pfl-pill"></div>';
    for (var i = 0; i < 4; i++) h += '<button type="button" class="pfl-nv" data-go="' + i + '" aria-label="' + SCENES[i] + '">' + icons[i] + '</button>';
    return h + '</div><div class="pfl-av">OH</div></div>';
  }

  function tagCard(name, was, now, body, drop) {
    return '<div class="pfl-tagc' + (drop ? ' pfl-drop" data-in="' + drop : '') + '" style="gap:22px">' +
      '<div style="display:flex;flex-direction:column;gap:6px"><div class="pfl-soft" style="font-size:15px;line-height:18px">' + name + '</div>' +
      '<div style="display:flex;align-items:baseline;gap:14px"><div class="pfl-was">' + was + '</div>' + ic(P.arrow, 34, 18, 2) + '<div class="pfl-now">' + now + '</div></div></div>' + body + '</div>';
  }

  function homeHTML() {
    var lab = function (x, a, b, t, lime) {
      return '<div class="pfl-abs pfl-soft" data-in="' + t + '" style="left:' + x + 'px;top:0;font-size:12px;line-height:140%">' + a + '</div>' +
        (lime
          ? '<div class="pfl-abs" data-in="' + t + '" style="left:' + (x - 2) + 'px;top:19px;background:var(--lime);border-radius:5px;padding:1px 6px;font:800 14px/18px var(--tight)">' + b + '</div>'
          : '<div class="pfl-abs" data-in="' + t + '" style="left:' + x + 'px;top:20px;font:800 14px/18px var(--tight)">' + b + '</div>');
    };
    var flag = function (x, y, t, lime) {
      return '<g class="pfl-flag" data-in="' + t + '"><path d="M' + x + ' ' + y + 'v-34" stroke="#0D1F00" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M' + x + ' ' + (y - 34) + 'l18 7l-18 7z" fill="' + (lime ? '#D8F24B' : '#F3ECDE') + '" stroke="#0D1F00" stroke-width="1.6" stroke-linejoin="round"/></g>';
    };
    var ridge = 'M' + pts(RIDGE).replace(/ /g, 'L');
    return '<div class="pfl-sc" data-sc="0">' +
      '<div class="pfl-top"><div class="pfl-cap" style="font-weight:800">Oak &amp; Hearth <b>· Tuesday, Dec 1</b></div><div class="pfl-same">Every visitor sees the same price</div></div>' +
      '<div style="display:flex;flex:1;gap:56px;width:100%;margin-top:28px">' +
        '<div style="display:flex;flex-direction:column;flex:1;gap:20px">' +
          '<div style="display:flex;flex-direction:column;gap:2px"><div class="pfl-cap">Extra profit since Nov 1</div>' +
          '<div class="pfl-serif" data-big style="font-size:168px;line-height:160px;letter-spacing:-.035em;font-variant-numeric:tabular-nums">+$4,280</div>' +
          '<div class="pfl-soft" style="font-size:16px;line-height:24px;max-width:460px">From 3 price changes you approved. Each flag below is one of them.</div></div>' +
          /* the ridge */
          '<div data-chart style="position:relative;flex:none;width:792px;height:300px">' +
            '<svg width="792" height="300" viewBox="0 0 792 300" style="position:absolute;left:0;top:0"><path d="M0 206.5H740M0 144.5H740M0 82.5H740" stroke="#CFC6B1" stroke-dasharray="2 4" fill="none"/><path d="M109.5 268V0M218.5 268V0M436.5 268V0" stroke="#CFC6B1" fill="none"/><path d="M0 268.5H740" stroke="#0D1F00" stroke-width="1.5"/></svg>' +
            '<div data-ridge style="position:absolute;left:0;top:0;width:740px;height:300px"><svg width="740" height="300" viewBox="0 0 740 300" style="position:absolute;left:0;top:0">' +
              '<defs><clipPath id="pflRidgeClip"><path d="' + ridge + 'V268H0Z"/></clipPath></defs>' +
              '<path d="' + ridge + 'V268H0Z" fill="#E9E0CD"/>' +
              '<path d="' + hatch() + '" stroke="#0D1F00" opacity=".3" clip-path="url(#pflRidgeClip)" fill="none"/>' +
              '<path d="' + ridge + '" fill="none" stroke="#0D1F00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
            '<div data-wedge style="position:absolute;left:540px;top:0;width:200px;height:300px"><svg width="200" height="300" viewBox="540 0 200 300" style="position:absolute;left:0;top:0"><path d="M540 135L740 70L740 110Z" fill="#D8F24B" opacity=".6"/><path d="M540 135L740 70M540 135L740 110" fill="none" stroke="#0D1F00" stroke-width="1.3" stroke-dasharray="5 5"/></svg></div>' +
            '<svg width="792" height="300" viewBox="0 0 792 300" style="position:absolute;left:0;top:0;overflow:visible">' + flag(109, 254, 380) + flag(218, 226, 760) + flag(436, 168, 1480, true) + '</svg>' +
            '<div data-climber style="position:absolute;left:0;top:0;width:48px;height:89px;z-index:2;background:var(--ink);-webkit-mask:url(mark.svg) center/contain no-repeat;mask:url(mark.svg) center/contain no-repeat;will-change:transform"></div>' +
            lab(0, 'Before', '$59 a day', 150) + lab(119, 'Mugs, up $2', '$127 a day', 520) + lab(228, 'Throws, up $4', '$133 a day', 900) + lab(446, 'Candles, up $3 · live', '$151 a day', 1620, true) +
            '<div class="pfl-abs pfl-soft" style="left:0;top:276px;font-size:12px">Nov 1</div><div class="pfl-abs" data-in="1900" style="left:524px;top:276px;font-size:12px;font-weight:600">today</div><div class="pfl-abs pfl-soft" style="left:702px;top:276px;font-size:12px">Dec 31</div>' +
            '<div class="pfl-abs pfl-soft" style="left:750px;top:198px;font-size:11px">$2k</div><div class="pfl-abs pfl-soft" style="left:750px;top:136px;font-size:11px">$4k</div><div class="pfl-abs pfl-soft" style="left:750px;top:74px;font-size:11px">$6k</div>' +
            '<div class="pfl-abs pfl-soft" data-in="2500" style="left:580px;top:157px;font-size:13px;line-height:140%">Heading for <b style="color:var(--ink)">$5,100</b><br><b style="color:var(--ink)">to $6,400</b> by Dec 31</div>' +
            '<div class="pfl-abs" data-in="3000" style="left:580px;top:214px;font:23px/95% \'Reenie Beanie\',cursive">every flag made<br>the climb steeper</div>' +
          '</div>' +
          /* live now */
          '<div style="display:flex;flex-direction:column;padding-top:8px;width:792px"><div class="pfl-cap" style="padding-bottom:10px">Live now</div>' +
            '<div style="display:flex;align-items:center;gap:20px;height:64px;border-top:1px solid var(--rule)">' +
              '<div style="flex:none;width:12px;height:12px;border-radius:99px;background:var(--lime);border:1.5px solid var(--ink)"></div>' +
              '<div style="flex:none;width:200px;display:flex;flex-direction:column;gap:2px"><div style="font-size:16px;line-height:20px;font-weight:600">Candles, up $3</div><div class="pfl-soft" style="font-size:13px">18 of 40 products so far</div></div>' +
              '<div style="flex:1;display:flex;align-items:center;gap:6px"><div style="flex:none;width:14px;height:14px;border-radius:99px;background:var(--ink)"></div><div class="pfl-grow" data-in="2700" style="flex:1;height:2px;background:var(--ink)"></div><div class="pfl-pop" data-in="3250" style="flex:none;width:18px;height:18px;border-radius:99px;background:var(--lime);border:1.5px solid var(--ink)"></div><div style="flex:1;height:2px;background:linear-gradient(90deg,#0D1F00 50%,transparent 50%) 0 0/8px 2px"></div><div style="flex:none;width:14px;height:14px;border-radius:99px;border:1.5px solid var(--ink)"></div></div>' +
              '<div style="flex:none;width:170px;font-size:14px;line-height:19px">Step 2 of 3. Sales are where we expected.</div>' +
              '<button type="button" class="pfl-key pfl-key--paper" data-go="2" style="flex:none;height:44px;padding:0 14px;border-radius:13px;font-size:14px!important;gap:8px;box-shadow:inset 0 2px 0 rgba(255,255,255,.9),inset 0 -3px 0 rgba(13,31,0,.1),0 3px 0 var(--ink)">' + ic(P.undo, 20, 20, 2) + 'Undo</button>' +
            '</div></div>' +
        '</div>' +
        /* next move */
        '<div style="flex:none;width:392px;display:flex;flex-direction:column;gap:16px">' +
          '<div style="display:flex;align-items:baseline;justify-content:space-between;padding-top:6px"><div class="pfl-cap">Your next move</div><div class="pfl-soft" style="font-size:13px">1 of 4</div></div>' +
          tagCard('Linen throw blanket', '$48', '$52',
            '<div style="display:flex;flex-direction:column;gap:8px"><div style="font-size:15px;line-height:22px">Likely to add <b>$230 to $420</b> a month</div>' +
            '<div style="position:relative;flex:none;width:336px;height:62px">' +
              '<div class="pfl-abs" data-in="1900" style="left:152px;top:0;width:140px;text-align:center;font:700 13px/16px var(--tight)">most likely $330</div>' +
              '<div style="position:absolute;left:0;top:26px;width:336px;height:14px;border-radius:4px;background:#E9E0CD"></div><div style="position:absolute;left:0;top:22px;width:2px;height:22px;background:#CFC6B1"></div>' +
              '<div class="pfl-grow" data-in="1400" style="position:absolute;left:155px;top:24px;width:127px;height:18px;border-radius:4px;background:var(--lime);border:1.5px solid var(--ink)"></div>' +
              '<div class="pfl-pop" data-in="1900" style="position:absolute;left:221px;top:19px;width:3px;height:28px;border-radius:2px;background:var(--ink)"></div>' +
              '<div class="pfl-abs pfl-soft" style="left:0;top:46px;font:700 13px/16px var(--tight)">$0</div><div class="pfl-abs pfl-soft" style="left:85px;top:46px;width:140px;text-align:center;font:700 13px/16px var(--tight)">$230</div><div class="pfl-abs pfl-soft" style="left:212px;top:46px;width:140px;text-align:center;font:700 13px/16px var(--tight)">$420</div>' +
            '</div></div>' +
            '<div style="display:flex;flex-direction:column;gap:10px;padding-top:18px;border-top:1px dashed var(--rule)">' +
              '<div style="display:flex;gap:12px;font-size:14px;line-height:20px">' + ic(P.check, 20, 20, 2) + '<div>You stay ahead unless more than <b>15 in 120</b> buyers walk away.</div></div>' +
              '<div style="display:flex;gap:12px;font-size:14px;line-height:20px">' + ic(P.check, 20, 20, 2) + '<div>Worked out from 14 months of your own sales.</div></div></div>' +
            '<div style="display:flex;align-items:center;gap:12px"><button type="button" class="pfl-key" data-go="1" data-cta style="flex:1">Try this price</button><button type="button" class="pfl-key pfl-key--paper" aria-label="Skip this one" style="flex:none;width:58px">' + ic(P.x, 22, 22, 2.1) + '</button></div>', 500) +
        '</div>' +
      '</div></div>';
  }

  function tryHTML() {
    var ticks = '';
    for (var p = 44; p <= 58; p += 2) ticks += '<div data-tick="' + p + '" style="flex:none;width:40px;text-align:center;font:700 14px/18px var(--tight);color:var(--soft)">$' + p + '</div>';
    var step = function (cls, k, v, d, t) { return '<div class="pfl-step ' + cls + '" data-in="' + t + '"><i></i><div><div class="k">' + k + '</div><div class="v" ' + v + '</div>' + (d ? '<div class="d" ' + d + '</div>' : '') + '</div></div>'; };
    var zip = function (ys) { return TX.map(function (x, i) { return x + ',' + ys[i]; }).join(' '); };
    return '<div class="pfl-sc" data-sc="1">' +
      '<div class="pfl-top"><div style="display:flex;align-items:center;gap:14px"><button type="button" data-go="0" aria-label="Back to Home" style="display:flex">' + ic(P.back, 22, 22, 2) + '</button><div class="pfl-cap" style="font-weight:800">Linen throw blanket <b>· try a price</b></div></div><div class="pfl-same">Every visitor sees the same price</div></div>' +
      '<div style="display:flex;flex:1;gap:64px;width:100%;margin-top:24px">' +
        '<div data-try style="position:relative;flex:none;width:760px;height:580px">' +
          '<div style="position:absolute;left:0;top:190px;width:760px;height:12px;border-top:2px solid var(--ink);background:linear-gradient(90deg,#0D1F00 2px,transparent 2px) 0 0/54.2857px 12px"></div>' +
          '<div style="position:absolute;left:-20px;top:210px;width:800px;display:flex;justify-content:space-between">' + ticks + '</div>' +
          '<div style="position:absolute;left:181px;top:150px;width:72px;display:flex;flex-direction:column;align-items:center;gap:4px"><div class="pfl-soft" style="font-size:13px">today</div><div style="width:10px;height:10px;border-radius:99px;border:2px solid var(--ink);background:var(--paper)"></div></div>' +
          '<div class="pfl-guide" data-guide></div>' +
          '<div style="position:absolute;left:0;top:424px;width:760px;border-top:1.5px dashed var(--ink);z-index:3"></div>' +
          '<div class="pfl-abs pfl-soft" style="left:0;top:400px;font-size:13px;z-index:3">same profit as today</div>' +
          '<div class="pfl-abs pfl-cap" style="left:0;top:262px;z-index:3">Extra profit a month</div>' +
          '<div data-band style="position:absolute;left:0;top:270px;width:760px;height:220px"><svg width="760" height="220" viewBox="0 0 760 220" style="position:absolute;left:0;top:0">' +
            '<polygon points="' + zip(THI) + ' ' + TX.slice().reverse().map(function (x, i) { return x + ',' + TLO[TLO.length - 1 - i]; }).join(' ') + '" fill="#D8F24B" opacity=".6"/>' +
            '<polyline points="' + zip(THI) + '" fill="none" stroke="#0D1F00" stroke-width="1.3" stroke-dasharray="5 4"/><polyline points="' + zip(TLO) + '" fill="none" stroke="#0D1F00" stroke-width="1.3" stroke-dasharray="5 4"/>' +
            '<polyline points="' + zip(TMD) + '" fill="none" stroke="#0D1F00" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
          '<svg width="760" height="220" viewBox="0 0 760 220" style="position:absolute;left:0;top:270px;overflow:visible" data-in="1300"><path data-brk fill="none" stroke="#0D1F00" stroke-width="4" stroke-linecap="round"/><path data-dia class="pfl-dia" d="M0 -8l8 8-8 8-8-8z" fill="#D8F24B" stroke="#0D1F00" stroke-width="2" stroke-linejoin="round"/></svg>' +
          '<div data-in="1500" style="position:absolute;left:0;top:0;z-index:3"><div class="pfl-lbl" data-lhi style="background:var(--paper)"></div><div class="pfl-lbl" data-llo></div><div class="pfl-lbl" data-lmd style="background:var(--paper);font-size:13px;font-weight:700"></div></div>' +
          '<div data-in="2800" style="position:absolute;left:500px;top:496px;width:240px;display:flex;gap:10px">' + ic('M4 31c.6-9.800 5.200-18.500 19.600-25.300M15.300 4.300c3.100.3 5.800.7 8.900 1.200-.9 3-1.700 5.600-2.700 8.600', 30, 34, 2) + '<div class="pfl-serif" style="padding-top:14px;font-size:20px;line-height:24px">Past $55 you lose more buyers than the extra covers.</div></div>' +
          '<div class="pfl-hit" data-hit></div>' +
          '<div class="pfl-rig" data-rig><div style="position:absolute;left:-148px;top:62px">' + ic('M37 14.600c-10.500-1.400-20.300-1.300-32.400-.2M12.200 6.100c-3 2.900-5.400 5.400-8.300 8.300 3 2.800 5.300 5.100 8.400 8.100', 40, 28, 2.2) + '</div>' +
            '<div class="pfl-ptag" data-ptag><b data-pnum>$52</b><div class="pfl-grip"><i></i><i></i><i></i><i></i><i></i></div></div>' +
            '<div style="position:absolute;left:108px;top:62px">' + ic('M3 14.200c10.500-1.200 20.300-1.300 32.400.2M27.800 5.900c3 2.900 5.400 5.500 8.300 8.400-3 2.800-5.300 5.100-8.400 8', 40, 28, 2.2) + '</div></div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;flex:1;padding-top:8px">' +
          '<div class="pfl-cap" style="padding-bottom:18px">How we got there</div>' +
          step('first', 'Your price', 'data-v1>$52', '', 700) +
          step('', 'You keep per blanket', 'data-v2>$31 <span>was $27</span>', '>After $21 for the blanket, shipping and fees.', 1100) +
          step('', 'You stay ahead if', 'data-v3>105 of 120 <span>still buy</span>', 'data-d3>120 × $27 today is $3,240. 105 × $31 is $3,255.', 1500) +
          '<div class="pfl-step last" data-in="1900"><i></i><div style="padding-bottom:26px"><div class="k" data-k4>We expect 112 to 118 still buy, so</div><div class="v" data-v4 style="font-size:34px">+$230 to +$420 <span style="font-size:inherit">a month</span></div><div class="d">Worked out from 14 months of your own sales.</div></div></div>' +
          '<div style="display:flex;flex-direction:column;gap:14px;padding-top:6px"><button type="button" class="pfl-key" data-go="2" data-cta style="height:64px;border-radius:18px;font-size:18px!important;gap:12px;box-shadow:inset 0 2px 0 rgba(255,255,255,.75),inset 0 -3px 0 rgba(13,31,0,.16),0 5px 0 var(--ink)">' + ic(P.flag, 22, 22, 2.2, '0 0 26 26') + 'Start with 12 products</button>' +
          '<div class="pfl-soft" style="font-size:14px;line-height:20px">Goes out in 3 steps. If sales drop below what we expect, it pauses and waits for you. You can undo any time.</div></div>' +
        '</div>' +
      '</div></div>';
  }

  function liveHTML() {
    var st = function (box, cap, n, d, soft, t) {
      return '<div data-in="' + t + '" style="flex:1;display:flex;flex-direction:column;gap:4px;padding:16px 16px 0 0"><div style="display:flex;align-items:center;gap:8px"><div style="flex:none;width:12px;height:12px;border-radius:3px;' + box + '"></div><div style="font:800 13px/16px var(--tight);letter-spacing:.06em;text-transform:uppercase' + (soft ? ';color:var(--soft)' : '') + '">' + cap + '</div></div>' +
        '<div class="pfl-serif' + (soft ? ' pfl-soft' : '') + '" style="font-size:32px;line-height:36px">' + n + '</div><div class="pfl-soft" style="font-size:13px;line-height:18px">' + d + '</div></div>';
    };
    return '<div class="pfl-sc" data-sc="2">' +
      '<div class="pfl-top"><div style="display:flex;align-items:center;gap:14px"><button type="button" data-go="0" aria-label="Back to Home" style="display:flex">' + ic(P.back, 22, 22, 2) + '</button><div class="pfl-cap" style="font-weight:800">Candles, up $3 <b>· live since Nov 25</b></div></div><div class="pfl-same">Every visitor sees the same price</div></div>' +
      '<div style="display:flex;flex:1;gap:56px;width:100%;margin-top:28px">' +
        '<div style="display:flex;flex-direction:column;flex:1;gap:24px">' +
          '<div style="display:flex;flex-direction:column;gap:6px"><div class="pfl-serif" style="font-size:136px;line-height:124px;letter-spacing:-.035em">On track.</div>' +
          '<div class="pfl-soft" style="font-size:16px;line-height:24px;max-width:520px">Sales are inside what we expected. <b style="color:var(--ink);font-weight:600"><span data-sofar>+$310</span> so far</b> from 18 candles.</div></div>' +
          '<div style="position:relative;flex:none;width:792px;height:270px">' +
            '<div class="pfl-abs" data-in="1900" style="left:442px;top:14px;font:800 13px/16px var(--tight);z-index:3">today</div>' +
            '<div class="pfl-abs pfl-soft" data-in="1300" style="left:640px;top:30px;width:150px;text-align:right;font-size:13px;line-height:18px;z-index:3">what we expected</div>' +
            '<div data-in="2700" style="position:absolute;left:472px;top:206px;width:320px;display:flex;justify-content:flex-end;gap:8px;z-index:3">' + ic(P.note, 24, 26, 2) + '<div class="pfl-serif" style="padding-top:10px;font-size:20px;line-height:24px;white-space:normal">Below this line, the change pauses and waits for you.</div></div>' +
            '<div data-lband style="position:absolute;left:0;top:10px;width:792px;height:240px"><svg width="792" height="240" viewBox="0 0 792 240" style="position:absolute;left:0;top:0"><polygon points="0,149 198,125 396,101 594,77 792,53 792,149 594,168 396,182 198,197 0,211" fill="#D8F24B" opacity=".6"/><polyline points="0,149 198,125 396,101 594,77 792,53" fill="none" stroke="#0D1F00" stroke-width="1.3" stroke-dasharray="5 4"/><polyline points="0,211 198,197 396,182 594,168 792,149" fill="none" stroke="#0D1F00" stroke-width="2" stroke-dasharray="8 5"/><line x1="459" y1="20" x2="459" y2="230" stroke="#CFC6B1"/></svg></div>' +
            '<div data-lline style="position:absolute;left:0;top:10px;width:462px;height:240px"><svg width="462" height="240" viewBox="0 0 462 240" style="position:absolute;left:0;top:0"><polyline points="0,182 110,174 240,158 380,146 459,134" fill="none" stroke="#0D1F00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
            '<div class="pfl-pop" data-in="2350" style="position:absolute;left:448px;top:133px;width:22px;height:22px"><svg width="22" height="22" viewBox="-11 -11 22 22"><path d="M0 -9l9 9-9 9-9-9z" fill="#D8F24B" stroke="#0D1F00" stroke-width="2" stroke-linejoin="round"/></svg></div>' +
          '</div>' +
          '<div style="display:flex;width:792px;border-top:1px solid var(--rule)">' +
            st('background:var(--ink)', 'Step 1 · done', '12 candles', 'Held steady for 3 days.', false, 500) +
            st('background:var(--lime);border:1.5px solid var(--ink)', 'Step 2 · now', '18 candles', 'Watching until Thursday.', false, 800) +
            st('border:1.5px solid var(--ink)', 'Step 3 · Thursday', 'All 40 candles', 'Only if step 2 holds.', true, 1100) +
          '</div>' +
          '<div style="flex:none;width:792px;display:flex;flex-direction:column;gap:10px;padding-top:14px">' +
            '<div style="display:flex;align-items:baseline;justify-content:space-between"><div class="pfl-cap">Where the 40 candles are now</div><div class="pfl-soft" style="font-size:13px">The rest move Thursday at 6:00 am, only if step 2 holds.</div></div>' +
            '<div style="display:flex;gap:4px;height:44px;width:792px">' +
              '<div class="pfl-seg" data-seg1 style="flex:none;width:235px;padding:0 14px;border-radius:8px 3px 3px 8px;background:var(--ink);color:var(--paper)">12 candles at $27</div>' +
              '<div class="pfl-seg" data-seg2 style="flex:none;width:116px;padding:0 12px;border-radius:3px;background:var(--lime);border:1.5px solid var(--ink)">6 more</div>' +
              '<div class="pfl-seg" style="flex:1;min-width:0;padding:0 14px;border-radius:3px 8px 8px 3px;background:var(--sunk);border:1.5px dashed var(--rule);color:var(--soft);font-weight:700"><span data-rest>22 candles still at $24</span></div>' +
            '</div></div>' +
        '</div>' +
        '<div style="flex:none;width:392px;display:flex;flex-direction:column;gap:20px">' +
          tagCard('Soy candles, 18 of 40', '$24', '$27',
            '<button type="button" class="pfl-key pfl-key--paper" data-undo style="height:64px;border-radius:18px;font-size:18px!important;gap:12px;box-shadow:inset 0 2px 0 rgba(255,255,255,.9),inset 0 -3px 0 rgba(13,31,0,.1),0 5px 0 var(--ink)">' + ic(P.undo, 24, 24, 2, '0 0 20 20') + '<span data-undot>Undo this change</span></button>' +
            '<div class="pfl-soft" style="font-size:14px;line-height:20px">Puts all 18 candles back to $24, the price saved before we started. Takes about a minute.</div>', 300).replace('gap:22px', 'gap:20px') +
          '<div style="display:flex;flex-direction:column"><div class="pfl-cap" style="padding:8px 0 10px">What happened</div>' +
            '<div class="pfl-log" data-in="3700"><span>Dec 1</span><div>Step 2 started. 6 more candles to $27.</div></div>' +
            '<div class="pfl-log" data-in="2100"><span>Nov 28</span><div>Step 1 held. Sales stayed as expected.</div></div>' +
            '<div class="pfl-log" data-in="1500"><span>Nov 25</span><div>You approved it. 12 candles to $27.</div></div>' +
          '</div>' +
        '</div>' +
      '</div></div>';
  }

  function histHTML() {
    var row = function (t, hot, tm, nm, sub, a, b, icn, by, why, end) {
      return '<div class="pfl-row' + (hot ? '" data-hot="1' : '') + '" data-in="' + t + '"><div class="tm">' + tm + '</div><div class="nm"><b>' + nm + '</b><span>' + sub + '</span></div>' +
        '<div class="pr"><s>' + a + '</s>' + ic(P.sarrow, 20, 10, 1.7) + '<b>' + b + '</b></div><div class="by">' + ic(icn, 18, 18, 1.8) + by + '</div><div class="wy"' + (hot ? ' style="color:var(--ink)"' : '') + '>' + why + '</div>' + end + '</div>';
    };
    var und = '<span class="pfl-soft" style="display:flex">' + ic('M4 8.200c3.600-.5 7-.6 9.300.5 3.500 1.700 3.400 6.300-.8 7.300M7.300 4.300 3.600 8.200l4.200 3.200', 20, 20, 1.8) + '</span>';
    var day = function (t, s, first) { return '<div class="pfl-day" data-in="' + t + '"' + (first ? ' style="padding-top:0"' : '') + '>' + s + '</div>'; };
    var chips = ['All 214', 'Raised 176', 'Put back 38', 'By you', 'Asked by an agent'].map(function (c, i) { return '<div class="pfl-fchip' + (i ? '' : ' on') + '">' + c + '</div>'; }).join('');
    return '<div class="pfl-sc" data-sc="3" style="padding:32px 56px 0;gap:22px">' +
      '<div class="pfl-top"><div class="pfl-soft" style="font:800 12px/16px var(--tight);letter-spacing:.14em">HISTORY</div><div class="pfl-same">Every visitor sees the same price</div></div>' +
      '<div style="display:flex;align-items:flex-end;justify-content:space-between"><div style="display:flex;flex-direction:column;gap:8px"><div class="pfl-serif" style="font-size:66px;line-height:95%;letter-spacing:-.035em">Every price, on the record.</div>' +
        '<div class="pfl-soft" style="font-size:15px;line-height:18px">214 price writes since Nov 1. Each one keeps the price it replaced, so any of them can be put back.</div></div>' +
        '<div class="pfl-key pfl-key--paper" style="height:auto;padding:12px 18px;border-radius:12px;font:800 12px/16px var(--tight)!important;letter-spacing:.1em;box-shadow:0 3px 0 var(--ink)">' + ic(P.dl, 18, 18, 1.9) + 'DOWNLOAD CSV</div></div>' +
      '<div style="display:flex;align-items:center;gap:10px">' + chips + '<div style="flex:1"></div><div class="pfl-soft" style="flex:none;width:230px;display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:999px;background:var(--sunk);font-size:13px">' + ic(P.find, 15, 15, 1.7) + 'Find a product</div></div>' +
      '<div style="display:flex;flex:1;gap:28px">' +
        '<div style="flex:1;display:flex;flex-direction:column">' +
          day(150, 'TODAY, DEC 1', true) + row(220, 0, '9:02 am', 'Candles', '6 more products, 18 of 40 now', '$24', '$27', P.clock, 'Your schedule', 'Step 2 of 3. Step 1 held up.', und) +
          day(330, 'WED, NOV 25') + row(400, 0, '6:00 am', 'Candles', 'First 12 products of 40', '$24', '$27', P.you, 'You', 'Step 1 of 3. You started the Candles change.', und) +
          day(510, 'TUE, NOV 24') + row(580, 1, '2:14 pm', 'Rugs', 'All 6 products, put back', '$209', '$189', P.you, 'You', 'It paused on Nov 23. You chose to put it back.', ic('M5.5 2.600 11 8l-5.400 5.500', 16, 16, 2)) +
          day(690, 'FRI, NOV 20') + row(760, 0, '11:40 am', 'Tea towels', 'All 4 products', '$14', '$15', P.spark, 'Restock agent', 'It asked after a cost rise. You said yes.', und) +
          day(870, 'TUE, NOV 17') + row(940, 0, '6:00 am', 'Rugs', 'All 6 products', '$189', '$209', P.you, 'You', 'You started the Rugs change. Put back on Nov 24.', '<span style="display:flex;color:var(--rule)">' + ic('M4.500 10.600l3.600 3.600 7.600-8.400', 20, 20, 1.9) + '</span>') +
          '<div data-in="1050" style="display:flex;gap:8px;padding:16px 14px;font-size:13px"><b style="font-weight:600;text-decoration:underline">Show older</b><span class="pfl-soft">Mugs on Nov 12, Throws on Nov 3, and 168 more.</span></div>' +
        '</div>' +
        '<div style="flex:none;width:372px;display:flex;flex-direction:column">' +
          '<div data-in="1350" style="display:flex;flex-direction:column;gap:16px;padding:22px 24px 24px;background:var(--raised);border:1.5px solid var(--ink);border-radius:20px;box-shadow:0 2px 0 var(--ink)">' +
            '<div style="display:flex;align-items:center;justify-content:space-between"><div class="pfl-soft" style="font:800 11px/14px var(--tight);letter-spacing:.14em">THE FULL STORY</div>' +
              '<div style="flex:none;width:58px;height:58px;border-radius:50%;border:2px solid var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotate(-9deg);font:900 10px/110% var(--tight);letter-spacing:.08em"><span>PUT</span><span>BACK</span></div></div>' +
            '<div style="display:flex;flex-direction:column;gap:4px"><div class="pfl-serif" style="font-size:33px;line-height:100%;letter-spacing:-.02em">Rugs went back to $189.</div><div class="pfl-soft" style="font-size:13px">Tuesday, Nov 24 at 2:14 pm. All 6 products.</div></div>' +
            '<div style="display:flex;flex-direction:column">' +
              '<div class="pfl-tl"><i></i><div><b>Nov 17. You raised it to $209.</b>We saved the old $189 before touching anything.</div></div>' +
              '<div class="pfl-tl"><i></i><div><b>Nov 23. Sales fell below your line, so it paused.</b>9 people bought. Your line was at least 14 a week.</div></div>' +
              '<div class="pfl-tl last"><i></i><div style="padding-bottom:0"><b>Nov 24. You put it back.</b>One tap. It took about a minute.</div></div>' +
            '</div>' +
            '<div style="height:1px;background:var(--rule)"></div>' +
            '<div style="display:flex;flex-direction:column;gap:8px"><div class="pfl-soft" style="font:800 11px/14px var(--tight);letter-spacing:.14em">WHAT WENT INTO THIS PRICE</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px"><div class="pfl-pc">Your cost, $112</div><div class="pfl-pc">8 weeks of sales</div><div class="pfl-pc">Your safety line</div></div>' +
              '<div class="pfl-soft" style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--soft)"><span style="display:flex;color:var(--ink)">' + ic('M3 8.600l3.200 3.200 6.800-7.600', 16, 16, 2) + '</span>Nothing about any shopper. One price for everyone.</div></div>' +
            '<div style="display:flex;align-items:center;gap:16px;padding-top:2px"><div class="pfl-key" style="flex:none;height:auto;padding:12px 18px;border-radius:12px;font:800 12px/16px var(--tight)!important;letter-spacing:.1em">TRY $199 INSTEAD</div><div style="font-size:13px;font-weight:600;text-decoration:underline;white-space:pre">Open the Rugs change</div></div>' +
          '</div>' +
          '<div data-in="1900" style="display:flex;gap:8px;padding:16px 8px 0">' + ic(P.note2, 30, 26, 1.7) + '<div class="pfl-serif" style="font-size:19px;line-height:120%">Tap any row to see why the price moved.</div></div>' +
        '</div>' +
      '</div></div>';
  }

  /* ================================================================== */
  function initPfLive(root) {
    if (typeof root === 'string') root = document.querySelector(root);
    if (!root) return function () {};

    var style = document.createElement('style');
    style.setAttribute('data-pfl', '1');
    style.textContent = CSS;
    document.head.appendChild(style);

    var tabs = SCENES.map(function (s, i) { return '<button type="button" class="pfl-tab" data-go="' + i + '" aria-label="Jump to ' + s + '" style="flex:' + DUR[i] + ' 1 0"><i></i></button>'; }).join('');
    root.innerHTML =
      '<section class="pfl" aria-label="The Priceflag dashboard, playing a sample store"><div class="pfl-in">' +
        '<div class="pfl-stage"><div class="pfl-paint" aria-hidden="true"></div>' +
          '<div class="pfl-app"><div class="pfl-chrome" aria-hidden="true"><div class="pfl-lights"><i></i><i></i><i></i></div><div class="pfl-url"><em></em>dashboard.priceflag.org</div></div>' +
          '<div class="pfl-win"><div class="pfl-cv">' + navHTML() + homeHTML() + tryHTML() + liveHTML() + histHTML() +
            '<div class="pfl-cur" aria-hidden="true"><svg width="34" height="34" viewBox="0 0 34 34"><path d="M3 2.500l9.200 25.500 4.300-10.300 10.500-4z" fill="#0D1F00" stroke="#F3ECDE" stroke-width="2.2" stroke-linejoin="round"/></svg></div>' +
          '</div></div></div>' +
          '<div class="pfl-scrub"><button type="button" class="pfl-pp" aria-label="Pause"></button><div class="pfl-segs">' + tabs + '</div><div class="pfl-now" aria-hidden="true"></div></div>' +
        '</div>' +
      '</div></section>';

    var sec = root.firstChild;
    var win = sec.querySelector('.pfl-win');
    var cv = sec.querySelector('.pfl-cv');
    var cur = sec.querySelector('.pfl-cur');
    var pill = sec.querySelector('.pfl-pill');
    var panels = [].slice.call(sec.querySelectorAll('.pfl-sc'));
    var tabEls = [].slice.call(sec.querySelectorAll('.pfl-tab'));
    var navEls = [].slice.call(sec.querySelectorAll('.pfl-nv'));
    var ppBtn = sec.querySelector('.pfl-pp'), nowEl = sec.querySelector('.pfl-now');
    var TOTAL = DUR[0] + DUR[1] + DUR[2] + DUR[3];
    var PP_PAUSE = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.500 1.500h2.500v9H2.500zM7 1.500h2.500v9H7z" fill="#d8f24b"/></svg>';
    var PP_PLAY = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.500 1.500v9l8-4.500z" fill="#d8f24b"/></svg>';
    var userPaused = false, sceneT0 = 0, running = false;
    function clock() {
      var before = 0; for (var k = 0; k < curScene; k++) before += DUR[k];
      var t = before + (running ? Math.min(DUR[curScene], now() - sceneT0) : DUR[curScene]);
      var sec = Math.floor(t / 1000);
      nowEl.innerHTML = '<span><b>' + SCENES[curScene] + '</b> · </span>0:' + (sec < 10 ? '0' : '') + sec + ' / 0:' + Math.round(TOTAL / 1000);
    }
    function ppLabel() { var p = userPaused || reduce; ppBtn.innerHTML = p ? PP_PLAY : PP_PAUSE; ppBtn.setAttribute('aria-label', p ? 'Play' : 'Pause'); }
    var $ = function (sel, p) { return (p || sec).querySelector(sel); };

    var reduce = false, mq = null;
    try { mq = window.matchMedia('(prefers-reduced-motion: reduce)'); reduce = mq.matches; } catch (e) {}

    var gen = 0, timers = [], curScene = 0, visible = false, started = false, scale = 1, phone = false, dead = false;
    var now = function () { return (window.performance && performance.now) ? performance.now() : Date.now(); };
    var raf = window.requestAnimationFrame ? function (f) { return window.requestAnimationFrame(f); } : function (f) { return setTimeout(f, 16); };

    function clearTimers() { for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]); timers = []; }
    function at(ms, fn) { var g = gen; timers.push(setTimeout(function () { if (g === gen && !dead) fn(); }, ms)); }
    function tween(ms, fn, ease) {
      var g = gen, t0 = now(), done = false;
      function fin() { if (done || g !== gen || dead) return; done = true; fn(1); }
      function step() { if (done || g !== gen || dead) return; var p = (now() - t0) / ms; if (p >= 1) return fin(); fn(ease ? ease(p) : p); raf(step); }
      raf(step);
      timers.push(setTimeout(fin, ms + 90));
    }
    var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
    var easeIO = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    function clip(el, rightPx) { var v = 'inset(-20px ' + Math.max(0, rightPx).toFixed(1) + 'px -20px -20px)'; el.style.webkitClipPath = v; el.style.clipPath = v; }

    /* ---- layout: scale the canvas into the window, or aim the camera --- */
    var FOCUS = [0, 0, CW, CH], camW = 0, camH = 0;
    function applyCam(animate) {
      var W = camW, H = camH; if (!W) return;
      var f = phone ? FOCUS : [0, 0, CW, CH];
      var s = Math.min(W / f[2], H / f[3]);
      s = Math.max(s, W / CW, H / CH);
      var tx = W / 2 - (f[0] + f[2] / 2) * s, ty = H / 2 - (f[1] + f[3] / 2) * s;
      tx = Math.min(0, Math.max(W - CW * s, tx)); ty = Math.min(0, Math.max(H - CH * s, ty));
      scale = s;
      cv.classList.toggle('cam', !!animate && !reduce);
      cv.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) scale(' + s.toFixed(5) + ')';
    }
    function focus(x, y, w, h) { FOCUS = [x, y, w, h]; if (phone) applyCam(true); }
    function layout() {
      var W = win.clientWidth; if (!W) return;
      phone = W < 620;
      camW = W; camH = phone ? Math.round(W * 1.08) : Math.round(W * CH / CW);
      win.style.height = camH + 'px';
      applyCam(false);
    }

    /* ---- element position inside the canvas, in canvas pixels ---------- */
    function centerOf(el) {
      var a = el.getBoundingClientRect(), b = cv.getBoundingClientRect();
      var s = b.width / CW || 1;
      return [(a.left - b.left + a.width / 2) / s, (a.top - b.top + a.height / 2) / s];
    }
    function cursorTo(el, dx, dy) {
      var c = centerOf(el); c[0] += dx || 0; c[1] += dy || 0;
      cur.style.transform = 'translate3d(' + c[0].toFixed(1) + 'px,' + c[1].toFixed(1) + 'px,0)';
      cur.classList.add('vis');
      if (phone) focus(c[0] - 230, c[1] - 300, 460, 500);
    }
    function press(el, then) {
      cur.classList.remove('tap'); void cur.offsetWidth; cur.classList.add('tap');
      el.classList.add('is-down');
      at(220, function () { el.classList.remove('is-down'); });
      at(330, then);
    }

    /* ---- scene: Home -------------------------------------------------- */
    var hBig = $('[data-big]'), hRidge = $('[data-ridge]'), hWedge = $('[data-wedge]'), hClimb = $('[data-climber]');
    function homeFront(x) {
      clip(hRidge, 740 - x - 2);
      hClimb.style.transform = 'translate3d(' + (x - 18).toFixed(1) + 'px,' + (ridgeY(x) - 87).toFixed(1) + 'px,0)';
    }
    function homeFinal() { hBig.textContent = '+$4,280'; homeFront(540); clip(hWedge, 0); }
    function homePlay(auto) {
      hBig.textContent = '+$0'; homeFront(0); clip(hWedge, 200);
      focus(120, 70, 760, 640);
      tween(1700, function (p) { hBig.textContent = money(Math.round(4280 * p / 10) * 10); }, easeOut);
      at(150, function () { tween(1750, function (p) { homeFront(540 * p); }); });
      at(1950, function () { tween(700, function (p) { clip(hWedge, 200 * (1 - p)); }, easeOut); });
      at(3300, function () { focus(960, 70, 460, 660); });
      if (!auto) return;
      var key = $('[data-sc="0"] [data-cta]');
      at(4500, function () { cursorTo(key, 30, 6); });
      at(6000, function () { press(key, function () { show(1, true); }); });
    }

    /* ---- scene: Try a price ------------------------------------------- */
    var tBox = $('[data-try]'), tRig = $('[data-rig]'), tGuide = $('[data-guide]'), tBand = $('[data-band]'), tBrk = $('[data-brk]'), tDia = $('[data-dia]'),
        tHi = $('[data-lhi]'), tLo = $('[data-llo]'), tMd = $('[data-lmd]'), tNum = $('[data-pnum]'), tHit = $('[data-hit]'),
        tV1 = $('[data-v1]'), tV2 = $('[data-v2]'), tV3 = $('[data-v3]'), tD3 = $('[data-d3]'), tK4 = $('[data-k4]'), tV4 = $('[data-v4]');
    var ticks = [].slice.call(sec.querySelectorAll('[data-tick]'));
    var price = 52, lastWhole = -1;
    var toMoney = function (y) { return Math.round((154 - y) * 3.7 / 10) * 10; };
    function setPrice(p) {
      price = p;
      var x = (p - 44) / 14 * 760;
      var yh = lerpAt(TX, THI, x), yl = lerpAt(TX, TLO, x), ym = lerpAt(TX, TMD, x);
      tRig.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
      tGuide.style.transform = 'translate3d(' + (x - 1).toFixed(1) + 'px,0,0)';
      tBrk.setAttribute('d', 'M' + x.toFixed(1) + ' ' + yh.toFixed(1) + 'V' + yl.toFixed(1) + 'M' + (x - 8).toFixed(1) + ' ' + yh.toFixed(1) + 'h16M' + (x - 8).toFixed(1) + ' ' + yl.toFixed(1) + 'h16');
      tDia.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + ym.toFixed(1) + ')');
      tHi.style.transform = 'translate3d(' + (x + 12).toFixed(1) + 'px,' + (270 + yh - 24).toFixed(1) + 'px,0)';
      tLo.style.transform = 'translate3d(' + (x + 12).toFixed(1) + 'px,' + (270 + yl + 6).toFixed(1) + 'px,0)';
      tMd.style.transform = 'translate3d(' + (x + 22).toFixed(1) + 'px,' + (270 + ym - 9).toFixed(1) + 'px,0)';
      tMd.style.opacity = (yl - yh) < 34 ? '0' : '1';
      var w = Math.round(p);
      if (w === lastWhole) return;
      lastWhole = w;
      var xw = (w - 44) / 14 * 760;
      var hi = toMoney(lerpAt(TX, THI, xw)), lo = toMoney(lerpAt(TX, TLO, xw)), md = toMoney(lerpAt(TX, TMD, xw));
      var keep = w - 21, need = Math.ceil(3240 / keep);
      var a = Math.round((3240 + lo) / keep), b = Math.round((3240 + hi) / keep);
      tNum.textContent = '$' + w;
      tHi.textContent = money(hi); tLo.textContent = money(lo); tMd.textContent = 'most likely ' + money(md);
      tLo.style.visibility = hi === lo ? 'hidden' : 'visible';
      tV1.textContent = '$' + w;
      tV2.innerHTML = '$' + keep + ' <span>was $27</span>';
      tV3.innerHTML = need <= 120 ? need + ' of 120 <span>still buy</span>' : need + ' buy <span>up from 120</span>';
      tD3.textContent = '120 × $27 today is $3,240. ' + need + ' × $' + keep + ' is ' + usd(need * keep) + '.';
      tK4.textContent = w === 48 ? 'Same price as today, so' : 'We expect ' + Math.min(a, b) + ' to ' + Math.max(a, b) + (Math.max(a, b) > 120 ? ' to buy, so' : ' still buy, so');
      tV4.innerHTML = (hi === lo ? money(hi).replace('+', '') : money(lo) + ' to ' + money(hi)) + ' <span style="font-size:inherit">a month</span>';
      for (var i = 0; i < ticks.length; i++) {
        var on = +ticks[i].getAttribute('data-tick') === w || +ticks[i].getAttribute('data-tick') === 48;
        ticks[i].style.color = on ? 'var(--ink)' : ''; ticks[i].style.fontWeight = +ticks[i].getAttribute('data-tick') === w ? '900' : '';
      }
    }
    function tryFinal() { clip(tBand, 0); lastWhole = -1; setPrice(price); }
    function tryPlay(auto) {
      tBox.classList.add('pfl-drag'); tRig.classList.add('drag');
      lastWhole = -1; setPrice(48); clip(tBand, 760);
      focus(120, 70, 830, 640);
      at(250, function () { tween(1300, function (p) { clip(tBand, 760 * (1 - p)); }, easeOut); });
      at(650, function () { tween(1500, function (p) { setPrice(48 + 4 * p); }, easeIO); });
      at(2250, function () { tBox.classList.remove('pfl-drag'); tRig.classList.remove('drag'); });
      at(2500, function () { focus(950, 70, 470, 700); });
      if (!auto) return;
      var key = $('[data-sc="1"] [data-cta]');
      at(3500, function () { cursorTo(key, 60, 8); });
      at(5000, function () { press(key, function () { show(2, true); }); });
    }
    /* the tag drags along its ruler */
    var dragging = false;
    function priceFromEvent(e) {
      var r = tBox.getBoundingClientRect();
      var x = (e.clientX - r.left) / (r.width / 760);
      return Math.max(44, Math.min(58, Math.round(44 + x / 760 * 14)));
    }
    function onDown(e) {
      if (e.button) return;
      dragging = true; hold();
      tHit.classList.add('drag');
      try { tHit.setPointerCapture(e.pointerId); } catch (err) {}
      setPrice(priceFromEvent(e));
    }
    function onMove(e) { if (dragging) { setPrice(priceFromEvent(e)); bumpIdle(); } }
    function onUp() { dragging = false; tHit.classList.remove('drag'); }
    tHit.addEventListener('pointerdown', onDown);
    tHit.addEventListener('pointermove', onMove);
    tHit.addEventListener('pointerup', onUp);
    tHit.addEventListener('pointercancel', onUp);

    /* ---- scene: Live change ------------------------------------------- */
    var lBand = $('[data-lband]'), lLine = $('[data-lline]'), lSeg1 = $('[data-seg1]'), lSeg2 = $('[data-seg2]'), lRest = $('[data-rest]'), lSofar = $('[data-sofar]'), lUndo = $('[data-undo]'), lUndoT = $('[data-undot]');
    function seg(el, w, pad, bw) { el.style.width = w + 'px'; el.style.padding = '0 ' + pad + 'px'; if (bw !== undefined) el.style.borderWidth = bw; }
    function liveFinal() { clip(lBand, 0); clip(lLine, 0); seg(lSeg1, 235, 14); seg(lSeg2, 116, 12, '1.5px'); lRest.textContent = '22 candles still at $24'; lSofar.textContent = '+$310'; lUndoT.textContent = 'Undo this change'; }
    function livePlay(auto) {
      clip(lBand, 792); clip(lLine, 462); seg(lSeg1, 0, 0); seg(lSeg2, 0, 0, '0px'); lRest.textContent = '40 candles at $24'; lSofar.textContent = '+$0'; lUndoT.textContent = 'Undo this change';
      focus(120, 70, 830, 560);
      at(250, function () { tween(1100, function (p) { clip(lBand, 792 * (1 - p)); }, easeOut); });
      at(900, function () { tween(1500, function (p) { clip(lLine, 462 * (1 - p)); }, easeIO); });
      at(900, function () { tween(1500, function (p) { lSofar.textContent = money(Math.round(310 * p / 10) * 10); }, easeIO); });
      at(1500, function () { seg(lSeg1, 235, 14); lRest.textContent = '28 candles still at $24'; });
      at(2900, function () { focus(120, 500, 830, 400); });
      at(3700, function () { seg(lSeg2, 116, 12, '1.5px'); lRest.textContent = '22 candles still at $24'; });
      if (!auto) return;
      at(4900, function () { cursorTo(navEls[3], 8, 8); });
      at(6200, function () { press(navEls[3], function () { show(3, true); }); });
    }
    function onUndo() {
      hold();
      lUndoT.textContent = 'Sample store, nothing changed';
      clearTimeout(onUndo.t); onUndo.t = setTimeout(function () { lUndoT.textContent = 'Undo this change'; }, 2200);
    }
    lUndo.addEventListener('click', onUndo);

    /* ---- scene: History ------------------------------------------------ */
    var hot = $('[data-hot]');
    function histFinal() { hot.classList.add('hot'); }
    function histPlay(auto) {
      hot.classList.remove('hot');
      focus(120, 120, 760, 640);
      at(1250, function () { hot.classList.add('hot'); });
      at(1500, function () { focus(1000, 230, 430, 640); });
      if (!auto) return;
      at(2500, function () { cursorTo(navEls[0], 8, 8); });
      at(3550, function () { press(navEls[0], function () { show(0, true); }); });
    }

    var PLAY = [homePlay, tryPlay, livePlay, histPlay];
    var FINAL = [homeFinal, tryFinal, liveFinal, histFinal];

    /* ---- the director -------------------------------------------------- */
    function mark(i) {
      curScene = i;
      for (var k = 0; k < 4; k++) {
        panels[k].classList.toggle('on', k === i);
        tabEls[k].classList.toggle('on', k === i); tabEls[k].classList.remove('run'); tabEls[k].classList.remove('full');
        tabEls[k].classList.toggle('done', k < i);
        navEls[k].classList.toggle('on', k === i);
      }
      pill.style.transform = 'translate3d(0,' + (i * 62) + 'px,0)';
    }
    function reset(i) {
      var p = panels[i], els = p.querySelectorAll('[data-in]');
      p.classList.add('pfl-noanim');
      for (var k = 0; k < els.length; k++) els[k].classList.remove('in');
      void p.offsetWidth;
      p.classList.remove('pfl-noanim');
    }
    function settle(i) {
      var els = panels[i].querySelectorAll('[data-in]');
      for (var k = 0; k < els.length; k++) els[k].classList.add('in');
      tBox.classList.remove('pfl-drag'); tRig.classList.remove('drag');
      FINAL[i]();
    }
    function show(i, auto) {
      gen++; clearTimers();
      cur.classList.remove('vis');
      if (reduce) { mark(i); settle(i); tabEls[i].classList.add('full'); running = false; clock(); FOCUS = [0, 0, CW, CH]; applyCam(false); return; }
      reset(i); mark(i);
      running = !!auto; sceneT0 = now(); if (!auto) tabEls[i].classList.add('full'); clock();
      [].forEach.call(panels[i].querySelectorAll('[data-in]'), function (el) {
        at(+el.getAttribute('data-in') + 200, function () { el.classList.add('in'); });
      });
      PLAY[i](auto);
      if (auto) {
        var tab = tabEls[i]; tab.firstElementChild.style.animationDuration = DUR[i] + 'ms';
        void tab.offsetWidth; tab.classList.add('run');
        at(DUR[i] + 1200, function () { show((i + 1) % 4, true); });   // safety net if a cursor beat is lost
      } else {
        at(4200, function () { settle(i); });
        at(IDLE_MS + 4200, function () { if (visible && !userPaused) show((i + 1) % 4, true); });
      }
    }
    /* a person took over: finish the scene where it stands and wait */
    function hold() {
      gen++; clearTimers();
      cur.classList.remove('vis');
      tabEls[curScene].classList.remove('run'); tabEls[curScene].classList.add('full');
      running = false; clock();
      settle(curScene);
      bumpIdle();
    }
    var idleT = 0;
    function bumpIdle() {
      clearTimeout(idleT);
      if (reduce || userPaused) return;
      idleT = setTimeout(function () { if (visible && !dragging && !dead) show((curScene + 1) % 4, true); }, IDLE_MS);
    }

    function onClick(e) {
      var b = e.target.closest ? e.target.closest('[data-go]') : null;
      if (!b || !sec.contains(b)) return;
      clearTimeout(idleT);
      show(+b.getAttribute('data-go'), false);
    }
    sec.addEventListener('click', onClick);
    function onPP() {
      if (reduce) return;
      userPaused = !userPaused; ppLabel();
      if (userPaused) { hold(); clearTimeout(idleT); } else show(curScene, true);
    }
    ppBtn.addEventListener('click', onPP);
    var clockT = setInterval(function () { if (running) clock(); }, 250);

    /* ---- run only while on screen -------------------------------------- */
    function setVisible(v) {
      if (v === visible) return;
      visible = v;
      if (reduce) return;
      if (v) { started = true; clearTimeout(idleT); if (!userPaused) show(curScene, true); }
      else { gen++; clearTimers(); clearTimeout(idleT); running = false; cur.classList.remove('vis'); tabEls[curScene].classList.remove('run'); }
    }
    var io = null, ro = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (en) { setVisible(en[en.length - 1].isIntersecting); }, { threshold: 0.25 });
      io.observe(win);
    }
    // If the observer never reports (a starved background tab), start anyway.
    var kick = setTimeout(function () { if (!started && !reduce) setVisible(true); }, io ? 4000 : 0);

    var onResize = function () { layout(); };
    if ('ResizeObserver' in window) { ro = new ResizeObserver(onResize); ro.observe(win); }
    window.addEventListener('resize', onResize);
    var onVis = function () { if (document.hidden) setVisible(false); else if (io === null) setVisible(true); else { io.unobserve(win); io.observe(win); } };
    document.addEventListener('visibilitychange', onVis);
    var onMq = function () { reduce = mq.matches; gen++; clearTimers(); if (reduce) show(curScene, false); else if (visible) show(curScene, true); };
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }

    layout();
    mark(0);
    for (var s = 0; s < 4; s++) settle(s);     // correct with no script timers at all
    price = 52;
    ppLabel(); clock();

    return function cleanup() {
      dead = true; gen++; clearTimers(); clearInterval(clockT); clearTimeout(idleT); clearTimeout(kick); clearTimeout(onUndo.t);
      if (io) io.disconnect(); if (ro) ro.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', onMq); else if (mq.removeListener) mq.removeListener(onMq); }
      if (style.parentNode) style.parentNode.removeChild(style);
      root.innerHTML = '';
    };
  }

  window.initPfLive = initPfLive;
})();
