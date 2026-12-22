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
function sound(ok){try{const ctx=new (window.AudioContext||window.webkitAudioContext)();const o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);o.type="sine";o.frequency.value=ok?660:220;g.gain.setValueAtTime(.12,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.22);o.start();o.stop(ctx.currentTime+.23)}catch(e){}}
function show(id){["homeScreen","gameScreen","resultScreen"].forEach(x=>$(x).classList.toggle("hidden",x!==id))}
function startGame(key){currentGame=games[key];index=0;score=0;show("gameScreen");renderQuestion()}
function renderQuestion(){
 const q=currentGame.questions[index];answered=false;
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
 if(ok){score++;stars++;localStorage.setItem("bk-stars",stars);$("starCount").textContent=stars;btn.classList.add("correct");$("feedback").textContent=["Barakalla! ⭐","Ajoyib! To‘g‘ri topding! 🎉","Zo‘r ish! 🌟"][Math.floor(Math.random()*3)];$("feedback").classList.remove("bad");sound(true)}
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
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
