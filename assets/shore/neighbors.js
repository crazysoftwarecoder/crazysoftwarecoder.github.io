import * as T from '../alps/three.module.min.js'
import * as walks from '../alps/walk.js'
import {wildlife} from './wildlife.js?v=3'

const {sin,cos,PI}=Math
const {smoothstep:fade,lerp}=T.MathUtils
const parents=[-1,0,1,2,3,4,3,6,7,0,9,10,3,12,13,0,15,16]
const loader=new T.TextureLoader().setPath('/assets/alps/')

// The blog's Rocketbox exports store world-space bind positions and packed weights.
// Keep these lightweight rigs independent of the driving game's car and portrait code.
async function walker(scene,name,x,direction,z,speed,shadow){
 const [data,...materials]=await Promise.all([
  new T.FileLoader().setResponseType('json').loadAsync('/assets/alps/'+name+'.json'),
  ...['body','head','opacity'].map(async part=>{
   const map=await loader.loadAsync(name+'-'+part+'.webp')
   map.colorSpace=T.SRGBColorSpace
   map.wrapS=map.wrapT=T.RepeatWrapping
   return new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:part==='opacity'?.32:0})
  })
 ])
 const {vertices,indices,bones}=data,geo=new T.BufferGeometry()
 for(const [attr,start,size,scale] of [['position',0,3,.0001],['uv',3,2,.0001],['skinIndex',5,4,1],['skinWeight',9,4,1]]){
   const values=[]
   for(let i=0;i<vertices.length;i+=13)for(let j=0;j<size;j++)values.push(vertices[i+start+j]*scale)
   const Attribute=attr==='skinIndex'?T.Uint16BufferAttribute:T.Float32BufferAttribute
   geo.setAttribute(attr,new Attribute(values,size))
 }
 geo.setIndex(indices.flat())
 let base=0
 indices.forEach((group,i)=>{geo.addGroup(base,group.length,i);base+=group.length})
 geo.computeVertexNormals()
 const mesh=new T.SkinnedMesh(geo,materials)
 mesh.normalizeSkinWeights()
 const joint=bones.map(v=>{
   const b=new T.Bone()
   b.position.fromArray(v).multiplyScalar(.0001)
   mesh.add(b)
   return b
 })
 const rest=joint.map((b,i)=>i?b.position.clone().sub(joint[parents[i]].position):b.position.clone())
 joint[0].userData.bind=joint[0].position.clone()
 mesh.updateMatrixWorld(true)
 mesh.bind(new T.Skeleton(joint))
 mesh.receiveShadow=true
 const root=new T.Group()
 root.name='Beach neighbor '+name
 root.add(mesh)
 scene.add(root)
 shadow(root,.39,.23,.019)
 const clip=walks[name],stride=-clip.at(-1)[2]*.001
 const dest=new T.Quaternion(),goal=new T.Quaternion(),axis=new T.Vector3()
 const aim=(i,x,y,z)=>goal.setFromUnitVectors(axis.copy(rest[i+1]).normalize(),new T.Vector3(x,y,z).normalize())
 let distance=0,age=10,turn=0,from=direction,greeted=false
 function update(dt,eye){
   age+=dt
   const facing=fade(age,.08,.67)*(1-fade(age,2.42,3.08))
   const wave=fade(age,.41,.94)*(1-fade(age,2.08,2.61))
   const moving=1-fade(age,0,.38)+fade(age,2.83,3.2)
   if(!turn&&Math.abs(x)>=24&&direction*x>0){from=direction;turn=.001}
   if(turn){
     turn=Math.min(1,turn+dt/1.4)
     if(turn===1){direction=-from;turn=0;greeted=false}
   }
   const heading=turn?from*cos(turn*PI):direction
   const step=dt*speed*moving*Math.abs(heading)
   x+=step*Math.sign(heading)
   distance+=step
   root.position.set(x,-.015,z)
   const yaw=-heading*PI/2
   const toward=Math.atan2(x-eye.x,z-eye.z)
   root.rotation.y=yaw+facing*Math.atan2(sin(toward-yaw),cos(toward-yaw))
   const phase=distance/stride%1,f=phase*(clip.length-1),k=Math.floor(f)
   const a=clip[k],b=clip[k+1],value=j=>lerp(a[j],b[j],f-k)*.001
   const sway=sin(age*10.8)
   for(let i=0;i<joint.length;i++){
     const {position:p,quaternion:q}=joint[i],j=3+4*i
     q.fromArray(a,j).normalize().slerp(dest.fromArray(b,j).normalize(),f-k)
     if(i){
       const parent=joint[parents[i]]
       p.copy(rest[i]).applyQuaternion(parent.quaternion).add(parent.position)
     }else p.set(value(0),value(1),value(2)+phase*stride)
     if(i===0)p.lerp(joint[0].userData.bind,facing)
     if(i===0||i>=9&&i<=11||i>=15)q.slerp(dest.identity(),facing)
     if(i===5)q.slerp(goal.setFromAxisAngle(axis.set(1,0,0),.27),facing)
     if(wave){
       if(i===6)q.slerp(aim(i,-1,.12,-.34),wave)
       if(i===7)q.slerp(aim(i,-.15+.33*sway,1,-.16),wave)
       if(i===8)q.slerp(goal.setFromAxisAngle(axis.set(0,0,1),-2.21+.41*sway),wave)
     }
   }
 }
 // The same model starts a new pass only beyond the ends of the porch view.
 // Both lines share one clip so a single tap authorizes the entire exchange.
 const voice=new Audio('/assets/shore/hello-'+name+'.mp3')
 return {root,update,voice,stopX:()=>x+direction*speed*.19,
   get available(){return !greeted&&!turn&&Math.abs(x)<21},
   greet(){greeted=true;age=0}
 }
}

export function neighbors(scene,cam,hands,effects){
 const tex=document.createElement('canvas')
 tex.width=tex.height=64
 const ctx=tex.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'rgba(33,20,12,.6)');g.addColorStop(1,'rgba(33,20,12,0)')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,depthWrite:false})
 const plane=new T.PlaneGeometry(2,2)
 function shadow(root,w,d,y){
   const m=new T.Mesh(plane,shade)
   m.rotation.x=-PI/2;m.scale.set(w,d,1);m.position.y=y;root.add(m)
   return m
 }
 const animals=wildlife(scene,shadow,effects)
 const people=[]
 for(const args of [['driver',-10,1,-10.79,1.13],['rider',5,-1,-11.49,1.02]]){
   walker(scene,...args,shadow).then(p=>people.push(p)).catch(console.error)
 }
 const hi=document.createElement('button')
 hi.id='greet'
 hi.textContent='Say hi · Y';hi.hidden=true
 document.getElementById('actions').append(hi)
 const reply=document.createElement('output')
 reply.id='hello';reply.hidden=true
 document.body.append(reply)
 let age=4,onPorch=false,focus=null,playing=null,voices=true
 const look=new T.Camera(),forward=new T.Vector3(),target=new T.Vector3()
 // A brief lean over the rail keeps the returning wave visible from the sofa.
 // Score sightlines against the two palms that frame the beach.
 function choose(nearby){
   let best=Infinity,choice
   cam.getWorldDirection(forward)
   for(const p of nearby){
     const pos=p.root.position
     const offset=target.copy(pos).sub(cam.position)
     const base=offset.length()*.12-3*offset.normalize().dot(forward)
     for(const dx of [0,-.6,.6,-1.3,1.3,-2,2]){
       const x=T.MathUtils.clamp(cam.position.x+dx,-7.31,7.31)
       if([-4.7,-1.6,1.6,4.7].some(post=>Math.abs(x-post)<.24))continue
       const cross=lerp(x,p.stopX(),2.04/(-7.78-pos.z))
       const score=base+Math.abs(dx)*.46+(Math.abs(Math.abs(cross)-7.14)<.93?9:0)
       if(score<best){choice={p,x};best=score}
     }
   }
   return choice
 }
 const available=p=>p.available&&Math.abs(p.root.position.x-cam.position.x)<17
 function greet(){
   if(!onPorch||age<3.25)return
   const nearby=people.filter(available)
   if(!nearby.length)return
   focus=choose(nearby)
   focus.p.greet()
   if(voices){
     const clip=focus.p.voice
     playing=clip
     clip.currentTime=0
     clip.play().catch(()=>{if(playing===clip)playing=null})
   }
   window.gtag?.('event','stillwater_greet')
   age=0;reply.textContent='You: Hi there!'
 }
 hi.onclick=greet
 function stopVoice(){
   playing?.pause()
   playing=null
 }
 return {greet,
   get voices(){return voices},
   set voices(enabled){voices=enabled;if(!enabled)stopVoice()},
   update(dt,porch,allowLook=true,drone,quack){
   age+=dt
   onPorch=porch
   for(const p of people)p.update(dt,cam.position)
   animals(dt,cam.position,drone,quack)
   if(!porch||!allowLook||age>3.24)focus=null
   if(!porch)age=4
   if(playing&&(age>=3.25||playing.ended))stopVoice()
   if(focus){
     const k=fade(age,0,.83)*(1-fade(age,2.42,3.24))
     look.position.set(focus.x,5.02,-7.78)
     target.copy(focus.p.root.position);target.y=1.18
     look.lookAt(target)
     cam.position.lerp(look.position,k)
     cam.quaternion.slerp(look.quaternion,k)
     hands.wave(age)
   }
   hi.hidden=!porch||age<3.25||!people.some(available)
   reply.hidden=!porch||age>2.7
   const elapsed=playing?.currentTime??age
   if(elapsed>=1.1&&!reply.hidden&&reply.textContent==='You: Hi there!')reply.textContent='How are you doing?'
 }}
}
