# Fayzbog

Fayzbog is a relaxing social garden prototype for browser play.

## Included in this first playable build
- Welcome screen and profession-style character selection.
- Garden canvas with a pond, walking paths, fountain, flower beds, benches, trees and lighting.
- WASD / arrow-key movement, plus mobile direction pad.
- Ambient birds, butterflies and animated water reflections.
- People list, public / nearby / private chat interface.
- Music toggle and voice-room interface.
- Realtime Socket.IO client hooks, with WebRTC voice-room signaling.

## Open the game
https://akamabit.github.io/bilimdon-kids/fayzbog/

## Realtime connection status
The browser prototype falls back to local demo guests and local-only messages while FAYZBOG_SERVER_URL in config.js is empty. The Socket.IO backend source is in ../server.
To activate real multi-user presence, global / nearby / private messaging and voice rooms, deploy the server first and set the endpoint in config.js.

## Current production caveats
The realtime server currently holds online presence in memory and does not persist accounts or messages. Voice is peer-to-peer WebRTC with a STUN server configured; a TURN relay is recommended for reliable connectivity across restrictive networks. Account login, moderation, reporting, privacy and abuse prevention should be added before a public launch.

## Art assets
The collected CC0 garden asset archive is separate from this web source. The prototype directly references selected foliage sprites from the curated CC0 asset repository and keeps source/license information in the asset bundle.
