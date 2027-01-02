// Position is the camera, 1.6 m above ground when walking.
// Measure the stride on the actual walkable surface, after collision handling.
export function material({x,y,z}){
 if(y>1.61 || (x>8.12&&x<9.36&&z<=2.02&&z>=-4.82) ||
    (Math.abs(x)<.925&&z< -11.39))return 'wood'
 if(z>=35 || Math.abs(x+3)<1.98&&z> -2.5 ||
    Math.abs(x-6.5)<4.4&&Math.abs(z-22.8)<3.28 ||
    Math.abs(x-8.76)<.8&&z>=2.58&&z<20.75&&Math.abs((z-3.12)/1.22-Math.round((z-3.12)/1.22))<.44 ||
    z>18.41&&z<19.49&&x>1.55&&x<7.67 ||
    Math.abs(x)>18&&z> -8)return 'stone'
 return z<3?'sand':'grass'
}

// Mono sprite: five 480 ms takes per surface, including silence at the tail.
const first={wood:0,stone:5,grass:10,sand:15}
function footsteps(ctx){
 let buffer,loading=false,side=1,distance=0,rest=1,interval=.12
 const history={}
 const level=ctx.createGain()
 level.connect(ctx.destination)
 function enable(on){
   level.gain.setTargetAtTime(on?1:0,ctx.currentTime,.012)
   if(!on){rest=1;return}
   if(buffer||loading)return
   loading=true
   fetch('/assets/shore/footsteps.wav').then(r=>{
     if(!r.ok)throw new Error('Footstep samples unavailable')
     return r.arrayBuffer()
   }).then(data=>ctx.decodeAudioData(data)).then(decoded=>{buffer=decoded})
     .catch(console.error).finally(()=>{loading=false})
 }
 function walk(dt,pos,travel,running){
   rest+=dt
   if(!travel||!buffer)return
   if(rest>.24){distance=0;interval=.12}
   rest=0
   // Integrate actual movement so sliding along a wall and joystick input slow the gait.
   distance+=travel/(running?1.62:1.31)
   if(distance<interval)return
   distance-=interval
   interval=.955+Math.random()*.09
   const type=material(pos),recent=history[type]??=[]
   const choices=[0,1,2,3,4].filter(i=>!recent.includes(i))
   const take=choices[Math.floor(Math.random()*choices.length)]
   recent.push(take)
   if(recent.length>2)recent.shift()
   const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
   source.buffer=buffer
   source.playbackRate.value=(running?1.03:.94)+Math.random()*.055
   gain.gain.value=(running?1.04:.82)+Math.random()*.105
   side*=-1
   pan.pan.value=side*.105
   source.connect(gain).connect(pan).connect(level)
   source.start(0,(first[type]+take)*.48,.48)
 }
 return {enable,walk}
}

export function soundscape(button,icon,radio,pilot,tuner,effects){
 let ctx,steps
 const waves=new Audio('/assets/shore/surf.mp3'),music=new Audio('/assets/shore/jazz.mp3')
 for(const a of [waves,music]){a.loop=true;a.preload='none';a.volume=0}
 function display(){
   effects.ambient=!waves.paused
   button.setAttribute('aria-label','Waves, footsteps and wildlife')
   button.setAttribute('aria-pressed',String(!waves.paused))
   button.title=(waves.paused?'Play':'Mute')+' waves, footsteps and wildlife'
   icon.setAttribute('d',waves.paused?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14')
   tuner.textContent=music.paused?'Radio · R':'Radio off · R'
   tuner.setAttribute('aria-pressed',String(!music.paused))
   pilot.material.color.setHex(music.paused?0x461a08:0xffb42b)
 }
 async function toggle(a,control){
   if(!a.paused){a.pause();if(a===waves)steps?.enable(false)}
   else try{
     if(a===waves){
       ctx??=new AudioContext()
       ctx.resume().catch(console.error)
       steps??=footsteps(ctx)
       steps.enable(true)
     }
     const ready=a.play()
     display()
     await ready
   }catch(e){
     if(e.name!=='AbortError'){console.error(e);control.title='Audio unavailable. Tap to retry.'}
   }
   display()
 }
 button.onclick=()=>toggle(waves,button)
 tuner.onclick=()=>toggle(music,tuner)
 display()
 return (dt,pos,travel,running)=>{
   const decay=1-Math.exp(-dt*4)
   const beach=Math.hypot(Math.max(0,pos.z+13),pos.y)
   waves.volume+=(.86/(1+(beach/12)**2)-waves.volume)*decay
   music.volume+=(.6/(1+(radio.distanceTo(pos)/4.4)**2)-music.volume)*decay
   if(!waves.paused)steps?.walk(dt,pos,travel,running)
 }
}
