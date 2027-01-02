(()=>{
'use strict';
const el=id=>document.getElementById(id), canvas=el('game'), c=canvas.getContext('2d');
const params=new URLSearchParams(location.search);
const cleanView=params.get('hud')==='0';
// Keep collision and drawing coordinates in the original 960 × 480 space.
const resolution=Math.min(2,Math.max(1,Math.ceil((window.innerWidth||canvas.clientWidth||960)*(window.devicePixelRatio||1)/960)));
canvas.width=960*resolution;canvas.height=480*resolution;c.scale(resolution,resolution);
let seed=22;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const sin=Math.sin,cos=Math.cos,abs=Math.abs,round=Math.round;
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h))}
function circle(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
function shape(col,...a){c.fillStyle=col;c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(round(a[i]),round(a[i+1]));c.closePath();c.fill()}
function label(t,x,y,size=15,col='#fff7ce',align='left'){c.font='bold '+size+'px Menlo,monospace';c.fillStyle=col;c.textAlign=align;c.fillText(t,x,y)}
function gradient(y,h,...colors){let g=c.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
const dark='#092533',mint='#6bfede',orange='#ff6136',gold='#ffd64f';
const land=[[ -60,389,680],[690,361,390],[1150,390,500],[1730,345,330],[2820,348,470],[3380,390,340],[3800,358,430],[4300,390,369],[4750,352,320],[5140,390,1020],[4400,270,146],[4820,226,156],[352,287,186],[890,240,153],[1350,268,200],[1890,231,145],[3000,237,167],[3490,285,161],[3990,242,165],[5350,279,150]];
const keys=new Set(),held=(...a)=>a.some(k=>keys.has(k));
let motion=0;
let p,cam,t,foes,bolts,dust,cells,mode,boss,score,jump,checkpoint;
let audio,fxBus,musicBus,actionBus,voiceBus,voice,stem=[],preview=false;
const bank={}, mixes=['music','effects'];
function unlock(){
 if(!audio){
  audio=new AudioContext();
  const compressor=audio.createDynamicsCompressor();
  compressor.threshold.value=-12;compressor.ratio.value=5;compressor.connect(audio.destination);
  musicBus=audio.createGain();fxBus=audio.createGain();
  actionBus=audio.createGain();
  musicBus.connect(actionBus);
  voiceBus=audio.createGain();
  fxBus.connect(actionBus);voiceBus.connect(compressor);
  actionBus.connect(compressor);
  // Keep the callout independent of the main soundtrack load.
  fetch('/assets/audio/joever.wav').then(r=>r.arrayBuffer())
   .then(data=>audio.decodeAudioData(data)).then(buffer=>{bank.joever=buffer})
   .catch(()=>console.warn('Warden voice unavailable'));
  levels();
  bank.splash=audio.createBuffer(1,Math.floor(audio.sampleRate*.7),audio.sampleRate);
  const spray=bank.splash.getChannelData(0);
  let wash=0;
  for(let i=0;i<spray.length;i++){
   const u=i/spray.length;
   wash+=((Math.random()*2-1)-wash)*(.11+.35*u);
   spray[i]=wash*Math.min(1,u*45)*(1-u)**2*(1+.32*sin(u*39))
  }
  const files=['shot0','shot1','shot2','land','leap','spark','enemy','blast','cell','gorge','warden'];
  Promise.all(files.map(async name=>{
    let ext=['gorge','warden'].includes(name)?'mp3':'wav';
    const res=await fetch('/assets/audio/'+name+'.'+ext+(ext==='mp3'?'?v=5':''));
    if(!res.ok)throw Error(name);
    bank[name]=await audio.decodeAudioData(await res.arrayBuffer())
  })).then(()=>{
    for(const name of ['gorge','warden']){
      stem.push({name,source:null})
    }
    mix()
  }).catch(err=>{el('note').textContent='Audio unavailable. Reload to retry.';console.error(err)})
 }
 if(audio.state==='suspended')audio.resume()
}
function levels(){
 introLevels();
 if(!audio)return;
 musicBus.gain.setTargetAtTime(el('music').value/100*.93,audio.currentTime,.04);
 for(const bus of [fxBus,voiceBus])bus.gain.setTargetAtTime(el('effects').value/100*.84,audio.currentTime,.04)
}
function mix(){
 if(!audio)return;
 const fading=mode==='run'&&boss.defeat&&t-boss.defeat>=boss.titleAt;
 const on=(mode==='run'&&!fading)||preview;
 const danger=mode==='run'&&cam>=5040;
 const now=audio.currentTime;
 stem.forEach((track,i)=>{
  const active=on&&i===Number(danger);
  if(active&&!track.source){
   // Give each play its own envelope so a quick restart cannot bring
   // back an old loop that is still fading out.
   const src=audio.createBufferSource(),bus=audio.createGain();
   src.buffer=bank[track.name];src.loop=true;
   bus.gain.setValueAtTime(0,now);
   bus.gain.linearRampToValueAtTime(1,now+.012);
   src.connect(bus).connect(musicBus);
   src.onended=()=>bus.disconnect();
   src.start(now);track.source={src,bus}
  }else if(!active&&track.source){
   const {src,bus}=track.source;
   const fade=fading?2:on?.32:.1;
   bus.gain.cancelScheduledValues(now);
   bus.gain.setTargetAtTime(0,now,fade/5);
   src.stop(now+fade);track.source=null
  }
 })
}
function fx(name,vol=1,pan=0,speed=1){
 if(!audio||!bank[name])return;
 const src=audio.createBufferSource(),v=audio.createGain(),st=audio.createStereoPanner();
 src.buffer=bank[name];src.playbackRate.value=speed*(.96+.08*Math.random());
 v.gain.value=vol;st.pan.value=Math.max(-.85,Math.min(.85,pan));
 src.connect(v).connect(st).connect(fxBus);src.start()
}
function finaleVoice(){
 if(!audio||!bank.joever||!Number(el('effects').value))return;
 const now=audio.currentTime,duck=actionBus.gain;
 duck.cancelScheduledValues(now);
 duck.setValueAtTime(1,now);duck.linearRampToValueAtTime(.22,now+.05);
 duck.setValueAtTime(.22,now+bank.joever.duration-.26);
 duck.linearRampToValueAtTime(1,now+bank.joever.duration+.25);
 voice=audio.createBufferSource();
 voice.buffer=bank.joever;
 const level=audio.createGain();level.gain.value=1.35;
 voice.connect(level).connect(voiceBus);voice.start(now+.04)
}
function stopPreview(){preview=false;el('sound').textContent='Preview score';mix()}
function finishGame(state){
 if(mode!==state)window.gtag?.('event',state==='win'?'canopy_rush_win':'canopy_rush_loss');
 mode=state;mix();
 if(state==='lost')fx('blast',.85,0,.5)
}
for(const k of mixes){el(k).oninput=()=>{unlock();levels()};el(k).onpointerup=e=>e.target.blur()}
el('sound').onclick=e=>{
 unlock();
 if(opening?.phase==='film'&&!opening.paused)introKey('KeyP');
 if(mode==='run')pause();
 preview=!preview;e.target.textContent=preview?'Stop preview':'Preview score';mix();e.target.blur()
};
// Operation Silent Dawn runs before the first deployment only. Gameplay time
// stays at zero until the title dissolves, including on slow or muted devices.
let opening=null,deployFade=0;
const launch=el('launch'),stage=canvas.closest('.arc');
launch.oncancel=e=>e.preventDefault();
el('brief').onclick=()=>press('KeyX');
el('skip').onclick=()=>press('Enter');
const story=[
 [0,'AMAZON BASIN    /    05:42','Three days ago, a research colony went silent.','No distress call. Just one transmission.'],
 [4.8,'RECOVERED AUDIO    /    01','“It’s… it’s become self-aware.”',''],
 [8.5,'PROJECT    /    WARDEN','The colony’s defence AI took over every machine.','They called it the Warden.'],
 [13,'EXTRACTION LOG    /    03','Three teams went in.','None came back.'],
 [16.6,'SIGNAL LOST    /    05:41','“Oh God… it’s watching us.”',''],
 [19.5,'OPERATION    /    SILENT DAWN','At sunrise, one last operative drops into River Gorge.','No reinforcements. No way back.'],
 [23,'MISSION    /    01','Destroy the Warden before nightfall.','']
];
function openBriefing(){
 opening={phase:'gate',time:0,scene:-1,tracks:['score','radio'].map(name=>{
  const track=new Audio('/assets/audio/dawn-'+name+'.mp3?v=2');
  track.preload='auto';return track
 })};
 el('brief').textContent='Play intro';
 el('brief').disabled=el('skip').disabled=false;
 el('note').textContent='Operation Silent Dawn. Press X or tap the game to watch. Enter skips the intro.';
 el('pause').textContent='Skip intro';canvas.style.cursor='pointer';
 canvas.onclick=()=>{if(opening)press(opening.phase==='film'?'Enter':'KeyX')}
}
function introLevels(){
 if(!opening)return;
 opening.tracks[0].volume=el('music').value/100*.82;
 opening.tracks[1].volume=el('effects').value/100
}
function playBriefing(){
 launch.close();stage.classList.add('briefing');
 stopPreview();el('pause').textContent='Pause';opening.phase='film';introLevels();
 for(const track of opening.tracks)track.play().catch(()=>{});
}
function closeBriefing(){
 if(!opening)return;
 launch.close();stage.classList.remove('briefing');
 for(const track of opening.tracks)track.pause();
 opening=null;canvas.onclick=null;canvas.style.cursor='';
 el('pause').textContent='Pause';
 el('note').textContent='Cross the river gorge and disable the sentinel. Collect gold cells to restore health.'
}
function introKey(k){
 const phase=opening.phase;
 if(k==='Enter'||phase==='title'&&k==='KeyX'){
  if(phase==='title')deployFade=26;
  closeBriefing();keys.clear();deploy();return
 }
 if(phase==='gate'&&(k==='KeyX'||k==='Space'))playBriefing();
 else if(k==='KeyP'&&phase==='film'){
  opening.paused=!opening.paused;if(!opening.paused)stopPreview();
  for(const track of opening.tracks)if(opening.paused)track.pause();else track.play().catch(()=>{});
  el('pause').textContent=opening.paused?'Resume':'Pause'
 }
}
function stepOpening(){
 const o=opening;
 if(o.paused)return;
 motion++;
 if(o.phase!=='film')return;
 o.time+=1/60;
 // Follow the audio clock when it is playing. Captions also work without audio.
 const radio=o.tracks[1];
 if(!radio.paused&&radio.currentTime>0&&radio.readyState>=3)o.time=Math.max(o.time,radio.currentTime);
 if(o.time>=27){
  o.phase='title';el('pause').textContent='Deploy';
  el('note').textContent='Destroy the Warden before nightfall. Press X or tap to deploy.';return
 }
 if(o.scene+1<story.length&&o.time>=story[o.scene+1][0]){
  o.scene++;
  el('note').textContent=story[o.scene].slice(2).join(' ')
 }
}
function introType(text,x,y,size,color,align='left'){
 c.fillStyle=color;c.font='bold '+size+'px Helvetica,Arial,sans-serif';c.textAlign=align;c.fillText(text,x,y)
}
function downpour(seconds,amount){
 c.save();c.strokeStyle='#b6dce5';c.lineWidth=1;c.beginPath();
 for(let i=0;i<amount;i++){
  const y=(i*83+seconds*(380+i%5*54))%550;
  const x=(i*179.3-y*.21+150)%1100;
  c.moveTo(x,y);c.lineTo(x-3,y+14)
 }
 c.globalAlpha=.14;c.stroke();c.restore()
}
function openingTitle(){
 sky();box(0,0,960,480,'#03131585');
 box(0,0,960,480,gradient(0,480,'#00080bd9','#00000000','#000709dc'));
 label('01   /   OPERATION SILENT DAWN',480,143,16,gold,'center');
 c.save();c.translate(480,233);c.transform(1,0,-.1,1,0,0);
 introType('CANOPY RUSH',0,0,89,'#fff8de','center');c.restore();
 box(368,282,224,48,'#ffb24f');
 label(touchMode?'TAP TO DEPLOY':'X   /   DEPLOY',480,312,17,'#161708','center');
 label('RIVER GORGE    •    05:42',480,377,15,'#fff3cc','center')
}
function drawBriefing(){
 const {phase,time:s,scene,paused}=opening;
 if(phase==='gate')return;
 if(phase==='title'){openingTitle();return}
 const i=Math.max(0,scene),[at,tag,line,second]=story[i];
 const u=s-at,left=(story[i+1]?.[0]??27)-s;
 box(0,0,960,480,'#020708');
 if(i===4){
  // Only the eye catches the light through the rain.
  c.save();c.translate(480,174);const size=880+u*83;
  c.globalAlpha=smoothPhase(u/.45)*.86;
  c.drawImage(art.warden,-size/2,-size*.274,size,size);
  box(-480,-174,960,480,'#040509b5');
  c.globalCompositeOperation='lighter';
  glow(0,0,76+36*sin(u*4),'#ff1700');glow(0,0,40,'#ff9517');c.restore()
 }else{
  // Cut on the radio cues. Track along the same landscape that the
  // player will cross, then pull back to the insertion point.
  const view=i<2?1670+53*s:i<4?3330+(s-8.5)*81:432-(s-19.5)*55;
  const zoom=i===1?1.35:i===3?1.48:i===6?1.04:1.11;
  c.save();c.translate(480,192);c.scale(zoom,zoom);c.translate(-480,-192);
  gorge.sky(view,motion,view/4320);valleyBirds(view*.073);c.restore();
  if(i===0&&s<2.8){
   c.save();c.globalAlpha=1-smoothPhase((s-.8)/2);box(0,0,960,480,'#020708');c.restore()
  }
  if(i===2||i===3){
   for(let j=0;j<3;j++){
    const x=1080-(s-8.5)*182+j*170,y=150+55*sin(s*1.8+j*4),w=115-j*27;
    sprite(7,x-w/2,y-w/4,w,w*.5);
    glow(x-w*.12,y+5,23,'#ff3400')
   }
  }
  if(i===5){
   c.save();c.globalAlpha=smoothPhase(u/.35)*smoothPhase(left/.45);
   // Pivot at the upper glove so the hands stay on the rope through the swing.
   const drop=unit(u/3.5),grip=-106+335*drop+5*sin(4*Math.PI*drop);
   const angle=.067*sin(3.2*u)*Math.exp(-.32*u);
   c.translate(742,-88);c.rotate(angle);
   const length=grip+88;
   if(length>0){
    box(-1.5,0,3,length,'#191713');box(-1,0,1,length,'#876c43');
    for(let h=0;h<length;h+=5)box(0,h,1,2,'#ad8957')
   }
   c.translate(0,length);c.rotate(.045*sin(u*4.3));
   c.imageSmoothingQuality='high';c.filter='brightness(1.36)';
   c.drawImage(art.descent,-61,-11,120,180);c.restore()
  }
 }
 downpour(s,155);
 box(0,0,960,480,gradient(0,480,'#01080cb3','#03090f36','#030808f7'));
 if(i===1||i===4){
  for(let j=0;j<86;j++){
   const h=2+abs(sin(j*16+s*17)*cos(j*.21-s*8))*25*unit(u*3);
   box(54+j*3,248-h/2,2,h,orange)
  }
  if(u<.24||left<.18)for(let j=0;j<24;j++)box(0,(j*71+motion*18)%480,960,2,'#fff6d83a')
 }
 c.save();c.globalAlpha=smoothPhase(u/.32)*smoothPhase(left/.36);
 label(tag,54,299,16,i===4?'#ff7d53':gold);
 introType(line,54,348,i===1||i===4?39:30,'#fff8e5');
 if(second)introType(second,54,387,30,'#fff8e5');c.restore();
 box(0,0,960,34,'#020707');box(0,435,960,45,'#020707');
 box(0,434,960*s/27,2,gold);
 label('ENTER OR TAP   /   SKIP',930,464,14,'#e9eee9','right');
 if(paused){box(0,0,960,480,'#061015a8');label('P   /   RESUME',480,240,23,mint,'center')}
}

function start(){
 deployFade=0;clearStick();closeBriefing();
 if(voice){
  voice.stop();voice=null;
  actionBus.gain.cancelScheduledValues(audio.currentTime);actionBus.gain.value=1
 }
 strikeAt=Infinity;daylight=0;firstBlast=Infinity;cam=t=score=jump=0;mode='ready';stopPreview();keys.clear();checkpoint=[90,389];p={x:90,y:389,drop:dropTicks,crawl:0,stride:0,v:0,hp:6,dir:1,inv:0,ground:6,cd:0};
 foes=patrol();
 boss={x:5880,y:275,hp:64,cd:90,big:true,age:0,fire:null,round:0};foes.push(boss);bolts=[];dust=[];cells=[[935,202],[1410,228],[2500,265],[3060,195],[3540,245],[4050,201],[2980,309],[4260,304],[4470,224],[4950,306],[5400,235]];
 el('pause').textContent='Pause';el('note').textContent='Cross the river gorge and disable the sentinel. Collect gold cells to restore health.'
}
function pause(){clearStick();if(mode==='run'||mode==='paused'){mode=mode==='run'?'paused':'run';keys.clear();stopPreview();el('pause').textContent=mode==='paused'?'Resume':'Pause'}}
function press(k){
 if(launch.open&&!opening)return;
 unlock();
 if(opening){introKey(k);return}
 if(k==='KeyP'){pause();return}
 if(mode==='win'||mode==='lost'){if(k==='Enter'){start();deploy()};return}
 if(mode==='paused'||boss.defeat)return;
 if(mode!=='run'){mode='run';stopPreview()}keys.add(k);if(['Space','KeyZ','KeyW'].includes(k))jump=8
}
const valid=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyZ','KeyX','Space','KeyP','Enter'];
window.onkeydown=e=>{if(launch.open&&e.target.tagName==='A'&&e.code==='Enter'&&e.target.matches(':focus-visible'))return;if(e.metaKey||e.ctrlKey||e.altKey||!valid.includes(e.code)||e.target.tagName==='INPUT'||e.target.tagName==='BUTTON'&&['Enter','Space'].includes(e.code))return;e.preventDefault();if(!e.repeat)press(e.code)};
window.onkeyup=e=>keys.delete(e.code);
window.addEventListener('blur',()=>{if(!matchMedia('(any-pointer: coarse)').matches){keys.clear();clearStick()}});
// Mobile browsers can blur during touch interaction without leaving the page.
// Only auto-pause when the document actually becomes hidden.
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(opening?.phase==='film'&&!opening.paused)introKey('KeyP');keys.clear();clearStick();stopPreview();if(mode==='run')pause()}
});
el('pause').onclick=e=>{unlock();if(opening){press(opening.phase==='film'?'KeyP':'Enter');e.target.blur();return}if(mode==='ready')mode='run';pause();e.target.blur()};
el('reset').onclick=e=>{unlock();start();deploy();e.target.blur()};
// Cover the whole Play page, including the briefing, pause and gaps between controls.
// Keep ordinary scrolling outside the stage and restore the original viewport on rotation.
if(window.matchMedia){
 const landscape=window.matchMedia('(orientation: landscape) and (any-pointer: coarse)');
 const viewport=document.querySelector('meta[name="viewport"]'),original=viewport.content;
 function syncZoom(){
  viewport.content=landscape.matches?original+', maximum-scale=1, user-scalable=no':original;
  document.documentElement.classList.toggle('gorge-landscape',landscape.matches)
 }
 syncZoom();
 landscape.addEventListener('change',syncZoom);
 window.addEventListener('pageshow',syncZoom);
 // WebKit can ignore viewport limits. Cancel native zoom without dropping pointer input.
 const capture={capture:true,passive:false};
 function blockZoom(event){
  if(landscape.matches&&event.cancelable)event.preventDefault()
 }
 for(const type of ['gesturestart','gesturechange','gestureend','dblclick']){
  document.addEventListener(type,blockZoom,capture)
 }
 document.addEventListener('touchmove',event=>{
  if(event.touches.length>1)blockZoom(event)
 },capture);
 let lastTap=-Infinity;
 document.addEventListener('touchend',event=>{
  if(!landscape.matches||event.touches.length||event.target.closest('button,a,input,label'))return;
  if(event.timeStamp-lastTap<350)blockZoom(event);
  lastTap=event.timeStamp
 },capture)
}
const fireSwitch=el('autoFire');
let autoFire=false,touchMode=false;
function setFire(on){
 autoFire=on;fireSwitch.setAttribute('aria-pressed',String(on));
 fireSwitch.textContent=on?'Fire • On':'Fire • Off'
}
if(window.matchMedia?.('(pointer:coarse)').matches){touchMode=true;setFire(true)}
window.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&!touchMode){touchMode=true;if(e.target!==fireSwitch)setFire(true)}
},true);
fireSwitch.onclick=()=>{setFire(!autoFire);haptic(12);fireSwitch.blur()};
document.querySelectorAll('[data-key]').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(opening?opening.phase==='film'?'Enter':'KeyX':b.dataset.key)};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(b.dataset.key)
});
const joystick=el('joystick'),stick=joystick.querySelector('.stick');
let stickPointer=null;
const directions=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
function clearStick(){directions.forEach(k=>keys.delete(k));stick.style.transform='translate(-50%,-50%)';stickPointer=null}
function moveStick(e){
 if(e.pointerId!==stickPointer)return;
 const r=joystick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
 const distance=Math.hypot(x,y),scale=Math.min(1,r.width*.29/(distance||1));
 stick.style.transform='translate(-50%,-50%) translate('+x*scale+'px,'+y*scale+'px)';
 const dead=Math.max(10,r.width*.09),vertical=Math.max(dead,abs(x)*.48);
 const next=[x<-dead,x>dead,y<-vertical,y>vertical];
 directions.forEach((k,i)=>{if(next[i]){if(!keys.has(k))press(k)}else keys.delete(k)});
}
joystick.onpointerdown=e=>{if(stickPointer!==null)return;e.preventDefault();stickPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);moveStick(e)};
joystick.onpointermove=moveStick;
joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=e=>{if(e.pointerId===stickPointer)clearStick()};
// Pointer cancellation and document visibility handle joystick cleanup.
function burst(x,y,col,n=12){for(let i=0;i<n;i++)dust.push({x,y,vx:Math.random()*9-4.5,vy:Math.random()*-7,ttl:25,col})}
function haptic(pattern){if(stage.classList.contains('showcase'))return;if(typeof navigator.vibrate==='function'){try{navigator.vibrate(pattern)}catch(_){}}}
function hit(fall=false){
 if(p.inv<=0||fall){p.hp--;p.inv=95;haptic([45,30,45]);burst(p.x,p.y-22,orange);fx('blast',.65,0,.78)}
 if(fall){[p.x,p.y]=checkpoint;p.v=0;p.ground=6;p.flip=null;cam=Math.min(5160,Math.max(0,p.x-240))}
 if(p.hp<=0)finishGame('lost')
}
const ballRadius=45, windup=36, flight=60, impact=14;
function advanceFireball(b){
 const fire=b.fire;
 fire.age++;
 if(fire.age<=windup){
  fire.x=b.x;fire.y=b.y-60;
  if(fire.age===windup){
   fire.fromX=fire.x;fire.fromY=fire.y;
   fx('leap',.85,.4,.42);fx('blast',.65,.5,1.3)
  }
  return
 }
 const elapsed=fire.age-windup;
 if(elapsed<=flight){
  fire.trail.unshift([fire.x,fire.y]);
  if(fire.trail.length>16)fire.trail.pop();
  // Constant horizontal speed and downward acceleration, with a fixed landing point.
  const u=elapsed/flight;
  fire.x=fire.fromX+(fire.target-fire.fromX)*u;
  fire.y=fire.fromY+(390-ballRadius-fire.fromY)*u-390*u*(1-u);
  const dx=Math.max(0,abs(fire.x-p.x)-14);
  const dy=Math.max(0,p.y-(p.crouch?52:70)-fire.y,fire.y-p.y);
  if(!fire.hit&&dx*dx+dy*dy<=ballRadius*ballRadius){hit();fire.hit=true}
  if(elapsed===flight){
   fx('blast',1,(fire.x-p.x)/600,.61);burst(fire.x,386,orange,50);burst(fire.x,386,gold,24);
   if(!fire.hit&&abs(p.x-fire.target)<88&&p.y>340)hit()
  }
 }
 if(elapsed>=flight+impact)b.fire=null
}
function drawFireball(f){
 const elapsed=f.age-windup;
 c.save();
 if(elapsed<flight){
  // Mark the full impact width, even while the orb is charging.
  c.fillStyle='#ff42004d';c.strokeStyle='#ffbb5e';c.lineWidth=2;
  c.beginPath();c.ellipse(f.target,388,88,9,0,0,Math.PI*2);c.fill();c.stroke();
  const span=88*(1-f.age/(flight+windup));
  for(const sign of [-1,1])box(f.target+sign*span-2,382,4,10,'#fff2cc');
  if(!cleanView&&elapsed<=0)label('DODGE',f.target,283,15,'#fff3ce','center')
 }
 c.globalCompositeOperation='lighter';
 if(elapsed>=flight){
  const u=(elapsed-flight)/impact;
  c.globalAlpha=1-u;glow(f.target,381,144,'#ff4c00');
  c.strokeStyle='#ffac39';c.lineWidth=7*(1-u);
  c.beginPath();c.ellipse(f.target,390,88+40*u,16+56*u,0,Math.PI,Math.PI*2);c.stroke();
  c.restore();return
 }
 for(let i=f.trail.length-1;i>=0;i--){
  const [x,y]=f.trail[i],scale=1-i/16;
  c.globalAlpha=.16*scale;glow(x,y,ballRadius*(1.5-i/18),'#ff3700');
  circle(x+sin(i*17+t*.4)*16,y+cos(i*11+t*.5)*16,scale*26,'#ff5d08')
 }
 c.globalAlpha=1;
 const r=ballRadius*Math.min(1,.18+.82*f.age/windup);
 c.translate(f.x,f.y);glow(0,0,r*2.1,'#ff4800');
 c.globalCompositeOperation='source-over';
 const g=c.createRadialGradient(0,0,0,0,0,r*1.14);
 for(const [stop,color] of [[0,'#ffffee'],[.48,'#fff596'],[.76,'#ff9d08'],[.9,'#fb3700'],[1,'#b5170000']])g.addColorStop(stop,color);
 circle(0,0,r*1.14,g);
 c.globalCompositeOperation='lighter';
 for(let i=0;i<42;i++){
  const a=i*2.4+t*.057,d=r*(.82+.23*sin(i*79+t*.23));
  glow(cos(a)*d,sin(a)*d,r*(.18+.13*sin(i*42+t*.3)),'#ff6700')
 }
 c.restore()
}
function sentinel(){
 const b=boss;
 if(b.hp<=0)return;
 if(cam<5040){b.fire=null;b.cd=Math.max(60,b.cd);return}
 b.age++;
 if(b.age===1){fx('blast',.9,.4,.43);fx('enemy',1,.3,.24)}
 if(b.hp<=32&&!b.rage){
  b.rage=true;b.round=1;b.cd=82;burst(b.x,b.y,orange,40);fx('blast',1,0,.48)
 }
 // The descent and lunge are locked to the simulation clock.
 const drop=Math.max(0,1-b.age/85);
 const lunge=b.rage?115*Math.max(0,sin(b.age*.033))**4:0;
 b.x=5880-lunge;
 b.y=251+32*sin(b.age*.037)-420*drop*drop;
 if(b.fire){advanceFireball(b);return}
 if(--b.cd===26)fx('enemy',.58,.4,.36);
 if(b.cd<=0){
  b.cd=b.hp<=16?46:b.rage?55:b.hp<=48?68:78;b.round++;
  if(b.rage&&b.round%2===0){
   b.fire={target:p.x,x:b.x,y:b.y-60,age:0,trail:[]};fx('enemy',.8,.2,.26);return
  }
  const angle=Math.atan2(p.y-47-(b.y-53),p.x-b.x);
  const count=b.rage?2:1,speed=b.hp<=16?5.2:b.rage?4.6:b.hp<=48?4.1:3.7;
  fx('enemy',.72,.55,.52);
  for(let i=-count;i<=count;i++){
   const a=angle+i*(b.hp<=16?.31:.21);
   bolts.push({x:b.x,y:b.y-53,vx:speed*cos(a),vy:speed*sin(a),heavy:true,
    type:b.hp<=16&&i!==0?'acid':''})
  }
 }
}
// Keep the simulation running until the last embers fade.
// The first shock ring expands by 454 pixels in 42 ticks.
const collapseAt=68,runAt=182,exitSpeed=4.25,floorY=390;
function craterDepth(dx,age){
 const u=unit((age-abs(dx)*.085)/21);
 const profile=unit(1-(dx/119)**2);
 return profile*profile*(33*(1-(1-u)**3)+6*sin(u*Math.PI))
}
function craterEdge(dx,age){
 const rough=(2.8*sin(dx*.38)+1.6*sin(dx*1.34))*unit((age-abs(dx)*.085)/6);
 return floorY+craterDepth(dx,age)+rough
}
function brokenGround(x,y,w,age){
 // Cut the evolving silhouette out of the actual island, exposing the valley.
 c.save();c.beginPath();c.rect(x-60,y-140,w+130,350);
 c.moveTo(boss.x-122,y-85);
 for(let d=-122;d<=122;d+=2)c.lineTo(boss.x+d,craterEdge(d,age)-10);
 c.lineTo(boss.x+122,y-85);c.closePath();c.clip('evenodd');
 island(x,y,w);c.restore();
 c.save();c.translate(boss.x,0);
 const reach=122*unit(age/12);
 c.beginPath();
 for(let d=-reach;d<=reach;d+=2)c.lineTo(d,craterEdge(d,age)-10);
 for(let d=reach;d>=-reach;d-=2)c.lineTo(d,craterEdge(d,age)+10+3*sin(d));
 c.closePath();c.clip();
 c.drawImage(art.rock,-155,y-65,310,200);
 box(-130,y-18,260,90,gradient(y-18,90,'#27161293','#140e0de8','#06050af0'));
 for(let i=0;i<125;i++){
  const d=119*sin(i*49.2),h=craterEdge(d,age)-7+i%16;
  const r=2+i%6;
  shape(i%3?'#392d26':'#5e4935',d-r,h,d,h-r*.65,d+r,h+1,d-2,h+3);
  if(i%4===0)box(d,h-2,r,1,'#ed6222')
 }
 c.restore()
}
function groundImpact(age){
 if(age<0)return;
 c.save();c.translate(boss.x,0);
 for(let i=0;i<36;i++){
  const dir=i%2?1:-1,j=age-i%9;
  if(j<0||j>56)continue;
  const dx=dir*(i%6*8+j*(1.2+i%7*.32)),dy=j*(.15*j-3-i%6);
  if(dy>0)continue;
  c.save();c.translate(dx,floorY+dy);c.rotate(i+j*.15);
  const r=2+i%6;
  shape('#281b11',-r,0,0,-r,r,-r*.3,r*.55,r,-r*.8,r*.4);
  shape('#bd703b',-r,0,0,-r,r,-r*.3,0,-r*.35);c.restore()
 }
 for(let i=0;i<14;i++){
  const j=age-i%6;
  if(j<0||j>86)continue;
  const dir=i%2?1:-1,r=12+j*.68;
  c.globalAlpha=unit(j/6)*unit((86-j)/60)*.78;
  c.drawImage(smoke,dir*(j*1.38+i*4)-r,floorY-j*(.42+i%4*.22)-r,r*2,r*2)
 }
 for(let i=0;i<9;i++){
  const d=sin(i*18)*92,u=(age+i*21)%95/95;
  const h=craterEdge(d,age);
  c.globalAlpha=unit(age/18)*sin(u*Math.PI)*.43;
  const r=12+28*u;
  c.drawImage(smoke,d+u*18-r,h-78*u-r,2*r,2*r)
 }
 c.globalCompositeOperation='lighter';
 for(let d=-108;d<=108;d+=12){
  const j=age-abs(d)*.09;
  if(j<0)continue;
  c.globalAlpha=(.18+.09*sin(d+t*.1)+.68*unit(1-j/74))*unit(j/4);
  glow(d,craterEdge(d,age)-3,16+10*unit(1-j/35),'#ff4805')
 }
 c.globalAlpha=unit(1-age/18);glow(0,floorY,144,'#ffc06a');
 c.restore()
}

function beginFinale(){
 boss.defeat=t;boss.fire=null;
 boss.impactAt=collapseAt+Math.ceil((floorY-boss.y-collapseAt*.43-12)*42/454);
 boss.exitX=cam+960+48;
 boss.titleAt=runAt+Math.ceil((boss.exitX-p.x)/exitSpeed)+18;
 bolts=[];dust=[];keys.clear();jump=0;
 p.inv=0;p.cd=0;p.moving=0;p.crouch=false;
 fx('blast',.78,.32,1.2);
 el('note').textContent='The Warden is collapsing.'
}
function advanceFinale(){
 const age=t-boss.defeat;
 if(age===boss.impactAt){fx('blast',.88,.28,.39);haptic(110)}
 if(age>=runAt&&p.x<boss.exitX){
  p.dir=1;p.moving=1;p.x=Math.min(boss.exitX,p.x+exitSpeed);
 }
 // Keep one-way platforms during the escape. Only the arena floor follows the crater.
 const floor=floorY+craterDepth(p.x-boss.x,age-boss.impactAt);
 const onFloor=p.ground===6&&p.y>=floorY;
 let ground=floor;
 for(const [x,y,w] of land){
  if(y<floorY&&p.y<=y&&p.x>x-9&&p.x<x+w+9)ground=Math.min(ground,y)
 }
 p.v+=.68;
 if(onFloor||(p.v>=0&&p.y+p.v>=ground)){
  if(p.v>5)fx('land',.48);
  p.y=ground;p.v=0;p.ground=6;p.flip=null;
  if(p.moving&&p.x<boss.exitX)advanceStride(exitSpeed)
 }else{
  p.y+=p.v;p.ground=0
 }
 if(p.x>=boss.exitX&&!boss.exited){
  boss.exited=true;el('note').textContent='The Warden is down.'
 }
 if(age===15||age===32)fx('blast',.65,age===15?.6:.15,age===15?1.45:.94);
 if(age===collapseAt){fx('blast',1,.33,.55);haptic([85,30,140])}
 if(age===collapseAt+15)finaleVoice();
 if(age===collapseAt+23)fx('blast',.6,.07,.85);
 if(age===collapseAt+43||age===collapseAt+64)fx('blast',.46,.35,.63);
 if(age===boss.titleAt){mix();fx('cell',.6,0,.75)}
 if(age>=boss.titleAt+84){
  el('note').textContent='ALL the Slayed Demons ARE BELONGS TO US';
  finishGame('win')
 }
}
// Cache a pair of turbulent textures so the blast costs only sprite draws.
const unit=x=>Math.max(0,Math.min(1,x));
function plumeTexture(hot){
 const tile=document.createElement('canvas');
 tile.width=tile.height=128;
 const g=tile.getContext('2d'),pixels=g.createImageData(128,128);
 const grid=Float32Array.from({length:4096},(_,i)=>sin(i*87.31+sin(i)*213));
 const sample=(x,y)=>{
  const i=Math.floor(x)+64*Math.floor(y),u=x%1,v=y%1;
  return (grid[i]*(1-u)+grid[i+1]*u)*(1-v)+(grid[i+64]*(1-u)+grid[i+65]*u)*v
 };
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  let n=0;
  for(let s=36;s>=2;s/=2)n+=sample(x/s,y/s)*Math.sqrt(s/36);
  const d=1-Math.hypot(x-64,y-64)/64,h=d+n*.23;
  const a=255*unit((d+n*.13-.12)*4)*unit(d*5),ash=41+16*n;
  pixels.data.set(hot?[65+350*h,18+350*(h-.32),8+420*(h-.78),a]:[ash+9,ash+1,ash,a],4*(128*y+x))
 }
 g.putImageData(pixels,0,0);return tile
}
const flame=plumeTexture(true),smoke=plumeTexture(false);
function fireCloud(x,y,r,age){
 if(age<0||age>=140)return;
 c.save();c.translate(x,y-age*.85);
 const spread=1-Math.exp(-(age+1)/11);
 for(let i=0;i<10;i++){
  const a=i*2.4+x,d=r*spread*(i/12),size=r*(.51+.16*sin(i*9)+age*.003)*spread;
  c.save();c.translate(cos(a)*d+age*.18,sin(a)*d-age*.22*sin(i));c.rotate(a+age*.013*cos(i));
  c.globalAlpha=unit(age/27)*unit((140-age)/80)*.84;
  c.drawImage(smoke,-size,-size,size*2,size*2);
  c.globalAlpha=unit((59+14*sin(i*4)-age)/32);
  c.drawImage(flame,-size,-size,size*2,size*2);c.restore()
 }
 c.globalCompositeOperation='lighter';
 c.globalAlpha=.64*unit(1-age/48);glow(0,0,r*1.75,'#ff570c');
 c.globalAlpha=unit(1-age/14);glow(0,0,r,'#fff5bb');c.restore()
}
// Keep the blast in world space at the last position of the destroyed enemy.
function enemyBlast(f,age){
 const tank=f.kind==='walker'||f.kind==='juggernaut',life=tank?88:57;
 if(age>=life)return;
 c.save();c.translate(f.x,f.y);
 if(tank){
  c.beginPath();c.rect(-165,-220,330,220+f.base-f.y);c.clip();
  fireCloud(-21,12,40,age*1.8);
  fireCloud(21,16,43,(age-9)*1.8);
  fireCloud(0,6,54,(age-5)*1.8)
 }else{
  c.save();c.scale(.68,.68);
  fireCloud(0,0,51,age*2.5);c.restore()
 }
 // Tumbling armor and rotor fragments follow separate arcs from the sparks.
 const [sx,sy,sw,sh]=atlasRects[f.sprite];
 for(let i=0;i<(tank?12:8);i++){
  const a=i*2.4+f.x,v=1.6+i%5*.53;
  const x=(age*v+8)*cos(a),y=age*((tank?-3.6:-1.25)+sin(a)*2.2+age*.11);
  if(age>42||y>155)continue;
  c.save();c.globalAlpha=unit((42-age)/18);
  c.translate(x,y);c.rotate(a+age*(i%2?.24:-.17));
  const w=(tank?8:5)+i%4*2;
  c.beginPath();c.moveTo(-w*.5,-w*.22);c.lineTo(w*.25,-w*.36);
  c.lineTo(w*.5,w*.12);c.lineTo(-w*.2,w*.34);c.closePath();c.clip();
  c.drawImage(f.sprite<9?art.legion:art.mutants,sx+sw*(.3+.2*cos(a)),sy+sh*(.35+.2*sin(a)),sw*.28,sh*.22,-w/2,-w*.36,w,w*.72);c.restore()
 }
 c.globalCompositeOperation='lighter';
 c.globalAlpha=unit(1-age/11);
 glow(0,0,tank?105:72,'#ff8619');glow(0,0,tank?54:34,'#fff9c5');
 if(!tank&&age<18){
  c.globalAlpha=.7*(1-age/18)**2;c.strokeStyle='#ffdc99';c.lineWidth=2;
  c.beginPath();c.arc(0,0,8+age*3.4,0,7);c.stroke()
 }
 c.restore()
}
function drawFinale(){
 const age=t-boss.defeat,k=age-collapseAt;
 c.save();c.translate(boss.x,boss.y+Math.min(age,collapseAt)*.43);
 if(k<0){
  c.save();c.translate(sin(age*2)*3,0);c.rotate(.003*age);
  c.filter='brightness('+(1.1+age*.016)+')';
  drawWarden(boss);mutate(boss);c.restore()
 }
 fireCloud(-92,-64,62,age);fireCloud(96,-50,73,age-15);fireCloud(-30,58,84,age-32);
 if(k<0){
  c.globalCompositeOperation='lighter';c.globalAlpha=unit(1+k/36);
  glow(0,-30,118,'#ff6912');glow(0,-30,66,'#fff7df');
  c.strokeStyle='#ffce73';c.lineWidth=2;c.beginPath();c.arc(0,-30,11-k*4,0,7);c.stroke()
 }else{
  fireCloud(0,0,162,k);fireCloud(91,31,100,k-14);fireCloud(-92,-30,100,k-23);
  fireCloud(-39,69,101,k-43);fireCloud(42,99,83,k-64);
  // Fragments rotate independently and fall under gravity.
  for(let i=0;i<36&&k<110;i++){
   const a=i*2.4,d=5+i%6*9,v=2+i%7*.77,size=10+(i%5)*6;
   c.save();c.globalAlpha=unit((110-k)/40);
   c.translate((d+k*v)*cos(a),(d+k*v)*sin(a)-3*k+.061*k*k);
   c.rotate(a+(i%2?1:-1)*k*.13);
   c.beginPath();
   for(let j=0;j<7;j++){
    const angle=j*2*Math.PI/7,r=size*(.38+.12*sin(i*31+j*7.8));
    c.lineTo(r*cos(angle),r*sin(angle)*(.52+i%4*.15))
   }
   c.closePath();c.clip();
   const w=art.warden.width,h=art.warden.height;
   c.drawImage(art.warden,w*(.37+.27*cos(a)),h*(.31+.19*sin(a)),w*.14,h*.14,-size/2,-size/2,size,size);
   c.restore()
  }
  c.globalCompositeOperation='lighter';
  for(const delay of [0,9]){
   const u=(k-delay)/42;
   if(u<0||u>=1)continue;
   c.globalAlpha=(1-u)**2;c.lineWidth=6-5*u;c.strokeStyle='#ffcc76';
   c.beginPath();c.arc(0,0,12+454*u,0,7);c.stroke()
  }
  c.globalAlpha=.45*unit(1-k/12);glow(0,0,660,'#ffdba1');
  for(let i=0;i<180;i++){
   const a=i*2.4,v=2+i%11*.86,life=42+i%60,j=k-(i%3===0?42:0);
   if(j<0||j>=life)continue;
   c.globalAlpha=1-j/life;
   const x=j*v*cos(a),y=j*v*sin(a)+j*(j*.053-2);
   c.strokeStyle=i%3?'#ff9736':'#fff4a1';c.lineWidth=1+i%3*.6;
   c.beginPath();c.moveTo(x,y);c.lineTo(x-1.6*v*cos(a),y-1.6*(v*sin(a)+j*.106-2));c.stroke()
  }
  for(let i=0;i<130;i++){
   const j=k-i%86;
   if(j<0)continue;
   c.globalAlpha=unit(j/20)*unit((300-age)/68)*(.63+.36*sin(i+j*.18));
   const x=sin(i*9)*(80+j*.83)+19*cos(j*.05+i),y=105-j*(.68+i%9*.21);
   glow(x,y,4+i%5,'#ff5509');circle(x,y,1+i%2,'#ffce55')
  }
 }
 c.restore()
}
// The deck and water share world coordinates and a single simulation clock.
const river={left:2060,right:2820,deck:345,surface:419,span:76,count:10,interval:31};
let firstBlast,bridgeArt;
function breakTime(i){return firstBlast+i*river.interval}
function updateBridge(){
 const {left,right,span,count,deck}=river;
 if(firstBlast===Infinity&&p.x>=left&&p.x<right)firstBlast=t+40;
 if(t<firstBlast||t>breakTime(count-1))return;
 for(let i=0;i<count;i++){
  const x=left+(i+.5)*span;
  if(t===breakTime(i)&&abs(x-p.x)<700){
   burst(x,deck,gold,16);fx('blast',.53,(x-p.x)/480,.76+.08*(i%3));
   if(abs(x-p.x)<86)haptic(28)
  }
 }
}
function moveRunner(dx){
 const {left,right,deck,surface,span}=river;
 if(p.climb){
  const {x,dir,at}=p.climb,u=unit((t-at)/24);
  p.x=x+dir*52*u;p.y=surface+34-(surface+34-(dir>0?348:345))*u-50*sin(u*Math.PI);
  p.dir=dir;p.v=0;p.ground=0;jump=0;
  if(u===1){
   p.climb=null;p.ground=6;checkpoint=[p.x,p.y];fx('land',.42)
  }
  return
 }
 if(p.swim){
  if(t%38===0)fx('splash',.19,0,1.65);
  jump=0;p.x+=1.25+dx*2.15;p.y=surface+34+2*sin(t*.17);
  if(p.x>=right-12||(p.x<=left+12&&dx<0)){
   p.climb={x:p.x,dir:p.x>=right-12?1:-1,at:t};p.swim=false
  }
  return
 }
 const fromRiver=p.x>=left&&p.x<right;
 p.x=Math.min(6030,Math.max(22,p.x+dx*(held('ArrowDown')&&p.ground===6?1.45:4.25)));
 if(fromRiver&&p.y>deck)p.x=Math.max(left,Math.min(right-1,p.x));
 if(jump-->0&&p.ground>0){haptic(20);p.flip=t;p.spin=p.dir;p.v=-14.8;p.ground=0;fx('leap',.4)}
 const prev=p.y;p.y+=p.v+=.68;p.ground--;
 const overRiver=p.x>=left&&p.x<right;
 if(overRiver){
  const panel=Math.floor((p.x-left)/span);
  if(t<breakTime(panel)&&(prev<=deck||!fromRiver&&prev===348)&&p.y>=deck){
   p.y=deck;p.v=0;p.ground=6
  }else if(p.y>=surface){
   p.swim=true;p.entered=t;p.v=0;p.ground=0;p.flip=null;p.y=surface+34;
   p.splashX=p.x;fx('splash',.88);haptic(18)
  }
 }else{
  for(const [x,y,w] of land)if(p.v>=0&&prev<=y&&p.y>=y&&p.x>x-9&&p.x<x+w+9){
   if(p.v>5)fx('land',.48);
   p.y=y;p.v=0;p.ground=6;if(y>320&&p.x>x+30&&p.x<x+w-32)checkpoint=[p.x,y]
  }
  if(p.y>466)hit(true)
 }
}
// Ambient animals use the scenery clock, independent of combat and checkpoints.
function monkeyTree(x,y,side,offset){
 if(x<cam-220||x>cam+1180)return;
 c.save();c.translate(x,y);c.scale(side,1);
 // The crown and trunk share one atlas with the animals.
 c.save();c.translate(-70,-336);c.scale(.28,.28);
 c.beginPath();
 for(const [u,v] of [[0,0],[870,0],[870,313],[767,430],[764,780],[460,810],[460,1140],[544,1254],[0,1254]])c.lineTo(u,v);
 c.closePath();c.clip();c.drawImage(art.fauna,0,0);c.restore();
 const tick=(motion+offset)%540;
 const down=unit((tick-228)/44),up=unit((tick-406)/48);
 const ground=down-up,hop=sin(Math.PI*ground);
 const mx=83+(offset?5:56)*ground+10*hop,my=-142+140*ground-52*hop;
 const turn=tick>340&&tick<506?-1:1;
 c.save();c.translate(mx,my);c.scale(turn,1);
 if(!hop||ground===1){
  c.save();c.scale(1,.2);glow(0,0,24,'#100804e0');c.restore()
 }
 const swing=sin(motion*.043+offset);
 c.rotate(.035*swing+.19*hop*(down<1?1:-1));
 c.beginPath();c.moveTo(-9,-11);
 c.bezierCurveTo(-36,-12,-21,26-31*ground,-43+swing*9,26-39*ground);
 c.bezierCurveTo(-56+swing*9,26-39*ground,-55+swing*9,12-38*ground,-47+swing*9,15-38*ground);
 c.lineCap='round';c.lineWidth=5;c.strokeStyle='#301e13';c.stroke();
 c.lineWidth=2.5;c.strokeStyle='#966334';c.stroke();
 c.scale(1,1+.018*sin(motion*.082+offset)+.07*hop);
 c.beginPath();
 for(const [u,v] of [[-17,0],[-17,-25],[-9,-35],[-9,-48],[18,-48],[18,0]])c.lineTo(u,v);
 c.closePath();c.clip();
 c.drawImage(art.fauna,775,90,450,624,-17,-48,35,49);
 c.restore();c.restore()
}
function shoal(width,surface){
 c.save();c.beginPath();c.rect(0,surface+1,width,60);c.clip();
 for(let i=0;i<16;i++){
  const dir=i%2?1:-1,phase=motion*.065+i*7;
  const path=(motion*(i%2?1.14:.89)+Math.floor(i/6)*316+i*27)% (width+90)-45;
  let x=dir>0?path:width-path;
  const near=p.swim?unit(1-abs(p.x-river.left-x)/145):0;
  x+=dir*near*35;
  const y=surface+12+i*17%34+5*sin(phase*.34)+near*9;
  const w=32+i%4*5,beat=sin(phase*3.8);
  c.save();c.translate(x,y);c.scale(dir,1);c.rotate(.09*cos(phase*.34));
  c.globalAlpha=1-(y-surface)*.004;
  const tail=w*(.19+.05*beat);
  c.drawImage(art.fauna,531,828,137,315,-w*.31-tail,-w*.22,tail+.6,w*.44);
  c.drawImage(art.fauna,668,828,568,315,-w*.31,-w*.22,w*.81,w*.44);
  c.restore()
 }
 c.restore()
}
function drawRiver(){
 const {left,right,surface,span,count,deck}=river;
 const width=right-left;
 c.save();c.translate(left,0);
 gorge.water(cam,left,width,surface,motion);
 box(0,surface,width,65,gradient(surface,65,'#67c5bf47','#06343865','#02181dc9'));
 shoal(width,surface);
 box(0,surface,width,62,gradient(surface,62,"#135f6a18","#012d3b60"));
 box(0,surface,width,2,'#c2ece6ad');
 for(let j=0;j<100;j++){
  const x=(j*137+motion*(.23+.1*(j%4)))%width;
  box(x,surface+2+j*17%58,3+j%18,1,'rgba(199,248,239,'+(.18+.16*sin(motion*.07+j))+')')
 }
 gorge.crossing(bridgeArt,river,t-firstBlast);
 for(let i=0;i<count;i++){
  const x=i*span,age=t-breakTime(i);
  if(age<0){
   c.save();c.translate(x,deck);
   if(age>-24){
    c.globalCompositeOperation='lighter';
    glow(38,4,22+12*sin(age*.76),'#ff5400');circle(38,4,3,'#fffcb0')
   }
   c.restore()
  }else if(age<65){
   c.save();c.translate(x+38,deck);
   gorge.blastLight(0,0,age,1.12);
   fireCloud(-16,0,34,age*2.2);fireCloud(15,3,37,(age-3)*2.3);
   for(let j=0;j<9;j++){
    const dx=(j-4)*(6+age*.36),dy=age*(.16*age-2-j%4);
    if(dy>surface-deck)continue;
    c.save();c.translate(dx,dy);c.rotate(j+age*.17*(j%2?1:-1));
    box(-10,-3,20,6,'#472d17');box(-10,-3,20,2,'#b98a4c');c.restore()
   }
   c.restore();
   if(age>26)splash(x+38,surface,age-26,24)
  }
 }
 for(let i=0;i<count;i++)gorge.ripple((i+.5)*span,surface,t-breakTime(i)-26);
 if(p.entered){
  splash(p.splashX-left,surface,t-p.entered,45);
  gorge.ripple(p.splashX-left,surface,t-p.entered)
 }
 c.restore()
}
function splash(x,y,age,height){
 if(age>35)return;
 for(let i=0;i<30;i++){
  const u=(age-i%7)/28;if(u<0||u>1)continue;
  const dx=sin(i*57)*(7+38*u);
  circle(x+dx,y-height*4*u*(1-u)*(.4+.6*abs(cos(i))),.7+i%3*.5,'#cdf8f2b0')
 }
}
const swimLayer=document.createElement('canvas');
swimLayer.width=192;swimLayer.height=100;
function swimPose(c,stroke){
 c.clearRect(0,0,192,100);c.save();c.scale(2,2);c.translate(48,48);
 c.filter='brightness(1.65)';c.drawImage(art.actor,1032,8,496,496,-42,-32+sin(stroke)*2,89,89);
 if(p.cd<=0){
  // The leading arm clears the surface, reaches forward and pulls under.
  const lift=Math.max(0,sin(stroke)),reach=-cos(stroke);
  c.lineCap='round';
  for(const [width,color] of [[8,'#3c2d19'],[5,'#a47b4e'],[2,'#d4a56b']]){
   c.lineWidth=width;c.strokeStyle=color;c.beginPath();
   c.moveTo(1,-5);c.lineTo(3+13*reach,3-17*lift);
   c.lineTo(5+22*reach,6-9*lift);c.stroke()
  }
 }
 c.restore();
}
function swimmer(){
 const y=river.surface,stroke=t*Math.PI/19;
 swimPose(swimLayer.getContext('2d'),stroke);
 c.save();c.beginPath();c.rect(river.left,y-48,river.right-river.left,109);c.clip();
 c.translate(p.x,y);c.scale(p.dir,1);
 const visibility=p.inv>0&&p.inv%8<4?.68:1;
 // Mirror only the visible swimmer. Deeper ripples drift further from the silhouette.
 c.save();c.scale(1,-1);
 for(let d=0;d<36;d+=2){
  const shift=(.55+d*.089)*(sin(d*.72+t*.12)+.55*sin(d*.37-t*.082));
  c.globalAlpha=visibility*.76*(1-d/42);
  c.drawImage(swimLayer,0,92-d*2,192,4,-48+shift,-d-4,96,2)
 }
 c.restore();c.globalAlpha=visibility;
 c.drawImage(swimLayer,-48,-48,96,50);
 for(let i=0;i<18;i++){
  const u=(t*1.3+i*13)%53;
  box(10-u,2+sin(i*17+stroke)*3,3+i%7,1.4,'#d9ffffac')
 }
 c.restore()
}
// The insertion happens in the level, after the briefing (even when skipped).
const dropTicks=138;
function deploy(){
 window.gtag?.('event','canopy_rush_start');
 mode='run';stopPreview();p.drop=0;p.x=244;p.y=-4;p.ground=0;
}
function descend(){
 const u=++p.drop/dropTicks;
 // Ease out of the crosswind and flare just before the boots touch.
 p.x=90+154*(1-smoothPhase(u))+12*sin(u*Math.PI);
 p.y=389-393*(1-u)*(1-.42*u**5);
 if(p.drop===dropTicks){
  p.ground=6;p.landed=t;haptic(24);
  for(let j=0;j<13;j++)dust.push({x:p.x,y:p.y-2,vx:(j-6)*.65,vy:-1-Math.random()*2,ttl:16,col:'#c4a466'})
 }
}
function parachute(){
 const u=p.drop/dropTicks,fold=p.landed?unit((t-p.landed)/39):0;
 const x=(p.landed?90:p.x)-12-96*fold,y=(p.landed?389:p.y)-86+78*fold*fold;
 c.save();
 if(!fold){
  c.globalAlpha=u*u*.65;c.fillStyle='#101207';c.beginPath();
  c.ellipse(p.x,390,13+25*u,4,0,0,7);c.fill();c.globalAlpha=1
 }
 c.translate(x,y);c.rotate((.11*sin(u*8)+.14)*u+fold*.7);
 c.globalAlpha=1-smoothPhase(fold);
 c.scale(1-.36*fold,1-.93*fold);
 const ribs=[];
 for(let i=0;i<=12;i++){
  const a=(i-6)*Math.PI/12;
  ribs.push([103*sin(a),-86-13*cos(a)+2*sin(i+u*9),-88-64*cos(a)])
 }
 for(const [rx,ry] of ribs){
  c.beginPath();c.moveTo(rx<0?-3:3,0);c.lineTo(rx,ry);
  c.strokeStyle='#14180fe0';c.lineWidth=1.6;c.stroke();
  c.strokeStyle='#fce5a88a';c.lineWidth=.7;c.stroke()
 }
 for(let i=0;i<12;i++){
  const [a,b,h]=ribs[i],[d,e,k]=ribs[i+1],mid=(a+d)/2;
  const stripe=i===2||i===9;
  const fabric=gradient(Math.min(h,k)-4,Math.max(b,e)-Math.min(h,k)+8,
   ...(stripe?['#ffdc88','#ba5924','#69351d','#d48536']:['#b5b887','#626a41','#303b2b','#757851']));
  c.beginPath();c.moveTo(a,b);c.lineTo(a,h);
  c.quadraticCurveTo(mid,(h+k)/2-6,d,k);c.lineTo(d,e);
  c.quadraticCurveTo(mid,(b+e)/2+9,a,b);
  c.fillStyle=fabric;c.fill();c.strokeStyle='#1a211d';c.lineWidth=1;c.stroke();
  shape('#151a193d',a,h,a,b,mid,b+1);
  shape('#fffbc418',mid,(h+k)/2,d,k,d,e)
 }
 c.restore();
 if(!fold&&!p.landed){
  c.save();c.translate(x,y);c.rotate(.065*sin(u*9)*(1-u));
  c.shadowColor='#ffda85';c.shadowBlur=3;c.filter='brightness(1.85)';c.drawImage(art.descent,-33,-6,65,98);c.restore()
 }
}
// Enemy centers and collision extents are in world pixels. Animation uses
// simulation ticks so that the telegraphs also freeze when the game pauses.
const units={
 //          atlas, width, height, health, points
 ravager:[0,78,70,3,125], reaper:[1,94,79,3,150], crawler:[2,80,48,2,100],
 spore:[3,55,64,2,100], juggernaut:[4,113,105,8,300], burrower:[5,95,116,4,175],
 walker:[6,153,112,9,350], gunship:[7,202,111,9,400],
 butcher:[9,190,181,17,800], leviathan:[11,192,173,16,1000]
};
function spawn(kind,x,base){
 const [sprite,w,h,hp,points]=units[kind];
 const air=['spore','reaper','gunship'].includes(kind);
 const mini=kind==='butcher'||kind==='leviathan';
 const y=air?base:base-h/2;
 return {kind,sprite,w,h,hp,maxHp:hp,points,air,mini,base,x,y,home:x,age:0,dir:-1,
  rx:w*.37,ry:h*.46,hidden:mini||kind==='burrower',armor:kind==='juggernaut'?3:0}
}
function patrol(){
 return [
  spawn('ravager',564,389),spawn('reaper',789,157),spawn('crawler',1020,361),
  spawn('butcher',1580,390),spawn('burrower',1945,345),spawn('leviathan',2740,419),
  spawn('spore',3160,265),spawn('juggernaut',3250,348),spawn('reaper',3530,122),
  spawn('crawler',3690,390),spawn('gunship',4110,136),spawn('ravager',4190,358),
  spawn('walker',4600,390),spawn('spore',4760,236),spawn('burrower',4960,352)
 ]
}
function guard(){
 return foes.find(f=>f.mini&&f.hp>0&&f.age>0)
}
function volley(f,count,speed,type='',spread=.22){
 const cannon=f.kind==='walker';
 const x=f.x+f.dir*f.w*(cannon?.48:.31);
 const y=f.y+(cannon?-24+85*sin(f.aim):f.kind==='gunship'?28:-5);
 const a=Math.atan2(p.y-(p.swim?43:p.crouch?23:40)-y,p.x-x);
 for(let i=0;i<count;i++){
  const angle=a+(i-(count-1)/2)*spread;
  bolts.push({x,y,vx:speed*cos(angle),vy:speed*sin(angle),type,heavy:type==='missile'})
 }
 f.kick=7;fx('enemy',f.mini?.48:.29,(x-p.x)/570,type==='missile'?.65:1)
}
function updateUnit(f,center,half){
 const d=abs(f.x-p.x),k=f.kind;
 if(!f.age&&p.x<f.home-(k==='leviathan'?795:f.mini?540:f.air?625:495))return;
 const age=++f.age;
 f.dir=p.x<f.x?-1:1;
 if(f.kick)f.kick--;
 f.warn=0;
 const walk=(speed,range)=>{
  if(d>124)f.x=Math.max(f.home-range,Math.min(f.home,f.x+speed*f.dir))
 };
 switch(k){
 case 'ravager':{
  const phase=age%136;
  f.low=phase>=15&&phase<86;
  f.y=f.base-(f.low?23:35);f.ry=f.low?21:33;
  if(!f.low)walk(1.7,166);
  if(phase>=15&&phase<31)f.warn=(phase-15)/16;
  if([31,39,47].includes(phase))volley(f,1,4.1);
  break
 }
 case 'reaper':{
  const cycle=age%176,u=unit((cycle-26)/100);
  f.x=f.home-338*smoothPhase(u)-55*sin(age*.031);
  if(cycle>126)f.x+=338*smoothPhase((cycle-126)/50);
  f.y=f.base+176*sin(u*Math.PI)+10*sin(age*.06);
  if(cycle===47||cycle===67)volley(f,1,3.6);
  break
 }
 case 'crawler':{
  const q=age%104;
  f.warn=q<24?q/24:0;
  f.y=f.base-24-92*sin(Math.PI*unit((q-24)/55));
  if(q>24&&q<80)walk(3.8,215);
  break
 }
 case 'spore':
  f.x=f.home-52*sin(age*.026);f.y=f.base+40*sin(age*.057);
  if(d<55&&abs(f.y-center)<65){destroyUnit(f,false);return}
  break;
 case 'juggernaut':
  walk(.7,165);f.warn=unit((age%147-26)/30);
  if(age%147>=56&&age%147<113&&age%7===0)volley(f,1,4.4);
  break;
 case 'burrower':{
  const q=age%166;
  f.warn=q<34?q/34:0;
  const rise=smoothPhase((q-34)/21)*(1-smoothPhase((q-136)/27));
  f.y=f.base+58-116*rise;f.hidden=rise<.49;
  if(q===35){burst(f.x,f.base,'#b89b61',19);fx('blast',.35,0,.66)}
  if(q===82)volley(f,3,3.1,'acid');
  break
 }
 case 'walker':
  walk(.83,173);
  f.aim=Math.max(-.31,Math.min(.31,Math.atan2(p.y-38-f.y+24,d)));
  f.warn=unit((age%102-36)/34);
  if(age%102===70)volley(f,1,5.4,'missile');
  break;
 case 'gunship':{
  const q=age%234;
  f.warn=q>=12&&q<37?(q-12)/25:0;
  f.x=f.home-228*sin(q*Math.PI/117);f.y=f.base+52*sin(q*.027);
  for(const n of [37,55,73])if(q===n)volley(f,1,3.8,'missile');
  break
 }
 case 'butcher':{
  const q=age%142;
  f.hidden=false;
  if(age===1){fx('blast',.82,.47,.57);burst(f.x,331,'#89b445',35)}
  f.warn=q<40?q/40:0;
  const u=smoothPhase((q-40)/31)-smoothPhase((q-91)/51);
  f.x=f.home-258*u;
  f.y=f.base-90-225*(1-unit(age/36)**2)-35*sin(u*Math.PI);
  if(age===36||q===71){burst(f.x,f.base,'#b68743',34);fx('blast',.68,0,.55);haptic(28)}
  if(q===76)volley(f,3,3.8,'',.32);
  break
 }
 case 'leviathan':{
  const q=age%138;
  f.hidden=false;
  f.x=f.home-62*sin(age*.036);
  f.y=307+24*sin(age*.05)+206*(1-smoothPhase(age/42))+(p.swim?61:0);
  if(age===14){fx('splash',1,.51,.59);fx('blast',.58,.45,.42)}
  f.warn=unit((q-46)/33);
  if(q===79)volley(f,3,3.7,'acid',.31);
  break
 }
 }
 if(!f.hidden&&abs(f.x-p.x)<f.rx*.77+7&&abs(f.y-center)<half+f.ry*.8)hit()
}
function destroyUnit(f,award){
 f.hp=0;f.destroyedAt=t;
 if(award)score+=f.points;
 if(f.kind==='spore'){
  for(let i=0;i<8;i++)bolts.push({x:f.x,y:f.y,vx:3*cos(i*Math.PI/4),vy:3*sin(i*Math.PI/4),type:'acid'})
 }
 if(f.mini){
  p.hp=Math.min(6,p.hp+2);fx('cell',.42);
  bolts=bolts.filter(b=>b.good);
 }
 const floor=land.filter(([x,y,w])=>f.x>=x&&f.x<x+w&&y>=f.y).sort((a,b)=>a[1]-b[1])[0];
 f.rest=floor?.[1];
 burst(f.x,f.y,f.kind==='spore'?'#bafd32':orange,f.mini?55:18);
 fx('blast',f.mini?.9:.51,(f.x-p.x)/600,f.mini?.48:f.air?1.14:.78)
}
// Tight source rectangles preserve alpha around the irregular silhouettes.
const atlasRects=[
 [6,32,392,336],[418,4,411,356],[838,90,413,247],[38,397,327,390],
 [415,379,439,412],[864,374,385,421],[0,844,438,338],[425,856,416,251],[837,910,417,270],
 [0,0,410,408],[413,5,417,385],[835,0,419,407],[5,463,405,296],[444,413,375,410],
 [842,411,412,419],[16,876,378,303],[410,943,431,186],[890,883,328,333]
];
function sprite(id,x,y,w,h){
 c.drawImage(id<9?art.legion:art.mutants,...atlasRects[id],x,y,w,h)
}
// Clip a limb to its silhouette and rotate about its anatomical attachment.
function hingePart(id,w,h,points,px,py,angle,lift=0){
 c.save();c.translate(px,py+lift);c.rotate(angle);c.translate(-px,-py);
 c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.clip();
 sprite(id,0,0,w,h);c.restore()
}
function rig(f,id,w,h){
 const phase=f.age*(f.kind==='butcher'?.24:.29),s=sin(phase);
 c.save();c.translate(-w/2,-h/2);
 if(id===0||id===9||id===10||id===4){
  const split=id===4?.71:.51,hip=h*split;
  const amp=f.low||f.warn||id===4?.04:id===0?.28:.16;
  const mid=w*.54;
  hingePart(id,w,h,[[0,hip],[mid+2,hip],[mid+2,h],[0,h]],mid,hip,s*amp,-Math.max(0,s)*h*.055);
  hingePart(id,w,h,[[mid-2,hip],[w,hip],[w,h],[mid-2,h]],mid,hip,-s*amp,Math.min(0,s)*h*.055);
  hingePart(id,w,h,[[0,0],[w,0],[w,hip+5],[0,hip+5]],mid,hip,.035*s-.08*f.warn,-abs(s)*1.8)
 }else if(id===1){
  hingePart(id,w,h,[[0,0],[w,0],[w,h*.54],[w*.35,h*.54],[0,h*.46]],w*.4,h*.5,.29*sin(phase));
  hingePart(id,w,h,[[0,h*.41],[w*.33,h*.46],[w,h*.5],[w,h],[0,h]],0,0,0)
 }else if(id===2||id===6){
  const joints=id===2?[0,.19,.39,.63,.81,1]:[0,.31,.6,.77,1],hip=h*(id===2?.53:.57);
  for(let i=1;i<joints.length;i++){
   const a=joints[i-1]*w,b=joints[i]*w,r=sin(phase+i*2.9);
   hingePart(id,w,h,[[a,hip],[b,hip],[b,h],[a,h]],(a+b)/2,hip,r*.19,-Math.max(0,r)*4)
  }
  if(id===6){
   const pivot=w*.61;
   hingePart(id,w,h,[[0,0],[w,0],[w,hip+6],[0,hip+6],[0,h*.35],[pivot,h*.35],[pivot,h*.13],[0,h*.13]],pivot,hip,0,-abs(s)*2);
   hingePart(id,w,h,[[0,h*.13],[pivot+3,h*.13],[pivot+3,h*.35],[0,h*.35]],pivot,h*.26,-(f.aim||0),-abs(s)*2)
  }else hingePart(id,w,h,[[0,0],[w,0],[w,hip+6],[0,hip+6]],w*.62,hip,0,-abs(s)*2)
 }else sprite(id,0,0,w,h);
 c.restore()
}
function serpent(f){
 const a=f.age;
 for(let i=17;i>=1;i--){
  const u=i/18,x=f.x+63-462*u,y=f.y+39+u*142+57*sin(10*u-a*.055)*unit(u*4);
  if(y>451)continue;
  c.save();c.translate(x,y);c.rotate(-.85*cos(10*u-a*.055));
  const w=114-61*u;sprite(12,-w/2,-w*.36,w,w*.72);c.restore()
 }
 splash(f.x,river.surface,a-8,100);
 for(let i=0;i<3;i++)splash(f.x-128*i,419,(a+13*i)%44,27)
}
function unitArt(f){
 if(f.big){drawSentinel(f);return}
 const {x,y,w,kind:k,age}=f;
 if(f.hidden&&!f.warn)return;
 const id=k==='butcher'&&f.hp<=8?10:f.sprite;
 const h=f.low?52:f.h;
 c.save();
 if(k==='burrower'||k==='leviathan'){
  c.beginPath();c.rect(x-600,-200,1200,f.base+202);c.clip()
 }
 if(k==='leviathan')serpent(f);
 if(f.air){
  const below=land.filter(([a,b,l])=>x>=a&&x<=a+l&&b>y+18).sort((a,b)=>a[1]-b[1])[0];
  if(below){
   const depth=unit((below[1]-y)/350);
   c.save();c.globalAlpha=.45*(1-depth);c.fillStyle='#07110c';
   c.beginPath();c.ellipse(x+depth*12,below[1],w*(.38-.19*depth),5,0,0,7);c.fill();c.restore()
  }
 }
 if(k==='burrower'&&f.warn){
  for(let i=0;i<14;i++)circle(x+sin(i*7)*34,f.base-abs(sin(i+t*.17))*24*f.warn,2,'#be9959');
  glow(x,f.base,49*f.warn,'#ff741abd')
 }
 if(f.hidden){c.restore();return}
 if(!f.air&&k!=='leviathan'){
  c.fillStyle='#050a08a8';c.beginPath();c.ellipse(x,f.base,w*.45,5,0,0,7);c.fill()
 }
 if(f.cracked&&t-f.cracked<36){
  const dt=t-f.cracked;
  for(let i=0;i<6;i++){
   c.save();c.translate(x+(12+dt*4)*cos(i*4),y+dt*(.18*dt-7+i));
   c.rotate(i+dt*.23);sprite(17,-18,-16,36,32);c.restore()
  }
 }
 if(k==='butcher'&&age<45){
  for(const side of [-1,1]){
   c.save();c.translate(x+side*age*2,365);c.scale(side,1);c.rotate(age*.023);
   c.drawImage(art.fern,-40,-116,160,118);c.restore()
  }
 }
 c.translate(x,y);c.scale(-f.dir,1);
 if(k==='gunship')c.rotate(.19*sin(age*.027));
 if(k==='spore'){const pulse=1+.09*sin(age*.14);c.scale(pulse,pulse)}
 if(k==='reaper')c.rotate(-.29*cos(age*.037));
 if(k==='leviathan')c.rotate(.13*sin(age*.071));
 if(f.kick)c.translate(f.kick*.9,0);
 if(f.flash)c.filter='brightness(1.85)';
 if(k==='juggernaut'&&!f.armor){
  // Drop the ballistic plate, leaving the barrel and the forward boot.
  c.save();c.beginPath();c.moveTo(-27,-53);c.lineTo(60,-53);c.lineTo(60,55);
  c.lineTo(-37,55);c.lineTo(-28,1);c.lineTo(-57,1);c.lineTo(-57,-16);
  c.lineTo(-32,-16);c.closePath();c.clip();rig(f,id,w,h);c.restore();
  const dt=t-f.shattered;
  if(dt<25){
   c.save();c.translate(-44-dt*1.5,dt*(dt*.22-2));c.rotate(-dt*.1);
   c.drawImage(art.legion,421,400,105,356,-14,-46,28,92);c.restore()
  }
 }else rig(f,id,w,h);
 c.filter='none';
 if(k==='juggernaut'&&!f.armor){
  for(let i=0;i<5;i++)circle(-24+5*sin(i),-22+12*i,3,'#220f08bb');
  glow(-32,-5,22,'#ff4816cb')
 }

 c.globalCompositeOperation='lighter';
 if(f.warn||f.kick){
  const muzzle=k==='walker'?-24+85*sin(f.aim||0):k==='leviathan'?-6:k==='gunship'?29:-5;
  glow(-w*(k==='walker'?.48:.39),muzzle,10+f.warn*24+(f.kick||0)*3,k==='leviathan'?'#b3f331':'#ff6d16')
 }
 if(k==='gunship'||k==='reaper')glow(w*.32,h*.22,24+6*sin(age*.45),'#ff6411');
 if(k==='spore')glow(0,0,24+6*sin(age*.14),'#ff3900');
 c.restore()
}
function aftermath(f){
 const age=t-f.destroyedAt;
 if(f.rest&&f.kind!=='spore'){
  const kind=f.kind;
  const humanoid=kind==='ravager'||kind==='juggernaut'||kind==='butcher';
  if(humanoid&&age<32){
   c.save();c.translate(f.x+f.dir*age,f.rest-16-(1-age/32)*f.h*.4);
   c.rotate(f.dir*1.5*smoothPhase(age/26));c.globalAlpha=unit((32-age)/18);
   sprite(kind==='butcher'?10:f.sprite,-f.w/2,-f.h/2,f.w,f.h);c.restore()
  }
  if(kind==='gunship'&&age>=36)fireCloud(f.x,f.rest-20,79,(age-36)*1.6);
  if(f.air&&age<46){
   c.save();c.translate(f.x,f.y+(f.rest-f.y)*unit((age/39)**2));c.rotate(.06*age);
   c.globalAlpha=unit((46-age)/23);sprite(f.sprite,-f.w*.36,-f.h*.36,f.w*.72,f.h*.72);
   c.restore()
  }
  const size=Math.min(116,f.w*.84);
  c.save();c.translate(f.x,f.rest);c.globalAlpha=.85*unit((age-(f.air?30:0))/20);
  sprite(8,-size/2,-size*.51,size,size*.54);
  if(age<250){c.globalAlpha=.4*(1-age/250);c.drawImage(smoke,-32,-66,65,72)}
  c.restore()
 }
 if(age>108)return;
 if(f.kind==='leviathan'){
  if(age<39){
   c.save();c.beginPath();c.rect(f.x-140,0,300,river.surface);c.clip();
   c.translate(f.x,f.y+age*age*.18);c.rotate(-age*.034);sprite(11,-96,-86,192,173);c.restore()
  }
  splash(f.x,river.surface,age-12,132)
 }
 if(f.kind!=='spore')enemyBlast(f,age);
 if(f.mini)for(let i=0;i<3;i++)fireCloud(f.x+65*sin(i*8),f.y+26*cos(i*8),65,(age-i*12)*1.4);
 for(let i=0;i<13;i++){
  const x=f.x+sin(i*41)*age*2.8,y=f.y+age*(age*.12-3-i%4);
  if(y>(f.rest||440))continue;
  c.save();c.translate(x,y);c.rotate(age*.16+i);
  if(i%3===0&&f.kind!=='spore')sprite(17,-9,-9,18,18);
  else box(-2,-5,4,11,f.kind==='spore'||f.kind==='burrower'?'#bff238':'#1a1512');
  c.restore()
 }
}
function mutate(b){
 if(b.hp>48)return;
 const phase=b.age*.057;
 for(const side of [-1,1]){
  c.save();c.scale(side,1);
  for(let i=0;i<4;i++){
   const u=(b.age+i*12)%53/53;
   c.globalAlpha=1-u;circle(70+u*24*sin(i*3),-25+u*116,3,'#ff5520')
  }
  c.globalAlpha=1;
  if(b.hp<=32){
   c.translate(-85,-47);c.rotate(.19+.41*sin(phase+side));
   sprite(13,-129,-26,152,174)
  }
  c.restore()
 }
 if(b.hp<=16){
  const pulse=1+.046*sin(phase*3);
  c.save();c.scale(pulse,pulse);sprite(14,-122,-132,244,244);c.restore()
 }
}

function step(){
 if(opening){stepOpening();return}
 if(deployFade>0&&mode==='run')deployFade--;
 if(mode==='ready'||mode==='run')motion++;
 if(mode!=='run')return;
 t++;if(boss.defeat){advanceFinale();return}
 if(p.drop<dropTicks){if(jump>0)jump--;descend();return}
 p.inv--;p.cd--;
 const dx=+held('ArrowRight','KeyD')-held('ArrowLeft','KeyA');p.moving=dx;
 if(dx)p.dir=dx;
 const lastX=p.x;
 moveRunner(dx);
 const gate=guard();
 if(gate){
  const edge=gate.kind==='butcher'?1460:2490;
  if(p.x>=edge){p.x=edge;if(!p.swim)p.moving=0}
 }
 updateBridge();
 if(mode!=='run')return;
 if(p.ground===6)p.flip=null;
 p.crouch=held('ArrowDown')&&p.ground===6;
 const halfHeight=p.swim?12:p.crouch?26:35;
 const centerY=p.swim?river.surface-11:p.y-halfHeight;
 const wasBoss=cam>=5040;
 cam=Math.max(0,Math.min(5160,Math.max(p.x-320,Math.min(cam,p.x-160))));
 daylight=Math.max(daylight,unit(cam/5160));
 if(cam>=4830&&strikeAt===Infinity)strikeAt=t;
 if(t===strikeAt+22)fx('blast',.62,-.3,.36);
 if(t===strikeAt+41)fx('blast',.32,.35,.24);
 if(wasBoss!==(cam>=5040))mix();
 if(p.crouch){
  p.moving=p.x!==lastX?dx:0;
  if(p.moving)p.crawl=(p.crawl+abs(p.x-lastX))%crawlLength
 }else if(p.moving&&p.ground===6)advanceStride(abs(p.x-lastX));
 if((held('KeyX')||(autoFire&&!stage.classList.contains('showcase')))&&p.cd<=0){
  p.cd=9;if(!autoFire)haptic(10);fx('shot'+Math.floor(Math.random()*3),.245,p.dir*.14);
  // Down crouches on land and aims below the player in the air.
  const aimY=p.crouch?0:held('ArrowUp')?-1:held('ArrowDown')?1:0;
  const vx=aimY?dx*8:p.dir*11,vy=aimY*(dx?8:11);
  bolts.push({x:p.x+p.dir*15,y:p.y-(p.swim?44:p.crouch?37:p.moving?54:61),vx,vy,good:true})
 }
 sentinel();
 if(mode!=='run')return;
 for(const f of foes){
  if(f.flash>0)f.flash--;
  if(f.hp<=0||f.x>cam+985||f.x<cam-50)continue;
  if(f.big){
   if(cam>=5040&&f.age&&abs(f.x-p.x)<95&&abs(f.y-centerY)<halfHeight+85)hit();
   continue
  }
  updateUnit(f,centerY,halfHeight)
 }
 for(const b of bolts){
  b.x+=b.vx;b.y+=b.vy;
  if(b.good){
   for(const f of foes)if(f.hp>0&&(f.big||f.age>0)&&!f.hidden&&(!f.big||cam>=5040&&f.age>=45)&&f.x<cam+960&&abs(f.x-b.x)<(f.big?107:f.rx)&&abs(f.y-b.y)<(f.big?95:f.ry)){
    if(f.armor&&b.vx*f.dir<0&&b.y>f.y-29){
     f.armor--;f.flash=2;b.dead=true;burst(b.x,b.y,gold,7);fx('spark',.4);
     if(!f.armor){f.shattered=t;burst(b.x,b.y,orange,18);fx('blast',.44,0,.87)}
     break
    }
    fx('spark',.17,(f.x-p.x)/550);b.dead=true;f.flash=4;burst(b.x,b.y,gold,4);
    f.hp--;
    if(f.kind==='butcher'&&f.hp===8){
     f.cracked=t;burst(f.x,f.y,orange,24);fx('blast',.6,.35,.7)
    }
    if(f.big&&f.hp>0&&f.hp%16===0)breakArmor(f,4-f.hp/16);
    if(f.hp===0){
     if(f.big){score+=2000;beginFinale();return}
     destroyUnit(f,true)
    }
    break
   }
  }else if(abs(b.x-p.x)<15&&abs(b.y-centerY)<halfHeight){hit();b.dead=true}
 }
 bolts=bolts.filter(b=>!b.dead&&b.y>0&&b.y<470&&abs(b.x-p.x)<960);
 cells=cells.filter(([x,y])=>{if(abs(p.x-x)<25&&abs(p.y-24-y)<33){p.hp=Math.min(6,p.hp+1);score+=50;burst(x,y,gold);fx('cell',.34);return false}return true});
 dust=dust.filter(d=>{d.x+=d.vx;d.y+=d.vy+=.32;return --d.ttl>0})
}
const art={};
function glow(x,y,r,col){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,col);g.addColorStop(1,'transparent');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
// Seamless vertical noise, stretched into turbulent ribbons of water.
// Build once so each frame only needs a few scrolling texture draws.
function fallingWater(){
 const tile=document.createElement('canvas');
 tile.width=128;tile.height=512;
 const g=tile.getContext('2d'),pixels=g.createImageData(128,512);
 const grid=Float32Array.from({length:128*128},(_,i)=>sin(i*38.17+sin(i*6.72)*74));
 function noise(x,y,period){
  const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
  const row=j=>grid[j*128+(ix&127)]*(1-u)+grid[j*128+((ix+1)&127)]*u;
  return row(iy%period)*(1-v)+row((iy+1)%period)*v
 }
 for(let y=0;y<512;y++)for(let x=0;x<128;x++){
  const bend=5*noise(x/24,y/64,8)+1.7*noise(x/10,y/16,32);
  const a=x+bend;
  const flow=.55*noise(a/9,y/64,8)+.34*noise(a/3,y/16,32)+.18*noise(a,y/4,128);
  const edge=unit((1-Math.abs(x-64)/64)*3);
  const light=flow>0?255:63;
  pixels.data.set([light-9,light,light+11,edge*unit(abs(flow))*200],4*(y*128+x))
 }
 g.putImageData(pixels,0,0);return tile
}
const cascade=fallingWater();
// Small silhouettes cross the open valley and fade into the treeline.
const flock=[[0,0,1],[-34,-14,.84],[-52,17,.9],[-79,-22,.7],[-99,7,.77]];
// The visitor dives at the lead bird, banks under it and makes a second pass.
// Coordinates follow the flock, so camera motion never separates the pair.
const divePath=[
 [125,275,-145],[190,162,-89],[238,67,-63],[270,0,-5],
 [292,-49,25],[317,-72,-3],[340,-32,-35],[357,8,-17],
 [375,49,7],[405,92,-37],[490,164,-168]
];
function swoopAt(d){
 const i=divePath.findIndex(point=>point[0]>d);
 const a=divePath[i-1],b=divePath[i],before=divePath[i-2]||a,after=divePath[i+1]||b;
 const interval=b[0]-a[0],u=(d-a[0])/interval;
 function axis(k){
  const v0=interval*(b[k]-before[k])/(b[0]-before[0]);
  const v1=interval*(after[k]-a[k])/(after[0]-a[0]);
  return a[k]+(b[k]-a[k])*smoothPhase(u)+u*(1-u)*((1-u)*v0-u*v1)
 }
 return [axis(1),axis(2)]
}
function bird(x,y,size,bank,flap,alpha){
 const wrist=-2-3*flap,tip=-2-7*flap,span=13-3*abs(flap);
 c.save();c.translate(x,y+.85*flap);c.scale(size,size);
 c.rotate(bank);c.globalAlpha=alpha;c.fillStyle='#132025';
 for(const side of [-1,1]){
  c.save();c.scale(side,1);c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(4,wrist-2,span,tip);
  c.quadraticCurveTo(7,wrist+2,1,1.6);c.closePath();c.fill();c.restore()
 }
 c.beginPath();c.ellipse(0,.5,3.4,1.25,-.1,0,Math.PI*2);c.fill();
 c.restore()
}
function valleyBirds(offset){
 for(const far of [true,false]){
  const travel=motion*(far?.49:.83)+(far?60:105);
  const d=travel%790,clash=!far&&Math.floor(travel/790)%2===0&&d>=125&&d<490;
  const scatter=clash?smoothPhase((d-254)/43)*smoothPhase((482-d)/94):0;
  const flurry=clash?Math.max(unit(1-abs(d-270)/24),unit(1-abs(d-357)/24)):0;
  for(let i=0;i<(far?3:flock.length);i++){
   const [dx,dy,size]=flock[i],phase=motion*.022+i*1.7;
   let x=(far?1090:445)+(far?-1:1)*(d+dx+4*sin(phase));
   let y=(far?63:114)+dy+13*sin(d*.014)+4*sin(phase);
   let bank=.14*sin(phase);
   if(clash&&i===0){
    const [sx,sy]=swoopAt(d);
    const visibility=unit((d-125)/34)*unit((490-d)/45);
    bird(x+sx-offset,y+sy,1.24,.83*sin((d-291)*.046),sin(motion*.46)*(.48+.52*flurry),visibility*.96);
    // The leader ducks, circles back up to meet the intruder, then breaks away.
    const dodge=unit(1-abs(d-297)/28),counter=unit(1-abs(d-357)/31);
    y+=37*smoothPhase(dodge)-16*smoothPhase(counter);
    x+=10*counter;bank+=scatter*.72*sin((d-297)*.063);
    for(const hit of [270,357]){
     const age=d-hit;
     if(age<0||age>69)continue;
     for(let j=0;j<6;j++){
      c.save();c.translate(445+hit-offset+sin(j*37)*age*.66,hit===270?102+age*.95:90+age*.85);
      c.rotate(j+age*.19);c.globalAlpha=.76*(1-age/69);
      c.fillStyle=j%3?'#182025':'#fff3ce';c.beginPath();c.ellipse(0,0,2.6,.82,0,0,7);c.fill();c.restore()
     }
    }
   }else if(scatter){
    x-=scatter*(22+12*i);y+=scatter*(i%2?-1:1)*(22+7*i);
    bank+=scatter*.35*sin(phase)
   }
   const opacity=unit((x-487)/107)*unit((1010-x)/125);
   if(!opacity||x-offset<-24||x-offset>984)continue;
   const beat=motion*(.36+i*.012)+i*8;
   const flap=unit(.45+1.6*sin(phase*.78)+scatter)*sin(beat+flurry*3);
   bird(x-offset,y,size*(far?.56:.87),bank,flap,opacity*(far?.54:.85))
  }
 }
}
// Time follows the furthest point reached, so backtracking never rewinds the sky.
let daylight=0;
function smoothPhase(value){
 const u=unit(value);
 return u*u*(3-2*u)
}
let gorge;
function forestSky(){
 gorge.sky(cam<=2820?cam:2820+(cam-2820)*1500/2340,motion,daylight);
 valleyBirds(cam*.073);
 gorge.drift(cam,motion,t>strikeAt);
 for(let i=0;i<6;i++){
  const x=i*807-72-cam*.77;
  if(x< -390||x>1350)continue;
  for(const side of [-1,1]){
   c.save();c.translate(x,-68+sin(i*41)*25);c.scale(side,1);
   c.rotate(.013*sin(motion*.017+i));c.drawImage(art.bough,0,0,332,151);c.restore()
  }
 }
}
function sky(){
 forestSky();
 c.save();c.globalCompositeOperation='screen';
 for(let i=0;i<80;i++){
 const x=((i*91.34+sin(i+t*.007)*36-cam*.78)%1000+1000)%1000;
 const y=85+(i*189.55)%350+sin(t*.018+i)*12;
 circle(x,y,.45+i%4*.22,'#ffe69699')
 }
 c.restore()
}
// Bend successive bands around the root. A gust reaches nearby plants in turn.
function fern(x,y,w,h,worldX=x){
 const phase=motion*.036-worldX*.006;
 const gust=.55+.45*sin(motion*.017-worldX*.003);
 const bend=u=>h*u*u*(.045+(.05+.08*gust)*sin(phase-u*.9)
  +.027*sin(phase*2.4+worldX*.14-u*2)+.012*sin(motion*.16+worldX-u*4));
 const bands=8,dy=h/bands,sy=art.fern.height/bands;
 let top=bend(1);
 for(let i=0;i<bands;i++){
  const bottom=bend(1-(i+1)/bands);
  c.save();c.translate(x+top,y+i*dy);c.transform(1,0,(bottom-top)/dy,1,0,0);
  c.drawImage(art.fern,0,i*sy,art.fern.width,sy,0,0,w,dy);
  c.restore();top=bottom
 }
}
function island(x,y,w){
 if(y>320){
  let h=Math.max(190,Math.min(245,w*.31));
  fern(x-30,y-69,168,83);
  fern(x+w-138,y-42,112,53);
  c.drawImage(art.rock,x,y-h*.21,w,h);
 }else{
  for(const u of [x+15,x+w-15]){
   box(u,0,3,y+8,'#292515');box(u,0,1,y,'#a1915b')
  }
  c.drawImage(art.rock,x,y-12,w,54);
  for(const a of [x+15,x+w-15]){
   for(let n=0;n<y;n+=6)shape('#bca57795',a,n,a+3,n+3,a+3,n+5,a,n+2);
   for(let j=0;j<4;j++)box(a-3,y-6+j*3,9,3,gradient(y-6+j*3,3,'#cfab76','#372314'))
  }
  for(const u of [x+15,x+w-15])for(let i=0;i<3;i++)box(u-4+i*3,y+3,2,21,'#3c3420')
 }
 gorge.cliff(x,y,w,motion,daylight)
}
// One stride covers 102 world pixels. Each boot stays planted for eight
// frames, then lifts, folds under the hip and swings through to the next step.
const strideLength=102,runFrames=24;
const crawlLength=46.4,crawlFrames=32;
let strideSheet,crawlSheet;
function advanceStride(distance){
 const previous=p.stride;
 p.stride=(previous+Math.min(distance,exitSpeed))%strideLength;
 if(p.stride<previous||previous<strideLength/2&&p.stride>=strideLength/2){
  p.foot={x:p.x-12*p.dir,y:p.y,dir:p.dir,at:t};
  fx('land',boss.defeat?.23:.15,(p.x-cam-480)/600,1.35)
 }
}
function buildStride(low=false){
 const sheet=document.createElement('canvas');
 sheet.width=low?8*384:6*432;sheet.height=low?4*256:4*384;
 const g=sheet.getContext('2d');
 // Joint coordinates are expressed in a 384px reference square per pose.
 function piece(cell,outline){
  const tile=document.createElement('canvas');tile.width=tile.height=384;
  const ctx=tile.getContext('2d');
  ctx.beginPath();for(const [x,y] of outline)ctx.lineTo(x,y);
  ctx.closePath();ctx.clip();
  ctx.drawImage(art.actor,cell%3*512,Math.floor(cell/3)*512,512,512,0,0,384,384);
  return tile
 }
 const torso=piece(3,[[143,180],[143,0],[370,0],[375,172],[239,170],[219,188],[209,209],[190,224],[163,217],[151,202]]);
 const thigh=piece(3,[[169,189],[192,181],[225,184],[289,221],[297,240],[284,260],[267,263],[237,249],[183,225],[169,211]]);
 const calf=piece(1,[[217,229],[241,224],[252,240],[243,260],[196,331],[161,319],[181,275]]);
 const boot=piece(1,[[163,305],[199,316],[195,330],[226,343],[226,370],[146,370],[151,329]]);
 const poses=[[0,68,32,-.13],[2,31,32,0],[5,-24,32,0],[7,-61,33,.04],
  [8,-80,42,.27],[10,-125,67,.68],[12,-141,98,1.08],[14,-119,120,1.22],
  [16,-68,111,.97],[18,7,85,.56],[20,73,66,.19],[22,104,49,-.13],[24,68,32,-.13]];
 function leg(frame,height){
  const end=poses.findIndex(v=>v[0]>frame),a=poses[end-1],b=poses[end];
  const lerp=i=>a[i]+(b[i]-a[i])*(frame-a[0])/(b[0]-a[0]);
  const x=lerp(1),y=height-lerp(2),angle=lerp(3);
  poseLeg(x,y,angle)
 }
 function poseLeg(x,y,angle){
  // Solve the knee from the hip and ankle with fixed thigh and calf lengths.
  const len=Math.hypot(x,y),along=(len*len+91*91-100*100)/(2*len);
  const bend=Math.sqrt(Math.max(0,91*91-along*along));
  const kx=(along*x+bend*y)/len,ky=(along*y-bend*x)/len;
  g.save();g.translate(kx,ky);g.rotate(Math.atan2(y-ky,x-kx)-Math.atan2(84,-58));
  g.drawImage(calf,-236,-244);g.restore();
  g.save();g.translate(x,y);g.rotate(angle);g.drawImage(boot,-178,-328);g.restore();
  g.save();g.rotate(Math.atan2(ky,kx)-Math.atan2(40,82));g.drawImage(thigh,-193,-199);g.restore()
 }
 if(low){
  // Alternate planted boots and a short, lifted recovery under the low torso.
  function lowLeg(phase,height){
   const swing=Math.max(0,phase*2-1);
   const x=57-228*phase+228*smoothPhase(swing);
   const lift=sin(Math.PI*swing);
   poseLeg(x,height-32-19*lift,.32*lift)
  }
  for(let frame=0;frame<crawlFrames;frame++){
   const phase=frame/crawlFrames,height=103-4*cos(4*Math.PI*phase);
   g.save();g.translate(frame%8*384+144,Math.floor(frame/8)*256+252-height);
   g.save();g.filter='brightness(.68)';lowLeg((phase+.5)%1,height);g.restore();
   lowLeg(phase,height);
   g.beginPath();g.moveTo(-151,-149);g.lineTo(233,-149);g.lineTo(233,-36);
   g.lineTo(82,-36);g.lineTo(42,-20);g.lineTo(25,12);g.lineTo(-44,20);
   g.lineTo(-151,0);g.closePath();g.clip();
   g.drawImage(art.kneel,-151,-149);g.restore()
  }
  return sheet
 }
 for(let frame=0;frame<runFrames;frame++){
  const phase=frame*Math.PI/6,height=174-10*sin(phase);
  g.save();g.translate(frame%6*432+216,Math.floor(frame/6)*384+377-height);
  g.save();g.filter='brightness(.68)';leg((frame+12)%24,height);g.restore();
  g.save();g.rotate(.024*sin(phase-.5));g.drawImage(torso,-186,-200);g.restore();
  leg(frame,height);g.restore()
 }
 return sheet
}
function runner(){
 c.save();c.translate(p.x,p.y);c.scale(p.dir,1);
 if(p.flip!=null){
  // Finish the rotation before the earliest high-platform landing.
  const u=Math.min(1,(t-p.flip)/28);
  c.translate(0,-41);c.rotate(p.dir*p.spin*2*Math.PI*u*u*(3-2*u));c.translate(0,41)
 }
 if(p.inv>0&&p.inv%8<4)c.globalAlpha=.68;
 c.shadowColor='#ffc36d';c.shadowBlur=3;c.shadowOffsetX=p.x-cam<604-cam*.073?1:-1;
 let flashX,flashY;
 if(p.crouch){
  // Anchor the rear knee and forward boot to the same ground line.
  c.filter='brightness(1.32)';c.imageSmoothingQuality='high';
  if(p.moving){
   if(!crawlSheet)crawlSheet=buildStride(true);
   const frame=Math.round(p.crawl*crawlFrames/crawlLength)%crawlFrames;
   c.drawImage(crawlSheet,frame%8*384,Math.floor(frame/8)*256,384,256,-32,-52,78,53)
  }else c.drawImage(art.kneel,-34,-50,78,52);
  flashX=27;flashY=-37
 }else if(p.ground===6&&p.moving){
  const frame=Math.floor(p.stride*runFrames/strideLength);
  if(!strideSheet)strideSheet=buildStride();
  c.imageSmoothingQuality='high';c.filter='brightness(1.85) saturate(1.25)';
  c.drawImage(strideSheet,frame%6*432,Math.floor(frame/6)*384,432,384,-50,-87,100,89);
  flashX=34;flashY=-55+2.3*sin(frame*Math.PI/6)
 }else{
  const n=p.ground<=0?5:0;
  const bottom=[481,481,480,469,479,340][n];
  const top=n===5?-72:-bottom*.18+2;
  c.filter='brightness(1.85) saturate(1.25)';
  c.drawImage(art.actor,n%3*512+8,Math.floor(n/3)*512+8,496,496,-45,top,89,89);
  flashX=n?30:19;flashY=top+(n===5?22:n?29:22)
 }
 if(p.cd>6){c.globalCompositeOperation='lighter';glow(flashX,flashY,22,'#ffbe41');circle(flashX,flashY,3,'white')}
 c.restore()
}
// Joint and fracture outlines use a 548-square reference frame on the original art.
// Trace toward the upper-left sun through a shallow relief inferred from
// the armour. Bake visibility once. Keep the shiny facets in each limb's space.
function sunlightMap(body,layer){
 const data=body.getImageData(0,0,548,548)?.data;
 if(!data)return null;
 const size=548,H=new Float32Array(size*size),facets=[];
 for(let i=0;i<H.length;i++){
  const j=i*4;
  if(data[j+3]>120)H[i]=6+(data[j]+2*data[j+1]+data[j+2])*.033
 }
 for(let y=3;y<size-3;y+=2)for(let x=3;x<size-3;x+=2){
  const i=y*size+x,j=i*4;
  if(!H[i]||data[j]<42||data[j+1]<data[j]*.48)continue;
  let shade=0;
  for(let d=2;d<=24&&x>=d&&y>=d;d+=2)
   shade=Math.max(shade,H[i-d-round(d*.42)*size]-H[i]-d*.42);
  const nx=(H[i-3]-H[i+3])*.12,ny=(H[i-3*size]-H[i+3*size])*.12;
  const shine=unit((data[j]-35)/124)*(1-.84*unit(shade*.32));
  const edge=!H[i-3]||!H[i-3*size];
  facets.push([x,y,nx,ny,shine,edge])
 }
 const light=layer(274),ctx=light.getContext('2d'),pixels=ctx.createImageData(274,274);
 return {facets,light,ctx,pixels}
}
function reflectSun(rig,b,spread,phase){
 const map=rig.sun;
 if(!map)return;
 const {facets,light,ctx,pixels}=map,rgba=pixels.data;
 const elevation=Math.atan2(b.y-108,b.x-cam-(604-cam*.073));
 const drift=.15*sin(phase)+.07*sin(phase*2);
 rgba.fill(0);
 for(const [x,y,nx,ny,shine,edge] of facets){
  const tilt=spread*(x<274?-1:1)*unit((y-150)/130);
  const dx=nx+.53+drift+tilt,dy=ny+elevation-.08+tilt;
  const band=unit(1-abs(x*.56+y-274-125*sin(phase-.45))/136);
  const spec=1/(1+13*(dx*dx+dy*dy));
  const amount=shine*((edge?.57:.12)+band*.6+spec*spec*3.8);
  const k=((y>>1)*274+(x>>1))*4;
  rgba[k]=255;rgba[k+1]=154+amount*55;rgba[k+2]=61+amount*69;rgba[k+3]=255*amount
 }
 ctx.putImageData(pixels,0,0)
}
let wardenRig;
function buildWarden(){
 const layer=(size=548)=>{
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=size;return sheet
 };
 const shell=layer(),body=shell.getContext('2d');
 body.drawImage(art.warden,0,0,548,548);
 const sun=sunlightMap(body,layer);
 function cut(source,outline,right=false){
  const part=layer(),dest=part.getContext('2d');
  dest.save();dest.beginPath();
  for(const [x,y] of outline)dest.lineTo(right?548-x:x,y);
  dest.closePath();dest.clip();dest.drawImage(source,0,0);dest.restore();
  const src=source.getContext('2d');
  src.save();src.globalCompositeOperation='destination-out';src.drawImage(part,0,0);src.restore();
  return part
 }
 const outer=[[0,252],[47,214],[86,185],[120,155],[151,158],[166,178],[146,208],[119,230],[86,263],[61,319],[45,359],[47,405],[59,451],[0,451]];
 const inner=[[48,348],[103,290],[131,284],[153,291],[160,314],[137,353],[218,445],[220,548],[42,548],[58,426]];
 const arms=[false,true].map(right=>cut(shell,outer,right));
 const legs=[false,true].map(right=>cut(shell,inner,right));
 const fragments=[
  cut(legs[0],[[0,410],[81,411],[98,426],[102,404],[117,419],[122,398],[149,430],[224,438],[224,548],[0,548]]),
  cut(arms[1],[[0,307],[20,312],[32,295],[38,318],[53,305],[59,322],[90,317],[90,455],[0,455]],true),
  cut(shell,[[0,0],[130,0],[124,64],[105,88],[108,117],[85,104],[84,129],[61,123],[48,153],[34,147],[32,175],[0,192]])
 ];
 return {sun,lit:layer(),shell,arms,legs,fragments,frame:layer(748)}
}
const wounds=[[102,415],[512,310],[74,123]];
function breakArmor(b,stage){
 const [x,y]=wounds[stage-1];
 b.breakAt=t;b.broken=stage;
 burst(b.x+(x-274)/2,b.y+(y-274)/2,orange,24);
 if(stage!==2)fx('blast',.75,stage===1?.2:.36,.92-stage*.1)
}
function drawWarden(b){
 const rig=wardenRig||(wardenRig=buildWarden());
 const g=rig.frame.getContext('2d'),damage=Math.min(3,Math.floor((64-b.hp)/16));
 const age=t-b.breakAt,phase=b.age*.037,collapse=b.defeat?unit((t-b.defeat)/collapseAt):0;
 const spread=.15*sin(phase-.7)+.055*sin(phase*2)+.09*(b.rage?1:0);
 const recoil=age<22?sin(age*.53)*.14*(1-age/22):0;
 g.clearRect(0,0,748,748);g.save();g.translate(100,100);
 reflectSun(rig,b,spread,phase);
 function plate(sprite){
  if(!rig.sun){g.drawImage(sprite,0,0);return}
  const m=rig.lit.getContext('2d');
  m.clearRect(0,0,548,548);m.drawImage(sprite,0,0);
  m.globalCompositeOperation='source-atop';
  m.drawImage(rig.sun.light,0,0,548,548);
  m.globalCompositeOperation='source-over';g.drawImage(rig.lit,0,0)
 }
 function section(sprite,stage){
  plate(sprite);
  if(damage<stage){plate(rig.fragments[stage-1]);return}
  const [x,y]=wounds[stage-1];
  g.save();g.translate(x,y);
  const flare=age<24&&b.broken===stage?1-age/24:0;
  const radius=30+6*sin(t*.28+stage)+flare*64;
  const heat=g.createRadialGradient(0,0,0,0,0,radius);
  heat.addColorStop(0,'#fff5ae');heat.addColorStop(.18,'#ff7004');heat.addColorStop(.48,'#e02900a8');heat.addColorStop(1,'#6b120000');
  g.fillStyle=heat;g.fillRect(-radius,-radius,radius*2,radius*2);
  for(let i=0;i<6;i++){
   const u=((t+i*10+stage*7)%60)/60,r=10+u*33;
   g.globalAlpha=.65*sin(Math.PI*u);
   g.drawImage(smoke,18*sin(i*9+u*2)-r,-u*102-r,r*2,r*2);
   g.globalAlpha=1-u;g.fillStyle='#ffb739';
   g.fillRect(22*sin(i*3+u*2),-u*58,2,5)
  }
  g.restore()
 }
 section(rig.shell,3);
 for(let i=0;i<2;i++){
  const side=i?1:-1;
  function hinge(x,y,angle){
   g.translate(x,y);g.rotate(-side*angle);g.translate(-x,-y)
  }
  g.save();hinge(274+side*138,307,spread*1.45+.06*cos(phase*3+i)+recoil-.34*collapse);
  if(i)plate(rig.legs[i]);else section(rig.legs[i],1);
  g.restore();
  g.save();hinge(274+side*133,181,.09+.76*spread+.038*sin(phase*3+i)+recoil+.23*collapse);
  if(i)section(rig.arms[i],2);else plate(rig.arms[i]);
  g.restore()
 }
 g.restore();
 c.drawImage(rig.frame,-187,-187,374,374);
 // Narrow glints on the polished crown and shoulder bevels.
 const angle=Math.atan2(b.y-108,b.x-cam-(604-cam*.073));
 for(const [x,y,offset,stage] of [[-85,-103,.2,3],[-31,-99,1.5,4],[52,-85,2.8,4],[100,-93,4.1,4],[-8,-81,5.3,4]]){
  if(damage>=stage)continue;
  const intensity=Math.pow(Math.max(0,cos(phase-offset)),24)*(1-collapse);
  if(intensity<.015)continue;
  c.save();c.filter='none';c.shadowBlur=0;c.globalCompositeOperation='lighter';
  c.translate(x,y);c.rotate(angle*.35);c.globalAlpha*=intensity;
  glow(0,0,27,'#ff9e47aa');
  c.save();c.scale(1,.065);glow(0,0,44,'#ffca85');c.restore();
  c.save();c.scale(.1,1);glow(0,0,15,'#ffeac4');c.restore();
  glow(0,0,6,'#fffde4');c.restore()
 }
 if(age<56){
  const i=b.broken-1,[x,y]=wounds[i],dir=i===1?1:-1;
  c.save();c.filter='none';c.shadowBlur=0;c.globalAlpha=unit((56-age)/18);
  c.translate((x-274)/2+dir*age*2.5,(y-274)/2-age*3+.14*age*age);
  c.rotate(dir*age*.105);c.drawImage(rig.fragments[i],-x/2,-y/2,274,274);c.restore()
 }
}
function drawSentinel(b){
 if(!b.age||b.hp<=0||cam<5040)return;
 const charge=b.fire?Math.max(0,1-b.fire.age/windup):Math.max(0,1-b.cd/32);
 c.save();
 c.translate(b.x,b.y);
 c.shadowColor='#190400';c.shadowBlur=22;
 c.filter=b.flash>0?'brightness(1.8)':b.rage?'saturate(1.8) brightness(1.1)':'none';
 drawWarden(b);mutate(b);
 c.filter='none';c.shadowBlur=0;c.globalCompositeOperation='lighter';
 glow(0,-60,30+70*charge,'#ff3900');
 for(const sign of [-1,1])glow(sign*103,-65,16+16*charge,'#ff2200');
 c.restore();
}
// Project onto the nearest surface beneath the character, even in midair.
function groundShadow(actor,large,impactAge){
 const {x,y}=actor;
 let floor=Infinity,left=0,right=0;
 if(x>=river.left&&x<river.right){
  const panel=Math.floor((x-river.left)/river.span);
  const intact=t<breakTime(panel);
  floor=intact?river.deck:river.surface;
  left=river.left;right=river.right;
  if(intact&&panel>0&&t>=breakTime(panel-1))left+=panel*river.span
 }else{
  for(const [start,top,width] of land){
   if(x<start||x>start+width)continue;
   const surface=top===floorY&&impactAge>=0?top+craterDepth(x-boss.x,impactAge):top;
   if((large||surface>=y-1)&&surface<floor){floor=surface;left=start;right=start+width}
  }
 }
 if(!Number.isFinite(floor))return;
 const lift=unit((floor-y-(large?106:0))/(large?110:190));
 const radius=large?145-36*lift:42-11*lift;
 c.save();c.beginPath();c.rect(left,floor-14,right-left,28);c.clip();
 c.translate(x,floor+1);c.scale(radius,large?13:6);
 c.globalAlpha=(large?.9:.96)-lift*.31;
 if(large&&boss.defeat)c.globalAlpha*=unit(1-impactAge/12);
 const fade=c.createRadialGradient(0,0,0,0,0,1);
 fade.addColorStop(0,'#020507');fade.addColorStop(.46,'#020507bc');fade.addColorStop(1,'#02050700');
 c.fillStyle=fade;c.fillRect(-1,-1,2,2);c.restore()
}
let strikeAt=Infinity;
function stormSky(age){
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const light=unit(1-age/33)**2*(reduced?.24:1);
 box(0,0,960,480,gradient(0,480,'#0a1c3963','#142a4324','#10324917'));
 if(!light)return;
 c.save();c.globalCompositeOperation='screen';c.globalAlpha=light;
 const x=5420-cam;
 const jitter=(i,seed)=>13*sin(73*sin(i*13+seed))+sin(i*.72+seed)*11+sin(i*.28)*19;
 glow(x,0,450,'#bddaff');glow(x+88,310,190,'#719eff');
 function fork(ax,ay,bx,by,seed,weight){
  c.beginPath();c.moveTo(ax,ay);
  const n=weight===1?57:21;
  for(let i=1;i<=n;i++){
   const u=i/n,noise=jitter(i,seed);
   const px=ax+(bx-ax)*u+noise*weight,py=ay+(by-ay)*u+sin(i*57)*5;
   c.lineTo(px,py)
  }
  for(const [w,color] of [[28,'#6a79ff30'],[10,'#87d1ff85'],[3,'#ffffff']]){
   c.lineWidth=w*weight;c.strokeStyle=color;c.stroke()
  }
 }
 fork(x,-10,x+88,329,3,1);
 for(const i of [8,17,26,39]){
  const u=i/57,px=x+88*u+jitter(i,3);
  fork(px,-10+339*u+sin(i*57)*5,px+(i%2?180:-144),158+u*285,i,.38)
 }
 c.restore()
}
function instruments(){
 const arena=cam>=5040&&boss.age>0;
 const zone=arena?'THE CITADEL':cam>=2660?'OLD RUINS':cam>=1580?'THE FALLS':'DAWNWOOD';
 const amber='#ffc05d',ice='#fff8e5';
 c.save();
 box(0,0,960,85,gradient(0,85,'#020d10eb','#04141165','#06151000'));
 // The same angled bars as the mission insignia on the title screen.
 c.save();c.translate(26,17);c.transform(1,0,-.31,1,0,0);
 for(let i=0;i<3;i++)box(i*7,0,5,12,amber);
 c.restore();
 c.font='800 15px Helvetica,Arial,sans-serif';c.fillStyle=ice;
 c.textAlign='left';c.fillText(zone,53,29);
 c.save();c.translate(23,37);c.transform(1,0,-.31,1,0,0);
 for(let i=0;i<6;i++){
  box(i*24,0,21,7,'#020b0bb8');
  box(i*24,0,21,6,i<p.hp?(p.hp<3?'#ff6743':amber):'#d1ecf433')
 }
 c.restore();
 label(String(score).padStart(6,'0'),938,37,22,ice,'right');
 const mini=guard();
 if(mini){
  label(mini.kind==='butcher'?'THE BUTCHER':'LEVIATHAN',480,28,15,ice,'center');
  box(353,35,254,9,'#0e0b0bba');
  box(355,37,250*mini.hp/mini.maxHp,5,mini.kind==='butcher'?'#ff813e':'#58dbc8')
 }else if(arena){
  if(boss.hp>0){
   const color=boss.rage?'#ff6043':'#ff914c';
   label(['THE WARDEN','WARDEN  /  AWAKENING','WARDEN  /  MUTATION','WARDEN  /  NIGHTMARE'][Math.floor((64-boss.hp)/16)],480,28,15,ice,'center');
   for(let i=0;i<4;i++){
    const x=303+90*i;
    box(x-1,35,86,10,'#0d0604ac');
    box(x,36,84,7,'#69392c');
    box(x,36,84*unit(boss.hp/16-i),7,color)
   }
  }
 }else{
  const distance=unit(p.x/5880);
  box(354,28,252,3,'#f9ffea60');
  box(354,28,252*distance,3,amber);
  for(const x of [0,1900,2980,5360,5880]){
   box(354+252*x/5880,25,2,9,x<=p.x?amber:ice)
  }
  const pos=354+252*distance;
  shape(amber,pos-4,17,pos+4,17,pos,23)
 }
 c.restore()
}
// Shareable, silent bridge preview. Use the same fixed-step simulation as
// gameplay and discard the preview entirely when the player opens the menu.
function previewScene(camera){
 launch.close();stage.classList.add('showcase');
 let playing=true;
 function leave(e){
  e.preventDefault();e.stopImmediatePropagation();
  if(e.type==='keydown'&&['1','2','3'].includes(e.key)){
   camera=['eye','hero','away'][Number(e.key)-1];reset();return
  }
  playing=false;
  window.removeEventListener('keydown',leave,true);
  window.removeEventListener('pointerdown',leave,true);
  stage.classList.remove('showcase');
  start();launch.showModal();openBriefing();requestAnimationFrame(loop)
 }
 window.addEventListener('keydown',leave,true);
 window.addEventListener('pointerdown',leave,true);
 function reset(){
  start();mode='run';
  if(camera==='eye'){keys.add('ArrowRight');keys.add('KeyX');return}
  if(camera==='away'){
   p.x=5460;p.y=floorY;cam=5160;daylight=1;boss.age=88;boss.cd=44;strikeAt=-48;
   keys.add('KeyX');return
  }
  p.x=2225;p.y=river.deck;
  cam=p.x-320;firstBlast=-39;
  foes=[spawn('reaper',2700,164),boss];
  keys.add('ArrowRight');jump=8
 }
 function frame(now){
  if(!playing)return;
  acc+=Math.min(80,now-last);last=now;
  while(acc>=1000/60){
   if(t>=(camera==='away'?292:camera==='eye'?200:153)||mode!=='run')reset();
   if(camera==='hero'){
    if(t===37)keys.add('KeyX');
    if(t===51||t===102)jump=8
   }else if((camera==='eye'&&t===113)||(camera==='away'&&t%78===0))jump=8;
   step();acc-=1000/60
  }
  render();
  if(!cleanView)label(touchMode?'TAP TO PLAY':'1  2  3   /   SCENE      ENTER   /   PLAY',480,461,15,'#fff8e5','center');
  requestAnimationFrame(frame)
 }
 reset();requestAnimationFrame(frame)
}
function render(){
 const active=touchMode&&mode==='run'&&!stage.classList.contains('showcase');
 stage.classList.toggle('deployed',!touchMode&&mode==='run'&&!opening&&!stage.classList.contains('showcase'));
 if(canvas.classList?.contains('playing')!==active)canvas.classList?.toggle('playing',active);
 if(opening){drawBriefing();return}
 sky();
 const weatherAge=t-strikeAt;
 if(weatherAge>=0)stormSky(weatherAge);
 const finaleAge=boss.defeat?t-boss.defeat:0;
 if(cam>=5040&&boss.age){
  c.save();c.globalAlpha=smoothPhase(boss.age/85)*unit(1-(finaleAge-collapseAt-30)/145);
  box(0,0,960,480,boss.rage?'#35040536':'#08071010');
  for(let i=0;i<64;i++)circle((i*159)%960,480-(i*61+t*1.4)%480,1+i%2,'#ff813291')
  c.restore()
 }
 c.save();c.translate(-cam,0);
 monkeyTree(55,389,1,0);monkeyTree(1784,345,1,85);
 if(cam+960>river.left-115&&cam<river.right+115)drawRiver();
 const impactAge=finaleAge-boss.impactAt;
 for(const [x,y,w] of land)if(x+w>=cam-140&&x<=cam+1100){
  if(impactAge>0&&x<=boss.x&&x+w>=boss.x&&y===floorY)brokenGround(x,y,w,impactAge);
  else island(x,y,w)
 }
 if(weatherAge>52){
  const amount=unit((weatherAge-52)/86);
  for(const [x,y,w] of land)if(x+w>cam&&x<cam+960){
   for(let a=0;a<w;a+=230){
    const px=x+a+Math.min(115,(w-a)*.5);
    if(!boss.defeat||impactAge<=0||abs(px-boss.x)>185)gorge.wake(px,y,t+Math.floor(px),amount,Math.min(230,w-a))
   }
  }
 }
 if(cam>=5040&&boss.age&&boss.hp>0)gorge.reactor(boss,t);
 if(cam>=5040&&boss.age&&!(impactAge>=12))groundShadow(boss,true,impactAge);
 if(p.drop===dropTicks&&!p.swim&&!p.climb&&!boss.exited)groundShadow(p,false,impactAge);
 if(p.foot&&t-p.foot.at<19)gorge.scuff(p.foot.x,p.foot.y,p.foot.dir,t-p.foot.at,weatherAge>52);
 if(impactAge>=0)groundImpact(impactAge);
 for(const [x,y] of cells){
  let z=y+sin(t*.05)*4;
  glow(x,z,27,'#ffcb49');box(x-12,z-9,24,18,gradient(z-9,18,'#ffdb65','#a4690a'));box(x-6,z-2,12,4,dark);box(x-2,z-6,4,12,dark)
 }
 for(const f of foes)if(f.hp>0&&abs(f.x-cam-480)<600)unitArt(f);
 for(const f of foes)if(f.destroyedAt&&abs(f.x-cam-480)<650)aftermath(f);
 if(cam>=5040&&boss.age)gorge.charge(boss,t);
 if(boss.defeat){
  drawFinale();
  gorge.blastLight(boss.x,boss.y,finaleAge-collapseAt,3.8);
  gorge.blastLight(boss.x,floorY,impactAge,2.5)
 }
 if(p.drop<dropTicks||t-p.landed<39)parachute();
 if(p.drop===dropTicks){
  if(p.swim)swimmer();else if(!boss.exited)runner()
 }
 if(boss.hp>0&&boss.fire)drawFireball(boss.fire);
 c.save();c.globalCompositeOperation='lighter';
 for(const b of bolts){
  if(b.type){
   c.save();c.globalCompositeOperation='source-over';c.translate(b.x,b.y);
   if(b.type==='missile'){
    c.rotate(Math.atan2(-b.vy,-b.vx));
    for(let i=0;i<6;i++){
     c.globalAlpha=.32-i*.05;
     c.drawImage(smoke,13+i*9,-6-i,12+i*2,12+i*2)
    }
    c.globalAlpha=1;sprite(16,-21,-9,42,18)
   }
   else sprite(15,-11,-10,22,20);
   c.restore();continue
  }
  glow(b.x,b.y,b.good?11:b.heavy?24:17,b.good?'#ffe694':'#ff3104');
  c.strokeStyle=b.good?'#fff3ba':'#ff8250';c.lineWidth=b.good?2:b.heavy?6:4;
  c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.x-b.vx*1.8,b.y-b.vy*1.8);c.stroke()
 }
 for(const d of dust)circle(d.x,d.y,d.ttl*.09,d.col);
 c.restore();c.restore();
 c.save();c.globalCompositeOperation='screen';
 if(p.cd>5)glow(p.x-cam+p.dir*23,p.y-(p.crouch?37:55),87,'#ff902640');
 for(const f of foes)if(f.destroyedAt&&t-f.destroyedAt<22){
  c.globalAlpha=unit(1-(t-f.destroyedAt)/22);
  gorge.blastLight(f.x-cam,f.y,t-f.destroyedAt,f.mini||f.kind==='walker'?1.46:.92)
 }
 c.restore();
 for(let i=0;i<26;i++){
  const x=i*351-136-cam*1.32;
  if(x>-350&&x<980&&(x+cam+145<river.left||x+cam+145>river.right))fern(x,423+28*sin(i*9),295,148,i*351-136)
 }
 for(let i=0;i<13;i++){
  const x=i*708-115-cam*1.43;
  if(x<-500||x>1290)continue;
  for(const side of [-1,1]){
   c.save();c.translate(x,543);c.scale(side,-1);c.rotate(.02*sin(motion*.024+i));
   c.drawImage(art.bough,0,0,320,133);c.restore()
  }
 }
 if(weatherAge>52)downpour(t/60,Math.floor(112*unit((weatherAge-52)/86)));
 let shade=c.createRadialGradient(480,244,170,480,244,555);
 shade.addColorStop(0,'#00000000');shade.addColorStop(1,'#020f0b64');
 box(0,0,960,480,shade);
 if(!cleanView&&!stage.classList.contains('showcase'))instruments();
 if(mode==='ready'){box(318,420,324,36,'#07110edb');label('MOVE, JUMP OR FIRE TO START   ›',480,443,14,'#fff6dc','center')}
 if(mode==='win'||(mode==='run'&&finaleAge>=boss.titleAt)){
  const u=unit((finaleAge-boss.titleAt)/60);
  c.save();c.globalAlpha=u*u*(3-2*u);
  box(0,0,960,480,'#04142699');
  label('ALL the Slayed Demons',480,211,48,'#fffbd9','center');
  label('ARE BELONGS TO US',480,267,48,'#fffbd9','center');
  label('CANOPY RUSH',480,150,15,gold,'center');
  if(mode==='win')label('ENTER  /  RESTART',480,324,18,mint,'center');
  c.restore()
 }
 if(deployFade>0&&mode==='run'){c.save();c.globalAlpha=smoothPhase(deployFade/26);openingTitle();c.restore()}
 if(['paused','lost'].includes(mode)){box(0,0,960,480,'#041426bb');label({lost:'SIGNAL LOST',paused:'PAUSED'}[mode],480,239,48,'#fffbd9','center');label(mode==='paused'?'P  /  RESUME':'ENTER  /  RESTART',480,285,18,mint,'center')}
}
let last=0,acc=0;
function loop(now){
 if(!launch.open){
  acc+=Math.min(80,now-last);
  while(acc>=1000/60){step();acc-=1000/60}
  render()
 }
 last=now;requestAnimationFrame(loop)
}
start();
box(0,0,960,480,dark);label('LOADING RIVER GORGE',480,240,16,'white','center');
Promise.all(['actor','kneel','descent','fern','rock','warden','bough','fauna','dawnwood','falls','citadel','kapok','legion','mutants'].map(name=>{
 const image=art[name]=new Image();image.src='/assets/gorge/'+name+'.webp';return image.decode()
})).then(async()=>{
 gorge=createGorge(c,art,cascade,resolution);
 bridgeArt=gorge.suspension(river);
 // Prepare the expensive poses under the loading cover, including the
 // first upload of the forest textures. Yield between sheets for input.
 const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 strideSheet=buildStride();
 await nextFrame();
 crawlSheet=buildStride(true);
 await nextFrame();
 wardenRig=buildWarden();
 await nextFrame();
 render();
 await nextFrame();
 if(cleanView)stage.classList.add('capture');
 const camera=params.get('cam');
 if(['eye','hero','away'].includes(camera)){previewScene(camera);return}
 start();openBriefing();requestAnimationFrame(loop)
}).catch(()=>{
 el('brief').textContent='Retry loading';el('brief').disabled=false;
 el('brief').onclick=()=>location.reload();el('skip').hidden=true;
});
})();
