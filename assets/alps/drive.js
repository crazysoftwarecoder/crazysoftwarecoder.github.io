import {preview as showDrive} from './showcase.js?v=storm1'
import {advanceIntro} from './photo.js?v=return1'
import {radio} from './radio.js'
import {newTraffic,advanceTraffic} from './traffic.js?v=m4280'
import {tour} from './tour.js?v=m4280'
import {createSound} from './sound.js?v=m4280'
import {world} from './world.js?v=m4280'
import {step,createCar,lengthM,sprintStart,curvature,snow,grade} from './physics.js?v=m4280'
const $=s=>document.querySelector(s)
function startCar(){return {...createCar(),traffic:newTraffic()}}
let hood=0,a=startCar(),state='ready',render
const keys=new Set(),touches=new Map(),go=$('#go')
const held=k=>keys.has(k)||[...touches.values()].includes(k)
const updateTour=tour()
const music=radio($('#music'),$('#track'))
// Desktop scenic links are untimed previews. Starting a run always resets
// the car and traffic to the beginning, keeping clean records comparable.
const params=new URLSearchParams(location.search)
const scenic=new Map([['hero',245],['wide',3600],['eye',420],['away',2000],['pass',2297],['motion',900],['rail',940],['front',2220],['light',2378],['film',245]])
const desktop=!matchMedia('(pointer: coarse)').matches
let hideHud=desktop&&params.get('hud')==='0'
let audio,muted=false
let impactLabel, hits=0,lastHit=-5,penalty=0
function clock(s){
  s=Math.round(s*10)/10
  return Math.floor(s/60)+':'+(s%60).toFixed(1).padStart(4,'0')
}
const wreckLimit=2.15
function startWreck(){
  state='wreck'
  a.wreck=0
  a.wreckSide=a.x>0?-1:1
  a.damage.front=1
  a.impactSpeed=Math.max(a.impactSpeed||0,a.v)
  a.damage[a.wreckSide>0?'right':'left']=1
  a.gas=a.rpm=0
  a.v=Math.min(a.v,12)
  keys.clear()
  touches.clear()
  centerSteering()
  document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'))
  $('main').hidden=true
  music.pause()
  audio?.blow()
}
function menu(done=false){
  if(state!==(done?'runout':'drive'))return
  state=done?'done':'paused'
  keys.clear()
  touches.clear()
  centerSteering()
  document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'))
  audio?.pause()
  music.pause()
  $('main').hidden=true
  $('section').hidden=false
  $('section').className='overlay'
  $('small').textContent='BMW M4 European Delivery'
  $('h1').textContent=done?'Walchensee':'Paused'
  const total=a.time-(launch??a.time)+penalty
  let result=(a.s/1000).toFixed(2)+' km   ·   '+clock(total)+(hits?'   ·   '+hits+' contact'+(hits===1?'':'s')+' (+'+penalty+' s)':'   ·   Clean drive')
  if(done&&!hits){
    try{
      const best=Number(localStorage.getItem(`alpine.clean.${lengthM}`))||Infinity
      if(total<best)localStorage.setItem(`alpine.clean.${lengthM}`,String(total))
      result+=total<best?'   ·   New clean record':'   ·   Best '+clock(best)
    }catch{}
  }
  $('p').textContent=result
  $('#restart').hidden=done
  go.textContent=done?'Drive again ↗':'Resume ↗'
}
$('#restart').onclick=()=>{
  state='done'
  go.click()
}
function depart(){
  if(state!=='boarding')return
  delete a.boarding
  delete a.photoTime
  state='drive'
  $('#skipRide').hidden=true
  $('main').hidden=hideHud
}
$('#skipRide').onclick=depart
$('canvas').onclick=depart
go.onclick=()=>{
  if(state==='ready'||state==='done'||state==='wrecked')window.gtag?.('event','bmw_m4_start')
  if(state==='wrecked'){
    hood=0
    document.body.classList.remove('inside')
    $('#camera').textContent='Hood'
    state='done'
  }
  if(state==='done'){
    ending=null
    launch=null
    activeTurn=null
    a=startCar()
    hits=penalty=remainder=0
    lastHit=-5
  }
  if(state==='ready'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    state='boarding'
    a.boarding=-1
    $('#skipRide').hidden=false
  }else{
    state='drive'
    $('main').hidden=hideHud
  }
  $('section').hidden=true
  last=performance.now()
  // Open the effects session first so it cannot interrupt the music on iOS.
  try{
    if(audio)audio.resume()
    else audio=createSound()
  }finally{
    music.resume()
  }
}
$('#camera').onclick=()=>{
  hood=(Number(hood)+1)%3
  $('#camera').textContent=['Hood','Cabin','Chase'][hood]
  document.body.classList.toggle('inside',hood===2)
}
$('#pause').onclick=()=>menu()
$('#sound').onclick=e=>{
  muted=!muted
  audio?.mute(muted)
  e.currentTarget.setAttribute('aria-pressed',String(muted))
}
const key=e=>({ArrowLeft:'a',ArrowRight:'d',ArrowUp:'w',ArrowDown:'s',' ':'hand'})[e.key]||e.key.toLowerCase()
addEventListener('keydown',e=>{
  if(desktop&&state==='drive'&&key(e)==='h'&&!e.repeat){
    hideHud=!hideHud
    $('main').hidden=hideHud
  }
  if(state==='wrecked'&&!e.repeat&&['enter','r'].includes(key(e))){e.preventDefault();return go.click()}
  if(state==='boarding'&&['w','a','s','d','hand','enter','escape'].includes(key(e)))depart()
  if(state==='drive'&&key(e)==='hand')e.preventDefault()
  if(e.repeat)return
  if(state==='drive'&&key(e)==='c')return $('#camera').click()
  if(['p','escape'].includes(key(e)))return state==='drive'?menu():state==='paused'&&go.click()
  if(state==='drive'&&['w','a','s','d','hand'].includes(key(e))){
    e.preventDefault()
    keys.add(key(e))
  }
})
addEventListener('keyup',e=>keys.delete(key(e)))
const controls=[...document.querySelectorAll('[data-key]')]
// Give the left thumb exclusive control until it lifts. The other thumb
// can move between pedals without changing the steering position.
const slider=$('#steering')
let owner=null
function centerSteering(){
  owner=null
  slider.value=0
}
function steer(e){
  if(e.pointerId!==owner)return
  const rect=slider.getBoundingClientRect()
  const travel=rect.width/2-23
  slider.value=Math.round(100*(e.clientX-rect.left-rect.width/2)/travel)
}
slider.onpointerdown=e=>{
  e.preventDefault()
  if(owner!==null||state!=='drive')return
  owner=e.pointerId
  slider.setPointerCapture(owner)
  steer(e)
}
slider.onpointermove=steer
slider.onpointerup=slider.onpointercancel=slider.onlostpointercapture=e=>{
  if(e.pointerId===owner)centerSteering()
}
slider.onkeyup=slider.onblur=()=>{if(owner===null)centerSteering()}
function track(e,button){
  const id=e.pointerId
  if(button)touches.set(e.pointerId,button.dataset.key)
  else touches.delete(e.pointerId)
  const pressed=new Set(touches.values())
  for(const b of controls)b.classList.toggle('held',pressed.has(b.dataset.key))
}
for(const b of controls){
  b.onpointerdown=e=>{
    b.setPointerCapture(e.pointerId)
    track(e,b)
  }
  b.onpointermove=e=>{
    if(state!=='drive'||!b.hasPointerCapture(e.pointerId))return
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]')
    track(e,target)
  }
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>track(e,null)
}
addEventListener('blur',()=>menu())
document.addEventListener('visibilitychange',()=>{if(document.hidden)menu()})
document.addEventListener('contextmenu',e=>e.preventDefault())
let padActive=false
addEventListener('gamepadconnected',e=>{if(e.gamepad.mapping==='standard')padActive=true})
addEventListener('gamepaddisconnected',()=>{
  if(padActive&&state==='drive')menu()
  padActive=false
})
function sampleControls(input){
  const keyboard=Number(keys.has('d'))-Number(keys.has('a'))
  // Send raw thumb travel to the touch steering curve in the physics step.
  if(!keyboard&&(owner!==null||slider.valueAsNumber)){
    input.steer=slider.valueAsNumber/100
    input.slider=true
    input.analog=true
  }
  if(!padActive)return
  const gamepad=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard')
  if(!gamepad)return
  const axis=gamepad.axes[0]||0
  if(!input.slider&&!input.steer&&Math.abs(axis)>.09){
    const normalized=(Math.abs(axis)-.09)/.91
    input.steer=Math.sign(axis)*(.46*normalized+.54*normalized**2)
    input.analog=true
  }
  input.gas=input.gas||gamepad.buttons[7]?.value||0
  input.brake=input.brake||gamepad.buttons[6]?.value||0
  input.hand=input.hand||gamepad.buttons[0]?.pressed
}
// One advisory speed per bend. Show the same target from the
// approach until the last part of that turn, even under braking.
const corners=[]
for(let s=0;s<lengthM;s++){
  const k=curvature(s)
  if(Math.abs(k)<.006)continue
  let turn=corners.at(-1)
  if(!turn||s-turn.end>1||turn.k*k<0){
    turn={k,start:s,end:s,apex:s}
    corners.push(turn)
  }
  turn.end=s
  if(Math.abs(k)>Math.abs(turn.k)){turn.k=k;turn.apex=s}
}
for(const turn of corners){
  turn.speed=Math.floor(Math.sqrt((6.4-snow(turn.apex)*2)/Math.abs(turn.k))*.36)*10
}
let activeTurn=null
let last=0,remainder=0,launch=null,freezeWidth=0,freezeHeight=0
// Three restores its buffers on context restoration. Don't advance the
// car or submit more GPU work while the browser has reclaimed the context.
let contextLost=false
$('canvas').addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  contextLost=true
  menu()
  go.disabled=true
  go.textContent='Restoring graphics…'
})
$('canvas').addEventListener('webglcontextrestored',()=>{
  contextLost=false
  last=performance.now()
  freezeWidth=freezeHeight=0
  go.disabled=!render
  go.textContent=state==='paused'?'Resume ↗':state==='ready'?'Start engine':'Drive again ↗'
})
// The timed car stops at the line. Only its cinematic double travels
// along the continuation of the road, outside scoring and collision physics.
let ending=null
function crossLine(){
  state='runout'
  window.gtag?.('event','bmw_m4_finish')
  const car={...a,wheels:{front:{...a.wheels.front},rear:{...a.wheels.rear}},
    traffic:a.traffic.map(c=>({...c})),sliding:false,shift:0,contact:0}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  ending={car,elapsed:0,duration:reduced?2.8:6.6,exterior:!!hood,reduced}
  keys.clear()
  touches.clear()
  centerSteering()
  document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'))
  $('main').hidden=true
}
function driveAway(dt){
  const shot=ending,b=shot.car
  dt=Math.min(dt,shot.duration-shot.elapsed)
  shot.elapsed+=dt
  const settle=1-Math.exp(-3.5*dt)
  const distance=b.s-lengthM
  // Carry the crossing speed into the shot. A slow finisher accelerates
  // gently while a fast one coasts toward cruising speed.
  b.v+=(34-b.v)*(1-Math.exp(-dt*.42))
  const travel=b.v*dt
  b.s+=travel
  b.time+=dt
  b.x+=(1.86-b.x)*(1-Math.exp(-travel/27))
  b.angle+=(Math.atan((1.86-b.x)/27)-b.angle)*settle
  for(const k of ['side','yaw','wheel','roll','pitch','ax','ay','slip','lock','brake'])b[k]*=1-settle
  b.gas+=(.36-b.gas)*settle
  b.rpm+=(3400-b.rpm)*settle
  for(const axle of Object.values(b.wheels)){
    axle.left+=travel/.347
    axle.right+=travel/.347
  }
  b.front+=travel/.347
  b.rear+=travel/.347
  for(const c of b.traffic){
    // Let leading traffic clear the lane and keep followers behind the tripod.
    if(c.dir>0)c.v=c.s>lengthM?Math.max(c.v,b.v):Math.min(c.v,Math.max(0,lengthM-c.s-8))
    c.s+=c.dir*c.v*dt
    c.spin+=c.v*dt/.33
  }
  audio?.update(b,dt,0,{gas:b.gas},1/(1+distance/18))
  render(b,dt,0,shot)
  if(shot.elapsed>=shot.duration){
    menu(true)
    $('small').textContent='European delivery  /  Route complete'
    $('section').classList.add('arrival')
    freezeWidth=innerWidth;freezeHeight=innerHeight
  }
}
function frame(now){
  if(contextLost)return requestAnimationFrame(frame)
  const dt=Math.min(.12,Math.max(0,(now-last)/1000))
  last=now
  if(state==='runout'){
    driveAway(dt)
    requestAnimationFrame(frame)
    return
  }
  if(state==='wreck'||state==='wrecked'){
    if(a.wreck<9||freezeWidth!==innerWidth||freezeHeight!==innerHeight){
      a.wreck+=dt
      a.time+=dt
      // Let the car rebound off the barrier before either door opens.
      if(a.wreck<.95){
        const pull=1-Math.exp(-dt*5.6)
        a.x+=(Math.max(-2.32,Math.min(2.32,a.x))-a.x)*pull
        a.angle*=1-pull
      }
      a.v=Math.max(0,a.v-15*dt)
      a.s=Math.min(lengthM,a.s+a.v*dt)
      a.roll=-a.wreckSide*.085*Math.min(1,Math.max(0,(a.wreck-.24)*3))
      a.pitch=-Math.abs(a.roll)*.53
      for(const pair of Object.values(a.wheels)){
        pair.left+=a.v*dt/.347
        pair.right+=a.v*dt/.347
      }
      for(const car of a.traffic){
        const gap=(a.s-car.s)*car.dir
        if(gap>0&&gap<28){car.braking=true;car.v=Math.min(car.v,Math.max(0,(gap-9)*.79))}
        car.s+=car.v*car.dir*dt
      }
      render(a,dt,0)
      freezeWidth=innerWidth;freezeHeight=innerHeight
    }
    if(state==='wreck'&&a.wreck>6.75){
      state='wrecked'
      audio?.pause()
      $('section').className='overlay arrival wrecked'
      $('small').textContent='Engine failure  /  Run over'
      $('h1').textContent='Wrecked'
      $('p').textContent=(a.s/1000).toFixed(2)+' km   ·   '+hits+' impacts'
      $('#restart').hidden=true
      go.textContent='Reset car ↻'
      $('section').hidden=false
    }
    requestAnimationFrame(frame)
    return
  }
  if(state==='boarding'){
    if(advanceIntro(a,dt)){
      $('canvas').animate([{filter:'brightness(1.65)'},{filter:'brightness(1)'}],195)
      audio?.shutter()
    }
    render(a,dt,0)
    if(a.boarding===1)depart()
    requestAnimationFrame(frame)
    return
  }
  if(state==='drive'){
    const input={gas:held('w'),brake:held('s'),steer:Number(held('d'))-Number(held('a')),hand:held('hand')}
    sampleControls(input)
    if(launch===null&&input.gas)launch=a.time
    remainder+=dt
    while(remainder>=1/120){
      const approachSpeed=a.v
      step(a,input,1/120)
      const rail=a.x>0?'right':'left'
      const trafficHit=advanceTraffic(a,1/120)
      const force=Math.max(trafficHit,a.contact)
      if(force>.25&&a.time-lastHit>1.1){
        const vehicle=trafficHit>a.contact
        const zone=vehicle?a.struck:rail
        const severity=Math.min(1,.085+force*.043)
        if(zone==='front')a.impactSpeed=approachSpeed
        a.damage[zone]=Math.min(1,a.damage[zone]+severity)
        a.damageTotal+=severity
        impactLabel=(vehicle?'Traffic':'Rail')+' · '+zone+(severity>.48?' dent':' scrape')
        audio?.impact(severity)
        hits++
        penalty+=force>4?5:3
        lastHit=a.time
        if(a.damageTotal>=wreckLimit){
          startWreck()
          requestAnimationFrame(frame)
          return
        }
      }
      remainder-=1/120
      if(a.s>=lengthM)break
    }
    audio?.update(a,dt,hood,input)
    render(a,dt,hood)
    updateTour(a,input)
    $('#meter').style.width=100*a.s/lengthM+'%'
    $('#place').innerHTML=(a.s<650?'Kochelsee':a.s<1650?'Kesselberg':a.s<2650?'Alpenpass':a.s<3600?'Talabfahrt':'Walchensee')+'<label>'+((lengthM-a.s)/1000).toFixed(2)+' km remaining</label>'
    const tourTime=clock(a.time-(launch??a.time)+penalty)
    const gradePct=Math.round(100*grade(a.s))
    $('#time').textContent=tourTime+(hits?'  +'+penalty+'s  ·  '+Math.floor(a.damageTotal/wreckLimit*100)+'% damage':'')
    $('#time').classList.toggle('impact',a.time-lastHit<1.1)
    if(!activeTurn||a.s>activeTurn.end||activeTurn.start-a.s>240){
      const next=corners.find(c=>c.end>=a.s&&Math.abs(c.k)>.012)
      activeTurn=next&&next.start-a.s<Math.min(225,Math.max(30,a.v*2.55))?next:null
    }
    const bend=activeTurn?.k||0
    const recommended=activeTurn?.speed||130
    const cue=$('#cue')
    cue.textContent=a.time-lastHit<1.1?impactLabel:a.s>lengthM-500?'Finish  '+Math.ceil(lengthM-a.s)+' m':
      a.s>=sprintStart?'Final straight':
      Math.abs(bend)>.012?(bend<0?'↰ LEFT   ':'↱ RIGHT   ')+recommended+' km/h':Math.abs(gradePct)>3?(gradePct>0?'Climb  ':'Descent  ')+Math.abs(gradePct)+'%':''
    cue.classList.toggle('warn',a.v*3.6>recommended+7&&Math.abs(bend)>.012)

    if(a.s>=lengthM)crossLine()
  }
  if(state==='done'&&ending&&(freezeWidth!==innerWidth||freezeHeight!==innerHeight)){
    render(ending.car,0,0,ending)
    freezeWidth=innerWidth;freezeHeight=innerHeight
  }
  requestAnimationFrame(frame)
}
world($('canvas')).then(draw=>{
  render=draw
  // Prime the GPU behind the start screen. This instant shows flame, smoke,
  // sparks, the detached wheel and the exposed engine together. Use a spare
  // car so the following cockpit and chase renders restore a clean start.
  const preview=startCar()
  preview.wreck=preview.time=.65
  preview.wreckSide=1
  preview.damage.front=preview.damage.right=1
  render(preview,0,0)
  render(a,0,2)
  render(a,0,0)
  go.disabled=false
  go.textContent='Start engine'
  const view=params.get('cam')
  if(desktop&&scenic.has(view)){
    const parked=startCar()
    parked.s=scenic.get(view)
    parked.x=1.48
    parked.traffic=[]
    const angle=view==='eye'?1:0
    $('section').hidden=true
    const film=view==='film'&&!matchMedia('(prefers-reduced-motion: reduce)').matches
      ?showDrive(parked,render):null
    let previewFrame
    const returnToStart=()=>{
      cancelAnimationFrame(previewFrame)
      removeEventListener('keydown',leave)
      $('canvas').removeEventListener('click',returnToStart)
      $('section').hidden=false
      render(a,0,0)
      requestAnimationFrame(frame)
    }
    const leave=e=>{if(['escape','enter','w'].includes(key(e)))returnToStart()}
    addEventListener('keydown',leave)
    $('canvas').addEventListener('click',returnToStart)
    let previous=performance.now()
    function overlook(now){
      previewFrame=requestAnimationFrame(overlook)
      if(contextLost)return
      const dt=Math.min(.05,(now-previous)*.001)
      previous=now
      if(film)return film(dt)
      parked.time+=dt
      render(parked,dt,angle)
    }
    if(film)film(0)
    else render(parked,0,angle)
    previewFrame=requestAnimationFrame(overlook)
    return
  }
  requestAnimationFrame(frame)
}).catch(err=>{console.error(err);go.textContent='Reload to retry'})
