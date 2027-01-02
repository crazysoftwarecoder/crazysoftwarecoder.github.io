import * as T from './three.module.min.js'

import {horizonGLSL} from './horizon.js'

// Four overlapping views cover the horizontal circle. Keep each projection
// paired with its own capture pose while the car moves between updates.
export function reflections(renderer,scene,frame,mobile,sky,trees=[]){
  // Older cached world modules pass only the first four arguments.
  sky??=scene.children.find(o=>o.material?.uniforms?.lake).material.uniforms
  const simplified=new Map(trees.slice(0,trees.length/2).map((g,i)=>[g,trees[i+trees.length/2]]))
  const range=mobile?30:48
  const camera=new T.PerspectiveCamera(108,1,.16,range)
  const probeScene=new T.Scene()
  const size=mobile?144:288
  const views=Array.from({length:4},()=>({
    target:new T.WebGLRenderTarget(size,size,{stencilBuffer:false}),
    matrix:new T.Matrix4().multiplyScalar(0)
  }))
  const uniforms={
    weather:sky.front,keySun:sky.direction,
    lakeSky:sky.lake,peakSky:sky.peaks,framing:sky.framing,dusk:sky.dusk,
    localMaps:{value:views.map(v=>v.target.texture)},
    localVP:{value:views.map(v=>v.matrix)}
  }
  const environment=`
    uniform sampler2D localMaps[4], lakeSky, peakSky;
    uniform mat4 localVP[4];
    uniform float dusk;
    ${mobile?'':'uniform vec4 weather; uniform vec3 keySun;'}
    ${horizonGLSL}
    vec4 reflectedScene(vec4 clip,sampler2D tex,inout float total){
      vec2 uv=clip.xy/max(.001,clip.w);
      float edge=max(abs(uv.x),abs(uv.y));
      float weight=(1.-smoothstep(.54,.99,edge))*step(.001,clip.w);
      total+=weight;
      return texture2D(tex,clamp(.5+.5*uv,0.,1.))*weight;
    }
  `
  const paint=new Set()
  frame.traverse(child=>{
    const material=child.material
    if(!material?.isMeshPhysicalMaterial||!material.clearcoat||paint.has(material))return
    paint.add(material)
    const original=material.onBeforeCompile
    const key=material.customProgramCacheKey()
    const fascia=!!material.map
    material.customProgramCacheKey=()=>key+'-local-reflection-'+fascia
    material.onBeforeCompile=(shader,r)=>{
      original.call(material,shader,r)
      Object.assign(shader.uniforms,uniforms)
      shader.fragmentShader=environment+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 viewDirLocal=normalize(vViewPosition);
        vec3 rayLocal=inverseTransformDirection(reflect(-viewDirLocal,normal),viewMatrix);
        // Reproject every frame, including between captures. Downward rays
        // meet nearby asphalt sooner than rays across the road to the trees.
        vec3 worldP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        float depth=mix(10.,2.8,smoothstep(.0,.48,-rayLocal.y));
        vec4 hit=vec4(worldP+rayLocal*depth,1.);
        float total=0.;
        vec4 local=vec4(0.);
        ${views.map((_,i)=>`local+=reflectedScene(localVP[${i}]*hit,localMaps[${i}],total);`).join('\n')}
        local/=max(1.,total);
        vec2 pano=horizonUV(rayLocal);
        vec3 distant=mix(texture2D(lakeSky,pano).rgb,
          texture2D(peakSky,vec2(pano.x,pano.y-framing.x+.35)).rgb,framing.w);
        distant=mix(distant,vec3(.12,.29,.49),smoothstep(.87,1.,pano.y));
        float grazing=pow(1.-clamp(dot(normal,viewDirLocal),0.,1.),3.);
        float gloss=${fascia?'(.065+.38*grazing)':'(.20+.61*grazing)'};
        float skyWeight=smoothstep(-.08,.15,rayLocal.y)*(.54+.46*grazing);
        ${mobile?'':`
        float day=weather.y;
        float tunnel=weather.w;
        distant*=mix(vec3(.26,.34,.46),vec3(1.),day);
        distant*=1.-.64*tunnel;
        local.rgb*=mix(vec3(.94,.98,1.),vec3(.34,.43,.57),weather.x);
        local.rgb*=1.-.48*tunnel;
        float catchLight=max(0.,dot(rayLocal,keySun));
        float solar=exp(92.*(catchLight-1.))*.21+exp(1550.*(catchLight-1.))*4.;
        distant+=solar*vec3(1.,.736,.425)*day*(1.-tunnel);
        // Emerald base coat under a clear dielectric. Grazing surfaces
        // carry the horizon, face-on panels retain the pigment.
        outgoingLight*=vec3(.79,1.077,.98);
        outgoingLight+=vec3(.0,.005,.002)*(1.-grazing)*(1.-.74*tunnel);
        gloss*=1.07;
        `}
        vec3 coat=mix(outgoingLight,distant*(1.-.35*dusk),gloss*skyWeight);
        outgoingLight=coat*(1.-local.a*gloss)+local.rgb*gloss;
        #include <opaque_fragment>
      `)
    }
    material.needsUpdate=true
  })

  // Lightweight draw list using actual world vertices, UVs and instance
  // transforms. No extra PBR, animation or shadow passes. Reuse buffers as
  // sectors change and submit only roadside instances near the M4.
  const basic=new Map(),draws=[],instances=[]
  const matrix=new T.Matrix4(),bounds=new T.Sphere()
  const frustum=new T.Frustum()
  let drawCount=0,instanceCount=0
  function finish(m){
    if(!basic.has(m))basic.set(m,new T.MeshBasicMaterial({
      color:m.color.clone().multiplyScalar(.97),map:m.map,side:T.DoubleSide,
      vertexColors:m.vertexColors,alphaTest:m.alphaTest
    }))
    return basic.get(m)
  }
  function submit(source){
    if(!source.isMesh||Array.isArray(source.material)||source.material.isShaderMaterial||source.material.transparent)return
    const geo=simplified.get(source.geometry)??source.geometry
    if(!geo.boundingSphere)geo.computeBoundingSphere()
    let draw
    if(source.isInstancedMesh){
      // Skip instanced grass tufts, tiny blooms and distant undergrowth.
      if(source.count>100||source.material.isMeshLambertMaterial&&geo.boundingSphere.radius<1.6&&
         !source.material.map&&source.material.vertexColors)return
      let count=0
      for(let i=0;i<source.count;i++){
        source.getMatrixAt(i,matrix)
        matrix.premultiply(source.matrixWorld)
        bounds.copy(geo.boundingSphere).applyMatrix4(matrix)
        if(bounds.center.distanceToSquared(camera.position)>(range+bounds.radius)**2||
           !frustum.intersectsSphere(bounds))continue
        if(!count){
          draw=instances[instanceCount++]
          if(!draw){
            draw=new T.InstancedMesh(geo,finish(source.material),100)
            draw.instanceMatrix.setUsage(T.DynamicDrawUsage)
            draw.frustumCulled=false
            draw.matrixAutoUpdate=false
            probeScene.add(draw)
            instances.push(draw)
          }
        }
        draw.setMatrixAt(count++,matrix)
      }
      if(!count)return
      draw.count=count
      draw.instanceMatrix.needsUpdate=true
    }else{
      bounds.copy(geo.boundingSphere).applyMatrix4(source.matrixWorld)
      if(!frustum.intersectsSphere(bounds))return
      draw=draws[drawCount++]
      if(!draw){
        draw=new T.Mesh(geo,finish(source.material))
        draw.matrixAutoUpdate=false
        probeScene.add(draw)
        draws.push(draw)
      }
      draw.morphTargetInfluences=source.morphTargetInfluences
      draw.matrix.copy(source.matrixWorld)
      draw.matrixWorldNeedsUpdate=true
    }
    draw.material=finish(source.material)
    draw.geometry=geo
    draw.visible=true
  }
  const oldColor=new T.Color()
  let last=-Infinity,previousHood,step=0
  const origin=new T.Vector3()
  // Prioritize the road ahead in bonnet view. Refresh a single face per
  // tick to avoid a burst of extra scene renders on mobile.
  const chase=[0,2,1,3],bonnet=[0,1,0,3,2]
  return function capture(a,h,hood,frameCost=16){
    // The driving clock stands still during the delivery sequence.
    const now=sky.seconds.value
    const reset=now<last||previousHood!==hood||origin.distanceToSquared(frame.position)>144
    const cadence=(mobile?24:48)*(frameCost>25?.6:1)
    if(!reset&&now-last<(a.v<.15 ? .1 : .95/cadence))return
    if(reset){
      step=0
      for(const v of views)v.matrix.multiplyScalar(0)
    }
    previousHood=hood
    const order=hood?bonnet:chase
    const index=order[step++%order.length],selected=views[index]
    last=now
    origin.copy(frame.position)
    camera.position.copy(origin)
    camera.position.y+=1.02
    camera.quaternion.copy(frame.quaternion)
    camera.rotateY(index*Math.PI*.5)
    camera.rotateX(.12)
    camera.updateMatrixWorld()
    selected.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(selected.matrix)
    drawCount=instanceCount=0
    for(const root of scene.children){
      if(!root.visible||!root.isGroup||root===frame)continue
      root.updateMatrixWorld()
      root.traverseVisible(submit)
    }
    for(let i=drawCount;i<draws.length;i++)draws[i].visible=false
    for(let i=instanceCount;i<instances.length;i++)instances[i].visible=false
    const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(oldColor)
    try{
      renderer.setRenderTarget(selected.target)
      renderer.setClearColor(0,0)
      renderer.render(probeScene,camera)
    }finally{
      renderer.setRenderTarget(previous)
      renderer.setClearColor(oldColor,alpha)
    }
  }
}
