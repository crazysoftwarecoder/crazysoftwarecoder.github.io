import {boathouse,pennant} from './boathouse.js'
import {surfaceAt} from './waves.js'
import * as T from './three.module.min.js'

const {sin,cos,PI,abs}=Math
const level=-3.6
const up=new T.Vector3(0,1,0)
const unit=new T.BoxGeometry()
const post=new T.CylinderGeometry(1,1,1,9)

// Bake fittings, planks and rigging into a single draw per moving object.
export function model(){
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
  return {box,rod,face,bake,part}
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
  const {box,rod,face,bake,part}=model()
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
  const {face,bake,part}=model()
  for(let i=0;i<33;i++){
    const a=i*2.4,x=cos(a)*.71,z=sin(a)*.89
    const h=.61+.55*abs(sin(i*4.12)),lean=.34*sin(a*9)
    const tint=[0x9e9a47,0x818d37,0x5c7126,0xaeb451][i%4]
    face([x,-.25,z],[x+.043,-.25,z],[x+lean+.022,h,z+.3],[x+lean,h+.16,z+.3],tint)
    if(i%4===0)face([x+lean,h,z+.3],[x+lean+.06,h,z+.3],[x+lean+.1,h+.24,z+.3],[x+lean+.05,h+.24,z+.3],0x875127)
  }
  return bake()
}

// Aft to bow in metres. Continuous transverse sections keep the sheer,
// tapered window ribbons and teak margins on the same curved surface.
function flagship(){
  const {box,rod,face,bake,part}=model()
  const pearl=0xfffefa,shade=0xbbccdb,trim=0xe8eff6,glass=0x091725,chrome=0xadc3ce
  const dark=0x071222,teak=0xd2a279,bronze=0xbc6534
  const dome=new T.SphereGeometry(1,20,12)
  function ball(x,y,z,r,h,d,color){
    part(dome,new T.Vector3(x,y,z),new T.Vector3(r,h,d),new T.Quaternion(),color)
  }
  const beam=t=>5.1*(1-.25*(1-t)**22-.998*t**5)
  const edge=(t,y,s)=>[-24+48*t+(y-5)*.37*t**6,y+1.24*t**6,s*beam(t)*(.93+.014*y)]
  const steps=80
  for(const side of [-1,1]){
    for(let i=0;i<steps;i++){
      const a=i/steps,b=(i+1)/steps
      const strip=(lo,hi,c,k=1)=>face(edge(a,lo,side*k),edge(b,lo,side*k),edge(b,hi,side*k),edge(a,hi,side*k),c)
      strip(-1.8,.17,dark)
      strip(.17,.33,bronze)
      strip(.33,1.1,pearl)
      const top=i<16?1.1:5.18
      if(i>=16){
        strip(1.1,4.92,trim)
        strip(4.92,5.18,pearl)
        if(i>=22&&i<76){
          const window=(t,upper)=>{
            const curve=Math.max(0,(.38-t)/.105)**2
            const taper=Math.max(0,(t-.84)/.11)
            return edge(t,upper?4.38-.58*curve:2.88+.64*curve+1.28*taper*taper,side*1.005)
          }
          face(window(a,false),window(b,false),window(b,true),window(a,true),i%9===0?0x142537:glass)
        }
        if(i>31&&i<62&&i%6<4)strip(1.06,1.72,dark,1.007)
        if(i>=64&&i%3===0)strip(1.27,1.59,glass,1.007)
      }
      face(edge(a,top,side),edge(b,top,side),edge(b,top,0),edge(a,top,0),teak)
      rod(edge(a,top,side),edge(b,top,side),.113,pearl)
      rod(edge(a,top+.74,side),edge(b,top+.74,side),.031,chrome)
      if(i%3===0)rod(edge(a,top,side),edge(a,top+.74,side),.027,chrome)
    }
    // Descending beach club stairs with flared quarter panels.
    const q=side*4.87
    face([-18,1.09,q],[-14,1.09,q],[-14,5.18,q],[-15.1,5.18,q],pearl)
    rod([-18,1.16,q],[-15.1,5.18,q],.1,trim)
    for(let i=0;i<12;i++)box(-18.2+i*.32,1.26+i*.34,side*3.87,.36,.34,1.54,i%2?teak:trim)
    for(let j=0;j<2;j++){
      box(-19.3-j*1.95,1.32,side*3.52,1.7,.36,1.04,trim)
      box(-19.92-j*1.95,1.56,side*3.52,.48,.18,.99,pearl)
      box(12+j*2.12,5.73,side*1.41,2,.43,2.53,pearl)
    }
  }
  // Teak seams, stainless swim ladder and pool coping.
  for(let i=0;i<37;i++){
    const x=-23.6+i*.24
    for(const side of [-1,1])box(x,1.116,side*3.02,.018,.014,1.68,0x956f52)
  }
  for(const side of [-1,1]){
    const z=side*.39
    rod([-23.5,1.11,z],[-24.5,1.72,z],.059,chrome)
    rod([-24.5,1.72,z],[-24.5,.2,z],.059,chrome)
    rod([-22.42,1.31,side*2.39],[-18.48,1.31,side*2.39],.054,trim)
  }
  for(let i=0;i<4;i++)box(-24.5,.29+i*.27,0,.2,.05,.8,chrome)
  box(-14.36,3.11,0,.23,4.06,9.64,trim)
  box(-14.5,2.77,0,.15,3.11,5.62,glass)
  box(-23.98,.25,0,.04,1.71,7.12,trim)
  box(-20.46,1.18,0,4.28,.19,5.06,pearl)
  box(-20.46,1.29,0,3.97,.04,4.78,0x48c4ce)
  // Three raked glasshouses with cantilevered decks and chamfered brows.
  function deck(a,b,y,w,h){
    const rim=(t,z,s)=>[a+(b-a)*t,y+z+.28*sin(t*PI)-.39*t**7,s*w*(1-.39*(1-t)**22-.58*t**12)]
    for(let i=0;i<24;i++){
      const u=i/24,v=(i+1)/24
      for(const s of [-1,1]){
        face(rim(u,0,s),rim(v,0,s),rim(v,h,s),rim(u,h,s),pearl)
        face(rim(u,h,s),rim(v,h,s),rim(v,h,0),rim(u,h,0),trim)
        face(rim(u,0,s),rim(v,0,s),rim(v,0,0),rim(u,0,0),shade)
        rod(rim(u,h,s),rim(v,h,s),.071,pearl)
      }
    }
    for(const t of [0,1])face(rim(t,0,-1),rim(t,h,-1),rim(t,h,1),rim(t,0,1),trim)
  }
  for(const [aft,bow,y,w,h] of [[-12.8,13,5.18,4.38,2.2],[-8.7,9.3,7.99,3.74,1.89],[-4.34,5,10.49,2.91,1.37]]){
    const roof=y+h
    deck(aft-2.94,bow-3.38,roof,w+.24,.61)
    for(const side of [-1,1]){
      const z=side*w
      const pane=(u,v)=>{
        const rake=3.32*v+1.48*v*v
        const x=aft+.61*v+u*(bow-aft-.61*v-rake)
        return [x,y-.12+v*(h+.23+.26*sin(PI*u)-.21*u**7),z*(1-.106*v-.23*u**9)]
      }
      for(let i=0;i<24;i++){
        const a=i/24,b=(i+1)/24
        face(pane(a,0),pane(b,0),pane(b,1),pane(a,1),i%5===2?0x10263a:glass)
        if(i%3===0)rod(pane(a,0),pane(a,1),.029,0x233449)
        rod(pane(a,.03),pane(b,.03),.136,pearl)
      }
      const sweep=(t,top)=>{
        const [x,r,d]=pane(.04+.68*t,.03+.97*(1-(1-t)**1.7))
        return [x,r+(top?.55:-.08)*(1-t),d*1.024]
      }
      for(let i=0;i<16;i++){
        const a=i/16,b=(i+1)/16
        face(sweep(a,0),sweep(b,0),sweep(b,1),sweep(a,1),pearl)
      }
      rod(pane(1,0),pane(1,1),.13,trim)
      rod([aft-2.8,y,z],[aft-2.8,roof,z],.047,dark)
      rod([aft-2.8,y+.72,z],[aft,y+.72,z],.038,chrome)
      box(aft-1.23,y+.32,z*.69,1.55,.64,1.26,teak)
      box(aft-1.23,y+.7,z*.69,1.61,.16,1.3,pearl)
    }
    face([aft,y,-w],[aft,y,w],[aft+.61,roof,w*.89],[aft+.61,roof,-w*.89],glass)
    face([bow,y,-w*.77],[bow,y,w*.77],[bow-4.8,roof,w*.664],[bow-4.8,roof,-w*.664],0x142739)
  }
  for(const [x,y,w] of [[-15.5,8,3.73],[-11.39,10.5,3.19],[-7,12.49,2.45]]){
    box(x+2.25,y+.036,0,4.1,.046,w*1.77,teak)
    for(const side of [-1,1]){
      for(let j=0;j<6;j++)rod([x+j*.81,y,w*side],[x+j*.81,y+.71,w*side],.031,chrome)
      rod([x,y+.71,w*side],[x+4.1,y+.71,w*side],.043,chrome)
      box(x+.87,y+.37,side*w*.57,1.11,.51,w*.68,trim)
      box(x+.48,y+.67,side*w*.57,.31,.36,w*.68,pearl)
    }
    rod([x,y+.71,-w],[x,y+.71,w],.038,chrome)
    ball(x+1.73,y+.38,0,.69,.33,.64,shade)
  }
  for(const side of [-1,1]){
    const z=side*3.21
    rod([-22,1.14,z],[-22,4.46,z],.046,dark)
    rod([-15,1.14,z],[-15,4.63,z],.05,chrome)
    face([-22,4.46,z],[-15,4.63,z],[-15,4.94,0],[-22,4.72,0],pearl)
    const d=side*1.43
    rod([-.42,12.42,d],[-.42,13.34,d],.74,trim)
    ball(-.42,13.34,d,.74,.78,.74,pearl)
    rod([-2.8,12.44,d],[-3,15.61,d],.035,chrome)
    rod([1.1,12.52,side*.58],[.28,15.7,0],.24,dark)
  }
  rod([.28,12.51,0],[.28,18.83,0],.133,dark)
  for(let i=0;i<4;i++){
    const h=15.1+i*.94
    box(.28,h,0,3.12-i*.55,.122,.27,dark)
    rod([.22,h,.1],[.22,h+.38,.1],.043,chrome)
  }
  rod([-15.33,8.1,0],[-16.5,10.07,0],.063,chrome)
  face([-16.5,10,0],[-17.8,9.61,.21],[-17.8,8.77,.21],[-16.05,9.3,0],0xdb2237)
  const geometry=bake()
  // Slight tumblehome, softer deck shadows, cool water bounce near the keel.
  const {position,color}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const y=position.getY(i)
    const occlusion=1-.23*Math.exp(-Math.max(0,y)*.86)-.18*Math.exp(-((y-4.94)**2)/.11)
    color.setXYZ(i,color.getX(i)*occlusion,color.getY(i)*occlusion,color.getZ(i)*(.85*occlusion+.15))
    position.setY(i,y*.86)
  }
  geometry.computeVertexNormals()
  return geometry
}

export function lakeside(scene,point,heading,island){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const dock=pier(),rowboat=boat(false),grass=reeds()
  const yachts=[0x235681,0xb72b1e,0xb77e2c].map(c=>boat(true,c))
  const groups=[]
  let breeze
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
    const root=place(s,11.5,island&&s===3690?410:212)
    if(island&&s===3690){
      for(const [variant,x,z] of [[0,4.23,-5.23],[1,5.76,-13.51]]){
        const cabin=new T.Mesh(boathouse(model,variant),material)
        cabin.position.set(x,0,z)
        cabin.castShadow=cabin.receiveShadow=true
        root.add(cabin)
      }
      breeze=pennant(T,root,model)
      // Gangway runs behind the sheds to the existing pier.
      const {box,rod,bake}=model()
      for(let i=0;i<79;i++)box(1.5,.47,-1-i*.198,1.54,.113,.19,i%3?0x996943:0x805338)
      for(let j=0;j<8;j++)for(const x of [.82,2.21])rod([x,-1,-1-2.21*j],[x,.68,-1-2.21*j],.086,0x633822)
      box(2.95,.48,-13.55,1.62,.122,1.52,0x9a7551)
      const link=new T.Mesh(bake(),material)
      link.receiveShadow=true
      root.add(link)
    }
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
  const mooring=place(4165,115,550)
  const yacht=new T.Mesh(flagship(),new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.23,metalness:.16,envMapIntensity:.46
  }))
  yacht.rotation.y=PI-.08
  mooring.add(yacht)
  groups[groups.length-1].hull=yacht
  const fleet=[[115,62],[189,97],[325,island?94:62],[527,117],[623,80],
    [3720,68],[3850,97],[3980,38],[4230,51],[4330,78]]
  for(const [i,[s,x]] of fleet.entries()){
    const root=place(s,x,365)
    const hull=new T.Mesh(yachts[i%3],material)
    hull.rotation.y=i%2?.45:-.42
    // Offshore boats follow long, closed reaches. Keep the moored boats
    // by the island and the landing clear of the piers and the shoreline.
    if(island&&x>=60&&i!==2)groups[groups.length-1].course=i*.95+1.3
    hull.scale.setScalar(.75+.3*abs(sin(i+2)))
    root.add(hull)
    groups[groups.length-1].hull=hull
  }
  const center=new T.Vector3(),wave=new T.Vector3()
  return function update(s,time,camera,wakes=[]){
    if(breeze)breeze.value=time
    let used=0
    for(const {root,s:station,range,hull,course} of groups){
      root.visible=station-s<range&&station-s>-70
      if(!root.visible)continue
      if(course!=null){
        const t=time*.088+course
        hull.position.x=17*sin(t)
        hull.position.z=27*cos(t)
        hull.rotation.y=Math.atan2(27*sin(t),17*cos(t))
      }
      center.copy(hull.position).applyQuaternion(root.quaternion).add(root.position)
      surfaceAt(center.x,center.z,time,wave)
      center.y=level
      wave.multiplyScalar(1-T.MathUtils.smoothstep(center.distanceTo(camera.position),38,122))
      if(hull===yacht)wave.multiplyScalar(.16)
      const angle=root.rotation.y+hull.rotation.y
      if(course!=null&&used<wakes.length&&center.distanceToSquared(camera.position)<190*190){
        wakes[used++].set(center.x,center.z,cos(angle),-sin(angle))
      }
      hull.position.y=wave.y
      hull.rotation.order='YXZ'
      hull.rotation.x=-.63*(wave.x*sin(angle)+wave.z*cos(angle))
      if(course!=null)hull.rotation.x+=.073*sin(angle+.42)+.012*sin(time*1.4+course)
      hull.rotation.z=.7*(wave.x*cos(angle)-wave.z*sin(angle))
    }
    while(used<wakes.length)wakes[used++].set(0,0,0,0)
  }
}
