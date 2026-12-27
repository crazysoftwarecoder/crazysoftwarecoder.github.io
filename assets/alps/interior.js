import * as T from './three.module.min.js'
import {steeringWheel} from './wheel.js'
import {cluster} from './cluster.js'
import {gloves} from './gloves.js'

function grain(){
  const size=256,bytes=new Uint8Array(size*size*4)
  let seed=14
  for(let i=0;i<bytes.length;i+=4){
    seed=(seed*16807)%2147483647
    const value=118+Math.round(61*Math.sin(i*.041)+74*(seed/2147483647-.5))
    bytes.set([value,value,value,255],i)
  }
  const t=new T.DataTexture(bytes,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.repeat.set(7,3)
  t.needsUpdate=true
  return t
}

// Dimensions in car-local metres. The driver's viewpoint and the wheel pivot
// share a common lateral datum. Steering rotates independently of body roll.
export function interior(body,mirrorMap){
  const root=new T.Group()
  body.add(root)
  const bump=grain()
  function mat(color,metalness=.05,roughness=.55,grain=false){
    return new T.MeshStandardMaterial({color,metalness,roughness,
      ...(grain?{bumpMap:bump,bumpScale:.00034}:{}),side:T.DoubleSide})
  }
  const hide=mat(0x191a1e,.06,.79,true)
  const black=mat(0x040507,.15,.33)
  const carbon=mat(0x1d2024,.59,.26,true)
  const ginger=mat(0x8d4625,.04,.73,true)
  const satin=mat(0xa6a8ac,.86,.28)
  const strip=new T.MeshBasicMaterial({color:0x55a7dc})
  const cube=new T.BoxGeometry()
  function add(g,m,x=0,y=0,z=0,parent=root){
    const mesh=new T.Mesh(g,m)
    mesh.position.set(x,y,z)
    mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  function box(m,x,y,z,w,h,d,parent){
    const mesh=add(cube,m,x,y,z,parent)
    mesh.scale.set(w,h,d)
    return mesh
  }
  function tube(material,r,pts){
    const spline=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)))
    return add(new T.TubeGeometry(spline,pts.length*5,r,8),material)
  }
  function skin(m,segments,rows,get){
    const pos=[],uv=[],idx=[]
    for(let j=0;j<=rows;j++)for(let i=0;i<=segments;i++){
      const u=i/segments,v=j/rows
      pos.push(...get(u,v));uv.push(u,v)
      const k=j*(segments+1)+i
      if(i&&j)idx.push(k-segments-2,k-segments-1,k,k-segments-2,k,k-1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx);g.computeVertexNormals()
    return add(g,m)
  }
  // Rolled dashboard top, leather knee pad and the carbon trim supporting the display.
  const roll=[[.599,-.299],[.701,-.336],[.776,-.397],[.786,-.48],[.815,-.537],[.877,-.62],[.912,-.751],[.894,-.93]]
  skin(hide,48,roll.length-1,(u,v)=>{
    const [y,z]=roll[Math.round(v*(roll.length-1))]
    const x=(u-.5)*1.67
    return [x,y-.032*x*x,z+.078*x*x]
  })
  const line=(m,y,z,r)=>tube(m,r,Array.from({length:9},(_,i)=>{
    const x=(i-4)*.198
    return [x,y-.029*x*x,z+.088*x*x]
  }))
  line(ginger,.679,-.326,.082)
  line(carbon,.765,-.354,.043)
  line(satin,.811,-.377,.0058)
  line(strip,.802,-.37,.002)
  line(black,.786,-.355,.008)
  line(satin,.749,-.311,.0036)
  for(const side of [-1,1]){
    const x=side*.731
    box(hide,x,.755,-.146,.099,.306,.87)
    box(ginger,x-side*.047,.669,-.146,.055,.146,.865)
    box(carbon,x-side*.046,.828,-.146,.038,.072,.865)
    box(strip,x-side*.065,.789,-.146,.003,.003,.87)
    box(satin,x-side*.064,.782,-.146,.006,.005,.87)
    tube(hide,.042,[[side*.765,.832,-.87],[side*.746,1.073,-.643],[side*.692,1.382,-.318]])
    tube(black,.009,[[side*.72,.887,-.849],[side*.704,1.069,-.636],[side*.655,1.355,-.321]])
    tube(hide,.025,[[side*.77,.895,-.54],[side*.74,.901,-.16],[side*.736,.943,.277]])
  }
  tube(hide,.042,[[-.695,1.381,-.304],[-.47,1.395,-.33],[0,1.409,-.35],[.47,1.395,-.33],[.695,1.381,-.304]])
  tube(black,.01,[[-.685,1.355,-.332],[0,1.375,-.368],[.685,1.355,-.332]])

  const panel=cluster()
  function screen(m,w,h,offset){
    return skin(m,48,3,(u,v)=>{
      const x=(u-.5)*w
      return [-.194+x,.889+h*(v-.5),-.448+.236*x*x+.046*x-.021*(v-.5)+offset]
    })
  }
  screen(satin,.817,.171,-.003)
  screen(black,.814,.168,0)
  screen(new T.MeshBasicMaterial({map:panel.texture,toneMapped:false}),.79,.148,.0032)
  for(const x of [-.665,.035]){
    box(satin,x,.764,-.287,.152,.058,.041)
    box(black,x,.764,-.261,.145,.052,.021)
    for(let i=0;i<4;i++)box(carbon,x,.745+i*.012,-.249,.14,.005,.008)
    box(satin,x,.764,-.24,.033,.006,.009)
  }
  const mount=new T.Group()
  root.add(mount)
  mount.position.set(-.391,.919,-.172)
  mount.rotation.x=-.21
  const wheel=steeringWheel(),hands=gloves()
  mount.add(wheel,hands.group)
  box(hide,-.39,.76,-.286,.212,.199,.17)
  const housing=new T.Group()
  housing.position.set(-.028,1.302,-.408)
  housing.rotation.y=-.23
  root.add(housing)
  box(black,0,0,0,.252,.084,.033,housing)
  box(hide,0,.061,-.018,.035,.063,.042,housing)
  const mirror=new T.MeshBasicMaterial({map:mirrorMap,color:0xb2c3d3})
  const glass=add(new T.PlaneGeometry(.238,.07),mirror,0,0,.017,housing)
  glass.scale.x=-1
  mirror.side=T.DoubleSide
  // Share the live rear feed, with a narrower field of view on the door mirror.
  const sideGlass=new T.MeshBasicMaterial({map:mirrorMap,color:0x879dae,side:T.DoubleSide})
  const shape=new T.Shape()
  shape.moveTo(-.082,.032)
  shape.quadraticCurveTo(.01,.058,.088,.025)
  shape.quadraticCurveTo(.108,-.024,.064,-.04)
  shape.quadraticCurveTo(-.009,-.057,-.081,-.033)
  shape.quadraticCurveTo(-.099,0,-.082,.032)
  function cutout(material,scale,z){
    const g=new T.ShapeGeometry(shape,20)
    const {position,uv}=g.attributes
    for(let i=0;i<position.count;i++){
      uv.setXY(i,.27-position.getX(i)*2.35,.5+position.getY(i)*8.18)
    }
    const o=add(g,material,-1.001,.996,z)
    o.scale.setScalar(scale)
    o.rotation.y=.41
  }
  cutout(black,1.1,-.577)
  cutout(sideGlass,1,-.573)
  let angle=0
  return (a,dt,visible)=>{
    root.visible=visible
    if(!visible)return
    housing.visible=innerWidth/innerHeight>.86
    panel.update(a)
    const target=-a.wheel*12.6
    angle=dt&&!a.directSteer?angle+(target-angle)*(1-Math.exp(-dt*32)):target
    wheel.rotation.z=angle
    hands.update(angle)
  }
}

export function rearView(renderer,scene,frame,chunks,mobile){
  const target=new T.WebGLRenderTarget(mobile?288:456,mobile?84:134)
  const camera=new T.PerspectiveCamera(19,3.4,.25,305)
  let last=-1
  function update(a,h,tilt,roll){
    if(a.time>=last&&a.time-last<1/(mobile?14:25))return
    last=a.time
    camera.position.copy(frame.position)
    camera.position.y+=1.29
    camera.rotation.set(-tilt-.036,Math.PI-h-a.angle,-roll,'YXZ')
    const visibility=chunks.map(c=>c.root.visible)
    const previous=renderer.getRenderTarget()
    const shadows=renderer.shadowMap.autoUpdate
    try{
      renderer.shadowMap.autoUpdate=false
      frame.visible=false
      for(const {start,root} of chunks)root.visible=start<=a.s&&start+80>a.s-208
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
    }finally{
      chunks.forEach((c,i)=>c.root.visible=visibility[i])
      frame.visible=true
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate=shadows
    }
  }
  return {texture:target.texture,update}
}
