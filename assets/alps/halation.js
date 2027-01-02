import * as T from './three.module.min.js'

// Scatter HDR highlights before display mapping. A 4:1 reduction isolates
// small light sources, a wider pyramid carries just their soft outer glow.
// All filters operate on linear radiance, with no temporal accumulation.
export function halation(renderer,screen,source){
  const levels=[4,8,16,32].map(()=>new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthBuffer:false
  }))
  const quad=new T.PlaneGeometry(2,2)
  const params={image:{value:null},stepUV:{value:new T.Vector2()}}
  const pass=extract=>new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:params,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 p;
      uniform sampler2D image;
      uniform vec2 stepUV;
      vec3 tap(vec2 offset){
        vec3 c=texture2D(image,p+offset*stepUV).rgb;
        ${extract?`
          float peak=max(c.r,max(c.g,c.b));
          float knee=smoothstep(.34,1.32,peak);
          c*=knee*min(1.,5./max(.01,peak));
        `:''}
        return c;
      }
      void main(){
        vec3 c=tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.));
        gl_FragColor=vec4(c*.25,1.);
      }`
  }))
  const bright=pass(true),blur=pass(false)
  return {
    uniforms:{tight:{value:levels[0].texture},midGlow:{value:levels[1].texture},
      veil:{value:levels[2].texture},wideGlow:{value:levels[3].texture}},
    draw(){
      let input=source
      for(const level of levels){
        const divisor=input===source?4:2
        level.setSize(Math.ceil(input.width/divisor),Math.ceil(input.height/divisor))
        params.image.value=input.texture
        params.stepUV.value.set(1/input.width,1/input.height)
        renderer.setRenderTarget(level)
        renderer.render(input===source?bright:blur,screen)
        input=level
      }
    },
    dispose(){
      for(const level of levels)level.dispose()
      bright.material.dispose()
      blur.material.dispose()
      quad.dispose()
    }
  }
}
export const responseGLSL=`
  uniform sampler2D tight,midGlow,veil,wideGlow;
  uniform vec4 front;
  uniform float dusk;
  vec3 develop(vec3 c,vec2 uv){
    vec3 halo=.36*texture2D(tight,uv).rgb+.25*texture2D(midGlow,uv).rgb
             +.22*texture2D(veil,uv).rgb+.17*texture2D(wideGlow,uv).rgb;
    c=max(vec3(0.),c+halo*(.115+.105*front.w));
    // Deepen the toe without crushing low grey. Fit a continuous shoulder
    // above middle grey and let intense sources converge toward white.
    float l=dot(c,vec3(.2126,.7152,.0722));
    float dark=1.-smoothstep(.0,.22,l);
    c*=1.16-.36*dark;
    c*=mix(vec3(1.072,1.018,.943),vec3(.892,.991,1.08),dark);
    c+=vec3(.001,.002,.003)*dark;
    c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.032+.092*front.x);
    vec3 shoulder=max(c-.49,vec3(0.));
    c=min(c,vec3(.49))+shoulder/(1.+shoulder*1.97);
    vec2 r=uv-.5;
    return c*(1.-.177*smoothstep(.08,.53,dot(r,r)));
  }
`
