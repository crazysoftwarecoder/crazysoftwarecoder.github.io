import * as T from './three.module.min.js'

// Local fabrication dimensions in millimetres. Geometry is baked into metres
// so the caller can pivot the complete wheel about its steering column.
export function steeringWheel(){
  const root=new T.Group(),batches=new Map()
  const {PI,sin,cos,exp,abs}=Math
  let seed=803
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const material=(color,metalness=.08,roughness=.51,options={})=>
    new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...options})
  function texture(w,h,draw,srgb=true){
    const canvas=document.createElement('canvas')
    canvas.width=w
    canvas.height=h
    draw(canvas.getContext('2d'),w,h)
    const t=new T.CanvasTexture(canvas)
    if(srgb)t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=4
    return t
  }
  const hide=texture(512,512,(g,w,h)=>{
    g.fillStyle='#767676'
    g.fillRect(0,0,w,h)
    for(let i=0;i<24500;i++){
      const gray=55+Math.floor(random()*140)
      g.fillStyle='rgb('+gray+','+gray+','+gray+')'
      g.beginPath()
      g.ellipse(random()*w,random()*h,1+random()*4,1+random()*2,random()*PI,0,2*PI)
      g.fill()
    }
  },false)
  const leather=material(0x29292b,.045,.54,{bumpMap:hide,bumpScale:.054,map:hide})
  const black=material(0x0a0b0e,.38,.235)
  const rubber=material(0x17191c,.03,.57)
  const satin=material(0xb8bdc1,.78,.29)
  const red=material(0xda161d,.28,.29,{emissive:0x380000})
  const carbon=material(0xffffff,.29,.3,{map:texture(256,256,g=>{
    g.fillStyle='#16191b'
    g.fillRect(0,0,256,256)
    for(let i=-1;i<17;i++)for(let j=-1;j<17;j++){
      const v=(i+j)%2===0
      const x=i*16,y=j*16
      const gradient=g.createLinearGradient(x,y,x+(v?16:0),y+(v?0:16))
      gradient.addColorStop(0,'#111317')
      gradient.addColorStop(.58,'#46484a')
      gradient.addColorStop(1,'#1d2023')
      g.fillStyle=gradient
      g.fillRect(x,y,v?15:16,v?16:15)
    }
  })})
  function add(geo,m,x=0,y=0,z=0,rz=0){
    geo.rotateZ(rz)
    geo.translate(x,y,z)
    if(!batches.has(m))batches.set(m,[])
    batches.get(m).push(geo)
  }
  function bar(m,x,y,z,w,h,d,angle=0){
    add(new T.BoxGeometry(w,h,d),m,x,y,z,angle)
  }
  function disc(m,x,y,z,r,depth){
    add(new T.CylinderGeometry(r,r,depth,56).rotateX(PI/2),m,x,y,z)
  }
  function panel(m,outline,z,d,bevel=1){
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:bevel,bevelThickness:bevel,
      bevelSegments:3,curveSegments:8})
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/47,uv.getY(i)/47)
    add(g,m,0,0,z)
  }
  function cord(m,pts,r,loops=false){
    const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),loops)
    add(new T.TubeGeometry(path,Math.max(10,pts.length*2),r,6,loops),m)
  }
  function rimPoint(a,b,extra=0){
    const c=cos(a),s=sin(a),thumb=exp(-(((s-.27)/.16)**2))
    const shape=18+1.8*c*c+2.6*thumb
    const center=184-shape
    const r=center+(shape+extra)*cos(b)
    return [r*c,r*s+Math.max(0,-s-.85)**2*655,(shape+extra)*sin(b)+thumb*4+2*c*c]
  }
  const vertices=[],uv=[],indices=[]
  const segments=160,steps=20
  for(let i=0;i<=segments;i++)for(let j=0;j<=steps;j++){
    const a=2*PI*i/segments,b=2*PI*j/steps,k=i*(steps+1)+j
    vertices.push(...rimPoint(a,b))
    uv.push(i/segments*10,j/steps)
    if(i&&j)indices.push(k-steps-2,k-1,k,k-steps-2,k,k-steps-1)
  }
  // Recessed perforations on the two thumb grips.
  const perf=texture(512,512,(g,w,h)=>{
    g.drawImage(hide.image,0,0)
    for(let i=0;i<24;i++)for(let j=0;j<24;j++){
      const x=(i+.25+.5*(j%2))*w/24,y=(j+.5)*h/24
      g.fillStyle='#b4b4b4'
      g.beginPath()
      g.arc(x,y+1,4,0,PI*2)
      g.fill()
      g.fillStyle='#0f0f0f'
      g.beginPath()
      g.arc(x,y,3.75,0,PI*2)
      g.fill()
    }
  },false)
  const grip=leather.clone()
  grip.bumpMap=grip.map=perf
  const rim=new T.BufferGeometry()
  rim.setIndex(indices)
  rim.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  rim.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  rim.computeVertexNormals()
  const smooth=[],punched=[]
  for(let i=0;i<segments;i++){
    const a=(i+.5)*2*PI/segments
    const panel=sin(a)<sin(.68)&&sin(a)>-sin(.79)?punched:smooth
    panel.push(...indices.slice(i*steps*6,(i+1)*steps*6))
  }
  const gloves=rim.clone()
  gloves.setIndex(punched)
  rim.setIndex(smooth)
  add(rim,leather)
  add(gloves,grip)
  // Red leather index band, wrapped around the crown.
  add(new T.CylinderGeometry(18.45,18.45,15,32).rotateZ(PI/2),red,0,166,0)
  const arc=(b)=>Array.from({length:104},(_,i)=>rimPoint(i*2*PI/104,b,.2))
  cord(black,arc(2.52),.82,true)
  const threads=[material(0x3d9ee5),material(0x30438e),material(0xd32b36)]
  // Cross-laced tricolour stitching sits just inside the leather grip.
  for(let i=0;i<192;i++){
    const a=i*PI/96
    const start=rimPoint(a,2.44,.44),end=rimPoint(a+.022,2.61,.44)
    const u=new T.Vector3(...start),v=new T.Vector3(...end),d=v.clone().sub(u)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize())
    const g=new T.CylinderGeometry(.52,.52,d.length(),4,1,true)
    g.applyQuaternion(q)
    add(g,threads[i%3],...u.lerp(v,.5).toArray())
  }
  for(const a of [.68,PI-.68,PI+.79,2*PI-.79]){
    cord(rubber,Array.from({length:20},(_,i)=>rimPoint(a,i*PI/10,.04)),.52,true)
  }
  // Draw screen-printed switch labels and enamel badge once on a shared atlas.
  const labels=[]
  function label(x,y,z,w,h,ink){
    labels.push({x,y,z,w,h,ink})
  }
  for(const side of [-1,1]){
    const mirror=pts=>pts.map(([x,y])=>[side*x,y])
    panel(black,mirror([[36,20],[112,22],[146,33],[155,-18],[117,-27],[51,-48]]),-24,24,4)
    panel(satin,mirror([[42,14],[113,15],[140,21],[133,-25],[52,-42]]),-4,6,1.5)
    panel(carbon,mirror([[42,13],[109,14],[139,19],[128,-21],[52,-37]]),2,5,1.5)
    panel(rubber,mirror([[62,11],[123,13],[128,5],[119,-17],[66,-26]]),6,4,1.25)
    panel(satin,mirror([[84,7],[101,19],[105,62],[113,81],[126,86],[129,74],[118,36],[113,-21],[86,-33]]),-52,6,1.3)
    panel(black,mirror([[105,44],[113,77],[124,80],[119,55],[113,37]]),-47,2,.6)
    label(116*side,64,-43,19,13,side===1?'+':'−')
    bar(black,side*88,18,-5,31,15,15,side*.06)
    panel(red,mirror([[77,17],[82,31],[98,33],[102,19]]),-3,8,2)
    label(side*90,25,7.5,18,7,side===1?'M2':'M1')
    for(const j of [-1,0,1]){
      const x=side*(93+20*j),y=j*1.2
      bar(black,x,y,12,19,12,1.5,side*.054)
      bar(rubber,x,y-12,12,19,10,1.5,side*.054)
      const keys=side===1?['◀','+','▶','☎','−','♪']:['SET','+','RES','LIM','−','MODE']
      for(const row of [0,1])label(x,y-row*12,13.1,13,5,keys[j+1+3*row])
    }
    bar(satin,side*93,-6,13.3,14,2.8,1.9)
    for(let j=-4;j<=4;j++)bar(black,side*93+j*1.3,-6,14.35,.39,2,.32)
    const lower=mirror([[11,-143],[22,-137],[33,-88],[65,-36],[47,-31],[13,-83]])
    panel(satin,lower,-16,13,1.75)
    panel(carbon,mirror([[15,-137],[19,-134],[30,-85],[58,-39],[47,-35],[16,-83]]),-2,3,.72)
  }
  panel(black,[[-46,-43],[-14,-91],[-20,-153],[20,-153],[14,-91],[46,-43]],-22,17,2)
  bar(black,0,-116,1,33,25,8)
  label(0,-116,5.4,25,10,'motor')
  // A rounded leather airbag cover and a recessed, multi-layer roundel.
  const profile=[[0,-29],[58,-29],[64,-24],[66,-14],[66,3],[64,13],[58,20],[47,24],[30,26],[23,26],[20,24],[0,24]]
  const pad=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),64).rotateX(PI/2)
  for(let i=0;i<pad.attributes.position.count;i++){
    const p=pad.attributes.position
    pad.attributes.uv.setXY(i,p.getX(i)/117,p.getY(i)/117)
  }
  add(pad,leather)
  add(new T.TorusGeometry(63.8,1.1,6,64),black,0,0,13)
  disc(black,0,0,25.5,24.3,3)
  disc(satin,0,0,27.5,22.94,1.5)
  disc(black,0,0,28.4,21.9,1)
  label(0,0,29,43.4,43.4,'roundel')
  label(0,-39,25.8,26,4,'AIRBAG')
  const atlas=texture(1024,1024,g=>{
    for(const [i,{ink}] of labels.entries()){
      g.save()
      g.translate(128+256*(i%4),64+128*Math.floor(i/4))
      g.fillStyle=ink==='AIRBAG'?'#38383b':'white'
      g.font='bold 101px Arial'
      g.textAlign='center'
      g.textBaseline='middle'
      if(ink==='roundel'){
        g.scale(2,1)
        for(let j=0;j<4;j++){
          g.fillStyle=j%2===0?'#1488d3':'#fafafa'
          g.beginPath()
          g.moveTo(0,0)
          g.arc(0,0,40,j*PI/2,(j+1)*PI/2)
          g.fill()
        }
        g.font='bold 16px Arial'
        for(let j=-1;j<=1;j++){
          g.save()
          g.rotate(j*.95)
          g.fillText('BMW'[j+1],0,-51)
          g.restore()
        }
      }else if(ink==='motor'){
        g.transform(1,0,-.35,1,0,0)
        ;['#49a7de','#234ab1','#e82c36'].forEach((color,j)=>{
          g.fillStyle=color
          g.fillRect(-114+32*j,-45,30,94)
        })
        g.fillStyle='white'
        g.font='900 126px Arial'
        g.fillText('M',50,11)
      }else g.fillText(ink,0,4,214)
      g.restore()
    }
  })
  const print=new T.MeshBasicMaterial({map:atlas,alphaTest:.35,side:T.DoubleSide})
  for(const [i,{x,y,z,w,h}] of labels.entries()){
    const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setXY(j,(i%4+.03+.94*uv.getX(j))/4,1-(Math.floor(i/4)+.97-.94*uv.getY(j))/8)
    add(g,print,x,y,z)
  }
  for(const [m,parts] of batches){
    const p=[],n=[],uv=[],indices=[]
    for(const part of parts){
      const base=p.length/3
      const a=part.attributes
      p.push(...a.position.array)
      n.push(...a.normal.array)
      uv.push(...a.uv.array)
      if(part.index)for(const i of part.index.array)indices.push(base+i)
      else for(let i=0;i<a.position.count;i++)indices.push(base+i)
    }
    const geometry=new T.BufferGeometry()
    for(const [name,data,size] of [['position',p,3],['normal',n,3],['uv',uv,2]])geometry.setAttribute(name,new T.Float32BufferAttribute(data,size))
    geometry.setIndex(indices)
    geometry.scale(.001,.001,.001)
    root.add(new T.Mesh(geometry,m))
  }
  return root
}
