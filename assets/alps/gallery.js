import * as T from './three.module.min.js'

// The snow shed follows arc length rather than a chord through the bend.
// Shared station values keep the lights, sound and dry road in registration.
import {entrance,exit,bay,bays} from './route.js'
export function gallery(scene,point,stone,powder){
  const root=new T.Group()
  scene.add(root)
  // Local (station, lateral offset, height) is continuous across separate
  // pours. Light from the open side falls off under the slab and behind piers.
  function illuminate(material){
    material.onBeforeCompile=shader=>{
      shader.uniforms.grain={value:stone}
      shader.vertexShader='attribute vec3 survey; varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        localPos=survey;`)
      shader.fragmentShader='uniform sampler2D grain; varying vec3 localPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float x=localPos.y,y=localPos.z;
        float s=localPos.x;
        float inside=smoothstep(-.43,2.,min(s,${bay*bays}.-s));
        float arch=abs(mod(s,${bay}.)-${bay/2}.);
        float windowLight=smoothstep(-4.8,5.,x)*(1.-smoothstep(2.2,4.,arch));
        float seams=smoothstep(.0,.036,abs(fract(s*.5+.5)-.5));
        float shelter=1.-smoothstep(4.9,5.6,y);
        float stains=texture2D(grain,vec2(s*.25+x*.16,y*.18)).g;
        float base=texture2D(grain,vec2((s+x)*.08,y*.071)).r;
        vec3 color=outgoingLight;
        float grit=texture2D(grain,vec2((s+x)*.57,y*.86+x*.2)).g;
        float verticalJoint=abs(fract(.25*s+.25*x+.5)-.5);
        float formwork=min(verticalJoint,abs(fract(.68*y+.5)-.5));
        float streak=texture2D(grain,vec2((s+x)*.42,.018*y)).r;
        float weathering=smoothstep(3.6,5.6,y+2.*streak)*smoothstep(.19,.44,streak+grit*.47);
        float under=1.-smoothstep(5.6,6.,y);
        vec3 sky=vec3(.47,.65,.94)*(.018+.245*windowLight);
        vec3 warmth=vec3(.44,.21,.073)*exp(-.183*dot(vec3(arch,x+2.87,y-5.44),vec3(arch,x+2.87,y-5.44)));
        color+=inside*under*(sky+warmth)*(.67+.33*shelter);
        color+=vec3(.105,.104,.096)*(1.-inside);
        color*=.7+.92*grit+.48*streak;
        color*=1.-.39*weathering;
        color*=.78+.22*smoothstep(0.,.016,formwork);
        color*=mix(.75,1.,seams)*clamp(.68+1.35*stains+.48*base,.66,1.28);
        // Scuppers leave dark streaks below the transverse beams.
        float drain=exp(-7.*abs(4.-arch-.52+.16*stains));
        color*=1.-inside*(.28*drain+.17*smoothstep(3.46,3.97,arch))*(.55+.45*stains);
        color*=.52+.48*smoothstep(.15,1.15,y+base*.3);
        outgoingLight=color;
        #include <opaque_fragment>`)
    }
  }
  function batch(material,shadow=true){
    const positions=[],survey=[],uv=[],colors=[],indices=[]
    function quad(a,b,c,d,color,scale=3.5){
      const base=positions.length/3
      const vertices=[a,b,c,d].map(([s,x,y])=>point(s,x,y))
      const tint=new T.Color(color)
      const axis=b.map((v,i)=>Math.abs(v-a[i]))
      const horizontal=axis.indexOf(Math.max(...axis))
      const vertical=horizontal===2?0:Math.abs(c[2]-b[2])>.01?2:1-horizontal
      for(const [i,v] of [a,b,c,d].entries()){
        survey.push(v[0]-entrance,v[1],v[2])
        positions.push(...vertices[i].toArray())
        colors.push(tint.r,tint.g,tint.b)
        uv.push(v[horizontal]/scale,v[vertical]/scale)
      }
      indices.push(base,base+1,base+2,base,base+2,base+3)
    }
    function block(s,e,x,u,y,v,color){
      quad([s,x,y],[s,u,y],[s,u,v],[s,x,v],color)
      quad([e,u,y],[e,x,y],[e,x,v],[e,u,v],color)
      quad([s,u,y],[e,u,y],[e,u,v],[s,u,v],color)
      quad([e,x,y],[s,x,y],[s,x,v],[e,x,v],color)
      quad([s,x,v],[s,u,v],[e,u,v],[e,x,v],color)
      quad([e,x,y],[e,u,y],[s,u,y],[s,x,y],color)
    }
    function bake(){
      const geo=new T.BufferGeometry()
      for(const [name,values,size] of [['position',positions,3],['uv',uv,2],['color',colors,3]])
        geo.setAttribute(name,new T.Float32BufferAttribute(values,size))
      if(shadow&&material.map!==powder){
        geo.setAttribute('survey',new T.Float32BufferAttribute(survey,3))
        illuminate(material)
      }
      geo.setIndex(indices)
      geo.computeVertexNormals()
      material.vertexColors=true
      material.side=T.DoubleSide
      const mesh=new T.Mesh(geo,material)
      mesh.layers.enable(3)
      mesh.receiveShadow=mesh.castShadow=shadow
      root.add(mesh)
    }
    return {quad,block,bake}
  }
  const shell=batch(new T.MeshStandardMaterial({map:stone,roughness:.92}))
  const concrete=batch(new T.MeshStandardMaterial({roughness:.83}))
  const snow=batch(new T.MeshStandardMaterial({map:powder,roughness:.97}))
  const lamps=batch(new T.MeshBasicMaterial({color:new T.Color(3.8,3.2,2.4)}),false)
  for(let i=0;i<bays;i++){
    const s=entrance+i*bay,e=s+bay
    for(let j=0;j<4;j++){
      const a=s+2*j,b=a+2
      shell.block(a,b,-5.94,-4.62,-.4,5.8,0xc1bec0)
      concrete.block(a,b,-4.62,-4.55,.02,.82,0x4c5053)
      concrete.block(a,b,-4.62,-4.54,.82,.92,0xb4ac97)
      concrete.block(a,b,-5.82,5.73,5.52,6.23,0x4a4849)
      snow.block(a,b,-5.83,5.76,6.23,6.59+.085*Math.sin(a),0xe7eff9)
      concrete.block(a,b,-4.48,-4.33,3.82,3.96,0x382f2a)
      concrete.block(a,b,-4.48,-4.35,3.58,3.68,0x413834)
      concrete.block(a,b,3.83,3.95,5.34,5.55,0x383835)
      concrete.block(a,b,-2.93,-2.81,5.39,5.55,0x373938)
    }
    // The clear opening is 6.98 m wide. A shallow elliptical arch leaves
    // the driver a view across the exposed side while concealing the slab.
    for(let j=0;j<14;j++){
      const at=(k,x,top=false)=>{
        const t=Math.PI*k/14
        return [s+4-3.49*Math.cos(t),x,top?5.58:3.28+1.88*Math.sin(t)]
      }
      for(const x of [4.69,5.53])shell.quad(at(j,x),at(j+1,x),at(j+1,x,true),at(j,x,true),0xe6dfd4)
      shell.quad(at(j,4.69),at(j+1,4.69),at(j+1,5.53),at(j,5.53),0xb9b9b4)
    }
    concrete.block(s+3,s+5,-2.99,-2.75,5.31,5.42,0x2b302e)
    lamps.block(s+3.09,s+4.91,-2.959,-2.78,5.28,5.32,0xffdd91)
  }
  for(let i=0;i<=bays;i++){
    const s=entrance+i*bay
    shell.block(s-.52,s+.52,4.69,5.53,-.57,5.66,0xd1cec4)
    shell.block(s-.66,s+.66,4.59,5.64,2.99,3.27,0xe6dac4)
    concrete.block(s-.27,s+.27,-4.62,4.72,5.08,5.56,0x6a6765)
    concrete.block(s-.33,s+.33,-4.64,-4.41,.1,5.17,0x646062)
    concrete.block(s-.27,s+.27,4.49,4.69,.86,1.68,0x3c3a37)
    lamps.block(s-.122,s+.122,4.44,4.71,1.24,1.39,0xff9439)
    lamps.block(s-.122,s+.122,-4.45,-4.36,1.24,1.39,0xffb94e)
  }
  for(const s of [entrance,exit]){
    shell.block(s-.57,s+.57,-5.96,-4.42,-.34,6.44,0xd4cdba)
    shell.block(s-.57,s+.57,-4.46,5.65,4.94,6.44,0xe6dfd3)
    snow.block(s-.65,s+.65,-6,5.74,6.4,6.7,0xf5f6fc)
    concrete.block(s-.61,s+.61,-4.47,4.68,4.86,5,0x2b2a27)
    for(let j=0;j<23;j++)lamps.block(s-.62,s+.62,-4.45+j*.4,-4.24+j*.4,4.85,5.01,0xe7af39)
  }
  // Black-edged portal sign on the approach. Lettering is baked once.
  const sign=document.createElement('canvas')
  sign.width=1024;sign.height=200
  const g=sign.getContext('2d')
  g.fillStyle='#162733';g.fillRect(0,0,1024,200)
  g.strokeStyle=g.fillStyle='#f1ead6';g.lineWidth=6;g.strokeRect(11,11,1002,178)
  g.textAlign='center';g.font='bold 95px Arial'
  g.fillText('Alpengalerie   ·   120 m',512,134,950)
  const tex=new T.CanvasTexture(sign)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  const plaque=new T.Mesh(new T.PlaneGeometry(5.22,1.02),new T.MeshBasicMaterial({map:tex}))
  plaque.position.copy(point(entrance-.71,0,5.74))
  plaque.lookAt(point(entrance-4,0,5.74))
  root.add(plaque)
  for(const b of [shell,concrete,snow,lamps])b.bake()
  return s=>{root.visible=s>entrance-502&&s<exit+85}
}
