import {surfaceAt} from './waves.js'
import * as T from './three.module.min.js'

const {sin,cos,PI,abs}=Math
const level=-3.6
const up=new T.Vector3(0,1,0)
const unit=new T.BoxGeometry()
const post=new T.CylinderGeometry(1,1,1,9)

// Bake fittings, planks and rigging into a single draw per moving object.
function model(){
  const position=[],colors=[],indices=[]
  const matrix=new T.Matrix4(),rotation=new T.Quaternion(),tmp=new T.Vector3()
  function part(shape,p,scale,q,color){
    const first=position.length/3
    const c=new T.Color(color)
    matrix.compose(p,q,scale)
    for(let i=0;i<shape.attributes.position.count;i++){
      tmp.fromBufferAttribute(shape.attributes.position,i).applyMatrix4(matrix)
      position.push(tmp.x,tmp.y,tmp.z)
      colors.push(c.r,c.g,c.b)
    }
    for(const n of shape.index.array)indices.push(first+n)
  }
  function box(x,y,z,w,h,d,color,angle=0){
    part(unit,new T.Vector3(x,y,z),new T.Vector3(w,h,d),rotation.setFromAxisAngle(up,angle),color)
  }
  function rod(a,b,r,color){
    const p=new T.Vector3(...a),v=new T.Vector3(...b).sub(p)
    const center=p.addScaledVector(v,.5)
    const scale=new T.Vector3(r,v.length(),r)
    part(post,center,scale,rotation.setFromUnitVectors(up,v.normalize()),color)
  }
  function face(a,b,c,d,color){
    const k=position.length/3
    const shade=new T.Color(color)
    for(const pt of [a,b,c,d]){
      position.push(...pt)
      colors.push(shade.r,shade.g,shade.b)
    }
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  function bake(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  return {box,rod,face,bake}
}

function pier(){
  const {box,rod,bake}=model()
  for(const side of [-1,1]){
    box(5,.37,side*.77,11.9,.21,.19,0x573521)
    for(let i=0;i<6;i++){
      const x=i*2.08,z=side*1.01
      rod([x,-.68,z],[x,.95,z],.116,0x744b31)
      rod([x,.94,z],[x,1.002,z],.119,0xb59876)
      rod([x,.77,z],[x,.85,z],.12,0x342b25)
      if(i<5)rod([x,.01,z],[x+1.1,.43,z],.062,0x62412e)
    }
  }
  const boards=[0xb88654,0xab7b50,0xba905f,0x92653f,0xb18763]
  for(let j=0;j<55;j++)box(j*.212-.74,.51,0,.202,.088,1.94,boards[(j*11+j%3)%5])
  // Ladder and safety ring at the outer end.
  for(const z of [-.34,.34]){
    rod([10.9,-.62,z],[10.9,1.03,z],.031,0xc7d1cc)
    rod([10.9,1.03,z],[10.39,1.03,z],.031,0xc7d1cc)
    rod([10.39,1.03,z],[10.39,.53,z],.031,0xc7d1cc)
  }
  for(let i=0;i<5;i++)rod([10.91,.56-.245*i,-.34],[10.91,.56-.245*i,.34],.029,0xb8bfbc)
  rod([8.31,.6,1],[8.31,1.95,1],.044,0x343d42)
  const ring=t=>[8.31+.346*cos(t),1.51+.346*sin(t),1.1]
  for(let i=0;i<24;i++)rod(ring(i*PI/12),ring((i+1)*PI/12),.072,i%6<2?0xf4ebdd:0xef3d0d)
  return bake()
}

// Bow faces local +X. The individual strakes curve upward toward both ends.
function boat(sailing,accent){
  const {box,rod,face,bake}=model()
  const size=sailing?4.42:2.18,beam=sailing?1.48:.81
  const sheer=t=>(sailing?.77:.42)+(.19*t*t+.078*t)
  const point=(u,r,sign)=>{
    const width=(1-u*u)*.85+.15-.144*u
    return [u*size*(.91+.09*r),sheer(u)-.65*(1-r)*(sailing?1.73:1),sign*beam*width*(.51+.49*r)]
  }
  const palette=sailing?[accent,0xf3f2df,0xe7e6d7,accent,0xfffcf1]:[0x523422,0x82502b,0x96572e,0xbc8043,0xe5be77]
  for(let i=0;i<18;i++){
    const a=i/9-1,b=(i+1)/9-1
    for(const side of [-1,1]){
      for(let j=0;j<5;j++){
        const low=j/5,high=(j+1)/5
        face(point(a,low,side),point(b,low,side),point(b,high,side),point(a,high,side),palette[j])
      }
    }
    const h=sailing?1:.49
    face(point(a,h,-1),point(a,h,1),point(b,h,1),point(b,h,-1),sailing?0xece6d7:0x633815)
  }
  face(point(-1,0,-1),point(-1,0,1),point(-1,1,1),point(-1,1,-1),palette[2])
  if(!sailing){
    for(const x of [-1.18,-.08,1])box(x,.355,0,.37,.06,x===-.08?1.46:1.12,0xda9e64)
    for(const side of [-1,1]){
      rod([-1.6,.422,.36*side],[1.12,.422,.18*side],.039,0xffce87)
      box(-1.3,.43,.34*side,.58,.046,.17,0xcf9357)
    }
    rod([-1.65,.535,0],[-2.57,.81,-1.1],.018,0xc9b081)
    rod([2.09,.62,0],[1.58,.81,-1.1],.018,0xc9b081)
  }else{
    box(-.41,1,0,3.77,.55,1.97,0xe9e8de)
    box(-.4,1.07,0,3.17,.22,2.01,0x29364a)
    rod([.48,.71,0],[.48,12.98,0],.061,0xc7d1d0)
    rod([.48,1.95,0],[-4.09,1.95,0],.069,0xc7d1d0)
    for(const side of [-1,1]){
      rod([.48,12.83,0],[4.27*side,.98,0],.015,0x4d5054)
      const at=(u,v)=>[.48+side*(.11+u*(1-v)*4.22),1.98+v*(side===1?9.36:10.72),(.81*sin(PI*u)+.28*u)*(1-v)]
      for(let i=0;i<6;i++)for(let j=0;j<12;j++){
        const u=i/6,v=j/12
        const tint=j===2||j===9&&side<0?accent:(j%3?0xfffcef:0xe5e6df)
        face(at(u,v),at(u+1/6,v),at(u+1/6,v+1/12),at(u,v+1/12),tint)
      }
    }
  }
  return bake()
}

function reeds(){
  const {face,bake}=model()
  for(let i=0;i<33;i++){
    const a=i*2.4,x=cos(a)*.71,z=sin(a)*.89
    const h=.61+.55*abs(sin(i*4.12)),lean=.34*sin(a*9)
    const tint=[0x9e9a47,0x818d37,0x5c7126,0xaeb451][i%4]
    face([x,-.25,z],[x+.043,-.25,z],[x+lean+.022,h,z+.3],[x+lean,h+.16,z+.3],tint)
    if(i%4===0)face([x+lean,h,z+.3],[x+lean+.06,h,z+.3],[x+lean+.1,h+.24,z+.3],[x+lean+.05,h+.24,z+.3],0x875127)
  }
  return bake()
}

// A moored, three-deck motor yacht. Build the flared hull from transverse
// sections so the waterline, glazing and railings follow the same sheer.
function flagship(){
  const {box,rod,face,bake}=model()
  const hull=0x203245,glass=0x183445,white=0xf8f5e8,steel=0xb4c0c6,teak=0xb2855c
  const edge=(t,y,side)=>{
    const beam=4.72*(1-.17*(1-t)**8-.992*t**4)
    return [-18+36*t+(y-2)*.42*t, y+.92*t**5,side*beam*(.9+.032*y)]
  }
  const levels=[[-1.65,hull],[.21,white],[.34,hull],[2.93,steel],[3.08,white],[3.62,teak]]
  for(const side of [-1,1]){
    for(let i=0;i<32;i++){
      const a=i/32,b=(i+1)/32
      for(let j=0;j<levels.length-1;j++){
        const [low,c]=levels[j],high=levels[j+1][0]
        face(edge(a,low,side),edge(b,low,side),edge(b,high,side),edge(a,high,side),c)
      }
      face(edge(a,3.62,side),edge(b,3.62,side),edge(b,3.62,0),edge(a,3.62,0),teak)
      if(i%2===0)rod(edge(a,3.62,side),edge(a,4.39,side),.036,steel)
      rod(edge(a,4.39,side),edge(b,4.39,side),.036,steel)
      if(i>3&&i<26&&i%4!==0){
        const port=(u,h)=>edge(u,h,side*1.009)
        face(port(a,1.68),port(b-.004,1.68),port(b-.004,2.24),port(a,2.24),0x090f18)
      }
    }
    for(let j=0;j<2;j++){
      const x=-13+j*3.7,y=3.62+j*2.49,w=side*(3.85-j*.7),nose=9.5-j*4.3
      face([x,y,w],[nose,y,w],[nose-1.92,y+2.36,w*.88],[x+1.38,y+2.36,w*.88],glass)
      face([x,y,w],[x+1.37,y+2.37,w*.89],[x+2.4,y+2.37,w*.89],[x+1,y,w],white)
      for(let k=x+3;k<nose-1;k+=2.18)rod([k,y,w],[k-.68,y+2.34,w*.89],.052,steel)
      if(side===1){
        face([nose,y,-w],[nose,y,w],[nose-1.92,y+2.36,w*.88],[nose-1.92,y+2.36,-w*.88],glass)
        box((x+nose)/2-2.32,y+2.34,0,nose-x+2.66,.36,2*w+.43,white)
        box((x+nose)/2,y+.26,0,nose-x+.36,.53,2*w+.14,white)
      }
      for(let k=0;k<4;k++)rod([x-k,y,w],[x-k,y+.85,w],.046,steel)
      rod([x-3,y+.85,w],[x,y+.85,w],.048,steel)
    }
    rod([-4,8.5,side*2.8],[-2,10.8,side*2.11],.24,white)
    rod([1,8.5,side*2.5],[.2,10.8,side*2.05],.13,white)
    rod([-1,10.8,side*1.38],[-1,11.71,side*1.38],.56,white)
    rod([-2.2,10.8,side*1.9],[-2.4,12.84,side*1.9],.045,steel)
    box(10.8,4,side*1.6,2.3,.4,1.5,white)
  }
  box(-17.94,1.28,0,.21,4.69,6.99,hull)
  for(let j=0;j<9;j++)box(-20.3+j*.3,.44+j*.37,0,.68,.36,5.8,j%2?white:teak)
  box(-20.28,.36,0,2.61,.26,7,teak)
  box(-1.3,10.72,0,7.2,.29,4.84,white)
  rod([-.8,10.7,0],[.1,14.3,0],.115,steel)
  box(-.14,13.31,0,2.75,.18,.28,white)
  rod([-17,6,0],[-17.6,8.34,0],.059,white)
  for(let i=0;i<3;i++)box(-18.56,8.16-i*.32,0,1.92,.324,.045,[0x16151b,0xbb192a,0xffba1a][i])
  return bake()
}

export function lakeside(scene,point,heading){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const dock=pier(),rowboat=boat(false),grass=reeds()
  const yachts=[0x235681,0xb72b1e,0xb77e2c].map(c=>boat(true,c))
  const groups=[]
  function place(s,x,range){
    const root=new T.Group()
    root.userData.lakeside=true
    root.position.copy(point(s,x))
    root.position.y=level
    root.rotation.y=-heading(s)
    scene.add(root)
    groups.push({root,s,range})
    return root
  }
  for(const s of [32,245,493,3690,3950,4192]){
    const root=place(s,11.5,212)
    const platform=new T.Mesh(dock,material)
    platform.castShadow=platform.receiveShadow=true
    root.add(platform)
    const hull=new T.Mesh(rowboat,material)
    hull.position.set(8.81,0,2.12)
    hull.castShadow=hull.receiveShadow=true
    root.add(hull)
    groups[groups.length-1].hull=hull
    const clumps=new T.InstancedMesh(grass,material,50)
    const instance=new T.Object3D()
    for(let i=0;i<50;i++){
      const t=s+(i%2?1:-1)*(2.4+i*.73+sin(i*.34)*3)
      instance.position.copy(point(t,13.88+sin(i*.55)*.95)).sub(root.position).applyAxisAngle(up,heading(s))
      instance.position.y=0
      instance.rotation.y=i*2.39
      instance.scale.setScalar(.7+.57*abs(cos(8.01*i)))
      instance.updateMatrix()
      clumps.setMatrixAt(i,instance.matrix)
    }
    root.add(clumps)
  }
  const mooring=place(4116,35,440)
  const yacht=new T.Mesh(flagship(),material)
  yacht.rotation.y=-.49
  mooring.add(yacht)
  groups[groups.length-1].hull=yacht
  const fleet=[[115,62],[189,97],[325,62],[527,117],[623,80],
    [3720,68],[3850,97],[4010,75],[4152,69],[4270,85]]
  for(const [i,[s,x]] of fleet.entries()){
    const root=place(s,x,365)
    const hull=new T.Mesh(yachts[i%3],material)
    hull.rotation.y=i%2?.45:-.42
    hull.scale.setScalar(.75+.3*abs(sin(i+2)))
    root.add(hull)
    groups[groups.length-1].hull=hull
  }
  const center=new T.Vector3(),wave=new T.Vector3()
  return function update(s,time,camera){
    for(const {root,s:station,range,hull} of groups){
      root.visible=station-s<range&&station-s>-70
      if(!root.visible)continue
      center.copy(hull.position).applyQuaternion(root.quaternion).add(root.position)
      surfaceAt(center.x,center.z,time,wave)
      center.y=level
      wave.multiplyScalar(1-T.MathUtils.smoothstep(center.distanceTo(camera.position),38,122))
      if(hull===yacht)wave.multiplyScalar(.16)
      const angle=root.rotation.y+hull.rotation.y
      hull.position.y=wave.y
      hull.rotation.order='YXZ'
      hull.rotation.x=-.63*(wave.x*sin(angle)+wave.z*cos(angle))
      hull.rotation.z=.7*(wave.x*cos(angle)-wave.z*sin(angle))
    }
  }
}
