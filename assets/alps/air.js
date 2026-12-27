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
        vec3 fog=vec3(1.,.823,.584)*lit*.05*(.024+.125*phase)*dist/48.;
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
        gl_FragColor=vec4(light,0.,0.,1.);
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
    float b=texture2D(beamMap,uv).r;
    vec2 d=(uv-solar.xy)*vec2(solar.z,1.);
    float disc=(1.-smoothstep(.009,.013,length(d)))*step(.999995,depth);
    float nearMask=smoothstep(.935,.989,depth);
    return solar.w*(tint*b*nearMask+vec3(1.,.96,.86)*disc*2.);
  }
`
