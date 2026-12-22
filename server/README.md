# Fayzbog realtime server

Node.js + Socket.IO service for the Fayzbog browser game.

## Run locally
1. Install Node.js 20 or newer.
2. Run npm install in this directory.
3. Set FRONTEND_ORIGIN=https://akamabit.github.io if using GitHub Pages.
4. Run npm start.

Health check: /health.

## Deploy on Render
Create a Web Service from this repository:
- Root Directory: server
- Build Command: npm install
- Start Command: npm start
- Environment variable: FRONTEND_ORIGIN=https://akamabit.github.io

Render supplies PORT. After deployment, copy the HTTPS service URL into the frontend connection setting.

## Features
- Anonymous visitor join and live position broadcasting.
- Shared garden chat and nearby chat with server-side distance filtering.
- Private messages between currently connected visitors.
- Voice-room membership and WebRTC offer/answer/ICE signaling relay.
- Basic message length, origin, movement and rate validation.

## Current limits
- Presence is kept in memory. A restart clears online users.
- Messages are not stored in a database.
- Voice audio is peer-to-peer WebRTC. The server only relays signaling. A TURN relay should be configured for networks where direct peer connections fail.
- This starter service is not yet deployed or connected to the browser game.
- Do not store sensitive personal data before account security, moderation, reporting, retention and privacy controls are implemented.
- Use HTTPS in production; browsers require a secure context for microphone access.
