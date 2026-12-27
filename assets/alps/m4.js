import {boarding} from './boarding.js'
import {passenger} from './passenger.js'
import {pane,surround} from './windscreen.js'
import {horizonGLSL} from './horizon.js'
import * as T from './three.module.min.js'

export function buildM4(scene,map,sky=null){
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
    const ridge=.58+.12*t
    const shoulder=Math.exp(-(((edge-ridge)/.067)**2))
    const channel=Math.exp(-(((edge-ridge+.131)/.091)**2))
    const press=.012*shoulder-.007*channel+.014*Math.exp(-((u**2)/.14))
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
  surface(hoodRows,lacquer)
  const intake=mat(0x121617,.55,.28)
  for(const side of [-1,1]){
    const inset=(u,z,y=.002)=>{
      const p=hoodShape(u*side,z)
      p[1]+=y
      return p
    }
    line(body,black,.0028,Array.from({length:15},(_,i)=>inset(.957-i*.002,-2.285+i*.102)))
    const vent=[[.046,.464],[.06,.496],[.315,.56],[.345,.54],[.333,.427],[.302,.408],[.065,.427],[.046,.464]]
    const rim=vent.map(([t,u])=>inset(u,-2.24+t,.005))
    line(body,intake,.004,rim)
    surface(Array.from({length:14},(_,i)=>{
      const t=i/13
      const z=-2.184+.266*t
      return [inset(.432-.015*t,z,.004),inset(.487+.061*t,z,.004)]
    }),black)
    for(let j=0;j<6;j++){
      const t=j/6,z=-2.17+t*.258
      line(body,intake,.005,[inset(.433-.015*t,z,.007),inset(.487+.061*t,z,.008)])
    }
  }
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
    box(door,trim,X(.79),.566,-.11,.116,.682,1.453)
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
    const headlight=[[-2.355,.422,.647],[-2.28,.497,.67],[-2.21,.552,.694],[-2.121,.63,.728],[-2.013,.748,.749]]
    const glassBand=headlight.map(([z,low,high])=>seam([[z,low],[z,(low+high)*.5],[z,high]]).map(([x,y,z])=>[x+side*.012,y,z]))
    surface(glassBand,trim)
    line(body,chrome,.009,glassBand.map(row=>[row[1][0]+side*.003,row[1][1],row[1][2]]))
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
    box(body,trim,X(.874),.161,0,.093,.084,2.04)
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
    line(door,trim,.029,[[X(.85),.91,-.63],[X(1),.951,-.69]])
    oval(door,paint,X(1.005),.995,-.69,.122,.074,.09)
    oval(door,trim,X(1.005),.995,-.638,.123,.071,.057)
    oval(door,chrome,X(1.005),.995,-.594,.102,.055,.015)
  }
  const windshield=surface(Array.from({length:17},(_,i)=>
    Array.from({length:33},(_,j)=>pane(j/16-1,i/16))),glass)
  cockpit.add(windshield)
  line(cockpit,trim,.032,surround())
  line(cockpit,rubber,.008,surround(.033))
  const outerCabin=group(body)
  body.userData.exterior=outerCabin
  box(outerCabin,trim,0,.95,.02,1.51,.08,1.69)
  const hair=mat(0x271d18,0,.87),skinTone=mat(0xa55f3c,0,.72)
  const driver=group(body,-.4,1.116,.174)
  // Cross-sections from chin to crown. The forehead faces -Z.
  const headRows=[
    [0,.041,.048,-.05],[.026,.065,.082,-.027],[.068,.084,.103,-.006],
    [.106,.09,.111,.001],[.142,.09,.11,.003],[.185,.08,.093,.008],
    [.211,.061,.083,.012],[.23,.034,.044,.014],[.237,.001,.001,.014]]
  const head=surface(headRows.map(([y,w,d,z])=>Array.from({length:21},(_,j)=>{
    const t=j*Math.PI/10
    return [w*cos(t),y,z+d*sin(t)]
  })),skinTone)
  driver.add(head)
  oval(driver,skinTone,0,.006,.016,.055,.085,.06)
  oval(driver,skinTone,0,.084,-.107,.016,.024,.021)
  line(driver,hair,.003,[[-.024,.05,-.108],[0,.048,-.111],[.024,.05,-.108]])
  // Taper short curls around the nape and temples, leaving the ears clear.
  const curls=surface(Array.from({length:13},(_,i)=>Array.from({length:41},(_,j)=>{
    const t=j*Math.PI/20
    const rim=.085-.825*sin(t)
    const phi=rim+(Math.PI/2-rim)*i/12
    const tuft=.0035*sin(13*t+i*3)+.0025*cos(17*t-i*1.4)
    const radial=cos(phi)
    return [(.102+tuft)*radial*cos(t),.126+(.126+tuft)*sin(phi),.011+(.122+tuft)*radial*sin(t)]
  })),hair)
  driver.add(curls)
  for(const sign of [-1,1]){
    oval(driver,skinTone,.091*sign,.091,.017,.014,.028,.018)
    line(driver,skinTone,.004,[[.1*sign,.072,.02],[.102*sign,.108,.027],[.099*sign,.115,.008]])
    oval(driver,trim,.043*sign,.111,-.1,.046,.024,.015).rotation.y=-sign*.39
    line(driver,trim,.004,[[0,.118,-.117],[.074*sign,.117,-.092],[.094*sign,.12,.011]])
  }
  const torso=[[.885,.17,.12],[.976,.207,.12],[1.062,.222,.139],[1.096,.201,.121],[1.118,.154,.096],[1.143,.079,.067]]
  const jacket=surface(torso.map(([y,w,d])=>Array.from({length:23},(_,i)=>{
    const t=i*Math.PI/11
    return [-.4+w*cos(t),y,.184+d*sin(t)]
  })),rubber)
  outerCabin.add(jacket)
  mesh(outerCabin,new T.TorusGeometry(.081,.02,6,20),rubber,-.4,1.136,.179).rotation.x=Math.PI/2
  for(const side of [-1,1]){
    oval(outerCabin,rubber,-.4+side*.173,1.044,.145,.065,.068,.087)
    line(outerCabin,rubber,.052,[[-.4+side*.17,1.051,.158],[-.4+side*.216,.982,.021],[-.4+side*.198,1.017,-.115],[-.4+side*.19,1.043,-.158]])
    line(outerCabin,trim,.003,[[-.4+side*.085,1.122,.14],[-.4+side*.17,1.111,.145],[-.4+side*.209,1.082,.084],[-.4+side*.236,1.017,-.078]])
    mesh(outerCabin,new T.TorusGeometry(.049,.006,5,13),trim,-.4+side*.192,1.039,-.15).rotation.x=.33
    line(outerCabin,trim,.038,[[-.4+side*.19,1.043,-.158],[-.4+side*.179,1.051,-.227]])
    oval(outerCabin,trim,-.4+side*.176,1.045,-.235,.039,.05,.047)
  }
  mesh(outerCabin,new T.TorusGeometry(.176,.019,7,38),trim,-.4,1.006,-.239).rotation.x=-.24
  box(outerCabin,trim,0,.985,-.486,.351,.161,.051)
  line(outerCabin,chrome,.004,[[-.173,1.057,-.452],[0,1.058,-.452],[.173,1.057,-.452]])
  box(cockpit,trim,0,1.302,-.408,.23,.082,.045)
  line(cockpit,trim,.018,[[0,1.332,-.408],[0,1.414,-.38]])
  // Rear fascia and diffuser
  // UV seams follow the spoiler lip, plate recess, bumper and valance.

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
    for(const x of [.193,.522])box(body,trim,x*side,.307,2.361,.019,.176,.154)
    box(body,trim,.371*side,.317,2.314,.375,.172,.17)
    box(body,black,.117*side,.288,2.364,.012,.129,.168)
    line(body,trim,.018,[[side*.165,.237,2.426],[side*.318,.225,2.434],[side*.479,.231,2.408],[side*.558,.264,2.388]])
    line(body,trim,.014,[[side*.708,.314,2.335],[side*.587,.436,2.409],[side*.426,.45,2.432],[side*.17,.453,2.453],[0,.453,2.455]])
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
  body.remove(cockpit,driver,brake,outerCabin)
  for(const node of [body,cockpit,driver,brake,outerCabin,...wheels.map(w=>w.wheel)])batch(node)
  body.add(cockpit,driver,brake,outerCabin)
  const {ride,mount,head:rider}=passenger(body)
  const occupants=doors.map((door,i)=>{
    const side=i?1:-1
    batch(door)
    const hinge=group(body,side*.85,0,-.84)
    door.position.copy(hinge.position).negate()
    hinge.add(door)
    const pose=boarding(body,side,i?rider:driver)
    return progress=>{
      const t=T.MathUtils.clamp((progress-i*.044)/.956,0,1)
      hinge.rotation.y=side*pose(t)
      if(i)mount.visible=t===1
      else outerCabin.visible=t===1
    }
  })
  frame.traverse(o=>{
    if(o.isMesh&&o.material.depthWrite&&o!==plane&&o!==windshield){o.castShadow=true;o.receiveShadow=true}
  })
  plane.position.y=.004
  const roadNormal=new T.Vector3(0,1,0)
  const yaw=new T.Quaternion()
  const spring={pitch:0,roll:0,vPitch:0,vRoll:0}
  let prevTime=0
  return function draw(a,p,h,grade,bank,hood=false){
    frame.position.copy(p)
    // Yaw around the local road normal so a drift on a bank keeps tire contact.
    frame.rotation.set(grade,-h,bank,'YXZ')
    frame.quaternion.multiply(yaw.setFromAxisAngle(roadNormal,-a.angle))
    cockpit.visible=!hood
    driver.visible=outerCabin.visible=hood!==2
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
    ride(a)
    driver.rotation.y=-.18*a.wheel-.075*a.yaw
    driver.rotation.z=-spring.roll*.64
    for(const animate of occupants)animate(a.boarding??1)
    outerCabin.visible&&=hood!==2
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
