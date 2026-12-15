// Vercel serverless function: POST /api/contact
// Receives the contact form and forwards it to a Discord webhook.
// The webhook URL lives in the DISCORD_WEBHOOK_URL environment variable (Vercel project settings),
// never in client-side code.
const hits = new Map(); // best-effort per-instance rate limit: ip -> [timestamps]

const clean = (v, max) => String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, max);

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return res.status(500).json({ ok: false, error: 'Form is not configured yet.' });

  const body = typeof req.body === 'string' ? safeParse(req.body) : (req.body || {});

  // Honeypot: real users never fill this; bots do. Pretend success.
  if (clean(body.website, 100)) return res.status(200).json({ ok: true });

  // Too-fast submissions are bots
  const age = Date.now() - Number(body.t || 0);
  if (!(age > 2500)) return res.status(200).json({ ok: true });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  if (recent.length >= 3) return res.status(429).json({ ok: false, error: 'Too many messages. Try again in a few minutes.' });
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 500) hits.clear();

  const name = clean(body.name, 80);
  const contact = clean(body.contact, 120);
  const message = clean(body.message, 1500);
  if (!name || !contact || message.length < 5) {
    return res.status(400).json({ ok: false, error: 'Please fill in every field.' });
  }

  try {
    const r = await fetch(hook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'CrawlSpace Contact Form',
        allowed_mentions: { parse: [] }, // no @everyone / @role pings from visitor text
        embeds: [{
          title: 'New message from the website',
          color: 0xc1121f,
          fields: [
            { name: 'Name', value: name },
            { name: 'Email / Discord', value: contact },
            { name: 'Message', value: message }
          ],
          timestamp: new Date().toISOString()
        }]
      })
    });
    if (!r.ok) return res.status(502).json({ ok: false, error: 'Could not send right now. Please DM us on Discord.' });
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'Could not send right now. Please DM us on Discord.' });
  }
};

function safeParse(s) { try { return JSON.parse(s); } catch (e) { return {}; } }
