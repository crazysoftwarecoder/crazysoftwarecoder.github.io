import * as T from './three.module.min.js'

// One draw for the whole groom. Neighbouring filaments share a guide wave,
// but have different lengths, phases and taper. Coordinates are head-local.
export function flowingHair(head){
  const positions=[],colors=[],guides=[],fibres=[],indices=[]
  let seed=719
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const {sin,cos,PI}=Math
  const segments=22
  for(let lock=0;lock<65;lock++){
    const angle=(lock/64-.5)*4.72-.01
    const phase=random()*PI*2
    const length=.255+random()*.091-.03*sin(angle)
    const tone=random()
    const loose=lock%5===0
    for(let j=0;j<9;j++){
      const a=angle+(random()-.5)*.14
      const side=sin(a),back=cos(a)
      const radius=.087+random()*.012
      const depth=radius+.025
      const wave=.44*phase+1.1*sin(angle*4.)+.21*random()
      const len=length*(.76+.29*random())
      const flyaway=j===8||loose
      const width=flyaway?.00052:j<2?.00255:.00125
      const sway=flyaway?.018:.012
      const tint=new T.Color(0x653820).lerp(new T.Color(0xffdaa9),.12+.4*tone+.47*random())
      for(let k=0;k<=segments;k++){
        const t=k/segments,root=Math.min(1,t*4)
        const r=.10+.90*Math.sin(Math.min(1,t*7)*PI/2)
        const x=side*radius*r+t*(side*.021-.01)+root*sway*sin(wave+t*11)+side*.008*root*sin(t*9)
        const y=.235-.101*root**1.85-len*t
        const z=back*depth*r+.015+t*(back*.07+.012)+root*sway*cos(t*13+wave)
        const w=width*(1+.35*(1-root))*(1-t*t)*(.81+.18*cos(t*9+wave))
        const shade=(.026+.29*root*root)*(.86+.14*sin(t*19+phase))
        const i=positions.length/3
        for(const edge of [-1,1]){
          positions.push(x+w*edge*(.86+.14*back),y,z-w*edge*side)
          colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
          fibres.push(edge,back)
          guides.push(t,wave,len,side)
        }
        if(k)indices.push(i-2,i-1,i,i,i-1,i+1)
      }
    }
  }
  // Face-framing locks follow a shallow S curve ahead of the ears.
  for(const side of [-1,1])for(let j=0;j<74;j++){
    const phase=random()*2.8,depth=random()*.026
    const len=.23+.08*random()
    const width=.00045+.0018*random()
    const color=new T.Color(0x703c22).lerp(new T.Color(0xe5ba80),random())
    for(let k=0;k<=segments;k++){
      const t=k/segments
      const x=side*(.003+.088*(1-Math.exp(-t*6.))+.011*sin(t*9.+phase)-.005*t)
      const y=.198+.029*sin(6.5*t)-len*t
      const z=-.132+depth+.037*t+.032*t*cos(8*t+phase)
      const shade=(.072+.33*t)*(.84+.16*cos(12*t+phase))
      const i=positions.length/3
      for(const edge of [-1,1]){
        positions.push(x+edge*width*(1-t),y,z)
        colors.push(color.r*shade,color.g*shade,color.b*shade)
        guides.push(t,phase,len,side)
        fibres.push(edge,-.8)
      }
      if(k)indices.push(i-2,i-1,i,i,i-1,i+1)
    }
  }
  // A continuous dark underlayer keeps daylight from flashing between the
  // individual highlights at the part when the head turns.
  for(const side of [-1,1]){
    for(let j=0;j<=30;j++){
      const q=j/30, fringe=Math.exp(-q*12)
      const fullness=Math.sqrt(1-Math.pow((q-.5)*1.66,2))
      for(let k=0;k<=14;k++){
        const t=k/14,arc=1.75*t
        const y=.137+(.1*fullness-.014*fringe)*cos(arc)+.008*sin(arc*1.68)-.02*t*t
        const z=(-.132+.259*q)*(1-.13*t)+.012*t-.012*fringe*sin(arc)
        const i=positions.length/3
        positions.push(.008*(1-t)+side*((.093*fullness+.019*fringe)*sin(arc)+.009*t),y,z)
        const shade=.75+.24*cos(37.*q+arc)
        colors.push(.115*shade,.058*shade,.029*shade)
        guides.push(.095*t,1.2,.065,side)
        fibres.push(0,2+t)
        if(k&&j)indices.push(i-16,i-1,i,i-16,i,i-15)
      }
    }
  }
  // Sweep short, overlapping strands from an offset part over the scalp.
  // Their widths run along the part, perpendicular to the longer side locks.
  for(const side of [-1,1])for(let strand=0;strand<152;strand++){
    const q=(strand+random())/152
    const z0=-.131+.26*q
    const fullness=Math.sqrt(1-Math.pow((q-.5)*1.66,2))
    const fringe=Math.exp(-q*12)
    const height=.101*fullness+random()*.008-.014*fringe
    const reach=.093*fullness+random()*.009+.021*fringe
    const width=.0016+random()*.0021
    const hue=new T.Color(0x331f15).lerp(new T.Color(0xeeb780),.2+.74*random())
    const phase=random()*6.28
    const lift=.010+.008*random()-.010*fringe
    for(let k=0;k<=16;k++){
      const t=k/16,arc=1.83*t
      const part=.008*(1-t)-side*.003*(1-t)
      const x=part+side*(reach*sin(arc)+.011*t)
      const y=.137+height*cos(arc)+lift*sin(arc*1.68)-.02*t*t
      const z=z0*(1-.13*t)+.004*sin(phase+t*4)+.012*t-.012*fringe*sin(arc)
      const tone=(.083+.24*sin(2.69*t))*(.84+.16*cos(phase+t*6))
      const i=positions.length/3
      for(const edge of [-1,1]){
        const spread=width*(1-t*t)*edge
        positions.push(x,y-spread*(q-.5)*2,z+spread)
        colors.push(hue.r*tone,hue.g*tone,hue.b*tone)
        guides.push(.095*t,phase,.065,side)
        fibres.push(edge,2+t)
      }
      if(k)indices.push(i-2,i-1,i,i,i-1,i+1)
    }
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
      bool swept=fibre.y>1.5;
      float arc=(fibre.y-2.)*1.83;
      if(swept)tangent=normalize(normalMatrix*vec3(guide.w*cos(arc),-sin(arc),.09));
      vec3 viewDir=normalize(-(modelViewMatrix*vec4(transformed,1.)).xyz);
      vec3 light=normalize(mat3(viewMatrix)*vec3(-.72,.68,-.47));
      vec3 halfway=normalize(viewDir+light);
      float alignment=dot(tangent,halfway)+.12;
      float sheen=exp(-19.*alignment*alignment);
      float facing=dot(normalMatrix*vec3(guide.w,.45,fibre.y),light);
      if(swept)facing=dot(normalMatrix*vec3(guide.w*sin(arc),cos(arc),-.22),light);
      float lit=smoothstep(-.78,.94,facing);
      float scatter=pow(1.-abs(dot(tangent,viewDir)),2.);
      strand=vec3(fibre.x,p+t*2.,(.016+.15*sheen+.095*scatter)*lit*lit*smoothstep(.025,.24,t));
      vColor.rgb*=vec3(1.,.91,.79)*(.45+.55*lit+.19*sin(17.*t+p+air*bend));
      if(swept)strand.z=.145*sheen*lit;
      vColor.rgb+=vec3(.105,.066,.035)*sheen*(.23+lit)*smoothstep(0.,.15,t);
    `)
  }
  const strands=new T.Mesh(g,m)
  strands.frustumCulled=false
  head.add(strands)
  return (lift,time,drift)=>flow.set(lift,time,drift)
}
