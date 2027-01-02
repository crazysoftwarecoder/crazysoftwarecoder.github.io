import {entrance,exit} from './route.js'
import * as T from './three.module.min.js'
import {heading,snow} from './physics.js'

// Across the upper traverse, two opposite runs of a circulating gondola.
export function pass(scene,point,mobile){
  const crossing=2082
  const lift=new T.Group()
  lift.position.copy(point(crossing))
  lift.rotation.y=-heading(crossing)
  scene.add(lift)
  const steel=new T.MeshStandardMaterial({color:0x505762,roughness:.67,metalness:.45})
  const coal=new T.MeshStandardMaterial({color:0x171a1c})
  const red=new T.MeshStandardMaterial({color:0xca2318,metalness:.32,roughness:.21})
  const glass=new T.MeshStandardMaterial({color:0x203746,metalness:.82,roughness:.08,envMapIntensity:1.65})
  const silver=new T.MeshStandardMaterial({color:0xc3c8cc,metalness:.46})
  const cube=new T.BoxGeometry()
  function add(parent,geo,mat,x,y,z){
    const part=new T.Mesh(geo,mat)
    part.position.set(x,y,z)
    part.castShadow=part.receiveShadow=true
    parent.add(part)
    return part
  }
  function box(parent,m,x,y,z,w,h,d){
    const mesh=add(parent,cube,m,x,y,z)
    mesh.scale.set(w,h,d)
    return mesh
  }
  function height(x){
    const u=x-13
    return 13.5-(u<0?.235:.26)*u+.00062*u*u
  }
  const tower=13
  const top=height(tower)
  add(lift,new T.CylinderGeometry(.34,.69,top+13,14),steel,tower,(top-13)*.5,0)
  box(lift,steel,tower,top-.7,0,.7,.52,6.6)
  for(const side of [-1,1]){
    box(lift,steel,tower,top-1.5,side*1.44,.28,3.5,.24).rotation.x=side*1.05
    const z=side*2.64
    const nodes=[]
    for(let x=-120;x<=180;x+=5)nodes.push(new T.Vector3(x,height(x),z))
    add(lift,new T.TubeGeometry(new T.CatmullRomCurve3(nodes),64,.042,6,false),coal,0,0,0)
    const rack=box(lift,steel,tower,top-.34,z,3.8,.17,.3)
    rack.rotation.z=-.24
    for(let i=-3;i<=3;i++){
      add(lift,new T.CylinderGeometry(.2,.2,.22,10),coal,tower+i*.5,height(tower+i*.5)-.21,z).rotation.x=Math.PI/2
    }
  }
  function pod(){
    const pod=new T.Group()
    const shell=(mat,y,top,bottom,h)=>{
      const part=add(pod,new T.CylinderGeometry(top,bottom,h,8),mat,0,y,0)
      part.rotation.y=Math.PI/8
      part.scale.z=1.21
    }
    box(pod,steel,0,0,0,.78,.18,.19)
    box(pod,silver,0,-.69,.35,.105,1.52,.12).rotation.x=-.49
    box(pod,coal,0,-1.36,.24,.38,.22,.84)
    shell(silver,-1.53,1.06,1.18,.16)
    shell(glass,-2.21,1.16,1.24,1.22)
    shell(red,-3.15,1.25,1.06,.68)
    shell(coal,-3.55,1,.91,.14)
    shell(silver,-2.85,1.26,1.26,.062)
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4
      box(pod,coal,1.19*Math.cos(a),-2.21,1.43*Math.sin(a),.077,1.24,.075)
    }
    for(const side of [-1,1])box(pod,coal,0,-2.56,side*1.36,.055,1.81,.063)
    return pod
  }
  // Batch identical cabin parts so the moving lift needs just five draws.
  const template=pod(),sets=new Map(),transform=new T.Matrix4()
  for(const part of template.children){
    part.updateMatrix()
    const key=part.material
    if(!sets.has(key))sets.set(key,{pos:[],norm:[]})
    const {pos,norm}=sets.get(key)
    const g=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone()
    g.applyMatrix4(part.matrix)
    pos.push(...g.attributes.position.array)
    norm.push(...g.attributes.normal.array)
    g.dispose()
  }
  const pods=[]
  for(const [m,{pos,norm}] of sets){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
    const mesh=new T.InstancedMesh(g,m,10)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    lift.add(mesh)
    pods.push(mesh)
  }

  // Small ice grains advect through a repeating world-space volume.
  const count=mobile?650:1800
  const flakes=new T.InstancedMesh(new T.OctahedronGeometry(.013),new T.MeshBasicMaterial({
    color:0xe4f1ff,transparent:true,depthWrite:false
  }),count)
  flakes.frustumCulled=false
  scene.add(flakes)
  const pos=new T.Vector3(),span=new T.Vector3(42,15,42)
  const seeds=Array.from({length:count},()=>new T.Vector3(Math.random()*42,Math.random()*15,Math.random()*42))
  // Both portal planes face towards increasing station. Wind can carry
  // snow past the arches, but no particles fall through the roof.
  const portal=s=>new T.Plane().setFromNormalAndCoplanarPoint(
    new T.Vector3(Math.sin(heading(s)),0,-Math.cos(heading(s))),point(s))
  const start=mobile?null:portal(entrance),end=mobile?null:portal(exit)
  return (a,camera)=>{
    lift.visible=a.s>1710&&a.s<2190
    if(lift.visible){
      for(let i=0;i<10;i++){
        const side=i<5?1:-1
        const x=((i%5)*60+side*(a.time*5.25+23)%300+300)%300-120
        transform.makeRotationX(.025*Math.sin(a.time*1.8+i))
        transform.setPosition(x,height(x),side*2.64)
        for(const mesh of pods)mesh.setMatrixAt(i,transform)
      }
      for(const mesh of pods)mesh.instanceMatrix.needsUpdate=true
    }
    flakes.visible=a.s>1780&&a.s<2640
    if(!flakes.visible)return
    const t=a.time,origin=camera.position
    flakes.material.opacity=.64*snow(a.s)*Math.min(1,(a.s-1780)/90,(2640-a.s)/105)
    const checkRoof=!mobile&&a.s>entrance-38&&a.s<exit+44
    const right=checkRoof?Math.cos(heading(a.s)):0
    const forward=checkRoof?Math.sin(heading(a.s)):0
    const road=checkRoof?point(a.s):null
    let drawn=0
    for(let i=0;i<count;i++){
      const seed=seeds[i]
      pos.set(seed.x+t*1.94+.63*Math.sin(seed.y+t),seed.y-t*(.84+.04*seed.x),seed.z+.32*t)
      pos.sub(origin)
      for(const k of ['x','y','z'])pos[k]-=Math.round(pos[k]/span[k])*span[k]
      const r=Math.min(1,Math.max(0,pos.length()-1.35)*.53)*( .53+.019*seed.z)
      transform.makeScale(r*1.17,r,r)
      pos.add(origin)
      if(checkRoof&&start.distanceToPoint(pos)>0&&end.distanceToPoint(pos)<0){
        const cross=(pos.x-road.x)*right+(pos.z-road.z)*forward
        if(cross<5.7&&cross>-6)continue
      }
      transform.setPosition(pos)
      flakes.setMatrixAt(drawn++,transform)
    }
    flakes.count=drawn
    flakes.instanceMatrix.needsUpdate=true
  }
}
