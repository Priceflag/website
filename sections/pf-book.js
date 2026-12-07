/* =====================================================================
   Priceflag — text a founder
   ---------------------------------------------------------------------
   Usage:   var cleanup = window.initPfBook(rootElement);

   Exactly one global: window.initPfBook. Selectors are prefixed `.pfb-`.

   One painted card: a short invitation on the left, one key on the
   right that opens the visitor's messages app with a text to a founder.
   The number is written out under the key for anyone on a computer
   that has no messages app.
   ===================================================================== */
(function () {
  'use strict';

  var MAIL_TO = 'hello@priceflag.org';
  var SMS = '+19253520809', SMS_SHOWN = '(925) 352-0809';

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
  '.pfb-key{appearance:none;cursor:pointer;text-decoration:none;display:flex;align-items:center;justify-content:center;gap:10px;height:58px;border:1.5px solid var(--ink);border-radius:16px;font:800 17px/22px var(--tight);color:var(--ink);background:linear-gradient(180deg,#E9FA8A 0%,#D8F24B 46%,#C2DE2E 100%) border-box;box-shadow:inset 0 2px 0 rgba(255,255,255,.75),inset 0 -3px 0 rgba(13,31,0,.16),0 4px 0 var(--ink);transition:transform .12s ease,box-shadow .12s ease,filter .2s ease;}',
  /* the page sets a:hover{color:lime} globally, which would hide this label */
  '.pfb a.pfb-key,.pfb a.pfb-key:hover,.pfb a.pfb-key:focus,.pfb a.pfb-key:visited{color:var(--ink);}',
  '.pfb-key:hover{filter:brightness(1.04);transform:translateY(-1px);}',
  '.pfb-key:active{transform:translateY(3px);box-shadow:inset 0 2px 0 rgba(255,255,255,.5),inset 0 -1px 0 rgba(13,31,0,.16),0 1px 0 var(--ink);}',
  '.pfb-key:focus-visible{outline:2px solid var(--ink);outline-offset:3px;}',
  '.pfb-note{margin:0;font-size:13px;line-height:19px;color:var(--soft);}',
  '.pfb-note a{color:var(--ink);text-decoration:underline;text-underline-offset:2px;}',
  '.pfb-note a:hover{color:var(--ink);}',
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

    root.innerHTML = '<section class="pfb" id="text-a-founder" aria-labelledby="pfb-h"><div class="pfb-card">' +
      '<img class="pfb-art" src="uploads/paint/summit-sunrise.webp" alt="" width="1376" height="768" loading="lazy" decoding="async">' +
      '<div class="pfb-lead"><h2 class="pfb-h" id="pfb-h">See it on your own store.</h2><p class="pfb-p">Text Nithin, one of the founders. Bring one product you have been afraid to reprice and we will walk through it together.</p></div>' +
      '<div class="pfb-form">' +
        '<a class="pfb-key" href="sms:' + SMS + '">Text a founder</a>' +
        '<p class="pfb-note">Opens your messages app. Or text <a style="white-space:nowrap" href="sms:' + SMS + '">' + SMS_SHOWN + '</a>, or write to <a href="mailto:' + MAIL_TO + '">' + MAIL_TO + '</a>.</p>' +
      '</div></div></section>';

    return function cleanup() {
      if (style.parentNode) style.parentNode.removeChild(style);
      root.innerHTML = '';
    };
  }
  window.initPfBook = initPfBook;
})();
