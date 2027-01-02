import * as T from '../alps/three.module.min.js'

// CPU ray-traced diffuse lighting stored as tiled day and sunset volumes. Linear
// filtering within a slice and interpolation across slices approximate a
// trilinear volume lookup with just one ordinary WebGL texture slot.
const sampleLight=`
 uniform sampler2D indirectMap;
 uniform float indirectStrength, sundownMix, atlasHeight;
 varying vec3 buildingPoint;
 vec3 readCell(vec3 p,vec3 counts,float columns,float row){
   vec3 cell=clamp(p*counts-.5,vec3(0.),counts-1.);
   vec2 slices=vec2(floor(cell.z),min(floor(cell.z)+1.,counts.z-1.));
   vec2 x=mod(slices,columns)*counts.x+cell.x+.5;
   vec2 y=floor(slices/columns)*counts.y+cell.y+row+.5;
   vec2 size=vec2(3000.,atlasHeight);
   return mix(texture2D(indirectMap,vec2(x.x,y.x)/size).rgb,
              texture2D(indirectMap,vec2(x.y,y.y)/size).rgb,fract(cell.z));
 }
 float margin(vec3 p){
   vec3 m=min(p,1.-p);
   return smoothstep(0.,.045,min(m.x,min(1.-p.y,m.z)));
 }
 vec3 localBounce(vec3 point,vec3 counts,float columns,float row){
   vec3 day=readCell(point,counts,columns,row);
   if(atlasHeight<3200.||sundownMix<.001)return day;
   vec3 evening=readCell(point,counts,columns,row+2104.);
   // Blend transport, preserving a cool sky and a little warm reflected
   // light in the deep shadow beneath the boardwalk.
   return mix(day,evening*vec3(1.27,1.26,1.23),sundownMix);
 }
 vec3 localLight(vec3 pos,vec3 n){
   vec3 nearUV=(pos-vec3(-15.,0.,-10.)+n*.126)/vec3(26.,8.,19.);
   float house=margin(nearUV);
   vec3 value=vec3(.57);
   if(house<1.){
     vec3 yardUV=(pos-vec3(-20.,0.,6.)+n*.222)/vec3(40.,10.,32.);
     float yard=margin(yardUV);
     if(yard<1.){
       vec3 cityUV=(pos-vec3(-88.,0.,-10.)+n*.56)/vec3(176.,20.,102.);
       if(margin(cityUV)>0.)value=mix(value,readCell(cityUV,vec3(320.,40.,200.),9.,1184.),margin(cityUV));
     }
     if(yard>0.)value=mix(value,localBounce(yardUV,vec3(192.,48.,144.),15.,704.),yard);
   }
   if(house>0.)value=mix(value,localBounce(nearUV,vec3(208.,64.,152.),14.,0.),house);
   return clamp(value*1.78,vec3(.3+.095*sundownMix),vec3(1.58));
 }
`
export function daylight(scene){
 const strength={value:0},height={value:2104},evening={value:0}
 const texture=new T.TextureLoader().load('/assets/shore/irradiance.webp?v=evening',map=>{height.value=map.image.height;strength.value=1})
 texture.flipY=false;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
 const seen=new Set()
 scene.traverse(o=>{
   const m=o.material
   if(!m?.isMeshStandardMaterial||m.transparent||m.alphaTest||seen.has(m))return
   seen.add(m)
   const base=m.onBeforeCompile,cache=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>cache+'-coast-light'
   m.onBeforeCompile=function(s,r){
     base.call(this,s,r)
     s.uniforms.indirectMap={value:texture};s.uniforms.indirectStrength=strength
     s.uniforms.atlasHeight=height;s.uniforms.sundownMix=evening
     s.vertexShader='varying vec3 buildingPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       vec4 localPoint=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         localPoint=instanceMatrix*localPoint;
       #endif
       buildingPoint=(modelMatrix*localPoint).xyz;
     `)
     s.fragmentShader=sampleLight+s.fragmentShader.replace('#include <lights_fragment_end>',`
       #include <lights_fragment_end>
       vec3 bounce=localLight(buildingPoint,inverseTransformDirection(normal,viewMatrix));
       reflectedLight.indirectDiffuse*=mix(vec3(1.),bounce,indirectStrength);
     `)
   }
 })
 return dusk=>{evening.value=dusk}
}
