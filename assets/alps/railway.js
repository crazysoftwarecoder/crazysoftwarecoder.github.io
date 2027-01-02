import * as T from './three.module.min.js'
import {heading} from './physics.js'

const station=1002
// Keep the cutting clear without changing the seed of the surrounding forest.
export const railCorridor=(s,x)=>Math.abs(s-station)<7&&Math.abs(x)>6

// Static geometry is batched by finish. Each face uses metric UVs, including
// the soffit and the individual radial blocks of the limestone arch.
function batch(parent,material){
  const pos=[],uv=[],index=[],tints=[]
  const color=new T.Color()
  function quad(a,b,c,d,tint,scale=3){
    const start=pos.length/3
    const length=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i]))/scale
    const width=length(a,b),height=length(a,d)
    pos.push(...a,...b,...c,...d)
    color.setHex(tint)
    for(let i=0;i<4;i++)tints.push(color.r,color.g,color.b)
    uv.push(0,0,width,0,width,height,0,height)
    index.push(start,start+1,start+2,start,start+2,start+3)
  }
  function box(x,y,z,w,h,d,tint){
    const pts=Array.from({length:8},(_,i)=>[x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2])
    for(const face of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]])
      quad(...face.map(i=>pts[i]),tint)
  }
  function bake(){
    const geo=new T.BufferGeometry()
    for(const [key,list,n] of [['position',pos,3],['uv',uv,2],['color',tints,3]])
      geo.setAttribute(key,new T.Float32BufferAttribute(list,n))
    geo.setIndex(index)
    geo.computeVertexNormals()
    material.vertexColors=true
    material.side=T.DoubleSide
    const mesh=new T.Mesh(geo,material)
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
  }
  return {quad,box,bake}
}
export function railway(scene,point,stone,normal){
  const root=new T.Group(),train=new T.Group()
  root.position.copy(point(station))
  root.rotation.y=-heading(station)
  root.add(train)
  scene.add(root)
  const ashlar=batch(root,new T.MeshStandardMaterial({map:stone,normalMap:normal,roughness:.88}))
  const iron=batch(root,new T.MeshStandardMaterial({roughness:.53,metalness:.28}))
  const {cos,PI}=Math
  const spring=2.85,r=7.7,deck=12.1
  for(const sign of [-1,1]){
    ashlar.box(20*sign,-.4,0,24.6,6.5,5,0xa59584)
    ashlar.box(20*sign,(deck+spring)/2,0,24.6,deck-spring,5,0xa59584)
    ashlar.box(8.77*sign,spring,0,2.55,.38,5.7,0xe6d2ad)
    ashlar.box(8.9*sign,.1,0,2.8,5.46,5.38,0xbaa489)
    for(let i=0;i<5;i++)ashlar.box((12+i*4.35)*sign,6,2.56,1.18,12,.48,0xb7a992)
  }
  const wedge=(a,rad,z)=>[Math.cos(a)*rad,spring+Math.sin(a)*rad,z]
  for(let i=0;i<33;i++){
    const a=i*PI/33,b=(i+1)*PI/33
    const tint=[0xe6d4b6,0xcabda4,0xe5dbc3,0xb6a893,0xd3c5a9][i%5]
    ashlar.quad(wedge(a,r,2.5),wedge(b,r,2.5),wedge(b,r,-2.5),wedge(a,r,-2.5),0x877563)
    for(const side of [-1,1]){
      const z=2.5*side
      ashlar.quad(wedge(a,r,z),wedge(b,r,z),[r*cos(b),deck,z],[r*cos(a),deck,z],0x928676)
      const h=i===16?1.12:.83
      const f=z+.15*side
      ashlar.quad(wedge(a+.001,r,f),wedge(b-.001,r,f),wedge(b-.001,r+h,f),wedge(a+.001,r+h,f),tint)
      ashlar.quad(wedge(a,r,f),wedge(b,r,f),wedge(b,r,z),wedge(a,r,z),0x8d8071)
    }
  }
  ashlar.box(0,deck,0,64,.57,5.67,0xe2ceb0)
  ashlar.box(0,deck-.48,0,64,.22,5.36,0x77664f)
  const steel=0x3b4646
  for(const side of [-1,1]){
    iron.box(0,12.44,.75*side,64,.18,.14,steel)
    for(let i=0;i<3;i++)iron.box(0,12.61+i*.325,2.49*side,64,.052,.057,steel)
    for(let i=-22;i<=22;i++)iron.box(i*1.4,12.79,2.49*side,.072,1.02,.072,steel)
  }
  for(const x of [-13,13]){
    iron.box(x,15.72,-2.16,.22,7.23,.21,steel)
    iron.box(x,18.26,-.78,.11,.11,3.3,steel)
    iron.box(x,17.95,0,.15,.61,.15,0x392925)
  }
  iron.box(0,17.66,0,68,.041,.046,steel)
  ashlar.bake()
  iron.bake()
  // Articulated regional multiple unit. Nose points toward the right bank.
  const shell=batch(train,new T.MeshStandardMaterial({roughness:.34,metalness:.18}))
  const lights=batch(train,new T.MeshBasicMaterial({color:new T.Color(2.4,2.17,1.84)}))
  const red=0xe21c25,window=0x17242e,light=0xe2e4da
  train.position.y=12.51
  for(let i=0;i<3;i++){
    const x=-9-i*18.44
    shell.box(x,.49,0,17.54,.84,2.45,0x283035)
    shell.box(x,1.29,0,18,1.21,2.86,red)
    shell.box(x,2.51,0,17.95,1.33,2.83,window)
    shell.box(x,3.33,0,17.95,.37,2.8,red)
    shell.box(x,3.6,0,17.8,.23,2.56,0x887f78)
    shell.box(x,3.83,0,8.74,.36,2.3,steel)
    shell.box(x,.88,0,18.03,.19,2.872,light)
    for(let j=-5;j<=5;j++){
      const door=Math.abs(j)===3
      shell.box(x+j*1.52,2.49,0,.14,1.35,2.843,red)
      if(door){
        shell.box(x+j*1.52,2.083,0,1.49,2.77,2.9,light)
        for(const side of [-1,1])shell.box(x+j*1.52+side*.326,2.5,0,.51,1.09,2.93,window)
        shell.box(x+j*1.52,2.08,0,.052,2.74,2.94,steel)
      }else{
        shell.box(x+j*1.52+.69,2.66,0,1.32,.55,2.834,j%3?0x425863:0x344954)
        lights.box(x+j*1.52+.69,2.962,0,1.27,.043,2.867,0xc8a763)
      }
    }
    if(i<2)shell.box(x-9.2,1.93,0,.53,2.88,2.61,steel)
    else shell.box(x-9.02,2,0,.07,2.86,2.77,red)
  }
  const profile=[[0,.62],[.72,.96],[.77,1.79],[-.36,3.31],[-.8,3.52]]
  for(let i=1;i<profile.length;i++){
    const [a,y]=profile[i-1],[b,h]=profile[i]
    shell.quad([a,y,1.43],[a,y,-1.43],[b,h,-1.43],[b,h,1.43],i===3?window:red)
    for(const z of [-1.43,1.43])shell.quad([a,y,z],[b,h,z],[-.86,h,z],[-.86,y,z],red)
  }
  for(const sign of [-1,1])lights.box(.769,1.5,sign*1.04,.13,.24,.48,0xfff4cb)
  shell.bake()
  lights.bake()
  let start=null,previous=0
  return a=>{
    const d=station-a.s
    root.visible=d<280&&d>-56
    if(d>165||d< -56||a.time<previous)start=null
    previous=a.time
    if(!root.visible)return
    if(start==null&&d<107)start=a.time+(d-60)/Math.max(14,a.v)-4.72
    const elapsed=start==null?-1:a.time-start
    train.visible=elapsed>=0&&elapsed<9
    train.position.x=-49+elapsed*16
  }
}
