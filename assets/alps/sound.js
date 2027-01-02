import {enclosure} from './route.js'
// Native Web Audio nodes only. No worklet, network request, or audio callback
// on the game thread. The optional context permits deterministic offline tests.
export function createSound(context){
  const Audio=window.AudioContext||window.webkitAudioContext
  if(!Audio&&!context){
    const noop=()=>{}
    return {update:noop,pause:noop,resume:noop,mute:noop,impact:noop,shutter:noop,blow:noop}
  }
  const ctx=context||new Audio({latencyHint:'interactive'})
  const sampleRate=ctx.sampleRate
  let seed=9424
  function noise(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/2147483648-1
  }
  function buffer(seconds){
    return ctx.createBuffer(1,Math.round(seconds*sampleRate),sampleRate)
  }
  function filter(type,hz,q){
    const node=ctx.createBiquadFilter()
    node.type=type
    node.frequency.value=hz
    node.Q.value=q
    return node
  }
  function gain(level){
    const node=ctx.createGain()
    node.gain.value=level
    return node
  }
  const outputLevel=.73
  const out=gain(0)
  // Preserve the previous balance of tire, wind and collision effects.
  const effects=gain(.51/outputLevel)
  const bus=filter('highpass',31,.7)
  const limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-11
  limiter.knee.value=8
  limiter.ratio.value=4
  limiter.attack.value=.003
  limiter.release.value=.16
  effects.connect(bus)
  bus.connect(limiter).connect(out).connect(ctx.destination)
  function set(param,value,tau=.044){
    param.setTargetAtTime(value,ctx.currentTime,tau)
  }

  // 48 four-stroke cycles at 3200 rpm. Each cylinder fires once per two
  // revolutions. Vary cylinder pressure and valve timing, keeping the same
  // phase for exhaust and induction so load changes don't cause beating.
  const groups=buffer(1.8), pipes=buffer(1.8), intake=buffer(1.8), air=buffer(2.3), gravel=buffer(1.73)
  const divided=groups.getChannelData(0)
  const exhaustData=pipes.getChannelData(0), inlet=intake.getChannelData(0)
  const period=sampleRate/160
  const strengths=[1,.81,.98,.89,1.07,.88]
  const offsets=[0,.014,-.018,.008,-.012,.006]
  const pi2=Math.PI*2
  for(let n=0;n<288;n++){
    const cylinder=n%6
    const pressure=strengths[cylinder]*(1+noise()*.21)
    const start=Math.round((n+offsets[cylinder]+noise()*.024)*period)
    let fizz=0
    for(let j=0;j<period*5;j++){
      const i=(start+j+inlet.length)%inlet.length
      const t=j/period
      const attack=Math.min(1,t*27)
      fizz=fizz*.66+noise()*.34
      // Alternating triples feed separate turbines. Offset the second
      // collector return to give the merged six pulses a lower growl.
      const u=t-(cylinder%2 ? .32 : 0)
      if(u>0)divided[i]+=pressure*(cylinder%2 ? .44 : 1)*Math.min(1,u*34)*(
        Math.exp(-.86*u)*Math.sin(Math.PI*u)+
        Math.exp(-2.6*u)*(.62*Math.sin(3*Math.PI*u)+.34*fizz))
      // Pressure pulse, reflected wave, then turbulent blowdown.
      exhaustData[i]+=pressure*attack*(
        Math.exp(-3.9*t)*(1.24*Math.sin(5.7*t)+fizz*.92)+
        Math.exp(-1.45*t)*(.47*Math.sin(pi2*t)-.31*Math.sin(pi2*t*.5)))
      inlet[i]+=pressure*attack*Math.exp(-2.7*t)*(
        .42*Math.sin(pi2*1.9*t)+.24*Math.sin(pi2*3.08*t)+fizz*.86)
    }
  }
  for(let i=0;i<inlet.length;i++){
    divided[i]=Math.tanh(1.8*(divided[i]-.27))
    exhaustData[i]=Math.tanh(1.46*(exhaustData[i]-.195))
  }
  const airData=air.getChannelData(0),stones=gravel.getChannelData(0)
  let grit=0
  for(let i=0;i<airData.length;i++){
    airData[i]=noise()
    if(i<stones.length){
      grit=noise()>.996?1:grit*.988
      stones[i]=grit*noise()
    }
  }
  function layer(data,type,hz,q,offset=0,destination=bus){
    const source=ctx.createBufferSource()
    source.buffer=data
    source.loop=true
    const eq=filter(type,hz,q),amp=gain(0)
    source.connect(eq).connect(amp).connect(destination)
    source.start(ctx.currentTime,offset)
    return {source,eq,amp}
  }
  const exhaust=layer(pipes,'lowpass',600,.5)
  const collector=layer(groups,'lowpass',450,.72)
  const spool=layer(air,'bandpass',1400,9,.93)
  const induction=layer(intake,'bandpass',900,1.13)
  // Shape turbulent exhaust noise with the pressure waveform. The air
  // loop runs independently so the rasp doesn't repeat with each rev.
  const rasp=filter('bandpass',610,.76),turbulence=gain(0),gritLevel=gain(0)
  exhaust.source.connect(turbulence.gain)
  spool.source.connect(rasp).connect(turbulence).connect(gritLevel).connect(bus)
  const road=layer(air,'bandpass',340,.86,.65,effects)
  const wind=layer(air,'lowpass',870,.2,.29,effects)
  const skid=layer(air,'bandpass',1040,4.8,1.31,effects)
  const scrub=layer(air,'bandpass',1710,2.1,1.56,effects)
  const shoulder=layer(gravel,'bandpass',830,1.08,0,effects)
  // Short damped return from the second exhaust path.
  const delay=ctx.createDelay(.03)
  delay.delayTime.value=.009
  exhaust.amp.connect(delay).connect(filter('lowpass',550,.4)).connect(gain(.28)).connect(bus)

  // Early returns from the concrete wall and roof, followed by a short,
  // damped tail. Leave the open-air sound and the music bus untouched.
  const gallery=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches?null:gain(0)
  if(gallery){
    exhaust.amp.connect(gallery)
    collector.amp.connect(gallery)
    road.amp.connect(gain(.43)).connect(gallery)
    for(const [time,level,pan] of [[.023,.47,-.65],[.049,.31,.42],[.093,.17,-.18]]){
      const tap=ctx.createDelay(.15),side=ctx.createStereoPanner()
      side.pan.value=pan
      tap.delayTime.value=time
      const low=filter('lowpass',1450,.63)
      gallery.connect(tap).connect(low).connect(gain(level)).connect(side).connect(bus)
      low.connect(gain(.31)).connect(tap)
    }
  }
  let muted=false,paused=false,lastGear,lastGas=0,boost=0,lastLift=-Infinity,lastHit=-Infinity
  function volume(){set(out.gain,muted||paused?0:outputLevel,.016)}
  function resume(){
    paused=false
    if(!ctx.startRendering&&(ctx.state==='suspended'||ctx.state==='interrupted'))ctx.resume().catch(()=>{})
    volume()
  }
  function blow(){
    cancelRelease()
    if(muted||paused)return
    for(const layer of [exhaust,collector,spool,induction,skid,road,wind,scrub,shoulder])set(layer.amp.gain,0,.058)
    set(gritLevel.gain,0,.035)
    transient(71,8,1.61,.72,.18)
    transient(173,3.1,.82,.58,.19)
    transient(685,.93,.38,.54,.205)
    transient(450,.39,2.8,.7,.31)
    transient(95,2.7,.45,.66,1.27)
    transient(101,1.34,.38,.66,1.73)
  }
  function shutter(){
    if(muted||paused)return
    transient(2240,.52,.074,1.1)
    transient(960,.69,.09,1.3,.057)
  }
  function transient(freq,level,seconds,q=1.2,offset=0){
    const t=ctx.currentTime+offset
    const sample=ctx.createBufferSource(),amp=gain(0)
    sample.buffer=air
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(level,t+.005)
    amp.gain.exponentialRampToValueAtTime(.0001,t+seconds)
    sample.connect(filter('bandpass',freq,q)).connect(amp).connect(effects)
    sample.start(t,Math.random())
    sample.stop(t+seconds+.01)
  }
  // Synthesize buckling panels once. Short impulses excite several
  // inharmonic modes as the sheet folds, followed by loose fragments.
  const metal=[.21,.47,.85].map((duration,tier)=>{
    const clip=buffer(duration),pcm=clip.getChannelData(0)
    for(let n=0;n<6+10*tier;n++){
      const u=n/(6+10*tier)
      const start=Math.floor(duration*.78*u**1.46*sampleRate)
      const decay=.018+.029*(1+noise())+.021*tier
      const pitch=(.92+.37*noise())*(1-.39*u)
      const gain=(1-u*.69)*(.76+.23*noise())
      let low=0,phase=0
      for(let j=0;j<Math.min(pcm.length-start,decay*6*sampleRate);j++){
        const time=j/sampleRate,white=noise()
        low+=.19*(white-low)
        phase+=pi2*pitch*(1+.21*Math.exp(-time*81)+.11*low)/sampleRate
        const ring=.32*Math.sin(phase*168)+.22*Math.sin(phase*303)+.19*Math.sin(phase*547)+.09*Math.sin(phase*1123)
        const fracture=(white-low)*(.26+.53*Math.exp(-time*163))
        pcm[start+j]+=gain*Math.exp(-time/decay)*(1-Math.exp(-time*2300))*(ring+low*1.4+fracture)
      }
    }
    for(let i=0;i<pcm.length;i++)pcm[i]=Math.tanh(pcm[i]*1.47)
    return clip
  })
  function impact(severity){
    if(muted||paused||ctx.currentTime-lastHit<.18)return
    lastHit=ctx.currentTime
    const level=clamp(severity),tier=level<.28?0:level<.62?1:2
    const crush=ctx.createBufferSource()
    crush.buffer=metal[tier]
    crush.playbackRate.value=1.13-.24*level+.065*noise()
    crush.connect(filter('lowpass',1200+2300*level,.62)).connect(gain(.14+level*1.22)).connect(effects)
    crush.start(lastHit)
    transient(91,4.4*level,.23+.39*level,.72)
    transient(812,.84*level,.16+.1*level,1.38)
    if(tier>0)transient(194,.97*level,.39,1.1,.105)
    if(tier===2){
      transient(63,2.6*level,.53,.97,.176)
      for(let i=0;i<6;i++)transient(1600+noise()*910,.42/(1+i*.34),.18,4,.25+.084*i+.023*noise())
    }
  }
  const clamp=x=>Math.max(0,Math.min(1,x))
  // Lift-off: a pulse of escaping air followed by slower, weaker surges.
  // One reusable sample per exhaust note, with a fast pressure drop and
  // a rough, longer tail from the twin pipes.
  const pops=[72,86,94,79,68].map(hz=>{
    const clip=buffer(.23),data=clip.getChannelData(0)
    let phase=0,rumble=0,breath=0
    for(let i=0;i<data.length;i++){
      const t=i/sampleRate
      rumble+=(noise()-rumble)*(1-Math.exp(-pi2*190/sampleRate))
      breath+=(noise()-breath)*(1-Math.exp(-pi2*710/sampleRate))
      phase+=pi2*hz*(.78+.88*Math.exp(-t*54)+rumble*.92)/sampleRate
      const pulse=Math.sin(phase)+.34*Math.sin(phase*2+.65)
      data[i]=(1-Math.exp(-t*620))*Math.exp(-t*24)*Math.tanh(
        .76*pulse+3.1*rumble+2.1*breath*Math.exp(-t*21))
    }
    return clip
  })
  let pending=0,expires=0,lastSpeed=0,releaseGate
  function cancelRelease(){
    pending=0
    if(releaseGate)set(releaseGate.gain,0,.008)
    releaseGate=null
  }
  const overrun=gain(1)
  overrun.connect(filter('lowpass',790,.64)).connect(bus)
  function release(pressure,cabin){
    const start=ctx.currentTime
    const power=(.54+.46*pressure)*(cabin?.86:1)
    releaseGate=gain(1)
    releaseGate.connect(overrun)
    const hiss=ctx.createBufferSource(),tone=filter('lowpass',920,.53),env=gain(0)
    hiss.buffer=air
    hiss.connect(tone).connect(env).connect(releaseGate)
    tone.frequency.setValueAtTime(690+pressure*420,start)
    tone.frequency.exponentialRampToValueAtTime(285,start+.39)
    for(const [offset,strength] of [[0,1],[.084,.57],[.191,.28]]){
      const t=start+offset
      env.gain.linearRampToValueAtTime(.58*power*strength,t+.015)
      env.gain.exponentialRampToValueAtTime(.006,t+.08+offset*.2)
    }
    hiss.start(start,.5+.4*noise())
    hiss.stop(start+.45)
    const count=pressure>.69?5:3
    for(let i=0;i<count;i++){
      const pop=ctx.createBufferSource()
      pop.buffer=pops[i]
      pop.playbackRate.value=.86+.17*pressure+.073*noise()
      const level=[.62,.36,.48,.26,.17][i]*power
      pop.connect(gain(level*2.18)).connect(releaseGate)
      pop.start(start+[.026,.078,.158,.239,.365][i]+.013*noise())
    }
  }
  function update(a,dt,hood,input,distanceGain=1){
    if(paused)return
    if(distanceGain<1&&!muted)set(out.gain,outputLevel*distanceGain,.05)
    const inside=gallery?enclosure(a.s??0):0
    if(gallery)set(gallery.gain,inside*(hood===2?.71:1),.055)
    const shift=!!a.shift
    const load=a.gas*(shift?.23:1)
    const speed=clamp(a.v/76)
    const rev=clamp(a.rpm/7300)
    const rate=a.rpm/3200
    const tau=Math.min(.048,Math.max(.018,dt*.85))
    const pedal=Number(input?.gas??a.gas)
    const braking=input?.brake||input?.hand||a.brake>.025||a.lock>.025
    if(braking||muted||pedal>.12||ctx.currentTime>expires)pending=0
    if(braking||muted||pedal>.27)cancelRelease()
    if(!muted){
      if(lastGear!==undefined&&lastGear!==a.gear){
        transient(119,3.6,.24,.81)
        transient(530,.98,.14,.72)
        if(a.gear>lastGear&&a.gas>.55){
          const bark=ctx.createBufferSource()
          bark.buffer=pops[1]
          bark.playbackRate.value=1.24
          bark.connect(gain(.69)).connect(bus)
          bark.start(ctx.currentTime+.052)
        }
      }
      if(!braking&&lastGas>.12&&pedal<=.12&&boost>.18&&a.v>7&&rev>.29&&ctx.currentTime-lastLift>.55){
        pending=boost
        expires=ctx.currentTime+.46
      }
      if(pending&&a.v<lastSpeed){
        release(pending,hood===2)
        pending=0
        lastLift=ctx.currentTime
        boost=0
      }
    }
    boost+=(a.gas*clamp((rev-.2)*1.75)-boost)*(1-Math.exp(-dt*6))
    set(overrun.gain,1-clamp((a.gas-.52)*2),.018)
    lastGear=a.gear
    lastGas=pedal
    lastSpeed=a.v
    set(exhaust.source.playbackRate,rate,tau)
    set(induction.source.playbackRate,rate,tau)
    set(collector.source.playbackRate,rate,tau)
    set(collector.eq.frequency,220+rev*240+load*260)
    set(collector.amp.gain,(.15+.44*load)*(1-.21*rev)*(hood?.78:1),shift?.012:.034)
    set(rasp.frequency,370+rev*570)
    set(gritLevel.gain,(.12+load*.97)*(hood?.68:1),.024)
    set(spool.eq.frequency,710+boost*1280+rev*480,.095)
    set(spool.amp.gain,boost*load*.15,.065)
    set(exhaust.eq.frequency,370+rev*640+load*980)
    set(exhaust.amp.gain,(.15+.25*load+.03*rev)*(hood?.72:1),shift?.009:.035)
    set(induction.eq.frequency,500+rev*880)
    set(induction.amp.gain,(.055+.40*load)*(.65+rev*.65)*(hood?1.4:1))
    set(road.amp.gain,.28*Math.sqrt(speed))
    set(road.eq.frequency,215+speed*310)
    set(wind.amp.gain,.57*speed**1.53*(hood?1.25:1)*(1-.56*inside))
    set(wind.eq.frequency,610+speed*560)
    const slip=clamp(a.slip)*clamp(a.v/5)
    set(skid.amp.gain,slip*.47,.02)
    set(skid.eq.frequency,800+370*speed+110*Math.sin(a.time*31)+57*Math.sin(a.time*17),.019)
    set(scrub.amp.gain,slip*.23,.026)
    set(shoulder.amp.gain,clamp((Math.abs(a.x)-2.98)*1.8)*Math.sqrt(speed)*.72)
    set(shoulder.source.playbackRate,.75+speed*.65)
  }
  resume()
  return {update,impact,shutter,blow,resume,pause(){paused=true;cancelRelease();lastGas=boost=0;volume()},mute(value){muted=value;volume()}}
}
