import {wreckEffects} from './wreck.js'
import {bodyDamage,breakaways,bonnetMotion} from './damage.js'
import {boarding} from './boarding.js'
import {pane,surround} from './windscreen.js'
import {horizonGLSL} from './horizon.js'
import * as T from './three.module.min.js'

export function buildM4(scene,map,sky,people,point){
  const debris=breakaways(scene,point)
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group()
    parent.add(g)
    g.position.set(x,y,z)
    return g
  }
  const frame=group(scene),body=group(frame),cockpit=group(body)
  const mat=(color,metalness=.1,roughness=.45)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
  const paint=new T.MeshPhysicalMaterial({color:0x006046,metalness:.72,roughness:.125,clearcoat:1,clearcoatRoughness:.073,side:T.DoubleSide})
  const trim=mat(0x111419,.34,.31),rubber=mat(0x1f2023,0,.82),black=mat(0x040508),chrome=mat(0xcbcfd2,.86,.21),leather=mat(0x9f4d27,0,.57),red=mat(0xa20f0b,.42,.27)
  const light=new T.MeshBasicMaterial({color:0xff2433}),glass=mat(0x829eaa,.29,.085)
  glass.transparent=true
  glass.opacity=.19
  const unit=new T.BoxGeometry()
  function mesh(parent,geo,m,x,y,z){
    const obj=new T.Mesh(geo,m)
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
  function box(p,m,x,y,z,w,h,d){
    const o=mesh(p,unit,m,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  const sphere=new T.SphereGeometry(1,14,9)
  function oval(p,m,x,y,z,a,b,d){
    const o=mesh(p,sphere,m,x,y,z)
    o.scale.set(a,b,d)
    return o
  }
  function line(p,m,r,points){
    const curve=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
    return mesh(p,new T.TubeGeometry(curve,Math.max(5,points.length*3),r,6),m,0,0,0)
  }
  // Loft each side around the two wheel openings, keeping the creases sharp.
  const profile=[[-2.39,.69,.67],[-2.33,.84,.74],[-2.13,.926,.806],[-1.45,.951,.88],[-.87,.914,.88],[.3,.912,.913],[1.4,.967,.996],[2.05,.95,1.01],[2.31,.87,1.005],[2.39,.74,.98]]
  function section(z){
    let i=1
    while(i<profile.length-1&&z>profile[i][0])i++
    const a=profile[i-1],b=profile[i],t=(z-a[0])/(b[0]-a[0])
    const h=a[2]+t*(b[2]-a[2])
    const d=Math.abs(Math.abs(z)-1.43)
    const rear=z>0
    const shoulder=Math.exp(-((d/(rear?.645:.545))**2))
    const arch=Math.exp(-((d/.511)**4))
    const nose=Math.max(0,(-z-2.06)/.33)
    const waist=.887-.19*nose*nose+.024*Math.exp(-(((z-2.06)/.32)**2))
    const width=waist+(rear?.091:.081)*shoulder+.012*arch
    const lip=waist+(rear?.106:.089)*Math.exp(-((d/.584)**4))
    const crown=h+.008*shoulder
    const radius=rear?.382:.392
    const low=d>radius?(z>1.82?.28:.158):.346+Math.sqrt(radius**2-d*d)
    const height=f=>low+(crown-low)*f
    const crease=Math.max(low+.061,crown-.159,(rear?.813:.788)*arch)
    // The arch returns into the dark wheel well. The outer skin sweeps
    // in sharply above the flare to meet the narrower beltline.
    const ring=[[lip-.119,low,z],[lip,low+.004,z],[lip+.003,low+.024,z],
      [waist-.03+.126*arch,low+(crease-low)*.36,z],
      [width-.021,low+(crease-low)*.79,z],[width,crease,z],
      [width-.004,Math.max(crease+.026,crown-.122),z],[width-.032-.009*shoulder,Math.max(crease+.042,crown-.054),z],
      [waist-.053+.018*shoulder,crown-.009,z],[waist-.127,h,z],[0,h+.016,z]]
    // Narrow the door and roll the beltline inward under the rear deck.
    const tail=Math.min(1,Math.max(0,(z-1.76)/.42))
    const waistCut=.008*Math.exp(-(((z-.02)/.79)**4))
    const bow=Math.exp(-(((z-1.42)/.54)**2))
    for(let k=0;k<10;k++){
      const p=ring[k]
      p[0]-=waistCut*(k<8?1:.4)
      p[1]+=bow*[0,0,0,0,.003,.009,.012,.009,.007,.004][k]
      if(tail){
        const t=tail*tail
        p[0]+=([.719,.815,.847,.894,.93,.925,.89,.85,.791,.689][k]-p[0])*t
        p[1]+=([.251,.258,.282,.399,.65,.785,.886,.936,.971,1.015][k]-p[1])*t
      }
    }
    return ring
  }
  function surface(rows,m){
    const geo=new T.BufferGeometry(),indices=[]
    const n=rows[0].length
    for(let j=1;j<rows.length;j++)for(let i=1;i<n;i++){
      const k=j*n+i
      indices.push(k-n-1,k-n,k,k-n-1,k,k-1)
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    if(rows.length>200){
      // Equal-weight tangents avoid scalloped highlights where the circular
      // arch samples are interleaved with the longitudinal body sections.
      const normal=geo.attributes.normal
      const pos=geo.attributes.position
      const v=k=>new T.Vector3().fromBufferAttribute(pos,k)
      const tangent=(a,b,c)=>b.clone().sub(a).normalize().add(c.clone().sub(b).normalize()).normalize()
      for(let j=1;j<rows.length-1;j++)for(let i=0;i<n;i++){
        const k=j*n+i,b=v(k)
        const z=tangent(v(k-n),b,v(k+n))
        const y=tangent(i?v(k-1):b,b,i<n-1?v(k+1):b)
        const t=y.cross(z).normalize()
        normal.setXYZ(k,t.x,t.y,t.z)
      }
    }
    return mesh(body,geo,m,0,0,0)
  }
  // Smooth crown, twin transverse power bulges and longitudinal shut lines.
  // The top skin meets the fender loft at its outermost cross section.
  const hoodShape=(u,z)=>{
    const side=section(z)[9]
    const x=u*side[0],t=(z+2.39)/1.52
    const crown=.026+.041*Math.sin(t*2.38)
    const edge=Math.abs(u)
    const ridge=.53+.11*t
    const shoulder=Math.exp(-(((edge-ridge)/.067)**2))
    const channel=Math.exp(-(((edge-ridge+.131)/.091)**2))
    const spine=.014*Math.exp(-(((edge-.145-.069*t)/.049)**2))
    const press=spine+.011*shoulder-.006*channel+.014*Math.exp(-((u**2)/.14))
    return [x,side[1]+(1-u*u)*crown+press*Math.sin(t*2.8),z]
  }
  const hoodRows=Array.from({length:32},(_,k)=>{
    const z=-2.389+1.565*k/31
    return Array.from({length:71},(_,j)=>hoodShape(j/35-1,z))
  })
  // The rough base coat samples the prefiltered environment. The lacquer also
  // reflects the current high-resolution skyline along each hood normal.
  const lacquer=paint.clone()
  lacquer.envMapIntensity=.62
  if(sky)lacquer.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{lakeSky:sky.lake,peakSky:sky.peaks,framing:sky.framing})
    shader.fragmentShader=`
      uniform sampler2D lakeSky, peakSky;
      ${horizonGLSL}
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      vec2 pano=horizonUV(ray);
      vec3 summer=texture2D(lakeSky,pano).rgb;
      vec3 winter=texture2D(peakSky,vec2(pano.x,pano.y-framing.x+.35)).rgb;
      float fresnel=.04+.96*pow(1.-clamp(dot(eye,normal),0.,1.),5.);
      float amount=clamp(fresnel+.075,0.,.63)*smoothstep(-.08,.14,ray.y);
      outgoingLight=mix(outgoingLight,mix(summer,winter,framing.w),amount);
      #include <opaque_fragment>
    `)
  }
  const bonnet=new T.Group(),bay=new T.Group()
  bonnet.add(surface(hoodRows,lacquer))
  bonnet.add(surface(hoodRows.map(row=>row.map(([x,y,z])=>[x,y-.026,z])),trim))
  for(const side of [-1,1]){
    const rim=hoodRows.map(row=>row[side<0?0:row.length-1])
    bonnet.add(surface(rim.map(([x,y,z])=>[[x,y,z],[x,y-.026,z]]),paint))
    line(bonnet,black,.022,[[side*.42,.724,-2.205],[side*.52,.772,-1.83],[side*.54,.843,-1.076]])
    line(bonnet,trim,.027,[[side*.501,.822,-1.19],[0,.79,-1.84],[side*.413,.73,-2.20]])
  }
  bonnet.add(surface(hoodRows[0].map(([x,y,z])=>[[x,y,z],[x,y-.026,z]]),paint))
  // Inline-six cover, charge pipes, air boxes, cross-brace and radiator.
  box(bay,black,0,.523,-1.477,1.45,.236,1.30)
  box(bay,trim,0,.725,-1.538,.541,.191,.859)
  box(bay,black,0,.823,-1.538,.298,.032,.81)
  box(bay,rubber,0,.665,-2.127,1.21,.105,.134)
  for(let i=-11;i<=11;i++)box(bay,trim,i*.05,.727,-2.128,.019,.019,.156)
  for(const side of [-1,1]){
    box(bay,rubber,side*.479,.695,-1.85,.303,.14,.366)
    line(bay,chrome,.024,[[side*.61,.804,-1.25],[side*.461,.836,-1.53],[side*.19,.842,-1.96],[0,.747,-2.109]])
    line(bay,rubber,.059,[[side*.312,.713,-1.281],[side*.32,.74,-1.594],[side*.4,.759,-1.78]])
    oval(bay,trim,side*.538,.755,-1.249,.129,.064,.139)
    oval(bay,chrome,side*.538,.811,-1.249,.039,.013,.039)
    for(let i=0;i<7;i++)box(bay,black,side*.48,.776,-1.708-i*.045,.277,.024,.013)
    box(bay,chrome,side*.195,.824,-1.545,.015,.016,.677)
  }
  for(let i=0;i<3;i++)box(bay,mat([0x158bc2,0x15499e,0xbf1515][i]),(i-1)*.041,.846,-1.785,.039,.015,.088).rotation.y=-.32
  box(bay,red,.513,.754,-1.008,.164,.106,.143)
  batch(bay)
  batch(bonnet)
  const intake=mat(0x121617,.55,.28)
  for(const side of [-1,1]){
    const inset=(u,z,y=.002)=>{
      const p=hoodShape(u*side,z)
      p[1]+=y
      return p
    }
    line(bonnet,black,.0028,Array.from({length:15},(_,i)=>inset(.957-i*.002,-2.285+i*.102)))
  }
  // G83 front fascia. Cross sections follow the grille shoulders, the
  // projecting bumper ridge and the recessed lower air guides.
  const daylight=new T.MeshBasicMaterial({color:0xc4e6ff})
  const noseRows=[[.145,.91,-2.34],[.16,.916,-2.418],[.177,.904,-2.444],
    [.224,.88,-2.437],[.37,.87,-2.426],[.48,.919,-2.434],[.516,.926,-2.453],
    [.538,.925,-2.448],[.583,.913,-2.427],[.648,.897,-2.41],[.702,.848,-2.385],[.735,.789,-2.31]]
  surface(noseRows.map(([y,w,z])=>Array.from({length:81},(_,i)=>{
    const u=i/40-1,a=Math.abs(u)
    return [w*u,y+(y>.53?.026*a*a:0),z+.135*a**4+.036*a*a]
  })),lacquer)
  const blackGlass=mat(0x0d131a,.46,.22),rib=mat(0x28292b,.55,.38)
  for(const sign of [-1,1]){
    const face=(x,y,d=0)=>[sign*x,y,-2.462+.135*x**4+.036*x*x-d]
    const kidney=[[.031,.456],[.033,.574],[.05,.632],[.092,.668],[.166,.672],[.246,.671],[.276,.668],[.326,.645],[.38,.516],[.367,.376],[.278,.216],[.244,.193],[.176,.192],[.094,.191],[.056,.214],[.036,.267],[.031,.456]]
    const duct=[[.286,.18],[.393,.357],[.645,.37],[.716,.247],[.699,.22],[.58,.18],[.286,.18]]
    const lens=[[.44,.614],[.472,.637],[.701,.688],[.84,.72],[.877,.696],[.856,.606],[.796,.585],[.545,.561],[.477,.577],[.44,.614]]
    for(const [edge,x,y,m] of [[kidney,.18,.44,black],[duct,.534,.269,black],[lens,.665,.626,blackGlass]]){
      surface(edge.map(([u,v])=>[face(u,v,.008),face(x,y,.008)]),m)
      if(edge!==lens){
        const bevel=edge.map(([u,v])=>[face(u,v,.019),face(x+(u-x)*1.075,y+(v-y)*1.063,.002)])
        surface(bevel,paint)
      }
      line(body,trim,.009,edge.map(([x,y])=>face(x,y,.016)))
    }
    for(const [j,w] of [.242,.28,.31,.342,.353,.357,.336,.302].entries()){
      const y=.226+.056*j
      const start=j===0||j===7?.082:.048
      line(body,rib,.008,[face(start,y,.024),face(.164,y,.024),face(w,y,.024)])
      line(body,intake,.004,[face(start,y+.012,.024),face(.15,y+.012,.024),face(w,y+.012,.024)])
    }
    const blade=[[.593,.468],[.706,.435],[.829,.38],[.738,.244]]
    surface(blade.map(([x,y],i)=>[face(x,y,.023),face(.723+.035*i,.42-.058*i,.009)]),paint)
    line(body,paint,.015,[[.28,.171],[.391,.347],[.419,.41]].map(([x,y])=>face(x,y,.019)))
    line(body,paint,.016,[[.606,.45],[.686,.317],[.72,.24],[.593,.168],[.24,.161],[0,.161]].map(([x,y])=>face(x,y,.018)))
    line(body,trim,.011,[face(.459,.19,.02),face(.507,.271,.02),face(.556,.363,.018)])
    surface([[[sign*.896,.164,-2.313],[sign*.9,.455,-2.307]],[[sign*.855,.174,-2.344],[sign*.891,.427,-2.31]]],trim)
    for(const x of [.614,.774]){
      const y=.614+(x-.614)*.168
      oval(body,rib,...face(x,y,.025),.066,.04,.019)
      oval(body,blackGlass,...face(x,y+.006,.033),.048,.034,.019)
      line(body,daylight,.005,[[x-.068,y+.009],[x-.044,y-.029],[x+.039,y-.022],[x+.059,y+.022]].map(([u,v])=>face(u,v,.056)))
      line(body,chrome,.004,[face(x-.058,y+.019,.055),face(x+.06,y+.032,.055)])
    }
    const lensCover=surface([[[sign*.44,.605,-2.501],[sign*.494,.631,-2.49]],[[sign*.69,.582,-2.469],[sign*.691,.689,-2.463]],[[sign*.848,.615,-2.409],[sign*.843,.706,-2.406]]],glass)
    lensCover.material=glass.clone()
    lensCover.material.opacity=.43
    if(sign===-1){
      for(const [i,tint] of [0xe11e2e,0x193f82,0x339ceb].entries()){
        box(body,mat(tint),...face(.252+i*.014,.615,.045),.012,.017,.003).rotation.z=-.34
      }
      box(body,chrome,...face(.217,.615,.045),.047,.015,.004)
      box(body,trim,...face(.163,.274,.042),.151,.088,.02)
    }
    const lip=debris.part(body,'front',sign<0?.36:.81,sign*.51,.155,-2.38)
    const cover=surface([[0,.137,-2.462],[.28,.141,-2.458],[.544,.152,-2.433],[.73,.16,-2.392],[.91,.174,-2.289]].map(([x,y,z])=>
      [[sign*x,y,z+.08],[sign*x,y,z],[sign*x,y+.043,z-.002],[sign*x,y+.047,z+.085]]),paint.clone())
    lip.add(cover)
    line(lip,trim,.021,[face(0,.138),face(.45,.137),face(.767,.152),[sign*.913,.16,-2.289]])
  }
  oval(body,chrome,0,.692,-2.442,.042,.024,.023)
  oval(body,mat(0x1053a5),0,.694,-2.451,.033,.019,.02)
  for(const sign of [-1,1])oval(body,daylight,.012*sign,.694+sign*.008,-2.471,.011,.007,.003)
  const plate=document.createElement('canvas')
  plate.width=512;plate.height=112
  const ink=plate.getContext('2d')
  ink.fillStyle='#e0e2db';ink.fillRect(0,0,512,112)
  ink.fillStyle='#104995';ink.fillRect(0,0,51,112)
  ink.fillStyle='white';ink.font='bold 32px Arial';ink.fillText('D',14,97)
  ink.fillStyle='#161817';ink.font='bold 90px Arial';ink.fillText('M  CR 408',65,89)
  const tag=debris.part(body,'front',.54,0,.413,-2.508)
  box(tag,trim,0,.413,-2.508,.552,.123,.02)
  const registration=new T.CanvasTexture(plate)
  registration.colorSpace=T.SRGBColorSpace
  const plateFace=mesh(tag,new T.PlaneGeometry(.538,.111),new T.MeshBasicMaterial({map:registration}),0,.413,-2.52)
  plateFace.rotation.y=Math.PI
  // Project contact occlusion in the wheel coordinate system.
  const shadow=document.createElement('canvas')
  shadow.width=384
  shadow.height=768
  const pen=shadow.getContext('2d')
  pen.fillStyle='black'
  function patch(x,z,w,h,blur,alpha){
    pen.filter='blur('+blur+'px)'
    pen.globalAlpha=alpha
    pen.beginPath()
    pen.roundRect(192+(x-w/2)*96,384+(z-h/2)*96,w*96,h*96,Math.min(w,h)*20)
    pen.fill()
  }
  patch(.41,.12,2.14,4.8,12,.48)
  patch(0,0,1.94,4.34,9,.67)
  patch(0,0,1.81,4.45,3,.91)
  for(const x of [-.83,.83])for(const z of [-1.43,1.43])patch(x,z,.31,.5,3,1)
  const plane=mesh(frame,new T.PlaneGeometry(4,8),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}),0,0,0)
  plane.rotation.x=-Math.PI/2
  const wheels=[]
  const tread=new T.InstancedMesh(unit,black,44)
  for(let j=0;j<44;j++){
    const a=j*Math.PI/22
    const transform=new T.Matrix4().makeRotationX(a)
    transform.scale(new T.Vector3(.254,.003,.009)).setPosition(0,.346*cos(a),.346*sin(a))
    tread.setMatrixAt(j,transform)
  }
  const doors=[]
  box(body,black,0,.43,0,1.31,.32,4.21)
  for(const side of [-1,1]){
    const X=x=>side*x
    const door=new T.Group()
    doors.push(door)
    const rows=[]
    const stations=Array.from({length:157},(_,i)=>4.57*i/156-2.39)
    for(const axle of [-1.43,1.43]){
      const radius=axle>0?.382:.392
      for(let i=0;i<=32;i++)stations.push(axle+radius*cos(i*Math.PI/32)*.999999)
      for(const sign of [-1,1])stations.push(axle+sign*(radius+.002))
    }
    stations.push(-.84,.62)
    for(const z of stations.sort((a,b)=>a-b)){
      rows.push(section(z).map(([x,y,z])=>[X(x),y,z]))
    }
    surface(rows.map(r=>r.slice(0,2)),trim)
    surface(rows.map(r=>r.slice(1,3)),paint)
    // Split after smoothing so the paint reflects continuously across the shut line.
    for(const [start,end] of [[2,6],[5,10]]){
      const panel=surface(rows.map(r=>r.slice(start,end)),paint).geometry
      const at=z=>rows.findIndex(r=>r[0][2]===z)*(end-start-1)*6
      const lo=at(-.84),hi=at(.62),ids=panel.index.array
      const moving=panel.clone()
      moving.setIndex(Array.from(ids.slice(lo,hi)))
      panel.setIndex([...ids.slice(0,lo),...ids.slice(hi)])
      mesh(door,moving,paint,0,0,0)
    }
    box(body,trim,X(.735),.217,-.11,.255,.083,1.49)
    box(door,trim,X(.768),.566,-.11,.072,.682,1.453)
    box(door,leather,X(.729),.715,-.11,.027,.24,1.35)
    line(door,chrome,.009,[[X(.708),.837,-.75],[X(.708),.848,.19],[X(.708),.873,.56]])
    line(door,trim,.032,[[X(.722),.689,-.38],[X(.669),.68,-.22],[X(.677),.699,.26],[X(.724),.719,.32]])
    surface(rows.filter(r=>r[0][2]>.78).map(r=>r.slice(9)),paint)
    function seam(points){
      return points.map(([z,y])=>{
        const shape=section(z)
        const i=shape.findIndex((p,k)=>k>=3&&p[1]>=y)
        const a=shape[i-1],b=shape[i]
        return [X(a[0]+.002+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])),y,z]
      })
    }
    line(door,black,.0038,seam([[.603,.902],[.62,.839],[.635,.79],[.64,.74],[.632,.701],[.615,.53],[.572,.40],[.51,.27],[.396,.207],[0,.205],[-.63,.205],[-.837,.235],[-.873,.48],[-.85,.69],[-.824,.837]]))
    line(body,trim,.007,seam([[-.903,.32],[-.89,.426],[-.881,.531],[-.867,.67]]))
    const wrap=[[.839,.599,-2.401],[.874,.6,-2.338],[.905,.614,-2.243],[.912,.677,-2.127]]
    surface(wrap.map(([x,y,z],i)=>[[X(x),y,z],[X(x+.004),.704+i*.006,z]]),blackGlass)
    surface(wrap.map(([x,y,z])=>[[X(x),y,z],[X(x-.061),y-.096,z+.048]]),paint)
    line(body,chrome,.004,wrap.map(([x,y,z])=>[X(x+.004),y+.008,z]))
    line(body,trim,.013,seam([[-2.339,.222],[-2.23,.209],[-2.09,.193],[-1.934,.177]]))
    line(body,trim,.017,[[X(.94),.178,-.998],[X(.90),.16,0],[X(.958),.18,1.025]])
    for(const axle of [-1.43,1.43]){
      const radius=axle>0?.382:.392
      const arch=Array.from({length:30},(_,i)=>{
        const a=i*Math.PI/29,z=axle+radius*.99999*cos(a)
        return [X(section(z)[1][0]-.004),.352+radius*sin(a),z]
      })
      line(body,paint,.008,arch)
      // Matte inner liners behind each steered wheel.
      mesh(body,new T.CylinderGeometry(.351,.351,.068,48),black,X(.592),.35,axle).rotation.z=Math.PI/2
      const liner=Array.from({length:46},(_,i)=>{
        const a=Math.PI*i/45
        const z=axle+radius*.99999*cos(a)
        return [[X(.56),.346+radius*sin(a),z],[X(section(z)[1][0]-.025),.346+radius*sin(a),z]]
      })
      surface(liner,rubber)
      // Close the cavity behind the sidewall from oblique and profile views.
      const backing=Array.from({length:28},(_,i)=>{
        const a=i*Math.PI/27,z=axle+radius*.99999*cos(a)
        return [[X(.656),.21,z],[X(.656),.354+radius*sin(a),z]]
      })
      surface(backing,black)
      const hub=group(frame,X(axle>0?.839:.809),.333,axle),wheel=group(hub)
      wheels.push({hub,wheel,front:axle<0})
      function disc(m,r,width,x){
        mesh(wheel,new T.CylinderGeometry(r,r,width,36),m,X(x),0,0).rotation.z=Math.PI/2
      }
      // Rolled tyre shoulders and the raised sidewall bead.
      const sidewall=[[.009,-.13],[.297,-.13],[.33,-.122],[.345,-.105],[.347,-.083],
        [.347,.083],[.344,.113],[.334,.128],[.317,.135],[.293,.136],[.281,.131],[.275,.143],[.009,.143]]
      mesh(wheel,new T.LatheGeometry(sidewall.map(([r,x])=>new T.Vector2(r,x)),36),rubber,0,0,0).rotation.z=-side*Math.PI/2
      for(const x of [-.081,-.031,.031,.081]){
        mesh(wheel,new T.TorusGeometry(.344,.006,4,32),black,x,0,0).rotation.y=Math.PI/2
      }
      mesh(wheel,new T.TorusGeometry(.268,.008,5,40),chrome,X(.149),0,0).rotation.y=Math.PI/2
      disc(trim,.272,.012,.138)
      disc(trim,.195,.01,.145)
      disc(black,.064,.035,.157)
      disc(chrome,.035,.006,.178)
      disc(black,.03,.006,.182)
      box(hub,red,X(.15),.011,.179,.027,.179,.066).rotation.x=-.08
      const drill=new T.CircleGeometry(.006,6)
      for(let j=0;j<15;j++){
        const theta=j*Math.PI*2/15
        mesh(wheel,drill,black,X(.151),.152*cos(theta),.152*sin(theta)).rotation.y=Math.PI/2
      }
      for(let j=0;j<10;j++){
        const spoke=group(wheel)
        spoke.rotation.x=j*.62831853
        for(const sign of [-1,1]){
          box(spoke,trim,X(.156),.151,sign*.027,.022,.218,.028).rotation.x=sign*.266
          box(spoke,chrome,X(.168),.151,sign*.027,.003,.218,.008).rotation.x=sign*.266
          box(spoke,trim,X(.156),.215,sign*.046,.018,.11,.011).rotation.x=-sign*.225
        }
      }
      for(let j=0;j<5;j++){
        const t=j*Math.PI*.4
        mesh(wheel,new T.CircleGeometry(.008,6),chrome,X(.177),.047*cos(t),.047*sin(t)).rotation.y=Math.PI/2
      }
      wheel.add(tread.clone())
    }
    const skirt=debris.part(body,side<0?'left':'right',.74,X(.874),.161,.46)
    box(body,trim,X(.874),.161,-.516,.093,.074,1.02)
    box(skirt,trim,X(.874),.161,.506,.093,.074,1.02)
    line(skirt,paint.clone(),.019,[[X(.91),.19,0],[X(.925),.2,.77],[X(.94),.242,.99]])
    const handle=seam([[.42,.815]])[0][0]
    oval(door,trim,handle,.815,.42,.011,.028,.105)
    oval(door,paint,handle+X(.008),.821,.42,.019,.018,.112)
    // Angled air breather behind the front arch.
    const vent=seam([[-1.002,.701],[-.867,.698],[-.956,.608],[-.89,.607],[-.891,.452],[-.873,.451]])
    surface([vent.slice(0,2),vent.slice(2,4),vent.slice(4,6)],black)
    line(body,chrome,.004,seam([[-.993,.654],[-.94,.654],[-.894,.654]]))
    // Deep sill return and the painted bridge at the bottom of the fender.
    line(body,trim,.022,[[X(.951),.197,1.817],[X(.933),.224,1.875],[X(.898),.235,2.061],[X(.865),.247,2.159]])
    const closure=Array.from({length:14},(_,i)=>{
      const z=1.817+i*.0275,w=section(z)[1][0]
      return [[X(w),.324,z],[X(w-.013),.223+(.026*i/13),z]]
    })
    surface(closure,paint)
    // Open cabin with stitched seats and side mirrors
    // Solid bolstered seats with a rounded leather shell and raised piping.
    const bolsters=[[.923,.229,.134,.343],[1.037,.226,.118,.372],[1.111,.201,.106,.39],
      [1.149,.162,.095,.402],[1.21,.128,.086,.418],[1.254,.112,.067,.434],
      [1.269,.094,.048,.454],[1.272,.001,.001,.455]]
    surface(bolsters.map(([y,w,d,z])=>Array.from({length:21},(_,i)=>{
      const t=i*Math.PI/10
      return [X(.4+w*cos(t)),y,z+d*sin(t)]
    })),leather)
    for(const sign of [-1,1]){
      const pos=X(.4)+sign*.167
      oval(body,trim,pos,1.013,.445,.066,.124,.03).rotation.z=sign*.35
      line(body,leather,.012,[[pos+sign*.053,.999,.431],[pos+sign*.036,1.096,.426],[pos-sign*.026,1.142,.447]])
    }
    const seat=[[1.016,.194,.43],[1.089,.154,.463],[1.235,.109,.493],[1.261,.089,.494],[1.268,.06,.495]]
    surface(seat.map(([y,w,z])=>Array.from({length:15},(_,j)=>{
      const u=j/7-1
      return [X(.4+w*u),y,z+.047*(1-u*u)]
    })),trim)

    oval(body,leather,X(.4),1.067,.512,.106,.044,.046)
    line(body,leather,.014,[[X(.258),1.09,.49],[X(.314),1.256,.51],[X(.4),1.276,.50],[X(.486),1.256,.51],[X(.542),1.09,.49]])
    const rearPad=[[.985,.139,.068],[1.043,.134,.07],[1.111,.117,.067],[1.144,.103,.055],[1.154,.07,.044],[1.155,.001,.001]]
    surface(rearPad.map(([y,w,d])=>Array.from({length:21},(_,i)=>{
      const t=i*Math.PI/10
      return [X(.39+w*cos(t)),y,.815+d*sin(t)]
    })),rubber)
    line(body,leather,.004,[[X(.26),1.019,.819],[X(.284),1.123,.81],[X(.39),1.154,.815],[X(.49),1.13,.814],[X(.523),1.013,.819]])
    line(door,chrome,.004,[[X(.776),.953,-.624],[X(.762),.979,.426],[X(.738),1,.62]])
    line(body,chrome,.004,[[X(.738),1,.62],[X(.713),1.022,.802],[X(.58),1.026,.88],[0,1.026,.88]])
    line(door,trim,.021,[[X(.788),.937,-.72],[X(.777),.97,.42],[X(.748),.99,.62]])
    line(body,trim,.021,[[X(.748),.99,.62],[X(.721),1.012,.8],[X(.58),1.015,.877],[0,1.015,.877]])
    const mirror=debris.part(door,side<0?'left':'right',.35,X(.985),.989,-.657)
    line(mirror,trim,.029,[[X(.85),.91,-.63],[X(1),.951,-.69]])
    oval(mirror,paint.clone(),X(1.005),.995,-.69,.122,.074,.09)
    oval(mirror,trim,X(1.005),.995,-.638,.123,.071,.057)
    oval(mirror,chrome,X(1.005),.995,-.594,.102,.055,.015)
  }
  const windshield=surface(Array.from({length:17},(_,i)=>
    Array.from({length:33},(_,j)=>pane(j/16-1,i/16))),glass)
  cockpit.add(windshield)
  line(cockpit,trim,.032,surround())
  line(cockpit,rubber,.008,surround(.033))
  const outerCabin=group(body)
  body.userData.exterior=outerCabin
  mesh(outerCabin,new T.TorusGeometry(.176,.019,7,38),trim,-.4,1.006,-.239).rotation.x=-.24
  box(outerCabin,trim,0,.893,-.451,1.492,.153,.467)
  box(outerCabin,trim,0,.985,-.486,.351,.161,.051)
  line(outerCabin,chrome,.004,[[-.173,1.057,-.452],[0,1.058,-.452],[.173,1.057,-.452]])
  box(cockpit,trim,0,1.302,-.408,.23,.082,.045)
  line(cockpit,trim,.018,[[0,1.332,-.408],[0,1.414,-.38]])
  // Rear fascia and diffuser
  // UV seams follow the spoiler lip, plate recess, bumper and valance.

  box(body,black,0,.783,1.093,1.485,.389,.082)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  map.needsUpdate=true
  // The fascia is lit by the same sun, shadow map and sky as the body.
  const enamel=new T.MeshPhysicalMaterial({map,side:T.DoubleSide,metalness:.15,
    roughness:.4,clearcoat:.16,clearcoatRoughness:.18,envMapIntensity:.50,
    emissive:0xffffff,emissiveMap:map,emissiveIntensity:.245})
  const rows=[
    [126,.716,1.017,.91,208],[134,.747,1.034,1.49,222],
    [148,.771,1.049,2.2,244],[155,.796,1.066,2.409,254],
    [162,.828,1.044,2.429,259],[178,.869,1.005,2.432,266],
    [207,.912,.91,2.426,284],[216,.926,.872,2.409,286],
    [246,.945,.786,2.408,287],[263,.951,.711,2.42,288],
    [277,.958,.66,2.449,289],[297,.962,.595,2.476,288],
    [320,.956,.498,2.466,287],[330,.947,.45,2.455,287],
    [363,.922,.347,2.414,280],[391,.876,.279,2.358,263],
    [403,.681,.224,2.33,213]]
  const uv=[]
  const bands=rows.map(([v,w,y,z,width])=>Array.from({length:65},(_,i)=>{
    const t=i/32-1
    uv.push((320+t*width)/640,1-v/(640/1.5))
    const recess=v>=216&&v<=263?.034*Math.exp(-((t/.36)**6)):0
    const falloff=v<155?.023:v<207?.093:v<245?.075:.034
    const edge=v<=148?.075:v<216?.253:.241
    return [w*t,y-falloff*t**4,z-edge*(.37*t*t+.63*t**6)-recess]
  }))
  const skin=surface(bands,enamel)
  // Radius between the rear bumper and the stamped quarters.
  for(const side of [-1,1]){
    const boundary=section(2.18).slice(1,10)
    const fillet=bands.slice(3,-1).map(b=>{
      const [x,y,z]=b[side<0?0:64]
      let i=1
      while(i<boundary.length-1&&boundary[i][1]<y)i++
      const a=boundary[i-1],d=boundary[i]
      const u=Math.max(0,Math.min(1,(y-a[1])/(d[1]-a[1])))
      const w=a[0]+u*(d[0]-a[0])
      return Array.from({length:9},(_,j)=>{
        const f=j/8
        return [side*(w+(Math.abs(x)-w)*f+.012*Math.sin(f*Math.PI)),y,2.179+f*(z-2.179)]
      })
    })
    surface(fillet,paint)
    line(body,trim,.018,[[.964*side,.22,1.841],[.91*side,.246,2.093],[.818*side,.264,2.273],[.627*side,.241,2.349]])
  }
  skin.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  for(const side of [-1,1]){
    // Rolled titanium outlets recessed in the valance, with dark liners.
    for(const x of [.292,.419]){
      mesh(body,new T.CylinderGeometry(.058,.058,.177,24),trim,x*side,.287,2.365).rotation.x=Math.PI/2
      mesh(body,new T.TorusGeometry(.054,.0043,6,28),chrome,x*side,.287,2.453)
      mesh(body,new T.CircleGeometry(.05,28),black,x*side,.287,2.454)
    }
    const valance=debris.part(body,'rear',side<0?.32:.76,.356*side,.293,2.39)
    for(const x of [.193,.522])box(valance,trim,x*side,.307,2.361,.019,.176,.154)
    box(valance,trim,.371*side,.317,2.314,.375,.172,.17)
    box(valance,black,.117*side,.288,2.364,.012,.129,.168)
    line(valance,trim,.018,[[side*.165,.237,2.426],[side*.318,.225,2.434],[side*.479,.231,2.408],[side*.558,.264,2.388]])
    line(valance,trim,.014,[[side*.708,.314,2.335],[side*.587,.436,2.409],[side*.426,.45,2.432],[side*.17,.453,2.453],[0,.453,2.455]])
    // Wrap the lamp housing and tail seam around the quarter panel.
    const lens=[[1.977,.904,.906,.908],[2.008,.913,.868,.918],[2.073,.92,.803,.918],[2.148,.914,.778,.92],[2.206,.91,.767,.917]]
    surface(lens.map(([z,x,y,h])=>[[side*x,y,z],[side*(x+.012),y*.5+h*.5,z],[side*(x-.025),h,z]]),red)
    line(body,trim,.004,[[side*.894,.911,1.984],[side*.895,.918,2.043],[side*.893,.921,2.146],[side*.887,.917,2.206]])
    line(body,red,.009,[[side*.92,.892,2.018],[side*.932,.864,2.075],[side*.923,.801,2.151],[side*.911,.795,2.206]])
    line(body,trim,.0028,[[side*.774,.996,1.109],[side*.773,1.008,1.36],[side*.779,1.009,1.646],[side*.789,.992,1.896],[side*.837,.965,2.03]])
  }
  // Follow the curved fascia so the light bars remain flush when seen in profile.
  const running=new T.MeshBasicMaterial({color:0xec2223})
  line(body,red,.007,[[-.273,1.055,2.406],[-.22,1.055,2.416],[0,1.055,2.42],[.22,1.055,2.416],[.273,1.055,2.406]])
  const brake=group(body)
  line(brake,light,.008,[[-.217,1.055,2.418],[0,1.055,2.426],[.217,1.055,2.418]])
  for(const side of [-1,1]){
    const points=Array.from({length:18},(_,i)=>{
      const k=32+side*(13+i)
      const u=i<12?.56:.56-.54*((i-11)/6)**2
      const v=bands[6][k].map((x,j)=>x*(1-u)+bands[7][k][j]*u)
      v[2]+=.005
      return v
    })
    line(body,running,.005,points)
    line(body,running,.0034,[[side*.915,.897,2.016],[side*.933,.871,2.064],[side*.929,.837,2.114],[side*.923,.81,2.168],[side*.91,.803,2.215]])
    line(brake,light,.012,points)
  }
  // Bake fixed trim into one indexed geometry per material per moving part.
  // Dynamic steering, head motion, lamps and wheel spin remain independent.
  function batch(parent){
    const sets=new Map()
    parent.updateWorldMatrix(true,true)
    const inverse=parent.matrixWorld.clone().invert()
    parent.traverse(m=>{
      if(!m.isMesh||m.isInstancedMesh||m.material.transparent)return
      if(!sets.has(m.material))sets.set(m.material,[])
      sets.get(m.material).push(m)
    })
    for(const [material,objects] of sets){
      if(objects.length===1)continue
      const pos=[],normals=[],indices=[]
      const v=new T.Vector3()
      for(const object of objects){
        const geo=object.geometry
        const transform=inverse.clone().multiply(object.matrixWorld)
        const normalMatrix=new T.Matrix3().getNormalMatrix(transform)
        const start=pos.length/3
        for(let i=0;i<geo.attributes.position.count;i++){
          v.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(transform)
          pos.push(v.x,v.y,v.z)
          v.fromBufferAttribute(geo.attributes.normal,i).applyNormalMatrix(normalMatrix)
          normals.push(v.x,v.y,v.z)
        }
        for(const i of geo.index.array)indices.push(start+i)
        object.removeFromParent()
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
      geo.setIndex(indices)
      mesh(parent,geo,material,0,0,0)
    }
  }
  body.remove(cockpit,brake,outerCabin)
  for(const node of [body,cockpit,brake,outerCabin,...wheels.map(w=>w.wheel)])batch(node)
  body.add(cockpit,brake,outerCabin)
  const wreck=wreckEffects(frame,wheels)
  const wear=bodyDamage([paint,lacquer,enamel])
  wear.register(body)
  wear.register(bonnet)
  body.add(bay)
  const swingBonnet=bonnetMotion(scene,body,point,bonnet,bay)
  const occupants=doors.map((door,i)=>{
    const side=i?1:-1
    batch(door)
    wear.register(door)
    const hinge=group(body,side*.85,0,-.84)
    door.position.copy(hinge.position).negate()
    hinge.add(door)
    const pose=boarding(body,side,people[i])
    return (progress,a,hood)=>{
      const t=a.wreck!=null?T.MathUtils.clamp(1-(a.wreck-.9-i*.27)/2.64,0,1):
        progress<0?progress:T.MathUtils.clamp((progress-i*.082)/(i?.918:.946),0,1)
      hinge.rotation.y=side*pose(t,a,hood)
    }
  })
  debris.mount(batch)
  frame.traverse(o=>{
    if(o.isMesh&&(o.isSkinnedMesh||o.material.depthWrite)&&o!==plane&&o!==windshield){o.castShadow=true;o.receiveShadow=true}
  })
  plane.position.y=.004
  const roadNormal=new T.Vector3(0,1,0)
  const yaw=new T.Quaternion()
  const spring={pitch:0,roll:0,vPitch:0,vRoll:0}
  let prevTime=0
  return function draw(a,p,h,grade,bank,hood=false){
    wear.update(a.damage)
    frame.position.copy(p)
    // Yaw around the local road normal so a drift on a bank keeps tire contact.
    frame.rotation.set(grade,-h,bank,'YXZ')
    frame.quaternion.multiply(yaw.setFromAxisAngle(roadNormal,-a.angle))
    cockpit.visible=!hood
    outerCabin.visible=hood!==2
    const dt=Math.min(.1,Math.max(0,a.time-prevTime))
    if(a.time<prevTime)Object.assign(spring,{pitch:0,roll:0,vPitch:0,vRoll:0})
    prevTime=a.time
    for(let t=0;t<dt;t+=1/120){
      const delta=Math.min(1/120,dt-t)
      spring.vPitch+=((a.pitch-spring.pitch)*135-15*spring.vPitch)*delta
      spring.vRoll+=((a.roll-spring.roll)*160-16*spring.vRoll)*delta
      spring.pitch+=spring.vPitch*delta
      spring.roll+=spring.vRoll*delta
    }
    body.rotation.z=spring.roll
    body.rotation.x=spring.pitch
    body.position.x=.4*sin(spring.roll)
    body.position.z=-.4*sin(spring.pitch)
    body.position.y=Math.min(.012,Math.max(0,1.41*Math.abs(spring.pitch)+.8*Math.abs(spring.roll)-.042))
    for(const animate of occupants)animate(a.boarding??1,a,hood)
    wreck(a)
    debris.update(a,dt)
    swingBonnet(a,dt)
    brake.visible=a.brake>.12||a.lock>.2
    light.color.set(brake.visible?0xff4e3d:0xff1224)
    for(const {hub,wheel,front} of wheels){
      const tangent=Math.tan(a.wheel)
      hub.rotation.y=front?-Math.atan(tangent/(1-hub.position.x*tangent/2.86)):0
      wheel.rotation.x=-a.wheels[front?'front':'rear'][hub.position.x<0?'left':'right']
    }
  }
}
const {sin,cos}=Math
