import * as T from './three.module.min.js'
import {heading} from './physics.js'

const {sin,cos,abs,PI}=Math
// One shared 2.16 m golden eagle mesh, nose along local -Z. Relative morph
// targets separate the shoulder stroke from the delayed bend at the wrist.
function eagle(){
  const positions=[],colors=[],indices=[],stroke=[],wrist=[],fold=[]
  const umber=0x3b3026,sepia=0x574537,primary=0x231f1e
  function vertex(x,y,z,color){
    const index=positions.length/3
    positions.push(x,y,z)
    colors.push(...new T.Color(color).toArray())
    const wing=Math.max(0,abs(x)-.085)
    const tip=Math.max(0,abs(x)-.62)
    stroke.push(0,wing,0)
    wrist.push(0,tip,tip*.12)
    fold.push(-Math.sign(x)*wing,0,tip*.13)
    return index
  }
  // Body, nape and hooked beak.
  const rings=[
    [.32,.006,.008,0,primary],[.17,.08,.074,.006,umber],
    [-.05,.121,.103,0,umber],[-.185,.097,.084,.009,sepia],
    [-.24,.066,.066,.023,0x815b32],[-.337,.05,.055,.03,0x604328],
    [-.36,.033,.024,.026,0x9e7731],[-.401,.011,.014,.019,0x463726],
    [-.403,.002,.002,.004,primary]
  ]
  rings.forEach(([z,w,h,y,color],row)=>{
    for(let j=0;j<10;j++){
      const a=2*PI*j/10
      const i=vertex(cos(a)*w,y+sin(a)*h,z,color)
      if(row){
        const q=i+(j===9?-9:1)
        indices.push(i-10,i,q,q,q-10,i-10)
      }
    }
  })
  function feather(root,tip,width,color){
    const [x,y,z]=root,[tx,ty,tz]=tip
    const length=Math.hypot(tx-x,tz-z)
    const dx=(tz-z)*width/length,dz=(x-tx)*width/length
    const i=vertex(x-dx,y,z-dz,color)
    vertex(x+dx,y,z+dz,color)
    vertex(tx+dx*.49,ty,tz+dz*.49,primary)
    vertex(tx-dx*.49,ty,tz-dz*.49,primary)
    vertex((x+tx)/2,(y+ty)/2+.014,(z+tz)/2,color)
    for(let j=0;j<4;j++)indices.push(i+j,i+(j+1)%4,i+4)
  }
  for(let i=-4;i<=4;i++)feather([i*.014,-.006,.13],[i*.039,.009,.5-.004*i*i],.027,umber)
  for(const s of [-1,1]){
    // Thick, cambered arm wing with a shallow dihedral and swept primaries.
    const sections=[
      [.055,.012,-.156,.177],[.34,.066,-.158,.194],
      [.577,.09,-.205,.144],[.764,.082,-.138,.142],[.88,.079,-.057,.118]
    ]
    sections.forEach(([span,y,front,back],j)=>{
      const x=s*span
      const i=vertex(x,y,front,umber)
      vertex(x,y+.032,front*.61+back*.39,sepia)
      vertex(x,y-.024,back,primary)
      vertex(x,y-.027,front*.57+back*.43,umber)
      if(j)for(let k=0;k<4;k++){
        const p=i+k,q=i+(k+1)%4
        indices.push(p-4,q-4,p,p,q-4,q)
      }
    })
    for(let i=0;i<7;i++){
      const reach=1.085-.012*(i-3)**2
      feather([s*.72,.079,-.112+i*.034],[s*reach,.107-.005*i,-.15+i*.066],.034,primary)
    }
    for(let i=0;i<10;i++){
      const x=.12+.061*i
      feather([s*x,.042,.067],[s*(x+.082),.018,.251-.078*x],.045,sepia)
    }
  }
  const g=new T.BufferGeometry()
  const attribute=array=>new T.Float32BufferAttribute(array,3)
  g.setAttribute('position',attribute(positions))
  g.setAttribute('color',attribute(colors))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.morphAttributes.position=[attribute(stroke),attribute(wrist),attribute(fold)]
  g.morphTargetsRelative=true
  return g
}

export function flight(scene,point){
  const geometry=eagle()
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // World-space thermals, independent of road speed and camera orientation.
  const thermals=[[111,22,23,.25],[1960,30,31,2.2],[3930,27,24,4.1]]
  const pairs=thermals.map(([station,x,y,phase],i)=>{
    const root=new T.Group()
    root.position.copy(point(station,x,y))
    root.rotation.y=-heading(station)
    root.visible=false
    scene.add(root)
    for(let j=0;j<2;j++){
      const bird=new T.Mesh(geometry,material)
      bird.scale.setScalar(j?.93:1)
      root.add(bird)
    }
    return {root,station,phase,direction:i===1?-1:1}
  })
  return function update(a){
    const t=a.time
    for(const {root,station,phase,direction} of pairs){
      const ahead=station-a.s
      root.visible=ahead<350&&ahead>-220
      if(!root.visible)continue
      for(let j=0;j<2;j++){
        const bird=root.children[j]
        const radius=18+6*j
        const turn=.49-j*.067
        const theta=direction*(phase+t*turn+j*.79)
        const lift=t*.42+phase+j*1.86
        const cycle=(t+phase+j*3.75)%(8.9+.6*j)
        const effort=cycle<1.6?sin(cycle*PI/1.6)**2:0
        const beat=cycle*PI*5
        const flap=.61*effort*sin(beat)
        bird.position.set(radius*sin(theta),j*4.3+2.7*sin(lift)-flap*.08,-radius*cos(theta))
        const bank=Math.atan(radius*turn*turn/9.81)
        bird.rotation.set(.115*cos(lift)-flap*.027,-direction*PI/2-theta,
          -direction*(bank+.077*sin(lift*1.8)-effort*.09),'YXZ')
        const wing=bird.morphTargetInfluences
        wing[0]=flap+.034*sin(lift*3)
        wing[1]=effort*.38*sin(beat-1.28)
        wing[2]=.54*flap*flap
      }
    }
  }
}
