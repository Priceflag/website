/* =====================================================================
   Priceflag — the footer range
   ---------------------------------------------------------------------
   Usage:   var cleanup = window.initPfRidge(rootElement);

   Exactly one global: window.initPfRidge. Selectors are prefixed `.pfr-`.

   An engraved mountain range along the bottom of the footer, its skyline
   climbing to one summit. As the footer scrolls into view the range rises
   into place, and a flag is planted on the summit when it lands.

   The engraving is ink on a transparent sheet, so it prints straight onto
   the footer's lime with no blending.
   ===================================================================== */
(function () {
  'use strict';

  // Where the summit sits in the engraving, as fractions of its box.
  var PEAK_X = 0.6405, PEAK_Y = 0.052;
  var CSS = [
  '.pfr{position:absolute;left:50%;bottom:0;width:100%;max-width:2200px;aspect-ratio:1776/592;margin-left:0;transform:translateX(-50%);}',
  '.pfr-rise{position:absolute;left:0;top:0;width:100%;height:100%;will-change:transform;}',
  '.pfr-img{display:block;width:100%;height:100%;user-select:none;-webkit-user-drag:none;}',
  '.pfr-flag{position:absolute;left:' + (PEAK_X * 100) + '%;top:' + (PEAK_Y * 100) + '%;width:2.36%;min-width:20px;aspect-ratio:34/56;transform:translate(-6%,-97%);overflow:visible;}',
  '.pfr-flag g{transform-box:fill-box;transform-origin:0 100%;transform:scaleY(.08);opacity:0;transition:opacity .2s ease,transform .6s cubic-bezier(.2,1.5,.4,1);}',
  '.pfr-flag.in g{transform:none;opacity:1;}',
  '.pfr-pen{transform-box:fill-box;transform-origin:0 50%;}',
  '.pfr-flag.in .pfr-pen{animation:pfrWave 3.6s ease-in-out .7s infinite;}',
  '@keyframes pfrWave{0%,100%{transform:skewY(0) scaleX(1);}35%{transform:skewY(-5deg) scaleX(.95);}70%{transform:skewY(4deg) scaleX(1.02);}}',
  '@media (max-width:760px){.pfr{width:170%;left:0;margin-left:-45%;transform:none;}.pfr-flag{width:3%;}}',
  '@media (prefers-reduced-motion: reduce){.pfr-flag g{transition:none;}.pfr-flag.in .pfr-pen{animation:none;}}'
  ].join('\n');

  function initPfRidge(root) {
    if (typeof root === 'string') root = document.querySelector(root);
    if (!root) return function () {};
    var style = document.createElement('style');
    style.setAttribute('data-pfr', '1');
    style.textContent = CSS;
    document.head.appendChild(style);
    root.innerHTML =
      '<div class="pfr" aria-hidden="true"><div class="pfr-rise">' +
        '<img class="pfr-img" src="uploads/footer-range.webp" alt="" width="1776" height="592" loading="lazy" decoding="async">' +
        '<svg class="pfr-flag" viewBox="0 0 44 72"><g>' +
          '<path d="M3 72V3" fill="none" stroke="#0D1F00" stroke-width="3" stroke-linecap="round"/>' +
          '<path class="pfr-pen" d="M3 4L40 14L3 26Z" fill="#0D1F00" stroke="#0D1F00" stroke-width="2" stroke-linejoin="round"/>' +
        '</g></svg>' +
      '</div></div>';
    var box = root.firstChild, rise = box.firstChild, flag = box.querySelector('.pfr-flag');
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var dead = false, last = -1;

    function set(p) {
      if (Math.abs(p - last) < 0.002) return;
      last = p;
      var e = 1 - Math.pow(1 - p, 3);
      rise.style.transform = p >= 1 ? 'none' : 'translate3d(0,' + ((1 - e) * 22).toFixed(2) + '%,0)';
      flag.classList.toggle('in', p > 0.9);
    }
    function frame() {
      if (dead) return;
      if (reduce) return set(1);
      var vh = window.innerHeight || 1, r = box.getBoundingClientRect();
      // Normalised against the travel the footer really has, so the range
      // always lands by the bottom of the page.
      var room = Math.max(0, document.documentElement.scrollHeight - vh - (window.scrollY || window.pageYOffset || 0));
      var travel = Math.max(120, Math.min(vh * 0.8, (vh - r.top) + room - 24));
      var p = (vh - r.top) / travel;
      set(p < 0 ? 0 : p > 1 ? 1 : p);
    }
    var ticking = false;
    var onScroll = function () { if (ticking) return; ticking = true; (window.requestAnimationFrame || setTimeout)(function () { ticking = false; frame(); }); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    frame();
    return function cleanup() {
      dead = true;
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll);
      if (style.parentNode) style.parentNode.removeChild(style);
      root.innerHTML = '';
    };
  }
  window.initPfRidge = initPfRidge;
})();
