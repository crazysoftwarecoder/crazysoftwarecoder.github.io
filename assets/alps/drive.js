import {tour} from './tour.js'
import {createSound} from './sound.js'
import {world} from './world.js'
import {step,createCar,lengthM,curvature,snow,grade} from './physics.js'
const $=s=>document.querySelector(s)
let hood=0,a=createCar(),state='ready',render
const keys=new Set(),touches=new Map(),go=$('#go')
const held=k=>keys.has(k)||[...touches.values()].includes(k)
const updateTour=tour()
let audio,muted=false
let hits=0,lastHit=-5,penalty=0
function clock(s){
  s=Math.round(s*10)/10
  return Math.floor(s/60)+':'+(s%60).toFixed(1).padStart(4,'0')
}
function menu(done=false){
  if(state!=='drive')return
  state=done?'done':'paused'
  keys.clear()
  touches.clear()
  steeringTouches.clear()
  document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'))
  audio?.pause()
  $('main').hidden=true
  $('section').hidden=false
  $('section').className='overlay'
  $('small').textContent='Alpine Run   /   Bavaria'
  $('h1').textContent=done?'Walchensee':'Paused'
  const total=a.time-(launch??a.time)+penalty
  let result=(a.s/1000).toFixed(2)+' km   ·   '+clock(total)+(hits?'   ·   '+hits+' rail contact'+(hits===1?'':'s')+' (+'+penalty+' s)':'   ·   Clean drive')
  if(done&&!hits){
    try{
      const best=Number(localStorage.getItem('alpine.clean.v1'))||Infinity
      if(total<best)localStorage.setItem('alpine.clean.v1',String(total))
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
go.onclick=()=>{
  if(state==='done'){
    launch=null
    activeTurn=null
    a=createCar()
    hits=penalty=remainder=0
    lastHit=-5
  }
  state='drive'
  $('main').hidden=false
  $('section').hidden=true
  last=performance.now()
  if(audio)audio.resume()
  else audio=createSound()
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
  if(state==='drive'&&key(e)==='hand')e.preventDefault()
  if(e.repeat)return
  if(state==='drive'&&key(e)==='c')return $('#camera').click()
  if(['p','Escape'].includes(key(e)))return state==='drive'?menu():state==='paused'&&go.click()
  if(state==='drive'&&['w','a','s','d','hand'].includes(key(e))){
    e.preventDefault()
    keys.add(key(e))
  }
})
addEventListener('keyup',e=>keys.delete(key(e)))
const controls=[...document.querySelectorAll('[data-key]')]
// A centered tap is full digital input. Slide towards the inner edge to
// trim steering on long curves without lifting the thumb.
const steeringTouches=new Map()
function track(e,button){
  const id=e.pointerId
  steeringTouches.delete(id)
  if(button?.dataset.key==='a'||button?.dataset.key==='d'){
    const rect=button.getBoundingClientRect()
    const u=(e.clientX-rect.left)/rect.width
    const right=button.dataset.key==='d'
    const magnitude=Math.min(1,Math.max(.1,2.02*(right?u:1-u)))
    steeringTouches.set(id,right?magnitude:-magnitude)
  }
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
  if(!keyboard&&steeringTouches.size){
    let demand=0
    for(const amount of steeringTouches.values())demand+=amount
    input.steer=Math.min(1,Math.max(-1,demand))
  }
  if(!padActive)return
  const gamepad=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard')
  if(!gamepad)return
  const axis=gamepad.axes[0]||0
  if(!input.steer&&Math.abs(axis)>.09){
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
let last=0,remainder=0,launch=null,freezeStart=0,freezeWidth=0,freezeHeight=0
function frame(now){
  const dt=Math.min(.12,Math.max(0,(now-last)/1000))
  last=now
  if(state==='drive'){
    const input={gas:held('w'),brake:held('s'),steer:Number(held('d'))-Number(held('a')),hand:held('hand')}
    sampleControls(input)
    if(launch===null&&input.gas)launch=a.time
    remainder+=dt
    while(remainder>=1/120){
      step(a,input,1/120)
      if(a.contact>.25&&a.time-lastHit>1.1){
        audio?.impact(a.contact)
        hits++
        penalty+=a.contact>4?5:3
        lastHit=a.time
      }
      remainder-=1/120
    }
    audio?.update(a,dt,hood)
    render(a,dt,hood)
    updateTour(a,input)
    $('#meter').style.width=100*a.s/lengthM+'%'
    $('#place').innerHTML=(a.s<650?'Kochelsee':a.s<1650?'Kesselberg':a.s<2650?'Alpenpass':a.s<3600?'Talabfahrt':'Walchensee')+'<label>'+((lengthM-a.s)/1000).toFixed(2)+' km remaining</label>'
    const tourTime=clock(a.time-(launch??a.time)+penalty)
    const gradePct=Math.round(100*grade(a.s))
    $('#time').textContent=tourTime+(hits?'  +'+penalty+'s':'')
    $('#time').classList.toggle('impact',a.time-lastHit<1.1)
    if(!activeTurn||a.s>activeTurn.end||activeTurn.start-a.s>240){
      const next=corners.find(c=>c.end>=a.s&&Math.abs(c.k)>.012)
      activeTurn=next&&next.start-a.s<Math.min(225,Math.max(30,a.v*2.55))?next:null
    }
    const bend=activeTurn?.k||0
    const recommended=activeTurn?.speed||130
    const cue=$('#cue')
    cue.textContent=a.time-lastHit<1.1?'Rail contact':a.s>4100?'Finish  '+Math.ceil(lengthM-a.s)+' m':
      Math.abs(bend)>.012?(bend<0?'↰ LEFT   ':'↱ RIGHT   ')+recommended+' km/h':Math.abs(gradePct)>3?(gradePct>0?'Climb  ':'Descent  ')+Math.abs(gradePct)+'%':''
    cue.classList.toggle('warn',a.v*3.6>recommended+7&&Math.abs(bend)>.012)

    if(a.s>=lengthM){
      freezeStart=now
      freezeWidth=freezeHeight=0
      menu(true)
      $('small').textContent='European delivery  /  Route complete'
      $('section').classList.add('arrival')
    }
  }
  if(state==='done'){
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:4200
    const phase=duration?Math.min(1,(now-freezeStart)/duration):1
    if(phase<1||freezeWidth!==innerWidth||freezeHeight!==innerHeight){
      render(a,0,0,phase)
      if(phase===1){freezeWidth=innerWidth;freezeHeight=innerHeight}
    }
  }
  requestAnimationFrame(frame)
}
world($('canvas')).then(draw=>{
  render=draw
  // Compile the cockpit while the handover still covers the canvas.
  render(a,0,2)
  render(a,0,0)
  go.disabled=false
  go.textContent='Start engine'
  if(state==='done'){
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:4200
    const phase=duration?Math.min(1,(now-freezeStart)/duration):1
    if(phase<1||freezeWidth!==innerWidth||freezeHeight!==innerHeight){
      render(a,0,0,phase)
      if(phase===1){freezeWidth=innerWidth;freezeHeight=innerHeight}
    }
  }
  requestAnimationFrame(frame)
}).catch(err=>{console.error(err);go.textContent='Reload to retry'})
