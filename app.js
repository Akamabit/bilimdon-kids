const $ = (id) => document.getElementById(id);
const API_BASE = (window.MF_API_BASE || '').replace(/\/$/, '');
const API = API_BASE + '/api';
const names = ['QovunVoy','Choyxur','LagmonBoss','Moshxo‘rda','Shovvoz','Qaymoqchi','Piyozbek','Kartoshka','TandirBola','Chakki','Qarsildoq','Beshbarmoq','Somsavoy','Choynak','QatiqDon','MantiMafia','QozonKabob','PatirPatron','Kashnich','RayhonRider','QovoqPolvon','Bodomcha','NonvoyNinja','KepakKing','Chuchvara','OshDamchi','QaziQahramon','Shashlikchi','PistaPahlavon','GummaGuru','TandirTulpor','LaganLegend','Qovurma','MastavaMan','BuvijonWiFi','MahallaBatman','PaypoqProfessor','ChoynakPilot','QarsQurs','SomsaSamuray','LagmonLord','BaliqPolvon'];
let apiReady = false, me = null, nickname = '', topics = [], activeTopic = null, sortMode = 'recent';
let messages = [], chatTimer = null;
let demoId = localStorage.getItem('mf_demo_id_v3');
if (!demoId) {
  demoId = 'demo_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  localStorage.setItem('mf_demo_id_v3', demoId);
}
let demoBalance = Number(localStorage.getItem('mf_demo_balance_v3'));
if (!Number.isFinite(demoBalance)) {
  demoBalance = 1000;
  localStorage.setItem('mf_demo_balance_v3', '1000');
}
let demoNick = localStorage.getItem('mf_demo_nick_v3') || '';
let demoPosts = JSON.parse(localStorage.getItem('mf_demo_posts_v3') || '[]');

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function money(value) {
  return Number(value || 0).toLocaleString('uz-UZ');
}
function randomNick() {
  let next;
  do { next = names[Math.floor(Math.random() * names.length)]; } while (next === $('nick').value);
  $('nick').value = next;
}
function currentName() {
  return (me && me.nickname) || nickname || demoNick || 'Guest';
}
function currentBalance() {
  return me ? Number(me.balance) : demoBalance;
}
function updateWallet() {
  const amount = money(currentBalance());
  if ($('entryBalance')) $('entryBalance').textContent = amount + ' tanga';
  if ($('chatBalance')) $('chatBalance').textContent = amount + ' tanga';
  if ($('postBalance')) $('postBalance').textContent = amount + ' tanga';
  if ($('postNick')) $('postNick').textContent = currentName();
  if ($('currentNick')) $('currentNick').textContent = currentName();
}
async function api(path, options) {
  const settings = options || {};
  const response = await fetch(API + path, {
    method: settings.method || 'GET',
    credentials: 'include',
    headers: {'Content-Type':'application/json'},
    body: settings.body
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || ('Server xatosi: ' + response.status));
  return data;
}
function setModeNotice() {
  if (apiReady) {
    $('connectionNotice').className = 'muted status-online';
    $('connectionNotice').textContent = '● SERVER ULANGAN · GLOBAL POSTLAR VA TANGALAR FAOL';
    $('footerMode').textContent = 'Server rejimi: postlar, ovozlar, kommentariyalar va balans umumiy bazada saqlanadi.';
  } else {
    $('connectionNotice').className = 'notice status-demo';
    $('connectionNotice').textContent = 'DEMO REJIMI: backend hali ulanmagan. Bu brauzerdagi postlar boshqalarga ko‘rinmaydi.';
    $('footerMode').textContent = 'Demo rejimi: ma’lumotlar faqat shu brauzerda. Global ishlashi uchun backend va PostgreSQL kerak.';
  }
}
async function initialise() {
  try {
    const data = await api('/bootstrap');
    apiReady = true;
    me = data.me;
    nickname = me.nickname;
    topics = data.posts || [];
    $('nick').value = nickname;
    updateWallet();
    renderTopics();
  } catch (error) {
    apiReady = false;
    nickname = demoNick || names[Math.floor(Math.random() * names.length)];
    $('nick').value = nickname;
    topics = demoPosts;
    updateWallet();
    renderTopics();
  }
  setModeNotice();
}
function show(id) {
  ['entry','chat','posts','thread'].forEach((item) => $(item).classList.toggle('hide', item !== id));
  if (id === 'chat') {
    renderMessages();
    startChatPolling();
  } else {
    stopChatPolling();
  }
  if (id === 'posts') loadPosts(sortMode);
}
function openPosts() {
  show('posts');
}
async function enter() {
  const chosen = $('nick').value.trim() || names[Math.floor(Math.random() * names.length)];
  nickname = chosen;
  if (apiReady) {
    try {
      const data = await api('/nickname', {method:'POST', body:JSON.stringify({nickname:chosen})});
      me = data.me;
    } catch (error) {
      alert(error.message);
      return;
    }
  } else {
    demoNick = chosen;
    localStorage.setItem('mf_demo_nick_v3', chosen);
  }
  updateWallet();
  show('chat');
}
function renderMessages() {
  $('log').innerHTML = messages.length ? messages.map((message) => {
    const when = new Date(message.createdAt || message.time || Date.now()).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'});
    return '<div class="msg"><div class="meta">[' + esc(when) + '] &lt;' + esc(message.author || message.name) + '&gt;</div>' + esc(message.text) + '</div>';
  }).join('') : '<div class="empty">Hozircha xabar yo‘q. Suhbatni boshlang.</div>';
  $('log').scrollTop = $('log').scrollHeight;
}
async function pullChat() {
  if (!apiReady) return;
  try {
    const data = await api('/chat');
    messages = data.messages || [];
    renderMessages();
  } catch (_) {}
}
function startChatPolling() {
  if (!apiReady) return;
  stopChatPolling();
  pullChat();
  chatTimer = setInterval(pullChat, 4000);
}
function stopChatPolling() {
  if (chatTimer) clearInterval(chatTimer);
  chatTimer = null;
}
async function sendMessage(event) {
  event.preventDefault();
  const text = $('message').value.trim();
  if (!text) return;
  if (!apiReady) {
    messages.push({name:currentName(), text, time:new Date().toISOString()});
    $('message').value = '';
    renderMessages();
    return;
  }
  try {
    await api('/chat', {method:'POST', body:JSON.stringify({body:text})});
    $('message').value = '';
    await pullChat();
  } catch (error) {
    alert(error.message);
  }
}
function showComposer() {
  $('composer').classList.remove('hide');
  $('topicTitle').focus();
}
function hideComposer() {
  $('composer').classList.add('hide');
  $('topicTitle').value = '';
  $('topicBody').value = '';
}
function saveDemoPosts() {
  localStorage.setItem('mf_demo_posts_v3', JSON.stringify(demoPosts));
  topics = demoPosts;
}
async function publishTopic() {
  const title = $('topicTitle').value.trim();
  const body = $('topicBody').value.trim();
  if (title.length < 4 || title.length > 120) return alert('Sarlavha 4–120 belgi bo‘lishi kerak.');
  if (body.length < 10 || body.length > 5000) return alert('Post matni 10–5000 belgi bo‘lishi kerak.');
  try {
    if (apiReady) {
      await api('/posts', {method:'POST', body:JSON.stringify({title,body})});
      await loadPosts(sortMode);
    } else {
      demoPosts.unshift({
        id:'demo_post_' + Date.now().toString(36) + Math.random().toString(36).slice(2,6),
        title, body, author:currentName(), authorId:demoId, createdAt:new Date().toISOString(),
        likes:0, dislikes:0, myVote:0, comments:[]
      });
      saveDemoPosts();
      renderTopics();
    }
    hideComposer();
  } catch (error) {
    alert(error.message);
  }
}
async function loadPosts(sort) {
  sortMode = sort || 'recent';
  if (apiReady) {
    try {
      const data = await api('/posts?sort=' + sortMode);
      topics = data.posts || [];
      renderTopics();
      const wallet = await api('/me');
      me = wallet.me;
      updateWallet();
    } catch (error) {
      $('topicList').innerHTML = '<div class="empty">' + esc(error.message) + '</div>';
    }
  } else {
    topics = demoPosts.slice();
    if (sortMode === 'top') {
      topics.sort((a,b) => ((b.likes||0)-(b.dislikes||0))-((a.likes||0)-(a.dislikes||0)));
    }
    renderTopics();
  }
}
function renderTopics() {
  const element = $('topicList');
  if (!topics.length) {
    element.innerHTML = '<div class="empty">Hali post yo‘q. Birinchi postni siz yozing.</div>';
    return;
  }
  element.innerHTML = topics.map((post) => {
    const own = apiReady ? !!post.isMine : post.authorId === demoId;
    const likeClass = Number(post.myVote) === 1 ? ' active-like' : '';
    const dislikeClass = Number(post.myVote) === -1 ? ' active-dislike' : '';
    const created = new Date(post.createdAt).toLocaleString('uz-UZ');
    const commentCount = post.commentCount !== undefined ? post.commentCount : ((post.comments || []).length);
    return '<article class="post-card">' +
      '<div class="meta">' + esc(created) + ' · &lt;' + esc(post.author) + '&gt;</div>' +
      '<h3>' + esc(post.title) + '</h3><div class="post-body">' + esc(post.body) + '</div>' +
      '<div class="vote-row">' +
      '<button class="vote-button' + likeClass + '" type="button" onclick="votePost(\'' + esc(post.id) + '\',1)" ' + (own ? 'disabled title="O‘z postingizga ovoz bera olmaysiz"' : '') + '>▲ Like ' + Number(post.likes || 0) + '</button>' +
      '<button class="vote-button' + dislikeClass + '" type="button" onclick="votePost(\'' + esc(post.id) + '\',-1)" ' + (own ? 'disabled title="O‘z postingizga ovoz bera olmaysiz"' : '') + '>▼ Dislike ' + Number(post.dislikes || 0) + '</button>' +
      '<span class="post-score">Sof ovoz: ' + (Number(post.likes||0)-Number(post.dislikes||0)>0?'+':'') + (Number(post.likes||0)-Number(post.dislikes||0)) + '</span></div>' +
      '<div class="actions"><button type="button" onclick="openThread(\'' + esc(post.id) + '\')">[ KOMMENTARIYA ' + commentCount + ' ]</button></div></article>';
  }).join('');
}
async function votePost(id, value) {
  const post = topics.find((item) => item.id === id);
  if (!post) return;
  if (!apiReady) return alert('Ovoz berish global tanga hisobiga backend ulangandan keyin ishlaydi.');
  try {
    const current = Number(post.myVote || 0);
    const next = current === value ? 0 : value;
    await api('/posts/' + encodeURIComponent(id) + '/vote', {method:'POST', body:JSON.stringify({vote:next})});
    await loadPosts(sortMode);
  } catch (error) {
    alert(error.message);
  }
}
async function openThread(id) {
  if (apiReady) {
    try {
      const data = await api('/posts/' + encodeURIComponent(id));
      activeTopic = data.post;
      renderThread(data.comments || []);
    } catch (error) {
      alert(error.message);
    }
  } else {
    activeTopic = demoPosts.find((post) => post.id === id);
    if (activeTopic) renderThread(activeTopic.comments || []);
  }
}
function renderThread(comments) {
  const post = activeTopic;
  $('threadContent').innerHTML = '<article class="post-card"><div class="meta">&lt;' + esc(post.author) + '&gt; · ' + esc(new Date(post.createdAt).toLocaleString('uz-UZ')) + '</div><h2>' + esc(post.title) + '</h2><div class="post-body">' + esc(post.body) + '</div><div class="meta">' + Number(post.likes||0) + ' Like · ' + Number(post.dislikes||0) + ' Dislike</div></article><h3>Kommentariyalar (' + comments.length + ')</h3>';
  $('commentList').innerHTML = comments.length ? comments.map((comment) =>
    '<div class="comment"><div class="meta">&lt;' + esc(comment.author) + '&gt; · ' + esc(new Date(comment.createdAt || comment.time).toLocaleString('uz-UZ')) + '</div><div>' + esc(comment.body || comment.text) + '</div></div>'
  ).join('') : '<p class="muted">Hali kommentariya yo‘q.</p>';
  $('commentText').value = '';
  show('thread');
}
async function addComment(event) {
  event.preventDefault();
  if (!activeTopic) return;
  const body = $('commentText').value.trim();
  if (body.length < 2 || body.length > 2000) return alert('Kommentariya 2–2000 belgi bo‘lishi kerak.');
  try {
    if (apiReady) {
      await api('/posts/' + encodeURIComponent(activeTopic.id) + '/comments', {method:'POST', body:JSON.stringify({body})});
      const data = await api('/posts/' + encodeURIComponent(activeTopic.id));
      activeTopic = data.post;
      renderThread(data.comments || []);
    } else {
      activeTopic.comments = activeTopic.comments || [];
      activeTopic.comments.push({author:currentName(), body, createdAt:new Date().toISOString()});
      saveDemoPosts();
      renderThread(activeTopic.comments);
    }
  } catch (error) {
    alert(error.message);
  }
}
async function toggleLeaderboard() {
  const box = $('leaderboardBox');
  box.classList.toggle('hide');
  if (box.classList.contains('hide')) return;
  try {
    let users;
    if (apiReady) {
      const data = await api('/leaderboard');
      users = data.users || [];
    } else {
      users = [{nickname:currentName(), balance:demoBalance}];
    }
    box.innerHTML = '<h3>META LEADERBOARD</h3>' + (users.length
      ? users.map((user,index) => '<div class="msg"><b>' + (index+1) + '.</b> ' + esc(user.nickname) + '<span style="float:right;color:var(--g)">' + money(user.balance) + ' tanga</span></div>').join('')
      : '<p class="muted">Reyting hozircha bo‘sh.</p>');
  } catch (error) {
    box.textContent = error.message;
  }
}
$('randomBtn').addEventListener('click', randomNick);
$('enterBtn').addEventListener('click', enter);
$('nick').addEventListener('keydown', (event) => { if (event.key === 'Enter') enter(); });
randomNick();
initialise();
