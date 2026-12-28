import * as T from './three.module.min.js'

// One draw for the whole groom. Neighbouring filaments share a guide wave,
// but have different lengths, phases and taper. Coordinates are head-local.
export function flowingHair(head){
  const positions=[],colors=[],guides=[],indices=[]
  let seed=719
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const {sin,cos,PI}=Math
  const segments=22
  for(let lock=0;lock<65;lock++){
    const angle=(lock/64-.5)*4.94+.095
    const phase=random()*PI*2
    const length=.31+random()*.124-.055*sin(angle)
    const tone=random()
    const loose=lock%5===0
    for(let j=0;j<9;j++){
      const a=angle+(random()-.5)*.14
      const side=sin(a),back=cos(a)
      const radius=.093+random()*.018
      const depth=radius+.023
      const wave=phase+.38*random()
      const len=length*(.76+.29*random())
      const flyaway=j===8||loose
      const width=flyaway?.0008:j<2?.005:.0022
      const sway=flyaway?.021:.015
      const tint=new T.Color(0x653820).lerp(new T.Color(0xffd697),.12+.4*tone+.47*random())
      for(let k=0;k<=segments;k++){
        const t=k/segments,root=Math.min(1,t*4)
        const r=.10+.90*Math.sin(Math.min(1,t*7)*PI/2)
        const x=side*radius*r+t*(side*.037-.017)+root*sway*sin(wave+t*10)
        const y=.241-.107*root**1.85-len*t
        const z=back*depth*r+.015+t*(back*.07+.012)+root*sway*cos(t*13+wave)
        const w=width*(1+.63*(1-root))*(1-t*t)*(.81+.18*cos(t*9+wave))
        const shade=(.14+.49*root)*(.86+.14*sin(t*19+phase))
        const i=positions.length/3
        for(const edge of [-1,1]){
          positions.push(x+w*edge*(.86+.14*back),y,z-w*edge*side)
          colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
          guides.push(t,wave,len,side)
        }
        if(k)indices.push(i-2,i-1,i,i,i-1,i+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,values,n] of [['position',positions,3],['color',colors,3],['guide',guides,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(values,n))
  g.setIndex(indices)
  const flow=new T.Vector3()
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  m.onBeforeCompile=shader=>{
    shader.uniforms.flow={value:flow}
    shader.vertexShader='attribute vec4 guide; uniform vec3 flow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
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
      float facing=dot(normalMatrix*vec3(guide.w,.45,cos(guide.w*2.)),light);
      float lit=smoothstep(-.58,.9,facing);
      vColor.rgb*=vec3(1.,.91,.79)*(.45+.55*lit+.19*sin(17.*t+p+air*bend));
      vColor.rgb+=vec3(.15,.092,.048)*sheen*(.23+lit)*smoothstep(0.,.15,t);
    `)
  }
  const strands=new T.Mesh(g,m)
  strands.frustumCulled=false
  head.add(strands)
  return (lift,time,drift)=>flow.set(lift,time,drift)
}
