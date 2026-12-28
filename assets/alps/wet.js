import * as T from './three.module.min.js'

// Project a second view through the local bank and grade at the tyres.
// Only reflect the sky, M4 and roadside silhouettes. Never sample the road
// while rendering its own reflection.
export function wetPass(renderer,scene,chassis,camera,tar,mobile,sky,point){
  const mirror=new T.PerspectiveCamera()
  const target=new T.WebGLRenderTarget(1,1)
  const vp=new T.Matrix4(),normal=new T.Vector3(),direction=new T.Vector3()
  const road=tar.onBeforeCompile
  const wet={value:0}
  tar.onBeforeCompile=shader=>{
    road(shader)
    Object.assign(shader.uniforms,{reflection:{value:target.texture},mirrorVP:{value:vp},wet})
    shader.vertexShader='uniform mat4 mirrorVP; varying vec4 mirrored;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      mirrored=mirrorVP*modelMatrix*vec4(transformed,1.);
    `)
    shader.fragmentShader='uniform sampler2D reflection; uniform float wet; varying vec4 mirrored;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(damp*wet>.001&&mirrored.w>0.){
        vec2 q=mirrored.xy/mirrored.w*.5+.5;
        float puddles=texture2D(map,uvRoad*vec2(.86,.48)).r;
        float pool=smoothstep(.16,.32,puddles+.051*tracks+.028*sin(uvRoad.y*4.+uvRoad.x*13.));
        vec2 grain=texture2D(normalMap,uvRoad*1.26).rg-.5;
        q+=grain*vec2(.029,.085)*mix(1.,.29,pool);
        vec2 border=smoothstep(vec2(.0),vec2(.04),min(q,1.-q));
        vec3 sheen=texture2D(reflection,q).rgb;
        float gloss=mix(.125,.58,pool)*damp*wet*border.x*border.y;
        outgoingLight=mix(outgoingLight,sheen,gloss);
      }
      #include <opaque_fragment>
    `)
  }
  mirror.layers.set(3)
  for(const root of [chassis,sky,...scene.children.filter(o=>o.isLight)]){
    root.traverse(o=>o.layers.enable(3))
  }
  return (s,amount)=>{
    wet.value=amount
    if(!amount)return
    const width=mobile?384:720
    target.setSize(width,Math.min(768,Math.round(width/camera.aspect)))
    const origin=point(s)
    normal.crossVectors(point(s,1).sub(origin),point(s+1).sub(origin)).normalize()
    camera.updateMatrixWorld()
    mirror.position.copy(camera.position).sub(origin).reflect(normal).add(origin)
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
    mirror.lookAt(direction.set(0,0,-1).applyQuaternion(camera.quaternion).reflect(normal).add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const shadows=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(target)
    renderer.render(scene,mirror)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate=shadows
  }
}
