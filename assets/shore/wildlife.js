import * as T from '../alps/three.module.min.js'
const {sin,cos,PI}=Math
const {smoothstep:fade}=T.MathUtils

// One instance batch for the small articulated animals. The scene graph supplies
// the transforms; only the instanced geometry is submitted to the renderer.
export function wildlife(scene,shadow,effects){
 const parts=[],roots=[],sphere=new T.SphereGeometry(1,16,12)
 const fleece=document.createElement('canvas')
 fleece.width=256;fleece.height=128
 const paint=fleece.getContext('2d')
 paint.fillStyle='#eee9e1';paint.fillRect(0,0,256,128)
 for(let i=0;i<11000;i++){
   const x=Math.random()*256,y=Math.random()*128
   paint.strokeStyle=i%2?'#63433138':'#fffdfa6b'
   paint.lineWidth=.62
   paint.beginPath();paint.moveTo(x,y);paint.lineTo(x+Math.random()*2-1,y+4);paint.stroke()
 }
 const map=new T.CanvasTexture(fleece)
 const batch=new T.InstancedMesh(sphere,new T.MeshStandardMaterial({map,roughness:.93}),400)
 batch.frustumCulled=false;batch.receiveShadow=true
 batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(batch)
 function bone(parent,x=0,y=0,z=0){
   const o=new T.Object3D()
   parent.add(o);o.position.set(x,y,z);return o
 }
 function oval(parent,color,x,y,z,w,h,d,tilt=0){
   const o=bone(parent,x,y,z)
   o.scale.set(w,h,d);o.rotation.x=tilt
   batch.setColorAt(parts.length,new T.Color(color));parts.push(o)
   return o
 }
 const ivory=0xffefd8,ink=0x251c18
 function pet(cat,x,z,fur,seed){
   const root=bone(scene,x,.011,z),body=bone(root),head=bone(body,0,cat?.291:.212,cat?.228:.161)
   roots.push(root)
   root.name=cat?'Marmalade':'Cottontail'
   const shade=shadow(root,.22,.39,.004)
   const legs=[],ears=[],tail=[]
   if(cat){
     oval(body,fur,0,.225,0,.098,.112,.253)
     oval(body,ivory,0,.214,.161,.082,.108,.091)
     oval(body,fur,0,.235,-.15,.109,.123,.122)
     oval(body,fur,0,.275,.154,.089,.099,.088,-.48)
     for(let i=-2;i<=2;i++)oval(body,0x924323,0,.293,i*.065,.085,.046,.014,-.25)
     let link=body
     for(let i=0;i<12;i++){
       link=bone(link,0,i?.034:.262,i?0:-.231)
       const r=.032-.0009*i
       oval(link,i>9?ivory:i%3?fur:0x8f4326,0,.015,0,r,.032,r)
       tail.push(link)
     }
   }else{
     oval(body,fur,0,.131,-.017,.122,.131,.196)
     oval(body,fur,0,.172,.073,.099,.102,.132,-.42)
     oval(body,ivory,0,.148,-.217,.048,.049,.046)
   }
   oval(head,fur,0,0,0,.09,.085,.09)
   oval(head,ivory,0,-.035,.052,.062,.044,.061)
   oval(head,0xbb7462,0,-.018,.112,.014,.01,.009)
   for(const s of [-1,1]){
     const ear=bone(head,s*.045,.051,-.016)
     ear.rotation.z=-s*(cat?.42:.21)
     ears.push(ear)
     if(cat){
       for(let i=0;i<7;i++)oval(ear,i===6?0x814029:fur,0,.011*i,0,.036-i*.0049,.015,.023-i*.0027)
       oval(ear,0xd89385,0,.024,.015,.016,.025,.005)
     }else{
       oval(ear,fur,0,.082,0,.032,.115,.023)
       oval(ear,0xc88d83,0,.088,.014,.019,.091,.011)
       oval(body,fur,s*.082,.114,-.105,.062,.107,.109)
     }
     const ex=s*(cat?.04:.065),ez=cat?.078:.055
     oval(head,cat?0x99ae61:ink,ex,.01,ez,.016,.017,.012)
     if(cat)oval(head,ink,ex,.01,ez+.009,.006,.015,.005)
     oval(head,0xffffff,ex+.004,.016,ez+.012,.0035,.0035,.0035)
     oval(head,ivory,s*.025,-.031,.086,.029,.023,.024)
     for(let j=-1;j<=1;j++)oval(head,0xeee4cb,s*.078,-.031+j*.007,.091,.057,.0008,.0008).rotation.z=s*j*.16
     for(const front of [true,false]){
       const h=cat?.218:.127
       const leg=bone(body,s*(cat?.058:.062),h,(front?1:-1)*(cat?.15:.102))
       oval(leg,fur,0,-h*.4,0,.034,h*.58,.038)
       oval(leg,ivory,0,-h+.022,front?.018:.035,.029,.023,cat?.047:.072)
       legs.push({leg,s,front})
     }
   }
   let t=seed,phase=seed,angle=seed,nextCall=0,airborne=false
   return (dt,eye)=>{
     t+=dt
     const period=cat?12:5.8,u=t%period
     const move=fade(u,0,.55)*(1-fade(u,cat?7.4:2.5,cat?8.1:3.1))
     const radius=cat?2.65:1.18
     const step=cat?0:Math.max(0,sin(u*8.8))
     const hop=step*move
     const pace=cat?.64*move:1.4*hop
     angle+=dt*pace/radius
     phase+=dt*pace*11.8
     root.position.set(x+radius*sin(angle),.011,z+radius*.77*cos(angle))
     root.rotation.y=Math.atan2(cos(angle),-.77*sin(angle))
     root.visible=eye.distanceToSquared(root.position)<1600
     if(cat){
       if(t>nextCall&&move<.2&&effects.nearby('cat',root.position,14,.58))nextCall=t+15+Math.random()*9
     }else{
       if(airborne&&hop<.05)effects.nearby('hop',root.position,9,.44)
       airborne=hop>.05
     }
     body.position.y=cat?.009*cos(phase*2)*move:.113*hop
     body.rotation.x=cat?0:-.17*hop*cos(u*8.8)
     shade.scale.x=.22-.06*hop
     head.rotation.y=.53*sin(t*1.54)*(1-move)+.065*sin(t*3)
     head.rotation.x=cat?.12*sin(t*2):.17+.68*(1-move)*fade(sin(t*3),-.65,.67)
     ears.forEach((ear,i)=>ear.rotation.x=cat?-.18:-.36-.58*hop+.19*sin(t*16+i)*Math.max(0,sin(t*2+i))**8)
     legs.forEach(({leg,s,front})=>{
       leg.rotation.x=cat?s*(front?1:-1)*.46*sin(phase+(front?0:.45))*move:(front?-.41:.84)*hop
     })
     tail.forEach((link,i)=>{
       link.rotation.x=i===0?-.91:i<6?.16:-.09
       link.rotation.z=.083*sin(2*t-i*.31)
     })
   }
 }
 const pets=[pet(true,-9.1,22,0xd47a36,1.3),pet(false,-8,15,0x967253,2.5),pet(false,-10,17,0xdec7a0,4.4)]
 // Tapered, swept primary feathers, pale coverts and dark wing tips.
 const gulls=[]
 const wingMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
 for(const s of [-1,1]){
   const geo=new T.BufferGeometry(),verts=[],colors=[],idx=[]
   for(const [i,[span,rise,lead,trail,c]] of [[0,0,.09,-.16,0xfefdf5],[.29,.088,.14,-.09,0xdce0de],[.48,.068,.085,-.068,0xacc0cd],[.57,.033,.025,-.09,0x414852],[.719,-.014,-.115,-.12,0x222932]].entries()){
     for(const z of [lead,trail]){
       verts.push(s*span,rise,z);colors.push(...new T.Color(c).toArray())
     }
     if(i){const j=i*2;idx.push(j-2,j-1,j,j,j-1,j+1)}
   }
   geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   geo.setIndex(idx);geo.computeVertexNormals()
   for(let i=0;i<8;i++){
     if(!gulls[i]){
       const root=bone(scene)
       root.name='Pacific gull'
       root.scale.setScalar(1.12)
       oval(root,0xfaf8ef,0,0,0,.072,.066,.255)
       oval(root,0xfefcf3,0,.039,.211,.055,.058,.075)
       oval(root,0xe9ac46,0,.03,.29,.014,.016,.068)
       oval(root,0xd6dad8,0,.017,-.209,.093,.021,.121)
       gulls.push({root,wings:[]})
     }
     const wing=new T.Mesh(geo,wingMat)
     gulls[i].root.add(wing);gulls[i].wings.push(wing)
   }
 }
 batch.count=parts.length
 let time=0
 return (dt,eye,drone,quack)=>{
   time+=dt
   pets.forEach(p=>p(dt,eye))
   gulls.forEach(({root,wings},i)=>{
     const a=time*(i<5?.163:-.122)+(i<5?i*.32-1.19:(i-5)*.29+.35),r=24+i%3*4
     root.position.set(r*sin(a),6.9+i*.46+1.54*sin(a*2+i),-28+15*cos(a))
     root.rotation.y=Math.atan2(r*cos(a),-15*sin(a))+(i<5?0:PI)
     root.rotation.z=.22*sin(a+i)
     const bird=gulls[i]
     if(drone&&root.position.distanceTo(drone)<5.3&&time>=(bird.ready||0)){
       bird.ready=time+7
       bird.escape=root.position.clone().sub(drone)
       bird.escape.y=2.4
       bird.escape.normalize()
       quack()
     }
     const elapsed=time-(bird.ready-7)
     const fleeing=elapsed<5.5
     if(fleeing){
       const k=fade(elapsed,0,1.34)*(1-fade(elapsed,1.6,5.5))
       root.position.addScaledVector(bird.escape,9*k)
       root.rotation.z+=.55*k
       const angle=Math.atan2(bird.escape.x,bird.escape.z)-root.rotation.y
       root.rotation.y+=Math.atan2(sin(angle),cos(angle))*k
     }
     const beat=fleeing?.21+.72*sin(time*17+i):.12+.56*sin(time*10+i)*fade(sin(time*1.8+i*3),.05,.87)
     wings[0].rotation.z=-beat;wings[1].rotation.z=beat
   })
   for(const {root} of gulls)root.updateMatrixWorld()
   for(const root of roots)root.updateMatrixWorld()
   for(let i=0;i<parts.length;i++)batch.setMatrixAt(i,parts[i].matrixWorld)
   batch.instanceMatrix.needsUpdate=true
 }
}
