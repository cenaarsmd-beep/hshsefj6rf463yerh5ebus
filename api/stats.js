// Vercel serverless function: GET /api/stats
// Live CCU + total visits for the studio's game(s), from Roblox's public API.
// IDs can be place IDs or universe IDs; place IDs are converted automatically.
// Override in Vercel (Environment Variables): PLACE_IDS (or UNIVERSE_IDS), comma separated.
// STATS_MIN_VISITS (default 1000): below this the site keeps showing the studio facts instead of tiny numbers.
const IDS = (process.env.PLACE_IDS || process.env.UNIVERSE_IDS || '')
  .split(',').map(s => s.replace(/\D/g, '')).filter(Boolean).slice(0, 20);
const MIN_VISITS = Number(process.env.STATS_MIN_VISITS || 1000);
const cache = new Map(); // place id -> universe id

async function toUniverse(id) {
  if (cache.has(id)) return cache.get(id);
  let u = id; // if it is already a universe id, the lookup fails and we keep it
  try {
    const r = await fetch('https://apis.roblox.com/universes/v1/places/' + id + '/universe');
    if (r.ok) { const j = await r.json(); if (j && j.universeId) u = String(j.universeId); }
  } catch (e) {}
  cache.set(id, u);
  return u;
}

module.exports = async (req, res) => {
  if (!IDS.length) return res.status(200).json({ ok: false, reason: 'not configured' });
  try {
    const universes = [...new Set(await Promise.all(IDS.map(toUniverse)))];
    const r = await fetch('https://games.roblox.com/v1/games?universeIds=' + universes.join(','));
    if (!r.ok) return res.status(200).json({ ok: false });
    const g = ((await r.json()).data) || [];
    const playing = g.reduce((a, x) => a + (x.playing || 0), 0);
    const visits = g.reduce((a, x) => a + (x.visits || 0), 0);
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    if (!g.length || visits < MIN_VISITS) return res.status(200).json({ ok: false, reason: 'below threshold' });
    res.status(200).json({ ok: true, playing, visits, games: g.length });
  } catch (e) {
    res.status(200).json({ ok: false });
  }
};
