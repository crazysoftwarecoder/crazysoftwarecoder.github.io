// Decode during loading. Create the playback context on a user gesture for mobile Safari.
export function gameEffects(camera){
 const clips=new Map()
 let context,bus,rotor,action,birds,ambient=false,muted=false,nextBird=0
 const files=['rotor','drink','cigar','chirps','cat','hop','impact','squawk']
 async function load(){
   const decoder=new OfflineAudioContext(1,1,44100)
   await Promise.all(files.map(async name=>{
     try{
       const r=await fetch('/assets/shore/'+name+'.mp3')
       if(!r.ok)throw Error(r.status)
       clips.set(name,await decoder.decodeAudioData(await r.arrayBuffer()))
     }catch(error){console.warn('Effect unavailable',name,error)}
   }))
 }
 const ready=load().catch(error=>console.warn('Sound effects unavailable',error))
 function unlock(){
   if(!window.AudioContext)return
   if(!context){
     context=new AudioContext()
     bus=context.createGain()
     bus.connect(context.destination)
   }
   if(context.state!=='running')context.resume().catch(()=>{})
 }
 for(const event of ['pointerdown','keydown','touchend','click']){
   document.addEventListener(event,unlock,{capture:true,passive:true})
 }
 document.addEventListener('visibilitychange',()=>{
   if(!context)return
   if(document.hidden)context.suspend().catch(()=>{})
   else context.resume().catch(()=>{})
 })
 function play(name,volume,rate=1,pan=0,loop=false){
   if(!context||muted||document.hidden||!clips.has(name))return
   const source=context.createBufferSource(),level=context.createGain()
   source.buffer=clips.get(name)
   source.loop=loop
   source.playbackRate.value=rate
   level.gain.value=volume
   source.connect(level)
   if(pan&&context.createStereoPanner){
     const stereo=context.createStereoPanner()
     stereo.pan.value=pan
     level.connect(stereo).connect(bus)
   }else level.connect(bus)
   source.start()
   return {source,level}
 }
 function stop(voice){
   if(!voice)return
   const t=context.currentTime
   voice.level.gain.setTargetAtTime(0,t,.012)
   voice.source.stop(t+.065)
 }
 function flight(position,throttle,spin){
   if(!spin||muted){stop(rotor);rotor=null;return}
   rotor??=play('rotor',0,.5,0,true)
   if(!rotor)return
   const range=position.distanceTo(camera.position)
   const gain=.39*spin/(1+(range/8)**1.55)
   rotor.level.gain.setTargetAtTime(gain,context.currentTime,.075)
   rotor.source.playbackRate.setTargetAtTime(.53+spin*(.56+.21*throttle),context.currentTime,.085)
 }
 function nearby(name,point,range,volume){
   if(!ambient||!context||muted||document.hidden)return false
   const d=point.distanceTo(camera.position)
   if(d>=range)return false
   const right=point.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert()).normalize().x
   return !!play(name,volume*(1-d/range)**1.4,.91+Math.random()*.17,right*.75)
 }
 function tick(){
   if(!ambient||!context||muted||document.hidden)return
   const {x,y,z}=camera.position
   // Songbirds perch beside the house and in the garden. Leave gaps between calls.
   const garden=Math.hypot(x+8,z-19),porch=Math.hypot(Math.abs(x)-7,z+7)
   const distance=Math.min(garden,porch)
   const inside=y>2&&z>-3.8&&z<6.4&&Math.abs(x)<12
   const gain=.29*Math.max(0,1-distance/24)**1.5*(inside?.24:1)
   if(birds)birds.level.gain.setTargetAtTime(gain,context.currentTime,.25)
   if(gain>.018&&context.currentTime>=nextBird){
     birds=play('chirps',gain,.92+Math.random()*.17,Math.random()*.9-.45)
     nextBird=context.currentTime+13+Math.random()*10
   }
 }
 return {ready,play,flight,nearby,tick,
   gesture(name){stop(action);action=name?play(name,.65):null},
   set ambient(value){
     ambient=value
     if(!value){stop(birds);birds=null;nextBird=0}
   },
   get muted(){return muted},
   set muted(value){
     muted=value
     if(bus)bus.gain.setTargetAtTime(value?0:1,context.currentTime,.015)
     if(value){stop(birds);birds=null;nextBird=0}
   }
 }
}
