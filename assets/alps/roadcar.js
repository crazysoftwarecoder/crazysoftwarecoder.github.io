import * as T from './three.module.min.js'

// A family of unbranded European cars. All dimensions in metres. Shared meshes
// let the traffic controller reuse a silhouette without copying geometry.
const colors=[0x9b1922,0xb4b7b9,0x134576,0x223342,0xe6e3d9,0x946131,0x676d72,0x18433f,0x592d40,0xe0ddd6,0x313338,0x657996]
const cache=[]
function shell(style){
  const {cos,sin,PI,abs,sqrt,max,min}=Math
  const hatch=style===2,estate=style===1
  const length=hatch?2.087:2.245
  const axle=hatch?1.28:1.354
  const shoulder=estate?1.005:hatch?.975:.912,roof=estate?1.507:hatch?1.483:1.346
  const black=0x090b0d,trim=0x191b1f,silver=0xc3c6c9,red=0x9f0205
  // Finish slots: enamel, glass, trim, running lights, brake lights, wheels.
  const slots=Array.from({length:6},()=>({v:[],c:[],idx:[]}))
  function patch(slot,rows,col=0xffffff){
    const {v,c,idx}=slots[slot],rgb=new T.Color(col).toArray(),n=rows[0].length
    rows.forEach((row,i)=>row.forEach((pt,j)=>{
      const k=v.length/3
      v.push(...pt);c.push(...rgb)
      if(i&&j)idx.push(k-n-1,k-n,k,k-n-1,k,k-1)
    }))
  }
  function block(slot,x,y,z,w,h,d,col,angle=0){
    const p=(a,b,k)=>[x+.5*(w*a*cos(angle)-h*b*sin(angle)),y+.5*(w*a*sin(angle)+h*b*cos(angle)),z+k*d*.5]
    const a=p(-1,-1,1),b=p(1,-1,1),c=p(1,1,1),e=p(-1,1,1)
    const A=p(-1,-1,-1),B=p(1,-1,-1),C=p(1,1,-1),E=p(-1,1,-1)
    patch(slot,[[a,b,B,A,a],[e,c,C,E,e]],col)
    patch(slot,[[a,b],[e,c]],col)
    patch(slot,[[B,A],[C,E]],col)
  }
  const rows=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
  function edge(z){
    const d=abs(abs(z)-axle)
    const nose=max(0,-z-1.37),tail=max(0,z-length+.32)
    const w=.877+.044*Math.exp(-d*d/.23)-.151*nose*nose-1.12*tail*tail
    const h=shoulder-.108*min(1,max(0,-z/1.95))-.09*nose*nose-.28*tail*tail
    return {w,h}
  }
  const stations=rows(38,t=>-length+t*length*2)
  for(const a of [-axle,axle]){
    stations.push(...rows(15,t=>a+.349999*cos(PI*t)),a-.351,a+.351)
  }
  stations.sort((a,b)=>a-b)
  for(const side of [-1,1]){
    const skin=stations.map(z=>{
      const {w,h}=edge(z),d=abs(abs(z)-axle)
      const bottom=d>.35?.155:.323+sqrt(.35**2-d**2)
      return [[side*(w-.082),bottom,z],[side*(w-.016),bottom+.014,z],[side*(w-.032),bottom+.23*(h-bottom),z],[side*(w-.015),bottom+.65*(h-bottom),z],
        [side*w,h-.113,z],[side*(w-.017),h-.048,z],[side*(w-.086),h,z],[0,h+.018,z]]
    })
    patch(0,skin.map(r=>r.slice(0,5)))
    patch(0,skin.map(r=>r.slice(4)))
    block(2,side*.849,.16,0,.065,.056,1.86,trim)
    for(const z of style?[.264,-.808]:[-.776]){
      const seam=rows(8,t=>{
        const u=z+.046*sin(t*PI),e=edge(u),w=e.w-(t<.6?.029-.033*t:.021*abs(t-.8))
        return [[side*w,.2+t*(e.h-.266),u],[side*w,.2+t*(e.h-.266),u+.009]]
      })
      patch(2,seam,trim)
    }
    for(const z of style?[.14,1.053]:[.43])block(2,side*.887,shoulder-.119,z,.022,.029,.156,trim)
    block(2,side*.899,shoulder+.059,-.677,.243,.077,.124,trim)
    block(0,side*.934,shoulder+.082,-.695,.163,.061,.11)
    block(1,side*.944,shoulder+.072,-.609,.134,.057,.014)
  }
  block(2,0,.423,0,1.38,.48,2*length-.19,black)
  // Windscreen, inclined side glazing, pillars and rear hatch.
  const end=estate?1.97:hatch?1.797:1.716,top=estate?1.627:hatch?1.4:.787
  const profile=[[-1.056,edge(-1.056).h,-.808],[-.91,shoulder+.033,-.787],[-.324,roof-.049,-.666],
    [-.161,roof-.015,-.648],[.234,roof,-.649],[top-.115,roof-.025,-.66],[top,roof-.053,-.672],[end,shoulder-.013,-.811]]
  const bands=profile.map(([z,h,w],i)=>rows(12,t=>{
    const f=t*2-1
    return [-w*f,h+.045*(1-f*f),z+(i<3?-.05:.045)*(1-f*f)]
  }))
  patch(1,bands.slice(0,3))
  patch(0,bands.slice(2,7))
  patch(1,bands.slice(6))
  for(const side of [-1,1]){
    const rows=profile.map(([z,h,w])=>[[side*.814,edge(z).h-.02,z],[-side*w,h,z]])
    patch(1,rows)
    patch(0,profile.map(([z,h,w])=>[[-side*w,h+.002,z],[-side*(w-.018),h-.047,z+.018]]))
    patch(0,[rows[5],rows[6],rows[7]])
    patch(2,[[[side*.819,shoulder,.24],[side*.659,roof-.013,.24]],[[side*.819,shoulder,.332],[side*.659,roof-.013,.332]]],trim)
    if(estate)block(2,side*.55,roof+.031,.708,.043,.041,1.685,silver)
  }
  if(style)block(0,0,roof-.041,top+.042,1.332,.049,.192)
  for(const side of [-1,1]){
    const z=length*side,{w,h}=edge(z)
    const endcap=rows(20,t=>{
      const f=t*2-1,dx=f*w
      const radius=1-f*f
      return [[dx*.923,.162,z],[dx*.974,.223,z+side*.037*radius],
        [dx*.991,.353,z+side*.071*radius],[dx,.414,z+side*.048*radius],
        [dx,.461,z+side*.008*radius],[dx*.998,h-.155,z+side*.017*radius],
        [dx*.997,h-.12,z+side*.044*radius],[dx*.964,h-.031,z],[dx*.9,h+.018*radius,z]]
    })
    patch(0,endcap)
    block(2,0,.215,z+side*.023,1.443,.141,.066,trim)
    block(2,0,.512,z+side*.045,.542,.132,.044,black)
    block(2,0,.515,z+side*.071,.516,.108,.007,0xe8e8dc)
    block(2,-.239,.515,z+side*.076,.036,.108,.007,0x194682)
    for(let j=0;j<7;j++)block(2,(j-3)*.055,.514,z+side*.077,.023,.068,.006,trim)
    if(side<0){
      block(2,0,.669,z-.042,.651,.149,.04,black)
      block(2,0,.334,z-.057,.776,.10,.021,black)
      for(const sign of [-1,1]){
        block(2,sign*.565,.308,z-.045,.206,.162,.04,black,sign*.15)
        block(2,sign*.565,.284,z-.067,.176,.012,.018,silver)
      }
      for(let i=-7;i<=7;i++)block(2,i*.041,.67,z-.065,.014,.147,.009,0x4a4947)
    }else{
      block(4,0,roof-.048,top+(style?.158:.058),.471,.023,.013,0xff1910)
      block(2,0,h-.15,z+.051,.076,.06,.02,silver)
    }
    for(const sign of [-1,1]){
      const lamp=(u,lift,offset)=>[
        sign*(.332+(side>0?.601:.565)*u-.078*u*u),h-.171+.054*u+lift*(.7+u*.45),z+side*(offset+.029-.028*u-.188*max(0,u-.747)*3.94)]
      const sheet=(slot,low,high,offset,color)=>patch(slot,rows(10,u=>[lamp(u,low,offset),lamp(u,high,offset)]),color)
      sheet(2,-.061,.071,.032,side>0?red:trim)
      if(side>0){
        block(2,sign*.694,.367,z+.031,.124,.027,.022,red)
        if(style!==1)block(2,sign*.179,h-.17,z+.056,.277,.044,.012,red)
        if(hatch)block(3,sign*.298,h-.166,z+.068,.233,.017,.012,0xed180e)
      }
      sheet(3,-.016,.013,.038,side>0?0xff2817:0xfff6d8)
      if(side>0){
        sheet(4,.012,.051,.039,0xff3017)
        block(2,sign*.559,.198,z+.049,.159,.069,.056,silver)
        block(2,sign*.559,.198,z+.08,.138,.05,.01,black)
      }
    }
  }
  // Both wheel faces use the same local axle, with a bright turned alloy lip.
  const disc=(profile,c)=>patch(5,rows(28,t=>profile.map(([x,r])=>[x,cos(2*PI*t)*r,sin(2*PI*t)*r])),c)
  disc([[-.122,.01],[-.122,.296],[-.09,.321],[.09,.321],[.122,.296],[.122,.01]],0x111214)
  for(const side of [-1,1]){
    disc([[side*.124,.219],[side*.124,.236]],silver)
    disc([[side*.128,.007],[side*.128,.065]],trim)
    for(let j=0;j<8;j++){
      const a=j*PI/4
      patch(5,[[.044,-.025],[.044,.025]].map(([r,d])=>[[side*.135,r*cos(a)-d*sin(a),r*sin(a)+d*cos(a)],[side*.131,.225*cos(a)-d*.43*sin(a),.225*sin(a)+d*.43*cos(a)]]),silver)
    }
  }
  return slots.map(({v,c,idx})=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  })
}
const materials=new Map()
function finish(color,metalness,roughness){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,vertexColors:true,metalness,roughness,side:T.DoubleSide}))
  return materials.get(color)
}
const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
export function roadCar(index){
  const i=Math.abs(index|0),style=i%3
  const parts=cache[style]??=shell(style)
  const root=new T.Group(),wheels=[]
  const body=finish(colors[i%colors.length],.62,.167)
  const glass=finish(0x1d2c38,.64,.094)
  const detail=finish(0xffffff,.22,.46)
  const [skin,windows,trim,lamps,brakes]=[body,glass,detail,light,light].map((m,i)=>new T.Mesh(parts[i],m))
  root.add(skin,windows,trim,lamps,brakes)
  brakes.visible=false
  skin.castShadow=windows.castShadow=true
  skin.receiveShadow=windows.receiveShadow=trim.receiveShadow=true
  for(const side of [-1,1])for(const a of [-1,1]){
    const wheel=new T.Mesh(parts[5],detail)
    wheel.position.set(side*.781,.321,a*(style===2?1.28:1.354))
    root.add(wheel)
    wheels.push(wheel)
  }
  return {root,wheels,brakes}
}
