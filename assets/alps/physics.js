// SI units. Station s is distance along the centerline, x is positive right.
const {abs,atan,cos,sin,tanh,min,max,exp,sign}=Math
export const clamp=(v,l,h)=>max(l,min(v,h))
export const lengthM=5760
export const topSpeed=280/3.6
export const sprintStart=4130

// Each tangent change eases into and out of a curve. Long straights between
// the traverses leave room for braking before the tighter switchbacks.
const bearings=[
  [0,0],[54,0],[158,-.31],[292,.37],[464,-.41],[585,.22],[705,.54],
  [806,.71],[923,-.93],[1050,-1.01],[1156,.98],[1304,1.04],[1412,-1.04],
  [1544,-.96],[1676,.84],[1825,.36],[1978,-.56],[2092,-.32],[2230,.64],
  [2378,.08],[2504,-.82],[2620,-1.03],[2724,1.05],[2854,.94],[2958,-.99],
  [3075,-1.03],[3181,.91],[3310,.8],[3435,-.69],[3550,-.28],[3685,.38],
  [3830,.12],[3985,-.4],[sprintStart,.03],[lengthM,.03]
]
function smooth(t){
  t=clamp(t,0,1)
  return t*t*(3-2*t)
}
export function heading(s){
  let l=0,h=bearings.length-1
  while(l+1<h){
    const mid=(l+h)>>1
    if(bearings[mid][0]<=s)l=mid
    else h=mid
  }
  const [s0,h0]=bearings[l], [s1,h1]=bearings[h]
  return h0+(h1-h0)*smooth((s-s0)/(s1-s0))
}
export const curvature=s=>heading(s+.5)-heading(s-.5)
// Integral of a ramp from level pavement to constant slope.
function ramp(s,start,end){
  const u=clamp((s-start)/(end-start),0,1)
  return (end-start)*u**3*(1-.5*u)+max(0,s-end)
}
export const elevation=s=>
  .114*(ramp(s,640,760)-ramp(s,1730,1870))-
  (125.4/1050)*(ramp(s,2450,2590)-ramp(s,3510,3630))+
  .46*sin(s/69)+.12*sin(s/27)
export const grade=s=>elevation(s+.5)-elevation(s-.5)
export const bank=s=>-.052*tanh(4.4*curvature(s)/.052)
export const snow=s=>smooth((s-1610)/230)-smooth((s-2480)/230)

const gears=[5,3.2,2.14,1.72,1.31,1,.82,.64]
const wheelbase=2.86, radius=.347
export function createCar(){
  return {s:0,x:1.86,v:0,side:0,angle:0,yaw:0,wheel:0,roll:0,pitch:0,
    ax:0,ay:0,gas:0,brake:0,lock:0,front:0,rear:0,rpm:850,gear:0,shift:0,time:0,
    wheels:{front:{left:0,right:0},rear:{left:0,right:0}},
    damageTotal:0,damage:{front:0,rear:0,left:0,right:0},sliding:false,steerTime:0,prevSteer:0,catchDirection:0,slip:0,contact:0}
}
// Called at 120 Hz. Bicycle model with separate longitudinal/lateral tire
// budgets per axle, longitudinal load transfer and an open-loop handbrake.
export function step(a,input,dt){
  const follow=(v,to,k)=>v+(to-v)*(1-exp(-k*dt))
  const v=a.v
  const steer=clamp(input.steer||0,-1,1)
  const off=clamp((abs(a.x)-3.04)*1.6,0,1)
  // The outer part of the touch slider reserves grip for a hard turn.
  const hard=input.slider&&!input.hand?smooth((abs(steer)-.63)/.37)*(1-a.lock):0
  const grip=(1.09-.35*snow(a.s))*(1-.46*off)*(1+.28*hard)
  const planted=input.hand||a.sliding?0:smooth((v-17)/9)*(1-a.lock)*(1-.8*off)
  const corner=planted*smooth((abs(curvature(a.s+v*.12))-.005)/.012)
  const bend=curvature(a.s)
  const hill=grade(a.s)
  const lateralGravity=-9.81*bank(a.s)

  // A brief tap nudges the wheel. Holding progressively gives the driver
  // the rest of the rack, with less steering travel at motorway speeds.
  a.steerTime=steer?(steer*a.prevSteer>0?a.steerTime+dt:dt):0
  const rack=.325+.675*smooth(a.steerTime/(.46-.16*corner))
  // Keep countersteer available as the rear tires hook up. Latch only
  // during a handbrake slide, not during ordinary left/right corrections.
  if(!steer||input.hand||steer*a.catchDirection<0)a.catchDirection=0
  if(!input.hand&&a.lock>.15&&steer*a.yaw<-.16)a.catchDirection=sign(steer)
  const catchGain=.78+.22*smooth(a.steerTime/.28)
  const inputGain=input.analog?1:input.hand ? .5+.5*smooth(a.steerTime/.39) :
    a.catchDirection ? catchGain : rack
  const regular=atan(wheelbase*(12.6+hard*6.2*smooth(v/16))/(v*v+64))+.009
  // A 33 m radius at 100 km/h needs ~24 m/s² of lateral acceleration.
  // Widen the steering range on tight bends, preserving center precision.
  const fastLimit=atan(wheelbase*min(.036,34/(v*v+1)))
  const steerLimit=regular+corner*max(0,fastLimit-regular)
  // Speed-sensitive return damping. Reduce residual rotation on release,
  // without snapping the heading to the road or opposing a deliberate drift.
  const damping=clamp(a.yaw*.081,-steerLimit*.36,steerLimit*.36)
  const steerTarget=steer?steer*inputGain*steerLimit:-damping*(1-a.lock)*smooth(v/10)
  const reversing=steer*a.wheel<0
  // Shorten turn-in while retaining the original filtering near neutral
  // for small gamepad corrections. Full-lock travel is speed-limited above.
  const intent=smooth((abs(steer)-.10)/.23)
  const rate=input.hand||a.catchDirection?12:12+2.4*intent
  // Follow the touchscreen on this physics tick, including reversals. A
  // release centers the rack immediately. Tire forces still govern body yaw.
  a.directSteer=!!input.slider||(!steer&&a.directSteer===true)
  // Give short thumb strokes more authority while keeping the end of
  // the slider progressive. Full lock still depends on speed.
  const thumb=steer*(1+.68*(1-abs(steer)))
  a.wheel=a.directSteer?thumb*steerLimit:follow(a.wheel,steerTarget,reversing?20:steer?rate:33)
  a.prevSteer=steer
  // A deliberate handbrake turn trades rear grip for rotation. Only
  // assist braking in ordinary full-lock touch turns, never on approach.
  if(input.hand&&abs(steer)>.12&&v>20&&(abs(bend)>.003||abs(curvature(a.s+12))>.01))a.sliding=true
  const limit=max(31,Math.sqrt((9-2.6*snow(a.s))/max(.001,abs(bend))))
  const assist=a.sliding?0:hard*clamp((v-limit)/3,0,1)
  const gas=input.gas&&!input.brake&&!input.hand?clamp(Number(input.gas),0,1):0
  // Ease engine torque at high lateral demand so holding the accelerator
  // through a switchback doesn't spin up the tires and wash out the front.
  const lift=corner*smooth((v-28)/3.5)*smooth(abs(a.wheel)/.025)
  a.gas=follow(a.gas,gas*max(0,1-assist*6)*(1-.94*lift),12)
  a.brake=follow(a.brake,max(assist,clamp(Number(input.brake||0),0,1)),16)
  a.lock=follow(a.lock,input.hand?1:0,input.hand?28:12)
  a.shift=max(0,a.shift-dt)
  const rpm=v*78*gears[a.gear]
  if(!a.shift){
    if(rpm>7100&&a.gear<gears.length-1){a.gear++;a.shift=.13}
    else if(a.gear&&rpm<2700+580*a.gas){a.gear--;a.shift=.09}
  }
  a.rpm=follow(a.rpm,clamp(rpm,850+1800*a.gas,7300),16)

  const frontLoad=clamp(5-.19*a.ax,3,7)
  const rearLoad=9.81-frontLoad
  // AWD acceleration tapers with power. Reduce requested torque under high
  // lateral loads so the rear axle keeps enough grip for a steady corner.
  const traction=grip*8.41*Math.sqrt(max(.16,1-(a.ay/(10*grip))**2))
  const drive=a.gas*min(7.65,188/max(1,v),traction)*(a.shift?.28:1)*(1-a.lock)
  const brake=a.brake*min(10.8,grip*9.3)
  const fxF=clamp(.34*drive-.66*brake,-frontLoad*grip*.94,frontLoad*grip*.9)
  const fxR=clamp(.66*drive-.34*brake-a.lock*rearLoad*grip*.88,-rearLoad*grip*.95,rearLoad*grip*.9)
  function sideForce(slip,load,fx,stiffness){
    const limit=Math.sqrt(max(.01,(load*grip)**2-fx*fx))
    return limit*tanh(stiffness*slip/limit)
  }
  const entrySide=a.side
  const forward=max(4.8,v)
  const frontSlip=a.wheel-atan((a.side+1.4*a.yaw)/forward)
  const rearSlip=-atan((a.side-1.46*a.yaw)/forward)
  // At parking speeds the kinematic axle constraint below takes over. A
  // turned steering wheel alone must not generate tire force at rest.
  const rolling=smooth(v/5)
  const response=a.directSteer&&!input.hand?(1-a.lock)*smooth(v/5)*(1-.55*smooth((v-24)/19)):0
  const f=sideForce(frontSlip,frontLoad,fxF,68+34*response)*rolling
  const r=sideForce(rearSlip,rearLoad,fxR,80)*(1-.94*a.lock)*rolling
  const drag=.14+.000255*v*v+(.22+.008*v)*(1-a.gas)+off*v*.28
  const acc=fxF*cos(a.wheel)+fxR-drag-9.81*hill-f*sin(a.wheel)
  const ay=f*cos(a.wheel)+fxF*sin(a.wheel)+r+rolling*lateralGravity
  a.v=clamp(v+dt*(acc+a.side*a.yaw+corner*(f*sin(a.wheel)-a.side*a.yaw)),0,topSpeed)
  a.ax=follow(a.ax,a.v?acc:0,7)
  a.ay=follow(a.ay,v>0?ay:0,9)
  a.side+=dt*(ay-a.yaw*v)
  const yawMoment=1.4*(f*cos(a.wheel)+fxF*sin(a.wheel))-1.46*r
  a.yaw+=dt*(yawMoment/1.95-.7*a.yaw)
  // Electronic stability control retreats during a deliberate rear slide.
  const safeYaw=grip*9.81/forward
  const targetYaw=clamp(v*Math.tan(a.wheel)/wheelbase,-safeYaw,safeYaw)
  const stability=smooth((abs(rearSlip)-.035)/.105)*(1-a.lock)
  // Fast touch turn-in and countersteer. Bound the requested turn rate
  // by available grip, and leave handbrake slides to the tire model.
  a.yaw=follow(a.yaw,targetYaw,stability*11+response*(steer?9:14))
  // At extreme sideslip the front axle acts to arrest the spin, even
  // under sustained rear lock. Use the car's velocity, never road heading.
  const drift=atan(a.side/forward)
  const recovery=smooth((abs(drift)-.20)/.16)
  a.yaw=follow(a.yaw,clamp(2.7*drift,-.9,.9),recovery*21)
  if(!steer&&!input.hand){
    a.yaw=follow(a.yaw,0,5.8*(1-a.lock))
  }
  if(v<5){
    const k=52*(1-v/5)
    a.yaw=follow(a.yaw,v*Math.tan(a.wheel)/wheelbase,k)
    a.side=follow(a.side,1.46*a.yaw,k)
  }
  if(a.v<.02&&a.gas<.001&&(acc<=0||input.hand||input.brake)){a.v=0;a.yaw=0;a.side=0}
  // High-speed arcade grip rotates the velocity vector with the front
  // wheels. No heading correction or lane centering. Space bypasses it.
  if(corner>0){
    const rate=v*Math.tan(a.wheel)/wheelbase
    a.yaw=follow(a.yaw,rate,corner*27)
    a.side=follow(a.side,0,corner*38)
  }
  if(a.sliding){
    // Arcade drift: integrate the direction of travel separately from
    // the chassis angle. The player supplies the direction and strength.
    // Countersteering and releasing Space unwind the slip progressively.
    const speed=Math.hypot(v,entrySide)
    const beta=Math.atan2(entrySide,v)
    const holding=input.hand&&speed>13
    const slideAngle=holding?-.40*steer:0
    const nextBeta=follow(beta,slideAngle,holding?5.6:9)
    const velocity=max(0,speed-dt*((holding?(input.gas?1.35:2.05):1.2)+brake+off*4+hill*9.81))
    // Scale full-lock curvature to the bend radius at the current lane.
    const radiusDemand=.00012+.994*abs(bend)/max(.85,1-a.x*bend)
    const rate=steer*min(1.55,velocity*radiusDemand)
    a.yaw=rate+(beta-nextBeta)/dt
    a.v=velocity*cos(nextBeta)
    a.side=velocity*sin(nextBeta)
    if(!holding&&abs(nextBeta)<.007){
      a.sliding=false
      a.yaw=rate
    }
  }
  // Both displays use total speed, including the lateral component in a drift.
  const totalSpeed=Math.hypot(a.v,a.side)
  if(totalSpeed>topSpeed){
    a.v*=topSpeed/totalSpeed
    a.side*=topSpeed/totalSpeed
  }
  a.slip=clamp(max(0,abs(rearSlip)-.06)*6+a.lock,0,1)*min(1,v/6)
  const direction=a.angle+(a.sliding?a.yaw*dt:0)
  const travel=(a.v*cos(direction)-a.side*sin(direction))/(1-a.x*bend)
  a.s=clamp(a.s+travel*dt,0,lengthM)
  a.x+=dt*(a.v*sin(direction)+a.side*cos(direction))
  a.angle+=dt*(a.yaw-bend*travel)
  // Rail collision resolves normal and tangential components in the road
  // frame. Return to body coordinates after the impact rotates the chassis.
  const bound=3.70-1.81*abs(sin(a.angle))
  a.contact=0
  if(abs(a.x)>bound){
    const n=sign(a.x)
    const normal=n*(a.v*sin(a.angle)+a.side*cos(a.angle))
    const impact=max(normal,0)
    const along=max(0,a.v*cos(a.angle)-a.side*sin(a.angle)-.62*impact)
    const rebound=n*min(normal,-.08*impact)
    a.contact=impact
    a.sliding=false
    a.x=n*bound
    if(n*a.yaw>0)a.yaw=follow(a.yaw,0,24)
    if(n*a.angle>0){
      a.angle=follow(a.angle,-.012*n,8)
      a.yaw=n*max(-1.72,n*a.yaw-min(1.7,.42*max(0,impact-.8)))
    }
    a.v=max(0,along*cos(a.angle)+rebound*sin(a.angle))
    a.side=-along*sin(a.angle)+rebound*cos(a.angle)
  }
  a.roll=follow(a.roll,a.ay*.004,9)
  a.pitch=follow(a.pitch,a.ax*.0035,8)
  // Project local hub velocity onto each tire's rolling axis. Match the
  // Ackermann angles and track widths of the rendered hubs.
  const tangent=Math.tan(a.wheel)
  const frontSide=a.side+1.4*a.yaw
  const rotation=dt/radius
  const rearRotation=rotation*(a.lock>.995?0:1-a.lock)
  for(const side of [-1,1]){
    const key=side<0?'left':'right'
    const frontX=side*.809
    const angle=atan(tangent/(1-frontX*tangent/wheelbase))
    const speed=(a.v-frontX*a.yaw)*cos(angle)+frontSide*sin(angle)
    a.wheels.front[key]+=speed*rotation
    a.wheels.rear[key]+=(a.v-side*.839*a.yaw)*rearRotation
  }
  a.front=(a.wheels.front.left+a.wheels.front.right)/2
  a.rear=(a.wheels.rear.left+a.wheels.rear.right)/2
  a.time+=dt
}
