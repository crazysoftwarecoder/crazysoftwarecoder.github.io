import {gameEffects} from './effects.js'
import {prepare} from './prepare.js'
import {firstPerson} from './hands.js'
import {outings} from './outings.js?v=4'
import {neighbors} from './neighbors.js?v=7'
import {installWorldTaste} from './world-taste-hook.js'
import {fireBowl} from './embers.js'
import {daylight} from './daylight.js'
import {headlands} from './coast.js'
import {traffic} from './traffic.js'
import {gardenBeds,lawn} from './landscape.js?v=4'
import {onLand} from './district.js?v=4'
import {officeX,inOffice} from './office.js'
import {pendants} from './breeze.js'
import {soundscape} from './surf.js?v=3'
import {rituals} from './rituals.js?v=4'
import {finish,porchProbe} from './finish.js?v=2'
import * as T from '../alps/three.module.min.js'
import {house} from './house.js?v=7'
import {bay} from './bay.js?v=2'

const $=id=>document.getElementById(id),PI=Math.PI
// Three's manager counts textures and model files, including cached responses.
// The final third covers uploads, shader compilation and drawing all sides.
const veil=$('veil'),progress=$('progress'),manager=T.DefaultLoadingManager
let loading=true
const assetsReady=new Promise(resolve=>{manager.onLoad=resolve})
function report(value,phase){
 if(!loading)return
 progress.value=Math.max(progress.value,value)
 $('percent').textContent=progress.value+'%'
 $('phase').textContent=phase
}
report(10,'Building the waterfront')
manager.onProgress=(_,loaded,total)=>{
 report(20+Math.floor(48*loaded/total),'Loading scenery')
}
function reveal(){
 if(!loading)return
 loading=false
 firstFrame=epoch=performance.now()
 manager.onProgress=manager.onLoad=undefined
 veil.classList.add('done')
 setTimeout(()=>veil.remove(),460)
 wake()
}
const scene=new T.Scene(),cam=new T.PerspectiveCamera(68,1,.035,520)
const touch=matchMedia('(pointer:coarse)').matches
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
const canvas=renderer.domElement
$('view').append(canvas)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
const hemi=new T.HemisphereLight(0xc7ddff,0xa68465,1.9),sun=new T.DirectionalLight(0xffdea6,2.45)
scene.add(hemi,sun)
sun.position.set(-35,35,-60)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-18,right:18,bottom:-18,top:18,near:.25,far:165})
sun.shadow.mapSize.setScalar(touch?2048:4096);sun.shadow.normalBias=.008;sun.shadow.bias=-.0002
const sea=bay(scene)
const composite=finish(renderer,cam,touch)
const {timber,radio,pilot,props,solid,lights,seats,fans,anchors,neighborhood}=house(scene)
gardenBeds(scene,renderer).catch(e=>console.warn('Garden assets unavailable',e))
headlands(scene)
const blades=lawn(scene)
const drive=traffic(scene),fire=fireBowl(scene)
const indirect=daylight(scene)
const hands=firstPerson(scene,cam)
const effects=gameEffects(cam)
const actions=rituals(scene,cam,props,radio,pilot,soundscape,hands,effects)
const locals=neighbors(scene,cam,hands,effects)
let transition=null
const deskSeats=seats.filter(s=>s.office)
const sway=pendants(scene,anchors)
const reflectPorch=porchProbe(scene,renderer)
const locations=[
 ['Front porch',-.04,3.4,-5.53,1.025,-.143],
 ['Living room',-.85,3.4,2.18,-.39,-.14],
 ['Bedroom',-3.12,3.4,-.64,.56,-.105],
 ['Carport',-4.09,0,5.93,-.24,-.186],
 ['Beach lounge',2.32,0,-5.52,-.67,-.16],
 ['Jetty',.81,0,-20.86,-1.99,-.82],
 ['Shoreline',13.82,0,-11.42,2.265,.224],
 ['Beach surf',-.63,0,-17.84,1.19,-.177],
 ['Ocean office',officeX+1.86,3.4,.44,.531,-.225],
 ['Backyard',-6.74,0,26.3,-.495,.044],
 ['Ocean Avenue',-4.77,0,37.88,1.91,.015],
 ['Bay Street',2.17,0,49.88,3.14,.048],
 ['Pier view',-33,0,-10.1,.737,.042],
 ['Cedar Street',-.47,0,79.33,1.53,.01],
 ['Coast flight',29,24,44,.74,-.523]
]
const flight=locations.length-1
let flightAngle=.74,flightOffset=0
let index=0,yaw=0,pitch=0,feet=new T.Vector3(),target=null,dusk=0,evening=false
let sitting=null,restore,joy={x:0,y:0},drag=null,lastAction=performance.now(),lastT=0
const dialog=$('panel'),keys=new Set()
const clamp=T.MathUtils.clamp
function resize(){
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 renderer.setPixelRatio(Math.max(1,Math.min(devicePixelRatio,touch?1.75:2,Math.sqrt((touch?1350000:4600000)/(innerWidth*innerHeight)))))
 renderer.setSize(innerWidth,innerHeight)
}
resize();addEventListener('resize',resize)
function wake(){lastAction=performance.now();document.body.classList.remove('quiet')}
// Keep the controls visible while a seated visitor uses a touch action.
document.addEventListener('pointerdown',wake,true)
const trip=outings(scene,cam,timber,keys,hands,effects,()=>{
 target=drag=null;actions.reset();wake()
},boat=>{
 if(boat)goto(5)
 wake()
},()=>goto(0))
function goto(i){
 if(trip.active)return
 index=(i+locations.length)%locations.length
 const [name,x,y,z,a,p]=locations[index]
 transition=null;actions.reset()
 flightAngle=a;flightOffset=0
 feet.set(x,y,z);yaw=a;pitch=p;sitting=null;target=null
 cam.position.copy(feet);cam.position.y+=1.6
 actions.tick(0,null,0,false,index===1)
 $('location').textContent=name
 dialog.close();wake()
}
const options=new URLSearchParams(location.search)
goto(options.get('view')==='coast'?flight:0)
if(options.get('light')!=='day'){
 evening=true;dusk=1
 $('light').lastElementChild.textContent='Dusk'
}
let meter,frames=0,epoch=0,firstFrame=0
if(options.has('stats')&&options.get('hud')!=='0'){
 meter=document.createElement('output')
 meter.style.cssText='position:fixed;top:90px;left:3%;padding:7px;background:#132223cc;font:12px monospace;pointer-events:none'
 document.body.append(meter)
}
function surface(x,z,upper){
 if(x>8.12 && x<9.36 && z>=-4.82 && z<=2.02)return 3.4*(2.02-z)/6.84
 if(upper){
  if(x>=7.5 && x<9.36 && z> -7.34 && z< -4.79)return 3.4
  if(x> -12.62 && x< -7.45 && z> -4.17 && z<1.37)return 3.4
  if(Math.abs(x)<7.59 && z> -7.32 && z<6.02)return 3.4
 }else if(onLand(x,z)||(Math.abs(x)<.925 && z>=-24.7 && z< -11.39))return 0
}
function move(dx,dz){
 const x=feet.x+dx,z=feet.z+dz
 const upper=feet.y>1.7,y=surface(x,z,upper)
 if(y==null||Math.abs(y-feet.y)>.18)return false
 if(solid.some(b=>b.up===upper&&Math.abs(b.x-x)<b.w*.5+.19&&Math.abs(b.z-z)<b.d*.5+.19))return false
 feet.set(x,y,z);return true
}
function nearest(){
 const zone=heading()
 if(![0,1,4,8,9].includes(zone))return
 let best,range=4.2
 for(const seat of seats){
   if(seatZone(seat)!==zone)continue
   const distance=Math.hypot(feet.x-seat.x,feet.z-seat.z)
   if(distance<range){best=seat;range=distance}
 }
 return best
}
function seatZone(s){
 if(s.garden)return 9
 if(s.office)return 8
 if(s.y<3)return 4
 return s.porch||s.z< -3.8?0:1
}
function easeTo(pos,a,p,mode){
 const turn=Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw))
 transition={from:feet.clone(),pos,a:yaw,turn,p:pitch,tilt:p-pitch,mode,t:0,
   duration:matchMedia('(prefers-reduced-motion: reduce)').matches?.16:.78+Math.min(.55,feet.distanceTo(pos)*.15)}
 actions.reset();target=null;wake()
}
function advance(dt){
 const m=transition
 if(!m)return
 m.t=Math.min(1,m.t+dt/m.duration)
 const t=m.t,k=T.MathUtils.smoothstep(t,0,1)
 feet.lerpVectors(m.from,m.pos,k)
 const height=m.mode==='rise'?T.MathUtils.smoothstep(t,0,.72):T.MathUtils.smoothstep(t,.28,1)
 feet.y=T.MathUtils.lerp(m.from.y,m.pos.y,height)+(m.mode==='swap'?.26*Math.sin(k*PI):-.043*Math.sin(k*PI))
 yaw=m.a+m.turn*k
 pitch=m.p+m.tilt*k-.099*Math.sin(k*PI)
 if(t===1){
   transition=null
   if(m.mode==='sit'&&started)window.gtag?.('event','stillwater_sit')
 }
}
function stand(){
 if(sitting){
   easeTo(restore,yaw,pitch,'rise')
   sitting=null
 }
 wake()
}
function takeChair(s){
 if(!s||transition)return
 if(!sitting)restore=feet.clone()
 easeTo(new T.Vector3(s.x,s.y-1.6,s.z),s.a,s.office?-.244:s.garden?-.237:-.094,sitting?'swap':'sit')
 sitting=s
}
function sit(){
 if(trip.active)return
 if(index===flight){goto(9);return}
 if(transition)return
 if(sitting)stand()
 else takeChair(nearest())
}
$('sit').onclick=sit
function heading(){
 if(index===flight)return flight
 if(sitting)return seatZone(sitting)
 if(sitting?.office || (feet.y>1.65 && inOffice(feet.x,feet.z)))return 8

 if(feet.y>1.65)return feet.z< -3.8?0:feet.x< -6.5?0:feet.x< -2.6?2:1
 if(feet.z>74)return 13
 if(feet.z>49)return 11
 if(feet.z>35||Math.abs(feet.x)>18&&feet.z>-8)return 10
 if(feet.z>7.25)return 9
 if(feet.x< -18)return 12
 if(feet.z< -11.5)return feet.z> -19?7:5
 if(Math.abs(feet.x)>8||feet.z< -7.3)return 6
 return feet.x<0||feet.z>2?3:4
}
function switchChair(){
 if(sitting?.office)takeChair(deskSeats.find(s=>s!==sitting))
}
const swap=document.createElement('button')
swap.id='swap';swap.textContent='Swap';swap.title='Switch chair (C)'
swap.hidden=true;swap.onclick=switchChair;$('sit').after(swap)
function point(e){
 if(index===flight)return
 const ray=new T.Raycaster(),v=new T.Vector3()
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 if(transition||trip.hit(ray)||actions.hit(ray.ray))return
 if(!sitting&&heading()===8){
  for(const seat of deskSeats){
   const bounds=new T.Box3(new T.Vector3(seat.x-.404,3.43,seat.z-.36),new T.Vector3(seat.x+.404,4.93,seat.z+.43))
   if(ray.ray.intersectsBox(bounds)){takeChair(seat);return}
  }
 }
 if(sitting){stand();return}
 const level=feet.y>1.7?3.4:0
 if(ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-level),v)&&v.distanceTo(feet)<28){
  stand();target=v
 }
}
canvas.onpointerdown=e=>{
 wake();canvas.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:yaw,p:pitch,far:false}
}
canvas.onpointermove=e=>{
 wake();if(!drag||drag.id!==e.pointerId)return
 if(trip.active){
   trip.look(e.clientX-drag.x,e.clientY-drag.y)
   drag.x=e.clientX;drag.y=e.clientY;drag.far=true;return
 }
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.hypot(dx,dy)>4)drag.far=true
 if(index===flight)flightOffset+=drag.a-dx*.004-yaw
 yaw=drag.a-dx*.004;pitch=clamp(drag.p-dy*.004,-1.4,1.38)
}
canvas.onpointerup=e=>{if(drag?.id===e.pointerId&&!drag.far)point(e);drag=null}
canvas.onpointercancel=()=>drag=null
canvas.onwheel=e=>{if(trip.active)return;cam.fov=clamp(cam.fov+e.deltaY*.024,33,87);cam.updateProjectionMatrix();wake()}
$('stick').onpointerdown=e=>{$('stick').setPointerCapture(e.pointerId);if(!trip.active)stand();target=null}
$('stick').onpointermove=e=>{
 const s=$('stick');if(!s.hasPointerCapture(e.pointerId))return
 const r=s.getBoundingClientRect()
 joy.x=clamp((e.clientX-r.x-48)/37,-1,1);joy.y=clamp((e.clientY-r.y-48)/37,-1,1)
 s.firstChild.style.transform='translate('+joy.x*29+'px,'+joy.y*29+'px)'
}
$('stick').onlostpointercapture=()=>{joy.x=joy.y=0;$('stick').firstChild.style.transform=''}
function toggle(){
 evening=!evening;$('light').lastElementChild.textContent=evening?'Dusk':'Day';wake()
}
$('light').onclick=toggle
$('full').onclick=async()=>{
 if(document.fullscreenElement)await document.exitFullscreen()
 else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
 else document.body.classList.toggle('immersive')
 wake()
}
document.onfullscreenchange=()=>{document.body.classList.toggle('immersive',!!document.fullscreenElement);wake()}
document.onkeydown=e=>{
 if(loading||dialog.open||e.metaKey||e.ctrlKey||e.altKey)return
 const k=e.key.toLowerCase()
 if(!e.repeat)trip.key(k)
 if(trip.active&&!['f','t','?'].includes(k)){
   if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault()
   keys.add(k);wake();return
 }
 if(!e.repeat){
  actions.key(k)
  if(k==='y')locals.greet()
  if(k==='e')sit()
  if(k==='c')switchChair()
  if(k==='f')$('full').click()
  if(k==='t')toggle()
  if(k==='escape'){stand();document.body.classList.remove('immersive')}
  if(k==='?')$('help').click()
 }
 if(['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
  e.preventDefault();stand();target=null
 }
 keys.add(k);wake()
}
document.onkeyup=e=>keys.delete(e.key.toLowerCase())
window.onblur=()=>{keys.clear();drag=null;target=null}
$('prev').onclick=()=>goto(index-1)
$('next').onclick=()=>goto(index+1)
$('home').onclick=()=>goto(1)
$('close').onclick=()=>dialog.close()
function panel(title,body){
 keys.clear();target=null;dialog.querySelector('h2').textContent=title
 $('content').innerHTML=body
 dialog.showModal()
}
$('help').onclick=()=>{
 panel('Take your time','<p>Drag to look around. Click or tap a clear spot on the floor to walk there. On a keyboard use WASD or the arrow keys, and hold Shift to walk faster. Scroll to zoom.</p><p>Use the arrows beside your location to jump between rooms, the beach and the neighborhood. Follow the balcony to the outside stairs. Use the joystick on touchscreens.</p><p><b>E</b> &nbsp; Sit in the nearest seat or stand<br><b>G</b> &nbsp; Sip a drink within reach<br><b>H</b> &nbsp; Smoke a nearby cigar<br><b>Y</b> &nbsp; Greet each walker once per pass from the balcony<br><b>R</b> &nbsp; Toggle the living-room jazz radio<br><b>C</b> &nbsp; Switch office chairs<br><b>T</b> &nbsp; Day or dusk<br><b>F</b> &nbsp; Fullscreen</p><p><label><input type="checkbox" id="voices"> Spoken greetings</label><br><label><input type="checkbox" id="effectsEnabled"> Drone, drinks, cigar and wildlife sounds</label></p><p><b>P</b> &nbsp; Pick up the drone on the front porch. Fly with WASD, climb with Space, descend with Shift. A crash means a ten-minute wait for delivery.</p><p><b>B</b> &nbsp; Board at the jetty. W/S row forward or back, A/D steer. Drag to look around. Use the joystick on touchscreens. Press Escape to return from either outing.</p><p>The speaker switches on waves, footsteps, birdsong and yard animals. Action sounds play independently. The radio beside the sofa plays independently.</p><p>When seated or in fullscreen, the controls fade away. Move the pointer or tap to bring them back.</p>')
 $('effectsEnabled').checked=!effects.muted
 $('effectsEnabled').onchange=e=>{effects.muted=!e.target.checked}
 $('voices').checked=locals.voices
 $('voices').onchange=e=>{locals.voices=e.target.checked}
}
dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}}
const key=(a,b)=>Number(keys.has(a)||keys.has(b))
const daySky=new T.Color(0xc7ddff),nightSky=new T.Color(0xa9c4e8)
const soil=new T.Color(0xa68465),sandGlow=new T.Color(0x5a4636)
const sunDay=new T.Color(0xffefd8),sunLow=new T.Color(0xffbf7a)
let clockTime=performance.now()*.001,timeScale=1
if(options.get('hud')==='0')document.body.classList.add('clean')
const views={
 hero:{place:0,angle:1.025,tilt:-.143,fov:68,sunset:true},
 wide:{place:6,angle:2.269,tilt:.207,fov:71},
 detail:{place:9,seat:true,fov:68,sunset:true},
 street:{place:11,fov:63},
 motion:{place:7,angle:1.19,tilt:-.177,fov:66,sunset:true}
}
export const ready=Promise.all([assetsReady,effects.ready]).then(async()=>{
 report(68,'Preparing textures')
 await prepare(renderer,scene,cam,frame,report)
 report(100,'Ready')
 requestAnimationFrame(ms=>{
   reveal()
   frame(ms)
 })
})
installWorldTaste({
 ready,
 cameras:views,
 setTimeScale(value){if(Number.isFinite(value))timeScale=clamp(value,0,1)},
 setView(view){
   drag=null;keys.clear();joy.x=joy.y=0
   goto(view.place)
   if(view.seat){takeChair(seats.find(s=>s.garden&&s.x===6.5));advance(10)}
   if(view.angle!=null)yaw=view.angle
   if(view.tilt!=null)pitch=view.tilt
   if(evening!==!!view.sunset)toggle()
   dusk=Number(evening)
   cam.fov=view.fov;cam.updateProjectionMatrix()
   // Allow the new view, shadow map and reflection probe to settle.
   return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 }
})
// One start per visit, on the first player input after the scene renders.
let started=false
function firstInput(e){
 if(loading||!epoch||started||!e.isTrusted||e.target.closest?.('a,dialog,#help'))return
 if(e.type==='keydown'&&(e.metaKey||e.ctrlKey||e.altKey||!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','e','t','r','y','p','b','enter',' '].includes(e.key.toLowerCase())))return
 started=true
 for(const type of ['pointerdown','keydown','wheel'])document.removeEventListener(type,firstInput,true)
 window.gtag?.('event','stillwater_start')
}
for(const type of ['pointerdown','keydown','wheel'])document.addEventListener(type,firstInput,{capture:true,passive:true})
function frame(ms){
 renderer.info.reset()
 const now=ms*.001,dt=Math.max(0,Math.min(now-lastT,.05))*timeScale
 if(lastT>0)clockTime+=Math.max(0,now-lastT)*timeScale
 else clockTime=now
 lastT=now
 const t=clockTime
 dusk+=((evening?1:0)-dusk)*(1-Math.exp(-dt*3))
 indirect(dusk)
 hemi.color.copy(daySky).lerp(nightSky,dusk)
 hemi.groundColor.copy(soil).lerp(sandGlow,dusk)
 hemi.intensity=1.02-dusk*.52;sun.intensity=4.4-dusk*1.2
 sun.color.copy(sunDay).lerp(sunLow,dusk)
 lights.forEach(l=>l.intensity=dusk*8)
 // Track the walkable district in snapped steps to preserve near-field shadows.
 const aerial=index===flight
 const sx=aerial?0:Math.round(feet.x/12)*12,sz=aerial?12:Math.round(feet.z/12)*12
 const radius=aerial?64:22
 // Snap the short day/dusk transition to limit shadow-map renders.
 const phase=Math.round(dusk*10)/10
 const elevation=T.MathUtils.lerp(35,Math.tan(Math.PI/30)*Math.hypot(35,60),phase)
 if(sun.shadow.camera.right!==radius||sun.position.y!==elevation){
   Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius})
   sun.shadow.camera.updateProjectionMatrix()
   sun.position.y=elevation;renderer.shadowMap.needsUpdate=true
 }
 if(sun.target.position.x!==sx||sun.target.position.z!==sz){
   sun.target.position.set(sx,0,sz);sun.target.updateMatrixWorld()
   sun.position.set(sx-35,elevation,sz-60);renderer.shadowMap.needsUpdate=true
 }
 fire(t,dusk)
 neighborhood(t,dusk,feet,renderer)
 sway(t,dt,dusk)
 fans.forEach(f=>f.rotation.y=-t*.93)
 const f=key('w','arrowup')-key('s','arrowdown')-joy.y,r=key('d','arrowright')-key('a','arrowleft')+joy.x
 const speed=dt*(keys.has('shift')?5.4:2.78)
 let dx=(r*Math.cos(yaw)-f*Math.sin(yaw)),dz=(-r*Math.sin(yaw)-f*Math.cos(yaw))
 if(target){dx=target.x-feet.x;dz=target.z-feet.z;if(Math.hypot(dx,dz)<.11){target=null;dx=dz=0}}
 const dist=Math.hypot(dx,dz)
 if(index===flight){
   if(dist>0)goto(9)
   else{
     if(!drag&&!dialog.open)flightAngle+=dt*.039
     feet.set(42*Math.sin(flightAngle),23+Math.sin(2*flightAngle)*3,12+42*Math.cos(flightAngle))
     yaw=flightAngle+flightOffset
   }
 }
 advance(dt)
 let travel=0
 if(!trip.active&&dist>0&&!sitting&&!transition){
  const oldX=feet.x,oldZ=feet.z
  let k=speed/(target?dist:Math.max(1,dist))
  const moved=move(dx*k,0),movedZ=move(0,dz*k)
  travel=Math.hypot(feet.x-oldX,feet.z-oldZ)
  if((!moved||Math.abs(dx)<.01)&&(!movedZ||Math.abs(dz)<.01))target=null
 }
 const h=heading()
 if(h!==index){index=h;$('location').textContent=locations[h][0]}
 const label=index===flight?'Land':sitting?'Stand':'Sit'
 $('sit').hidden=index!==flight&&!sitting&&!nearest()
 if($('sit').textContent!==label)$('sit').textContent=label
 swap.hidden=!sitting?.office
 document.body.classList.toggle('rest',!!sitting)
 if(!trip.active&&ms-lastAction>3200&&!dialog.open)document.body.classList.add('quiet')
 if(!loading&&ms-firstFrame>8500)$('hint').style.opacity=0
 cam.position.copy(feet);cam.position.y+=1.6
 cam.rotation.set(pitch,yaw,0,'YXZ')
 hands.begin()
 trip.update(dt,t,index,!transition&&!dialog.open&&feet.z< -3.8,clamp(f,-1,1),clamp(r,-1,1))
 actions.tick(dt,transition||trip.active?null:sitting,travel,keys.has('shift'),index===1&&!transition)
 locals.update(dt,!trip.active&&!actions.busy&&index===0&&!transition&&feet.z< -3.8&&feet.y>2.7,!drag&&!travel&&!dialog.open,trip.flying,trip.quack)
 if(sitting&&sitting===deskSeats[0]&&!transition)hands.keyboard(officeX-.48,t)
 effects.tick()
 blades(cam.position)
 drive(dt,cam.position)
 sea(t,dusk,renderer,cam,sun.position,sun.target.position,trip.hull)
 reflectPorch(dusk)
 composite(scene)
 if(!loading&&meter){
   frames++
   if(ms-epoch>1500){
     meter.textContent=Math.round(frames*1000/(ms-epoch))+' fps  ·  '+canvas.width+' × '+canvas.height+'  ·  '+renderer.info.render.calls+' draws  ·  '+Math.round(renderer.info.render.triangles/1000)+'k triangles'
     frames=0;epoch=ms
   }
 }
 if(!loading)requestAnimationFrame(frame)
}
report(20,'Loading scenery')
renderer.info.autoReset=false
