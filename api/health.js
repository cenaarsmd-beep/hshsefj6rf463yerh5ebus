// /api/health  -> quick check that the Node server (server.js) is the thing answering your requests.
module.exports = (req, res) => res.status(200).json({ ok: true, server: 'crawlspace', node: process.version, time: new Date().toISOString() });
