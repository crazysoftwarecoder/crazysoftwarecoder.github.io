import {horizonGLSL} from './horizon.js'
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
  function bead(slot,path,r,col){
    const curve=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)))
    const n=path.length*2,frame=curve.computeFrenetFrames(n,false)
    patch(slot,Array.from({length:n+1},(_,i)=>rows(5,u=>curve.getPointAt(i/n)
      .addScaledVector(frame.normals[i],cos(u*PI*2)*r)
      .addScaledVector(frame.binormals[i],sin(u*PI*2)*r).toArray())),col)
  }
  function oval(slot,x,y,z,w,h,d,col){
    patch(slot,rows(8,t=>rows(16,u=>[x+w*cos(u*PI*2)*sin(t*PI),y+h*cos(t*PI),z+d*sin(u*PI*2)*sin(t*PI)])),col)
  }
  const well=.361
  const smooth=(v,a,b)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
  const nose=hatch?.754:estate?.802:.751,tail=shoulder-.018
  const width=z=>.859+.07*Math.exp(-(((abs(z)-axle)/.51)**2))-.066*smooth(abs(z),length-.36,length)
  const belt=z=>shoulder+.024*Math.exp(-(((abs(z)-axle)/.55)**2))-(shoulder-nose)*smooth(-z,.15,length)-(shoulder-tail)*smooth(z,1.45,length)
  const stations=rows(80,t=>(2*t-1)*(length-.116))
  for(const sign of [-1,1])stations.push(...rows(30,t=>sign*axle+well*.999999*cos(t*PI)),sign*axle+well+.001,sign*axle-well-.001)
  stations.sort((a,b)=>a-b)
  // Use arc-length independent tangents at the densely sampled wheel openings.
  const paintBands=[],corners={}
  for(const side of [-1,1]){
    const panel=z=>{
      const w=width(z),h=belt(z),d=abs(abs(z)-axle)
      const low=d>well?.153:.326+sqrt(well*well-d*d)
      const t=h-low
      const flare=smooth(low,.16,.42)
      return [[w-.127,low],[w,low],[w+.003,low+.021],[w-.021+.019*flare,low+t*.23],
        [w-.035+.034*flare,low+t*.46],[w-.008+.007*flare,low+t*.706],[w,low+t*.78],
        [w-.006,low+t*.809],[w-.014,low+t*.869],[w-.044,h-.03],[w-.084,h-.006],
        [w-.178,h+.014],[w*.668,h+.036],[w*.59,h+.041],[w*.518,h+.032],[w*.279,h+.043],[0,h+.047]]
        .map(([x,y])=>[side*x,y,z])
    }
    const skin=stations.map(panel)
    for(const end of [-1,1])corners[side+','+end]=panel(end*(length-.116))
    for(const [a,b] of [[0,3],[2,7],[6,17]]){
      paintBands.push([slots[0].v.length/3,b-a,skin.length])
      patch(0,skin.map(r=>r.slice(a,b)))
    }
    for(const z of [-axle,axle]){
      const path=rows(30,t=>{
        const u=z+well*cos(t*PI)
        return [side*(width(u)+.002),.325+well*sin(t*PI),u]})
      patch(2,path.map(([x,y,u])=>[[x,y,u],[x-side*.19,y-.01,u]]),black)
      bead(0,path,.011)
    }
    bead(2,[[-.97,.169],[-.74,.148],[.58,.143],[.95,.172]].map(([z,y])=>[side*width(z),y,z]),.027,trim)
    bead(2,[[-.96,.193],[-.51,.177],[.55,.177],[.965,.195]].map(([z,y])=>[side*(width(z)+.005),y,z]),.005,silver)
    for(const z of style?[-.926,.136,.94]:[-.91,.665]){
      const path=rows(12,t=>{
        const u=z+.059*sin(PI*t)-.044*t
        return [side*(width(u)-.018-.012*sin(2*PI*t)+.022*t),.211+t*(belt(u)-.292),u]})
      bead(2,path,.004,black)
    }
    for(const z of style?[.008,.811]:[.52]){
      oval(2,side*width(z),belt(z)-.129,z,.014,.028,.101,trim)
      oval(0,side*(width(z)+.011),belt(z)-.122,z,.015,.016,.092)
    }
    bead(2,[[side*.803,shoulder-.015,-.714],[side*.917,shoulder+.062,-.732],[side*.998,shoulder+.083,-.705]],.029,black)
    oval(0,side*.991,shoulder+.096,-.704,.117,.069,.087)
    oval(2,side*.994,shoulder+.077,-.666,.115,.055,.059,trim)
    oval(1,side*.994,shoulder+.082,-.63,.103,.052,.021)
    bead(3,[[side*.943,shoulder+.084,-.781],[side*1.053,shoulder+.084,-.765],[side*1.102,shoulder+.081,-.718]],.005,0xfff3da)
  }
  block(2,0,.399,0,1.393,.425,2*length-.16,black)
  const end=estate?1.981:hatch?1.852:1.679,top=estate?1.568:hatch?1.343:.719
  const profile=[[-1.076,belt(-1.076),.79],[-.859,shoulder+.081,.756],[-.427,roof-.106,.659],
    [-.291,roof-.044,.638],[-.14,roof-.011,.643],[.241,roof,.646],[top-.181,roof-.016,.645],
    [top,roof-.045,.645],[top+.147,roof-.101,.666],[end,shoulder+.008,.777]]
  const bands=profile.map(([z,h,w],i)=>rows(24,t=>{
    const f=t*2-1
    return [w*f,h+.044*(1-f*f),z+(i<4?-.079:.064)*(1-f*f)]
  }))
  patch(1,bands.slice(0,4))
  patch(0,bands.slice(3,8))
  patch(1,bands.slice(7))
  for(const side of [-1,1]){
    const glass=profile.map(([z,h,w])=>rows(4,t=>[side*(.802+(w-.802)*t+.016*sin(t*PI)),belt(z)-.024+(h-belt(z)+.023)*t,z]))
    patch(1,glass)
    const rail=profile.map(([z,h,w])=>[side*w,h,z])
    patch(0,rail.map(([x,y,z])=>[[x-side*.01,y+.004,z],[x+side*.018,y,z],[x+side*.04,y-.046,z+.03]]))
    patch(0,glass.slice(6))
    bead(2,profile.map(([z,h,w])=>[side*(w+.042),h-.045,z+.03]),.009,trim)
    bead(2,rows(14,t=>{const z=-1.027+t*(end+1.027);return [side*.81,belt(z)+.008,z]}),.008,silver)
    for(const z of estate?[.21,1.09]:[style?.195:.47]){
      patch(2,rows(8,t=>[0,.072].map(d=>[side*(.811-.15*t+.016*sin(PI*t)),belt(z)+t*(roof-belt(z)-.019),z+d+.048*t])),black)
    }
    if(estate)bead(2,[[side*.56,roof-.01,-.23],[side*.56,roof+.057,.104],[side*.56,roof+.056,1.25],[side*.56,roof-.012,1.62]],.022,silver)
  }
  if(style)oval(0,0,roof-.014,top+.059,.68,.039,.161)
  // Rounded caps, recessed intakes and wraparound light lenses.
  const cap=(s,x,y,d=0)=>[x,y,s*(length+.112*(1-(abs(x)/.821)**4)+d)]
  for(const s of [-1,1]){
    const front=s<0,h=front?nose:tail
    const face=(x,y,d)=>cap(s,x,y,d)
    const section=[[.15,.793,-.06],[.185,.802,-.028],[.228,.818,-.018],[.315,.818,-.012],
      [.387,.817,.003],[.42,.811,.005],[.462,.803,-.012],[h-.162,.807,-.023],[h-.08,.796,-.012],[h-.021,.767,-.014],[h,.729,-.022]]
    patch(0,rows(44,t=>section.map(([y,w,d])=>face(w*(2*t-1),y,d))))
    for(const side of [-1,1]){
      const rim=corners[side+','+s]
      const arc=rows(10,t=>{
        const u=t*PI/2
        return section.map(([y,w,d],i)=>{
          const start=face(side*w,y,d),stop=rim[i+1]
          return [start[0]+(stop[0]-start[0])*sin(u),y+(stop[1]-y)*smooth(t,0,1),
            start[2]+(stop[2]-start[2])*(1-cos(u))]
        })
      })
      patch(0,arc)
      patch(0,rows(10,i=>{
        const edge=arc[Math.round(i*10)].at(-1)
        return rim.slice(11).map(([x,y,z])=>{
          const fraction=x/rim[11][0],start=face(side*.729*fraction,h,-.022)
          return [fraction*edge[0],edge[1]+(y-rim[11][1])*smooth(i,0,1),
            edge[2]+(start[2]-arc[0].at(-1)[2])*(1-i)]
        })
      }))
      const point=([x,y],d)=>face(side*x,y,d)
      function inset(outline,col,d=.011){
        patch(2,outline.map(([x,lo,hi])=>[point([x,lo],d),point([x,hi],d)]),col)
      }
      if(front){
        inset([[0,.426,h-.032],[.259,.449,h-.055],[.38,.522,h-.086]],black)
        for(let i=0;i<8;i++){
          const x=.017+i*.04
          bead(2,[point([x,.434+x*x*.56],.02),point([x,h-.047-.351*x*x],.02)],.005,0x555963)
        }
        inset([[0,.226,.351],[.326,.224,.351],[.418,.216,.269]],black,.021)
        inset([[.456,.248,.329],[.519,.224,.393],[.704,.219,.415],[.74,.256,.391]],black,.02)
        for(const y of [.258,.295,.332])bead(2,[point([.518,y],.03),point([.674,y+.004],.03),point([.717,y+.024],.03)],.006,0x535459)
        bead(2,[point([0,.183],.01),point([.411,.176],.017),point([.721,.191],.015),[side*.819,.18,-length+.155]],.019,trim)
      }else{
        inset([[0,.153,.289],[.421,.16,.284],[.661,.179,.316],[.771,.175,.256]],trim,.024)
        oval(2,side*.599,.244,length+.118,.114,.049,.044,silver)
        oval(2,side*.599,.245,length+.13,.104,.039,.044,black)
        bead(2,[point([.506,.36],.022),point([.705,.363],.021)],.012,red)
        bead(0,[point([0,h+.018],.004),point([.439,h+.016],.006),point([.731,h-.011],.016)],.022)
        bead(2,[point([.34,.435],.009),point([.452,.461],.013),point([.523,h-.11],.018)],.004,black)
      }
      const wrap=rows(10,u=>{
        const x=.802+.033*sin(u*PI*.67)
        return [side*x,h-.08+.035*u,s*(length-.033-.153*u)]})
      patch(2,wrap.map(([x,y,z],i)=>[[x,y-.065+i*.005,z],[x,y+.036,z]]),front?trim:red)
      bead(3,wrap.map(([x,y,z])=>[x+side*.004,y-.017,z]),.006,front?0xf4f9ff:0xff2512)
      const lamp=(u,offset,d)=>{
        const x=(front?.328:style?.312:.201)+u*(front?.484:style?.506:.617)
        return [side*x,h-.148+.063*u+offset*(.65+.44*sin(u*PI)),s*(length+.112*(1-(x/.821)**4)+d-.085*u**12)]
      }
      const lens=(slot,l,r,d,col)=>patch(slot,rows(20,u=>[lamp(u,l,d),lamp(u,r,d)]),col)
      lens(2,-.074,.069,.021,front?0x12171f:0x620710)
      lens(2,-.057,.051,.027,front?0x384352:0x9b0711)
      if(front){
        for(const u of [.34,.65]){
          const [x,y,z]=lamp(u,0,.04)
          oval(2,x,y,z,.054,.046,.029,silver)
          oval(2,x,y,z-.01,.046,.038,.029,black)
          oval(3,x,y,z-.024,.025,.021,.019,0xdcf4ff)
        }
        bead(3,[lamp(.036,.012,.047),lamp(.114,-.038,.051),lamp(.501,-.042,.061),lamp(.803,-.039,.058),lamp(.946,.018,.043)],.008,0xe4f5ff)
      }else{
        lens(3,-.034,-.019,.036,0xff2c1b)
        lens(3,.026,.037,.037,0xff3b21)
        lens(4,-.017,.022,.043,0xff2311)
        for(let j=0;j<8;j++)bead(3,[lamp(.53+j*.05,-.015,.038),lamp(.55+j*.05,.018,.039)],.004,0xff361c)
      }
    }
    oval(2,0,h-.122,s*(length+.15),.045,.041,.01,silver)
    oval(2,0,h-.122,s*(length+.154),.036,.031,.011,trim)
    block(2,0,.439,s*(length+.139),.536,.126,.04,trim)
  }
  block(4,0,roof-.044,top+(style?.202:.098),.421,.018,.019,0xff3015)
  const disc=(profile,c)=>patch(5,rows(36,t=>profile.map(([x,r])=>[x,cos(2*PI*t)*r,sin(2*PI*t)*r])),c)
  disc([[-.116,.025],[-.119,.253],[-.108,.306],[-.079,.324],[.079,.324],[.108,.306],[.119,.253],[.116,.025]],0x111114)
  for(const side of [-1,1]){
    disc([[side*.111,.028],[side*.111,.177],[side*.12,.197]],0x606164)
    disc([[side*.115,.212],[side*.128,.223],[side*.124,.232]],silver)
    disc([[side*.131,.004],[side*.131,.055],[side*.124,.067]],trim)
    const count=estate?7:hatch?6:5
    for(let j=0;j<count;j++){
      const a=j*2*PI/count
      for(const k of [-1,1]){
        const pt=(r,d,x)=>[side*x,r*cos(a)-d*sin(a),r*sin(a)+d*cos(a)]
        patch(5,[[.042,.007,.016],[.093,.015,.011],[.163,.033,.008],[.219,.052,.012]].map(([r,d,w])=>
          [pt(r,k*d-w,.127),pt(r,k*d-w*.72,.14),pt(r,k*d+w,.132),pt(r,k*d+w,.124)]),silver)
      }
    }
  }
  return slots.map(({v,c,idx},slot)=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    g.setIndex(idx)
    g.computeVertexNormals()
    if(!slot){
      const n=g.attributes.normal,p=g.attributes.position
      const vec=i=>new T.Vector3().fromBufferAttribute(p,i)
      for(const [start,stride,count] of paintBands)for(let j=1;j<count-1;j++)for(let k=0;k<stride;k++){
        const i=start+j*stride+k,b=vec(i)
        const u=vec(i+stride).sub(b).normalize().add(b.clone().sub(vec(i-stride)).normalize())
        const normal=u.cross(vec(k===stride-1?i:i+1).sub(vec(k?i-1:i))).normalize()
        n.setXYZ(i,normal.x,normal.y,normal.z)
      }
    }
    return g
  })
}
const materials=new Map()
function finish(color,metalness,roughness){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,vertexColors:true,metalness,roughness,side:T.DoubleSide}))
  return materials.get(color)
}
const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
export function roadCar(index,sky){
  const i=Math.abs(index|0),style=i%3
  const parts=cache[style]??=shell(style)
  const root=new T.Group(),wheels=[]
  const body=finish(colors[i%colors.length],.41,.178)
  body.envMapIntensity=.61
  const glass=finish(0x192632,.46,.082)
  if(!glass.userData.panorama&&sky){
    for(const mat of [glass,...colors.map(c=>finish(c,.41,.178))]){
      mat.userData.panorama=true
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{summerMap:sky.lake,winterMap:sky.peaks,framing:sky.framing,coatAmount:{value:mat===glass?.16:.105}})
        shader.fragmentShader=`uniform sampler2D summerMap,winterMap;
          uniform float coatAmount;
          ${horizonGLSL}
        `+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          vec2 sampleUV=horizonUV(r);
          sampleUV.y=clamp(sampleUV.y,.05,.915);
          vec3 pano=mix(texture2D(summerMap,sampleUV).rgb,texture2D(winterMap,sampleUV+vec2(0.,.35-framing.x)).rgb,framing.w);
          outgoingLight=mix(outgoingLight,pano,coatAmount*smoothstep(-.04,.11,r.y));
          #include <opaque_fragment>`)
      }
    }
  }
  const detail=finish(0xffffff,.22,.46)
  const [skin,windows,trim,lamps,brakes]=[body,glass,detail,light,light].map((m,i)=>new T.Mesh(parts[i],m))
  root.add(skin,windows,trim,lamps,brakes)
  const plate=document.createElement('canvas')
  plate.width=256;plate.height=56
  const pen=plate.getContext('2d')
  pen.fillStyle='#eceade';pen.fillRect(0,0,256,56)
  pen.fillStyle='#124999';pen.fillRect(0,0,26,56)
  pen.fillStyle='#fff';pen.font='bold 16px Arial';pen.fillText('D',7,49)
  pen.fillStyle='#14171b';pen.font='bold 41px Arial'
  pen.fillText(['TÖL','M','GAP','MB'][i%4]+' '+String.fromCharCode(65+i%23)+' '+(137+i*37),34,44,216)
  const map=new T.CanvasTexture(plate)
  map.colorSpace=T.SRGBColorSpace
  const plateMat=new T.MeshBasicMaterial({map})
  for(const side of [-1,1]){
    const tag=new T.Mesh(new T.PlaneGeometry(.514,.107),plateMat)
    tag.position.set(0,.439,side*((style===2?2.087:2.245)+.161))
    tag.rotation.y=side<0?Math.PI:0
    root.add(tag)
  }
  brakes.visible=false
  skin.castShadow=windows.castShadow=true
  skin.receiveShadow=windows.receiveShadow=trim.receiveShadow=true
  for(const side of [-1,1])for(const a of [-1,1]){
    const wheel=new T.Mesh(parts[5],detail)
    wheel.position.set(side*.801,.325,a*(style===2?1.28:1.354))
    root.add(wheel)
    wheels.push(wheel)
  }
  return {root,wheels,brakes}
}
