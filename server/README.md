# MetaForum backend

Node.js + Express + PostgreSQL API for MetaForum's anonymous community.

## Included

- Anonymous browser sessions (no registration form)
- A 1,000-coin welcome balance, created once per browser session cookie
- Posts, comments, like/dislike votes, coin ledger and leaderboard
- Global chat history/API
- Self-vote prevention, rate limits and report endpoint
- Transaction-safe vote changes (a changed vote reverses the previous vote effect)
- Non-negative balances (a dislike cannot reduce a balance below zero)

## Run locally

Requirements: Node.js 20+ and PostgreSQL.

1. Copy `.env.example` to `.env` and set `DATABASE_URL`.
2. Install packages: `npm install`
3. Start: `npm start`
4. Open `http://localhost:3000`.

The SQL schema is applied automatically at startup.

## Deploy

Deploy this repository as a Node web service with the service root directory set to `server`, build command `npm install`, and start command `npm start`. Attach a PostgreSQL database and set `DATABASE_URL`. Set `NODE_ENV=production`.

When the frontend remains on GitHub Pages, add its exact origin to `FRONTEND_ORIGINS` (for this project: `https://akamabit.github.io`) and edit the repository-root `config.js` so `window.MF_API_BASE` contains the backend HTTPS origin. The API uses credentialed CORS and a Secure, HttpOnly, SameSite=None session cookie for cross-origin HTTPS requests. If possible, deploy this service with the repository root available so it serves `index.html` and `app.js` from the same HTTPS origin; then leave `window.MF_API_BASE` empty. Same-origin hosting avoids third-party-cookie restrictions.

## API overview

- `GET /health`
- `GET /api/bootstrap`
- `GET /api/posts?sort=recent|top`
- `POST /api/posts` body: `{ "title": "...", "body": "..." }`
- `POST /api/posts/:id/vote` body: `{ "vote": 1 }` (Like), `{ "vote": -1 }` (Dislike), or `{ "vote": 0 }` (remove vote)
- `GET /api/posts/:id`
- `POST /api/posts/:id/comments` body: `{ "body": "..." }`
- `POST /api/posts/:id/report` body: `{ "reason": "..." }`
- `GET /api/leaderboard`
- `GET /api/chat`
- `POST /api/chat` body: `{ "body": "..." }`
- `POST /api/nickname` body: `{ "nickname": "..." }`
- `GET /api/coins/history`

## Coin rules

- A new anonymous session gets 1,000 coins.
- The post author gets +1 for a Like and -1 for a Dislike.
- Comments and voting do not reward the commenter/voter.
- A voter can change or remove their vote; the previous coin effect is reversed first.
- A user cannot vote on their own post.
- Balance never goes below zero.
- Coin transactions are recorded in `coin_transactions`.

## Anonymity and abuse limits

No registration form or real name is requested. The session cookie is HttpOnly and only its SHA-256 hash is stored. This is pseudonymous, not absolute anonymity: the hosting provider may process network metadata. Clearing cookies can create a new anonymous session, so rate limits and future anti-abuse controls remain important. There is no cash redemption or coin transfer.
