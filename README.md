# Chess Arena Online

This package contains the updated Chess Arena browser game and its Node.js multiplayer server.

## Files
- `index.html` — existing Chess Arena Studio with an Online Multiplayer panel, server URL field, wake button, private rooms, and random matchmaking.
- `server.js` — WebSocket server with server-side legal-move validation using chess.js.
- `package.json` — dependencies and Render start script.

## Deploy the server on Render
1. Upload these files to a new GitHub repository (or place them in a folder in an existing repository).
2. In Render choose **New + → Web Service**, connect the repository.
3. Runtime: Node. Build command: `npm install`. Start command: `npm start`. Plan: Free. Region: Singapore (nearest supported region to UAE).
4. After deployment, copy the `https://....onrender.com` URL.
5. Open `index.html`, paste that URL into **Server address**, press **Wake server**, then **Connect**.

The wake button sends a GET request to `/health`; it cannot force-start a suspended service by itself, but the request wakes a free Render web service. The first response can take a while after idle sleep.

## Notes
- The frontend can be hosted separately as a static site or opened locally.
- Private rooms use six-character invite codes; matchmaking pairs the next two queued players.
- This is a prototype: no accounts, persistent games, clocks, rating system, or anti-cheat. Rooms are held in memory and reset when the server restarts.
- Do not expose secrets in the HTML.
