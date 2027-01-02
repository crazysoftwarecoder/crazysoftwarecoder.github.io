import * as T from '../alps/three.module.min.js'

// All hand measurements are millimetres. Each grip is defined in the local
// frame of its prop, with the left hand mirrored across the centreline.
const vec=(...xyz)=>new T.Vector3(...xyz)
const {sin,cos,PI}=Math
const {smoothstep,lerp}=T.MathUtils
const skin=new T.MeshStandardMaterial({color:0xc58462,roughness:.68,vertexColors:true})
const nail=new T.MeshStandardMaterial({color:0xe2a38b,roughness:.48})
const thread=new T.MeshStandardMaterial({color:0x20464b,roughness:.89})
const leather=new T.MeshStandardMaterial({color:0x59321e,roughness:.75})
const gold=new T.MeshStandardMaterial({color:0xdcb074,metalness:.74,roughness:.36})
const sphere=new T.SphereGeometry(1,24,16)
function part(parent,geometry,material){
 const o=new T.Mesh(geometry,material)
 o.receiveShadow=true
 parent.add(o)
 return o
}
function group(parent){
 const g=new T.Group();parent.add(g);return g
}

// Sweep an elliptical profile along the bones. The outer knuckles broaden,
// then taper back into the pads. Use the same rings to position the nails.
function sweep(parent,points,across,depth=1,digit=false){
 // Round the attachment ends inside the palm and wrist, including when bent.
 points=points.slice()
 for(const start of [true,false]){
   const p=start?points[0]:points.at(-1),q=start?points[1]:points.at(-2)
   if(!p[3])continue
   const origin=vec().fromArray(p),axis=origin.clone().sub(vec().fromArray(q)).normalize()
   for(let k=1;k<=4;k++){
     const angle=k*PI/8
     const pos=origin.clone().addScaledVector(axis,p[3]*sin(angle)*.72)
     const ring=[...pos.toArray(),p[3]*cos(angle)]
     if(start)points.unshift(ring);else points.push(ring)
   }
 }
 const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>vec(x,y,z)))
 const geometry=new T.BufferGeometry(),xyz=[],rgb=[],indices=[],N=18
 const count=(points.length-1)*5
 const a=vec(...across).normalize(),b=vec()
 for(let i=0;i<=count;i++){
   const t=i/count,p=path.getPoint(t),dir=path.getTangent(t)
   const u=t*(points.length-1),j=Math.min(points.length-2,Math.floor(u))
   const w=u-j
   const lo=points[j][3],hi=points[j+1][3]
   const m0=(hi-(points[j-1]?.[3]??lo))*.5,m1=((points[j+2]?.[3]??hi)-lo)*.5
   const r=lerp(lo,hi,w*w*(3-2*w))+w*(1-w)*((1-w)*m0-w*m1)
   b.crossVectors(dir,a).normalize();a.crossVectors(b,dir).normalize()
   for(let k=0;k<N;k++){
     const angle=k*2*PI/N
     const v=p.clone().addScaledVector(a,r*cos(angle)).addScaledVector(b,depth*r*sin(angle))
     xyz.push(...v.toArray())
     const fold=digit ? .095*Math.exp(-((w-.04)**2)/.003)*Math.max(0,sin(angle)) : 0
     const shade=.89+.08*sin(angle)+.032*cos(3*angle+u)-fold
     rgb.push(shade+.06,shade,shade-.015)
     const h=i*N+k,l=i*N+(k+1)%N
     if(i)indices.push(h-N,l-N,h,h,l-N,l)
   }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 return part(parent,geometry,skin)
}
function finger(parent,points,out,thumb=false){
 const g=group(parent),tip=vec(...points.at(-1).slice(0,3))
 const dir=tip.clone().sub(vec(...points.at(-3).slice(0,3))).normalize()
 const width=vec(...out).cross(dir).normalize(),normal=dir.clone().cross(width)
 const radius=points.at(-3)[3]
 sweep(g,points,width.toArray(),.94,true)
 const plate=part(g,sphere,nail)
 plate.scale.set(radius*.61,1.85,thumb?7.65:6.35)
 plate.position.copy(tip).addScaledVector(dir,-10).addScaledVector(normal,radius*.729)
 plate.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(width,normal,dir))
 // Pivot about the first joint for stick movement and key presses.
 const pivot=group(parent)
 pivot.position.fromArray(points[0]);g.position.copy(pivot.position).negate()
 pivot.add(g)
 return pivot
}
function bottle(g){
 sweep(g,[[100,-247,68,22],[81,-224,49,33],[66,-207,24,44],[62,-197,-6,47],[57,-197,-23,42],[52,-196,-35,19]],[0,1,0],.49)
 for(let i=0;i<4;i++){
   const y=-161-22*i,r=11-i*.65
   finger(g,[[62,y+2,0,r+3],[57,y,-21,r+1],[42,y,-41,r],[22,y,-53,r-1],[4,y,-56,r],[-11,y,-54,r*.79],[-16,y,-52,0]],[0,0,-1])
 }
 finger(g,[[75,-218,33,18],[57,-198,48,20],[40,-178,49,15],[27,-163,53,13],[11,-153,56,12],[-1,-150,56,10],[-6,-149,56,0]],[0,0,1],true)
 return [90,-236,59]
}
function cigar(g){
 // The mouthpiece is the origin and the cigar points down local -Z.
 sweep(g,[[143,-71,-68,23],[126,-54,-81,34],[106,-32,-99,43],[88,-16,-112,42],[71,-4,-117,34],[62,-2,-120,16]],[0,1,0],.52)
 finger(g,[[80,10,-118,15],[57,20,-124,13],[31,23,-126,11],[9,22,-124,10],[-10,20,-120,10],[-21,17,-115,8],[-26,15,-112,0]],[0,1,0])
 finger(g,[[78,-5,-118,14],[54,-8,-124,12],[30,-17,-124,11],[9,-21,-124,10],[-9,-21,-120,10],[-21,-18,-115,8],[-25,-17,-111,0]],[0,-1,0])
 for(let i=0;i<2;i++){
   const y=-31-i*19,r=10-i
   finger(g,[[85,y,-112,r+5],[63,y-6,-119,r+2],[42+i*6,y-13,-110,r],[38+i*7,y-18,-90,r],[51+i*6,y-20,-76,r-1],[63+i*5,y-20,-76,r-2],[68+i*5,y-20,-77,0]],[-1,0,1])
 }
 finger(g,[[111,-42,-74,23],[87,-24,-72,21],[65,-17,-78,15],[47,-16,-82,13],[29,-12,-87,12],[17,-9,-92,9],[13,-8,-95,0]],[0,0,1],true)
 return [136,-63,-74]
}
function control(g){
 sweep(g,[[158,-26,108,34],[140,-23,86,36],[126,-14,54,42],[119,-8,25,42],[115,-7,-4,31],[110,-9,-20,17]],[0,1,0],.53)
 for(let i=0;i<4;i++){
   const z=-34+i*24,r=11-i*.55
   finger(g,[[116,-11,z,r+5],[105,-27,z,r+2],[85,-40,z,r],[65,-42,z,r],[51,-36,z,r],[44,-26,z,r-2],[43,-22,z,0]],[0,-1,0])
 }
 const thumb=finger(g,[[131,-10,65,19],[115,14,46,23],[101,34,32,17],[85,49,18,14],[71,55,6,13],[60,56,-3,10],[54,54,-8,0]],[0,1,0],true)
 g.userData.thumb=thumb
 return [154,-26,105]
}
function row(g){
 sweep(g,[[12,31,110,24],[9,39,82,33],[3,46,48,43],[0,50,12,47],[0,49,-13,44],[0,46,-25,18]],[1,0,0],.44)
 for(let i=0;i<4;i++){
   const x=-33+i*22,r=11-i*.6
   finger(g,[[x,48,5,r+3],[x,40,-23,r+2],[x,24,-37,r],[x,2,-43,r-1],[x,-16,-39,r],[x,-29,-30,r-1],[x,-32,-25,0]],[0,-1,-1])
 }
 finger(g,[[-18,34,62,20],[-34,20,47,17],[-48,4,34,14],[-50,-19,27,12],[-42,-34,21,11],[-34,-38,15,9],[-31,-39,13,0]],[-1,0,0],true)
 return [11,34,100]
}
function open(g,typing){
 sweep(g,[[0,-21,0,22],[0,0,0,31],[-2,33,0,42],[0,64,0,45],[0,83,0,40],[0,91,0,20]],[1,0,0],.45)
 g.userData.fingers=[]
 for(let i=0;i<4;i++){
   const x=(i-1.5)*21,r=10.5-i*.57,L=[80,88,81,64][i],s=typing?-.39:.12
   const pts=[[0,1.28],[.28,1.05],[.49,1.09],[.64,.91],[.78,.94],[.93,.82],[1,0]].map(([u,w])=>[x*(1+u*(typing?.18:.59)),76+L*u, s*L*u*u,r*w])
   g.userData.fingers.push(finger(g,pts,[0,0,1]))
 }
 finger(g,[[-15,21,-3,22],[-35,37,-7,19],[-49,51,-9,15],[-61,68,-12,13],[-69,78,-13,11],[-75,87,-14,9],[-77,91,-14,0]],[0,0,1],true)
 return [0,-10,0]
}
function makeHand(parent,side,shape){
 const root=group(parent)
 root.visible=false;root.scale.set(side*.001,.001,.001)
 const wrist=vec(...shape(root)).multiplyScalar(.001)
 wrist.x*=side
 const arm=group(parent);arm.visible=false
 // Arm local +Z runs from wrist to elbow. Only its length changes.
 sweep(arm,[[0,0,-9,13],[0,0,0,27],[0,0,42,32],[0,0,140,41],[0,0,231,46],[0,0,310,42],[0,0,316,0]],[1,0,0],.85)
 const band=group(parent);band.visible=false
 if(side<0)for(const [z,r,m] of [[0,34,thread],[6,34,gold],[9,34,leather],[14,34.6,leather]]){
   const o=part(band,new T.TorusGeometry(r,m===gold?1.3:3,8,36),m)
   o.scale.y=.86;o.position.z=z
 }
 return {root,arm,band,wrist}
}
export function firstPerson(scene,cam){
 const parent=group(scene);parent.name='First-person hands'
 const grips=new Map(),visible=new Set()
 function show(shape,side,position,rotation,amount=1,anchor){
   if(amount<=0)return
   const key=shape.name+side
   if(!grips.has(key))grips.set(key,makeHand(parent,side,shape))
   const hand=grips.get(key),{root,arm,band,wrist}=hand
   visible.add(hand)
   root.visible=arm.visible=true
   root.position.copy(position);root.quaternion.copy(rotation)
   if(amount<1)root.position.add(vec(.12*side,-.33,.12).applyQuaternion(cam.quaternion).multiplyScalar(1-amount))
   arm.position.copy(wrist).applyQuaternion(rotation).add(root.position)
   const elbow=anchor||vec(side*.285,-.38,.012).applyQuaternion(cam.quaternion).add(cam.position)
   const axis=elbow.clone().sub(arm.position)
   // Extend below the field of view when the player looks down.
   arm.scale.set(.001,.001,axis.length()/310)
   arm.quaternion.setFromUnitVectors(vec(0,0,1),axis.normalize())
   band.visible=side<0;band.position.copy(arm.position).addScaledVector(axis,.044)
   band.quaternion.copy(arm.quaternion);band.scale.setScalar(.001)
   return root.userData
 }
 function begin(){
   for(const h of visible)h.root.visible=h.arm.visible=h.band.visible=false
   visible.clear()
 }
 function hold(obj,smoking,lift){
   const rotation=obj.quaternion.clone()
   if(smoking)rotation.multiply(new T.Quaternion().setFromAxisAngle(vec(0,1,0),1.242))
   show(smoking?cigar:bottle,1,obj.position,rotation,smoothstep(lift,0,.29))
 }
 function pilot(pad,sticks,lift){
   for(const side of [-1,1]){
     const grip=show(control,side,pad.position,pad.quaternion,smoothstep(lift,0,.52))
     if(!grip)continue
     const stick=sticks[side<0?0:1].rotation
     grip.thumb.rotation.set(stick.x*.09,-stick.x*.17,side*stick.z*.22)
   }
 }
 function paddle(oars,boat,amount){
   for(const {shaft,pivot,s} of oars){
     const pos=shaft.localToWorld(vec(-s*.745,0,0))
     const q=pivot.getWorldQuaternion(new T.Quaternion())
     q.multiply(new T.Quaternion().setFromAxisAngle(vec(0,0,1),shaft.rotation.z))
     const reach=amount*(1-smoothstep(Math.abs(pivot.rotation.y),.65,1.43))
     show(row,s,pos,q,reach,boat.localToWorld(vec(s*.26,.97,1.33)))
   }
 }
 function wave(age){
   if(visible.size)return
   const k=smoothstep(age,0,.38)*(1-smoothstep(age,1.38,1.93))
   if(k<=0)return
   const angle=.18*sin(age*12)-.17
   const pos=vec(Math.min(.19,cam.aspect*.139),-.48+.388*k,-.61).applyQuaternion(cam.quaternion).add(cam.position)
   show(open,1,pos,cam.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-.18,-.4,angle))))
 }
 function type(g){return open(g,true)}
 function keyboard(x,time){
   for(const s of [-1,1]){
     const pos=vec(x+s*.107,4.305,-2.795+.012*sin(time*2+s))
     const q=new T.Quaternion().setFromEuler(new T.Euler(-PI/2,s*.17,0,'YXZ'))
     const {fingers}=show(type,s,pos,q,1,vec(x+s*.283,4.055,-1.9))
     fingers.forEach((o,i)=>o.rotation.x=-.205*Math.max(0,sin(time*9+i*1.74+s*2))**6)
   }
 }
 return {begin,hold,pilot,paddle,wave,keyboard}
}
