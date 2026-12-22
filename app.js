const $ = id => document.getElementById(id);
const games = {
 letters: {title:"Harflar", eyebrow:"ALIFBO OLAMI", questions:[
  {emoji:"🍎",q:"Olma qaysi harf bilan boshlanadi?",hint:"Ol-ma deb aytib ko‘r!",answers:["O","A","M","L"],correct:"O"},
  {emoji:"🐻",q:"Ayiq qaysi harf bilan boshlanadi?",hint:"A-yiq!",answers:["B","A","Y","Q"],correct:"A"},
  {emoji:"🐟",q:"Baliq qaysi harf bilan boshlanadi?",hint:"Ba-liq!",answers:["L","B","T","S"],correct:"B"},
  {emoji:"🌙",q:"Oy qaysi harf bilan boshlanadi?",hint:"Oy osmonda porlaydi.",answers:["O","Y","A","N"],correct:"O"},
  {emoji:"🏠",q:"Uy qaysi harf bilan boshlanadi?",hint:"U-y!",answers:["B","U","K","E"],correct:"U"}
 ]},
 numbers:{title:"Sonlar",eyebrow:"SANASHNI O‘RGANAMIZ",questions:[
  {emoji:"🍓 🍓",q:"Nechta qulupnay bor?",hint:"Barmoqlaring bilan sana!",answers:["1","2","3","4"],correct:"2"},
  {emoji:"🐥 🐥 🐥",q:"Nechta jo‘ja bor?",hint:"Bir, ikki, ...",answers:["2","3","4","5"],correct:"3"},
  {emoji:"⭐ ⭐ ⭐ ⭐",q:"Nechta yulduz bor?",hint:"Yulduzlarni sanab chiq.",answers:["3","4","5","2"],correct:"4"},
  {emoji:"🍐",q:"Bitta nokka yana bitta nok qo‘shsak nechta bo‘ladi?",hint:"1 + 1 = ?",answers:["1","2","3","4"],correct:"2"},
  {emoji:"🎈 🎈 🎈 🎈 🎈",q:"Nechta shar bor?",hint:"Shoshilmay sanaymiz.",answers:["4","3","5","2"],correct:"5"}
 ]},
 colors:{title:"Ranglar",eyebrow:"RANGLAR OLAMI",questions:[
  {emoji:"🍓",q:"Qulupnay qaysi rangda?",hint:"Pishgan qulupnayni esla.",answers:["🔴 Qizil","🔵 Ko‘k","🟢 Yashil","🟡 Sariq"],correct:"🔴 Qizil"},
  {emoji:"☀️",q:"Quyosh qaysi rangda?",hint:"Osmonda charaqlaydi.",answers:["🟣 Binafsha","🟡 Sariq","⚫ Qora","🔵 Ko‘k"],correct:"🟡 Sariq"},
  {emoji:"🌿",q:"Maysa qaysi rangda?",hint:"Bahorda yerga qaragin.",answers:["🟢 Yashil","🔴 Qizil","⚪ Oq","🟠 To‘q sariq"],correct:"🟢 Yashil"},
  {emoji:"🫐",q:"Ko‘k rezavor qaysi rangda?",hint:"Nomida ham rang bor!",answers:["🟡 Sariq","🔵 Ko‘k","🟢 Yashil","🔴 Qizil"],correct:"🔵 Ko‘k"},
  {emoji:"☁️",q:"Oppoq bulut qaysi rangda?",hint:"Paxtadek yumshoq.",answers:["⚫ Qora","🟣 Binafsha","⚪ Oq","🟤 Jigarrang"],correct:"⚪ Oq"}
 ]},
 animals:{title:"Hayvonlar",eyebrow:"HAYVONLAR OLAMI",questions:[
  {emoji:"🐱",q:"Qaysi hayvon miyovlaydi?",hint:"Uyda boqish mumkin.",answers:["🐶 It","🐱 Mushuk","🐮 Sigir","🐑 Qo‘y"],correct:"🐱 Mushuk"},
  {emoji:"🐮",q:"Qaysi hayvon sut beradi?",hint:"Mo‘-mo‘ deydi.",answers:["🦁 Sher","🐸 Qurbaqa","🐮 Sigir","🐔 Tovuq"],correct:"🐮 Sigir"},
  {emoji:"🐘",q:"Qaysi hayvonning burni uzun?",hint:"Juda katta hayvon.",answers:["🐘 Fil","🐰 Quyon","🐟 Baliq","🐦 Qush"],correct:"🐘 Fil"},
  {emoji:"🐶",q:"Qaysi hayvon vovullaydi?",hint:"Insonning sodiq do‘sti.",answers:["🐱 Mushuk","🐶 It","🐴 Ot","🦆 O‘rdak"],correct:"🐶 It"},
  {emoji:"🐰",q:"Qaysi hayvon sabzini yaxshi ko‘radi?",hint:"Uzun quloqlari bor.",answers:["🐻 Ayiq","🐰 Quyon","🐘 Fil","🐸 Qurbaqa"],correct:"🐰 Quyon"}
 ]}
};
let currentGame=null,index=0,score=0,answered=false;
let stars=Number(localStorage.getItem("bk-stars")||0);
$("starCount").textContent=stars;
let audioCtx=null,musicTimer=null,musicOn=false,musicStep=0;
const melody=[523.25,659.25,783.99,659.25,587.33,698.46,880,698.46,523.25,659.25,783.99,1046.5,880,783.99,659.25,587.33,659.25,783.99,880,783.99,698.46,659.25,587.33,523.25];
function getAudio(){const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return null;if(!audioCtx)audioCtx=new Ctx();if(audioCtx.state==="suspended")audioCtx.resume();return audioCtx}
function tone(freq,duration=.16,volume=.055,type="sine",when){const ctx=getAudio();if(!ctx)return;const start=when??ctx.currentTime;const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,start);gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start(start);osc.stop(start+duration+.02)}
function sound(ok){if(ok){tone(660,.13,.075);tone(880,.2,.055,"sine",getAudio()?.currentTime+.11)}else{tone(220,.2,.045,"triangle")}}
function playMelody(){if(!musicOn)return;const ctx=getAudio();if(!ctx)return;const t=ctx.currentTime;const note=melody[musicStep%melody.length];tone(note,.31,.022,"sine",t);tone(note*1.5,.19,.008,"sine",t+.035);if(musicStep%4===0){tone(note/2,.48,.016,"triangle",t);tone(note*2,.16,.007,"sine",t+.08)}if(musicStep%4===2)tone(note*1.25,.2,.008,"sine",t+.06);musicStep++}
function toggleMusic(){musicOn=!musicOn;const btn=$("musicBtn");btn.setAttribute("aria-pressed",String(musicOn));btn.textContent=musicOn?"🎵 Musiqa: ON":"🎵 Musiqa: OFF";if(musicOn){getAudio();playMelody();musicTimer=window.setInterval(playMelody,390)}else{window.clearInterval(musicTimer);musicTimer=null}}
function show(id){["homeScreen","gameScreen","resultScreen"].forEach(x=>$(x).classList.toggle("hidden",x!==id))}
function startGame(key){currentGame=games[key];index=0;score=0;show("gameScreen");renderQuestion()}
function renderQuestion(){
 const q=currentGame.questions[index];answered=false;const card=$("gameScreen").querySelector(".question-card");card.classList.remove("pop");void card.offsetWidth;card.classList.add("pop");
 $("gameEyebrow").textContent=currentGame.eyebrow;$("gameTitle").textContent=currentGame.title;
 $("progress").textContent=`${index+1} / ${currentGame.questions.length}`;
 $("progressFill").style.width=((index+1)/currentGame.questions.length*100)+"%";
 $("questionEmoji").textContent=q.emoji;$("questionText").textContent=q.q;$("questionHint").textContent=q.hint;
 $("feedback").classList.add("hidden");$("nextBtn").classList.add("hidden");
 const area=$("answers");area.innerHTML="";
 q.answers.forEach((a)=>{const b=document.createElement("button");b.className="answer-btn";b.textContent=a;b.addEventListener("click",()=>choose(b,a,q.correct));area.appendChild(b)});
}
function choose(btn,value,correct){
 if(answered)return;answered=true;
 const ok=value===correct;
 if(ok){score++;stars++;localStorage.setItem("bk-stars",stars);$("starCount").textContent=stars;$("starsPill").classList.remove("bump");void $("starsPill").offsetWidth;$("starsPill").classList.add("bump");btn.classList.add("correct");$("feedback").textContent=["Barakalla! ⭐","Ajoyib! To‘g‘ri topding! 🎉","Zo‘r ish! 🌟"][Math.floor(Math.random()*3)];$("feedback").classList.remove("bad");sound(true)}
 else{btn.classList.add("wrong");$("feedback").textContent="Yana urinib ko‘ramiz! To‘g‘ri javob: "+correct+" 💛";$("feedback").classList.add("bad");sound(false)}
 document.querySelectorAll(".answer-btn").forEach(b=>{b.disabled=true;if(b.textContent===correct)b.classList.add("correct")});
 $("feedback").classList.remove("hidden");$("nextBtn").classList.remove("hidden");$("nextBtn").textContent=index===currentGame.questions.length-1?"Natijani ko‘rish ★":"Keyingisi ➜";
}
function next(){if(index<currentGame.questions.length-1){index++;renderQuestion()}else{show("resultScreen");$("earnedStars").textContent=score;$("resultText").textContent=`${currentGame.questions.length} ta savoldan ${score} tasiga to‘g‘ri javob berding. Yana mashq qilsak, yanada zo‘r bo‘lamiz!`}}
document.querySelectorAll("[data-game]").forEach(b=>b.addEventListener("click",()=>startGame(b.dataset.game)));
$("startBtn").addEventListener("click",()=>document.querySelector(".games-grid").scrollIntoView({behavior:"smooth",block:"center"}));
$("backBtn").addEventListener("click",()=>show("homeScreen"));$("nextBtn").addEventListener("click",next);
$("againBtn").addEventListener("click",()=>startGame(Object.keys(games).find(k=>games[k]===currentGame)));
$("homeBtn").addEventListener("click",()=>show("homeScreen"));
$("musicBtn").addEventListener("click",toggleMusic);
document.addEventListener("visibilitychange",()=>{if(document.hidden&&musicOn){window.clearInterval(musicTimer);musicTimer=null}else if(!document.hidden&&musicOn&&!musicTimer){getAudio();playMelody();musicTimer=window.setInterval(playMelody,390)}});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
