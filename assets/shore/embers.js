import * as T from '../alps/three.module.min.js'

// March through the short gas flames above the lava rock, using a small
// tile of filtered noise as a 3D field. Only the bowl's bounds are shaded.
export function fireBowl(scene){
 const size=32,data=new Uint8Array(size**3)
 let seed=117
 for(let i=0;i<data.length;i++)data[i]=(seed=seed*16807%2147483647)%256
 const noise=new T.Data3DTexture(data,size,size,size)
 noise.format=T.RedFormat
 noise.magFilter=noise.minFilter=T.LinearFilter
 noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping
 noise.needsUpdate=true
 const time={value:0},intensity={value:0}
 const flame=new T.Mesh(new T.BoxGeometry(1.26,.74,1.26),new T.ShaderMaterial({
   uniforms:{noiseField:{value:noise},time,intensity},
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
     varying vec3 local;
     void main(){
       local=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     precision highp sampler3D;
     uniform sampler3D noiseField;
     uniform float time,intensity;
     varying vec3 local;
     void main(){
       vec3 dir=normalize(local+vec3(6.5,.88,22.36)-cameraPosition);
       vec3 travel=(sign(dir)*vec3(.63,.37,.63)-local)/(dir+vec3(.000001));
       float stepSize=min(min(travel.x,travel.y),travel.z)/24.;
       float jitter=fract(dot(gl_FragCoord.xy,vec2(.754877,.56984)));
       vec3 sum=vec3(0.);
       for(int i=0;i<24;i++){
         vec3 p=local+dir*(float(i)+jitter)*stepSize;
         float h=p.y+.34;
         p.x-=h*(.13+.065*sin(time*3.));
         vec3 q=p*vec3(.3,.104,.3)-vec3(.017,.113,0.)*time;
         float turbulence=texture(noiseField,q).r*.67+texture(noiseField,q*2.24).r*.33;
         float source=abs(length(p.xz)-.286);
         float temperature=max(0.,turbulence-.213-source*1.84-h*.96)*smoothstep(.0,.083,h);
         vec3 c=mix(vec3(1.,.105,.006),vec3(1.,.78,.26),smoothstep(.06,.38,temperature));
         sum+=c*temperature*stepSize*52.;
       }
       gl_FragColor=vec4(sum*intensity,1.);
     }`
 }))
 flame.position.set(6.5,.88,22.36)
 const glow=new T.PointLight(0xff9638,0,5.4,1.94)
 glow.position.set(6.5,1.03,22.36)
 scene.add(flame,glow)
 return (t,dusk)=>{
   flame.visible=dusk>.03
   time.value=t;intensity.value=dusk
   glow.intensity=dusk*(6.24+.65*Math.sin(t*13.8)+.51*Math.cos(t*18.6)+.24*Math.sin(t*27.4))
 }
}
