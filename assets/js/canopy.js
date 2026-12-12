(()=>{
'use strict';
const el=id=>document.getElementById(id), canvas=el('game'), c=canvas.getContext('2d');
let seed=22;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const sin=Math.sin,cos=Math.cos,abs=Math.abs,round=Math.round;
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h))}
function circle(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
function shape(col,...a){c.fillStyle=col;c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(round(a[i]),round(a[i+1]));c.closePath();c.fill()}
function label(t,x,y,size=15,col='#fff7ce',align='left'){c.font='bold '+size+'px Menlo,monospace';c.fillStyle=col;c.textAlign=align;c.fillText(t,x,y)}
function gradient(y,h,...colors){let g=c.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
const dark='#092533',mint='#6bfede',orange='#ff6136',gold='#ffd64f';
const land=[[ -60,389,680],[690,361,390],[1150,390,500],[1730,345,330],[2140,380,620],[2820,348,470],[3380,390,340],[3800,358,430],[4300,390,1020],[352,287,186],[890,240,153],[1350,268,200],[1890,231,145],[2280,272,150],[2550,213,155],[3000,237,167],[3490,285,161],[3990,242,165],[4510,279,150]];
const keys=new Set(),held=(...a)=>a.some(k=>keys.has(k));
let p,cam,t,foes,bolts,dust,cells,mode,boss,score,jump,checkpoint;
let audio,fxBus,musicBus,stem=[],preview=false;
const bank={}, mixes=['music','effects'];
function unlock(){
 if(!audio){
  audio=new AudioContext();
  const compressor=audio.createDynamicsCompressor();
  compressor.threshold.value=-12;compressor.ratio.value=5;compressor.connect(audio.destination);
  musicBus=audio.createGain();fxBus=audio.createGain();
  for(const gain of [musicBus,fxBus])gain.connect(compressor);
  levels();
  const files=['shot0','shot1','shot2','land','leap','spark','enemy','blast','cell','current','sentinel'];
  Promise.all(files.map(async name=>{
    let ext=['current','sentinel'].includes(name)?'mp3':'wav';
    const res=await fetch('/assets/audio/'+name+'.'+ext);
    if(!res.ok)throw Error(name);
    bank[name]=await audio.decodeAudioData(await res.arrayBuffer())
  })).then(()=>{
    const at=audio.currentTime+.05;
    for(const name of ['current','sentinel']){
      const src=audio.createBufferSource(),bus=audio.createGain();src.buffer=bank[name];src.loop=true;src.loopEnd=32;
      bus.gain.value=0;src.connect(bus).connect(musicBus);src.start(at);stem.push(bus)
    }
    mix()
  }).catch(err=>{el('note').textContent='Audio unavailable. Reload to retry.';console.error(err)})
 }
 if(audio.state==='suspended')audio.resume()
}
function levels(){
 if(!audio)return;
 musicBus.gain.setTargetAtTime(el('music').value/100*.57,audio.currentTime,.04);
 fxBus.gain.setTargetAtTime(el('effects').value/100*.84,audio.currentTime,.04)
}
function mix(){
 if(!audio)return;
 let on=mode==='run'||preview, danger=mode==='run'&&cam>3890;
 stem.forEach((b,i)=>b.gain.setTargetAtTime(on&&(i===Number(danger))?1:0,audio.currentTime,on?.32:.055))
}
function fx(name,vol=1,pan=0,speed=1){
 if(!audio||!bank[name])return;
 const src=audio.createBufferSource(),v=audio.createGain(),st=audio.createStereoPanner();
 src.buffer=bank[name];src.playbackRate.value=speed*(.96+.08*Math.random());
 v.gain.value=vol;st.pan.value=Math.max(-.85,Math.min(.85,pan));
 src.connect(v).connect(st).connect(fxBus);src.start()
}
function stopPreview(){preview=false;el('sound').textContent='Preview score';mix()}
function finishGame(state){
 mode=state;mix();
 if(state==='win'){fx('cell',.6,0,.75);fx('blast',.5,0,.65)}
 else fx('blast',.85,0,.5)
}
for(const k of mixes){el(k).oninput=()=>{unlock();levels()};el(k).onpointerup=e=>e.target.blur()}
el('sound').onclick=e=>{
 unlock();
 if(mode==='run')pause();
 preview=!preview;e.target.textContent=preview?'Stop preview':'Preview score';mix();e.target.blur()
};
function start(){
 cam=t=score=jump=0;mode='ready';stopPreview();keys.clear();checkpoint=[90,389];p={x:90,y:389,v:0,hp:6,dir:1,inv:0,ground:6,cd:0};
 foes=[ [500,252],[795,327],[1010,190],[1250,348],[1530,235],[1830,305],[2000,192],[2280,330],[2480,230],[2700,344],[2950,298],[3200,202],[3570,242],[3950,318],[4170,206],[4460,342] ].map(([x,y],i)=>({x,y,base:y,hp:2,cd:85+i%4*20}));
 boss={x:5040,y:275,hp:64,cd:90,big:true,age:0,beam:0,round:0};foes.push(boss);for(const [x,y] of [[410,389],[980,361],[1500,390],[1940,345],[2600,380],[3170,348],[4060,358]])foes.push({x,y:y+18,base:y,hp:5,cd:90,tank:true,rise:0});bolts=[];dust=[];cells=[[935,202],[1410,228],[2340,231],[3060,195],[3540,245],[4050,201],[4560,235]];
 el('pause').textContent='Pause';el('note').textContent='Cross the river gorge and disable the sentinel. Collect gold cells to restore health.'
}
function pause(){if(mode==='run'||mode==='paused'){mode=mode==='run'?'paused':'run';keys.clear();stopPreview();el('pause').textContent=mode==='paused'?'Resume':'Pause'}}
function press(k){
 unlock();
 if(k==='KeyP'){pause();return}
 if(mode==='win'||mode==='lost'){if(k==='Enter')start();return}
 if(mode==='paused')return;
 if(mode!=='run'){mode='run';stopPreview()}keys.add(k);if(['Space','KeyZ','KeyW'].includes(k))jump=8
}
const valid=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyZ','KeyX','Space','KeyP','Enter'];
window.onkeydown=e=>{if(e.metaKey||e.ctrlKey||e.altKey||!valid.includes(e.code)||e.target.tagName==='INPUT'||e.target.tagName==='BUTTON'&&['Enter','Space'].includes(e.code))return;e.preventDefault();if(!e.repeat)press(e.code)};
window.onkeyup=e=>keys.delete(e.code);
window.addEventListener('blur',()=>{if(!matchMedia('(any-pointer: coarse)').matches){keys.clear();clearStick()}});
// Mobile browsers can blur during touch interaction without leaving the page.
// Only auto-pause when the document actually becomes hidden.
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){keys.clear();clearStick();stopPreview();if(mode==='run')pause()}
});
el('pause').onclick=e=>{unlock();if(mode==='ready')mode='run';pause();e.target.blur()};
el('reset').onclick=e=>{start();e.target.blur()};
document.querySelectorAll('[data-key]').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(b.dataset.key)};
 b.onlostpointercapture=()=>keys.delete(b.dataset.key)
});
const joystick=el('joystick'),stick=joystick.querySelector('.stick');
let stickPointer=null;
const directions=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
function clearStick(){directions.forEach(k=>keys.delete(k));stick.style.transform='translate(-50%,-50%)';stickPointer=null}
function moveStick(e){
 if(e.pointerId!==stickPointer)return;
 const r=joystick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
 const distance=Math.hypot(x,y),scale=Math.min(1,34/(distance||1));
 stick.style.transform='translate(-50%,-50%) translate('+x*scale+'px,'+y*scale+'px)';
 const next=[x<-12,x>12,y<-12,y>12];
 directions.forEach((k,i)=>{if(next[i]){if(!keys.has(k))press(k)}else keys.delete(k)});
}
joystick.onpointerdown=e=>{if(stickPointer!==null)return;e.preventDefault();stickPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);moveStick(e)};
joystick.onpointermove=moveStick;
joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=e=>{if(e.pointerId===stickPointer)clearStick()};
// Pointer cancellation and document visibility handle joystick cleanup.
function burst(x,y,col,n=12){for(let i=0;i<n;i++)dust.push({x,y,vx:Math.random()*9-4.5,vy:Math.random()*-7,ttl:25,col})}
function haptic(pattern){if(typeof navigator.vibrate==='function'){try{navigator.vibrate(pattern)}catch(_){}}}
function hit(fall=false){
 if(p.inv<=0||fall){p.hp--;p.inv=95;haptic([45,30,45]);burst(p.x,p.y-22,orange);fx('blast',.65,0,.78)}
 if(fall){[p.x,p.y]=checkpoint;p.v=0;p.ground=6;p.flip=null;cam=Math.min(4320,Math.max(0,p.x-240))}
 if(p.hp<=0)finishGame('lost')
}
function sentinel(){
 const b=boss;
 if(b.hp<=0)return;
 if(cam<4200){b.beam=0;b.cd=Math.max(60,b.cd);return}
 b.age++;
 if(b.age===1){fx('blast',.9,.4,.43);fx('enemy',1,.3,.24)}
 if(b.hp<=32&&!b.rage){
  b.rage=true;b.cd=82;burst(b.x,b.y,orange,40);fx('blast',1,0,.48)
 }
 // The descent and lunge are locked to the simulation clock.
 const drop=Math.max(0,1-b.age/85);
 const lunge=b.rage?115*Math.max(0,sin(b.age*.033))**4:0;
 b.x=5040-lunge;
 b.y=251+32*sin(b.age*.037)-420*drop*drop;
 if(b.beam>0){
  b.beam--;
  if(b.beam===16)fx('blast',.88,.18,.72);
  if(b.beam>0&&b.beam<=16&&p.y>=333&&p.y-(p.crouch?52:70)<=353)hit();
  return
 }
 if(--b.cd===26)fx('enemy',.58,.4,.36);
 if(b.cd<=0){
  b.cd=b.rage?55:78;b.round++;
  if(b.rage&&b.round%2===0){
   b.beam=74;fx('enemy',.8,.2,.26);return
  }
  const angle=Math.atan2(p.y-47-(b.y-53),p.x-b.x);
  const count=b.rage?2:1,speed=b.rage?4.6:3.7;
  fx('enemy',.72,.55,.52);
  for(let i=-count;i<=count;i++)bolts.push({x:b.x,y:b.y-53,vx:speed*cos(angle+i*.21),vy:speed*sin(angle+i*.21),heavy:true})
 }
}
function step(){
 if(mode!=='run')return;
 t++;p.inv--;p.cd--;
 const dx=+held('ArrowRight','KeyD')-held('ArrowLeft','KeyA');p.moving=dx;
 if(dx)p.dir=dx;
 p.x=Math.min(5190,Math.max(22,p.x+dx*(held('ArrowDown')&&p.ground===6?1.45:4.25)));
 if(jump-->0&&p.ground>0){haptic(20);p.flip=t;p.spin=p.dir;p.v=-14.8;p.ground=0;fx('leap',.4)}
 let prev=p.y;p.y+=p.v+=.68;p.ground--;
 for(const [x,y,w] of land)if(p.v>=0&&prev<=y&&p.y>=y&&p.x>x-9&&p.x<x+w+9){
  if(p.v>5)fx('land',.48);
  p.y=y;p.v=0;p.ground=6;if(y>320&&p.x>x+30&&p.x<x+w-32)checkpoint=[p.x,y]
 }
 if(p.y>466)hit(true);
 if(mode!=='run')return;
 if(p.ground===6)p.flip=null;
 p.crouch=held('ArrowDown')&&p.ground===6;
 const halfHeight=p.crouch?26:35;
 const wasBoss=cam>3890;
 cam=Math.max(0,Math.min(4320,Math.max(p.x-320,Math.min(cam,p.x-160))));
 if(wasBoss!==(cam>3890))mix();
 if(dx&&p.ground===6&&t%14===0)fx('land',.15,0,1.35);
 const up=!p.crouch&&held('ArrowUp');
 if(held('KeyX')&&p.cd<=0){
  p.cd=9;haptic(10);fx('shot'+Math.floor(Math.random()*3),.53,p.dir*.14);
  bolts.push({x:p.x+p.dir*15,y:p.y-(p.crouch?37:p.moving?54:61),vx:up?(dx*8):p.dir*11,vy:up?(dx?-8:-11):0,good:true})
 }
 sentinel();
 if(mode!=='run')return;
 for(const f of foes){
  if(f.hp<=0||f.x>cam+985||f.x<cam-50)continue;
  if(f.big){
   if(cam>=4200&&f.age&&abs(f.x-p.x)<95&&abs(f.y-p.y+halfHeight)<halfHeight+85)hit();
   continue
  }
  if(f.tank){
   const active=abs(f.x-p.x)<490;
   if(active&&!f.rise)f.lift=t;
   f.rise=Math.max(0,Math.min(1,f.rise+(active?.035:-.045)));
   f.y=f.base+30-62*f.rise*f.rise*(3-2*f.rise);
   if(f.rise<.85)continue;
  }else f.y=f.base+15*sin(t*.049+f.x);
  if(--f.cd<=0){
   const x=f.x+(f.tank?(p.x<f.x?-48:48):0),y=f.y-(f.tank?7:0);
   const a=Math.atan2(p.y-60-y,p.x-x);
   fx('enemy',f.tank?.45:.24,(f.x-p.x)/550,1);
   f.cd=f.tank?105:156;
   const speed=f.tank?5:3.3;
   bolts.push({x,y,vx:speed*cos(a),vy:speed*sin(a),heavy:f.tank})
  }
  if(abs(f.x-p.x)<(f.tank?34:29)&&abs(f.y-p.y+halfHeight)<halfHeight+(f.tank?23:13))hit()
 }
 for(const b of bolts){
  b.x+=b.vx;b.y+=b.vy;
  if(b.good){
   for(const f of foes)if(f.hp>0&&(!f.tank||f.rise>=.85)&&(!f.big||cam>=4200&&f.age>=45)&&f.x<cam+960&&abs(f.x-b.x)<(f.big?107:f.tank?36:25)&&abs(f.y-b.y)<(f.big?95:f.tank?27:21)){
    fx('spark',.27,(f.x-p.x)/550);b.dead=true;f.flash=4;burst(b.x,b.y,gold,4);
    if(--f.hp===0){score+=f.big?2000:f.tank?250:100;burst(f.x,f.y,orange,32);fx('blast',.65,(f.x-p.x)/600);if(f.big){finishGame('win');el('note').textContent='The Warden is down. Stage complete!';return}}
    break
   }
  }else if(abs(b.x-p.x)<15&&abs(b.y-p.y+halfHeight)<halfHeight){hit();b.dead=true}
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
function sky(){
 c.drawImage(art.bg,-cam*.105,-142,1440,720);
 box(0,0,960,480,gradient(0,480,'#0c171629','#14353118','#03191366'));
 c.save();c.globalCompositeOperation='screen';
 for(let i=0;i<6;i++)glow(300-cam*.105+i*18+sin(t*.009+i)*33,381+12*sin(t*.012+i),90,'#d8eded32');
 for(let i=0;i<80;i++){
 const x=((i*91.34+sin(i+t*.007)*36-cam*.78)%1000+1000)%1000;
 const y=85+(i*189.55)%350+sin(t*.018+i)*12;
 circle(x,y,.45+i%4*.22,'#ffe69699')
 }
 c.restore()
}
function island(x,y,w){
 if(y>320){
  let h=Math.max(190,Math.min(245,w*.31));
  c.drawImage(art.fern,x-30,y-69,168,83);
  c.drawImage(art.fern,x+w-138,y-42,112,53);
  c.drawImage(art.rock,x,y-h*.21,w,h);
 }else{
  for(const u of [x+15,x+w-15]){
   box(u,0,3,y+8,'#292515');box(u,0,1,y,'#a1915b')
  }
  c.drawImage(art.rock,x,y-12,w,54);
  for(const u of [x+15,x+w-15])for(let i=0;i<3;i++)box(u-4+i*3,y+3,2,21,'#3c3420')
 }
}
function runner(){
 c.save();c.translate(p.x,p.y);c.scale(p.dir,1);
 if(p.ground>0){
  c.fillStyle='#030c09aa';c.beginPath();c.ellipse(0,1,26,3,0,0,7);c.fill()
 }
 if(p.flip!=null){
  // Finish the rotation before the earliest high-platform landing.
  const u=Math.min(1,(t-p.flip)/28);
  c.translate(0,-41);c.rotate(p.dir*p.spin*2*Math.PI*u*u*(3-2*u));c.translate(0,41)
 }
 if(p.inv>0&&p.inv%8<4)c.globalAlpha=.47;
 const n=p.crouch||p.ground<=0?5:p.moving?1+Math.floor(t/5)%4:0;
 const bottom=[481,481,480,469,479,340][n];
 const top=p.crouch?-59:n===5?-72:-bottom*.18+2;
 c.shadowColor="#ffde8a";c.shadowBlur=4;c.shadowOffsetX=-1;c.filter="brightness(1.85) saturate(1.25)";c.drawImage(art.actor,n%3*512+8,Math.floor(n/3)*512+8,496,496,-45,top,89,89);
 if(p.cd>6){c.globalCompositeOperation='lighter';glow(n?30:19,top+(n===5?22:n?29:22),22,'#ffbe41');circle(n?30:19,top+(n===5?22:n?29:22),3,'white')}
 c.restore()
}
function drawSentinel(b){
 if(!b.age||b.hp<=0||cam<4200)return;
 const charge=b.beam?1:Math.max(0,1-b.cd/32);
 c.save();
 c.translate(b.x,b.y);
 c.shadowColor='#190400';c.shadowBlur=22;
 c.filter=b.flash>0?'brightness(1.8)':b.rage?'saturate(1.8) brightness(1.1)':'none';
 c.drawImage(art.warden,-137,-137,274,274);
 if(b.flash>0)b.flash--;
 c.filter='none';c.shadowBlur=0;c.globalCompositeOperation='lighter';
 glow(0,-60,30+70*charge,'#ff3900');
 for(const sign of [-1,1])glow(sign*103,-65,16+16*charge,'#ff2200');
 c.restore();
 if(b.beam){
  const firing=b.beam<=16;
  const edge=b.x+(p.x>b.x?85:-85);
  c.save();c.globalCompositeOperation='lighter';
  c.strokeStyle='#ff4f20';c.lineWidth=firing?9:2;c.shadowColor='red';c.shadowBlur=12;
  if(!firing)c.setLineDash([9,8]);
  c.beginPath();c.moveTo(b.x,b.y-60);c.lineTo(edge,343);c.lineTo(p.x>b.x?cam+960:cam,343);c.stroke();
  if(firing){c.strokeStyle='white';c.lineWidth=3;c.stroke()}
  c.restore();
  if(!firing)label('▲  JUMP',p.x,Math.max(100,p.y-100),17,'#fff6cc','center')
 }
}
function drawTank(f){
 if(!f.rise)return;
 const floor=f.base-f.y,age=t-f.lift;
 c.save();
 c.scale(f.x<p.x?-1:1,1);
 c.filter='none';
 c.fillStyle='rgba(8,8,4,'+(.77*f.rise)+')';
 c.beginPath();c.ellipse(0,floor,52,5,0,0,Math.PI*2);c.fill();
 c.beginPath();c.rect(-68,-60,136,60+floor);c.clip();
 const recoil=Math.max(0,(f.cd-97)/8);
 c.imageSmoothingQuality='high';
 if(f.flash>0)c.filter='brightness(1.85)';
 c.drawImage(art.tank,-54+recoil*3,-28,108,61);
 c.filter='none';
 if(age<38){
  for(let i=0;i<19;i++){
   const u=(age-i*.4)/30;
   if(u<0||u>1)continue;
   const x=(i%2?1:-1)*(18+i%5*6+u*24);
   c.globalAlpha=.7*(1-u);
   circle(x,floor-(15+i%6*4)*4*u*(1-u),1+i%3,i%2?'#b69a61':'#77592e')
  }
  c.globalAlpha=1
 }
 c.globalCompositeOperation='lighter';
 const charge=Math.max(0,1-f.cd/24);
 glow(-11,-12,7+charge*12,'#ff2b0b');
 glow(-47,-7,6+charge*12+recoil*20,'#ff4310');
 c.restore()
}
function drone(f){
 if(f.big){drawSentinel(f);return}
 if(f.tank&&!f.rise)return;
 c.save();c.translate(f.x,f.y);
 if(f.x<p.x&&!f.tank)c.scale(-1,1);
 c.filter="brightness(1.28)";if(f.flash>0){c.filter='brightness(2.6)';f.flash--}
 if(f.tank){drawTank(f);c.restore();return}
 c.drawImage(art.drone,0,180,875,440,-39,-21,78,40);
 c.filter='none';c.globalCompositeOperation='lighter';
 glow(-10,4,f.cd<24?26:12,'#ff3515');
 c.restore()
}
function render(){
 sky();
 if(cam>=4200&&boss.age&&boss.hp>0){
  box(0,0,960,480,boss.rage?'#35040575':'#08071061');
  for(let i=0;i<64;i++)circle((i*159)%960,480-(i*61+t*1.4)%480,1+i%2,'#ff813291')
 }
 c.save();c.translate(-cam,0);
 for(const [x,y,w] of land)if(x+w>=cam-140&&x<=cam+1100)island(x,y,w);
 for(const [x,y] of cells){
  let z=y+sin(t*.05)*4;
  glow(x,z,27,'#ffcb49');box(x-12,z-9,24,18,gradient(z-9,18,'#ffdb65','#a4690a'));box(x-6,z-2,12,4,dark);box(x-2,z-6,4,12,dark)
 }
 for(const f of foes)if(f.hp>0&&abs(f.x-cam-480)<600)drone(f);
 runner();
 c.save();c.globalCompositeOperation='lighter';
 for(const b of bolts){
  glow(b.x,b.y,b.good?11:b.heavy?24:17,b.good?'#ffe694':'#ff3104');
  c.strokeStyle=b.good?'#fff3ba':'#ff8250';c.lineWidth=b.good?2:b.heavy?6:4;
  c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.x-b.vx*1.8,b.y-b.vy*1.8);c.stroke()
 }
 for(const d of dust)circle(d.x,d.y,d.ttl*.09,d.col);
 c.restore();c.restore();
 for(let i=0;i<22;i++){
  const x=i*351-136-cam*1.32;
  if(x>-350&&x<980)c.drawImage(art.fern,x,423+28*sin(i*9),295,148)
 }
 let shade=c.createRadialGradient(480,244,170,480,244,555);
 shade.addColorStop(0,'#00000000');shade.addColorStop(1,'#020f0b64');
 box(0,0,960,480,shade);
 box(0,0,960,90,gradient(0,90,'#030e0dea','#06151000'));
 label('01   /   RIVER GORGE',24,32,14,'#fffbe7');
 for(let i=0;i<6;i++)box(24+i*25,43,22,5,i<p.hp?'#ffb249':'#3b4541');
 box(350,28,260,3,'#ffffff50');box(350,28,260*Math.min(p.x/5040,1),3,'#ffb249');
 label(String(score).padStart(6,'0'),936,38,20,'white','right');
 if(cam>=4200&&boss.age&&boss.hp>0){
  box(292,59,376,42,'#100809e0');
  label(boss.rage?'THE WARDEN   /   OVERDRIVE':'THE WARDEN',480,79,15,'#ffdec4','center');
  box(305,87,350*boss.hp/64,5,boss.rage?'#ff2518':orange)
 }
 if(mode==='ready'){box(318,420,324,36,'#07110edb');label('MOVE, JUMP OR FIRE TO START   ›',480,443,14,'#fff6dc','center')}
 if(['paused','win','lost'].includes(mode)){box(0,0,960,480,'#041426bb');label({win:'STAGE CLEAR',lost:'SIGNAL LOST',paused:'PAUSED'}[mode],480,239,48,'#fffbd9','center');label(mode==='paused'?'P  /  RESUME':'ENTER  /  RESTART',480,285,18,mint,'center')}
}
let last=0,acc=0;
function loop(now){acc+=Math.min(80,now-last);last=now;while(acc>=1000/60){step();acc-=1000/60}render();requestAnimationFrame(loop)}
start();
box(0,0,960,480,dark);label('LOADING RIVER GORGE',480,240,16,'white','center');
Promise.all(['actor','fern','drone','bg','rock','warden','tank'].map(name=>{
 const image=art[name]=new Image();image.src='/assets/gorge/'+name+'.png';return image.decode()
})).then(()=>{start();requestAnimationFrame(loop)}).catch(()=>el('note').textContent='Unable to load the stage. Reload to retry.');
})();
