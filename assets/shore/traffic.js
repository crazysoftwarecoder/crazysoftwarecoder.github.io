import {roadCar} from '../alps/roadcar.js'
import * as T from '../alps/three.module.min.js'

// Keep a clear crossing around the pedestrian. Vehicles brake before the
// camera and never accelerate through a stopped vehicle in the same lane.
export function traffic(scene){
 const lanes=[]
 for(const sign of [1,-1]){
   const z=43+sign*1.53
   const cars=[]
   for(let i=0;i<3;i++){
     const car=roadCar((sign>0?2:4)+i*3)
     car.root.traverse(m=>{m.castShadow=false;if(m.material)m.material.userData.automotive=true})
     car.root.rotation.y=-sign*Math.PI/2
     car.root.position.set(sign*(i*92-119),.037,z)
     for(const tag of car.root.children.filter(c=>c.material.map?.isCanvasTexture)){
       const c=tag.material.map.image,g=c.getContext('2d')
       g.fillStyle='#eee6dc';g.fillRect(0,0,256,56);g.textAlign='center'
       g.fillStyle='#24405e';g.font='bold 39px monospace';g.fillText('6BAY'+(123+i*17),128,43)
       tag.material.map.needsUpdate=true
     }
     const shadow=new T.Mesh(new T.PlaneGeometry(2.15,4.94),new T.MeshBasicMaterial({color:0x100e12,transparent:true,opacity:.4,depthWrite:false}))
     shadow.rotation.x=-Math.PI/2;shadow.position.y=.019;car.root.add(shadow)
     scene.add(car.root);cars.push({...car,speed:8.7})
   }
   lanes.push({cars,sign,z})
 }
 return (dt,eye)=>{
   for(const {cars,sign,z} of lanes)for(const car of cars){
     const pos=car.root.position
     const ahead=(eye.x-pos.x)*sign
     let gap=Math.abs(z-eye.z)<1.94&&ahead>-.36?ahead-3.7:150
     for(const other of cars){
       if(other===car)continue
       const span=(other.root.position.x-pos.x)*sign
       if(span>0)gap=Math.min(span-6.5,gap)
     }
     const target=T.MathUtils.clamp(gap*.85,0,8.7)
     car.speed=Math.min(car.speed+dt*2.1,Math.max(car.speed-8*dt,target))
     car.brakes.visible=car.speed<5.4
     const advance=Math.max(0,Math.min(gap,car.speed*dt))
     pos.x+=sign*advance
     for(const tire of car.wheels)tire.rotation.x-=advance/.325
     if(pos.x*sign>148&&cars.every(c=>c.root.position.x*sign> -138))pos.x=-148*sign
     car.root.visible=eye.distanceToSquared(pos)<10000
   }
 }
}
