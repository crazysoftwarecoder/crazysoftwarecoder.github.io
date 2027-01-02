import {clamp,curvature,snow,sprintStart} from './physics.js?v=sprint1'

export function newTraffic(){
  const cars=[]
  for(let i=0;i<18;i++)cars.push(vehicle(i,135+253*i+28*Math.sin(i*3.7),-1))
  for(let i=0;i<6;i++)cars.push(vehicle(18+i,94+668*i,1))
  return cars
}
function vehicle(id,s,dir){
  const cruise=dir===1?13.4+id%3:16+id%4
  return {id,s,x:dir*1.94,dir,cruise,v:cruise,braking:false,turn:0,avoid:0,spin:0}
}

// Cars measure distance in road coordinates, including through the hairpins.
export function advanceTraffic(a,dt){
  const cars=a.traffic
  let impact=0
  a.struck=null
  function hit(force,zone){
    if(force>impact){impact=force;a.struck=zone}
  }
  // Retire outbound traffic only beyond the 275 m visible range.
  for(let i=cars.length-1;i>=0;i--){
    const c=cars[i]
    if(c.dir===1&&c.s>=sprintStart-300&&c.s-a.s>280)cars.splice(i,1)
  }
  for(const c of cars){
    if(c.s< -56&&c.dir<0){
      c.s=Math.max(...cars.filter(b=>b.dir<0).map(b=>b.s))+255
      c.avoid=0
    }
    const gap=c.s-a.s
    if(Math.abs(gap)>7||Math.abs(a.x-c.x)>2.45)c.touching=false
    const curve=Math.abs(curvature(c.s+19*c.dir))
    let target=Math.min(c.cruise,Math.sqrt((4.3-1.2*snow(c.s))/Math.max(.001,curve)))
    // Visible lead cars accelerate away as they exit the final bend.
    const departing=c.dir===1&&c.s>=sprintStart&&gap>0
    if(departing)target=70
    // A slower vehicle behind the player leaves a braking gap.
    if(c.dir===1&&gap<0&&a.x>-.25)target=Math.min(target,Math.max(0,(-gap-7)*.62))
    for(const b of cars){
      const lead=(b.s-c.s)*c.dir
      if(b.dir===c.dir&&lead>0&&lead<45)target=Math.min(target,Math.max(0,(lead-7)*.64))
    }
    if(c.dir<0&&gap<Math.max(46,(c.v+a.v)*1.25)&&gap>0&&a.x<-.32&&!c.avoid)
      c.avoid=a.x< -2.25?1:-1
    if(gap< -7)c.avoid=0
    if(c.avoid)target=Math.min(target,8)
    const dest=c.avoid>0?.37:c.avoid<0?-3.03:c.dir*1.94
    const dx=clamp((dest-c.x)*3.5,-3.1,3.1)
    c.x+=dx*dt
    c.turn=Math.atan2(dx,Math.max(8,c.v))
    c.braking=c.v>target+.45
    c.v+=clamp(target-c.v,-5.4*dt,(departing?7:2)*dt)
    c.s+=c.dir*c.v*dt
    c.spin+=c.v*dt/.321
    const width=1.88+1.44*Math.abs(Math.sin(a.angle))
    const overlap=width-Math.abs(a.x-c.x)
    if(overlap<=0||Math.abs(c.s-a.s)>=4.63)continue
    const first=!c.touching
    c.touching=true
    if(c.dir===1&&gap>3.98){
      // Match the lead car's speed until the player pulls out to pass.
      if(first)hit(a.v-c.v,'front')
      a.s=c.s-4.63
      a.v=Math.min(a.v,c.v)
    }else if(c.dir===1&&gap< -3.98){
      if(first)hit(c.v-a.v,'rear')
      c.s=a.s-4.63
      c.v=Math.min(c.v,a.v)
    }else{
      // A sideswipe sheds speed and separates the vehicles laterally.
      const side=c.dir<0?(c.avoid===1?-1:1):-1
      if(first&&c.dir<0&&gap>=3.98){
        hit(a.v+c.v,'front')
        a.v*=.27
      }else if(first)hit(Math.abs(a.side-dx)+Math.abs(a.angle*a.v),c.x>a.x?'right':'left')
      a.x=clamp(c.x+side*width,-3.7,3.7)
      c.x=a.x-side*width
      a.angle*=.65
      a.side=0
      a.yaw*=.5
    }
  }
  return impact
}
