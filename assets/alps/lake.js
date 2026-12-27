import {horizonGLSL} from './horizon.js'
import * as T from './three.module.min.js'

// The water plane stays at a fixed geographic height on both shores.
// Render just the shoreline objects from below to catch their moving reflections.
export function alpineLake(renderer,scene,panorama,mobile){
  const target=new T.WebGLRenderTarget(512,288,{depthBuffer:true})
  const mirror=new T.PerspectiveCamera()
  const horizon=-3.6
  const material=new T.ShaderMaterial({
    uniforms:{
      sky:panorama.lake,framing:panorama.framing,t:{value:0},mirrorMap:{value:target.texture},
      mirrorVP:{value:new T.Matrix4()},reflectionWeight:{value:0}
    },
    vertexShader:`
      varying vec3 pos;
      varying vec4 projected;
      uniform mat4 mirrorVP;
      void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        projected=mirrorVP*vec4(pos,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 pos;
      varying vec4 projected;
      uniform float t,reflectionWeight;
      uniform sampler2D sky,mirrorMap;
      ${horizonGLSL}

      vec2 ripple(vec2 p,float dist){
        // Wind across long ripples, short cross-waves broken up by small eddies.
        float drift=sin(p.x*.61+p.y*.21+t*.6)+sin(p.y*1.15+t*.56)*.45;
        vec2 w=vec2(sin(p.x*1.7+p.y*.81+t*.92+drift),sin(p.y*2.54-p.x*.9+t*1.37+drift));
        w+=vec2(sin(p.y*6.48+p.x*2.91+t*2.1+drift),sin(p.x*8.7+p.y*4.9-t*2.42+drift))*.39;
        w+=vec2(sin(p.y*17.+p.x*22.+t*3.3),sin(p.y*31.-p.x*13.+t*3.9))*(.21-smoothstep(7.,38.,dist)*.21);
        return w*mix(.043,.004,smoothstep(0.,151.,dist));
      }
      void main(){
        vec3 v=normalize(pos-cameraPosition);
        float dist=distance(pos,cameraPosition);
        vec2 noise=ripple(pos.xz,dist);
        vec3 normal=normalize(vec3(noise.x,1.,noise.y));
        vec3 reflected=reflect(v,normal);
        float fresnel=.045+.955*pow(1.-clamp(dot(normal,-v),0.,1.),4.);
        vec2 uv=horizonUV(reflected);
        vec3 mountains=texture2D(sky,uv).rgb;
        vec3 body=texture2D(sky,vec2(uv.x,framing.x-.085+noise.x+v.y*.2)).rgb;
        vec3 c=mix(body,vec3(.011,.185,.179),.46);
        c=mix(c,mountains,.13+.68*fresnel);
        vec2 q=.5+.5*projected.xy/projected.w+noise*vec2(.13,.39);
        if(all(greaterThan(q,vec2(.0)))&&all(lessThan(q,vec2(1.)))&&projected.w>0.){
          vec4 image=texture2D(mirrorMap,q);
          c=mix(c,image.rgb,image.a*reflectionWeight*min(1.,.49+fresnel));
        }
        vec3 sun=normalize(vec3(.58,.139,-.86));
        float glint=pow(max(0.,dot(reflected,sun)),1250.);
        c+=vec3(2.3,2.,1.5)*glint;
        gl_FragColor=vec4(mix(c,vec3(.31,.51,.6),smoothstep(130.,460.,dist)*.56),1.);
        #include <colorspace_fragment>
      }`
  })
  const surface=new T.Mesh(new T.PlaneGeometry(1080,1350),material)
  surface.rotation.x=-Math.PI/2
  scene.add(surface)
  const up=new T.Vector3(),direction=new T.Vector3(),saved=new T.Color()
  let prev=-1,lastAspect=0
  return (camera,p,time,cost)=>{
    surface.visible=p.y<39
    if(!surface.visible)return
    surface.position.set(p.x+238,horizon,p.z)
    material.uniforms.t.value=time
    const interval=mobile?.05:1/40
    if(time>prev&&time-prev<interval&&lastAspect===camera.aspect)return
    prev=time
    if(lastAspect!==camera.aspect){
      lastAspect=camera.aspect
      const w=mobile?352:536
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
