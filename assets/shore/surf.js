// Keep the animation clock independent of whether audio is enabled.
export function surf(button,icon){
 let ctx,clip,source,pending,enabled=false
 const state=on=>{
   enabled=on
   button.setAttribute('aria-pressed',String(on))
   button.title=on?'Mute breaking waves':'Play breaking waves'
   icon.setAttribute('d',on?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 9l6 6m0-6-6 6')
 }
 state(false)
 button.onclick=async()=>{
   if(enabled){
     state(false)
     source?.stop();source=null
     if(ctx)await ctx.suspend()
     return
   }
   state(true)
   try{
     ctx??=new AudioContext()
     await ctx.resume()
     pending??=fetch('/assets/shore/surf.mp3').then(r=>{
       if(!r.ok)throw new Error('Could not load surf')
       return r.arrayBuffer()
     }).then(bytes=>ctx.decodeAudioData(bytes))
     clip=await pending
     if(!enabled||source)return
     source=ctx.createBufferSource()
     source.buffer=clip;source.loop=true
     const volume=ctx.createGain()
     volume.gain.setValueAtTime(0,ctx.currentTime)
     volume.gain.linearRampToValueAtTime(.82,ctx.currentTime+.32)
     source.connect(volume).connect(ctx.destination)
     source.start(0,(performance.now()*.001)%clip.duration)
   }catch(error){
     pending=null;source=null;state(false)
     button.title='Surf unavailable — click to retry'
     console.error(error)
   }
 }
}
