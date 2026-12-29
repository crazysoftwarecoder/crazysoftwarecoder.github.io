import * as T from './three.module.min.js'

// Each guide travels all the way from the part to a tapered end.
// Sibling cards share the bend, with fine loose fibres around the silhouette.
export function flowingHair(head){
  const positions=[],colors=[],guides=[],fibres=[],indices=[]
  let seed=719
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const {sin,cos,PI}=Math
  const mobile=matchMedia('(pointer:coarse)').matches
  const count=mobile?68:106,steps=mobile?24:36
  for(const side of [-1,1])for(let i=0;i<count;i++){
    const q=i/count,a=q*2.09-.56,front=Math.exp(-q*12)
    const phase=5*sin(15*q)+side
    const span=.26+.05*rand()-.08*front
    for(let j=0;j<(mobile?4:6);j++){
      const fly=j>=3,fluff=(rand()-.42)*(fly?21:6)
      const n=.22+.54*rand(),z=-96+q*192+fluff
      const x=side*(87+fluff),part=16-25*q+rand()*2
      const h=205+11*sin(PI*q)-53*q**4-22*front+fluff
      const wave=phase+.37*rand()
      const reach=side*(92+fluff+7*sin(wave))
      const curve=new T.CatmullRomCurve3([
        [part,h-4,z],[part+side*30*(1-q**5),h+6,z-5],[x*.83*(1-.85*q**5),h-14,z+2],
        [x*(1-.94*q**5),117,z+14],
        [reach*cos(a*.91),55,111*sin(a)-15*front],
        [reach*cos(a)+9*sin(wave),-8,125*sin(a)+11*cos(wave)],
        [reach*cos(a)+13*sin(wave+2),52-span*500,136*sin(a)+12*cos(wave+3)],
        [reach*cos(a)+19*sin(wave+4),120-span*1000,146*sin(a)+16*cos(wave+5)]
      ].map(p=>new T.Vector3(...p).multiplyScalar(.001)))
      const tint=new T.Color(0x764423).lerp(new T.Color(0xffdb99),.16+.75*n)
      const width=(fly?.00017:j===0?.0044:.0016)*(.8+rand()*.44)
      for(let k=0;k<=steps;k++){
        const t=k/steps,p=curve.getPoint(t),stretch=Math.max(0,(t-.39)/.61)
        const w=width*(1-t**3)*(mobile?1.45:1),angle=a*Math.min(1,t*2)+.32*sin(8*t+wave)
        const shade=(.125+.27*Math.min(1,t*3))*(.84+.16*sin(t*16+wave))
        const idx=positions.length/3
        for(const e of [-1,1]){
          positions.push(p.x-e*w*side*sin(angle),p.y+e*w*.29*cos(7*t),p.z+e*w*cos(angle))
          colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
          fibres.push(e,sin(a))
          guides.push(stretch,wave,span,side)
        }
        if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
      }
    }
  }
  // Sweep the front back from distributed follicles along the forehead.
  // Dimensions here are millimetres in the head's bind pose.
  const offset=1000*(head.getObjectByName('PassengerPortrait')?.position.y||0)
  // The game camera resolves fewer pixels per strand than the portrait studio.
  const inGame=head.isBone
  // Overlap the two side sections with locks that grow over the occiput.
  // Neighbours share wind phase at the nape so the centre stays covered.
  const rearCount=mobile?60:100
  const oldSeed=seed
  for(let i=0;i<rearCount;i++){
    const u=2*i/(rearCount-1)-1
    const phase=2.6*u+.45*sin(8*u)
    for(let j=0;j<(mobile?3:5);j++){
      const base=j===0
      const x=85*u+3*(rand()-.5)
      const lift=base?0:3+10*rand()
      const wave=phase+(base?0:rand()*.7)+.75*sin(11*u)
      const depth=lift-44*u*u
      const length=140+22*cos(10*u)+rand()*25
      const curve=new T.CatmullRomCurve3([
        [x*.28,192,23],[x*.58,201-27*u*u+lift*.6,58],
        [x*.85,171-14*u*u+lift*.82,99+depth],
        [x,110,120+depth],[x+8*sin(wave),55,121+depth+6*cos(wave)],
        [x+12*sin(wave+2),-12,129+depth+6*cos(wave+3)],
        [x+10*sin(wave+4),-79,143+depth+9*sin(wave)],
        [x+14*sin(wave+6),-length,148+depth+10*cos(wave)]
      ].map(v=>new T.Vector3(...v).multiplyScalar(.001)))
      const color=new T.Color(0x805130).lerp(new T.Color(0xffdb9e),base?.29:.12+rand()*.72)
      const radius=base?(mobile?.005:.0038):j===1?.0013:.00038
      for(let k=0;k<=steps;k++){
        const t=k/steps,p=curve.getPoint(t),idx=positions.length/3
        const w=radius*(1-t**5)
        const shade=(.1+.28*T.MathUtils.smoothstep(t,0,.55))*(.88+.12*cos(16*t+wave))
        for(const e of [-1,1]){
          positions.push(p.x+e*w,p.y,p.z-e*w*u)
          colors.push(color.r*shade,color.g*shade,color.b*shade)
          guides.push(Math.max(0,(t-.51)/.49),wave,base?.13:.245,u)
          fibres.push(e,1)
        }
        if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
      }
    }
  }
  // Blend the rear fan into the temple sections behind each ear.
  for(const side of [-1,1])for(let i=0;i<(mobile?36:67);i++){
    const u=i/(mobile?35:66),q=rand(),phase=4*u+.3*q
    const x=(86+4*q-7*u*u)*side
    const z=5+u*89
    const path=new T.CatmullRomCurve3([
      [side*12,192,z*.46],[side*52,193+7*q,z*.68],
      [x*.96,147+5*q,z*.8],[x,90,z*.91],
      [x+side*6,32,z+9*cos(phase)],[x+side*10*sin(phase),-31,z+13],
      [x+side*5,-88,z+15*sin(phase)],[x,-115-50*q,z+38]
    ].map(p=>new T.Vector3(...p).multiplyScalar(.001)))
    const tint=new T.Color(0x754729).lerp(new T.Color(0xffd89a),.18+.42*q)
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=path.getPoint(t),w=(mobile?.0036:.0021)*(1-t**4)
      const idx=positions.length/3,shade=.11+.23*T.MathUtils.smoothstep(t,0,.53)
      for(const e of [-1,1]){
        positions.push(p.x-e*w*u*side,p.y,p.z+e*w)
        colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
        guides.push(Math.max(0,2*t-1),phase,.245,side)
        fibres.push(e,u)
      }
      if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
    }
  }
  seed=oldSeed
  let split=0
  const locks=mobile?74:123
  for(let layer=0;layer<2;layer++){
    if(layer)split=indices.length
    for(let i=0;i<locks;i++){
      const u=(i+.5)/locks,side=u<.63?-1:1
      const sx=118*u-59,edge=Math.abs(sx/59)
      const phase=rand()*6.28
      const sweep=side<0?(sx+59)/75:(59-sx)/43
      const length=75+rand()*76-32*sweep
      const tone=rand()
      const spread=rand()*11
      for(let j=0;j<(layer?(mobile?4:8):3);j++){
        const x=sx+rand()*2-1
        const y=146-19*edge**3+2.2*sin(x*.13)+1.2*sin(x*.33)+
          (layer?rand()*12-5:rand()*8+8)
        const z=-103+.62*(y-142)+.005*x*x+11*edge**5
        const loose=layer&&j%4===0
        const short=loose&&rand()<.58
        const noise=(rand()-.5)*(loose?21:5)
        const lift=8+15*sweep+spread+noise
        const depth=z-5-12*sweep+noise*.45
        const outer=side*(72+spread*.72+noise+6*cos(phase))
        const bend=sin(phase)*11
        const fall=-74-21*sweep+noise+bend
        const path=new T.CatmullRomCurve3([
          [x,y+offset,z+6],
          [x+side*(1+rand()*5)-6*sweep,y+offset+lift*.36,z-4],
          [x+side*17-18*sweep,y+lift*.83,depth],
          [outer*.82,133+29*sweep+noise+bend,fall-8],
          [outer,88+noise,fall+12],
          [outer+side*(8+bend),34,fall+17+bend],
          [outer-side*bend,-16,fall-6],
          [outer+side*12,-length*.65,fall+10-bend],
          [outer+side*bend,-length,fall+30+bend]
        ].map(p=>new T.Vector3(...p).multiplyScalar(.001)))
        const tint=new T.Color(0x895736).lerp(new T.Color(0xffdfaa),.1+.49*tone+.4*rand())
        const radius=layer?(loose?.00015:.00031)*(inGame?1.9:1):.00115
        const end=short?.095+.24*rand():.78+.22*rand()
        const segments=Math.ceil(steps*end)
        const phase2=phase+rand()*.6
        for(let k=0;k<=segments;k++){
          const t=end*k/segments,p=path.getPoint(t)
          const width=radius*(1-(t/end)**3)*(.025+.975*T.MathUtils.smoothstep(t,0,.25))
          const shade=(.135+.32*T.MathUtils.smoothstep(t,.01,.46))*(.91+.09*cos(17*t+phase))
          const a=t*4.6+.35*sin(10*t+phase)
          const idx=positions.length/3
          for(const e of [-1,1]){
            positions.push(p.x+e*width*cos(a),p.y-e*width*sin(a)*side,p.z+e*width*.5)
            colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
            guides.push(Math.max(0,(t-.42)/.58),phase2,length*.001+.12,side)
            fibres.push(e,-.75)
          }
          if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
        }
      }
    }
  }

  // Wispy locks pulled sideways across the part and temples.
  for(let j=0;j<(mobile?175:390);j++){
    const q=rand(),side=j%5===0?1:-1
    const loose=j%4===0
    const jitter=(rand()-.5)*(loose?22:6)
    const start=15+rand()*15+6*q
    const height=149+42*q+jitter
    const x=side*(58+18*q+jitter)
    const depth=-114+7*q+jitter
    const curl=sin(q*16)*7+3*sin(q*26)
    const phase=rand()*3
    const curve=new T.CatmullRomCurve3([
      [start,148+q*22,-88],
      [start+side*13,height+6,-109+jitter],
      [side<0?-17:55,height-7,depth],
      [x,106+50*q+curl,depth+10],
      [x+side*(15+curl),61+12*q,depth+19],
      [x+side*10,12,depth+13+curl],
      [x+side*22,-45,depth+30],
      [x+side*(4+curl),-66-64*rand(),depth+13]
    ].map(v=>new T.Vector3(...v).multiplyScalar(.001)))
    const tint=new T.Color(0x895023).lerp(new T.Color(0xffdfac),rand())
    const radius=(loose?.00013:.00038)*(inGame?1.8:1)
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=curve.getPoint(t),w=radius*(1-t*t)
      const idx=positions.length/3,shade=.16+.38*T.MathUtils.smoothstep(t,.03,.55)
      for(const e of [-1,1]){
        positions.push(p.x+e*w*sin(t*4),p.y+e*w*cos(t*4),p.z+e*w*.28)
        colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
        fibres.push(e,-.74)
        guides.push(Math.max(0,2*t-1),phase,.23,side)
      }
      if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
    }
  }
  // Short, fine hairs at the temples grow back towards the ears.
  for(const side of [-1,1])for(let i=0;i<(mobile?72:145);i++){
    const q=rand(),x=side*(52+13*q+4*rand()),y=135-32*q+offset+rand()*8
    const z=-91+14*q+5*rand()
    const lift=6+rand()*17
    const tint=new T.Color(0x704121).lerp(new T.Color(0xf6c280),rand())
    for(let k=0;k<=10;k++){
      const t=k/10,idx=positions.length/3
      for(const e of [-1,1]){
        positions.push((x+side*(22*t+3*sin(4*t))+e*.18*(1-t))*.001,
          (y+lift*sin(3.6*t)+e*.18*(1-t))*.001,(z+35*t*t-9*sin(3*t))*.001)
        colors.push(tint.r*.21,tint.g*.21,tint.b*.21)
        guides.push(0,q,.02,side)
        fibres.push(e,-.8)
      }
      if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
    }
  }
  // Fine top coat follows long waves across the crown and sides.
  for(const side of [-1,1])for(let i=0;i<(mobile?138:380);i++){
    const q=rand(),front=Math.exp(-q*12),fly=i%7===0
    const spread=(rand()-.45)*(fly?23:9)
    const z=-98+q*184+spread
    const x=(91+spread)*side
    const phase=5*sin(15*q)+side+rand()*.84
    const h=211+10*sin(PI*q)-49*q**4-26*front+spread
    const a=q*2.08-.67,dx=side*(96+spread+7*sin(phase))*cos(a)
    const path=new T.CatmullRomCurve3([
      [16-25*q,h-17,z],[side*43,h+3,z-9],[x*.84,h-11,z-6],
      [x*(1-.74*q**5),128,z+4],[dx,58,124*sin(a)-11*front],
      [dx+14*sin(phase),-6,134*sin(a)+8*cos(phase)],
      [dx+17*sin(phase+2),-86,145*sin(a)+14*cos(phase+3)],
      [dx+18*sin(phase+4),-116-55*rand(),149*sin(a)+18*cos(phase+5)]
    ].map(p=>new T.Vector3(...p).multiplyScalar(.001)))
    const tint=new T.Color(0x633a21).lerp(new T.Color(0xffe1aa),rand())
    const radius=(fly?.00016:.00048)*(inGame?1.7:1)
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=path.getPoint(t),angle=a+.37*sin(t*9+phase)
      const w=radius*(1-t*t),idx=positions.length/3
      const shade=(.14+.32*T.MathUtils.smoothstep(t,.02,.39))*(.9+.1*sin(16*t+phase))
      for(const e of [-1,1]){
        positions.push(p.x-e*w*side*sin(angle),p.y+e*w*.48*cos(t*6),p.z+e*w*cos(angle))
        colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
        fibres.push(e,sin(a))
        guides.push(Math.max(0,(t-.39)/.61),phase,.275,side)
      }
      if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
    }
  }
  // Soft shadow beneath the part keeps pinholes closed when the wind lifts.
  const crown=new T.Mesh(new T.SphereGeometry(1,32,18),new T.MeshStandardMaterial({color:0x573721,roughness:.9}))
  crown.scale.set(.079,.073,.098)
  crown.position.set(0,.132,.003)
  head.add(crown)
  // Introduce low-amplitude bends shared by both edges of each ribbon.
  let ribbon=0,next=0
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],y=positions[i+1],z=positions[i+2]
    if(i===next){
      ribbon++
      next+=6
      while(next<positions.length && guides[next/3*4+1]===guides[i/3*4+1])next+=6
    }
    const loose=ribbon%7===0?.0035:.00064
    positions[i]+=loose*sin(ribbon*37+y*48+z*22)
    positions[i+1]+=loose*cos(ribbon+y*38+z*51)
  }
  // Use the actual local slope for the moving highlights.
  const slopes=new Float32Array(positions.length)
  let first=0
  for(let j=0;j<indices.length;j+=6){
    const i=indices[j],last=indices[j+5]
    if(!j||indices[j-1]!==i+1)first=i
    const end=indices[j+6]!==i+2
    for(let k=i;k<=(end?last:i+1);k++){
      const a=3*Math.max(first,k-2),b=3*Math.min(last,k+2)
      for(let axis=0;axis<3;axis++)slopes[3*k+axis]=positions[b+axis]-positions[a+axis]
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('slope',new T.BufferAttribute(slopes,3))
  for(const [name,values,n] of [['position',positions,3],['color',colors,3],['guide',guides,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(values,n))
  g.setAttribute('fibre',new T.Float32BufferAttribute(fibres,2))
  g.setIndex(indices)
  const flow=new T.Vector3()
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  m.onBeforeCompile=shader=>{
    shader.uniforms.flow={value:flow}
    shader.fragmentShader='varying vec3 strand;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // MSAA can extrapolate past the edges of subpixel ribbons.
      float edge=clamp(strand.x,-1.,1.);
      float ridge=edge*18.+strand.y;
      float resolved=1.-smoothstep(1.,4.,fwidth(ridge));
      float grain=sin(ridge)+.62*sin(ridge*1.73)+.28*cos(ridge*2.33);
      diffuseColor.rgb*=.96-.22*edge*edge+.34*resolved*grain;
      diffuseColor.rgb+=vec3(1.,.69,.37)*clamp(strand.z,0.,.46)*(.81+.19*grain*resolved);
    `)
    shader.vertexShader='attribute vec3 slope; attribute vec2 fibre; varying vec3 strand; attribute vec4 guide; uniform vec3 flow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float t=guide.x, p=guide.y, len=guide.z;
      // Short inner locks stay near the neck. The outer layers trail behind.
      float air=flow.x*mix(.22,1.,smoothstep(.13,.24,len));
      float drop=max(.088-position.y,0.);
      float flex=smoothstep(0.,.19,drop);
      float wave=flow.y-9.*drop+.38*sin(p);
      float bend=sin(wave)+.36*sin(1.61*wave+p);
      float angle=air*(.64+.095*bend)*smoothstep(0.,.245,drop);
      transformed.x+=flex*(flow.z*.65+air*(.012*guide.w+.009*bend));
      transformed.y+=drop*(1.-cos(angle))+.005*air*flex*cos(wave+p);
      transformed.z+=drop*sin(angle);
      vec3 direction=normalize(slope);
      direction.yz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*direction.yz;
      vec3 tangent=normalize(normalMatrix*direction);
      vec3 viewDir=normalize(-(modelViewMatrix*vec4(transformed,1.)).xyz);
      vec3 light=normalize(mat3(viewMatrix)*vec3(-.72,.68,-.47));
      vec3 halfway=normalize(viewDir+light);
      float alignment=dot(tangent,halfway)+.12;
      float sheen=exp(-19.*alignment*alignment);
      float facing=dot(normalMatrix*vec3(guide.w,.45,fibre.y),light);
      float lit=smoothstep(-.78,.94,facing);
      float scatter=pow(1.-abs(dot(tangent,viewDir)),2.);
      strand=vec3(fibre.x,p+t*2.,(.016+.15*sheen+.095*scatter)*lit*lit*smoothstep(.025,.24,t));
      vColor.rgb*=vec3(1.,.91,.79)*(.45+.55*lit+.19*sin(17.*t+p+air*bend));
      vColor.rgb+=vec3(.105,.066,.035)*sheen*(.23+lit)*smoothstep(0.,.15,t);
    `)
  }

  // Clamp the subpixel contrast in the low resolution pass.
  if(mobile){
    const attr=g.attributes.color
    for(let i=0;i<attr.count;i++){
      const y=g.attributes.position.getY(i)
      const mix=.56,base=.29-.18*T.MathUtils.smoothstep(y,.09,.2)
      attr.setXYZ(i,attr.getX(i)*mix+base*.44,attr.getY(i)*mix+base*.262,attr.getZ(i)*mix+base*.118)
    }
  }
  const wisps=m.clone()
  wisps.transparent=true
  wisps.opacity=inGame ? .62 : 1
  wisps.depthWrite=false
  wisps.forceSinglePass=true
  wisps.onBeforeCompile=shader=>{
    m.onBeforeCompile(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a*=.64*(1.-smoothstep(.08,1.,abs(edge)));
      #include <opaque_fragment>
    `)
  }
  g.addGroup(0,split,0)
  g.addGroup(split,indices.length-split,1)
  const strands=new T.Mesh(g,[m,wisps])
  strands.frustumCulled=false
  head.add(strands)
  return (lift,time,drift)=>flow.set(lift,time,drift)
}
