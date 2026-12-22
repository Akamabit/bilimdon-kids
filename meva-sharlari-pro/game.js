(() => {
"use strict";
const W = 720, H = 1280;
const FRUITS = [
  { key:"apple", color:0xf0445f, pitch:1.0, name:"Olma" },
  { key:"orange", color:0xff9636, pitch:1.18, name:"Apelsin" },
  { key:"strawberry", color:0xf3487b, pitch:1.32, name:"Qulupnay" },
  { key:"pear", color:0x8ecb48, pitch:.92, name:"Nok" },
  { key:"lemon", color:0xf4cf35, pitch:1.12, name:"Limon" }
];
const BALLOON_TINTS = [0xff6999,0xffc34d,0x63d7ec,0xa88af1,0x7bd66c,0xff9560,0xf17ec2,0x75b9ff];
let audio = null, fxBus = null, musicBus = null;
let soundEnabled = true, musicEnabled = true, musicTimer = null, musicStep = 0;
const musicNotes = [523.25,659.25,783.99,659.25,587.33,698.46,880,698.46,523.25,587.33,698.46,783.99,659.25,587.33,523.25,440];

function setupAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audio) {
    audio = new Ctx();
    fxBus = audio.createGain();
    musicBus = audio.createGain();
    fxBus.gain.value = soundEnabled ? .78 : 0;
    musicBus.gain.value = musicEnabled ? .2 : 0;
    fxBus.connect(audio.destination);
    musicBus.connect(audio.destination);
  }
  if (audio.state === "suspended") audio.resume();
  if (musicEnabled) startMusic();
  return audio;
}
function playTone(freq, duration, volume, wave, bus, endFreq, delay) {
  const a = setupAudio();
  if (!a) return;
  const osc = a.createOscillator(), gain = a.createGain();
  const t = a.currentTime + (delay || 0);
  osc.type = wave || "sine";
  osc.frequency.setValueAtTime(Math.max(35, freq), t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(35, endFreq), t + duration);
  gain.gain.setValueAtTime(.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume || .03), t + .02);
  gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
  osc.connect(gain);
  gain.connect(bus === "music" ? musicBus : fxBus);
  osc.start(t);
  osc.stop(t + duration + .03);
}
function startMusic() {
  if (!audio || !musicEnabled || musicTimer) return;
  musicTimer = window.setInterval(() => {
    if (!audio || !musicEnabled) return;
    const note = musicNotes[musicStep % musicNotes.length];
    musicStep++;
    playTone(note, .34, .026, "sine", "music");
    if (musicStep % 2 === 0) playTone(note * 1.5, .16, .008, "triangle", "music", null, .04);
    if (musicStep % 4 === 0) playTone(note / 2, .48, .014, "triangle", "music", null, .02);
  }, 390);
}
function stopMusic() {
  if (musicTimer) window.clearInterval(musicTimer);
  musicTimer = null;
}
function popSound() {
  if (!soundEnabled) return;
  playTone(250,.15,.07,"sine","fx",85);
  playTone(810,.11,.035,"triangle","fx",430,.02);
  const a = setupAudio();
  if (!a) return;
  const length = Math.floor(a.sampleRate * .13);
  const buffer = a.createBuffer(1,length,a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i=0;i<length;i++) data[i] = (Math.random()*2-1) * (1-i/length);
  const src = a.createBufferSource(), filter = a.createBiquadFilter(), gain = a.createGain();
  src.buffer = buffer; filter.type = "highpass"; filter.frequency.value = 520; gain.gain.value = .08;
  src.connect(filter); filter.connect(gain); gain.connect(fxBus); src.start();
}
function fruitVoice(fruit) {
  if (!soundEnabled) return;
  const base = 340 * fruit.pitch;
  playTone(base,.22,.045,"sawtooth","fx",base*1.7);
  playTone(base*2.05,.19,.016,"square","fx",base*2.55,.045);
}
function chirp(pitch) {
  if (!soundEnabled) return;
  playTone(1180*pitch,.09,.02,"sine","fx",1780*pitch);
  playTone(1620*pitch,.11,.016,"sine","fx",1120*pitch,.12);
}
function launchSound() {
  if (!soundEnabled) return;
  playTone(240,.16,.035,"triangle","fx",120);
  playTone(480,.09,.014,"sine","fx",780,.025);
}

class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");
    this.balloons = [];
    this.shots = [];
    this.birds = [];
    this.clouds = [];
    this.particles = [];
    this.score = 0;
    this.birdCount = 0;
    this.fruitIndex = 0;
    this.dragPoint = null;
    this.pointerId = null;
    this.fruitLoaded = true;
    this.anchor = {x: W/2, y: 1035};
    this.spawnClock = .55;
  }

  preload() {
    this.load.image("sky","assets/sky.svg");
    this.load.image("cloud","assets/cloud.svg");
    this.load.image("balloon","assets/balloon.svg");
    this.load.image("apple","assets/apple.svg");
    this.load.image("orange","assets/orange.svg");
    this.load.image("strawberry","assets/strawberry.svg");
    this.load.image("pear","assets/pear.svg");
    this.load.image("lemon","assets/lemon.svg");
    this.load.image("bird","assets/bird.svg");
  }

  create() {
    this.add.image(W/2,H/2,"sky").setDisplaySize(W,H).setDepth(-20);
    this.createClouds();
    this.balloonLayer = this.add.container(0,0).setDepth(1);
    this.shotLayer = this.add.container(0,0).setDepth(4);
    this.birdLayer = this.add.container(0,0).setDepth(6);
    this.fxLayer = this.add.container(0,0).setDepth(8);
    this.slingBack = this.add.graphics().setDepth(2);
    this.slingFront = this.add.graphics().setDepth(5);
    this.createSlingshot();
    this.loadedFruit = this.add.image(this.anchor.x,this.anchor.y,"apple").setDisplaySize(98,98).setDepth(5);
    this.loadedFruit.setInteractive({useHandCursor:false});
    this.createBalloonField();
    this.bindInput();
    this.createAmbientSparkles();
    this.add.text(W/2,1184,"TORTING  •  MO‘LJALLANG  •  OTING",{fontFamily:"Nunito",fontSize:"16px",fontStyle:"900",color:"#39779b",stroke:"#ffffff",strokeThickness:5}).setOrigin(.5).setAlpha(.82).setDepth(12);
    window.addEventListener("pointerdown", this.unlockAudio, {once:true,passive:true});
    this.events.once("shutdown",()=>window.removeEventListener("pointerdown",this.unlockAudio));
    this.refreshHUD();
  }

  unlockAudio = () => {
    setupAudio();
    const note = document.getElementById("instruction");
    if (note) note.classList.add("hide");
  };

  createClouds() {
    for (let i=0;i<7;i++) {
      const cloud = this.add.image(Phaser.Math.Between(-70,790),Phaser.Math.Between(150,710),"cloud")
        .setDisplaySize(Phaser.Math.Between(135,225),Phaser.Math.Between(75,120))
        .setAlpha(Phaser.Math.FloatBetween(.45,.82)).setDepth(-8);
      cloud.speed = Phaser.Math.FloatBetween(5,15);
      this.clouds.push(cloud);
    }
  }

  createBalloonField() {
    for (let i=0;i<12;i++) {
      const x=Phaser.Math.Between(55,665), y=Phaser.Math.Between(250,770);
      this.spawnBalloon(x,y,Phaser.Math.Between(0,1) ? 1 : -1,true);
    }
  }

  spawnBalloon(x,y,dir,initial=false) {
    const balloon=this.add.image(x,y,"balloon")
      .setDisplaySize(Phaser.Math.Between(72,105),Phaser.Math.Between(98,135))
      .setTint(Phaser.Utils.Array.GetRandom(BALLOON_TINTS)).setDepth(2);
    balloon.vx=dir*Phaser.Math.FloatBetween(19,42);
    balloon.baseY=y;
    balloon.phase=Phaser.Math.FloatBetween(0,Math.PI*2);
    balloon.floatSpeed=Phaser.Math.FloatBetween(.55,1.15);
    balloon.floatAmp=Phaser.Math.Between(12,31);
    balloon.radius=balloon.displayWidth*.38;
    balloon.initial=initial;
    this.balloonLayer.add(balloon);
    this.balloons.push(balloon);
    return balloon;
  }

  createSlingshot() {
    const g=this.slingBack;
    g.clear();
    // Natural wood handle and fork, with layered strokes for a painted finish.
    g.lineStyle(28,0x70401f,1);g.beginPath();g.moveTo(360,1255);g.lineTo(360,1055);g.strokePath();
    g.lineStyle(19,0xb8753c,1);g.beginPath();g.moveTo(360,1252);g.lineTo(360,1055);g.strokePath();
    g.lineStyle(27,0x70401f,1);g.beginPath();g.moveTo(360,1060);g.lineTo(344,1018);g.lineTo(315,965);g.lineTo(290,900);g.strokePath();
    g.beginPath();g.moveTo(360,1060);g.lineTo(376,1018);g.lineTo(405,965);g.lineTo(430,900);g.strokePath();
    g.lineStyle(14,0xd89a54,1);g.beginPath();g.moveTo(360,1060);g.lineTo(344,1018);g.lineTo(315,965);g.lineTo(290,900);g.strokePath();
    g.beginPath();g.moveTo(360,1060);g.lineTo(376,1018);g.lineTo(405,965);g.lineTo(430,900);g.strokePath();
    // Small glossy accents.
    g.lineStyle(3,0xffd39a,.72);g.beginPath();g.moveTo(352,1230);g.lineTo(352,1080);g.strokePath();
  }

  drawBand() {
    const g=this.slingFront;
    g.clear();
    const left={x:290,y:900},right={x:430,y:900};
    const pouch=this.dragPoint||this.anchor;
    g.lineStyle(8,0x75464b,1);g.beginPath();g.moveTo(left.x,left.y);g.lineTo(pouch.x,pouch.y);g.lineTo(right.x,right.y);g.strokePath();
    g.lineStyle(3,0xf2b7a6,.9);g.beginPath();g.moveTo(left.x,left.y);g.lineTo(pouch.x,pouch.y);g.lineTo(right.x,right.y);g.strokePath();
    if(this.dragPoint){
      g.fillStyle(0xb8755b,1);g.fillRoundedRect(pouch.x-17,pouch.y-10,34,20,8);
      g.lineStyle(2,0xf4c5aa,1);g.strokeRoundedRect(pouch.x-14,pouch.y-7,28,14,6);
      this.drawAimLine();
    } else {
      g.fillStyle(0xb8755b,1);g.fillRoundedRect(this.anchor.x-17,this.anchor.y-10,34,20,8);
    }
  }

  drawAimLine() {
    if (!this.dragPoint) return;
    const dx=this.anchor.x-this.dragPoint.x,dy=this.anchor.y-this.dragPoint.y;
    const len=Math.hypot(dx,dy);
    if(len<20)return;
    const vx=dx/len*640,vy=dy/len*640;
    const g=this.slingFront;
    g.lineStyle(3,0xffffff,.65);
    for(let t=.16;t<.9;t+=.16){
      const x=this.anchor.x+vx*t;
      const y=this.anchor.y+vy*t+470*t*t;
      g.fillStyle(0xffffff,.65);g.fillCircle(x,y,3);
    }
  }

  bindInput() {
    this.input.on("pointerdown",pointer=>{
      setupAudio();
      const note=document.getElementById("instruction");if(note)note.classList.add("hide");
      if(!this.fruitLoaded||this.pointerId!==null)return;
      const dist=Phaser.Math.Distance.Between(pointer.x,pointer.y,this.anchor.x,this.anchor.y);
      if(dist>112)return;
      this.pointerId=pointer.id;
      this.dragPoint={x:pointer.x,y:pointer.y};
      this.loadedFruit.setPosition(pointer.x,pointer.y).setScale(.58);
    });
    this.input.on("pointermove",pointer=>{
      if(this.pointerId!==pointer.id||!this.dragPoint)return;
      const dx=pointer.x-this.anchor.x,dy=pointer.y-this.anchor.y,len=Math.hypot(dx,dy),max=142;
      const ratio=len>max?max/len:1;
      this.dragPoint={x:Phaser.Math.Clamp(this.anchor.x+dx*ratio,220,500),y:Phaser.Math.Clamp(this.anchor.y+dy*ratio,925,1175)};
      this.loadedFruit.setPosition(this.dragPoint.x,this.dragPoint.y);
    });
    this.input.on("pointerup",pointer=>{
      if(this.pointerId!==pointer.id)return;
      this.pointerId=null;
      this.fireFruit();
    });
    this.input.on("pointerupoutside",()=>{this.pointerId=null;this.dragPoint=null;this.loadedFruit.setPosition(this.anchor.x,this.anchor.y)});
  }

  fireFruit() {
    if(!this.dragPoint||!this.fruitLoaded)return;
    const dx=this.anchor.x-this.dragPoint.x,dy=this.anchor.y-this.dragPoint.y,len=Math.hypot(dx,dy);
    this.dragPoint=null;
    if(len<17){this.loadedFruit.setPosition(this.anchor.x,this.anchor.y);return}
    const fruit=FRUITS[this.fruitIndex%FRUITS.length];
    this.fruitIndex++;
    const shot=this.add.image(this.anchor.x,this.anchor.y,fruit.key).setDisplaySize(87,87).setDepth(5);
    shot.vx=dx/len*Phaser.Math.Clamp(len*5.2,480,920);
    shot.vy=dy/len*Phaser.Math.Clamp(len*5.2,480,920);
    shot.gravity=930;shot.life=3.4;shot.spin=Phaser.Math.FloatBetween(-.16,.16);shot.fruit=fruit;
    this.shotLayer.add(shot);this.shots.push(shot);
    this.fruitLoaded=false;this.loadedFruit.setVisible(false);
    fruitVoice(fruit);launchSound();
    this.time.delayedCall(260,()=>{this.fruitLoaded=true;this.loadedFruit.setPosition(this.anchor.x,this.anchor.y).setTexture(FRUITS[this.fruitIndex%FRUITS.length].key).setVisible(true)});
    this.drawBand();
  }

  popBalloon(balloon,fruit) {
    if(!balloon.active)return;
    const x=balloon.x,y=balloon.y,r=balloon.radius;
    balloon.destroy();
    this.balloons=this.balloons.filter(b=>b.active);
    this.score++;document.getElementById("pops").textContent=this.score;
    popSound();
    const flash=this.add.circle(x,y,12,0xffffff,.85).setDepth(7);
    this.tweens.add({targets:flash,scale:8,alpha:0,duration:260,ease:"Cubic.Out",onComplete:()=>flash.destroy()});
    for(let i=0;i<20;i++){
      const a=Phaser.Math.FloatBetween(0,Math.PI*2),v=Phaser.Math.Between(70,250);
      const color=[fruit.color,0xffffff,0xffefb0,0x92e7ff][i%4];
      const dot=this.add.circle(x,y,Phaser.Math.Between(3,8),color,1).setDepth(8);
      this.tweens.add({targets:dot,x:x+Math.cos(a)*v*.55,y:y+Math.sin(a)*v*.55,alpha:0,scale:.1,duration:Phaser.Math.Between(380,720),ease:"Cubic.Out",onComplete:()=>dot.destroy()});
    }
    for(let i=0;i<3;i++)this.releaseBird(x+Phaser.Math.Between(-10,10),y+Phaser.Math.Between(-9,9),fruit,i);
  }

  releaseBird(x,y,fruit,index) {
    const bird=this.add.image(x,y,"bird").setDisplaySize(78,62).setTint(fruit.color).setDepth(9);
    birdCount();
    const direction=index===0?-1:index===1?1:Phaser.Math.FloatBetween(-.35,.35);
    bird.setRotation(direction*.18);
    this.birdLayer.add(bird);this.birds.push(bird);
    const travelX=direction*Phaser.Math.Between(125,230);
    const travelY=Phaser.Math.Between(280,430);
    this.tweens.add({targets:bird,x:x+travelX,y:y-travelY,rotation:direction*.55,alpha:0,scale:.58,duration:Phaser.Math.Between(1900,2600),ease:"Sine.Out",onComplete:()=>{
      this.birds=this.birds.filter(b=>b!==bird);bird.destroy();
    }});
    this.tweens.add({targets:bird,scaleY:.25,duration:145,yoyo:true,repeat:7,ease:"Sine.InOut"});
    this.time.delayedCall(Phaser.Math.Between(180,450),()=>chirp(fruit.pitch*Phaser.Math.FloatBetween(.9,1.15)));
  }

  update(time,delta) {
    const dt=Math.min(delta/1000,.04);
    for(const cloud of this.clouds){cloud.x+=cloud.speed*dt;if(cloud.x>840)cloud.x=-130;}
    this.spawnClock-=dt;
    if(this.spawnClock<=0){
      const dir=Math.random()<.5?1:-1;
      this.spawnBalloon(dir>0?-75:795,Phaser.Math.Between(230,780),dir);
      this.spawnClock=Phaser.Math.FloatBetween(.75,1.2);
    }
    // Ensure the sky is never empty.
    if(this.balloons.filter(b=>b.active).length<8)this.spawnBalloon(Math.random()<.5?-70:790,Phaser.Math.Between(260,760),Math.random()<.5?1:-1);
    for(const balloon of this.balloons){
      if(!balloon.active)continue;
      balloon.x+=balloon.vx*dt;
      balloon.y=balloon.baseY+Math.sin(time*.001*balloon.floatSpeed+balloon.phase)*balloon.floatAmp;
      balloon.rotation=Math.sin(time*.0015+balloon.phase)*.055;
      if(balloon.x<-125||balloon.x>845)balloon.destroy();
    }
    this.balloons=this.balloons.filter(b=>b.active);
    for(let i=this.shots.length-1;i>=0;i--){
      const shot=this.shots[i];
      shot.vy+=shot.gravity*dt;shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;shot.rotation+=shot.spin;
      shot.life-=dt;let target=null;
      for(const balloon of this.balloons){
        if(!balloon.active)continue;
        const radius=balloon.radius+shot.displayWidth*.34;
        if(Phaser.Math.Distance.Between(shot.x,shot.y,balloon.x,balloon.y)<radius){target=balloon;break}
      }
      if(target){this.popBalloon(target,shot.fruit);shot.destroy();this.shots.splice(i,1);continue}
      if(shot.life<=0||shot.y>1390||shot.x<-120||shot.x>840){shot.destroy();this.shots.splice(i,1)}
    }
    this.drawBand();
    if(this.fruitLoaded&&!this.dragPoint){
      this.loadedFruit.setPosition(this.anchor.x,this.anchor.y+Math.sin(time*.004)*4);
      this.loadedFruit.setRotation(Math.sin(time*.002)*.035);
    }
  }

  createAmbientSparkles() {
    for(let i=0;i<12;i++){
      const star=this.add.text(Phaser.Math.Between(20,700),Phaser.Math.Between(180,820),"✦",{fontFamily:"Arial",fontSize:Phaser.Math.Between(9,18)+"px",color:"#ffffff"}).setAlpha(.35).setDepth(0);
      this.tweens.add({targets:star,alpha:.9,scale:1.35,duration:Phaser.Math.Between(800,1500),yoyo:true,repeat:-1,ease:"Sine.InOut"});
    }
  }

  refreshHUD() {
    document.getElementById("pops").textContent=this.score;
    document.getElementById("birds").textContent=this.birdCount;
  }
}
function birdCount() {
  const el=document.getElementById("birds");
  el.textContent=String(Number(el.textContent||0)+1);
}

const config = {
  type: Phaser.AUTO,
  parent: "game",
  width: W,
  height: H,
  backgroundColor: "#a8e3ff",
  antialias: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { pixelArt: false, antialias: true, roundPixels: false },
  scene: [GameScene]
};
new Phaser.Game(config);

const musicButton=document.getElementById("music");
const soundButton=document.getElementById("sound");
musicButton.addEventListener("click",()=>{
  setupAudio();musicEnabled=!musicEnabled;musicButton.setAttribute("aria-pressed",String(musicEnabled));musicButton.textContent=musicEnabled?"🎵":"🎶";
  if(musicEnabled)startMusic();else stopMusic();
  if(musicBus)musicBus.gain.setTargetAtTime(musicEnabled ? .2 : 0,audio.currentTime,.06);
});
soundButton.addEventListener("click",()=>{
  setupAudio();soundEnabled=!soundEnabled;soundButton.setAttribute("aria-pressed",String(!soundEnabled));soundButton.textContent=soundEnabled?"🔊":"🔇";
  if(fxBus)fxBus.gain.setTargetAtTime(soundEnabled ? .78 : 0,audio.currentTime,.06);
});
})();