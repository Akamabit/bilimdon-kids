(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const screens = ["welcome", "character-select", "world"];
  const personas = [
    {id:"teacher",name:"Ustoz",role:"Ta’lim va ilm",icon:"📚",color:"#577d9b",bg:"#e4edf4",skin:"#d89e76",hair:"#49352b"},
    {id:"doctor",name:"Shifokor",role:"Salomatlik",icon:"🩺",color:"#5c9c88",bg:"#e3f1eb",skin:"#dba47d",hair:"#332a26"},
    {id:"artist",name:"San’atkor",role:"Ijod va dizayn",icon:"🎨",color:"#9c76a3",bg:"#f1e8f1",skin:"#c98969",hair:"#2e292f"},
    {id:"gardener",name:"Bog‘bon",role:"Tabiat va gullar",icon:"🌱",color:"#6b9256",bg:"#e8f1df",skin:"#c98f69",hair:"#4a3324"},
    {id:"musician",name:"Musiqachi",role:"Musiqa va san’at",icon:"🎼",color:"#b1844d",bg:"#f5eddf",skin:"#edc39b",hair:"#5a3424"},
    {id:"chef",name:"Oshpaz",role:"Taom va mehmondo‘stlik",icon:"🍵",color:"#ba755f",bg:"#f7e9e2",skin:"#d7a17e",hair:"#352925"},
    {id:"founder",name:"Tadbirkor",role:"Biznes va g‘oyalar",icon:"💼",color:"#6d7e9d",bg:"#e9edf5",skin:"#dba77f",hair:"#392c28"},
    {id:"developer",name:"Dasturchi",role:"Texnologiya",icon:"⌘",color:"#587f83",bg:"#e3eff0",skin:"#c98f70",hair:"#2a2428"}
  ];
  const guests = [
    {id:"aziza",name:"Aziza",role:"Ustoz",icon:"👩🏻‍🏫",color:"#a8789c",bg:"#f3e9f2",x:690,y:560,phase:1.2},
    {id:"samandar",name:"Samandar",role:"Musiqachi",icon:"🎼",color:"#a47c50",bg:"#f5eee2",x:1050,y:760,phase:2.7},
    {id:"kamol",name:"Kamol",role:"Dasturchi",icon:"⌘",color:"#5f8591",bg:"#e6f0f1",x:1390,y:580,phase:4.2},
    {id:"nilufar",name:"Nilufar",role:"San’atkor",icon:"🎨",color:"#a4779f",bg:"#f3e9f4",x:1570,y:900,phase:5.1},
    {id:"jasur",name:"Jasur",role:"Tadbirkor",icon:"💼",color:"#71849c",bg:"#e9eff5",x:420,y:820,phase:0.4},
    {id:"malika",name:"Malika",role:"Shifokor",icon:"🩺",color:"#689b88",bg:"#e8f2eb",x:1780,y:590,phase:3.4}
  ];
  const roleById = Object.fromEntries(personas.map(p => [p.id,p]));
  let selected = null, playerName = "Mehmon", activeChat = "global", privateTarget = "aziza";
  let mood = "🌱", audioOn = false, micStream = null, audio = null;
  const REALTIME_SERVER_URL = String(window.FAYZBOG_SERVER_URL || "");
  let socket = null, realtimeReady = false, lastNetworkMove = 0, activeVoiceRoom = null;
  const remotePlayers = new Map(), voicePeers = new Map();
  const keys = new Set(), touchKeys = new Set();
  const world = {w:2200,h:1400};
  const player = {x:1030,y:680,vx:0,vy:0,dir:0,walk:0};
  const camera = {x:0,y:0};
  let width=900,height=600,dpr=1,lastTime=0,backgroundCanvas=null,backgroundReady=false;
  let nearestGuest=null, toastTimer=0;
  const canvas=$("game-canvas"), ctx=canvas.getContext("2d");
  const mini=$("mini-map"), miniCtx=mini.getContext("2d");
  const imgBase="https://raw.githubusercontent.com/Tiddybub/2d-assets/main/nature/foliage-pack/PNG/Default%20size/";
  const assetNames=["foliagePack_001.png","foliagePack_002.png","foliagePack_003.png","foliagePack_004.png","foliagePack_005.png","foliagePack_006.png","foliagePack_007.png","foliagePack_008.png","foliagePack_009.png","foliagePack_010.png","foliagePack_011.png","foliagePack_018.png","foliagePack_019.png","foliagePack_020.png","foliagePack_021.png","foliagePack_027.png","foliagePack_028.png","foliagePack_030.png","foliagePack_036.png","foliagePack_037.png","foliagePack_038.png","foliagePack_041.png","foliagePack_049.png","foliagePack_050.png","foliagePack_062.png"];
  const art={};
  assetNames.forEach((name)=>{const im=new Image();im.crossOrigin="anonymous";im.src=imgBase+name;im.onload=()=>{if(backgroundCanvas)buildBackground()};art[name.replace(".png","")]=im;});
  const img=(name)=>art[name]&&art[name].complete&&art[name].naturalWidth?art[name]:null;

  function showScreen(id){screens.forEach(s=>$(s).classList.toggle("hidden",s!==id));}
  function renderPersonaCards(){
    const grid=$("persona-grid");grid.innerHTML="";
    personas.forEach(p=>{
      const b=document.createElement("button");b.type="button";b.className="persona-card"+(selected?.id===p.id?" selected":"");
      b.style.setProperty("--avatar-bg",p.bg);
      b.innerHTML='<span class="persona-visual">'+p.icon+'</span><span class="persona-copy"><b>'+p.name+'</b><small>'+p.role+'</small></span><span class="persona-check">'+(selected?.id===p.id?"✓":"")+'</span>';
      b.addEventListener("click",()=>{selected=p;renderPersonaCards();$("summary-avatar").textContent=p.icon;$("summary-role").textContent=p.name;$("enter-garden").disabled=false;});
      grid.appendChild(b);
    });
  }
  function startSelect(){if(!selected)selected=personas[3];renderPersonaCards();$("summary-avatar").textContent=selected.icon;$("summary-role").textContent=selected.name;$("enter-garden").disabled=false;showScreen("character-select");}
  function enterGarden(){
    playerName=($("player-name").value||"Mehmon").trim().slice(0,18)||"Mehmon";
    $("header-name").textContent=playerName;$("header-avatar").textContent=selected.icon;
    player.x=1030;player.y=680;showScreen("world");resizeCanvas();buildBackground();renderPeople();setChat("global");drawMiniMap();connectRealtime();
    showToast("Xush kelibsiz, "+playerName+"! Bog‘ bo‘ylab sayrni boshlang.");
    requestAnimationFrame(loop);
  }

  function seeded(n){let x=Math.sin(n*127.1+19.19)*43758.5453;return x-Math.floor(x);}
  function pathStroke(c,path,color,line){c.strokeStyle=color;c.lineWidth=line;c.lineCap="round";c.lineJoin="round";c.stroke(path);}
  function buildBackground(){
    backgroundCanvas=document.createElement("canvas");backgroundCanvas.width=world.w;backgroundCanvas.height=world.h;
    const c=backgroundCanvas.getContext("2d");
    c.fillStyle="#91b975";c.fillRect(0,0,world.w,world.h);
    // grass texture and soft meadow patches
    for(let i=0;i<8000;i++){const x=seeded(i+1)*world.w,y=seeded(i+9001)*world.h;const s=1+seeded(i+700)*3;c.fillStyle=i%3===0?"#a7ca83":"#7fae68";c.globalAlpha=.18+seeded(i+90)*.24;c.fillRect(x,y,s,s);}
    c.globalAlpha=1;
    for(let i=0;i<36;i++){const x=seeded(i+100)*world.w,y=seeded(i+500)*world.h;c.fillStyle=i%2?"#b6d18f":"#82ae6f";c.globalAlpha=.10;c.beginPath();c.ellipse(x,y,55+seeded(i+40)*100,25+seeded(i+70)*55,0,0,Math.PI*2);c.fill();}
    c.globalAlpha=1;
    // winding garden paths
    let p=new Path2D();p.moveTo(-70,1120);p.bezierCurveTo(260,990,240,760,550,745);p.bezierCurveTo(830,735,800,1040,1100,1000);p.bezierCurveTo(1390,965,1315,640,1640,635);p.bezierCurveTo(1890,620,1970,850,2290,770);
    pathStroke(c,p,"#b59c6d",86);pathStroke(c,p,"#d9c28e",76);pathStroke(c,p,"#e4d4aa",65);
    let p2=new Path2D();p2.moveTo(200,250);p2.bezierCurveTo(510,375,630,420,820,325);p2.bezierCurveTo(1000,230,1180,220,1380,300);
    pathStroke(c,p2,"#b79e70",62);pathStroke(c,p2,"#deca9b",52);
    let p3=new Path2D();p3.moveTo(730,-30);p3.bezierCurveTo(820,170,770,310,950,420);p3.bezierCurveTo(1080,505,1180,495,1280,610);
    pathStroke(c,p3,"#b79e70",56);pathStroke(c,p3,"#dfcc9f",46);
    // stepping stone details
    for(let i=0;i<180;i++){const x=seeded(i+300)*world.w,y=seeded(i+600)*world.h;c.fillStyle="#eee1bf";c.globalAlpha=.30;c.beginPath();c.ellipse(x,y,2+seeded(i+900)*3,1.5,0,0,Math.PI*2);c.fill();}
    c.globalAlpha=1;
    // lake with layered bank
    c.save();c.translate(1720,340);c.rotate(-.12);
    c.fillStyle="#789f62";c.beginPath();c.ellipse(0,0,355,230,0,0,Math.PI*2);c.fill();
    c.fillStyle="#d5bd86";c.beginPath();c.ellipse(-6,-4,335,213,0,0,Math.PI*2);c.fill();
    const water=c.createRadialGradient(-65,-70,20,0,0,335);water.addColorStop(0,"#9ad9d6");water.addColorStop(.5,"#68b8b8");water.addColorStop(1,"#4b9fa5");
    c.fillStyle=water;c.beginPath();c.ellipse(-10,-4,311,190,0,0,Math.PI*2);c.fill();
    c.strokeStyle="#c7ece0";c.lineWidth=3;c.globalAlpha=.5;
    for(let i=0;i<34;i++){const x=-250+seeded(i+5)*500,y=-140+seeded(i+33)*280;c.beginPath();c.ellipse(x,y,10+seeded(i+44)*22,2+seeded(i+88)*3,seeded(i+99),0,Math.PI*2);c.stroke();}
    c.restore();c.globalAlpha=1;
    // island and little bridge
    c.fillStyle="#7d9e5d";c.beginPath();c.ellipse(1730,330,58,25,-.2,0,Math.PI*2);c.fill();
    c.fillStyle="#d2b27e";c.fillRect(1480,334,115,18);c.fillStyle="#9a774d";c.fillRect(1480,330,115,5);c.fillRect(1480,350,115,5);
    for(let i=0;i<8;i++){c.fillRect(1490+i*14,327,4,28);}
    // central rose garden
    c.fillStyle="#6c985e";c.beginPath();c.arc(1040,725,135,0,Math.PI*2);c.fill();c.fillStyle="#dfcca2";c.beginPath();c.arc(1040,725,119,0,Math.PI*2);c.fill();c.fillStyle="#8bb778";c.beginPath();c.arc(1040,725,103,0,Math.PI*2);c.fill();
    c.strokeStyle="#d5e6bc";c.lineWidth=4;c.beginPath();c.arc(1040,725,89,0,Math.PI*2);c.stroke();
    // fountain
    c.fillStyle="#d9d4b8";c.beginPath();c.ellipse(1040,725,47,31,0,0,Math.PI*2);c.fill();c.fillStyle="#6ebfc0";c.beginPath();c.ellipse(1040,723,39,24,0,0,Math.PI*2);c.fill();c.fillStyle="#e7eee2";c.fillRect(1035,697,10,28);c.fillStyle="#8ad6d0";c.beginPath();c.arc(1040,696,7,0,Math.PI*2);c.fill();
    // pergola/pavilion
    c.fillStyle="#b98150";c.fillRect(360,300,185,92);c.fillStyle="#e2c28e";c.fillRect(373,311,159,70);
    c.fillStyle="#745239";c.fillRect(350,286,205,20);for(let i=0;i<7;i++)c.fillRect(365+i*28,282,6,112);
    c.fillStyle="#53785a";c.fillRect(344,275,218,13);
    // benches
    drawBench(c,760,580);drawBench(c,1250,895);drawBench(c,1850,800);drawBench(c,350,1040);drawBench(c,1910,225);
    // garden lamps
    [510,880,1195,1515,1920,670,1800].forEach((x,i)=>drawLamp(c,x,[530,930,520,980,1050,230,500][i]));
    // small decorative fences / flower beds
    drawFence(c,145,520,210,0);drawFence(c,1880,1010,250,0);drawFence(c,1300,140,170,0);
    for(let i=0;i<12;i++){const x=670+i*27,y=1260+Math.sin(i*.65)*14;c.fillStyle="#d47e98";c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();c.fillStyle="#f1c36e";c.beginPath();c.arc(x+2,y-2,2,0,Math.PI*2);c.fill();}
    // trees and flower groupings from CC0 foliage pack
    const treeNames=["foliagePack_004","foliagePack_005","foliagePack_006","foliagePack_007","foliagePack_008","foliagePack_009","foliagePack_010","foliagePack_011","foliagePack_027","foliagePack_028","foliagePack_036","foliagePack_037","foliagePack_038","foliagePack_041"];
    const fixedTrees=[
      [100,150,0],[280,180,2],[620,110,1],[930,130,0],[1210,120,3],[1510,70,1],[1960,150,2],[2110,470,0],
      [80,650,2],[255,870,1],[490,1110,0],[740,1190,3],[920,1100,1],[1190,1170,2],[1400,1080,0],[1580,1160,3],[1840,1110,2],[2110,1210,1],
      [1250,385,1],[1380,500,0],[2020,600,3],[2020,890,0],[250,420,3],[550,480,1]
    ];
    fixedTrees.forEach((t,i)=>{const im=img(treeNames[t[2]]);if(im){const s=(i%3===0?1.45:1.15);c.drawImage(im,t[0]-im.width*s/2,t[1]-im.height*s/2,im.width*s,im.height*s);}});
    // hedges and low plants
    const shrub=["foliagePack_049","foliagePack_050","foliagePack_051","foliagePack_052"];
    for(let i=0;i<54;i++){const x=seeded(i+2100)*world.w,y=seeded(i+2400)*world.h;if(Math.abs(x-1720)<340&&Math.abs(y-340)<210)continue;if((x>880&&x<1200)&&(y>590&&y<860))continue;const im=img(shrub[i%4]);if(im)c.drawImage(im,x,y,im.width*.65,im.height*.65);}
    const flowerNames=["foliagePack_001","foliagePack_002","foliagePack_003","foliagePack_062"];
    for(let i=0;i<240;i++){const x=seeded(i+4000)*world.w,y=seeded(i+5000)*world.h;if(Math.abs(x-1720)<345&&Math.abs(y-340)<225)continue;if((x>875&&x<1200)&&(y>570&&y<865))continue;const im=img(flowerNames[i%4]);if(im){const s=.42+seeded(i+7)*.24;c.drawImage(im,x,y,im.width*s,im.height*s);}}
    // small stones and moss near the water
    for(let i=0;i<65;i++){const a=seeded(i+15)*Math.PI*2;const r=335+seeded(i+19)*28;const x=1720+Math.cos(a)*r,y=340+Math.sin(a)*r*.64;c.fillStyle=i%2?"#b3aa88":"#d8c79c";c.beginPath();c.ellipse(x,y,4+seeded(i+88)*5,3,0,0,Math.PI*2);c.fill();}
    backgroundReady=true;
  }
  function drawBench(c,x,y){c.save();c.translate(x,y);c.fillStyle="#584b37";c.fillRect(-28,4,56,8);c.fillStyle="#9e7148";c.fillRect(-29,-5,58,9);c.fillRect(-24,-13,48,5);c.fillStyle="#6b4c34";c.fillRect(-22,12,4,13);c.fillRect(18,12,4,13);c.restore();}
  function drawLamp(c,x,y){c.fillStyle="#715b42";c.fillRect(x-2,y,4,44);c.fillStyle="#d6c58f";c.fillRect(x-9,y-10,18,13);c.fillStyle="#fff0b4";c.fillRect(x-5,y-7,10,7);c.fillStyle="#7c6846";c.fillRect(x-10,y+40,20,4);}
  function drawFence(c,x,y,w,rot){c.save();c.translate(x,y);c.rotate(rot);c.strokeStyle="#8e724d";c.lineWidth=7;c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.stroke();c.lineWidth=3;c.beginPath();c.moveTo(0,-13);c.lineTo(w,-13);c.stroke();for(let i=0;i<=w;i+=22){c.fillStyle="#b69362";c.fillRect(i-3,-18,6,37);}c.restore();}
  
  function resizeCanvas(){
    const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
    width=box.width;height=box.height;dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    backgroundCanvas=backgroundCanvas||document.createElement("canvas");buildBackground();
  }
  function drawPerson(c,x,y,p,dir=0,walk=0,isPlayer=false){
    const prof=roleById[p.id]||p;const skin=prof.skin||"#d39a77",hair=prof.hair||"#48332b",shirt=prof.color||"#648b68";
    const step=Math.sin(walk)*2.6, bob=Math.abs(Math.sin(walk))*.8;
    c.save();c.translate(Math.round(x),Math.round(y));
    c.fillStyle="#27462b3a";c.beginPath();c.ellipse(0,17,13,5,0,0,Math.PI*2);c.fill();
    // legs and shoes
    c.fillStyle="#4a5844";c.fillRect(-6,7+step,5,12);c.fillRect(2,7-step,5,12);
    c.fillStyle="#4b3e35";c.fillRect(-7,17+step,7,4);c.fillRect(2,17-step,7,4);
    // body
    c.fillStyle=shirt;c.fillRect(-9,-7-bob,18,17);c.fillRect(-12,-5-bob,4,11);c.fillRect(8,-5-bob,4,11);
    c.fillStyle="#f0e7d7";c.fillRect(-2,-5-bob,4,10);
    // head
    c.fillStyle=skin;c.fillRect(-7,-21-bob,14,14);c.fillRect(-9,-18-bob,3,7);c.fillRect(6,-18-bob,3,7);
    c.fillStyle=hair;c.fillRect(-8,-24-bob,16,5);c.fillRect(-8,-21-bob,4,7);c.fillRect(4,-21-bob,4,5);
    c.fillStyle="#332d27";c.fillRect(-4,-16-bob,2,2);c.fillRect(3,-16-bob,2,2);
    c.fillStyle="#f9f3df";c.fillRect(-2,-11-bob,5,1);
    // collar/badge by persona
    if(prof.id==="doctor"){c.strokeStyle="#f8fff8";c.lineWidth=2;c.beginPath();c.moveTo(-4,-5);c.lineTo(0,2);c.lineTo(4,-5);c.stroke();c.fillStyle="#fff";c.fillRect(5,-3,2,5);}
    else if(prof.id==="teacher"){c.fillStyle="#f1d28e";c.fillRect(4,-3,3,4);}
    else if(prof.id==="gardener"){c.fillStyle="#5b7b42";c.fillRect(-7,-25,14,3);c.fillStyle="#d8b55c";c.fillRect(-2,-29,4,5);}
    else if(prof.id==="artist"){c.fillStyle="#e7b2d6";c.fillRect(-7,-4,3,3);c.fillStyle="#f4d99c";c.fillRect(4,-4,3,3);}
    else if(prof.id==="musician"){c.fillStyle="#e8cd7a";c.fillRect(-3,-27,6,2);}
    else if(prof.id==="chef"){c.fillStyle="#fffdf1";c.fillRect(-7,-29,14,5);c.fillRect(-5,-32,10,5);}
    else if(prof.id==="founder"){c.fillStyle="#e5d4a9";c.fillRect(-6,-5,12,3);}
    else if(prof.id==="developer"){c.fillStyle="#9cd7d7";c.fillRect(-5,-28,10,3);}
    if(isPlayer){c.strokeStyle="#fff5d6";c.lineWidth=2;c.strokeRect(-11,-26,22,48);}
    c.restore();
    // name tag
    c.save();c.font="700 10px DM Sans, sans-serif";const label=p.name||"Mehmon",w2=c.measureText(label).width+18;
    c.fillStyle="#183b2ddf";roundRect(c,x-w2/2,y-48,w2,19,7);c.fill();c.fillStyle="#f7fbf2";c.textAlign="center";c.fillText(label,x,y-35);
    if(isPlayer){c.fillStyle="#edcf85";c.beginPath();c.arc(x-w2/2+8,y-38,2.3,0,Math.PI*2);c.fill();}
    c.restore();
  }
  function roundRect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
  const birds=Array.from({length:7},(_,i)=>({x:seeded(i+44)*world.w,y:100+seeded(i+84)*280,spd:12+seeded(i+12)*17,phase:i*.9}));
  const butterflies=Array.from({length:13},(_,i)=>({x:seeded(i+120)*world.w,y:seeded(i+190)*world.h,phase:i*.7,color:["#f4d377","#eea3b3","#c1a4df"][i%3]}));
  function drawWorld(time,dt){
    if(!backgroundReady)buildBackground();
    ctx.clearRect(0,0,width,height);
    const targetX=Math.max(0,Math.min(world.w-width,player.x-width/2));const targetY=Math.max(0,Math.min(world.h-height,player.y-height/2));
    camera.x+=(targetX-camera.x)*Math.min(1,dt*4);camera.y+=(targetY-camera.y)*Math.min(1,dt*4);
    ctx.save();ctx.translate(-Math.round(camera.x),-Math.round(camera.y));
    if(backgroundCanvas)ctx.drawImage(backgroundCanvas,0,0);
    // water sparkles
    for(let i=0;i<18;i++){const x=1460+((i*53+time*.014)%510),y=230+((i*37)%220);ctx.strokeStyle="#e5fff2a0";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+6+Math.sin(time*.001+i)*3,y);ctx.stroke();}
    // butterflies
    butterflies.forEach(b=>{const x=b.x+Math.sin(time*.0005+b.phase)*17,y=b.y+Math.cos(time*.0007+b.phase)*13;ctx.fillStyle=b.color;ctx.globalAlpha=.8;ctx.fillRect(x,y,3,3);ctx.fillRect(x+4,y-2,3,3);ctx.fillStyle="#4b5943";ctx.fillRect(x+3,y-1,2,5);ctx.globalAlpha=1;});
    // bird silhouettes in the upper part
    birds.forEach(b=>{const x=(b.x+time*.012*b.spd)%world.w,y=b.y+Math.sin(time*.001+b.phase)*9;ctx.strokeStyle="#f3f8e4";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-5,y);ctx.quadraticCurveTo(x-2,y-4,x,y);ctx.quadraticCurveTo(x+3,y-4,x+6,y);ctx.stroke();});
    // wandering visitors
    const now=realtimeReady?Array.from(remotePlayers.values()).map(g=>({...g,drawX:g.x,drawY:g.y})):guests.map(g=>{const a=time*.00022+g.phase;return {...g,drawX:g.x+Math.sin(a)*31,drawY:g.y+Math.cos(a*.8)*20,walking:Math.abs(Math.sin(a))>0.15};});
    now.forEach(g=>drawPerson(ctx,g.drawX??g.x,g.drawY??g.y,g,0,g.walking?time*.008:0,false));
    const p=selected||personas[3];drawPerson(ctx,player.x,player.y,{...p,name:playerName},player.dir,player.walk,true);
    ctx.restore();
    drawMiniMap();
    nearestGuest=guests.map(g=>({g,d:Math.hypot((g.x-player.x),(g.y-player.y))})).sort((a,b)=>a.d-b.d)[0];
    const hint=$("interaction-hint");if(nearestGuest&&nearestGuest.d<100){hint.classList.add("visible");hint.querySelector("span").textContent="F";}else hint.classList.remove("visible");
  }
  function drawMiniMap(){
    if(!miniCtx)return;const c=miniCtx;c.clearRect(0,0,mini.width,mini.height);c.fillStyle="#8ab16e";c.fillRect(0,0,mini.width,mini.height);
    c.fillStyle="#d8c18c";c.beginPath();c.moveTo(0,82);c.quadraticCurveTo(34,54,65,60);c.quadraticCurveTo(100,64,150,32);c.lineWidth=8;c.strokeStyle="#dfcc9f";c.stroke();
    c.fillStyle="#65b5b7";c.beginPath();c.ellipse(114,27,26,17,-.1,0,Math.PI*2);c.fill();
    guests.forEach(g=>{c.fillStyle="#528ac0";c.beginPath();c.arc(g.x/world.w*mini.width,g.y/world.h*mini.height,2,0,Math.PI*2);c.fill();});
    c.fillStyle="#e38d5f";c.beginPath();c.arc(player.x/world.w*mini.width,player.y/world.h*mini.height,3.5,0,Math.PI*2);c.fill();
    c.strokeStyle="#fff";c.lineWidth=1;c.stroke();
  }
  function loop(time){
    const dt=Math.min(.04,(time-lastTime)/1000||.016);lastTime=time;
    if(!$("world").classList.contains("hidden")){
      const left=keys.has("ArrowLeft")||keys.has("a")||touchKeys.has("left"),right=keys.has("ArrowRight")||keys.has("d")||touchKeys.has("right"),up=keys.has("ArrowUp")||keys.has("w")||touchKeys.has("up"),down=keys.has("ArrowDown")||keys.has("s")||touchKeys.has("down");
      let dx=(right?1:0)-(left?1:0),dy=(down?1:0)-(up?1:0);
      if(dx||dy){const len=Math.hypot(dx,dy);dx/=len;dy/=len;player.vx=dx*185;player.vy=dy*185;player.walk+=dt*10;player.dir=Math.atan2(dy,dx);}else{player.vx*=.78;player.vy*=.78;player.walk*=.92;}
      const nx=player.x+player.vx*dt,ny=player.y+player.vy*dt;
      if(nx>35&&nx<world.w-35&&!inPond(nx,player.y))player.x=nx;
      if(ny>40&&ny<world.h-40&&!inPond(player.x,ny))player.y=ny;
      if(realtimeReady&&socket&&time-lastNetworkMove>120){socket.emit("player:move",{x:player.x,y:player.y,dir:player.dir});lastNetworkMove=time;}
      drawWorld(time,dt);
    }
    requestAnimationFrame(loop);
  }
  function inPond(x,y){const dx=(x-1710)/320,dy=(y-340)/195;return dx*dx+dy*dy<.92;}
  function renderPeople(){
    const box=$("people-list");box.innerHTML="";
    const entries=realtimeReady?Array.from(remotePlayers.values()):guests;
    entries.forEach(g=>{
      const row=document.createElement("button");row.className="person-row";row.type="button";
      row.style.border=0;row.style.background="transparent";row.style.padding=0;row.style.textAlign="left";
      const p=personas.find(q=>q.name===g.role)||{bg:g.bg||"#e9f0e5",icon:g.icon||"🌿"};
      row.innerHTML='<span class="person-avatar" style="--avatar-bg:'+p.bg+'">'+(g.icon||p.icon)+'</span><span class="person-info"><b>'+escapeHtml(g.name)+'</b><small>'+escapeHtml(g.role||"Mehmon")+'</small></span><i class="person-online"></i>';
      row.addEventListener("click",()=>openPrivate(g.id));box.appendChild(row);
    });
    $("people-count").textContent=realtimeReady?entries.length+" online":"6 mehmon · demo";
  }

  const defaultMessages=[
    {room:"global",name:"Fayzbog‘",text:"Xush kelibsiz! Bu yerda muloyim va samimiy suhbatlar bo‘lsin.",system:true,time:"hozir"},
    {room:"global",name:"Aziza",text:"Bugun bog‘ juda sokin ekan. Shu yerda biroz sayr qilaman 🌸",id:"aziza",time:"hozir"},
    {room:"global",name:"Samandar",text:"Favvora yonidagi o‘rindiqlar juda yoqdi.",id:"samandar",time:"hozir"},
    {room:"nearby",name:"Kamol",text:"Assalomu alaykum! Yangi mehmonmisiz?",id:"kamol",time:"hozir"},
    {room:"private",target:"aziza",name:"Aziza",text:"Salom! Fayzbog‘ga xush kelibsiz.",id:"aziza",time:"hozir"}
  ];
  let messages=loadMessages();
  function loadMessages(){try{const m=JSON.parse(localStorage.getItem("fayzbog.messages")||"null");return Array.isArray(m)?m:defaultMessages.slice();}catch(_){return defaultMessages.slice();}}
  function saveMessages(){try{localStorage.setItem("fayzbog.messages",JSON.stringify(messages.slice(-100)));}catch(_){}}
  function setChat(room){activeChat=room;document.querySelectorAll(".chat-tab").forEach(b=>b.classList.toggle("active",b.dataset.chat===room));$("chat-title").textContent=room==="global"?"Umumiy suhbat":room==="nearby"?"Yaqin atrof":"Shaxsiy suhbat";$("chat-subtitle").textContent=room==="global"?"Bog‘dagi hamma uchun":room==="nearby"?"Sizga yaqin mehmonlar":"Tanlangan inson bilan";renderChat();}
  function renderChat(){
    const thread=$("chat-thread");thread.innerHTML="";
    let list=messages.filter(m=>m.room===activeChat&&(activeChat!=="private"||m.target===privateTarget));
    if(!list.length){const p=document.createElement("div");p.className="modal-copy";p.textContent="Bu suhbat hali boshlanmadi. Birinchi xabarni siz yozing.";thread.appendChild(p);}
    list.slice(-24).forEach(m=>{const el=document.createElement("div");el.className="chat-message"+(m.mine?" mine":"");const meta=document.createElement("div");meta.className="chat-meta";const n=document.createElement("b");n.textContent=m.name||"Mehmon";const t=document.createElement("span");t.textContent=m.time||"hozir";meta.append(n,t);const bubble=document.createElement("div");bubble.className="chat-bubble";bubble.textContent=m.text;el.append(meta,bubble);thread.appendChild(el);});
    thread.scrollTop=thread.scrollHeight;
  }
  function openPrivate(id){privateTarget=id;setChat("private");const guest=guests.find(g=>g.id===id);showToast((guest?.name||"Mehmon")+" bilan shaxsiy suhbat ochildi. (Sinov rejimi)");}
  function sendMessage(text){
    const clean=text.trim().slice(0,220);if(!clean)return;
    $("chat-input").value="";
    if(realtimeReady&&socket){
      socket.emit("chat:send",{room:activeChat,text:clean,target:activeChat==="private"?privateTarget:undefined});
      return;
    }
    const msg={room:activeChat,name:playerName,text:clean,mine:true,time:new Date().toLocaleTimeString("uz-UZ",{hour:"2-digit",minute:"2-digit"})};
    if(activeChat==="private")msg.target=privateTarget;
    messages.push(msg);saveMessages();renderChat();
    if(activeChat!=="private"){
      const guest=guests[Math.floor(Math.random()*guests.length)];
      setTimeout(()=>{
        messages.push({room:activeChat,name:guest.name,id:guest.id,text:["Qanday go‘zal joy! 🌿","Siz bilan tanishganimdan xursandman.","Bu yerda vaqt juda yoqimli o‘tadi."][Math.floor(Math.random()*3)],time:"hozir"});
        saveMessages();if(activeChat!=="private")renderChat();
      },900+Math.random()*900);
    }
  }

  function connectRealtime(){
    if(!REALTIME_SERVER_URL){$("people-count").textContent="6 mehmon · demo";return;}
    const script=document.createElement("script");
    script.src=REALTIME_SERVER_URL+"/socket.io/socket.io.js";
    script.onload=()=>{
      if(!window.io){showToast("Online xizmat kutubxonasi yuklanmadi.");return;}
      socket=window.io(REALTIME_SERVER_URL,{transports:["websocket","polling"],reconnection:true});
      socket.on("connect",()=>{
        realtimeReady=true;
        $("local-status").innerHTML='<span class="pulse-dot"></span><span>Online</span>';
        messages=[];saveMessages();renderPeople();
        socket.emit("garden:join",{name:playerName,role:selected.name,icon:selected.icon,color:selected.color,x:player.x,y:player.y},ack=>{
          if(!ack||!ack.ok){showToast("Bog‘ga ulanishda xatolik.");return;}
        });
        showToast("Fayzbog‘ serveriga ulandingiz.");
      });
      socket.on("disconnect",()=>{
        realtimeReady=false;remotePlayers.clear();renderPeople();
        $("local-status").innerHTML='<span class="pulse-dot"></span><span>Aloqa uzildi</span>';
        showToast("Online aloqa uzildi. Qayta ulanish kutilmoqda.");
      });
      socket.on("garden:players",list=>{
        remotePlayers.clear();(list||[]).forEach(p=>remotePlayers.set(p.id,p));renderPeople();
      });
      socket.on("garden:player-joined",p=>{remotePlayers.set(p.id,p);renderPeople();});
      socket.on("player:moved",p=>{
        const old=remotePlayers.get(p.id);
        if(old){old.x=p.x;old.y=p.y;old.dir=p.dir;}
      });
      socket.on("garden:player-left",p=>{remotePlayers.delete(p.id);renderPeople();});
      socket.on("chat:message",m=>{
        if(!m)return;
        messages.push({...m,mine:!!m.mine,target:m.target||undefined});
        saveMessages();
        if(m.room===activeChat&&(m.room!=="private"||m.target===privateTarget))renderChat();
        if(m.room==="private"&&m.target!==privateTarget)$("message-indicator").style.display="block";
      });
      socket.on("voice:peer-joined",async p=>{try{await makeVoiceOffer(p.id);}catch(e){console.warn(e);}});
      socket.on("voice:peer-left",p=>{
        const pc=voicePeers.get(p.id);if(pc)pc.close();voicePeers.delete(p.id);
        const audioEl=document.getElementById("voice-audio-"+p.id);if(audioEl)audioEl.remove();
      });
      socket.on("voice:signal",async data=>{try{await handleVoiceSignal(data);}catch(e){console.warn("Voice signal error",e);}});
    };
    script.onerror=()=>showToast("Online server manzili noto‘g‘ri yoki xizmat ishga tushmagan.");
    document.head.appendChild(script);
  }

  function voicePeer(id){
    let pc=voicePeers.get(id);if(pc)return pc;
    pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
    if(micStream)micStream.getTracks().forEach(track=>pc.addTrack(track,micStream));
    pc.onicecandidate=e=>{
      if(e.candidate&&socket)socket.emit("voice:signal",{to:id,signal:{candidate:e.candidate}});
    };
    pc.ontrack=e=>{
      let audioEl=document.getElementById("voice-audio-"+id);
      if(!audioEl){audioEl=document.createElement("audio");audioEl.id="voice-audio-"+id;audioEl.autoplay=true;audioEl.playsInline=true;document.body.appendChild(audioEl);}
      audioEl.srcObject=e.streams[0];audioEl.play().catch(()=>{});
    };
    voicePeers.set(id,pc);return pc;
  }
  async function makeVoiceOffer(id){
    if(!micStream||!socket)return;
    const pc=voicePeer(id),offer=await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit("voice:signal",{to:id,signal:{description:pc.localDescription}});
  }
  async function handleVoiceSignal(data){
    if(!data||!data.from||!data.signal)return;
    const pc=voicePeer(data.from),signal=data.signal;
    if(signal.description){
      await pc.setRemoteDescription(signal.description);
      if(signal.description.type==="offer"){
        const answer=await pc.createAnswer();await pc.setLocalDescription(answer);
        socket.emit("voice:signal",{to:data.from,signal:{description:pc.localDescription}});
      }
    }else if(signal.candidate){
      try{await pc.addIceCandidate(signal.candidate);}catch(e){console.warn(e);}
    }
  }
  async function joinVoiceRoom(room){
    if(!realtimeReady||!socket){showToast("Ovozli xona uchun avval online serverga ulanish kerak.");return;}
    if(!navigator.mediaDevices?.getUserMedia){showToast("Bu brauzer mikrofonni qo‘llamaydi.");return;}
    try{
      if(micStream)micStream.getTracks().forEach(t=>t.stop());
      micStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      activeVoiceRoom=room;socket.emit("voice:join",room);
      $("mic-status").textContent="Mikrofon faol. Ovozli xonaga ulandingiz.";
      $("voice-room-state").textContent="Ulangan xona: "+(room==="lake"?"Ko‘l bo‘yi":room==="rose"?"Atirgul bog‘i":"Markaziy favvora");
      showToast("Ovozli suhbat xonasiga qo‘shildingiz.");
    }catch(e){$("mic-status").textContent="Mikrofon ruxsati berilmadi yoki qurilma topilmadi.";}
  }
  function leaveVoiceRoom(){
    if(socket)socket.emit("voice:leave");
    voicePeers.forEach(pc=>pc.close());voicePeers.clear();
    document.querySelectorAll("audio[id^='voice-audio-']").forEach(a=>a.remove());
    if(micStream)micStream.getTracks().forEach(t=>t.stop());
    micStream=null;activeVoiceRoom=null;
    if($("mic-status"))$("mic-status").textContent="Ovozli xona tark etildi.";
    showToast("Ovozli xona tark etildi.");
  }

  function showToast(text){const el=$("toast");el.textContent=text;el.classList.remove("hidden");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.add("hidden"),2700);}
  function showModal(html){$("modal-content").innerHTML=html;$("modal-backdrop").classList.remove("hidden");}
  function hideModal(){$("modal-backdrop").classList.add("hidden");$("modal-content").innerHTML="";}
  function openVoice(){
    const statusText=realtimeReady?"Online ovozli xona. Mikrofon ruxsatini bering va xonani tanlang.":"Server ulanmagan. Hozircha ovozli aloqa ishlamaydi.";
    showModal('<div class="section-kicker">OVOZLI SUHBAT</div><h3 class="modal-title">Bog‘dagi ovozli xonalar</h3><p class="modal-copy">Xonaga kirgan mehmonlar WebRTC orqali bir-birini eshitishi mumkin. Mikrofon ruxsati talab qilinadi.</p><div class="voice-room-list"><button class="voice-room" data-room="center"><span>🌳</span><span><b>Markaziy favvora</b><small>Erkin suhbat xonasi</small></span></button><button class="voice-room" data-room="lake"><span>🦆</span><span><b>Ko‘l bo‘yi</b><small>Sokin suhbat xonasi</small></span></button><button class="voice-room" data-room="rose"><span>🌹</span><span><b>Atirgul bog‘i</b><small>Yangi tanishuvlar</small></span></button></div><div class="modal-note" id="mic-status">'+statusText+'</div><div id="voice-room-state" class="modal-note">Hozircha xonaga ulanmagansiz.</div><div class="modal-actions"><button class="btn-primary" id="mic-stop">Mikrofonni o‘chirish</button><button class="back-link" id="mic-leave">Xonadan chiqish</button></div>');
    document.querySelectorAll("[data-room]").forEach(b=>b.addEventListener("click",()=>joinVoiceRoom(b.dataset.room)));
    $("mic-stop").addEventListener("click",()=>{
      if(micStream)micStream.getAudioTracks().forEach(t=>t.enabled=false);
      $("mic-status").textContent="Mikrofon vaqtincha o‘chirildi.";
    });
    $("mic-leave").addEventListener("click",leaveVoiceRoom);
  }
  function openPeople(){showModal('<div class="section-kicker">BOG‘ DAGILAR</div><h3 class="modal-title">Yangi tanishuvlar</h3><p class="modal-copy">Quyidagi personajlar sinov muhitidagi namuna mehmonlar. Ularning ustiga bosib, shaxsiy suhbat oynasini oching.</p><div class="modal-people">'+guests.map(g=>'<button class="modal-person" data-person="'+g.id+'"><span class="person-avatar" style="--avatar-bg:'+g.bg+'">'+g.icon+'</span><span><b>'+g.name+'</b><small>'+g.role+'</small></span></button>').join("")+'</div>');
    document.querySelectorAll("[data-person]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.person;hideModal();openPrivate(id);}));
  }
  function openProfile(){showModal('<div class="section-kicker">SIZNING PROFILINGIZ</div><h3 class="modal-title">'+escapeHtml(playerName)+'</h3><div class="modal-person" style="margin:14px 0"><span class="person-avatar" style="--avatar-bg:'+selected.bg+'">'+selected.icon+'</span><span><b>'+selected.name+'</b><small>'+selected.role+'</small></span></div><p class="modal-copy">Fayzbog‘dagi obrazingiz shu qurilmada saqlanadi. Bu birinchi prototipda profil serverga ulanmagan.</p><div class="modal-actions"><button id="change-persona" class="btn-primary">Personajni almashtirish</button></div>');$("change-persona").addEventListener("click",()=>{hideModal();$("player-name").value=playerName;startSelect();});}
  function escapeHtml(t){return String(t).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
  function playMusic(){if(!audio){audio=new Audio("https://raw.githubusercontent.com/uncle-sheepsky/duru-ai-cc0-bgm/main/mp3/duru-roomscene-lofi.mp3");audio.loop=true;audio.volume=.24;}if(audioOn){audio.pause();audioOn=false;$("sound-toggle").textContent="♫";showToast("Musiqa o‘chirildi.");}else{audio.play().then(()=>{audioOn=true;$("sound-toggle").textContent="♫̸";showToast("Fon musiqasi yoqildi.");}).catch(()=>showToast("Musiqani ishga tushirishga ruxsat berilmadi."));}}
  function showHelp(){showModal('<div class="section-kicker">YORDAM</div><h3 class="modal-title">Fayzbog‘da sayr qilish</h3><p class="modal-copy">WASD yoki yo‘nalish tugmalari bilan yuring. Yaqin atrofdagi mehmon yoniga borsangiz, F tugmasi bilan shaxsiy suhbatni ochishingiz mumkin. O‘ng tomondagi panelda umumiy, yaqin va shaxsiy yozishmalar joylashgan.</p><div class="modal-note"><b>Sinov versiyasi:</b> hozir bog‘ manzarasi, yurish, personaj tanlash va lokal suhbat interfeysi ishlaydi. Haqiqiy ko‘p foydalanuvchili online chat, shaxsiy xabarlarni server orqali yetkazish va ovozli suhbat uchun multiplayer serveri hali ulanmagan.</div>');}
  function setMood(m){mood=m;showToast("Kayfiyat belgisi: "+m+"  (profilingizda ko‘rinadi)");}
  function interact(){if(nearestGuest&&nearestGuest.d<110)openPrivate(nearestGuest.g.id);else showToast("Suhbat uchun bog‘dagi boshqa mehmon yoniga yaqinlashing.");}
  function setupEvents(){
    $("choose-start").addEventListener("click",startSelect);$("back-welcome").addEventListener("click",()=>showScreen("welcome"));$("enter-garden").addEventListener("click",enterGarden);
    $("chat-form").addEventListener("submit",e=>{e.preventDefault();sendMessage($("chat-input").value);});
    document.querySelectorAll(".chat-tab").forEach(b=>b.addEventListener("click",()=>setChat(b.dataset.chat)));
    $("voice-open").addEventListener("click",openVoice);$("sound-toggle").addEventListener("click",playMusic);$("profile-open").addEventListener("click",openProfile);$("help-button").addEventListener("click",showHelp);
    $("modal-close").addEventListener("click",hideModal);$("modal-backdrop").addEventListener("click",e=>{if(e.target===$("modal-backdrop"))hideModal();});
    document.querySelectorAll(".rail-button[data-panel],.see-all,.subtle-icon").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.panel==="people")openPeople();else if(b.dataset.panel==="messages"){$("chat-input").focus();showToast("Xabarlar paneli ochiq.");}else if(b.dataset.panel==="emotes")showToast("Kayfiyat belgilaridan foydalaning.");else showToast("Sayr uchun WASD tugmalaridan foydalaning.");}));
    document.querySelectorAll("[data-mood]").forEach(b=>b.addEventListener("click",()=>setMood(b.dataset.mood)));
    document.querySelectorAll(".mobile-pad [data-move]").forEach(b=>{
      const k=b.dataset.move;const start=e=>{e.preventDefault();touchKeys.add(k);};const stop=e=>{e.preventDefault();touchKeys.delete(k);};
      b.addEventListener("pointerdown",start);b.addEventListener("pointerup",stop);b.addEventListener("pointerleave",stop);b.addEventListener("pointercancel",stop);
    });
    window.addEventListener("keydown",e=>{const k=e.key.toLowerCase();if(k==="escape"){hideModal();return;}const target=e.target;if(target&&(target.tagName==="INPUT"||target.tagName==="TEXTAREA"||target.isContentEditable))return;if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k))e.preventDefault();keys.add(k);if(k==="f"||k==="e")interact();});
    window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));window.addEventListener("blur",()=>{keys.clear();touchKeys.clear();});
    window.addEventListener("resize",resizeCanvas);
  }
  function init(){renderPersonaCards();setupEvents();$("enter-garden").disabled=true;}
  init();
})();