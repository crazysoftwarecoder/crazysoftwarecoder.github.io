import * as T from '../alps/three.module.min.js'
import {quad,dinghy} from './craft.js?v=3'
const {sin,cos,atan2,hypot,PI}=Math
const {clamp,smoothstep,damp}=T.MathUtils
const V=(...a)=>new T.Vector3(...a)
const $=id=>document.getElementById(id)
const table=V(3.14,4.01,-5.69),controller=V(3.14,3.984,-5.406)
const rail=V(3.14,5,-7.18),hover=V(3.14,5.18,-10.6),berth=V(2.73,0,-20)
const deliveryKey='stillwater.droneDelivery'
// Flight stays on the seaward side of the house. Dimensions include rotor clearance.
function obstacle({x,y,z},boat){
 if(z>=-8.57&&Math.abs(x)<8.5&&y>=5.8)return 'roof'
 if(z>=-7.9&&Math.abs(x)<8.1)return 'balcony'
 if(Math.abs(x)<1.42&&z>=-25.3&&y<.16)return 'jetty'
 if(z>=-24.7&&z<=-11.9&&Math.abs(Math.abs(x)-1.09)<.34&&y<.82&&
    Math.abs((z+12.2)/2.45-Math.round((z+12.2)/2.45))<.14)return 'post'
 for(const [px,h,lean] of [[7,7.8,1.9],[-7,8.3,-1.7]]){
   const u=clamp(y/h,0,1)
   if(hypot(x-px-lean*u*u,z+10-.25*sin(4*u))<.41||hypot(x-px-lean,z+10,(y-h)*1.8)<1.83)return 'palm'
 }
 if(y<-.56&&hypot((x-boat.x)/1.18,(z-boat.z)/2.25)<1)return 'dinghy'
 if(z> -16&&y<.19)return 'beach'
 if(y< -1.15)return 'water'
}
function readDelivery(){
 try{return Number(localStorage.getItem(deliveryKey))||0}catch{return 0}
}
function storeDelivery(t){
 try{if(t)localStorage.setItem(deliveryKey,t);else localStorage.removeItem(deliveryKey)}catch{}
}
function ui(){
 const controls=document.createElement('div')
 controls.id='outing'
 controls.innerHTML='<div id="telemetry"></div><div id="lift"><button id="up" aria-label="Climb">↑</button><button id="down" aria-label="Descend">↓</button></div><button id="recall">Return</button>'
 controls.hidden=true
 const chat=document.createElement('output')
 chat.id='dispatch';chat.hidden=true;chat.setAttribute('role','log')
 const take=document.createElement('button')
 take.id='take';take.hidden=true;$('actions').append(take)
 document.body.append(controls,chat)
 const held=new Set()
 for(const id of ['up','down']){
   const b=$(id)
   b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);held.add(id)}
   b.onlostpointercapture=()=>held.delete(id)
 }
 return {controls,chat,take,held}
}
export function outings(scene,cam,wood,keys,hands,prepare,disembark,porch){
 const {drone,pad,sticks,rotors}=quad(scene)
 const {boat,rock,oars,hull}=dinghy(scene,wood)
 const {controls,chat,take,held}=ui()
 const calls=new Audio('/assets/shore/squawk.mp3'),impact=new Audio('/assets/shore/impact.mp3')
 let muted=false,delivered=false
 let mode='',age=0,due=readDelivery(),notice=0,zone=-1,lastCall=-10,clock=0
 let speed=0,turn=0,heading=0,pan=0,tilt=0,orderMessage=''
 const velocity=V(),goal=V(),origin=new T.Camera(),view=new T.Camera()
 const p=drone.position,b=boat.position
 b.copy(berth);p.copy(table);pad.position.copy(controller)
 drone.visible=!due
 function say(line,seconds=5){
   chat.textContent=line;chat.hidden=false;notice=Date.now()+seconds*1000
 }
 function play(clip){
   if(muted)return
   clip.currentTime=0;clip.play().catch(()=>{})
 }
 function quack(){
   if(clock-lastCall<2.4)return
   lastCall=clock
   calls.playbackRate=.91+Math.random()*.17
   play(calls)
 }
 function state(next){
   mode=next;age=0
   controls.hidden=!mode
   controls.dataset.mode=mode
   document.body.classList.toggle('piloting',!!mode)
   controls.classList.toggle('rowing',rowing())
   $('recall').hidden=!['fly','row'].includes(mode)
   $('recall').textContent=rowing()?'Return to jetty':'Land drone'
   held.clear()
 }
 const rowing=()=>['board','row','dock','stepOff'].includes(mode)
 function begin(){
   if(mode||take.hidden)return
   if(zone===0&&due){
     say('Replacement drone on the way · '+remaining());return
   }
   origin.position.copy(cam.position);origin.quaternion.copy(cam.quaternion)
   prepare();keys.clear()
   if(zone===0){chat.hidden=true;delivered=false}
   if(zone===5){state('board');pan=tilt=0}
   else state('pickup')
 }
 take.onclick=begin
 function remaining(){
   const n=Math.max(0,Math.ceil((due-Date.now())/1000))
   return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 }
 function recall(){
   if(mode==='fly'){
     state('return');velocity.setScalar(0)
     route.push(V(p.x,p.y,-14),V(p.x,5.18,-14),V(hover.x,hover.y,-14),hover)
   }
   if(mode==='row'){state('dock');speed=turn=0}
 }
 $('recall').onclick=recall
 function finish(onBoat){
   state('');keys.clear()
   for(const rotor of rotors)rotor.disc.visible=false
   pad.position.copy(controller);pad.rotation.set(0,0,0)
   p.copy(table);velocity.setScalar(0);drone.rotation.set(0,0,0)
   drone.visible=!due
   disembark(onBoat)
 }
 function crash(what){
   state('crash');play(impact)
   due=Date.now()+600000;storeDelivery(due)
   orderMessage=what==='water'?'Splash!':'Drone hit the '+what+'.'
   say(orderMessage+' I ordered a new drone. Delivery in 10 minutes.',8)
   velocity.multiplyScalar(-.32);velocity.y=1.86
 }
 function aircraft(dt,f,r){
   const vertical=Number(keys.has(' ')||keys.has('q')||held.has('up'))-Number(keys.has('shift')||keys.has('e')||held.has('down'))
   const v=velocity
   if(mode==='pickup'){
     const k=smoothstep(age,.52,2.25)
     p.lerpVectors(table,hover,k)
     p.y+=.36*sin(k*PI)
     if(age>2.26)state('fly')
   }else if(mode==='fly'){
     v.lerp(goal.set(r*5,vertical*3.2,-f*5.6),1-Math.exp(-dt*6))
     p.addScaledVector(v,dt)
     p.x=clamp(p.x,-22,22);p.y=Math.min(p.y,18);p.z=clamp(p.z,-55,-7.8)
     const hit=obstacle(p,b)
     if(hit)crash(hit)
   }else if(mode==='return'){
     // Clear the eaves first, cross the bay beyond both palms, then enter the rail opening.
     const dest=route[0],distance=p.distanceTo(dest)
     p.lerp(dest,Math.min(1,dt*10/Math.max(distance,.01)))
     if(distance<.03){route.shift();if(!route.length)state('land')}
   }else if(mode==='land'){
     const k=smoothstep(age,0,1.55)
     p.lerpVectors(hover,table,k);p.y+=.32*sin(k*PI)
     if(age>1.65){finish(false);return}
   }else if(mode==='crash'){
     v.y-=10*dt;p.addScaledVector(v,dt)
     drone.rotation.x+=dt*9;drone.rotation.z+=dt*6
     if(p.y< -1.5||age>1.48)drone.visible=false
     if(age>1.95){finish(false);return}
   }
   if(mode!=='crash')drone.rotation.set(v.z*.038,0,-v.x*.045)
   for(const {blade,disc,sign} of rotors){
     disc.visible=mode!=='crash'&&mode!==''
     blade.rotation.y+=sign*dt*(disc.visible?84:0)
   }
   // The observer leans over the rail and turns their head. Never attach the camera to the aircraft.
   const k=mode==='pickup'?smoothstep(age,0,.67):mode==='land'?1-smoothstep(age,1.1,1.6):1
   view.position.copy(rail)
   // Lean just beyond the balusters to keep low flights visible.
   view.position.z-=.68*smoothstep(Math.abs(p.y-rail.y),.42,2)
   if(mode==='crash')view.position.z=-7.18
   // Blend via a side-on view of the table so takeoff never passes through the eye.
   const inspect=mode==='pickup'||mode==='land'
   if(inspect){
     view.position.lerp(goal.set(2.23,5,-5.42),1-smoothstep(-p.z,5.75,9.7))
   }
   view.lookAt(p)
   cam.position.lerpVectors(origin.position,view.position,k)
   cam.quaternion.copy(origin.quaternion).slerp(view.quaternion,k)
   controls.classList.toggle('distant',p.distanceToSquared(rail)>85)
   const lift=mode==='pickup'?smoothstep(age,.55,1.42):mode==='land'?smoothstep(-p.z,5.75,9):1
   const scale=Math.max(1,.815/cam.aspect)*Math.tan(34*PI/180)/Math.tan(cam.fov*PI/360)
   goal.set(0,-.126*Math.max(1,scale),-.351*scale).applyQuaternion(cam.quaternion).add(cam.position)
   pad.position.lerpVectors(controller,goal,lift)
   pad.quaternion.identity().slerp(cam.quaternion,lift)
   pad.rotateX(.58*lift)
   sticks[0].rotation.x=-vertical*.43;sticks[1].rotation.set(-f*.44,0,-r*.44)
   hands.pilot(pad,sticks,lift)
 }
 const route=[]
 function row(dt,f,r){
   if(mode==='board'&&age>1.35)state('row')
   if(mode==='row'){
     turn=damp(turn,-r*1.22,4,dt);heading+=turn*dt
     speed=damp(speed,3.14*f,f?2.2:1.27,dt)
     const fromDock=b.z> -27
     b.x-=sin(heading)*speed*dt;b.z-=cos(heading)*speed*dt
     b.z=clamp(b.z,-49,-19.6);b.x=clamp(b.x,-19,19)
     // Leave a turning circle around the posts. Approach the berth down the starboard lane.
     if(b.z> -27&&b.x<2.73){
       if(!fromDock)b.z=-27
       else b.x=2.73
     }
   }
   if(mode==='dock'){
     const dest=b.z<=-27&&Math.abs(b.x-berth.x)>.03?goal.set(berth.x,b.y,-27):goal.set(berth.x,b.y,berth.z)
     const angle=atan2(b.x-dest.x,b.z-dest.z)
     const error=atan2(sin(angle-heading),cos(angle-heading))
     const dist=b.distanceTo(dest)
     heading+=clamp(error,-dt*2,dt*2)
     speed=Math.abs(error)<.32?Math.min(4.5,dist/Math.max(.001,dt)):0
     b.lerp(dest,Math.min(1,speed*dt/Math.max(.001,dist)))
     pan=damp(pan,0,4,dt);tilt=damp(tilt,0,4,dt)
     if(hypot(b.x-berth.x,b.z-berth.z)<.03){
       b.x=berth.x;b.z=berth.z;speed=0;state('stepOff')
       heading=atan2(sin(heading),cos(heading))
     }
   }
   if(mode==='stepOff'){
     heading=damp(heading,0,5,dt)
     if(age>1.45){heading=0;boat.rotation.y=0;finish(true);return}
   }
   boat.rotation.y=heading
   view.position.set(0,1.57,cam.aspect<.8?1.255:.94);boat.localToWorld(view.position)
   view.rotation.set((cam.aspect<.8?-.41:-.445)+tilt+boat.rotation.x*.47,heading+pan,boat.rotation.z*.55,'YXZ')
   const mix=mode==='board'?smoothstep(age,0,1.35):mode==='stepOff'?1-smoothstep(age,0,1.44):1
   cam.position.lerpVectors(origin.position,view.position,mix)
   cam.quaternion.copy(origin.quaternion).slerp(view.quaternion,mix)
   hands.paddle(oars,boat,smoothstep(mix,.58,1))
 }
 function update(dt,t,index,ready,f,r){
   zone=index;clock+=dt;age+=dt
   if(due&&Date.now()>=due){
     due=0;storeDelivery(0);drone.visible=true
     delivered=true
   }
   if(delivered&&!mode&&!document.hidden&&!$('panel').open){
     say('Delivery · Your new drone is on the balcony.',30)
     const pickup=document.createElement('button')
     pickup.textContent='Pick up drone'
     pickup.onclick=()=>{
       if(mode)return
       porch();zone=0;take.hidden=false;begin()
     }
     chat.append(pickup);delivered=false
   }
   if(notice&&Date.now()>notice){chat.hidden=true;notice=0}
   take.hidden=!!mode||!ready||(zone!==0&&zone!==5)
   const title=zone===5?'Board boat · B':due?'Drone · '+remaining():'Pick up drone · P'
   if(take.textContent!==title)take.textContent=title
   rock(t,dt,speed/3.14,turn/1.22)
   if(!mode)return
   if(rowing())row(dt,f,r)
   else aircraft(dt,f,r)
   const text=mode==='fly'?'Drone   ·   '+Math.round(p.distanceTo(rail))+' m away   ·   '+(p.y+1.35).toFixed(1)+' m high':
     mode==='row'?'Rowboat   ·   '+Math.round(hypot(b.x-berth.x,b.z-berth.z))+' m from jetty':
     ({board:'Boarding',dock:'Returning to jetty',stepOff:'Mooring',pickup:'Taking off',return:'Returning home',land:'Landing',crash:'Signal lost'})[mode]
   if(text&&$('telemetry').textContent!==text)$('telemetry').textContent=text
 }
 return {update,quack,hull,get active(){return !!mode},get flying(){return mode==='fly'?p:null},
   get muted(){return muted},set muted(value){muted=value},
   key(k){
     if(!mode&&((zone===0&&k==='p')||(zone===5&&(k==='b'||k==='e'))))begin()
     else if(k==='escape'||k==='b'||k==='p')recall()
   },
   look(dx,dy){if(mode==='row'){pan-=dx*.005;tilt=clamp(tilt-dy*.005,-1.12,1.42)}},
   hit(ray){
     if(mode)return true
     if(take.hidden)return false
     if(ray.intersectObjects(zone===5?[boat]:[drone,pad],true).length){begin();return true}
     return false
   }}
}
