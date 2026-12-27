import * as T from './three.module.min.js'

// Integrate the sunlit portion of each camera ray against the scene's
// directional shadow map. Alpha stores logarithmic distance for upsampling.
export function air(renderer,camera,screen,sun,source){
  const scatter=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const scene=new T.Scene()
  const uniforms={
    depthMap:{value:source.depthTexture},source:{value:source.texture},lightDepth:{value:null},
    invProj:{value:camera.projectionMatrixInverse},view:{value:camera.matrixWorld},
    shadow:{value:sun.shadow.matrix},sunDir:{value:new T.Vector3()},pitch:{value:new T.Vector2()}
  }
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      #include <packing>
      uniform sampler2D depthMap,source,lightDepth;
      uniform mat4 invProj,view,shadow;
      uniform vec3 sunDir;
      uniform vec2 pitch;
      varying vec2 p;
      void main(){
        float d=.15/(1.-texture2D(depthMap,p).r*(1.-.15/770.));
        vec3 ray=mat3(view)*(invProj*vec4(p*2.-1.,1.,1.)).xyz;
        float dist=min(48.,d*length(ray));
        ray=normalize(ray);
        vec3 start=(shadow*view[3]).xyz;
        vec3 stride=mat3(shadow)*ray*dist/20.;
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec3 q=start+noise*stride;
        float lit=0.;
        for(int i=0;i<20;i++){
          vec2 edge=abs(q.xy-.5);
          float weight=1.-smoothstep(.39,.49,max(edge.x,edge.y));
          float z=unpackRGBAToDepth(texture2D(lightDepth,q.xy));
          lit+=mix(.5,step(q.z-.00018,z),weight);
          q+=stride;
        }
        float phase=pow(max(dot(ray,sunDir),0.),4.);
        vec3 fog=vec3(1.,.823,.584)*lit*.05*(.027+.21*phase)*dist/48.;
        vec3 glow=vec3(0.);
        for(int i=0;i<12;i++){
          float a=float(i)*2.39996;
          vec2 offset=vec2(cos(a),sin(a))*(float(i)+.5);
          vec3 c=texture2D(source,p+offset*pitch).rgb;
          glow+=min(max(c-.54,0.),vec3(2.));
        }
        gl_FragColor=vec4(fog+glow*.012,log2(d));
      }`
  })
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  return {
    map:scatter.texture,
    dispose(){scatter.dispose();material.dispose()},
    draw(){
      scatter.setSize(Math.ceil(source.width/3),Math.ceil(source.height/3))
      uniforms.lightDepth.value=sun.shadow.map.texture
      uniforms.sunDir.value.subVectors(sun.position,sun.target.position).normalize()
      uniforms.pitch.value.set(1/source.width,1/source.height).multiplyScalar(source.height/700)
      renderer.setRenderTarget(scatter)
      renderer.render(scene,screen)
    }
  }
}
