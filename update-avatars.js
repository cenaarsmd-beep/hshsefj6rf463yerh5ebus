// Keeps the team pictures in the "avatars" folder up to date.
//   node update-avatars.js     checks Roblox now; downloads every picture again each time
// server.js also runs this on start and every 30 minutes whenever it can reach Roblox.
// To add a team member: add their Roblox user ID and name below (and a card in team.html).
const fs = require('fs'), path = require('path');
const TEAM = { '2984873289': '9494swd', '2213793993': 'arhatprasaee', '3771628692': 'Bacooonly', '10354818': 'MysteryHero' };

const DIR = path.join(__dirname, 'avatars');
const META = path.join(DIR, 'avatars.json');
const UA = 'Mozilla/5.0 (compatible; CrawlSpaceSite/1.0)';
const why = e => (e && e.cause && (e.cause.code || e.cause.message)) || (e && e.message) || String(e);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = (url, json) => fetch(url, { headers: { 'User-Agent': UA, Accept: json ? 'application/json' : '*/*' }, signal: AbortSignal.timeout(8000) });

async function currentImageUrl(id) {
  const q = '/v1/users/avatar?userIds=' + id + '&size=420x420&format=Png&isCircular=false';
  let lastErr = 'no image returned';
  for (const host of ['https://thumbnails.roblox.com', 'https://thumbnails.roproxy.com']) {
    for (let i = 0; i < 3; i++) {
      try {
        const r = await get(host + q, true);
        if (!r.ok) { lastErr = host.replace('https://', '') + ' answered ' + r.status; break; }
        const d = ((await r.json()).data || [])[0];
        if (d && d.imageUrl) return { url: d.imageUrl };
        if (d && d.state === 'Pending') { await sleep(1200); continue; }
        lastErr = 'state: ' + (d && d.state); break;
      } catch (e) { lastErr = host.replace('https://', '') + ': ' + why(e); break; }
    }
  }
  return { error: lastErr };
}

async function run() {
  if (typeof fetch !== 'function') return [{ id: '-', status: 'failed', detail: 'Node 18+ is required' }];
  let meta = {}; try { meta = JSON.parse(fs.readFileSync(META, 'utf8')); } catch (e) {}
  fs.mkdirSync(DIR, { recursive: true });
  const out = [];
  for (const id of Object.keys(TEAM)) {
    const file = path.join(DIR, id + '.png');
    const name = TEAM[id];
    const cur = await currentImageUrl(id);
    if (cur.error) { out.push({ id, name, status: 'failed', detail: cur.error }); continue; }
    try {
      const r = await get(cur.url, false);
      if (!r.ok) throw new Error('image answered ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 200) throw new Error('image looks empty');
      fs.writeFileSync(file + '.tmp', buf); fs.renameSync(file + '.tmp', file);
      meta[id] = { name, url: cur.url, updated: new Date().toISOString() };
      out.push({ id, name, status: 'updated' });
    } catch (e) { out.push({ id, name, status: 'failed', detail: why(e) }); }
  }
  try { fs.writeFileSync(META, JSON.stringify(meta, null, 2)); } catch (e) {}
  return out;
}

module.exports = { run };
if (require.main === module) {
  run().then(r => {
    r.forEach(x => console.log((x.name || x.id).padEnd(14), x.status + (x.detail ? '  (' + x.detail + ')' : '')));
    if (r.some(x => x.status === 'failed')) console.log('\nSome pictures could not be checked. If this is your own computer, check your internet; if it is a host, see WISPBYTE.md.');
    process.exit(r.every(x => x.status === 'failed') ? 1 : 0);
  });
}
