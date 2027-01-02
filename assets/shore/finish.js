import * as T from '../alps/three.module.min.js'

// Resolve the linear scene and depth together. Estimate ambient occlusion from
// opposite samples, which cancel on a flat surface even at a grazing angle.
export function finish(renderer,cam,touch){
 const target=new T.WebGLRenderTarget(1,1,{
   type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
   depthTexture:new T.DepthTexture(1,1),samples:!touch&&renderer.capabilities.isWebGL2?2:0
 })
 const size=new T.Vector2(),screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 // Extract HDR highlights before tone mapping. Separating the horizontal
 // and vertical kernels keeps the light spread inexpensive on retina displays.
 const small=()=>new T.WebGLRenderTarget(1,1,{type:target.texture.type,depthBuffer:false})
 const temp=small(),blur=small()
 const direction=new T.Vector2()
 const scatter=new T.ShaderMaterial({
   uniforms:{source:{value:target.texture},stepUV:{value:direction}},
   depthWrite:false,depthTest:false,
   vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`
     uniform sampler2D source;
     uniform vec2 stepUV;
     varying vec2 coord;
     void main(){
       vec3 sum=vec3(0.);
       float weights=0.;
       for(int i=-8;i<=8;i++){
         float j=float(i);
         float w=exp(-j*j*.043);
         vec3 rgb=texture2D(source,coord+stepUV*j).rgb;
         if(stepUV.x>0.){
           float l=max(rgb.r,max(rgb.g,rgb.b));
           rgb*=max(0.,l-1.12)/max(l,.01);
         }
         sum+=min(rgb,vec3(9.))*w;weights+=w;
       }
       gl_FragColor=vec4(sum/weights,1.);
     }`
 })
 const uniforms={bloomTex:{value:blur.texture},colorTex:{value:target.texture},depthTex:{value:target.depthTexture},
   size:{value:size},nearFar:{value:new T.Vector2(cam.near,cam.far)},focal:{value:1}}
 const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`
   uniform sampler2D colorTex,depthTex,bloomTex;
   uniform vec2 nearFar,size;
   uniform float focal;
   varying vec2 coord;
   float depth(vec2 uv){
     float d=texture2D(depthTex,uv).x;
     return nearFar.x*nearFar.y/mix(nearFar.y,nearFar.x,d);
   }
   float horizon(vec2 offset,float z,float radius){
     float dz=z-depth(coord+offset);
     return dz*inversesqrt(radius*radius+dz*dz)*(1.-smoothstep(.06,.59,abs(dz)));
   }
   void main(){
     vec3 c=texture2D(colorTex,coord).rgb;
     float z=depth(coord);
     float hash=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
     if(z<22.){
       float a=hash*3.14159;
       vec2 dir=vec2(cos(a),sin(a));
       float shade=0.;
       for(int i=0;i<10;i++){
         float f=(float(i)+.7)/10.;
         float r=max(2.,f*f*min(84.,.39*focal/z));
         vec2 offset=dir*r/size;
         float radius=r*z/focal;
         shade+=max(0.,horizon(offset,z,radius)+horizon(-offset,z,radius)-.095);
         dir=mat2(.362,.932,-.932,.362)*dir;
       }
       c*=exp(-.152*shade*(1.-smoothstep(11.,22.,z)));
     }
     c+=texture2D(bloomTex,coord).rgb*.208;
     // Soft rolloff in the sky, glass highlights and bulbs.
     c*=1.045;
     c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.89);
     c=pow(max(c,vec3(0.)),vec3(1.08));
     vec3 high=max(c-.53,0.);
     c=min(c,vec3(.53))+.47*high/(high+.47);
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
     gl_FragColor.rgb+=(hash-.5)/255.;
   }`})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);screen.add(quad)
 return scene=>{
   renderer.getDrawingBufferSize(size)
   target.setSize(size.x,size.y)
   uniforms.focal.value=size.y*cam.projectionMatrix.elements[5]*.5
   renderer.setRenderTarget(target)
   renderer.render(scene,cam)
   const w=Math.ceil(size.x/4),h=Math.ceil(size.y/4)
   temp.setSize(w,h);blur.setSize(w,h)
   quad.material=scatter
   scatter.uniforms.source.value=target.texture
   direction.set(.61/w,0)
   renderer.setRenderTarget(temp);renderer.render(screen,ortho)
   scatter.uniforms.source.value=temp.texture
   direction.set(0,.61/h)
   renderer.setRenderTarget(blur);renderer.render(screen,ortho)
   quad.material=mat
   renderer.setRenderTarget(null)
   renderer.render(screen,ortho)
 }
}

// Reuse a small local reflection probe for glossy props. Capture only after
// the textures and light transition have settled, never on the hot render path.
export function porchProbe(scene,renderer){
 const probe=new T.WebGLCubeRenderTarget(256,{
   type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
 })
 const camera=new T.CubeCamera(.085,500,probe)
 camera.position.set(-3.73,4.32,-5.8)
 const glossy=new Set()
 scene.traverse(o=>{
   if(o.material?.isMeshStandardMaterial && o.material.roughness<.35&&!o.material.userData.automotive)glossy.add(o.material)
 })
 let mode
 return dusk=>{
   if(!scene.environment||dusk>.04&&dusk<.96||mode===(dusk>.5))return
   mode=dusk>.5
   camera.update(renderer,scene)
   for(const material of glossy){
     material.envMap=probe.texture
     material.envMapIntensity=material.transparent?1.9:1.45
     material.needsUpdate=true
   }
 }
}
