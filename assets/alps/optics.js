import {air,sunbeams,sunlightGLSL} from './air.js'
import * as T from './three.module.min.js'

// Build exposure from actual ground speed, including lateral drift.
function exposure(a){
  const kmh=Math.hypot(a.v,a.side)*3.6
  return T.MathUtils.clamp((kmh-60)/45,0,1.35)
}
// Touch devices use a radial shutter, weighted toward the passing scenery.
// Leave the car, cockpit and central sightline in focus.
function edgeBlur(renderer,scene,camera,direct,motion,sun){
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),colorSpace:T.SRGBColorSpace,samples:Math.min(2,renderer.capabilities.maxSamples)})
  const dims=new T.Vector2(),post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const rays=sunbeams(renderer,camera,screen,sun,target,true)
  const lens=new T.ShaderMaterial({
    uniforms:{...rays.params,depthMap:{value:target.depthTexture},image:{value:target.texture},aspect:{value:1},speed:{value:0},mode:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      ${sunlightGLSL}
      varying vec2 p;
      uniform float speed,mode,aspect;
      uniform sampler2D image,depthMap;
      void main(){
        vec2 radial=p-vec2(.5,.54);
        float edge=smoothstep(.12,.52,length(radial*vec2(1.,.89)));
        float road=1.-smoothstep(.60,.94,p.y);
        float side=abs(radial.x);
        float protect=(1.-smoothstep(.20,.28,side*clamp(aspect,.9,1.9)))*(1.-smoothstep(.48,.61,p.y));
        if(mode>.5)protect=1.-smoothstep(mode>1.5?.53:.33,mode>1.5?.62:.45,p.y);
        float weight=edge*road*(1.-protect);
        vec2 v=radial*weight*speed*.048;
        vec3 c=texture2D(image,p).rgb;
        if(weight>.015&&speed>0.){
          for(int i=1;i<8;i++)c+=texture2D(image,p-v*(float(i)/7.)).rgb;
          c*=.125;
        }
        gl_FragColor=vec4(c+sunlight(p,texture2D(depthMap,p).r),1.);
        #include <colorspace_fragment>
      }`,
    depthTest:false,depthWrite:false
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),lens))
  return (a,dt,hood,cost)=>{
    const strength=dt&&!motion.matches?exposure(a):0
    const light=rays.update()
    if(!strength&&!light)return direct()
    renderer.getDrawingBufferSize(dims)
    target.setSize(dims.x,dims.y)
    lens.uniforms.speed.value=strength
    lens.uniforms.aspect.value=camera.aspect
    lens.uniforms.mode.value=Number(hood)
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
export function optics(renderer,scene,camera,mobile,sun){
  const direct=()=>renderer.render(scene,camera)
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  if(!renderer.capabilities.isWebGL2)return direct
  if(mobile||!renderer.extensions.has('EXT_color_buffer_float'))return edgeBlur(renderer,scene,camera,direct,motion,sun)
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthTexture:depth,samples:Math.min(4,renderer.capabilities.maxSamples)
  })
  const dims=new T.Vector2(),prev=new T.Matrix4(),current=new T.Matrix4(),reproj=new T.Matrix4()
  const post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const rays=sunbeams(renderer,camera,screen,sun,target,false)
  const atmosphere=air(renderer,camera,screen,sun,target)
  const lens=new T.ShaderMaterial({
    uniforms:{
      ...rays.params,scatter:{value:atmosphere.map},worldColor:{value:target.texture},depthMap:{value:depth},pixels:{value:dims},
      reprojection:{value:reproj},shutter:{value:0},cameraMode:{value:0}
    },
    vertexShader:`
      varying vec2 p;
      void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      ${sunlightGLSL}
      uniform sampler2D worldColor,depthMap,scatter;
      uniform mat4 reprojection;
      uniform float shutter,cameraMode;
      uniform vec2 pixels;
      varying vec2 p;
      float metres(float z){return .15/(1.-z*(1.-.15/770.));}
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
        vec2 ndc=p*2.-1.;
        if(z<.99998){
          vec4 old=reprojection*vec4(ndc,2.*z-1.,1.);
          vec2 shift=(old.xy/old.w-ndc)*.5*shutter;
          // Exclude the player's car. Static-world reprojection would smear
          // the body as if the camera drove through a parked vehicle.
          vec2 centered=vec2(ndc.x*pixels.x/pixels.y,ndc.y);
          float self=cameraMode>.5?1.-smoothstep(1.95,2.22,d):
            (1.-smoothstep(.435,.52,abs(centered.x)))*(1.-smoothstep(-.20,-.04,centered.y))
              *smoothstep(5.85,6.22,d)*(1.-smoothstep(11.5,12.6,d));
          shift*=1.-self;
          float reach=length(shift*pixels);
          shift*=min(1.,min(36.,pixels.y*.037)/max(reach,.001));
          if(reach>.65){
            vec3 trail=c;
            float sum=1.;
            for(int i=1;i<=9;i++){
              vec2 q=p+shift*(float(i)/9.);
              float at=metres(texture2D(depthMap,q).r);
              float weight=1.-smoothstep(d*.11,d*.35,abs(at-d));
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
        c+=light.rgb*agreement+sunlight(p,z);
        // Gentle film shoulder, preserving details in snow and chrome.
        c=max(c,vec3(0.));
        vec3 excess=max(c-.67,0.);
        c=min(c,vec3(.67))+excess/(1.+excess*3.);
        float lum=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(lum),c,.93);
        c*=mix(vec3(.982,1.,1.027),vec3(1.046,1.009,.96),smoothstep(.025,.46,lum));
        c*=1.04-.099*dot(ndc,ndc);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }
    `,
    depthWrite:false,depthTest:false
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),lens))
  const fallback=edgeBlur(renderer,scene,camera,direct,motion,sun)
  let valid=false,lastMode=false,slow=0,reduced=false
  return (a,dt,hood,cost)=>{
    if(reduced)return fallback(a,dt,hood,cost)
    if(cost>31&&dt>.029)slow++
    else slow=Math.max(0,slow-1)
    if(slow>45){reduced=true;target.dispose();atmosphere.dispose();valid=false;return fallback(a,dt,hood,cost)}
    renderer.getDrawingBufferSize(dims)
    if(target.width!==dims.x||target.height!==dims.y){
      target.setSize(dims.x,dims.y)
      valid=false
    }
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    atmosphere.draw()
    rays.draw(rays.update())
    renderer.setRenderTarget(null)
    current.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    reproj.copy(current).invert().premultiply(prev)
    const enabled=valid&&lastMode===hood&&dt>.001&&dt<.06&&a.time>.15
    lens.uniforms.shutter.value=enabled&&!motion.matches?Math.min(2.1,.026/dt)*exposure(a):0
    lens.uniforms.cameraMode.value=Number(hood)
    prev.copy(current)
    valid=true
    lastMode=hood
    renderer.render(post,screen)
  }
}
