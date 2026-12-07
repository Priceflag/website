// POST /api/demo — emails a "Book a demo" request to the team through Resend.
// Needs two environment variables in Vercel:
//   RESEND_API_KEY   a Resend API key that may send from the priceflag.org domain
//   DEMO_FROM        the sender, on a domain verified in Resend, e.g. "Priceflag <demo@priceflag.org>"
// Optional: DEMO_TO (defaults to hello@priceflag.org).
// With no key set it answers 503, and the page falls back to opening the visitor's mail app.

const TO_DEFAULT = 'hello@priceflag.org';
const clean = (v, max) => String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = null; }
  }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, error: 'body' });

  // Honeypot: real visitors never see or fill this field. Pretend it worked.
  if (clean(body.company, 200)) return res.status(200).json({ ok: true });

  const name = clean(body.name, 80);
  const email = clean(body.email, 120);
  const store = clean(body.store, 120);
  if (!name) return res.status(400).json({ ok: false, error: 'name' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ ok: false, error: 'email' });

  const key = process.env.RESEND_API_KEY;
  const from = process.env.DEMO_FROM;
  if (!key || !from) return res.status(503).json({ ok: false, error: 'not_configured' });

  const text = 'Demo request from the website\n\nName: ' + name + '\nEmail: ' + email + (store ? '\nStore: ' + store : '') + '\n';
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: from,
        to: [process.env.DEMO_TO || TO_DEFAULT],
        reply_to: email,
        subject: 'Demo request: ' + name + (store ? ' (' + store + ')' : ''),
        text: text,
      }),
    });
    if (!r.ok) return res.status(502).json({ ok: false, error: 'send' });
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'send' });
  }
};
