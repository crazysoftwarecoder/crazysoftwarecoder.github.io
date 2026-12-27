import * as T from './three.module.min.js'

// Model one right glove in millimetres. The left grip uses the same buffers.
export function gloves(){
  const group=new T.Group()
  const V=(...v)=>new T.Vector3(...v)
  const leather=0x262528,edge=0x100f12,suede=0x414044,thread=0xaea499
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.04})
  const sleeve=new T.MeshStandardMaterial({vertexColors:true,roughness:.89})
  // A subtle leather grain and woven jacket grain share one repeating map.
  const pixels=new Uint8Array(128*128*4)
  let seed=751
  for(let i=0;i<pixels.length;i+=4){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const v=seed>>>24
    pixels.set([v,v,v,255],i)
  }
  const grain=new T.DataTexture(pixels,128,128)
  grain.magFilter=T.LinearFilter
  grain.minFilter=T.LinearMipmapLinearFilter
  grain.generateMipmaps=true
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.needsUpdate=true
  material.bumpMap=sleeve.bumpMap=grain
  material.bumpScale=.025
  sleeve.bumpScale=.058
  let vertices=[],colors=[],indices=[]
  function vertex(p,color){
    vertices.push(p.x*.001,p.y*.001,p.z*.001)
    colors.push(...new T.Color(color).toArray())
  }
  function bake(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const uv=[]
    for(let i=0;i<vertices.length;i+=3){
      const [u,v,w]=[vertices[i],vertices[i+1],vertices[i+2]]
      uv.push((u+.48*w)*12,(v-.62*w)*12)
    }
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    vertices=[];colors=[];indices=[]
    return geo
  }
  // Sweep an elliptical section down a path. The section can follow a
  // knuckle, a seam, or the gathered fabric at the end of the jacket.
  function sweep(path,axis,color,n=12){
    let base=vertices.length/3
    const points=path.map(p=>V(...p.slice(0,3)))
    const frames=[]
    for(let j=0;j<points.length;j++){
      const t=points[Math.min(points.length-1,j+1)].clone().sub(points[Math.max(0,j-1)]).normalize()
      const b=t.clone().cross(axis).normalize()
      const a=b.clone().cross(t).normalize()
      const [, , ,u,v=u,shade=color]=path[j]
      const at=(theta,lift=0)=>{
        if(color===cloth){
          const t=points[j].z
          const gathering=Math.sin(4*theta+t*.053)*1.6+Math.sin(7*theta-t*.03)*.94
          const fold=Math.sin(2*theta+t*.14+Math.sin(theta)*2.3)
          lift+=gathering-3.7*Math.pow((fold+1)/2,5)
        }
        return points[j].clone()
        .addScaledVector(a,(u+lift)*Math.cos(theta)).addScaledVector(b,(v+lift)*Math.sin(theta))
      }
      frames.push(at)
      for(let i=0;i<n;i++){
        vertex(at(i*2*Math.PI/n),shade)
        if(j){
          const p=base+j*n+i,q=base+j*n+(i+1)%n
          indices.push(p-n,q-n,p,p,q-n,q)
        }
      }
    }
    return frames
  }
  function cord(points,r,color){
    const path=points.map(p=>[...p.toArray(),r])
    const d=points.at(-1).clone().sub(points[0]).normalize()
    sweep(path,Math.abs(d.y)<.8?V(0,1,0):V(1,0,0),color,6)
  }
  function ring(at,r,color){
    // Two half arcs maintain a stable cross-section for the raised piping.
    for(const start of [0,Math.PI]){
      const arc=Array.from({length:17},(_,i)=>at(start+i*Math.PI/16,.15))
      cord(arc,r,color)
    }
  }
  const cloth=0x232630
  const x=V(1,0,0),y=V(0,1,0)
  const palm=sweep([
    [181,7,13,2,6],[182,7,17,20,32],[185,6,24,24,38],
    [189,3,32,25,40],[193,-2,41,25,39],[196,-9,53,24,36],
    [197,-16,63,24,34],[200,-24,73,24,32],[202,-31,83,24,31],
    [203,-37,94,22,29],[205,-44,105,20,26],[205,-46,107,0,0]
  ],x,leather,28)
  for(let k=0;k<4;k++){
    const h=37-21*k,r=11-.55*k
    const z=Math.sqrt(184*184-h*h)-184
    const knuckle=sweep([
      [183+z,h-7,28,2,3],[188+z,h-6,34,r*.88,r*.81],
      [195+z,h-7,39,r*.93,r*.78],[200+z,h-10,46,r*.79,r*.62],
      [202+z,h-12,49,r*.6,r*.5],[201+z,h-15,51,0,0]
    ],y,suede,14)
    cord(knuckle.slice(1,-1).map(f=>f(.31,.4)),.47,edge)
    const finger=sweep([
      [184+z,h-7,36,r*.85,r],[196+z,h-4,32,r,r*1.13],
      [200+z,h-3,21,r,r*1.13],[202+z,h-2,14,r*.96,r*1.06],
      [202+z,h-2,10,r*.97,r],[202+z,h-2,6,r*.94,r*.91,edge],
      [202+z,h-2,4,r,r],[202+z,h-2,-6,r,r*1.04],[199+z,h-2,-15,r,r],
      [194+z,h-2,-21,r*.92,r*.88],[189+z,h-2,-25,r,r],
      [180+z,h-2,-28,r*.95,r*.9],[175+z,h-3,-27,r*.9,r*.86],
      [171+z,h-4,-23,r*.8,r*.8],[167+z,h-4,-18,0,0]
    ],y,leather,14)
    cord(finger.slice(1,13).map(f=>f(.49,.24)),.58,suede)
    cord(finger.slice(1,13).map(f=>f(.37,.24)),.27,thread)
  }
  const thumb=sweep([
    [189,-5,53,5,8],[182,4,47,16,17],[173,11,39,18,17],
    [161,20,33,15,16],[154,29,30,14,13],[150,37,24,13,12],
    [149,41,20,12,11],[148,45,14,11,10],[149,47,9,7,7],[150,48,5,0,0]
  ],x,leather,18)
  cord(thumb.slice(1,-1).map(f=>f(-.39,.25)),.65,edge)
  cord(thumb.slice(1,-1).map(f=>f(-.22,.35)),.39,thread)
  for(const angle of [.46,1.53,2.67]){
    cord(palm.slice(3,9).map(f=>f(angle,.2)),.72,edge)
    cord(palm.slice(3,9).map(f=>f(angle+.048,.3)),.32,thread)
  }
  // Reinforced perforated panel across the back of the hand.
  for(let j=4;j<=7;j++)for(let i=0;i<7;i++){
    const f=palm[j],theta=.64+i*.28
    const normal=f(theta,1).sub(f(theta)).normalize()
    const p=f(theta,.38)
    sweep([[...p.toArray(),1.3],[...p.addScaledVector(normal,.35).toArray(),.01]],x,0x09090b,7)
  }
  const cuff=sweep([
    [201,-26,74,23,32],[201,-27,76,26,34],[202,-30,81,27,35],
    [204,-39,96,28,36],[205,-44,103,28,36],[205,-45,105,24,32]
  ],x,suede,24)
  ring(cuff[1],1.09,edge)
  ring(cuff[2],.48,thread)
  ring(cuff[4],1.12,edge)
  for(const [i,color] of [0x489ce5,0x234594,0xb63239].entries()){
    cord([cuff[2],cuff[3]].map((f,j)=>f(1.24+i*.106+j*.13,1)),1.45,color)
  }
  // Tighten the fingers around the 184 mm grip with a gradual wrist offset.
  for(let i=0;i<vertices.length;i+=3){
    vertices[i]-=.0095*Math.max(0,Math.min(1,(.086-vertices[i+2])/.053))
  }
  const handGeometry=bake()
  const jacket=sweep([
    [0,0,-16,23,26],[0,0,0,28,33],[0,0,4,29,34],[0,0,9,31,35],
    [0,0,15,34,36],[0,0,19,35,39],[0,0,25,33,36,edge],
    [-2,1,32,39,43],[0,0,43,39,41],[3,-2,54,36,38,edge],
    [2,0,63,41,41],[0,0,83,43,44],[0,2,98,43,42,edge],
    [-3,3,110,46,47],[0,1,140,49,48],[0,0,190,51,52],
    [0,0,223,53,57],[0,0,245,52,54],[0,0,265,56,58],[0,0,300,56,58]
  ],x,cloth,28)
  // Knitted wrist welt, raised seam, and gathered fabric along the forearm.
  ring(jacket[2],1.15,edge)
  ring(jacket[3],.61,thread)
  ring(jacket[4],1.12,edge)
  for(let i=0;i<32;i++){
    const theta=i*Math.PI/16
    cord(jacket.slice(1,5).map(f=>f(theta,.57)),.56,0x333640)
  }
  for(const a of [1.48,3.07,4.98]){
    cord(jacket.slice(4).map(f=>f(a,.57)),1,edge)
    cord(jacket.slice(4).map(f=>f(a+.055,.66)),.5,0x5c6070)
  }
  cord(jacket.slice(3).map(f=>f(.4,.4)),.82,0x36383b)
  const armGeometry=bake()
  const wrist=V(.205,-.044,.103)
  const axis=V(0,0,1)
  const rigs=[-1,1].map(side=>{
    const pivot=new T.Group(),hand=new T.Mesh(handGeometry,material),arm=new T.Mesh(armGeometry,sleeve)
    hand.scale.x=side
    pivot.add(hand)
    group.add(pivot,arm)
    hand.receiveShadow=arm.receiveShadow=true
    return {side,pivot,arm,elbow:V(side*.268,-.233,.385),direction:V()}
  })
  function update(rotationZ){
    const limit=.87
    const angle=Math.sign(rotationZ)*Math.min(Math.abs(rotationZ),.55)+
      Math.sign(rotationZ)*(limit-.55)*Math.tanh(Math.max(0,Math.abs(rotationZ)-.55)/(limit-.55))
    for(const {side,pivot,arm,elbow,direction} of rigs){
      pivot.rotation.z=angle
      arm.position.copy(wrist)
      arm.position.x*=side
      arm.position.applyAxisAngle(axis,angle)
      direction.subVectors(elbow,arm.position)
      arm.scale.z=direction.length()/.3
      arm.quaternion.setFromUnitVectors(axis,direction.normalize())
    }
  }
  update(0)
  return {group,update}
}
