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
      const n=rand(),z=-112+q*207+fluff
      const x=side*(87+fluff),part=24-32*q+rand()*2
      const h=211+12*sin(PI*q)-53*q**4-33*front+fluff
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
      const width=(fly?.00024:j===0?.006:.0024)*(.8+rand()*.44)
      for(let k=0;k<=steps;k++){
        const t=k/steps,p=curve.getPoint(t),stretch=Math.max(0,(t-.39)/.61)
        const w=width*(1-t**3)*(mobile?1.45:1),angle=a*Math.min(1,t*2)+.32*sin(8*t+wave)
        const shade=(.12+.35*Math.min(1,t*3))*(.81+.19*sin(t*16+wave))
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
  // Staggered hairline and loose temple locks.
  for(const side of [-1,1])for(let i=0;i<(mobile?98:202);i++){
    const q=rand(),loose=i%6===0,phase=q*3+side
    const drift=rand()*6,root=23-19*q+rand()*7
    const offset=side>0?0:4
    const x=side*(76+drift-10*q),y=148+20*q+drift-offset
    const path=new T.CatmullRomCurve3([
      [root,y,-91],[root+side*21,y+13-6*q,-112+q*5],
      [x*.83,y-18,-99-q*12],[x,97+q*14,-77-23*q],
      [x+side*10,47,-76+21*sin(phase)],
      [x+side*5,-16,-60+32*sin(phase+1)],
      [x+side*(5+drift),-45-52*q,-54+30*sin(phase+3)]
    ].map(p=>new T.Vector3(...p).multiplyScalar(.001)))
    const hue=new T.Color(0x673a23).lerp(new T.Color(0xffda9c),rand()*.85)
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=path.getPoint(t)
      const w=(loose?.00017:.00076)*(1-t*t)
      const idx=positions.length/3,shade=.09+.39*Math.min(1,t*2.5)
      for(const e of [-1,1]){
        positions.push(p.x+w*e*sin(4*t),p.y+w*e*cos(4*t),p.z+w*e)
        colors.push(hue.r*shade,hue.g*shade,hue.b*shade)
        guides.push(Math.max(0,2*t-1),phase,.22,side)
        fibres.push(e,-.8)
      }
      if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
    }
  }
  // A loose, asymmetric sweep breaks up the part and frames the cheeks.
  for(const side of [-1,1])for(let j=0;j<(mobile?110:210);j++){
    const q=rand(),fly=j%4===0,phase=q*5+side
    const root=26+rand()*6-q*9,dx=(rand()-.5)*(fly?16:6)
    const sweep=side<0?1:0
    const x=side*(69+dx-13*q*sweep)
    const curve=new T.CatmullRomCurve3([
      [root,154+q*25,-94],[root+side*19,162+q*28,-116],
      [x*.68,139+q*39,-119+q*8+dx],
      [x,91+q*18,-96+dx],[x+side*12,57,-97-q*12+dx],
      [x+side*(11+8*sin(phase)),10,-83+dx],
      [x+side*4,-41,-110+dx+17*cos(phase)],
      [x+side*14,-65-63*q,-95+dx]
    ].map(p=>new T.Vector3(...p).multiplyScalar(.001)))
    const color=new T.Color(0x844c25).lerp(new T.Color(0xffe7b5),rand())
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=curve.getPoint(t),w=(fly?.00014:.00068)*(1-t*t)
      const idx=positions.length/3,shade=.14+.39*Math.min(1,t*2.5)
      for(const e of [-1,1]){
        positions.push(p.x+e*w*sin(t*5),p.y+e*w*cos(t*5),p.z+e*w*.2)
        colors.push(color.r*shade,color.g*shade,color.b*shade)
        guides.push(Math.max(0,2*t-1),phase,.26,side)
        fibres.push(e,-.6)
      }
      if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
    }
  }
    // A diagonal fall from the high side of the part, ending below the jaw.
  for(let j=0;j<(mobile?110:205);j++){
    const q=rand(),fly=j%4===0,noise=(rand()-.5)*(fly?21:8)
    const x=-52-30*q+noise
    const curve=new T.CatmullRomCurve3([
      [30+noise,150+q*24,-79],[25+noise,160+32*q,-111],
      [-7+noise,139+48*q,-123+noise],[-48-9*q,116+58*q,-126+noise],
      [x,95+23*q,-107+noise],[x-12,30,-104+noise+20*q],
      [x-3,-23,-88+noise-14*q],[x+8,-58-58*q,-112+noise]
    ].map(p=>new T.Vector3(...p).multiplyScalar(.001)))
    const tint=new T.Color(0x8e5932).lerp(new T.Color(0xffe0ab),.12+.84*rand())
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=curve.getPoint(t),w=(fly?.00015:.0011)*(1-t*t)
      const idx=positions.length/3,shade=(.10+.39*Math.min(1,t*2.1))*(.88+.12*sin(t*16+q*5))
      for(const e of [-1,1]){
        positions.push(p.x+e*w*sin(t*3),p.y+e*w*cos(t*3),p.z+e*w*.3)
        colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
        guides.push(Math.max(0,2*t-1),q*4,.24,-1)
        fibres.push(e,-.72)
      }
      if(k)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
    }
  }
  // Soft shadow beneath the part keeps pinholes closed when the wind lifts.
  const crown=new T.Mesh(new T.SphereGeometry(1,32,18),new T.MeshStandardMaterial({color:0x573721,roughness:.9}))
  crown.scale.set(.079,.073,.098)
  crown.position.set(0,.132,.003)
  head.add(crown)
  // Sink the roots into the scalp and vary the direction of fine hairs.
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],y=positions[i+1],z=positions[i+2]
    const root=Math.exp(-(((x-.022)/.017)**2+((y-.146)/.017)**2+((z+.108)/.024)**2))
    positions[i+2]+=.021*root
    const seed=Math.floor(i/(6*(steps+1)))
    const loose=seed%7===0?.0035:.00064
    positions[i]+=loose*sin(seed*37+y*48+z*22)
    positions[i+1]+=loose*cos(seed+y*38+z*51)
  }
  const g=new T.BufferGeometry()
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
      float ridge=edge*12.+strand.y;
      float resolved=1.-smoothstep(1.,4.,fwidth(ridge));
      float grain=sin(ridge)+.62*sin(ridge*1.73);
      diffuseColor.rgb*=.96-.22*edge*edge+.22*resolved*grain;
      diffuseColor.rgb+=vec3(1.,.69,.37)*clamp(strand.z,0.,.46)*(.81+.19*grain*resolved);
    `)
    shader.vertexShader='attribute vec2 fibre; varying vec3 strand; attribute vec4 guide; uniform vec3 flow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float t=guide.x, p=guide.y, len=guide.z;
      float air=flow.x, wave=flow.y-7.5*t;
      float rise=air*t;
      float bend=sin(wave+.48*sin(p))+ .52*sin(1.61*wave+p);
      transformed.x+=t*(flow.z*t+air*(.042*guide.w+.029*bend));
      transformed.y+=rise*(len-.009+.035*cos(p)+.032*sin(wave+p)+.018*cos(1.8*wave));
      transformed.y+=.066*sin(3.14159*t)*air;
      transformed.z+=rise*(len+.045+.019*cos(p+wave));
      // Directional sheen along a bent fibre, evaluated per vertex so
      // the highlight travels down each lock as it lifts in the wind.
      vec3 tangent=normalize(normalMatrix*vec3(.23*cos(p+t*10.),-1.+air,.28*sin(p+t*13.)+air));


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
  const strands=new T.Mesh(g,m)
  strands.frustumCulled=false
  head.add(strands)
  return (lift,time,drift)=>flow.set(lift,time,drift)
}
