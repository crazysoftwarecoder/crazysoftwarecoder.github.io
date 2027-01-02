import * as T from './three.module.min.js'

// March through the same moving shadow map as the road and sample the
// mountain cloud field in world space. Store log depth alongside radiance.
export function air(renderer,camera,screen,sun,source,sky){
  const target=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const volumes=[target(),target()],meters=[target(),target()]
  const quad=new T.PlaneGeometry(2,2)
  const vertexShader='varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const uniforms={
    depthMap:{value:source.depthTexture},source:{value:source.texture},lightDepth:{value:null},
    invProj:{value:camera.projectionMatrixInverse},view:{value:camera.matrixWorld},
    shadow:{value:sun.shadow.matrix},sunDir:{value:new T.Vector3()},sunColor:{value:sun.color},
    history:{value:null},priorVP:{value:new T.Matrix4()},priorEye:{value:new T.Vector3()},
    reuse:{value:0},jitter:{value:0},steps:{value:56},vapour:sky.vapour,seconds:sky.seconds,
    front:sky.front,framing:sky.framing,priorMeter:{value:null},elapsed:{value:0}
  }
  const pass=fragmentShader=>new T.Mesh(quad,new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,depthWrite:false,depthTest:false
  }))
  // Log-average metering avoids a single specular highlight pumping the lens.
  const meter=pass(`
    uniform sampler2D source,priorMeter;
    uniform float elapsed,reuse;
    void main(){
      float mean=0.;
      for(int i=0;i<48;i++){
        vec2 uv=vec2(fract(float(i)*.618034),.12+.76*(float(i)+.5)/48.);
        mean+=log2(.02+min(1.,dot(texture2D(source,uv).rgb,vec3(.21,.72,.07))));
      }
      float goal=clamp(pow(.175/exp2(mean/48.),.39),.79,1.36);
      float old=texture2D(priorMeter,vec2(.5)).r;
      float amount=reuse>0.?1.-exp(-elapsed*(goal<old?4.6:1.9)):1.;
      gl_FragColor=vec4(mix(old,goal,amount),0.,0.,1.);
    }`)
  const volume=pass(`
    #include <packing>
    uniform sampler2D depthMap,source,lightDepth,history;
    uniform highp sampler3D vapour;
    uniform mat4 invProj,view,shadow,priorVP;
    uniform vec3 sunDir,priorEye,sunColor;
    uniform float seconds,jitter,reuse,steps;
    uniform vec4 framing,front;
    varying vec2 p;
    void main(){
      float d=.15/(1.-texture2D(depthMap,p).r*(1.-.15/770.));
      vec3 ray=mat3(view)*(invProj*vec4(p*2.-1.,1.,1.)).xyz;
      float dist=min(52.,d*length(ray));
      ray=normalize(ray);
      vec3 eye=view[3].xyz;
      float stride=dist/steps;
      float noise=fract(jitter+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 pos=eye+ray*(noise*stride);
      vec3 q=(shadow*vec4(pos,1.)).xyz;
      vec3 delta=mat3(shadow)*ray*stride;
      float high=framing.w;
      float lit=0.,airMass=0.,density=0.;
      for(int i=0;i<64;i++){
        if(float(i)>=steps)break;
        if(i%4==0){
          vec3 cell=(pos+vec3(-seconds*.43,0.,seconds*.19))*vec3(.011,.039,.011);
          float cloud=smoothstep(.32,.83,texture(vapour,cell).r);
          float low=1.-smoothstep(1.,9.,pos.y);
          density=.24+cloud*(1.04+.69*low+.24*high);
        }
        vec2 edge=abs(q.xy-.5);
        float weight=1.-smoothstep(.406,.496,max(edge.x,edge.y));
        float z=unpackRGBAToDepth(texture2D(lightDepth,q.xy));
        float visible=step(q.z-.00014,z);
        lit+=mix(.14,visible,weight)*density;
        airMass+=density;
        q+=delta;
        pos+=stride*ray;
      }
      float mu=clamp(dot(ray,sunDir),-1.,1.);
      float phase=.51/pow(1.49-1.4*mu,1.5);
      vec3 tint=mix(sunColor*vec3(1.,.86,.66),vec3(.82,.91,1.),.77*high);
      vec3 fog=tint*(.021+.062*min(phase,5.))*lit*stride/48.*front.y;
      fog+=vec3(.36,.56,.84)*.021*airMass*stride/48.;
      fog+=vec3(.205,.31,.47)*front.x*airMass*stride*.0021*(1.-.83*front.w);
      // Reproject a point inside the visible air column, rejecting disocclusions.
      float logDepth=log2(d);
      vec4 clip=priorVP*vec4(eye+ray*(dist*.52),1.);
      vec2 uv=.5+.5*clip.xy/max(.001,clip.w);
      if(reuse>0.&&clip.w>0.&&all(lessThan(abs(uv-.5),vec2(.5)))){
        vec4 old=texture2D(history,uv);
        float valid=1.-smoothstep(.08,.42,abs(old.a-logDepth));
        float speed=length(eye-priorEye);
        float trust=.82*valid*exp(-speed*.36-6.*length(uv-p));
        fog=mix(fog,clamp(old.rgb,fog*.57-.005,fog*1.49+.005),trust);
      }
      gl_FragColor=vec4(fog,logDepth);
    }`)
  let index=0,phase=0,low=false
  return {
    draw(dt,valid,cost){
      const old=index
      index=1-index
      if(cost>24)low=true
      if(cost<19)low=false
      const divisor=low?4:3
      const w=Math.ceil(source.width/divisor),h=Math.ceil(source.height/divisor)
      uniforms.reuse.value=valid&&volumes[old].width===w&&volumes[old].height===h?1:0
      volumes[index].setSize(w,h)
      uniforms.steps.value=low?32:cost<18?64:48
      uniforms.jitter.value=phase=(phase+.618034)%1
      uniforms.lightDepth.value=sun.shadow.map.texture
      uniforms.sunDir.value.subVectors(sun.position,sun.target.position).normalize()
      uniforms.elapsed.value=dt
      uniforms.history.value=volumes[old].texture
      uniforms.priorMeter.value=meters[old].texture
      renderer.setRenderTarget(meters[index])
      renderer.render(meter,screen)
      renderer.setRenderTarget(volumes[index])
      renderer.render(volume,screen)
      uniforms.priorVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      uniforms.priorEye.value.copy(camera.position)
    },
    get map(){return volumes[index].texture},
    get exposure(){return meters[index].texture},
    dispose(){
      for(const target of [...meters,...volumes])target.dispose()
      quad.dispose();meter.material.dispose();volume.material.dispose()
    }
  }
}

// Project the directional light into the current lens. Integrate sky visibility
// towards the disc at reduced resolution, using the moving canopy's real depth.
export function sunbeams(renderer,camera,screen,sun,target,mobile){
  const beams=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const pass=new T.Scene(),axis=new T.Vector3(),origin=new T.Vector2()
  const uniforms={depthMap:{value:target.depthTexture},origin:{value:origin},aspect:{value:1}}
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 p;
      uniform sampler2D depthMap;
      uniform vec2 origin;
      uniform float aspect;
      float sky(vec2 uv){
        vec2 edge=abs(uv-.5);
        return step(.999995,texture2D(depthMap,uv).r)*(1.-smoothstep(.49,.51,max(edge.x,edge.y)));
      }
      void main(){
        vec2 delta=origin-p;
        vec2 scale=vec2(aspect,1.);
        float r=length(delta*scale);
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        float shafts=0.;
        const int count=${mobile?14:28};
        for(int i=0;i<count;i++){
          float t=(float(i)+noise)/float(count);
          shafts+=sky(p+delta*t)*(.55+.9*t);
        }
        shafts/=float(count);
        // A small aperture softens sunlight flashing between individual leaves.
        float lens=0.;
        for(int i=0;i<12;i++){
          float a=float(i)*2.39996;
          lens+=sky(origin+vec2(cos(a),sin(a))*sqrt(float(i)+.5)*.005/scale);
        }
        lens/=12.;
        float angle=atan(delta.y,delta.x*aspect+.000001);
        float spikes=pow(abs(cos(angle*5.+.33)),36.);
        float halo=.48/(1.+95.*r*r)+.17*exp(-4.*r);
        float glare=lens*(halo+spikes*.46*exp(-12.*r));
        float streak=exp(-abs(delta.y)*340.-abs(delta.x)*aspect*7.);
        float light=glare+.12*streak*lens+shafts*shafts*.27*exp(-2.7*r);
        ${mobile?'gl_FragColor=vec4(light,0.,0.,1.);':`
        vec2 axis=(origin-.5)*scale;
        vec2 pos=(p-.5)*scale;
        float ghost=.034*exp(-240.*dot(pos+.62*axis,pos+.62*axis))
          +.013*exp(-155.*dot(pos+1.15*axis,pos+1.15*axis));
        float blue=exp(-abs(delta.y)*245.-abs(delta.x)*aspect*3.8);
        gl_FragColor=vec4(glare*.82+shafts*shafts*.068*exp(-3.*r),
          lens*ghost,lens*.15*blue,1.);`}

      }`
  })
  pass.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  const warmth=new T.Color(1,.87,.69)
  const params={beamMap:{value:beams.texture},solar:{value:new T.Vector4()},tint:{value:new T.Color()}}
  return {params,
    update(){
      camera.updateMatrixWorld()
      axis.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
      if(axis.z>=-.1)return 0
      axis.applyMatrix4(camera.projectionMatrix)
      origin.set(.5+.5*axis.x,.5+.5*axis.y)
      const edge=Math.max(Math.abs(axis.x),Math.abs(axis.y))
      return 1-T.MathUtils.smoothstep(edge,.92,1.26)
    },
    draw(strength){
      params.solar.value.set(origin.x,origin.y,camera.aspect,strength)
      if(!strength)return
      params.tint.value.copy(sun.color).multiply(warmth)
      uniforms.aspect.value=camera.aspect
      const divisor=mobile?4:3
      beams.setSize(Math.ceil(target.width/divisor),Math.ceil(target.height/divisor))
      renderer.setRenderTarget(beams)
      renderer.render(pass,screen)
    }
  }
}

export const sunlightGLSL=`
  uniform sampler2D beamMap;
  uniform vec4 solar;
  uniform vec3 tint;
  vec3 sunlight(vec2 uv,float depth){
    if(solar.w<=0.)return vec3(0.);
    vec3 beam=texture2D(beamMap,uv).rgb;
    float b=beam.r;
    vec2 d=(uv-solar.xy)*vec2(solar.z,1.);
    float disc=(1.-smoothstep(.009,.013,length(d)))*step(.999995,depth);
    float nearMask=smoothstep(.935,.989,depth);
    return solar.w*(tint*b*nearMask+beam.g*vec3(.51,.92,.84)+beam.b*vec3(.44,.72,1.)+vec3(1.,.96,.86)*disc*2.);
  }
`
// Backlit pollen and ice crystals live in a wrapping world-space volume.
// Each vertex samples the moving shadow map, so shaded particles disappear.
export function motes(scene,camera,sun,sky){
  const geometry=new T.BufferGeometry()
  let seed=271
  const coords=Float32Array.from({length:3*1250},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
  geometry.setAttribute('position',new T.BufferAttribute(coords,3))
  const uniforms={seconds:sky.seconds,framing:sky.framing,shadow:{value:sun.shadow.matrix},
    lightDepth:{value:null},towards:{value:new T.Vector3()},scalePx:{value:1}}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      #include <packing>
      uniform mat4 shadow;
      uniform sampler2D lightDepth;
      uniform vec3 towards;
      uniform float seconds,scalePx;
      uniform vec4 framing;
      varying vec3 colorOut;
      void main(){
        float ice=framing.w;
        vec3 size=vec3(26.,13.,26.);
        vec3 drift=vec3(.5*seconds+.32*sin(seconds+position.y*40.),
          .17*sin(position.x*21.+seconds)-seconds*(.06+.68*ice),.22*seconds);
        vec3 offset=mod(position*size+drift-cameraPosition+.5*size,size)-.5*size;
        vec3 world=cameraPosition+offset;
        vec3 q=(shadow*vec4(world,1.)).xyz;
        float z=unpackRGBAToDepth(texture2D(lightDepth,q.xy));
        float illumination=smoothstep(-.0003,.0005,z-q.z);
        float dist=length(offset);
        float phase=pow(max(dot(towards,normalize(offset)),0.),5.);
        float fade=smoothstep(1.6,4.,dist)*(1.-smoothstep(9.,13.,dist));
        fade*=1.-smoothstep(4.,6.4,abs(offset.y));
        colorOut=mix(vec3(1.,.77,.36),vec3(.77,.88,1.),ice)
          *illumination*fade*(.022+phase*.83)*(.22+.78*position.x);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_PointSize=clamp(scalePx*(.009+.018*position.z)/max(dist,1.),1.,5.);
      }`,
    fragmentShader:`
      varying vec3 colorOut;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(colorOut,1.-smoothstep(.0,1.,dot(d,d)));
      }`
  })
  const points=new T.Points(geometry,material)
  points.frustumCulled=false
  points.layers.set(4)
  camera.layers.enable(4)
  points.onBeforeRender=renderer=>{
    uniforms.lightDepth.value=sun.shadow.map?.texture
    uniforms.towards.value.subVectors(sun.position,sun.target.position).normalize()
    uniforms.scalePx.value=renderer.domElement.height
  }
  scene.add(points)
  return points
}
