import * as T from './three.module.min.js'

// One geometry per finish. All clones share the same surfaces and textures.
let finishes
function materials(){
  if(finishes)return finishes
  function texture(canvas){
    const t=new T.CanvasTexture(canvas)
    t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=4
    return t
  }
  let seed=8927
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const roof=document.createElement('canvas')
  roof.width=roof.height=512
  const ctx=roof.getContext('2d')
  ctx.fillStyle='#35231c'
  ctx.fillRect(0,0,512,512)
  for(let y=0;y<512;y+=64)for(let x=0;x<512;x+=32){
    const grad=ctx.createLinearGradient(x,0,x+32,0)
    grad.addColorStop(0,'#682b16')
    grad.addColorStop(.26,'#dc7b41')
    grad.addColorStop(.73,'#b0572a')
    grad.addColorStop(1,'#873f22')
    ctx.fillStyle=grad
    ctx.globalAlpha=.65+rand()*.35
    ctx.fillRect(x,y,31,61)
    ctx.fillStyle='#43231783'
    ctx.fillRect(x,y,31,8)
    ctx.fillStyle='#ffd497a6'
    ctx.fillRect(x,y+59,31,2)
  }
  const plank=document.createElement('canvas')
  plank.width=plank.height=256
  const panel=plank.getContext('2d')
  panel.fillStyle='#4b3224'
  panel.fillRect(0,0,256,256)
  for(let x=0;x<256;x+=32){
    panel.fillStyle='hsl(24,45%,'+(31+rand()*11)+'%)'
    panel.fillRect(x,0,30,256)
    for(let i=0;i<26;i++){
      panel.fillStyle=rand()>.6?'#ffebae22':'#160e0621'
      panel.fillRect(x+rand()*30,rand()*256,1,rand()*98)
    }
  }
  const stone=new T.TextureLoader().load('/assets/alps/stone_wall_02_diff_1k.jpg')
  stone.colorSpace=T.SRGBColorSpace
  stone.wrapS=stone.wrapT=T.RepeatWrapping
  const make=(options={})=>new T.MeshStandardMaterial({vertexColors:true,roughness:.83,side:T.DoubleSide,...options})
  finishes=[make(),make({map:texture(plank)}),make({map:texture(roof)}),make({map:stone}),make({metalness:.54,roughness:.13,envMapIntensity:.68})]
  return finishes
}

export function chalet(variant=0){
  const root=new T.Group()
  const batches=materials().map(material=>({material,pos:[],uv:[],color:[],indices:[]}))
  const style=Math.abs(variant|0)%3
  let seed=189+style
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const timber=[0x5b341e,0x432718,0x714633][style],shutter=[0x204d36,0x823023,0x415261][style]
  const white=[0xfff7dc,0xf0e4cf,0xedd8b2][style],edge=0x291b17
  const roofTint=[0xdfcfc1,0xa4a2a2,0xe2ddd4][style]
  // Facade-local coordinates allow a continuous balcony around the corner.
  let face=0
  function point(x,y,z){
    if(face===1)return [z,y,-x]
    if(face===2)return [-x,y,-z]
    if(face===3)return [-z,y,x]
    return [x,y,z]
  }
  function poly(vertices,color,finish=0,scale=1){
    const b=batches[finish],base=b.pos.length/3
    const rgb=new T.Color(color).toArray()
    const [a,b1,c,d]=vertices
    const distance=(u,v)=>Math.hypot(...u.map((n,i)=>n-v[i]))/scale
    const w=distance(a,b1),h=distance(a,d||c)
    for(const v of vertices){
      b.pos.push(...point(...v))
      b.color.push(...rgb)
    }
    b.indices.push(base,base+1,base+2)
    b.uv.push(0,0,w,0,w,h)
    if(d){b.indices.push(base,base+2,base+3);b.uv.push(0,h)}
  }
  function box(x,y,z,w,h,d,color,finish=0,tilt=0,scale=1.52){
    const cs=Math.cos(tilt),sn=Math.sin(tilt)
    const v=(i,j,k)=>[x+(cs*i*w-sn*j*h)/2,y+(sn*i*w+cs*j*h)/2,z+k*d/2]
    const a=v(-1,-1,1),b=v(1,-1,1),c=v(1,1,1),e=v(-1,1,1)
    const A=v(-1,-1,-1),B=v(1,-1,-1),C=v(1,1,-1),E=v(-1,1,-1)
    // The back of wall trim is buried in the facade. Millwork thinner
    // than 5 cm keeps just its outer cap and side reveals.
    const faces=[[a,b,c,e],[A,a,e,E],[b,B,C,c]]
    if(d>.046)faces.push([e,c,C,E],[A,B,b,a])
    if(d>.19)faces.push([B,A,E,C])
    for(const row of faces)poly(row,color,finish,scale)
  }
  box(0,-.86,0,9.14,2.74,8.14,0xb7aa92,3,0,3.2)
  box(0,1.93,0,9,2.94,8,white)
  box(0,4.46,0,9.05,2.61,8.05,0xe5d2b9,1)
  box(0,3.15,0,9.16,.24,8.12,edge)
  const ridge=7.84+style*.22,pitch=(ridge-5.74)/4.52
  const angle=Math.atan(pitch)
  for(face=0;face<4;face++){
    const width=face%2?8:9,z=face%2?4.5:4
    if(!(face%2)){
      for(let k=-12;k<12;k++){
        const x=k*width/24,u=x+width/24
        poly([[x,5.71,z+.023],[u,5.71,z+.023],[u,ridge-Math.abs(u)*pitch,z+.023],[x,ridge-Math.abs(x)*pitch,z+.023]],0xd9b997,1)
      }
      box(0,5.73,z+.064,9.12,.21,.17,timber)
      for(const sign of [-1,1]){
        box(sign*.76,6.52,z+.087,.81,1.08,.12,edge)
        box(sign*.76,6.52,z+.16,.63,.92,.05,0x526478,4)
        box(sign*.76,6.52,z+.198,.05,.92,.045,white)
        box(sign*3.02,6.09,z+.15,1.73,.135,.15,timber,0,-sign*.42)
      }
      box(0,(ridge+5.65)/2,z+.162,.18,ridge-5.65,.25,timber)
    }
    for(let k=-1;k<=1;k++){
      const x=k*(width/3.12)
      for(const level of [0,1]){
        const y=level?4.39:1.89
        if(face===0&&k===0&&!level){
          box(0,1.45,z+.06,1.78,2.84,.2,edge)
          box(0,1.41,z+.183,1.49,2.67,.09,0xc5a888,1)
          box(0,2.12,z+.242,1.17,.84,.09,0x566a75,4)
          box(.56,1.28,z+.302,.08,.31,.095,0xc6a46b)
          for(let j=0;j<3;j++)box(0,-.175+j*.051,z+.72-j*.24,2.33,.59+j*.106,.59,0xa39e90)
          continue
        }
        box(x,y,z+.045,1.41,1.69,.18,level?edge:0x9b8976)
        box(x,y,z+.153,1.27,1.55,.064,0xe3d3ae)
        box(x,y,z+.194,1.14,1.45,.032,random()<.16?0x986636:0x657985,4)
        box(x,y,z+.223,.077,1.47,.036,white)
        box(x,y+.279,z+.224,1.16,.068,.036,white)
        box(x,y-.864,z+.113,1.57,.096,.32,timber)
        if(!level&&face<2)for(const side of [-1,1]){
          box(x+side*.971,y,z+.081,.49,1.58,.083,shutter)
          for(const h of [-.52,.52])box(x+side*.971,y+h,z+.133,.47,.072,.032,edge)
        }
      }
    }
    if(face>1)continue
    const end=width/2+.89
    box(0,3.193,z+.48,2*end,.19,1.16,timber)
    box(0,3.331,z+.94,2*end,.14,.13,edge)
    box(0,4.115,z+.94,2*end,.118,.155,timber)
    for(let i=-4;i<=4;i++){
      const x=i*end/4
      box(x,3.68,z+.94,.137,1.05,.145,timber)
      box(x,2.99,z+.52,.16,.21,1.23,edge)
      if(i===4)break
      for(let j=1;j<=3;j++){
        const u=x+j*end/16
        box(u,3.701,z+.944,.169,.73,.09,0x79482a)
        box(u,3.551,z+.944,.242,.32,.094,0x744628)
      }
    }
    for(let k=-1;k<=1;k++){
      const x=k*(width/3.12)
      box(x,3.99,z+1.12,1.98,.258,.31,0x66351d)
      box(x,4.111,z+1.12,2.04,.063,.36,0x976444)
      for(let i=0;i<12;i++){
        const u=x+(i-5.5)*.166
        const y=4.14+random()*.132
        box(u,y-.05,z+1.19,.22,.16,.24,random()>.45?0x41622b:0x254d24,0,random()-.5)
        const v=y+.05-random()*.195
        const d=z+1.34
        const col=[0xda2438,0xa5122a,0xfe5657,0xf0d8bf][Math.floor(random()*4)]
        const top=[u+.04*random(),v+.06+random()*.055,d],l=[u-.092,v+.032,d],r=[u+.103,v-.036,d],bot=[u-.053,v-.069,d],mid=[u,v,d+.062]
        for(const pair of [[r,top],[top,l],[l,bot],[bot,r]])poly([...pair,mid],col)
      }
    }
  }
  face=0
  const reach=5.78
  for(const sign of [-1,1]){
    const eave=ridge-reach*pitch
    box(sign*reach/2,(ridge+eave)/2,0,reach/Math.cos(angle),.217,10.87,edge,0,-sign*angle)
    const corners=[[0,ridge+.14,-5.43],[0,ridge+.14,5.43],[sign*reach,eave+.14,5.43],[sign*reach,eave+.14,-5.43]]
    poly(corners,roofTint,2,2.96)
    box(sign*reach,eave-.034,0,.14,.24,10.98,0x392921)
    for(const end of [-1,1])box(sign*reach/2,(ridge+eave)/2,end*5.45,reach/Math.cos(angle),.264,.13,timber,0,-sign*angle)
  }
  box(0,ridge+.145,0,.223,.159,10.98,0x753820)
  box(-2.13,ridge-.34,-1.77,.72,2.67,.69,white)
  box(-2.13,ridge+.981,-1.77,.92,.154,.91,edge)
  box(-2.13,ridge+1.14,-1.77,.45,.22,.44,0x4a413e)
  // The +X facade faces the road. Cap the rotated footprint within
  // 7.7 metres of the house centre and bury footings below the sloping yard.
  face=1
  const fenceZ=6.01
  for(let bay=0;bay<=4;bay++){
    const x=-5.6+2.8*bay
    const masonry=bay===0||bay===4||bay===2&&style===0
    if(masonry){
      box(x,-.22,fenceZ,.49,3.36,.51,0xcfc2a9,3,0,2.61)
      box(x,1.51,fenceZ,.61,.133,.63,0xaba190)
      box(x,1.601,fenceZ,.48,.056,.5,0x887d6d)
    }else{
      box(x,-.25,fenceZ,.184,3.47,.18,timber)
      box(x,1.495,fenceZ,.238,.093,.25,0xa98656)
    }
    if(bay===4)break
    for(const h of [.55,1.095]){
      box(x+1.4,h,fenceZ-.039,2.82,.155,.099,0xc29b73,1,.023*Math.sin(2*bay),2.7)
    }
    if(style!==1){
      for(const sign of [-1,1])box(x+1.4,.827,fenceZ+.052*sign,2.68,.098,.056,
        0x936a44,0,.244*sign)
    }else{
      for(let j=1;j<9;j++)box(x+.31*j,.812,fenceZ+.08,.108,1.035,.061,
        j%2?0x9d7355:0x82563b,0,.13)
    }
  }
  // Bright geraniums overhang the raised timber beds. These share the plain
  // and plank materials already batched with the chalet.
  for(const x of [-3.98,1.57]){
    box(x,-.42,fenceZ+.283,2.18,2.02,.432,0xba865f,1)
    box(x,.603,fenceZ+.283,2.25,.091,.466,0x59361d)
    for(let j=0;j<14;j++){
      const u=x-1+.154*j,z=fenceZ+.24+random()*.21,h=.66+random()*.21
      const flower=[0xf02f26,0xc41132,0xffc14f,0xffead1][(j+style)%4]
      for(const sign of [-1,1]){
        poly([[u,.59,z],[u+.152*sign,h+.072,z-.084],[u+.104*sign,h-.02,z+.11]],
          sign<0?0x4f7127:0x2f5118)
      }
      const rim=[[u-.111,h,z],[u,h+.116,z],[u+.1,h,z],[u,h-.104,z]]
      for(let k=0;k<4;k++)poly([rim[k],rim[(k+1)%4],[u,h,z+.09]],flower)
    }
  }
  // Split logs nest against the front wall under a shallow timber lean-to.
  face=0
  const stackX=style===2?-2.84:2.84
  box(stackX,-.32,4.54,2.57,1.43,.82,0x908475,3,0,2)
  box(stackX,.69,4.43,2.38,.64,.71,0x382218)
  box(stackX,1.073,4.48,2.61,.092,.984,timber)
  for(const sign of [-1,1])box(stackX+sign*1.191,.713,4.46,.117,.773,.79,0x765438)
  for(let row=0;row<3;row++){
    for(let i=0;i<11-row%2;i++){
      const x=stackX+.199*(i-5+.5*(row%2)),y=.49+.178*row
      const front=4.864+.084*random(),r=.089+random()*.019
      const tint=[0xd4a065,0xd5ae7b,0xa87747,0xb38b61][Math.floor(random()*4)]
      const phase=random()*Math.PI
      function end(k){
        const theta=k*Math.PI/3+phase
        return [x+r*Math.cos(theta),y+r*Math.sin(theta),front]
      }
      for(let k=0;k<6;k++){
        const a=end(k),b=end(k+1)
        poly([a,b,[x,y,front]],tint)
        poly([a,[a[0],a[1],4.765],[b[0],b[1],4.765],b],0x63422b)
      }
    }
  }
  // Wrought-iron bracket and painted guild sign beside the balcony.
  const signX=5.02
  box(4.989,2.661,3.862,1.34,.073,.075,edge)
  box(4.771,2.405,3.862,.824,.067,.07,edge,0,.638)
  for(const d of [-.236,.236])box(signX+d,2.481,3.862,.032,.34,.059,edge)
  box(signX,1.885,3.862,.808,.917,.11,0xc69a50)
  box(signX,1.885,3.924,.736,.842,.044,shutter)
  for(let i=0;i<8;i++){
    const a=i*Math.PI*.25,dx=Math.cos(a),dy=Math.sin(a)
    const tip=[signX+dx*.32,1.885+dy*.32,3.965]
    const left=[signX+dx*.143-dy*.065,1.885+dy*.143+dx*.065,3.965]
    const right=[signX+dx*.143+dy*.065,1.885+dy*.143-dx*.065,3.965]
    poly([tip,left,[signX,1.885,3.965],right],white)
  }
  box(signX,1.885,3.979,.131,.131,.04,0xffc031,0,Math.PI*.25)
  for(const b of batches){
    const g=new T.BufferGeometry()
    for(const [key,data,width] of [['position',b.pos,3],['color',b.color,3],['uv',b.uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(data,width))
    g.setIndex(b.indices)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,b.material)
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
  return root
}
