import * as T from '../alps/three.module.min.js'

// The fixed messenger cable stays in the house mesh. Each pendant rotates
// about its attachment, with a damped response based on cord length.
export function pendants(scene,anchors){
 const cord=new T.MeshStandardMaterial({color:0x29231c})
 const cap=new T.MeshStandardMaterial({color:0x936d45,metalness:.68,roughness:.41})
 const bulb=new T.MeshBasicMaterial()
 const pieces=[
   [new T.CylinderGeometry(.006,.006,1,7),cord],
   [new T.CylinderGeometry(.019,.029,.058,12),cord],
   [new T.CylinderGeometry(.029,.028,.016,12),cap],
   [new T.SphereGeometry(.036,16,12),bulb]
 ].map(([geometry,material])=>{
   const mesh=new T.InstancedMesh(geometry,material,anchors.length)
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.frustumCulled=false
   scene.add(mesh);return mesh
 })
 const pivot=new T.Object3D(),part=new T.Object3D()
 pivot.add(part)
 const lights=anchors.map(([x,y,z],i)=>({x,y,z,length:.159+.149*(.5+.5*Math.sin(i*3.72)),pitch:0,roll:0,v:0,w:0}))
 return (t,dt,dusk)=>{
   bulb.color.setRGB(1.25+5*dusk,1.03+1.8*dusk,.76+.13*dusk)
   lights.forEach((l,i)=>{
     const time=t-l.x*.29+l.z*.12
     const gust=.06+.13*Math.sin(time*1.39)+.048*Math.sin(time*3.8)+.034*Math.sin(t*4.6+i)
     const cross=.082*Math.sin(time*1.82+.5)+.036*Math.cos(time*3.4+i*.64)
     const gravity=9.81/(l.length+.09)
     l.v+=(gravity*(gust-l.roll)-2.45*l.v)*dt
     l.w+=(gravity*(cross-l.pitch)-2.1*l.w)*dt
     l.roll+=l.v*dt;l.pitch+=l.w*dt
     pivot.position.set(l.x,l.y,l.z);pivot.rotation.set(l.pitch,0,l.roll)
     pivot.updateMatrixWorld()
     const place=(j,drop,h=1)=>{
       part.position.y=-drop;part.scale.y=h;part.updateMatrixWorld()
       pieces[j].setMatrixAt(i,part.matrixWorld)
     }
     place(0,l.length/2,l.length);place(1,l.length+.028)
     place(2,l.length+.059);place(3,l.length+.111,1.22)
   })
   for(const mesh of pieces)mesh.instanceMatrix.needsUpdate=true
 }
}
