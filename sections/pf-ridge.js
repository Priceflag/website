/* =====================================================================
   Priceflag — the footer ridge
   ---------------------------------------------------------------------
   Usage:   var cleanup = window.initPfRidge(rootElement);

   Exactly one global: window.initPfRidge. Selectors are prefixed `.pfr-`.

   The same ridge the dashboard draws for profit, run the full width of
   the footer. As the footer scrolls into view the line draws itself and
   the climber from the logo walks up it, planting a flag at each price
   change, and stops at today with the forecast opening ahead.

   It is drawn at the footer's real pixel size (not stretched), so the
   strokes, the flags and the climber keep their shape at any width.
   ===================================================================== */
(function () {
  'use strict';

  // The profile, as fractions of the width and height. Ends at "today".
  var PROFILE = [[0,0],[.06,.03],[.1,.07],[.15,.09],[.2,.15],[.25,.2],[.3,.27],[.35,.33],[.4,.44],[.45,.49],[.5,.51],[.55,.6],[.6,.64],[.66,.71],[.7,.78],[.74,.86]];
  var FLAGS = [.15, .3, .6];
  var CSS = [
  '.pfr{position:relative;width:100%;color:#0d1f00;}',
  '.pfr svg{display:block;position:absolute;left:0;top:0;overflow:visible;}',
  '.pfr-climb{position:absolute;left:0;top:0;background:#0d1f00;-webkit-mask:url(mark.svg) center/contain no-repeat;mask:url(mark.svg) center/contain no-repeat;will-change:transform;}',
  '.pfr-flag{transform-box:fill-box;transform-origin:0 100%;transform:scaleY(.1);opacity:0;transition:opacity .2s ease,transform .55s cubic-bezier(.2,1.5,.4,1);}',
  '.pfr-flag.in{transform:none;opacity:1;}',
  '.pfr-wedge{opacity:0;transition:opacity .6s ease;}',
  '.pfr-wedge.in{opacity:1;}',
  '@media (prefers-reduced-motion: reduce){.pfr-flag,.pfr-wedge{transition:none;}}'
  ].join('\n');

  function initPfRidge(root) {
    if (typeof root === 'string') root = document.querySelector(root);
    if (!root) return function () {};
    var style = document.createElement('style');
    style.setAttribute('data-pfr', '1');
    style.textContent = CSS;
    document.head.appendChild(style);
    root.innerHTML = '<div class="pfr" aria-hidden="true"></div>';
    var box = root.firstChild;
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var W = 0, H = 0, base = 0, pts = [], wipe = null, climb = null, flags = [], wedge = null, CWID = 0, CHGT = 0, dead = false, last = -1;

    function yAt(x) {
      if (x <= pts[0][0]) return pts[0][1];
      for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var t = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t; }
      return pts[pts.length - 1][1];
    }
    function build() {
      W = Math.round(box.clientWidth); if (!W) return;
      H = Math.round(Math.max(130, Math.min(280, W * 0.2)));
      CHGT = Math.round(Math.max(44, Math.min(92, H * 0.36))); CWID = Math.round(CHGT * 0.54);
      var top = CHGT + 6; base = top + H;
      box.style.height = (base + 2) + 'px';
      pts = PROFILE.map(function (p) { return [p[0] * W, base - p[1] * H]; });
      var line = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L');
      var end = pts[pts.length - 1];
      var fl = FLAGS.map(function (f) {
        var x = f * W, y = yAt(x), h = Math.max(22, H * 0.13);
        return '<g class="pfr-flag"><path d="M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'v' + (-h).toFixed(1) + '" stroke="#0D1F00" stroke-width="2" stroke-linecap="round"/><path d="M' + x.toFixed(1) + ' ' + (y - h).toFixed(1) + 'l' + (h * 0.53).toFixed(1) + ' ' + (h * 0.2).toFixed(1) + 'l' + (-h * 0.53).toFixed(1) + ' ' + (h * 0.2).toFixed(1) + 'z" fill="' + (f === FLAGS[2] ? '#D8F24B' : '#F3ECDE') + '" stroke="#0D1F00" stroke-width="1.6" stroke-linejoin="round"/></g>';
      }).join('');
      box.innerHTML =
        '<svg width="' + W + '" height="' + (base + 2) + '" viewBox="0 0 ' + W + ' ' + (base + 2) + '">' +
          '<defs><pattern id="pfrHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0H8" stroke="#0D1F00" stroke-width="1" opacity=".3"/></pattern>' +
          '<clipPath id="pfrWipe"><rect x="-4" y="0" width="0" height="' + (base + 2) + '"/></clipPath></defs>' +
          '<path d="M0 ' + (base - H * 0.33).toFixed(1) + 'H' + W + 'M0 ' + (base - H * 0.66).toFixed(1) + 'H' + W + '" stroke="#CFC6B1" stroke-dasharray="2 4" fill="none"/>' +
          '<g class="pfr-wedge"><path d="M' + end[0].toFixed(1) + ' ' + end[1].toFixed(1) + 'L' + W + ' ' + (base - H * 1.12).toFixed(1) + 'V' + (base - H * 0.94).toFixed(1) + 'Z" fill="#D8F24B" opacity=".75"/>' +
            '<path d="M' + end[0].toFixed(1) + ' ' + end[1].toFixed(1) + 'L' + W + ' ' + (base - H * 1.12).toFixed(1) + 'M' + end[0].toFixed(1) + ' ' + end[1].toFixed(1) + 'L' + W + ' ' + (base - H * 0.94).toFixed(1) + '" fill="none" stroke="#0D1F00" stroke-width="1.3" stroke-dasharray="5 5"/></g>' +
          '<g clip-path="url(#pfrWipe)"><path d="' + line + 'V' + base + 'H0Z" fill="#E9E0CD"/><path d="' + line + 'V' + base + 'H0Z" fill="url(#pfrHatch)"/>' +
            '<path d="' + line + '" fill="none" stroke="#0D1F00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>' +
          '<path d="M0 ' + (base + 0.5) + 'H' + W + '" stroke="#0D1F00" stroke-width="1.5"/>' + fl +
        '</svg><div class="pfr-climb" style="width:' + CWID + 'px;height:' + CHGT + 'px"></div>';
      wipe = box.querySelector('#pfrWipe rect'); climb = box.querySelector('.pfr-climb');
      flags = [].slice.call(box.querySelectorAll('.pfr-flag')); wedge = box.querySelector('.pfr-wedge');
      last = -1; frame();
    }
    function set(p) {
      if (!wipe || Math.abs(p - last) < 0.002) return;
      last = p;
      var end = pts[pts.length - 1][0], x = end * p;
      wipe.setAttribute('width', (x + 4).toFixed(1));
      climb.style.transform = 'translate3d(' + (x - CWID * 0.38).toFixed(1) + 'px,' + (yAt(x) - CHGT + 2).toFixed(1) + 'px,0)';
      for (var i = 0; i < flags.length; i++) flags[i].classList.toggle('in', x >= FLAGS[i] * W + 4);
      wedge.classList.toggle('in', p > 0.985);
    }
    function frame() {
      if (dead || !W) return;
      if (reduce) return set(1);
      var vh = window.innerHeight || 1, r = box.getBoundingClientRect();
      // Normalised against the travel the footer really has, so the climber
      // always arrives by the bottom of the page.
      var room = Math.max(1, document.documentElement.scrollHeight - vh - (window.scrollY || window.pageYOffset || 0));
      var travel = Math.max(120, Math.min(vh * 0.7, (vh - r.top) + room - 24));
      var p = (vh - r.top - 20) / travel;
      set(p < 0 ? 0 : p > 1 ? 1 : p);
    }
    var ticking = false;
    var onScroll = function () { if (ticking) return; ticking = true; (window.requestAnimationFrame || setTimeout)(function () { ticking = false; frame(); }); };
    var ro = null;
    if ('ResizeObserver' in window) { ro = new ResizeObserver(function () { if (Math.round(box.clientWidth) !== W) build(); }); ro.observe(root); }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    build();
    return function cleanup() {
      dead = true; if (ro) ro.disconnect();
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll);
      if (style.parentNode) style.parentNode.removeChild(style);
      root.innerHTML = '';
    };
  }
  window.initPfRidge = initPfRidge;
})();
