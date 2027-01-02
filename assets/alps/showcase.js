import {curvature} from './physics.js'

// Each cut uses a stretch of the actual drive. Integrate the linear speed
// ramp analytically so the same shot works at any refresh rate.
const shots=[
  // seconds, station, camera, starting / ending speed, optional tracking rig
  [5,173,0,12,17,'quarter'],
  [5,245,0,17,22],
  [4,511,1,22,27],
  [6,880,0,18,20],
  [4,1295,0,16,20,'nose'],
  [5,1772,0,20,24],
  [4,2029,2,24,19],
  [4,2190,0,19,22],
  [4,2270,1,22,20],
  [6,2350,0,20,25],
  [4,3312,0,18,22],
  [4,3600,0,22,19,'quarter'],
  [5,3860,0,19,14]
]
export const duration=shots.reduce((total,[seconds])=>total+seconds,0)
export function shotAt(elapsed){
  let t=elapsed%duration
  for(const [seconds,start,h,v0,v1,rig] of shots){
    if(t>=seconds){t-=seconds;continue}
    const u=t/seconds,v=v0+(v1-v0)*u,s=start+t*(v0+v)*.5
    const gear=v<15?1:2
    return {s,h,v,gear,rig,u,start,rpm:v*78*(gear===1?3.2:2.14),gas:v1>v0?.68:.08}
  }
}

export function preview(car,render){
  let clock=0,previous=null
  return dt=>{
    clock+=dt
    const shot=shotAt(clock)
    Object.assign(car,shot)
    car.time=clock
    car.x=1.48
    car.yaw=curvature(car.s)*car.v
    car.wheel=curvature(car.s)*2.82
    for(const pair of Object.values(car.wheels))pair.left=pair.right=car.s/.347
    render(car,previous===shot.start?dt:0,shot.h)
    previous=shot.start
  }
}

// Keep the dolly over the tarmac. A moving target a little ahead of the
// rear axle leaves room for the line of the pass over the windscreen.
export function trackingView(camera,point,a){
  const u=a.u*a.u*(3-2*a.u)
  const nose=a.rig==='nose'
  const distance=nose?6.8+1.6*u:-5.65-1.78*u
  const lateral=nose?-2.62+1.46*u:-2.28+2.91*u
  camera.position.copy(point(a.s+distance,lateral,nose?.71+.61*u:.92+1.19*u))
  camera.lookAt(point(a.s+(nose?-.42:1.5),a.x,nose?.73:.84+.28*u))
  const half=nose?.505:.634
  camera.fov=2*Math.atan(Math.max(half/camera.aspect,nose?.246:.278))*180/Math.PI
}
