const express = require('express');
const { Pool } = require('pg');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const cookieSameSite = isProduction ? 'None' : 'Lax';
const cookieSecure = isProduction || process.env.COOKIE_SECURE === 'true';
const cookieName = 'mf_session';
const port = Number(process.env.PORT || 3000);

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required. See server/.env.example.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isProduction ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));

const allowedOrigins = (process.env.FRONTEND_ORIGINS || '')
  .split(',')
  .map(value => value.trim())
  .filter(Boolean);

if (allowedOrigins.length > 0) {
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Origin is not allowed by CORS.'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type']
  }));
}

app.use(express.json({ limit: '20kb' }));

const globalLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 180,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'So‘rovlar ko‘payib ketdi. Birozdan keyin urinib ko‘ring.' }
});
app.use('/api', globalLimiter);

const names = [
  'QovunVoy','Choyxur','LagmonBoss','Moshxo‘rda','Shovvoz','Qaymoqchi','Piyozbek',
  'Kartoshka','TandirBola','Chakki','Qarsildoq','Beshbarmoq','Somsavoy','Choynak',
  'QatiqDon','MantiMafia','QozonKabob','PatirPatron','Kashnich','RayhonRider',
  'QovoqPolvon','Bodomcha','NonvoyNinja','KepakKing','Chuchvara','OshDamchi',
  'QaziQahramon','Shashlikchi','PistaPahlavon','GummaGuru','TandirTulpor',
  'LaganLegend','Qovurma','MastavaMan','BuvijonWiFi','MahallaBatman',
  'PaypoqProfessor','ChoynakPilot','QarsQurs','SomsaSamuray','LagmonLord','BaliqPolvon'
];

function randomNickname() {
  return names[crypto.randomInt(names.length)] + '_' + crypto.randomBytes(2).toString('hex').slice(0, 3);
}

function getCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return null;
}

function setSessionCookie(res, token) {
  const parts = [
    cookieName + '=' + encodeURIComponent(token),
    'Path=/',
    'HttpOnly',
    'SameSite=' + cookieSameSite,
    'Max-Age=' + (60 * 60 * 24 * 365)
  ];
  if (cookieSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', cookieName + '=; Path=/; HttpOnly; SameSite=' + cookieSameSite + '; Max-Age=0' + (cookieSecure ? '; Secure' : ''));
}

async function identifyAnonymousUser(req, res, next) {
  try {
    let token = getCookie(req, cookieName);
    let user = null;
    if (token && token.length <= 128) {
      const hash = crypto.createHash('sha256').update(token).digest('hex');
      const result = await pool.query(
        'SELECT id, nickname, balance, created_at FROM anonymous_users WHERE session_hash = $1',
        [hash]
      );
      user = result.rows[0] || null;
      if (user) {
        await pool.query('UPDATE anonymous_users SET last_seen_at = NOW() WHERE id = $1', [user.id]);
      }
    }

    if (!user) {
      token = crypto.randomBytes(32).toString('base64url');
      const hash = crypto.createHash('sha256').update(token).digest('hex');
      const result = await pool.query(
        'INSERT INTO anonymous_users(session_hash, nickname, balance) VALUES($1, $2, 1000) RETURNING id, nickname, balance, created_at',
        [hash, randomNickname()]
      );
      user = result.rows[0];
      setSessionCookie(res, token);
      await pool.query(
        "INSERT INTO coin_transactions(user_id, amount, reason, metadata) VALUES($1, 1000, 'welcome', '{\"source\":\"first_session\"}'::jsonb)",
        [user.id]
      );
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, service: 'metaforum-api' });
  } catch {
    res.status(503).json({ ok: false, error: 'Database unavailable' });
  }
});

app.use('/api', identifyAnonymousUser);

function publicUser(user) {
  return {
    nickname: user.nickname,
    balance: Number(user.balance),
    createdAt: user.created_at
  };
}

async function fetchPosts(userId, sort = 'recent', limit = 50) {
  const orderBy = sort === 'top'
    ? '(p.like_count - p.dislike_count) DESC, p.created_at DESC'
    : 'p.created_at DESC';
  const query = `
    SELECT p.id, p.title, p.body, p.created_at, p.like_count, p.dislike_count,
      a.nickname AS author, (p.author_id = $1) AS is_mine,
      (SELECT COUNT(*)::int FROM comments c WHERE c.post_id = p.id) AS comment_count,
      COALESCE(v.vote_type, 0)::int AS my_vote
    FROM posts p
    JOIN anonymous_users a ON a.id = p.author_id
    LEFT JOIN votes v ON v.post_id = p.id AND v.user_id = $1
    WHERE p.status = 'active'
    ORDER BY ${orderBy}
    LIMIT $2
  `;
  const result = await pool.query(query, [userId, limit]);
  return result.rows.map(row => ({
    id: row.id, title: row.title, body: row.body, author: row.author,
    createdAt: row.created_at, likes: row.like_count, dislikes: row.dislike_count,
    score: row.like_count - row.dislike_count, myVote: row.my_vote, isMine: row.is_mine, commentCount: row.comment_count
  }));
}

app.get('/api/bootstrap', async (req, res) => {
  const [posts, leaderboard] = await Promise.all([
    fetchPosts(req.user.id, 'recent', 50),
    pool.query('SELECT nickname, balance FROM anonymous_users ORDER BY balance DESC, created_at ASC LIMIT 10')
  ]);
  res.json({
    me: publicUser(req.user),
    posts,
    leaderboard: leaderboard.rows.map(row => ({ nickname: row.nickname, balance: Number(row.balance) }))
  });
});

app.get('/api/me', async (req, res) => { res.json({ me: publicUser(req.user) }); });

app.get('/api/posts', async (req, res) => {
  const sort = req.query.sort === 'top' ? 'top' : 'recent';
  const posts = await fetchPosts(req.user.id, sort, 100);
  res.json({ posts });
});

app.post('/api/posts', rateLimit({
  windowMs: 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Bir daqiqada 5 tadan ko‘p post joylab bo‘lmaydi.' }
}), async (req, res) => {
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
  if (title.length < 4 || title.length > 120) return res.status(400).json({ error: 'Sarlavha 4–120 belgi bo‘lishi kerak.' });
  if (body.length < 10 || body.length > 5000) return res.status(400).json({ error: 'Post matni 10–5000 belgi bo‘lishi kerak.' });

  const result = await pool.query(
    "INSERT INTO posts(author_id, title, body) VALUES($1, $2, $3) RETURNING id, title, body, created_at, like_count, dislike_count",
    [req.user.id, title, body]
  );
  const post = result.rows[0];
  res.status(201).json({
    post: {
      id: post.id, title: post.title, body: post.body, author: req.user.nickname,
      createdAt: post.created_at, likes: 0, dislikes: 0, score: 0, myVote: 0
    }
  });
});

app.post('/api/posts/:id/vote', rateLimit({
  windowMs: 60 * 1000, limit: 90, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Ovoz berish tezligi cheklangan. Keyinroq urinib ko‘ring.' }
}), async (req, res) => {
  const vote = Number(req.body.vote);
  if (![ -1, 0, 1 ].includes(vote)) return res.status(400).json({ error: 'Ovoz qiymati noto‘g‘ri.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const postResult = await client.query(
      "SELECT id, author_id, like_count, dislike_count FROM posts WHERE id = $1 AND status = 'active' FOR UPDATE",
      [req.params.id]
    );
    if (!postResult.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Post topilmadi.' });
    }
    const post = postResult.rows[0];
    if (post.author_id === req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'O‘z postingizga ovoz bera olmaysiz.' });
    }

    const lockedUsers = await client.query(
      'SELECT id, balance FROM anonymous_users WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE',
      [[post.author_id, req.user.id]]
    );
    const userBalances = new Map(lockedUsers.rows.map(row => [row.id, Number(row.balance)]));
    const oldBalance = userBalances.get(post.author_id);
    const voterBalance = userBalances.get(req.user.id);
    const oldResult = await client.query(
      'SELECT vote_type, applied_delta FROM votes WHERE post_id = $1 AND user_id = $2 FOR UPDATE',
      [post.id, req.user.id]
    );
    const oldVote = oldResult.rowCount ? Number(oldResult.rows[0].vote_type) : 0;
    const oldApplied = oldResult.rowCount ? Number(oldResult.rows[0].applied_delta) : 0;

    if (oldVote === vote) {
      await client.query('COMMIT');
      return res.json({ voterBalance, authorBalance: oldBalance, myVote: oldVote, likes: post.like_count, dislikes: post.dislike_count, authorBalanceDelta: 0 });
    }

    // Only the post author earns or loses coins. Undo this voter's previous contribution,
    // then apply the new vote while keeping the author's balance at or above zero.
    const baseBalance = Math.max(0, oldBalance - oldApplied);
    const newAuthorBalance = vote === 0 ? baseBalance : Math.max(0, baseBalance + vote);
    const appliedDelta = newAuthorBalance - baseBalance;
    const netDelta = newAuthorBalance - oldBalance;

    const likes = Number(post.like_count) - (oldVote === 1 ? 1 : 0) + (vote === 1 ? 1 : 0);
    const dislikes = Number(post.dislike_count) - (oldVote === -1 ? 1 : 0) + (vote === -1 ? 1 : 0);

    await client.query('UPDATE anonymous_users SET balance = $1 WHERE id = $2', [newAuthorBalance, post.author_id]);
    await client.query('UPDATE posts SET like_count = $1, dislike_count = $2, updated_at = NOW() WHERE id = $3', [likes, dislikes, post.id]);

    if (vote === 0) {
      await client.query('DELETE FROM votes WHERE post_id = $1 AND user_id = $2', [post.id, req.user.id]);
    } else {
      await client.query(
        `INSERT INTO votes(post_id, user_id, vote_type, applied_delta)
         VALUES($1, $2, $3, $4)
         ON CONFLICT(post_id, user_id) DO UPDATE
         SET vote_type = EXCLUDED.vote_type, applied_delta = EXCLUDED.applied_delta, updated_at = NOW()`,
        [post.id, req.user.id, vote, appliedDelta]
      );
    }

    if (netDelta !== 0) {
      await client.query(
        'INSERT INTO coin_transactions(user_id, amount, reason, post_id, metadata) VALUES($1, $2, $3, $4, $5::jsonb)',
        [post.author_id, netDelta, 'post_vote', post.id, JSON.stringify({ voterId: req.user.id, previousVote: oldVote, newVote: vote })]
      );
    }

    await client.query('COMMIT');
    res.json({ voterBalance, authorBalance: newAuthorBalance, myVote: vote, likes, dislikes, authorBalanceDelta: netDelta });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

app.get('/api/posts/:id', async (req, res) => {
  const postResult = await pool.query(
    `SELECT p.id, p.title, p.body, p.created_at, p.like_count, p.dislike_count,
      a.nickname AS author, (p.author_id = $2) AS is_mine, COALESCE(v.vote_type, 0)::int AS my_vote
     FROM posts p
     JOIN anonymous_users a ON a.id = p.author_id
     LEFT JOIN votes v ON v.post_id = p.id AND v.user_id = $2
     WHERE p.id = $1 AND p.status = 'active'`,
    [req.params.id, req.user.id]
  );
  if (!postResult.rowCount) return res.status(404).json({ error: 'Post topilmadi.' });
  const comments = await pool.query(
    `SELECT c.id, c.body, c.created_at, a.nickname AS author
     FROM comments c JOIN anonymous_users a ON a.id = c.author_id
     WHERE c.post_id = $1 ORDER BY c.created_at ASC LIMIT 300`,
    [req.params.id]
  );
  const p = postResult.rows[0];
  res.json({
    post: {
      id: p.id, title: p.title, body: p.body, author: p.author, createdAt: p.created_at,
      likes: p.like_count, dislikes: p.dislike_count, score: p.like_count - p.dislike_count, myVote: p.my_vote, isMine: p.is_mine
    },
    comments: comments.rows.map(c => ({ id: c.id, body: c.body, author: c.author, createdAt: c.created_at }))
  });
});

app.post('/api/posts/:id/comments', rateLimit({
  windowMs: 60 * 1000, limit: 12, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Kommentariya yuborish tezligi cheklangan. Keyinroq urinib ko‘ring.' }
}), async (req, res) => {
  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
  if (body.length < 2 || body.length > 2000) return res.status(400).json({ error: 'Kommentariya 2–2000 belgi bo‘lishi kerak.' });
  const result = await pool.query(
    `INSERT INTO comments(post_id, author_id, body)
     SELECT p.id, $2, $3 FROM posts p WHERE p.id = $1 AND p.status = 'active'
     RETURNING id, body, created_at`,
    [req.params.id, req.user.id, body]
  );
  if (!result.rowCount) return res.status(404).json({ error: 'Post topilmadi.' });
  const comment = result.rows[0];
  res.status(201).json({ comment: { id: comment.id, body: comment.body, author: req.user.nickname, createdAt: comment.created_at } });
});

app.post('/api/posts/:id/report', rateLimit({
  windowMs: 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false
}), async (req, res) => {
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  if (reason.length < 5 || reason.length > 500) return res.status(400).json({ error: 'Shikoyat sababi 5–500 belgi bo‘lishi kerak.' });
  try {
    await pool.query(
      'INSERT INTO reports(post_id, reporter_id, reason) VALUES($1, $2, $3)',
      [req.params.id, req.user.id, reason]
    );
    res.status(201).json({ ok: true });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Bu post ustidan avval shikoyat yuborgansiz.' });
    throw error;
  }
});

app.get('/api/leaderboard', async (_req, res) => {
  const result = await pool.query(
    'SELECT nickname, balance FROM anonymous_users ORDER BY balance DESC, created_at ASC LIMIT 50'
  );
  res.json({ users: result.rows.map(row => ({ nickname: row.nickname, balance: Number(row.balance) })) });
});

app.get('/api/chat', async (req, res) => {
  const after = typeof req.query.after === 'string' ? new Date(req.query.after) : null;
  let result;
  if (after && !Number.isNaN(after.valueOf())) {
    result = await pool.query(
      `SELECT m.id, m.body, m.created_at, a.nickname AS author
       FROM chat_messages m JOIN anonymous_users a ON a.id = m.author_id
       WHERE m.created_at > $1 ORDER BY m.created_at ASC LIMIT 100`,
      [after]
    );
  } else {
    result = await pool.query(
      `SELECT m.id, m.body, m.created_at, a.nickname AS author
       FROM chat_messages m JOIN anonymous_users a ON a.id = m.author_id
       ORDER BY m.created_at DESC LIMIT 80`
    );
    result.rows.reverse();
  }
  res.json({ messages: result.rows.map(row => ({ id: row.id, text: row.body, author: row.author, createdAt: row.created_at })) });
});

app.post('/api/chat', rateLimit({
  windowMs: 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false
}), async (req, res) => {
  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
  if (body.length < 1 || body.length > 1000) return res.status(400).json({ error: 'Xabar 1–1000 belgi bo‘lishi kerak.' });
  const result = await pool.query(
    'INSERT INTO chat_messages(author_id, body) VALUES($1, $2) RETURNING id, body, created_at',
    [req.user.id, body]
  );
  const row = result.rows[0];
  res.status(201).json({ message: { id: row.id, text: row.body, author: req.user.nickname, createdAt: row.created_at } });
});

app.post('/api/nickname', async (req, res) => {
  const nickname = typeof req.body.nickname === 'string' ? req.body.nickname.trim() : '';
  if (nickname.length < 2 || nickname.length > 24) return res.status(400).json({ error: 'Taxallus 2–24 belgidan iborat bo‘lishi kerak.' });
  if (!/^[\p{L}\p{N}_ -]+$/u.test(nickname)) return res.status(400).json({ error: 'Taxallusda maxsus belgilar ishlatilmang.' });
  const result = await pool.query(
    'UPDATE anonymous_users SET nickname = $1 WHERE id = $2 RETURNING id, nickname, balance, created_at',
    [nickname, req.user.id]
  );
  req.user = result.rows[0];
  res.json({ me: publicUser(req.user) });
});

app.get('/api/coins/history', async (req, res) => {
  const result = await pool.query(
    'SELECT amount, reason, post_id, created_at FROM coin_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100',
    [req.user.id]
  );
  res.json({ transactions: result.rows });
});

app.get('/api/coins/leaderboard', async (_req, res) => {
  const result = await pool.query(
    'SELECT nickname, balance FROM anonymous_users ORDER BY balance DESC, created_at ASC LIMIT 50'
  );
  res.json({ users: result.rows.map(row => ({ nickname: row.nickname, balance: Number(row.balance) })) });
});

const webRoot = path.resolve(__dirname, '..');
app.get('/', (_req, res) => res.sendFile(path.join(webRoot, 'index.html')));
app.get('/index.html', (_req, res) => res.sendFile(path.join(webRoot, 'index.html')));
app.get('/app.js', (_req, res) => res.type('application/javascript').sendFile(path.join(webRoot, 'app.js')));
app.get('/config.js', (_req, res) => res.type('application/javascript').sendFile(path.join(webRoot, 'config.js')));

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API endpoint topilmadi.' });
  res.status(404).send('Not found');
});

app.use((error, _req, res, _next) => {
  console.error(error);
  const status = error.status || 500;
  res.status(status).json({ error: status >= 500 ? 'Serverda xatolik yuz berdi.' : error.message });
});

async function start() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  app.listen(port, () => console.log('MetaForum server listening on port ' + port));
}

start().catch(error => {
  console.error('MetaForum server failed to start:', error);
  process.exit(1);
});
