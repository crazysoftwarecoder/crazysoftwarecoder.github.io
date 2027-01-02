import * as T from '../alps/three.module.min.js'
const {sin,cos,PI}=Math
const paint=(color,metalness=.08)=>new T.MeshStandardMaterial({color,metalness,roughness:.48})
const graphite=paint(0x232a30,.44),rubber=paint(0x111717),shell=paint(0xf4eddb),orange=paint(0xf25921)
const alloy=paint(0x969687,.69),glass=paint(0x123548,.68)
const led=color=>new T.MeshBasicMaterial({color})
const green=led(0x63ffca),red=led(0xff4727)
function place(parent,o,x,y,z){
 parent.add(o);o.position.set(x,y,z);return o
}
const group=(p,x=0,y=0,z=0)=>place(p,new T.Group(),x,y,z)
function mesh(p,g,m,x,y,z){
 const o=place(p,new T.Mesh(g,m),x,y,z)
 o.receiveShadow=true
 return o
}
const box=(p,m,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)
const cyl=(p,m,x,y,z,r,h)=>mesh(p,new T.CylinderGeometry(r,r,h,24),m,x,y,z)
function oval(p,m,x,y,z,w,h,d){
 const o=mesh(p,new T.SphereGeometry(1,18,12),m,x,y,z)
 o.scale.set(w,h,d);return o
}
export function quad(scene){
 const drone=group(scene),pad=group(scene),rotors=[],sticks=[]
 drone.name='Tern quadcopter';pad.name='Flight controller'
 const blur=new T.MeshBasicMaterial({color:0x30383a,transparent:true,opacity:.23,depthWrite:false})
 oval(drone,graphite,0,0,0,.063,.034,.118)
 oval(drone,shell,0,.014,0,.064,.031,.121)
 box(drone,orange,0,.043,-.01,.028,.004,.062)
 box(drone,graphite,0,-.021,-.108,.05,.044,.034)
 cyl(drone,glass,0,-.02,-.129,.018,.014).rotation.x=PI/2
 box(drone,green,0,0,.117,.038,.008,.004)
 box(pad,graphite,0,0,0,.163,.036,.094)
 box(pad,rubber,0,.02,0,.069,.008,.065)
 box(pad,glass,0,.025,0,.062,.002,.054)
 for(const s of [-1,1]){
   oval(pad,rubber,s*.075,-.006,.02,.031,.026,.078).rotation.y=s*.22
   cyl(pad,alloy,s*.061,.019,0,.021,.004)
   cyl(pad,rubber,s*.061,.022,0,.018,.004)
   const stick=group(pad,s*.061,.023,0)
   sticks.push(stick)
   cyl(stick,alloy,0,.009,0,.004,.018)
   cyl(stick,graphite,0,.021,0,.011,.008)
   cyl(pad,graphite,s*.048,.02,-.074,.005,.087).rotation.x=-.92
   cyl(pad,s<0?red:green,s*.06,.02,.032,.005,.003)
   for(const d of [-1,1]){
     const arm=group(drone,s*.123,0,d*.105)
     box(arm,graphite,-s*.052,0,-d*.039,.147,.019,.024).rotation.y=-s*d*.64
     cyl(arm,graphite,0,0,0,.021,.065)
     cyl(arm,shell,0,.007,0,.022,.033)
     cyl(arm,d<0?red:green,0,-.014,0,.022,.009)
     cyl(arm,rubber,0,-.044,0,.009,.025)
     const blade=group(arm,0,.038,0)
     oval(blade,rubber,0,0,0,.097,.003,.011)
     cyl(blade,alloy,0,.002,0,.009,.009)
     blade.rotation.y=s*d*.67
     const disc=cyl(arm,blur,0,.038,0,.097,.001)
     disc.visible=false
     rotors.push({blade,disc,sign:s*d})
   }
 }
 for(let i=0;i<4;i++)box(pad,green,-.018+i*.012,.027,.014,.009,.001,.006)
 return {drone,pad,sticks,rotors}
}

// A tapered, open hull with a raised stem and stern. Local -Z points to sea.
export function dinghy(scene,wood){
 const boat=group(scene),oars=[]
 boat.name='Jetty dinghy'
 const jade=paint(0x125e60),brass=paint(0xbd8e49,.58)
 const plank=wood.clone()
 plank.side=T.DoubleSide
 const ribs=Array.from({length:25},(_,i)=>{
   const z=i/6-2
   return {z,w:.94*Math.sqrt(Math.max(.012,1-(z/2.04)**2))*(1+z*.05),h:.52+.043*z*z}
 })
 for(const s of [-1,1]){
   for(let j=0;j<6;j++){
     const geo=new T.BufferGeometry(),v=[],uv=[],ix=[]
     ribs.forEach(({z,w,h},i)=>{
       for(const k of [j,j+1]){
         const u=k/6
         v.push(s*w*(.51+.49*Math.sqrt(u)),(h+.28)*u-.28,z)
         uv.push(z*.4,u)
       }
       const a=i*2
       if(i)ix.push(a-2,a-1,a,a-1,a+1,a)
     })
     geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
     geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
     geo.setIndex(ix);geo.computeVertexNormals()
     const m=(j===5?jade:shell).clone();m.side=T.DoubleSide
     mesh(boat,geo,m,0,0,0)
   }
   const rim=new T.CatmullRomCurve3(ribs.map(({z,w,h})=>new T.Vector3(s*w,h,z)))
   mesh(boat,new T.TubeGeometry(rim,36,.043,8,false),plank,0,0,0)
   const pivot=group(boat,s*.93,.6,-.04)
   if(s<0)pivot.rotation.y=-1.64
   cyl(pivot,brass,0,0,0,.047,.12)
   const shaft=group(pivot)
   cyl(shaft,plank,s*.36,0,0,.028,2.46).rotation.z=PI/2
   cyl(shaft,rubber,-s*.715,0,0,.032,.28).rotation.z=PI/2
   oval(shaft,plank,s*1.59,0,0,.385,.031,.127)
   box(shaft,jade,s*1.78,0,0,.068,.06,.205)
   oars.push({pivot,shaft,s})
   box(boat,jade,0,.198,s*2,.215,.95,.046)
 }
 for(const {z,w} of ribs)box(boat,plank,0,.233,z,w*1.91,.063,.167)
 for(const z of [-1.22,0,1.2]){
   box(boat,plank,0,.435,z,z?1.35:1.79,.082,.32)
   for(const s of [-1,1])cyl(boat,brass,s*(z?.58:.78),.479,z,.018,.009)
 }
 const ripples=Array.from({length:6},()=>{
   const m=new T.MeshBasicMaterial({color:0xfdf5df,transparent:true,depthWrite:false,side:T.DoubleSide})
   const ring=mesh(scene,new T.RingGeometry(.95,1,40),m,0,-1.23,0)
   ring.rotation.x=-PI/2;ring.visible=false;return ring
 })
 const smoothDock=p=>(1-T.MathUtils.smoothstep(p.x,3,4))*T.MathUtils.smoothstep(p.z,-26,-22)
 let phase=0,stroke=-1
 function rock(t,dt,power,steer){
   boat.position.y=-1.34+.052*sin(t*1.54)+.024*cos(t*2.26)
   boat.rotation.order='YXZ'
   boat.rotation.x=.023*sin(t*1.25)
   boat.rotation.z=.019*sin(t*1.8)+steer*.025
   const active=Math.max(Math.abs(power),Math.abs(steer))
   phase+=dt*3.8*active
   for(const {pivot,shaft,s} of oars){
     const velocity=T.MathUtils.clamp(power+s*steer,-1,1)
     const wet=cos(phase)>0
     const stow=s<0?smoothDock(boat.position):0
     pivot.rotation.y=T.MathUtils.damp(pivot.rotation.y,s*(stow*1.64-(1-stow)*.32*sin(phase)*velocity),7,dt)
     shaft.rotation.z=-s*(.14+Math.min(1,Math.abs(velocity))*(.17+.13*cos(phase)))
     shaft.rotation.x=wet&&active?.91:0
     if(active&&wet&&stroke!==Math.floor(phase/(2*PI)+.25)){
       const ring=ripples[((stroke+1)%3)*2+(s>0?1:0)]
       ring.position.set(1.64*s,0,0);shaft.localToWorld(ring.position)
       ring.position.y=-1.22;ring.visible=true;ring.material.opacity=.59
     }
   }
   if(active&&cos(phase)>0)stroke=Math.floor(phase/(2*PI)+.25)
   for(const r of ripples)if(r.visible){
     r.material.opacity-=dt*.41;r.scale.setScalar(.09+(.59-r.material.opacity)*1.4)
     if(r.material.opacity<=0)r.visible=false
   }
 }
 // Share the actual half-width and rim height at each station with the sea shader.
 const hull={boat,profile:ribs.map(({w,h})=>new T.Vector2(w,h))}
 return {boat,rock,oars,hull}
}
