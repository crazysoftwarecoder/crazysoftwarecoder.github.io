import {halation,responseGLSL} from './halation.js?v=storm1'
import {entrance,exit} from './route.js'
import {air,motes,sunbeams,sunlightGLSL} from './air.js?v=storm1'
import * as T from './three.module.min.js'

// Build exposure from actual ground speed, including lateral drift.
function exposure(a){
  const kmh=Math.hypot(a.v,a.side)*3.6
  const excess=Math.max(0,kmh-60)
  // Fast onset followed by a longer ramp into motorway speeds.
  return .58*(1-Math.exp(-excess/13))+.42*Math.min(excess/100,1)
}
// Keep the road ahead clear. Suppress the shutter on nearby cockpit
// geometry, and taper it off towards the distant skyline in every view.
const roadsideGLSL=`
  float metres(float z){return .15/(1.-z*(1.-.15/770.));}
  // Stratify samples across the streak to avoid repeated fence posts.
  float noiseOffset(){
    return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  }
  float trailWeight(float d,float tap,float mode){
    float protect=mode>.5?smoothstep(2.3,3.4,tap):1.;
    return protect*(1.-.83*smoothstep(.34*d,1.65*d,abs(tap-d)));
  }
  float roadside(vec2 uv,float d,float mode,float aspect){
    float x=abs(uv.x-.5);
    // Reserve the middle 60% for the road and car at every aspect ratio.
    float band=clamp((x-.3)*5.,0.,1.);
    float weight=band*(1.55-.55*band)*(1.-smoothstep(54.,150.,d));
    if(mode<-.5)return weight*smoothstep(9.,14.,d);
    if(mode>.5)return weight*smoothstep(2.3,3.4,d);
    float car=(1.-smoothstep(.17,.235,x*aspect))*(1.-smoothstep(.56,.67,uv.y));
    return weight*(1.-car);
  }
`
// The camera pulls away from the selfie before the couple starts walking.
// Reject samples in front of the focus plane to avoid bleeding hair into sky.
function portraitFocus(a){
  if(a.photoTime>=3.28&&a.photoTime<4.18)return .85
  return a.boarding==null?0:1-T.MathUtils.smoothstep(a.boarding,-.92,-.63)
}
const portraitGLSL=`
  uniform float portrait;
  vec3 focusBackground(sampler2D source,sampler2D depths,vec2 uv,float d,vec3 color,float aspect){
    float radius=.006*portrait*smoothstep(2.55,8.,d);
    if(radius<.00035)return color;
    vec2 tap=vec2(1.,0.);
    vec3 sum=color;
    float count=1.;
    for(int i=1;i<=12;i++){
      tap=mat2(-.737,.676,-.676,-.737)*tap;
      vec2 q=uv+tap*sqrt(float(i)/12.)*radius*vec2(1./aspect,1.);
      float w=smoothstep(2.5,4.,metres(texture2D(depths,q).r));
      sum+=texture2D(source,q).rgb*w;
      count+=w;
    }
    return sum/count;
  }
`
// Mobile keeps the sun rays but skips the desktop fallback blur entirely.
// Leave the car, cockpit and central sightline in focus.
function edgeBlur(renderer,scene,camera,direct,motion,sun,mobile=false){
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),colorSpace:T.SRGBColorSpace,samples:mobile?0:Math.min(2,renderer.capabilities.maxSamples)})
  const dims=new T.Vector2(),post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const rays=sunbeams(renderer,camera,screen,sun,target,true)
  const lens=new T.ShaderMaterial({defines:{TRAIL_SAMPLES:mobile?0:18},
    uniforms:{...rays.params,portrait:{value:0},depthMap:{value:target.depthTexture},image:{value:target.texture},aspect:{value:1},speed:{value:0},mode:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      ${sunlightGLSL}
      ${roadsideGLSL}
      ${portraitGLSL}
      varying vec2 p;
      uniform float speed,mode,aspect;
      uniform sampler2D image,depthMap;
      void main(){
        float z=texture2D(depthMap,p).r;
        vec3 c=texture2D(image,p).rgb;
        if(portrait>0.)c=focusBackground(image,depthMap,p,metres(z),c,aspect);
        #if TRAIL_SAMPLES > 0
        vec2 radial=p-vec2(.5,.54);
        float d=metres(z);
        float weight=roadside(p,d,mode,aspect);
        vec2 v=radial*weight*speed*.41;
        if(weight>.015&&speed>0.){
          float total=1.;
          float jitter=noiseOffset();
          for(int i=1;i<=TRAIL_SAMPLES;i++){
            vec2 q=p-v*((float(i)-jitter)/float(TRAIL_SAMPLES));
            float sampleDepth=metres(texture2D(depthMap,q).r);
            float w=trailWeight(d,sampleDepth,mode);
            c+=texture2D(image,q).rgb*w;
            total+=w;
          }
          c/=total;
        }
        #endif
        gl_FragColor=vec4(c+sunlight(p,z),1.);
        #include <colorspace_fragment>
      }`,
    depthTest:false,depthWrite:false
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),lens))
  return (a,dt,hood,cost)=>{
    const strength=!mobile&&dt&&!motion.matches?exposure(a):0
    const light=rays.update()
    lens.uniforms.portrait.value=portraitFocus(a)
    if(!strength&&!light&&!lens.uniforms.portrait.value)return direct()
    renderer.getDrawingBufferSize(dims)
    target.setSize(dims.x,dims.y)
    lens.uniforms.speed.value=strength
    lens.uniforms.aspect.value=camera.aspect
    lens.uniforms.mode.value=a.rig?-1:Number(hood)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    rays.draw(light)
    renderer.setRenderTarget(null)
    renderer.render(post,screen)
  }
}

// Reproject the static world between frames. Car and hood are excluded
// in the depth mask via distance / screen bounds. Nearby moving surfaces
// should stay sharp while the scenery crosses the camera's field of view.
export function optics(renderer,scene,camera,mobile,sun,sky){
  const direct=()=>renderer.render(scene,camera)
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  if(!renderer.capabilities.isWebGL2)return direct
  if(mobile||!renderer.extensions.has('EXT_color_buffer_float'))return edgeBlur(renderer,scene,camera,direct,motion,sun,mobile)
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthTexture:depth,samples:Math.min(4,renderer.capabilities.maxSamples)
  })
  const dims=new T.Vector2(),prev=new T.Matrix4(),current=new T.Matrix4(),reproj=new T.Matrix4()
  const post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const rays=sunbeams(renderer,camera,screen,sun,target,false)
  // A cached world module can still call optics without passing the sky.
  sky??=scene.children.find(o=>o.material?.uniforms?.vapour).material.uniforms
  const dust=motes(scene,camera,sun,sky)
  const diffusion=halation(renderer,screen,target)
  const atmosphere=air(renderer,camera,screen,sun,target,sky)
  const lens=new T.ShaderMaterial({
    uniforms:{
      ...diffusion.uniforms,front:sky.front,dusk:sky.dusk,...rays.params,portrait:{value:0},meter:{value:atmosphere.exposure},scatter:{value:atmosphere.map},worldColor:{value:target.texture},depthMap:{value:depth},pixels:{value:dims},
      tapCount:{value:26},reprojection:{value:reproj},strength:{value:0},shutter:{value:0},cameraMode:{value:0}
    },
    vertexShader:`
      varying vec2 p;
      void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      ${sunlightGLSL}
      ${roadsideGLSL}
      ${portraitGLSL}
      ${responseGLSL}
      uniform sampler2D worldColor,depthMap,scatter,meter;
      uniform mat4 reprojection;
      uniform float strength,shutter,cameraMode,tapCount;
      uniform vec2 pixels;
      varying vec2 p;
      // Paired depth samples reduce occlusion on smooth planes.
      float contact(vec2 delta,float d){
        float a=metres(texture2D(depthMap,p+delta).r);
        float b=metres(texture2D(depthMap,p-delta).r);
        vec2 gap=vec2(d-a,d-b);
        vec2 occ=smoothstep(vec2(.035),vec2(.24),gap)*(1.-smoothstep(vec2(.36),vec2(1.6),gap));
        return (occ.x+occ.y)*smoothstep(.035,.28,gap.x+gap.y);
      }
      void main(){
        vec3 c=texture2D(worldColor,p).rgb;
        float z=texture2D(depthMap,p).r;
        float d=metres(z);
        if(portrait>0.)c=focusBackground(worldColor,depthMap,p,d,c,pixels.x/pixels.y);
        vec2 ndc=p*2.-1.;
        if(z<.99998){
          vec4 old=reprojection*vec4(ndc,2.*z-1.,1.);
          vec2 shift=(old.xy/old.w-ndc)*.5*shutter;
          // Maintain a visible radial trail even on high-refresh displays.
          // Reprojection contributes the actual cornering direction.
          shift=.52*shift-(p-vec2(.5,.54))*.4*strength;
          shift*=roadside(p,d,cameraMode,pixels.x/pixels.y);
          float reach=length(shift*pixels);
          shift*=min(1.,pixels.x*.23/max(reach,.001));
          if(reach>.65){
            vec3 trail=c;
            float sum=1.;
            float jitter=noiseOffset();
            for(int i=1;i<=26;i++){
              if(float(i)>tapCount)break;
              vec2 q=p+shift*((float(i)-jitter)/tapCount);
              float at=metres(texture2D(depthMap,q).r);
              float weight=trailWeight(d,at,cameraMode);
              trail+=texture2D(worldColor,q).rgb*weight;
              sum+=weight;
            }
            c=mix(c,trail/sum,smoothstep(.65,2.,reach));
          }
          if(d<54.){
            vec2 r=vec2(pixels.y/pixels.x,1.)*.124/max(3.,d);
            float ao=contact(r*vec2(.53,.22),d)+contact(r*vec2(-.26,.59),d)
                   +contact(r*vec2(.74,-.77),d)+contact(r*vec2(.74,.88),d);
            c*=1.-.093*ao*(1.-smoothstep(26.,54.,d));
          }
        }
        vec4 light=texture2D(scatter,p);
        float agreement=1.-smoothstep(.3,2.6,abs(light.a-log2(d)));
        c=(c+light.rgb*agreement)*texture2D(meter,vec2(.5)).r+sunlight(p,z);
        c=develop(c,p);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }
    `,
    depthWrite:false,depthTest:false
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),lens))
  // Keep the same linear target format under load. Switching to an sRGB
  // scene pass mid-drive would recompile the entire visible material set.
  const fullSamples=target.samples
  let valid=false,lastMode=false,slow=0,stable=0
  return (a,dt,hood,cost)=>{
    if(dt>0){
      slow=cost>29?slow+dt:Math.max(0,slow-2*dt)
      stable=cost<18.5?stable+dt:0
      if((slow>1.25&&target.samples)||(stable>9&&!target.samples&&fullSamples)){
        target.dispose()
        target.samples=slow>1.25?0:fullSamples
        slow=stable=0
        valid=false
      }
    }
    renderer.getDrawingBufferSize(dims)
    if(target.width!==dims.x||target.height!==dims.y){
      target.setSize(dims.x,dims.y)
      valid=false
    }
    dust.visible=(a.s<entrance-4||a.s>exit+7)&&!motion.matches&&a.boarding==null&&a.wreck==null
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    atmosphere.draw(dt,valid&&lastMode===hood&&dt>0&&dt<.09,cost)
    lens.uniforms.scatter.value=atmosphere.map
    lens.uniforms.meter.value=atmosphere.exposure
    diffusion.draw()
    rays.draw(rays.update()*sky.front.value.y)
    renderer.setRenderTarget(null)
    current.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    reproj.copy(current).invert().premultiply(prev)
    const enabled=valid&&lastMode===hood&&dt>.001&&dt<.06&&a.time>.15
    const strength=dt>0&&!motion.matches?exposure(a):0
    lens.uniforms.portrait.value=portraitFocus(a)
    lens.uniforms.tapCount.value=cost>22?14:26
    lens.uniforms.strength.value=strength
    lens.uniforms.shutter.value=enabled?Math.min(3.5,.026/dt)*strength:0
    lens.uniforms.cameraMode.value=a.rig?-1:Number(hood)
    prev.copy(current)
    valid=true
    lastMode=hood
    renderer.render(post,screen)
  }
}
