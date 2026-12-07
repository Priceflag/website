/* =====================================================================
   Priceflag — the film
   ---------------------------------------------------------------------
   Usage:   var cleanup = window.initPfFilm(rootElement);

   Exactly one global: window.initPfFilm. Selectors are prefixed `.pfm-`.

   WHAT IT DOES
   The film starts as a card under one line of type. As the visitor
   scrolls, the page goes dark and the card opens until the film fills
   the screen as far as its 16:9 frame allows, never cropped. It stays there for most of a screen of scrolling, then it
   lets go and scrolls away with the page.

   A small tab follows the cursor over the film. Clicking anywhere on the
   film turns the sound on, and clicking again turns it off. On a touch
   screen the tab sits still at the bottom.

   THE FILM ITSELF
   Three files in uploads/film/: priceflag-film.mp4, priceflag-film.webm
   and priceflag-film-poster.webp. Replace those three to change the
   film; nothing here needs to change. It starts muted, so it may
   autoplay, and it only loads when it is about to be seen.

   With reduced motion on there is no takeover: the film is an ordinary
   card with a play button.
   ===================================================================== */
(function () {
  'use strict';

  var SRC = 'uploads/film/priceflag-film';
  var GROW = 0.75, HOLD = 0.7, EXIT = 0;      // in viewport heights of scroll

  var CSS = [
  '.pfm{--serif:"Hedvig Letters Serif",Georgia,Cambria,"Times New Roman",serif;--sans:"Inter",system-ui,"Helvetica Neue",Arial,sans-serif;position:relative;font-family:var(--sans);color:#f3ecde;}',
  '.pfm *{box-sizing:border-box;}',
  '.pfm-track{position:relative;height:' + Math.round((1 + GROW + HOLD + EXIT) * 100) + 'vh;}',
  '.pfm-stage{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;background:#030818;}',
  '.pfm-h{position:absolute;left:0;right:0;top:0;margin:0;padding:clamp(72px,11vh,120px) clamp(14px,3.4vw,48px) 0;text-align:center;font-family:var(--serif);font-weight:400;font-size:clamp(28px,4vw,56px);line-height:1.08;letter-spacing:-.02em;text-wrap:balance;will-change:opacity,transform;}',
  '.pfm-v{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;display:block;background:#02040c;will-change:top,left,width,height,opacity;}',
  '.pfm-hit{position:absolute;appearance:none;border:0;margin:0;padding:0;background:none;cursor:pointer;}',
  '.pfm-hit:focus-visible{outline:2px solid #d8f24b;outline-offset:-6px;}',
  '.pfm-tab{position:absolute;left:0;top:0;z-index:3;display:inline-flex;align-items:center;gap:9px;padding:10px 16px 10px 12px;border-radius:999px;font:600 13px/1 var(--sans);letter-spacing:-.005em;white-space:nowrap;color:#0d1f00;background:#d8f24b;box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 10px 30px -8px rgba(0,0,0,.6);pointer-events:none;opacity:0;transition:opacity .25s ease,background-color .25s ease,color .25s ease,box-shadow .25s ease;will-change:transform;}',
  '.pfm-tab.on{color:#d8f24b;background:#0a0d05;box-shadow:0 0 0 1.5px #d8f24b inset,0 10px 30px -8px rgba(0,0,0,.6);}',
  '.pfm-tab.on i{background:#d8f24b;}',
  '.pfm-tab.vis{opacity:1;}',
  '.pfm-tab i{flex:none;width:9px;height:17px;background:#0d1f00;transition:background-color .25s ease;-webkit-mask:url(mark.svg) center/contain no-repeat;mask:url(mark.svg) center/contain no-repeat;}',
  '.pfm-tab.still{left:50%;top:auto;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%)!important;}',
  '.pfm-cinema .pf-nav{opacity:0!important;pointer-events:none!important;}',
  '.pf-nav{transition:opacity .35s ease;}',
  /* reduced motion: an ordinary card */
  '.pfm.flat .pfm-track{height:auto;padding:clamp(56px,8vw,120px) clamp(14px,3.4vw,48px);}',
  '.pfm.flat .pfm-stage{position:relative;height:auto;overflow:visible;max-width:1344px;margin:0 auto;}',
  '.pfm.flat .pfm-h{position:static;padding:0 0 clamp(24px,3.4vw,44px);text-align:left;}',
  '.pfm.flat .pfm-v{position:relative;width:100%;aspect-ratio:16/9;height:auto;border-radius:clamp(18px,2.2vw,30px);}',
  '.pfm.flat .pfm-hit{inset:auto 0 0 0;aspect-ratio:16/9;cursor:pointer;}',
  '.pfm.flat .pfm-tab{left:50%;top:auto;bottom:18px;transform:translateX(-50%)!important;opacity:1;}'
  ].join('\n');

  function initPfFilm(root) {
    if (typeof root === 'string') root = document.querySelector(root);
    if (!root) return function () {};
    var style = document.createElement('style');
    style.setAttribute('data-pfm', '1');
    style.textContent = CSS;
    document.head.appendChild(style);

    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var touch = false;
    try { touch = window.matchMedia('(hover: none), (pointer: coarse)').matches; } catch (e) {}

    root.innerHTML = '<section class="pfm' + (reduce ? ' flat' : '') + '" aria-labelledby="pfm-h"><div class="pfm-track"><div class="pfm-stage">' +
      '<h2 class="pfm-h" id="pfm-h">A price change used to be a leap in the dark.</h2>' +
      '<video class="pfm-v" muted loop playsinline preload="none" poster="' + SRC + '-poster.webp"></video>' +
      '<button type="button" class="pfm-hit" aria-label="Turn the film sound on" aria-pressed="false"></button>' +
      '<div class="pfm-tab' + (touch ? ' still' : '') + '" aria-hidden="true"><i></i><span></span></div>' +
      '</div></div></section>';

    var sec = root.firstChild, track = sec.querySelector('.pfm-track'), head = sec.querySelector('.pfm-h'),
        v = sec.querySelector('video'), hit = sec.querySelector('.pfm-hit'), tab = sec.querySelector('.pfm-tab'), tabText = tab.querySelector('span');
    var loaded = false, active = false, dead = false;

    function label() {
      var on = !v.muted && !v.paused;
      tabText.textContent = reduce && v.paused ? 'Play the film' : (on ? 'Audio on' : 'Audio off');
      tab.classList.toggle('on', on);
      hit.setAttribute('aria-label', on ? 'Turn the film sound off' : 'Turn the film sound on');
      hit.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    function load() {
      if (loaded) return; loaded = true;
      v.innerHTML = '<source src="' + SRC + '.webm" type="video/webm"><source src="' + SRC + '.mp4" type="video/mp4">';
      v.load();
    }
    function play() { load(); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    function onHit() {
      if (reduce && v.paused) { play(); label(); return; }
      v.muted = !v.muted;
      if (v.paused) play();
      label();
    }
    hit.addEventListener('click', onHit);
    v.addEventListener('play', label); v.addEventListener('pause', label); v.addEventListener('volumechange', label);
    label();

    /* ---- the takeover, driven straight off scroll position --------------- */
    var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
    var smooth = function (t) { return t * t * (3 - 2 * t); };
    var lastKey = '';
    function frame() {
      if (dead || reduce) return;
      var vh = window.innerHeight || 1, vw = document.documentElement.clientWidth || window.innerWidth || 1;
      var r = track.getBoundingClientRect();
      var y = -r.top / vh;                                   // screens scrolled into the track
      var near = r.top < vh * 1.5 && r.bottom > -vh * 0.5;
      if (near) load();
      var g = smooth(clamp(y / GROW)), e = EXIT ? smooth(clamp((y - GROW - HOLD) / EXIT)) : 0;

      // The card the film starts as: full content width, 16:9, under the headline.
      var gut = Math.max(14, Math.min(48, vw * 0.034));
      var cw = Math.min(1344, vw - gut * 2), ch = Math.min(cw * 9 / 16, vh * 0.56);
      cw = Math.min(cw, ch * 16 / 9); ch = cw * 9 / 16;
      var top0 = Math.max(vh * 0.30, Math.min(vh * 0.42, vh - ch - vh * 0.08)), side0 = (vw - cw) / 2, bot0 = vh - top0 - ch;
      // Where it ends: the largest 16:9 frame the screen can hold, centred.
      // The film is never cropped, so its captions stay whole on any shape.
      var endW = Math.min(vw, vh * 16 / 9), endH = endW * 9 / 16;
      var top1 = (vh - endH) / 2, side1 = (vw - endW) / 2;
      var k = 1 - g + e * 0.06;
      var t = top1 + (top0 - top1) * k, b = top1 + (bot0 - top1) * k, s = side1 + (side0 - side1) * k, rad = 26 * Math.min(1, k * 3);
      var key = [t.toFixed(1), s.toFixed(1), b.toFixed(1), rad.toFixed(1), e.toFixed(3), g.toFixed(3)].join('|');
      if (key !== lastKey) {
        lastKey = key;
        v.style.top = t.toFixed(1) + 'px'; v.style.left = s.toFixed(1) + 'px'; v.style.width = (vw - 2 * s).toFixed(1) + 'px'; v.style.height = (vh - t - b).toFixed(1) + 'px'; v.style.borderRadius = rad.toFixed(1) + 'px';
        v.style.opacity = (1 - e).toFixed(3);
        hit.style.top = t.toFixed(1) + 'px'; hit.style.left = s.toFixed(1) + 'px'; hit.style.right = s.toFixed(1) + 'px'; hit.style.bottom = b.toFixed(1) + 'px';
        head.style.opacity = (1 - clamp(g * 2.2)).toFixed(3);
        head.style.transform = 'translate3d(0,' + (-g * 60).toFixed(1) + 'px,0)';
        sec.querySelector('.pfm-stage').style.backgroundColor = 'rgb(' + Math.round(3 - 3 * (g - e)) + ',' + Math.round(8 - 6 * (g - e)) + ',' + Math.round(24 - 16 * (g - e)) + ')';
      }
      var on = y > -0.35 && r.bottom > vh * 0.35;
      if (on !== active) {
        active = on;
        if (on) play(); else { v.pause(); v.muted = true; }
      }
      var cinema = g > 0.6 && r.bottom > vh * 0.8;
      document.documentElement.classList.toggle('pfm-cinema', cinema);
      if (touch) tab.classList.toggle('vis', cinema);
    }
    var ticking = false;
    var onScroll = function () { if (ticking) return; ticking = true; (window.requestAnimationFrame || setTimeout)(function () { ticking = false; frame(); }); };

    /* ---- the tab that follows the cursor --------------------------------- */
    var tx = 0, ty = 0, cx = 0, cy = 0, following = false, rafId = 0;
    function follow() {
      cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2;
      tab.style.transform = 'translate3d(' + (cx + 20).toFixed(1) + 'px,' + (cy + 22).toFixed(1) + 'px,0)';
      rafId = following ? requestAnimationFrame(follow) : 0;
    }
    var onMove = function (ev) {
      var r = sec.querySelector('.pfm-stage').getBoundingClientRect();
      tx = ev.clientX - r.left; ty = ev.clientY - r.top;
      if (!following) { following = true; cx = tx; cy = ty; tab.classList.add('vis'); if (!rafId) rafId = requestAnimationFrame(follow); }
    };
    var onLeave = function () { following = false; tab.classList.remove('vis'); };

    if (!reduce) {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      if (!touch) { hit.addEventListener('pointermove', onMove); hit.addEventListener('pointerleave', onLeave); }
      frame();
    }

    return function cleanup() {
      dead = true; following = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.documentElement.classList.remove('pfm-cinema');
      try { v.pause(); } catch (e) {}
      if (style.parentNode) style.parentNode.removeChild(style);
      root.innerHTML = '';
    };
  }
  window.initPfFilm = initPfFilm;
})();
