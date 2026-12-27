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
  const out=gain(0)
  const bus=filter('highpass',31,.7)
  const limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-11
  limiter.knee.value=8
  limiter.ratio.value=4
  limiter.attack.value=.003
  limiter.release.value=.16
  bus.connect(limiter).connect(out).connect(ctx.destination)
  function set(param,value,tau=.044){
    param.setTargetAtTime(value,ctx.currentTime,tau)
  }

  // 48 four-stroke cycles at 3200 rpm. Each cylinder fires once per two
  // revolutions. Vary cylinder pressure and valve timing, keeping the same
  // phase for exhaust and induction so load changes don't cause beating.
  const pipes=buffer(1.8), intake=buffer(1.8), air=buffer(2.3), gravel=buffer(1.73)
  const exhaustData=pipes.getChannelData(0), inlet=intake.getChannelData(0)
  const period=sampleRate/160
  const strengths=[1,.81,.98,.89,1.07,.88]
  const offsets=[0,.014,-.018,.008,-.012,.006]
  const pi2=Math.PI*2
  for(let n=0;n<288;n++){
    const cylinder=n%6
    const pressure=strengths[cylinder]*(1+noise()*.075)
    const start=Math.round((n+offsets[cylinder]+noise()*.008)*period)
    let fizz=0
    for(let j=0;j<period*5;j++){
      const i=(start+j+inlet.length)%inlet.length
      const t=j/period
      const attack=Math.min(1,t*27)
      fizz=fizz*.66+noise()*.34
      // Pressure pulse, reflected wave, then turbulent blowdown.
      exhaustData[i]+=pressure*attack*(
        Math.exp(-3.9*t)*(1.24*Math.sin(5.7*t)+fizz*.49)+
        Math.exp(-1.45*t)*(.47*Math.sin(pi2*t)-.31*Math.sin(pi2*t*.5)))
      inlet[i]+=pressure*attack*Math.exp(-2.7*t)*(
        .42*Math.sin(pi2*1.9*t)+.24*Math.sin(pi2*3.08*t)+fizz*.86)
    }
  }
  for(let i=0;i<inlet.length;i++){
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
  function layer(data,type,hz,q,offset=0){
    const source=ctx.createBufferSource()
    source.buffer=data
    source.loop=true
    const eq=filter(type,hz,q),amp=gain(0)
    source.connect(eq).connect(amp).connect(bus)
    source.start(ctx.currentTime,offset)
    return {source,eq,amp}
  }
  const exhaust=layer(pipes,'lowpass',600,.5)
  const induction=layer(intake,'bandpass',900,1.13)
  const road=layer(air,'bandpass',340,.86,.65)
  const wind=layer(air,'lowpass',870,.2,.29)
  const skid=layer(air,'bandpass',1040,4.8,1.31)
  const scrub=layer(air,'bandpass',1710,2.1,1.56)
  const shoulder=layer(gravel,'bandpass',830,1.08)
  // Short damped return from the second exhaust path.
  const delay=ctx.createDelay(.03)
  delay.delayTime.value=.009
  exhaust.amp.connect(delay).connect(filter('lowpass',550,.4)).connect(gain(.28)).connect(bus)

  let muted=false,paused=false,lastGear,lastGas=0,boost=0,lastLift=-Infinity,lastHit=-Infinity
  function volume(){set(out.gain,muted||paused?0:.51,.016)}
  function resume(){
    paused=false
    if(!ctx.startRendering&&(ctx.state==='suspended'||ctx.state==='interrupted'))ctx.resume().catch(()=>{})
    volume()
  }
  function blow(){
    if(muted||paused)return
    for(const layer of [exhaust,induction,skid,road,wind,scrub,shoulder])set(layer.amp.gain,0,.058)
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
    sample.connect(filter('bandpass',freq,q)).connect(amp).connect(bus)
    sample.start(t,Math.random())
    sample.stop(t+seconds+.01)
  }
  function impact(strength){
    if(muted||paused||ctx.currentTime-lastHit<.18)return
    lastHit=ctx.currentTime
    const level=Math.min(1,.18+Math.abs(strength)*.13)
    transient(97,3.2*level,.4,.74)
    transient(688,.68*level,.22,1.2)
    transient(2230,.17*level,.16,1.5)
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
  const overrun=gain(1)
  overrun.connect(filter('lowpass',560,.58)).connect(bus)
  function release(pressure,cabin){
    const start=ctx.currentTime
    const power=(.54+.46*pressure)*(cabin?.72:1)
    const hiss=ctx.createBufferSource(),tone=filter('lowpass',920,.53),env=gain(0)
    hiss.buffer=air
    hiss.connect(tone).connect(env).connect(bus)
    tone.frequency.setValueAtTime(690+pressure*420,start)
    tone.frequency.exponentialRampToValueAtTime(285,start+.39)
    for(const [offset,strength] of [[0,1],[.084,.57],[.191,.28]]){
      const t=start+offset
      env.gain.linearRampToValueAtTime(.31*power*strength,t+.015)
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
      pop.connect(gain(level)).connect(overrun)
      pop.start(start+[.026,.078,.158,.239,.365][i]+.013*noise())
    }
  }
  function update(a,dt,hood){
    if(paused)return
    const shift=!!a.shift
    const load=a.gas*(shift?.23:1)
    const speed=clamp(a.v/55)
    const rev=clamp(a.rpm/7300)
    const rate=a.rpm/3200
    const tau=Math.min(.048,Math.max(.018,dt*.85))
    if(!muted){
      if(lastGear!==undefined&&lastGear!==a.gear){
        transient(144,1.32,.19)
        transient(730,.32,.13)
      }
      if(lastGas>.52&&a.gas<=.52&&boost>.25&&a.v>7&&rev>.37&&ctx.currentTime-lastLift>.55){
        release(boost,hood===2)
        lastLift=ctx.currentTime
        boost=0
      }
    }
    boost+=(a.gas*clamp((rev-.2)*1.75)-boost)*(1-Math.exp(-dt*6))
    set(overrun.gain,1-clamp((a.gas-.52)*2),.018)
    lastGear=a.gear
    lastGas=a.gas
    set(exhaust.source.playbackRate,rate,tau)
    set(induction.source.playbackRate,rate,tau)
    set(exhaust.eq.frequency,410+rev*510+load*870)
    set(exhaust.amp.gain,(.16+.28*load+.045*rev)*(hood?.72:1),shift?.009:.035)
    set(induction.eq.frequency,610+rev*620)
    set(induction.amp.gain,(.046+.26*load)*(.65+rev*.65)*(hood?1.4:1))
    set(road.amp.gain,.28*Math.sqrt(speed))
    set(road.eq.frequency,215+speed*310)
    set(wind.amp.gain,.57*speed**1.53*(hood?1.25:1))
    set(wind.eq.frequency,610+speed*560)
    const slip=clamp(a.slip)*clamp(a.v/5)
    set(skid.amp.gain,slip*.47,.02)
    set(skid.eq.frequency,800+370*speed+110*Math.sin(a.time*31)+57*Math.sin(a.time*17),.019)
    set(scrub.amp.gain,slip*.23,.026)
    set(shoulder.amp.gain,clamp((Math.abs(a.x)-2.98)*1.8)*Math.sqrt(speed)*.72)
    set(shoulder.source.playbackRate,.75+speed*.65)
  }
  resume()
  return {update,impact,shutter,blow,resume,pause(){paused=true;lastGas=boost=0;volume()},mute(value){muted=value;volume()}}
}
