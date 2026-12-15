Team pictures: <Roblox user id>.png, full-body avatar renders shown on the Team section.
update-avatars.js downloads every picture again each time (run: node update-avatars.js, then upload this folder if your host cannot reach Roblox).
server.js also runs it on start and every 30 minutes when it can reach Roblox. avatars.json remembers the last image of each person.
