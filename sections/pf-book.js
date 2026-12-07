/* =====================================================================
   Priceflag — book a demo
   ---------------------------------------------------------------------
   Usage:   var cleanup = window.initPfBook(rootElement);

   Exactly one global: window.initPfBook. Selectors are prefixed `.pfb-`.

   One painted card: a short invitation on the left, a three-field form
   on the right.

   WHERE THE FORM GOES
   The form posts the three fields as JSON to ENDPOINT (api/demo.js, which
   emails the request to the team) and tells the visitor truthfully
   whether it landed. If that fails for any reason, it falls back to
   opening the visitor's own mail app with the request already written,
   addressed to MAIL_TO. With ENDPOINT empty it only does the fallback.
   ===================================================================== */
(function () {
  'use strict';

  var MAIL_TO = 'hello@priceflag.org';
  var ENDPOINT = '/api/demo';

  var CSS = [
  '.pfb{--paper:#F3ECDE;--raised:#FAF6EC;--ink:#0D1F00;--soft:#4A5540;--rule:#CFC6B1;--serif:"Hedvig Letters Serif",Georgia,Cambria,"Times New Roman",serif;--sans:"Inter",system-ui,"Helvetica Neue",Arial,sans-serif;--tight:"Inter Tight","Inter",system-ui,sans-serif;',
  ' box-sizing:border-box;padding:clamp(40px,6vw,96px) clamp(14px,3.4vw,48px) clamp(48px,7vw,112px);font-family:var(--sans);color:#f3ecde;}',
  '.pfb *{box-sizing:border-box;}',
  '.pfb-card{position:relative;max-width:1344px;margin:0 auto;border-radius:clamp(18px,2.2vw,30px);overflow:hidden;isolation:isolate;display:flex;align-items:center;justify-content:space-between;gap:clamp(24px,5vw,80px);padding:clamp(22px,5vw,72px);min-height:clamp(0px,42vw,560px);background:#0a1330;}',
  '.pfb-art{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover;object-position:20% 60%;}',
  '.pfb-card::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(3,8,24,.5),rgba(3,8,24,.12) 55%,rgba(3,8,24,.3));}',
  '.pfb-lead{flex:1 1 0;min-width:0;max-width:520px;align-self:flex-start;text-shadow:0 2px 30px rgba(3,8,24,.7);}',
  '.pfb-h{margin:0 0 16px;font-family:var(--serif);font-weight:400;font-size:clamp(34px,4.6vw,64px);line-height:1.04;letter-spacing:-.022em;text-wrap:balance;}',
  '.pfb-p{margin:0;font-size:clamp(15px,1.3vw,18px);line-height:1.55;color:rgba(243,236,222,.86);max-width:27em;}',
  '.pfb-form{flex:none;width:min(100%,420px);display:flex;flex-direction:column;gap:14px;padding:clamp(20px,2.4vw,30px);border-radius:22px;background:var(--paper);color:var(--ink);box-shadow:0 0 0 1px rgba(13,31,0,.45),0 30px 60px -24px rgba(0,0,0,.7);}',
  '.pfb-ft{font:900 12px/16px var(--tight);letter-spacing:.1em;text-transform:uppercase;margin-bottom:2px;}',
  '.pfb-f{display:flex;flex-direction:column;gap:6px;font-size:13px;line-height:16px;color:var(--soft);}',
  '.pfb-f input{appearance:none;width:100%;height:48px;padding:0 14px;border:1.5px solid var(--rule);border-radius:12px;background:var(--raised);color:var(--ink);font:500 16px/1 var(--sans);transition:border-color .2s ease,box-shadow .2s ease;}',
  '.pfb-f input::placeholder{color:rgba(74,85,64,.6);}',
  '.pfb-f input:focus{outline:none;border-color:var(--ink);box-shadow:0 0 0 3px rgba(216,242,75,.7);}',
  '.pfb-f input[aria-invalid="true"]{border-color:#9a2b12;}',
  '.pfb-key{appearance:none;cursor:pointer;margin-top:4px;display:flex;align-items:center;justify-content:center;gap:10px;height:58px;border:1.5px solid var(--ink);border-radius:16px;font:800 17px/22px var(--tight);color:var(--ink);background:linear-gradient(180deg,#E9FA8A 0%,#D8F24B 46%,#C2DE2E 100%) border-box;box-shadow:inset 0 2px 0 rgba(255,255,255,.75),inset 0 -3px 0 rgba(13,31,0,.16),0 4px 0 var(--ink);transition:transform .12s ease,box-shadow .12s ease,filter .2s ease;}',
  '.pfb-key:hover{filter:brightness(1.04);transform:translateY(-1px);}',
  '.pfb-key:active{transform:translateY(3px);box-shadow:inset 0 2px 0 rgba(255,255,255,.5),inset 0 -1px 0 rgba(13,31,0,.16),0 1px 0 var(--ink);}',
  '.pfb-key:focus-visible{outline:2px solid var(--ink);outline-offset:3px;}',
  '.pfb-key[disabled]{opacity:.6;cursor:default;}',
  '.pfb-note{margin:0;font-size:13px;line-height:19px;color:var(--soft);}',
  '.pfb-note a{color:var(--ink);text-decoration:underline;text-underline-offset:2px;}',
  '.pfb-note a:hover{color:var(--ink);}',
  '.pfb-msg{margin:0;font-size:14px;line-height:20px;font-weight:600;color:var(--ink);}',
  '.pfb-msg:empty{display:none;}',
  '@media (max-width:860px){.pfb-card{flex-direction:column;align-items:stretch;justify-content:flex-start;}.pfb-lead{align-self:auto;padding:8px 4px 0;}.pfb-form{width:100%;}}',
  '@media (prefers-reduced-motion: reduce){.pfb-key{transition:none;}}'
  ].join('\n');

  function initPfBook(root) {
    if (typeof root === 'string') root = document.querySelector(root);
    if (!root) return function () {};
    var style = document.createElement('style');
    style.setAttribute('data-pfb', '1');
    style.textContent = CSS;
    document.head.appendChild(style);

    root.innerHTML = '<section class="pfb" id="book-a-demo" aria-labelledby="pfb-h"><div class="pfb-card">' +
      '<img class="pfb-art" src="uploads/paint/summit-sunrise.webp" alt="" width="1376" height="768" loading="lazy" decoding="async">' +
      '<div class="pfb-lead"><h2 class="pfb-h" id="pfb-h">See it on your own store.</h2><p class="pfb-p">Twenty minutes with a founder. Bring one product you have been afraid to reprice and we will walk through it together.</p></div>' +
      '<form class="pfb-form" novalidate><div class="pfb-ft">Book a demo</div>' +
        '<label class="pfb-f">Your name<input name="name" type="text" autocomplete="name" required maxlength="80"></label>' +
        '<label class="pfb-f">Email<input name="email" type="email" autocomplete="email" inputmode="email" required maxlength="120" placeholder="you@yourstore.com"></label>' +
        '<label class="pfb-f">Store address<input name="store" type="text" autocomplete="url" inputmode="url" maxlength="120" placeholder="yourstore.com"></label>' +
        '<input name="company" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">' +
        '<button type="submit" class="pfb-key">Book a demo</button>' +
        '<p class="pfb-msg" role="status" aria-live="polite"></p>' +
        '<p class="pfb-note">We reply within a day. Or write to <a href="mailto:' + MAIL_TO + '">' + MAIL_TO + '</a>.</p>' +
      '</form></div></section>';

    var form = root.querySelector('form'), msg = root.querySelector('.pfb-msg'), key = root.querySelector('.pfb-key');
    var val = function (n) { return (form.elements[n].value || '').trim(); };
    function bad(n, text) { var el = form.elements[n]; el.setAttribute('aria-invalid', 'true'); el.focus(); msg.textContent = text; return false; }
    function check() {
      ['name', 'email', 'store'].forEach(function (n) { form.elements[n].removeAttribute('aria-invalid'); });
      if (!val('name')) return bad('name', 'Please add your name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('email'))) return bad('email', 'That email does not look right.');
      return true;
    }
    function onSubmit(e) {
      e.preventDefault();
      msg.textContent = '';
      if (!check()) return;
      var data = { name: val('name'), email: val('email'), store: val('store'), company: val('company') };
      function viaMail() {
        var body = 'Hi Priceflag,\n\nI would like a demo.\n\nName: ' + data.name + '\nEmail: ' + data.email + (data.store ? '\nStore: ' + data.store : '') + '\n';
        window.location.href = 'mailto:' + MAIL_TO + '?subject=' + encodeURIComponent('Demo request') + '&body=' + encodeURIComponent(body);
        msg.textContent = 'Your mail app should open with the request ready to send. If it does not, write to ' + MAIL_TO + '.';
      }
      if (ENDPOINT) {
        key.disabled = true;
        msg.textContent = 'Sending…';
        fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
          .then(function (r) { if (!r.ok) throw new Error('bad status'); msg.textContent = 'Thanks. We will write back within a day.'; form.reset(); })
          .catch(function () { viaMail(); })
          .then(function () { key.disabled = false; });
        return;
      }
      viaMail();
    }
    form.addEventListener('submit', onSubmit);

    return function cleanup() {
      form.removeEventListener('submit', onSubmit);
      if (style.parentNode) style.parentNode.removeChild(style);
      root.innerHTML = '';
    };
  }
  window.initPfBook = initPfBook;
})();
