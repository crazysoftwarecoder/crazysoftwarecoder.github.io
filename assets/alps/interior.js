import {pane,surround} from './windscreen.js'
import * as T from './three.module.min.js'
import {steeringWheel} from './wheel.js'
import {cluster} from './cluster.js?v=sprint1'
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
  const driverView=new T.Group()
  body.add(root,driverView)
  const bump=grain()
  function mat(color,metalness=.05,roughness=.55,grain=false){
    return new T.MeshStandardMaterial({color,metalness,roughness,
      ...(grain?{bumpMap:bump,bumpScale:.00034}:{}),side:T.DoubleSide})
  }
  const hide=mat(0x191a1e,.06,.79,true)
  const black=mat(0x040507,.15,.33)
  const carbon=mat(0x656873,.36,.31,true)
  const weave=document.createElement('canvas')
  weave.width=weave.height=64
  const ctx=weave.getContext('2d')
  for(let j=0;j<8;j++)for(let i=0;i<8;i++){
    const along=((i+j)%4)<2
    const shade=ctx.createLinearGradient(i*8,j*8,i*8+(along?0:8),j*8+(along?8:0))
    shade.addColorStop(0,'#303238')
    shade.addColorStop(.45,along?'#c7cbd1':'#7c8186')
    shade.addColorStop(1,'#42454a')
    ctx.fillStyle=shade
    ctx.fillRect(i*8,j*8,8,8)
  }
  carbon.map=new T.CanvasTexture(weave)
  carbon.map.wrapS=carbon.map.wrapT=T.RepeatWrapping
  carbon.map.colorSpace=T.SRGBColorSpace
  carbon.map.repeat.set(28,3)
  carbon.map.anisotropy=4
  const deck=carbon.clone()
  deck.map=carbon.map.clone()
  deck.map.repeat.set(6,12)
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
  const roll=[[.496,-.328],[.708,-.32],[.79,-.358],[.809,-.398],[.817,-.492],[.86,-.541],[.89,-.646],[.889,-.748],[.831,-.91],[.79,-.96]]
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
  skin(carbon,48,6,(u,v)=>{
    const x=(u-.5)*1.54
    return [x,.731+.082*v-.029*x*x,-.309-.063*v*v+.088*x*x]
  })
  line(satin,.81,-.366,.0038)
  line(strip,.802,-.349,.0017)

  line(satin,.732,-.306,.0025)
  const lining=root.children.length
  for(const side of [-1,1]){
    const x=side*.731
    box(hide,x,.755,-.146,.099,.306,.87)
    box(ginger,x-side*.047,.669,-.146,.055,.146,.865)
    box(carbon,x-side*.046,.828,-.146,.038,.072,.865)
    box(strip,x-side*.065,.789,-.146,.003,.003,.87)
    box(satin,x-side*.064,.782,-.146,.006,.005,.87)
    tube(hide,.025,[[side*.77,.895,-.54],[side*.74,.901,-.16],[side*.736,.943,.277]])
  }

  tube(hide,.038,surround())
  tube(black,.008,surround(.038))
  const glazing=new T.MeshBasicMaterial({color:0x98bfce,opacity:.035,transparent:true,depthWrite:false,side:T.DoubleSide})
  skin(glazing,32,16,(u,t)=>pane(u*2-1,t))
  driverView.add(...root.children.slice(lining))
  const panel=cluster()
  function screen(m,w,h,offset){
    return skin(m,48,3,(u,v)=>{
      const x=(u-.5)*w
      return [-.194+x,.889+h*(v-.5),-.448+.236*x*x+.046*x-.021*(v-.5)+offset]
    })
  }
  // Solid-backed curved glass, with a narrow polished perimeter.
  for(const direction of [-1,1]){
    skin(black,48,1,(u,v)=>{
      const x=(u-.5)*.817
      return [-.194+x,.889+.0855*direction,-.448+.236*x*x+.046*x-.0105*direction-.021*v]
    })
    const x=direction*.4085
    skin(black,1,1,(u,v)=>[-.194+x,.889+.171*(v-.5),-.448+.236*x*x+.046*x-.021*(v-.5)-.021*u])
  }
  screen(hide,.817,.171,-.021)
  screen(satin,.817,.171,-.001)
  screen(black,.814,.168,0)
  screen(new T.MeshBasicMaterial({map:panel.texture,toneMapped:false}),.79,.148,.0032)
  const red=mat(0xd31624,.32,.24)
  function fascia(m,x,y,z,w,h,d){
    const shape=new T.Shape(),r=h*.32
    shape.moveTo(-w/2+r,-h/2)
    for(const [u,v] of [[1,-1],[1,1],[-1,1],[-1,-1]]){
      shape.lineTo(u*(w/2-(u===v?0:r)),v*(h/2-(u===v?r:0)))
      shape.quadraticCurveTo(u*w/2,v*h/2,u*(w/2-(u===v?r:0)),v*(h/2-(u===v?0:r)))
    }
    return add(new T.ExtrudeGeometry(shape,{depth:d,bevelSize:.002,bevelThickness:.002,bevelSegments:2}),m,x,y,z)
  }
  for(const x of [-.675,.012,.675]){
    const w=x===.012?.343:.137,z=-.306+.07*x*x
    fascia(satin,x,.755,z-.021,w+.01,.072,.019)
    fascia(black,x,.755,z-.001,w,.064,.008)
    for(let i=-1;i<=1;i++)box(carbon,x,.755+i*.015,z+.01,w-.016,.004,.008)
    for(const side of [-1,1])box(satin,x+side*w*.385,.755,z+.014,.021,.006,.012)
  }
  fascia(black,.012,.681,-.251,.276,.033,.015)
  box(red,.012,.681,-.232,.011,.009,.004)
  for(let j=-3;j<=3;j++)if(j)box(satin,.012+.036*j,.681,-.232,.017,.002,.004)
  // Center tunnel, selector, start switch and rotary iDrive controller.
  box(hide,0,.49,.07,.317,.213,.734)
  box(deck,0,.6,.031,.29,.016,.621)
  box(black,0,.608,.075,.23,.01,.245)
  for(const side of [-1,1])tube(satin,.008,[[side*.15,.647,-.253],[side*.144,.61,-.108],[side*.144,.61,.31]])
  function dial(m,x,y,z,r,h){
    add(new T.CylinderGeometry(r,r,h,36),m,x,y,z)
  }
  dial(satin,.069,.626,.092,.043,.027)
  dial(black,.069,.641,.092,.039,.004)
  dial(red,-.093,.617,-.02,.016,.007)
  dial(satin,-.034,.655,.045,.021,.084)
  fascia(hide,-.034,.707,.02,.061,.067,.056)
  fascia(black,-.034,.701,.078,.049,.043,.002)
  box(red,-.034,.711,.084,.031,.002,.003)
  box(ginger,0,.615,.388,.288,.068,.314)
  const grille=add(new T.CylinderGeometry(1,1,.008,48),black,0,.892,-.676)
  grille.scale.set(.139,1,.064)
  const mount=new T.Group()
  root.add(mount)
  mount.position.set(-.391,.919,-.172)
  mount.rotation.x=-.21
  const wheel=steeringWheel(),hands=gloves()
  mount.add(wheel,hands.group)
  const column=add(new T.CylinderGeometry(.043,.06,.213,32),hide,-.391,.841,-.292)
  column.rotation.x=.95
  const housing=new T.Group()
  housing.position.set(-.028,1.302,-.408)
  housing.rotation.y=-.23
  driverView.add(housing)
  box(black,0,0,0,.252,.084,.033,housing)
  box(hide,0,.079,.008,.035,.091,.042,housing)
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
    const o=add(g,material,-1.001,.996,z,driverView)
    o.scale.setScalar(scale)
    o.rotation.y=.41
  }
  cutout(black,1.1,-.577)
  cutout(sideGlass,1,-.573)
  let angle=0
  return (a,dt,visible)=>{
    driverView.visible=hands.group.visible=visible
    root.position.y=visible?0:.083
    column.position.z=visible?-.272:-.335
    mount.position.z=visible?-.172:-.239
    housing.visible=innerWidth/innerHeight>.86
    if(visible||a.boarding!=null||a.wreck!=null)panel.update(a)
    const target=-a.wheel*12.6
    angle=dt&&!a.directSteer?angle+(target-angle)*(1-Math.exp(-dt*32)):target
    wheel.rotation.z=angle
    if(visible)hands.update(angle)
  }
}

export function rearView(renderer,scene,frame,chunks,mobile){
  const target=new T.WebGLRenderTarget(mobile?288:456,mobile?84:134)
  const camera=new T.PerspectiveCamera(19,3.4,.25,305)
  let last=-1
  function update(a,h,tilt,roll){
    if(a.time>=last&&a.time-last<1/(mobile?14:25))return false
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
    return true
  }
  return {texture:target.texture,update}
}
