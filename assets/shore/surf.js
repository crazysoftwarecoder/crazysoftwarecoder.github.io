// Measure the stride on the actual walkable surface, after collision handling.
export function material({x,y,z}){
 if(y>0 || (x>8.12&&x<9.36&&z<=2.02&&z>=-4.82) ||
    (Math.abs(x)<.925&&z< -11.39))return 'wood'
 if(z>=35 || Math.abs(x+3)<1.98&&z> -2.5 ||
    Math.abs(x-6.5)<4.4&&Math.abs(z-22.8)<3.28 ||
    Math.abs(x-8.76)<.8&&z>=2.58&&z<20.75&&Math.abs((z-3.12)/1.22-Math.round((z-3.12)/1.22))<.44 ||
    z>18.41&&z<19.49&&x>1.55&&x<7.67 ||
    Math.abs(x)>18&&z> -8)return 'stone'
 return z<3?'sand':'grass'
}

// Heel impact, resonant floor and delayed toe scuff. Vary grain and pitch per footfall.
function footfall(ctx,type){
 const wood=type==='wood',hard=wood||type==='stone',sand=type==='sand'
 const rate=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.ceil(rate*.4),rate)
 const samples=buffer.getChannelData(0),pitch=(.91+.18*Math.random())*2*Math.PI
 let low=0,grain=0
 for(let i=0;i<samples.length;i++){
   const t=i/rate,n=Math.random()*2-1
   low+=.13*(n-low)
   if(i%55===0)grain=Math.random()**2
   const heel=Math.exp(-t*32),toe=Math.max(0,t-.064)
   const scrape=toe*31*Math.exp(-toe*19)
   const thud=Math.sin(t*pitch*83)*heel
   const plank=(Math.sin(t*pitch*151)+.46*Math.sin(t*pitch*326))*Math.exp(-t*21)
   const crunch=(sand?low*2.2:n*.36+low)*(.2+grain)*(heel*.52+scrape)
   samples[i]=Math.min(1,t*420)*(.14*thud+(hard?
     (wood?.095*plank:.19*n*Math.exp(-t*65))+.11*n*(heel+scrape*.3):
     .38*crunch))*Math.min(1,(samples.length-i)/400)
 }
 const source=ctx.createBufferSource()
 source.buffer=buffer
 source.connect(ctx.destination)
 source.start()
}

export function soundscape(button,icon,radio,pilot,tuner){
 let ctx,stride=0,walking=false
 const waves=new Audio('/assets/shore/surf.mp3'),music=new Audio('/assets/shore/jazz.mp3')
 for(const a of [waves,music]){a.loop=true;a.preload='none';a.volume=0}
 function display(){
   button.setAttribute('aria-label','Waves and footsteps')
   button.setAttribute('aria-pressed',String(!waves.paused))
   button.title=(waves.paused?'Play':'Mute')+' waves and footsteps'
   icon.setAttribute('d',waves.paused?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14')
   tuner.textContent=music.paused?'Radio · R':'Radio off · R'
   tuner.setAttribute('aria-pressed',String(!music.paused))
   pilot.material.color.setHex(music.paused?0x461a08:0xffb42b)
 }
 async function toggle(a,control){
   if(!a.paused)a.pause()
   else try{
     if(a===waves){ctx??=new AudioContext();ctx.resume().catch(console.error)}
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
   if(!travel||waves.paused){walking=false;return}
   const length=running?1.32:.94
   stride=walking?stride+travel:length
   walking=true
   if(stride>=length){stride%=length;footfall(ctx,material(pos))}
 }
}
