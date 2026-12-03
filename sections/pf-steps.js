/* =====================================================================
   Priceflag — how it works, in three steps
   ---------------------------------------------------------------------
   Usage:   var cleanup = window.initPfSteps(rootElement);

   Exactly one global: window.initPfSteps. Selectors are prefixed `.pfs-`.

   One pinned screen. The three steps sit in a list on the left; the card
   on the right holds one small, real piece of the product per step: the
   price tag, the rollout bar (night panel), the band chart. Scrolling
   moves through the steps, fills the active step's rule, and swaps the
   card. Each piece plays when its step becomes active.

   With reduced motion, or on a very short screen, the section falls back
   to three plain rows with every piece in its finished state.

   Every piece is drawn at a fixed design size and scaled to its card, so
   the type and the strokes keep their proportions on a phone.
   ===================================================================== */
(function () {
  'use strict';

  var CSS = [
  '.pfs{--paper:#F3ECDE;--raised:#FAF6EC;--sunk:#E9E0CD;--ink:#0D1F00;--soft:#4A5540;--rule:#CFC6B1;--lime:#D8F24B;',
  ' --serif:"Hedvig Letters Serif",Georgia,Cambria,"Times New Roman",serif;--sans:"Inter",system-ui,"Helvetica Neue",Arial,sans-serif;--tight:"Inter Tight","Inter",system-ui,sans-serif;--ease:cubic-bezier(.22,1,.36,1);',
  ' box-sizing:border-box;position:relative;padding:0 clamp(14px,3.4vw,48px);font-family:var(--sans);color:#f3ecde;}',
  '.pfs *{box-sizing:border-box;}',
  '.pfs-in{max-width:1344px;margin:0 auto;}',
  '.pfs-eye{font:800 12px/16px var(--tight);letter-spacing:.14em;text-transform:uppercase;color:#d8f24b;margin:0 0 14px;}',
  '.pfs-h{margin:0;font-family:var(--serif);font-weight:400;font-size:clamp(28px,min(3.5vw,5.6vh),50px);line-height:1.08;letter-spacing:-.02em;max-width:11em;text-wrap:balance;}',
  '.pfs-n{flex:none;font:800 13px/16px var(--tight);letter-spacing:.14em;color:#d8f24b;}',
  '.pfs-t{margin:0;font-family:var(--serif);font-weight:400;font-size:clamp(21px,2.2vw,31px);line-height:1.16;letter-spacing:-.015em;text-wrap:balance;}',
  '.pfs-p{margin:0;font-size:clamp(15px,1.2vw,17px);line-height:1.55;color:rgba(243,236,222,.72);}',
  '.pfs-card{position:relative;min-width:0;width:100%;aspect-ratio:16/10.4;border-radius:clamp(18px,2.2vw,28px);overflow:hidden;background:#0a1330;}',
  '.pfs-layer{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;isolation:isolate;background:#0a1330 center/cover no-repeat;opacity:0;transform:scale(1.035);transition:opacity .6s ease,transform 1s var(--ease);}',
  '.pfs-layer.show{opacity:1;transform:none;}',
  '.pfs-layer::after{content:"";position:absolute;inset:0;z-index:-1;background:rgba(3,8,24,.14);}',
  '.pfs-fit{flex:none;transform-origin:50% 50%;color:var(--ink);font:12px/16px var(--sans);-webkit-font-smoothing:antialiased;}',
  '.pfs-fit svg{display:block;flex:none;}',
  /* pinned: one screen, scroll moves through the steps */
  '.pfs--pin{height:310vh;height:calc(100svh + 210vh);}',
  '.pfs--pin .pfs-in{position:sticky;top:0;height:100vh;height:100svh;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,8fr);align-items:center;gap:clamp(24px,5vw,80px);padding:calc(var(--pf-nav-h,48px) + 14px) 0 22px;}',
  '.pfs--pin .pfs-left{min-width:0;max-width:440px;}',
  '.pfs--pin .pfs-card{justify-self:end;max-width:calc((100vh - var(--pf-nav-h,48px) - 76px) * 1.538);max-width:calc((100svh - var(--pf-nav-h,48px) - 76px) * 1.538);}',
  '.pfs-steps{list-style:none;margin:clamp(20px,4.2vh,44px) 0 0;padding:0;}',
  '.pfs-step{position:relative;border-top:1px solid rgba(243,236,222,.16);}',
  '.pfs-step:last-child{border-bottom:1px solid rgba(243,236,222,.16);}',
  '.pfs-prog{position:absolute;left:0;top:-1px;width:100%;height:2px;background:#d8f24b;transform:scaleX(var(--p,0));transform-origin:0 50%;}',
  '.pfs-btn{display:flex;align-items:baseline;gap:16px;width:100%;margin:0;padding:clamp(13px,2.2vh,19px) 0;background:none;border:0;border-radius:4px;color:inherit;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;}',
  '.pfs-btn:focus-visible{outline:2px solid rgba(216,242,75,.85);outline-offset:2px;}',
  '.pfs-btn .pfs-n,.pfs-btn .pfs-t{opacity:.42;transition:opacity .45s ease;}',
  '.pfs-btn:hover .pfs-t{opacity:.7;}',
  '.pfs-step.on .pfs-n,.pfs-step.on .pfs-t{opacity:1;}',
  '.pfs-body{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .6s var(--ease),opacity .45s ease;}',
  '.pfs-step.on .pfs-body{grid-template-rows:1fr;opacity:1;}',
  '.pfs-body>div{min-height:0;overflow:hidden;}',
  '.pfs-body .pfs-p{padding:0 0 clamp(14px,2.4vh,22px) 40px;max-width:400px;}',
  '.pfs-segs{display:none;}',
  '@media (max-width:860px){',
  ' .pfs--pin .pfs-in{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);align-items:stretch;gap:16px;padding:calc(var(--pf-nav-h,48px) + 16px) 0 18px;}',
  ' .pfs--pin .pfs-left{max-width:none;}',
  ' .pfs--pin .pfs-card{aspect-ratio:auto;height:100%;max-width:none;}',
  ' .pfs-eye{margin-bottom:8px;}',
  ' .pfs-segs{display:flex;gap:6px;margin-top:16px;}',
  ' .pfs-segs i{flex:1;height:2px;border-radius:2px;background:rgba(243,236,222,.18);overflow:hidden;}',
  ' .pfs-segs i::before{content:"";display:block;height:100%;background:#d8f24b;transform:scaleX(var(--p,0));transform-origin:0 50%;}',
  ' .pfs-steps{display:grid;margin-top:0;}',
  ' .pfs-step,.pfs-step:last-child{grid-area:1/1;border:0;opacity:0;pointer-events:none;transform:translate3d(0,8px,0);transition:opacity .4s ease,transform .6s var(--ease);}',
  ' .pfs-step.on{opacity:1;pointer-events:auto;transform:none;}',
  ' .pfs-prog{display:none;}',
  ' .pfs-btn{padding:12px 0 6px;gap:12px;}',
  ' .pfs-body{grid-template-rows:1fr;opacity:1;transition:none;}',
  ' .pfs-body .pfs-p{padding:0;}',
  '}',
  /* flat: three plain rows (reduced motion, very short screens) */
  '.pfs--flat{padding-top:clamp(56px,8vw,112px);padding-bottom:clamp(56px,8vw,112px);}',
  '.pfs-rows{display:flex;flex-direction:column;gap:clamp(36px,4.6vw,64px);margin-top:clamp(32px,5vw,64px);}',
  '.pfs-row{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,8fr);align-items:center;gap:clamp(24px,5vw,80px);}',
  '.pfs-txt{min-width:0;max-width:400px;}',
  '.pfs-txt .pfs-t{margin:12px 0 10px;}',
  '@media (max-width:860px){.pfs-row{grid-template-columns:minmax(0,1fr);gap:20px;}.pfs-txt{max-width:560px;}.pfs--flat .pfs-card{aspect-ratio:16/11.5;}}',
  /* shared pieces */
  '.pfs-panel{background:var(--paper);border-radius:22px;box-shadow:0 0 0 1px rgba(13,31,0,.45),0 30px 60px -24px rgba(0,0,0,.7),0 12px 24px -12px rgba(0,0,0,.5);}',
  '.pfs-panel--night{--paper:#071238;--ink:#F3ECDE;--soft:rgba(243,236,222,.62);--sunk:rgba(243,236,222,.07);--rule:rgba(243,236,222,.32);color:var(--ink);box-shadow:0 0 0 1px rgba(243,236,222,.2),0 30px 60px -24px rgba(0,0,0,.8),0 12px 24px -12px rgba(0,0,0,.6);}',
  '.pfs-cap{font:900 12px/16px var(--tight);letter-spacing:.08em;text-transform:uppercase;}',
  '.pfs-key{display:flex;align-items:center;justify-content:center;gap:10px;height:54px;border:1.5px solid var(--ink);border-radius:16px;font:800 16px/20px var(--tight);background:linear-gradient(180deg,#E9FA8A 0%,#D8F24B 46%,#C2DE2E 100%) border-box;box-shadow:inset 0 2px 0 rgba(255,255,255,.75),inset 0 -3px 0 rgba(13,31,0,.16),0 4px 0 var(--ink);}',
  '.pfs-key--paper{background:linear-gradient(180deg,#FFFFFF 0%,#FAF6EC 50%,#EDE5D3 100%) border-box;box-shadow:inset 0 2px 0 rgba(255,255,255,.9),inset 0 -3px 0 rgba(13,31,0,.1),0 4px 0 var(--ink);}',
  /* 1: the price tag */
  '.pfs-tag{position:relative;width:392px;display:flex;flex-direction:column;gap:20px;padding:54px 28px 28px;background:var(--raised);border:1.5px solid var(--ink);border-radius:28px 28px 20px 20px;box-shadow:0 2px 0 var(--ink),0 30px 60px -24px rgba(0,0,0,.7);transform:translate3d(0,-26px,0) rotate(-3deg);transform-origin:50% 0;opacity:0;transition:opacity .35s ease,transform 1s cubic-bezier(.2,1.5,.4,1);}',
  '.pfs-tag::before{content:"";position:absolute;left:176px;top:18px;width:20px;height:20px;border-radius:99px;border:1.5px solid var(--ink);background:var(--paper);}',
  '.in .pfs-tag{opacity:1;transform:none;}',
  '.pfs-band{position:absolute;left:155px;top:24px;width:127px;height:18px;border-radius:4px;background:var(--lime);border:1.5px solid var(--ink);transform:scaleX(0);transform-origin:0 50%;transition:transform .9s var(--ease) .7s;}',
  '.in .pfs-band{transform:scaleX(1);}',
  '.pfs-likely{opacity:0;transition:opacity .4s ease 1.4s;}',
  '.in .pfs-likely{opacity:1;}',
  /* 2: the rollout */
  '.pfs-st{flex:1;display:flex;flex-direction:column;gap:4px;opacity:0;transform:translate3d(0,8px,0);transition:opacity .5s ease,transform .7s var(--ease);}',
  '.in .pfs-st{opacity:1;transform:none;}',
  '.in .pfs-st:nth-child(2){transition-delay:.9s;}.in .pfs-st:nth-child(3){transition-delay:1.8s;}',
  '.pfs-seg{height:44px;display:flex;align-items:center;overflow:hidden;white-space:nowrap;font:800 14px/18px var(--tight);width:0;padding:0;transition:width .8s var(--ease),padding .8s var(--ease),border-width .2s ease;}',
  '.in .pfs-seg1{width:158px;padding:0 14px;transition-delay:.3s;}',
  '.pfs-seg2{border:0 solid var(--ink);}',
  '.in .pfs-seg2{width:92px;padding:0 12px;border-width:1.5px;transition-delay:1.2s;}',
  /* 3: the watch */
  '.pfs-wipe{clip-path:inset(0 100% 0 0);-webkit-clip-path:inset(0 100% 0 0);transition:clip-path 1.1s var(--ease) .2s,-webkit-clip-path 1.1s var(--ease) .2s;}',
  '.in .pfs-wipe{clip-path:inset(0 0 0 0);-webkit-clip-path:inset(0 0 0 0);}',
  '.pfs-line{stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.5s cubic-bezier(.6,0,.2,1) .8s;}',
  '.in .pfs-line{stroke-dashoffset:0;}',
  '.pfs-dia{opacity:0;transform:scale(.2);transform-box:fill-box;transform-origin:50% 50%;transition:opacity .2s ease 2.2s,transform .5s cubic-bezier(.2,1.6,.4,1) 2.2s;}',
  '.in .pfs-dia{opacity:1;transform:none;}',
  '.pfs-late{opacity:0;transform:translate3d(0,8px,0);transition:opacity .5s ease 2.5s,transform .7s var(--ease) 2.5s;}',
  '.in .pfs-late{opacity:1;transform:none;}',
  '.pfs-layer:not(.in) *{transition-delay:0s!important;transition-duration:0s!important;}',
  '@media (prefers-reduced-motion: reduce){.pfs-card,.pfs-card *{transition:none!important;}}'
  ].join('\n');

  var ARROW = '<svg width="34" height="18" viewBox="0 0 34 18" aria-hidden="true"><path d="M2 9.600c8.700-1.100 17.600-1.200 28.600-.3M24.300 2.800c2.500 2.200 4.700 4.200 7.100 6.400-2.600 2.200-4.600 4-7 6.300" fill="none" stroke="#0D1F00" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var UNDO = '<svg width="22" height="22" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.300 4.200c-1.500 1.300-2.800 2.500-4.200 3.900 1.500 1.300 2.700 2.400 4.100 3.900M3.600 8.200c3.400-.3 6.300-.3 9.300.1 2.300.3 3.900 1.800 3.900 3.900 0 2.200-1.700 3.700-4 3.800-1.500.1-2.800.1-4.300 0" fill="none" stroke="#0D1F00" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  var V1 =
    '<div class="pfs-fit" data-w="392" data-h="372"><div class="pfs-tag">' +
      '<div style="display:flex;flex-direction:column;gap:6px"><div style="font-size:15px;line-height:18px;color:var(--soft)">Linen throw blanket</div>' +
      '<div style="display:flex;align-items:baseline;gap:14px"><div style="font:44px/48px var(--serif);color:var(--soft);text-decoration:line-through;text-decoration-thickness:1.5px">$48</div>' + ARROW + '<div data-roll style="font:84px/76px var(--serif);letter-spacing:-.03em;font-variant-numeric:tabular-nums">$52</div></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:8px"><div style="font-size:15px;line-height:22px">Likely to add <b>$230 to $420</b> a month</div>' +
      '<div style="position:relative;width:336px;height:62px"><div class="pfs-likely" style="position:absolute;left:152px;top:0;width:140px;text-align:center;font:700 13px/16px var(--tight)">most likely $330</div>' +
        '<div style="position:absolute;left:0;top:26px;width:336px;height:14px;border-radius:4px;background:#E9E0CD"></div><div class="pfs-band"></div>' +
        '<div class="pfs-likely" style="position:absolute;left:221px;top:19px;width:3px;height:28px;border-radius:2px;background:var(--ink)"></div>' +
        '<div style="position:absolute;left:0;top:46px;font:700 13px/16px var(--tight);color:var(--soft)">$0</div><div style="position:absolute;left:85px;top:46px;width:140px;text-align:center;font:700 13px/16px var(--tight);color:var(--soft)">$230</div><div style="position:absolute;left:212px;top:46px;width:140px;text-align:center;font:700 13px/16px var(--tight);color:var(--soft)">$420</div></div></div>' +
      '<div class="pfs-key">Try this price</div>' +
    '</div></div>';

  function st(box, cap, n, d, soft) {
    return '<div class="pfs-st"><div style="display:flex;align-items:center;gap:8px"><div style="flex:none;width:12px;height:12px;border-radius:3px;' + box + '"></div><div style="font:800 12px/16px var(--tight);letter-spacing:.06em;text-transform:uppercase' + (soft ? ';color:var(--soft)' : '') + '">' + cap + '</div></div>' +
      '<div style="font:28px/32px var(--serif)' + (soft ? ';color:var(--soft)' : '') + '">' + n + '</div><div style="font-size:13px;line-height:18px;color:var(--soft)">' + d + '</div></div>';
  }
  var V2 =
    '<div class="pfs-fit" data-w="588" data-h="246"><div class="pfs-panel pfs-panel--night" style="width:588px;padding:26px 28px 28px;display:flex;flex-direction:column;gap:22px">' +
      '<div style="display:flex;gap:16px">' + st('background:var(--ink)', 'Step 1 · done', '12 candles', 'Held steady for 3 days.') + st('background:var(--lime);border:1.5px solid var(--ink)', 'Step 2 · now', '18 candles', 'Watching until Thursday.') + st('border:1.5px solid var(--ink)', 'Step 3 · Thursday', 'All 40 candles', 'Only if step 2 holds.', true) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:10px"><div class="pfs-cap">Where the 40 candles are now</div>' +
      '<div style="display:flex;gap:4px;height:44px"><div class="pfs-seg pfs-seg1" style="flex:none;border-radius:8px 3px 3px 8px;background:var(--ink);color:var(--paper)">12 at $27</div><div class="pfs-seg pfs-seg2" style="flex:none;border-radius:3px;background:var(--lime);color:#0D1F00">6 more</div>' +
      '<div style="flex:1;min-width:0;height:44px;display:flex;align-items:center;padding:0 14px;overflow:hidden;white-space:nowrap;border-radius:3px 8px 8px 3px;background:var(--sunk);border:1.5px dashed var(--rule);color:var(--soft);font:700 14px/18px var(--tight)">still at $24</div></div></div>' +
    '</div></div>';

  var V3 =
    '<div class="pfs-fit" data-w="540" data-h="356"><div class="pfs-panel" style="width:540px;padding:24px 28px 28px;display:flex;flex-direction:column;gap:14px">' +
      '<div style="display:flex;align-items:baseline;justify-content:space-between"><div style="font:58px/60px var(--serif);letter-spacing:-.03em">On track.</div><div style="font-size:13px;color:var(--soft)">what we expected</div></div>' +
      '<svg width="484" height="132" viewBox="0 0 792 216" preserveAspectRatio="none" aria-hidden="true"><g class="pfs-wipe"><polygon points="0,125 198,101 396,77 594,53 792,29 792,125 594,144 396,158 198,173 0,187" fill="#D8F24B" opacity=".6"/><polyline points="0,125 198,101 396,77 594,53 792,29" fill="none" stroke="#0D1F00" stroke-width="2" stroke-dasharray="7 6" vector-effect="non-scaling-stroke"/><polyline points="0,187 198,173 396,158 594,144 792,125" fill="none" stroke="#0D1F00" stroke-width="2" stroke-dasharray="8 5" vector-effect="non-scaling-stroke"/></g>' +
        '<polyline class="pfs-line" pathLength="1" points="0,158 110,150 240,134 380,122 459,110" fill="none" stroke="#0D1F00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
        '<path class="pfs-dia" d="M459 96l14 14-14 14-14-14z" fill="#D8F24B" stroke="#0D1F00" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>' +
      '<div class="pfs-late" style="display:flex;align-items:center;justify-content:space-between;gap:20px"><div style="font:19px/24px var(--serif);max-width:230px">Below the band, the change pauses and waits for you.</div><div class="pfs-key pfs-key--paper" style="flex:none;padding:0 20px">' + UNDO + 'Undo this change</div></div>' +
    '</div></div>';

  var ROWS = [
    ['01', 'See the profit first.', 'A range from your own sales, before anything changes.', 'dawn-ridges', V1],
    ['02', 'Start with a few products.', '12 candles, then 18, then all 40. Every shopper sees the same price.', 'trail', V2],
    ['03', 'Watch it. Keep the last word.', 'If it stops paying, it pauses and you decide.', 'high-camp', V3]
  ];
  var HEAD = '<p class="pfs-eye">How it works</p><h2 class="pfs-h" id="pfs-h">Three steps. You approve each one.</h2>';

  function layer(r, cls) {
    return '<div class="pfs-layer' + (cls || '') + '" style="background-image:url(uploads/paint/' + r[3] + '.webp)">' + r[4] + '</div>';
  }
  function pinned() {
    return '<section class="pfs pfs--pin" aria-labelledby="pfs-h"><div class="pfs-in"><div class="pfs-left">' + HEAD +
      '<div class="pfs-segs" aria-hidden="true"><i></i><i></i><i></i></div><ol class="pfs-steps">' +
      ROWS.map(function (r) {
        return '<li class="pfs-step"><span class="pfs-prog"></span><button type="button" class="pfs-btn"><span class="pfs-n">' + r[0] + '</span><h3 class="pfs-t">' + r[1] + '</h3></button>' +
          '<div class="pfs-body"><div><p class="pfs-p">' + r[2] + '</p></div></div></li>';
      }).join('') + '</ol></div><div class="pfs-card" aria-hidden="true">' + ROWS.map(function (r) { return layer(r); }).join('') + '</div></div></section>';
  }
  function flat() {
    return '<section class="pfs pfs--flat" aria-labelledby="pfs-h"><div class="pfs-in">' + HEAD + '<div class="pfs-rows">' +
      ROWS.map(function (r) {
        return '<div class="pfs-row"><div class="pfs-txt"><div class="pfs-n">' + r[0] + '</div><h3 class="pfs-t">' + r[1] + '</h3><p class="pfs-p">' + r[2] + '</p></div>' +
          '<div class="pfs-card" aria-hidden="true">' + layer(r, ' show in') + '</div></div>';
      }).join('') + '</div></div></section>';
  }

  function initPfSteps(root) {
    if (typeof root === 'string') root = document.querySelector(root);
    if (!root) return function () {};
    var style = document.createElement('style');
    style.setAttribute('data-pfs', '1');
    style.textContent = CSS;
    document.head.appendChild(style);

    var mq = null;
    try { mq = window.matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) {}
    var timers = [], dead = false, mode = '', sec, layers, steps, segs, roll, active = -1, playing = -1;

    function wantPin() { return !(mq && mq.matches) && window.innerHeight >= 520; }

    function fit() {
      layers.forEach(function (c) {
        var f = c.firstElementChild, w = +f.getAttribute('data-w'), h = +f.getAttribute('data-h');
        var k = c.clientWidth < 520 ? 0.92 : 0.8;
        var s = Math.min(1, (c.clientWidth * k) / w, (c.clientHeight * k) / h);
        f.style.width = w + 'px'; f.style.height = h + 'px';
        f.style.transform = 'scale(' + s.toFixed(4) + ')';
        f.style.margin = (-(h * (1 - s)) / 2).toFixed(1) + 'px ' + (-(w * (1 - s)) / 2).toFixed(1) + 'px';
      });
    }
    function rollPrice() {
      var t0 = Date.now(), from = 48, to = 52, ms = 900, delay = 500;
      roll.textContent = '$48';
      var tick = function () {
        if (dead || playing !== 0) { roll.textContent = '$52'; return; }
        var p = Math.min(1, (Date.now() - t0 - delay) / ms);
        if (p > 0) roll.textContent = '$' + Math.round(from + (to - from) * p);
        if (p < 1) timers.push(setTimeout(tick, 60));
      };
      tick();
    }

    /* which layer is on show, and which one is playing its piece */
    function setActive(i, play) {
      var show = Math.max(i, 0), p = play ? show : -1;
      if (show !== active) {
        active = show;
        layers.forEach(function (l, j) { l.classList.toggle('show', j === show); });
        steps.forEach(function (st, j) { st.classList.toggle('on', j === show); });
      }
      if (p === playing) return;
      var was = playing; playing = p;
      if (was >= 0) {
        var old = layers[was];
        // let it fade out before its piece resets
        timers.push(setTimeout(function () { if (!dead && playing !== was) old.classList.remove('in'); }, 650));
      }
      if (p >= 0 && !layers[p].classList.contains('in')) { layers[p].classList.add('in'); if (p === 0) rollPrice(); }
    }

    function update() {
      if (dead || mode !== 'pin') return;
      var r = sec.getBoundingClientRect(), vh = window.innerHeight, total = Math.max(1, r.height - vh);
      var f = Math.min(1, Math.max(0, -r.top / total)) * 3;
      var i = Math.min(2, Math.floor(f)), within = Math.min(1, f - i);
      var near = r.top < vh * 0.55 && r.bottom > vh * 0.45;
      setActive(i, near);
      for (var j = 0; j < 3; j++) {
        var v = (j < i ? 1 : j === i ? within : 0).toFixed(3);
        steps[j].style.setProperty('--p', v);
        segs[j].style.setProperty('--p', v);
      }
    }

    function go(i) {
      var r = sec.getBoundingClientRect(), total = r.height - window.innerHeight;
      var y = r.top + window.pageYOffset + total * (i / 3) + 4;
      try { window.scrollTo({ top: y, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, y); }
    }

    function build() {
      mode = wantPin() ? 'pin' : 'flat';
      active = -1; playing = -1;
      root.innerHTML = mode === 'pin' ? pinned() : flat();
      sec = root.firstElementChild;
      layers = [].slice.call(root.querySelectorAll('.pfs-layer'));
      steps = [].slice.call(root.querySelectorAll('.pfs-step'));
      segs = [].slice.call(root.querySelectorAll('.pfs-segs i'));
      roll = root.querySelector('[data-roll]');
      steps.forEach(function (st, i) { st.querySelector('.pfs-btn').addEventListener('click', function () { go(i); }); });
      fit();
      update();
    }

    function onResize() {
      if (dead) return;
      if ((wantPin() ? 'pin' : 'flat') !== mode) build(); else { fit(); update(); }
    }

    build();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', onResize);
    if (mq && mq.addEventListener) mq.addEventListener('change', onResize);
    var ro = null;
    if ('ResizeObserver' in window) { ro = new ResizeObserver(function () { if (!dead) { fit(); update(); } }); ro.observe(root); }

    return function cleanup() {
      dead = true; timers.forEach(clearTimeout);
      if (ro) ro.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', onResize);
      if (mq && mq.removeEventListener) mq.removeEventListener('change', onResize);
      if (style.parentNode) style.parentNode.removeChild(style);
      root.innerHTML = '';
    };
  }
  window.initPfSteps = initPfSteps;
})();
