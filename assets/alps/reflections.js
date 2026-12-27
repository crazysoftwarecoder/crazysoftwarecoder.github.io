import * as T from './three.module.min.js'

// A pair of broad perspective probes, updated on separate frames. The alpha
// channel marks sky pixels, where the original full resolution sky stays sharp.
export function reflections(renderer,scene,frame,mobile=false){
  const range=mobile?25:42
  const camera=new T.PerspectiveCamera(127,1.95,.18,range)
  const probeScene=new T.Scene()
  const probe=()=>({
    target:new T.WebGLRenderTarget(mobile?160:320,mobile?82:164,{stencilBuffer:false}),
    matrix:new T.Matrix4().multiplyScalar(0),time:-Infinity
  })
  const front=probe(),back=probe()
  const uniforms={
    frontMap:{value:front.target.texture},backMap:{value:back.target.texture},
    frontVP:{value:front.matrix},backVP:{value:back.matrix}
  }
  const environment=`
    uniform sampler2D frontMap, backMap;
    uniform mat4 frontVP, backVP;
    vec4 reflectedScene(vec4 clip,sampler2D tex){
      vec2 uv=clip.xy/max(.0001,clip.w);
      float edge=max(abs(uv.x),abs(uv.y));
      float weight=(1.-smoothstep(.67,.985,edge))*step(.001,clip.w);
      return texture2D(tex,.5+.5*uv)*weight;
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
        float depth=mix(14.,2.1,smoothstep(.0,.48,-rayLocal.y));
        vec4 hit=vec4(worldP+rayLocal*depth,1.);
        vec4 local=reflectedScene(frontVP*hit,frontMap)+reflectedScene(backVP*hit,backMap);
        float grazing=pow(1.-clamp(dot(normal,viewDirLocal),0.,1.),3.);
        float reflectivity=${fascia?'(.038+.42*grazing)':'(.12+.6*grazing)'};
        outgoingLight=outgoingLight*(1.-local.a*reflectivity)+local.rgb*reflectivity;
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
      color:m.color.clone().multiplyScalar(.72),map:m.map,side:T.DoubleSide,
      vertexColors:m.vertexColors,alphaTest:m.alphaTest
    }))
    return basic.get(m)
  }
  function submit(source){
    if(!source.isMesh||source.material.isShaderMaterial||source.material.transparent)return
    const geo=source.geometry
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
  let last=-Infinity,previousHood=false
  return function capture(a,h,hood,frameCost=16){
    const reset=a.time<last||previousHood!==hood
    const cadence=(mobile?11:24)*(frameCost>25?.55:1)
    if(!reset&&a.time-last<1/cadence&&a.time>=last)return
    if(!reset&&a.v<.15&&a.time-last<.45)return
    if(reset){
      front.time=back.time=-Infinity
      front.matrix.multiplyScalar(0)
      back.matrix.multiplyScalar(0)
    }
    previousHood=hood
    const forward=hood||front.time<=back.time
    const selected=forward?front:back
    last=selected.time=a.time
    camera.position.copy(frame.position)
    camera.position.y+=.98
    camera.rotation.set(forward?.18:0,-h-a.angle+(forward?0:Math.PI),0,'YXZ')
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
