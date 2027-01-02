import {lengthM} from './physics.js?v=sprint1'
import {lakeGrid,waterUniforms} from './waves.js'
import {horizonGLSL} from './horizon.js'
import * as T from './three.module.min.js'

// Index the bank by world Z, independent of camera movement. The centreline
// never doubles back. Interpolate manually to avoid float filtering extensions.
function shoreline(point){
  const n=4096
  const data=new Float32Array(n)
  let a=point(-70,12.7),b=point(-69,12.7),s=-69
  for(let i=0;i<n;i++){
    const z=50-2*i
    while(b.z>z&&s<lengthM+450){a=b;b=point(++s,12.7)}
    data[i]=T.MathUtils.lerp(a.x,b.x,T.MathUtils.clamp((a.z-z)/(a.z-b.z),0,1))
  }
  const tex=new T.DataTexture(data,n,1,T.RedFormat,T.FloatType)
  tex.needsUpdate=true
  return tex
}

// The water plane stays at a fixed geographic height on both shores.
// Render just the shoreline objects from below to catch their moving reflections.
export function alpineLake(renderer,scene,panorama,mobile,point,island,wakes){
  mobile ||= !island // Older cached callers lack the island transform.
  const target=new T.WebGLRenderTarget(512,288,{depthBuffer:true})
  const mirror=new T.PerspectiveCamera()
  const horizon=-3.6
  island?.updateMatrixWorld()
  const material=new T.ShaderMaterial({
    uniforms:{
      ...waterUniforms(),
      ...(mobile?{}:{
        dusk:panorama.dusk,wakes:{value:wakes},direction:panorama.direction,coast:{value:shoreline(point)},
        islandLocal:{value:island.matrixWorld.clone().invert()}
      }),
      sky:panorama.lake,framing:panorama.framing,t:{value:0},mirrorMap:{value:target.texture},
      mirrorVP:{value:new T.Matrix4()},reflectionWeight:{value:0}
    },
    vertexShader:`
      varying vec3 pos;
      varying vec4 projected;
      uniform mat4 mirrorVP;
      uniform vec4 swell[6];
      uniform float t;
      varying vec3 wave;
      void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        wave=vec3(0.);
        for(int i=0;i<6;i++){
          vec4 w=swell[i];
          float a=dot(w.xy,pos.xz)-w.w*t;
          wave+=w.z*vec3(w.x*cos(a),sin(a),w.y*cos(a));
        }
        wave*=1.-smoothstep(38.,122.,distance(pos,cameraPosition));
        pos.y+=wave.y;
        projected=mirrorVP*vec4(pos,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 pos;
      varying vec4 projected;
      uniform float t,reflectionWeight;
      uniform sampler2D sky,mirrorMap;
      ${horizonGLSL}

      uniform sampler2D chop;
      uniform vec3 direction;
      uniform float dusk;
      uniform mat4 islandLocal;
      uniform sampler2D coast;
      uniform vec4 wakes[3];
      varying vec3 wave;
      vec3 ripples(vec2 coord){
        return texture2D(chop,coord).xyz-vec3(.502);
      }
      void main(){
        vec3 v=normalize(pos-cameraPosition);
        float dist=distance(pos,cameraPosition);
        vec2 p=pos.xz;
        // Different directions and phase velocities break up repeating crests.
        mat2 turn=mat2(.8,-.6,.6,.8);
        vec3 wind=ripples(p*.0027-vec2(.005,.001)*t);
        vec3 a=ripples((p+wind.xy*1.4-vec2(1.42,-.48)*t)/22.7);
        vec3 b=ripples((turn*p+a.xy*.19-vec2(.88,.17)*t)/9.3);
        vec3 cros=ripples((p.yx+wind.xy*.37-vec2(.24,.56)*t)/3.74);
        vec2 chopSlope=a.xy*.185+(b.xy*turn)*.143+cros.yx*.107;
        float strength=clamp(.92+1.18*wind.z,.54,1.4);
        vec2 noise=-wave.xz*.61-chopSlope*strength;
        noise-=wind.xy*.05*smoothstep(36.,112.,dist);
        ${mobile?'':`
        float froth=0.;
        // Each short wake is defined in boat space so its ripples travel
        // with the stern and the sun catches the disturbed wave normals.
        for(int i=0;i<3;i++){
          vec4 boat=wakes[i];
          vec2 delta=p-boat.xy;
          float aft=-dot(delta,boat.zw);
          if(aft>.4&&aft<18.){
            vec2 axis=vec2(-boat.w,boat.z);
            float across=dot(delta,axis);
            float edge=abs(across)-(.58+.28*aft)+.22*b.y;
            float f=(1.-smoothstep(1.,18.,aft))*smoothstep(.4,2.4,aft);
            float wavefront=sin(10.*edge-2.4*t);
            float wake=f*(1.-smoothstep(.05,1.16,abs(edge)));
            noise+=axis*wavefront*wake*.079;
            froth+=wake*(.13+.11*wavefront+.13*a.z);
          }
        }
        float index=clamp((50.-p.y)*.5,0.,4094.);
        float col=(floor(index)+.5)/4096.;
        float bank=mix(texture2D(coast,vec2(col,.5)).r,texture2D(coast,vec2(col+1./4096.,.5)).r,fract(index));
        vec2 local=(islandLocal*vec4(pos,1.)).xz;
        float beach=min(p.x-bank,17.*(length(local/vec2(15.,23.))-1.));
        float depth=smoothstep(0.,24.,beach+3.*wind.x);
        noise*=mix(.33,.73,depth)*mix(1.,.48,smoothstep(48.,228.,dist));
        `}
        vec3 normal=normalize(vec3(noise.x,1.,noise.y));
        vec3 reflected=reflect(v,normal);
        float fresnel=.045+.955*pow(1.-clamp(dot(normal,-v),0.,1.),4.);
        vec2 uv=horizonUV(reflected);
        vec3 mountains=texture2D(sky,uv).rgb;
        float crest=wave.y+a.z*.053+b.z*.031;
        vec3 body=mix(vec3(.012,.106,.131),vec3(.026,.26,.247),
          clamp(.33+.84*crest+wind.z*.39-v.y*.51,0.,1.));
        ${mobile?'vec3 c=mix(body,mountains,.16+.64*fresnel);':`
        vec3 shelf=vec3(.067,.355,.304)*(.92+crest*.59+wind.z*.22);
        vec3 deep=vec3(.009,.113,.167)*(.97+.4*wind.z);
        body=mix(shelf,deep,depth);
        float reflectedGlow=smoothstep(.026,.158,reflected.y);
        vec3 late=mix(vec3(.59,.68,.83),vec3(1.18,.70,.52),reflectedGlow);
        mountains=mix(mountains,mountains*late+.095*reflectedGlow*vec3(1.,.43,.17),dusk);
        body*=mix(vec3(.87,1.,1.04),vec3(.49,.57,.76),dusk);
        // Refraction brightens the shallows. A travelling line of broken
        // foam follows the island as well as the roadside bank.
        float rolling=sin(3.8*beach-1.88*t+2.73*wind.z+a.x*2.);
        float breaker=(1.-smoothstep(.42,2.74,abs(beach-1.3)))*smoothstep(.71,.99,rolling+.36*cros.r);
        froth+=breaker*.29;
        body+=vec3(.046,.175,.154)*(1.-depth)*max(.0,.35+wind.z+2.5*b.x*cros.y);
        float reflectivity=.12+fresnel*mix(.41,.74,depth);
        vec3 c=mix(body,mountains,reflectivity)+froth*vec3(.7,.89,.91);
        `}
        vec2 q=.5+.5*projected.xy/projected.w+noise*vec2(.087,.28);
        if(all(greaterThan(q,vec2(.0)))&&all(lessThan(q,vec2(1.)))&&projected.w>0.){
          vec4 image=texture2D(mirrorMap,q);
          c=mix(c,image.rgb,image.a*reflectionWeight*min(1.,.49+fresnel));
        }
        vec3 sun=${mobile?'normalize(vec3(.58,.139,-.86))':'direction'};
        float glint=pow(max(0.,dot(reflected,sun)),2100.);
        c+=vec3(1.95,1.74,1.34)*glint;
        ${mobile?'gl_FragColor=vec4(mix(c,vec3(.31,.51,.6),smoothstep(130.,460.,dist)*.56),1.);':`
        vec3 horizon=mix(vec3(.31,.51,.6),vec3(.324,.299,.336),dusk);
        gl_FragColor=vec4(mix(c,horizon,smoothstep(130.,460.,dist)*.56),1.);
        `}
        #include <colorspace_fragment>
      }`
  })
  const surface=new T.Mesh(lakeGrid(mobile),material)
  surface.rotation.x=-Math.PI/2
  scene.add(surface)
  const up=new T.Vector3(),direction=new T.Vector3(),saved=new T.Color()
  let prev=-1,lastAspect=0
  return (camera,p,time,cost)=>{
    surface.visible=p.y<39
    if(!surface.visible)return
    surface.position.set(p.x,horizon,p.z)
    material.uniforms.t.value=time
    const interval=mobile?.05:1/40
    if(time>prev&&time-prev<interval&&lastAspect===camera.aspect)return
    prev=time
    if(lastAspect!==camera.aspect){
      lastAspect=camera.aspect
      const w=mobile?352:832
      target.setSize(w,Math.min(640,Math.round(w/lastAspect)))
    }
    if(cost>46){material.uniforms.reflectionWeight.value=0;return}
    camera.updateMatrixWorld()
    mirror.position.copy(camera.position)
    mirror.position.y=2*horizon-camera.position.y
    camera.getWorldDirection(direction)
    direction.y*=-1
    up.set(0,1,0).applyQuaternion(camera.quaternion)
    up.y*=-1
    mirror.up.copy(up)
    mirror.lookAt(direction.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    material.uniforms.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    material.uniforms.reflectionWeight.value=.96
    const hidden=[]
    for(const child of scene.children){
      if(child.visible&&!child.isLight&&!child.userData.lakeside){
        child.visible=false
        hidden.push(child)
      }
    }
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(saved)
    const shadows=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    renderer.setClearColor(0,0)
    renderer.setRenderTarget(target)
    renderer.render(scene,mirror)
    renderer.setRenderTarget(null)
    renderer.setClearColor(saved,alpha)
    renderer.shadowMap.autoUpdate=shadows
    for(const child of hidden)child.visible=true
  }
}
