import {breakers,waveAges} from './breakers.js'
import {oceanSpectrum} from './ocean.js'
import * as T from '../alps/three.module.min.js'

// Sample the same two panoramas from the sky, wave facets and reflective objects.
const atmosphere=`
 uniform sampler2D dayMap, eveningMap;
 uniform float time,dusk;
 varying vec3 pos;
 uniform vec3 solar;
 vec3 sunlight(){return solar;}
 vec3 horizon(vec3 ray){
   float angle=atan(ray.x,-ray.z)/6.283185;
   float v=asin(clamp(ray.y,0.,1.))/3.14159;
   vec3 day=textureLod(dayMap,vec2(.415-angle,.524+v*.95),0.).rgb;
   vec3 night=textureLod(eveningMap,vec2(.55-angle,.519+v*.96),0.).rgb;
   // Keep the amber band low over a cool Pacific sky.
   float upper=smoothstep(.014,.17,v);
   night=mix(night*vec3(1.,.74,.71),night*vec3(.53,.59,.93)+vec3(.046,.082,.205),upper);
   vec3 sky=mix(day*1.24,night,dusk);
   float s=max(dot(ray,sunlight()),0.);
   vec3 light=mix(vec3(1.,.94,.78),vec3(1.,.47,.11),dusk);
   sky=mix(mix(vec3(.49,.66,.77),vec3(.86,.49,.32),dusk),sky,smoothstep(.0,.024,v));
   return sky+light*(.22*pow(s,38.)+.52*pow(s,410.)+6.*smoothstep(.99989,.99994,s));
 }
`
// Rotated scales break up the repeat of the finite simulation domain.
const swell=`
 uniform sampler2D spectrum;
 const mat2 turn=mat2(.803,.596,-.596,.803);
 const mat2 undo=mat2(.803,-.596,.596,.803);
 vec3 swell(vec2 p){
   vec3 a=texture2D(spectrum,p/38.).rgb-.5;
   vec3 b=texture2D(spectrum,turn*p/23.1+vec2(.13,time*.016)).rgb-.5;
   return vec3(.69*a.r+.236*b.r,a.gb+.56*undo*b.gb);
 }
`
export function bay(scene){
 const loader=new T.TextureLoader()
 function pano(id){
   const map=loader.load('/assets/shore/'+id+'.jpg')
   map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
   map.mapping=T.EquirectangularReflectionMapping
   return map
 }
 const day=pano('ingwe_beach_sunny'),night=pano('the_sky_is_on_fire')
 const mirror=new T.PerspectiveCamera(),target=new T.WebGLRenderTarget(768,432)
 const oceanField=oceanSpectrum()
 const uniforms={solar:{value:new T.Vector3()},ages:{value:new T.Vector3()},spectrum:{value:oceanField.map},time:{value:0},dusk:{value:0},dayMap:{value:day},eveningMap:{value:night},reflection:{value:target.texture}}
 const sky=new T.Mesh(new T.SphereGeometry(405,48,24),new T.ShaderMaterial({
   uniforms,side:T.BackSide,depthWrite:false,
   vertexShader:`varying vec3 pos;
     void main(){pos=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
   fragmentShader:atmosphere+`
    void main(){
      gl_FragColor=vec4(horizon(normalize(pos)),1.);
      #include <colorspace_fragment>
    }`
 }))
 scene.add(sky)
 const grid=new T.PlaneGeometry(2,2,300,300)
 const verts=grid.attributes.position
 // Concentrate vertices within walking distance of the jetty.
 const expand=x=>x*(23+474*x**6)
 for(let i=0;i<verts.count;i++)verts.setXYZ(i,expand(verts.getX(i)),0,-15-expand(verts.getY(i)))
 const ocean=new T.Mesh(grid,new T.ShaderMaterial({
  uniforms:{
    ...uniforms,
    worldToBoat:{value:new T.Matrix4()},
    hullProfile:{value:null}
  },
  vertexShader:`uniform float time;varying vec3 pos; varying vec4 screen;
   uniform mat4 worldToBoat;
   varying vec3 localWater;`+swell+breakers+`
   void main(){
     pos=position;pos.x+=floor(cameraPosition.x/12.)*12.;
     float shoal=smoothstep(-21.,-16.,pos.z);
     pos.y=-1.35+swell(pos.xz).x*(1.-.73*shoal)+breaker(pos.xz).x;
     // Ease tall breakers down just around the gunwales, retaining the swell outside.
     localWater=(worldToBoat*vec4(pos,1.)).xyz;
     float edge=length(localWater.xz*vec2(1.,.46));
     if(edge<1.9 && localWater.y>.32){
       float high=localWater.y-.32;
       pos.y-=(high-high/(1.+high*7.))*(1.-smoothstep(1.05,1.9,edge));
       localWater=(worldToBoat*vec4(pos,1.)).xyz;
     }
     screen=projectionMatrix*viewMatrix*vec4(pos,1.);
     gl_Position=screen;
   }`,
  fragmentShader:atmosphere+swell+breakers+`
   uniform sampler2D reflection;
   uniform vec2 hullProfile[25];
   varying vec3 localWater;
   // Match the 24 intervals and flared sides in dinghy(). Clip before shading
   // so reflections, whitewater and the base surface all stop at the hull.
   bool insideDinghy(vec3 p){
     if(abs(p.z)>2. || abs(p.x)>1.)return false;
     float station=(p.z+2.)*6.;
     int i=min(int(station),23);
     vec2 rib=mix(hullProfile[i],hullProfile[i+1],station-float(i));
     float height=clamp((p.y+.28)/(rib.y+.28),0.,1.);
     return abs(p.x)<rib.x*(.51+.49*sqrt(height))+.003;
   }
   varying vec4 screen;
   void main(){
     if(insideDinghy(localWater))discard;
     vec3 eye=cameraPosition-pos;
     float dist=length(eye);eye/=dist;
     vec2 p=pos.xz;
     vec3 waves=swell(p);
     vec3 surf=breaker(p);
     vec2 slope=waves.yz+vec2(0.,surf.y);
     vec2 q=p+.36*slope;
     vec2 micro=texture2D(spectrum,q/6.83+vec2(.12,-.052*time)).gb-.5;
     vec2 detail=texture2D(spectrum,undo*q/1.69+vec2(-.043,time*-.154)).gb-.5;
     slope+=.57*micro+.39*turn*detail;
     vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
     vec3 ray=reflect(-eye,n);
     ray.y=abs(ray.y);
     vec3 sky=horizon(ray);
     vec2 uv=screen.xy/screen.w*vec2(.5,-.5)+.5;
     vec2 offset=slope*vec2(.048,.115)*min(1.,20./dist);
     vec4 object=texture2D(reflection,clamp(uv+offset,.001,.999));
     sky=sky*(1.-object.a)+object.rgb;
     // Measure the thin moving film against the same sloping shore as
     // the land mesh. Its edge reflects more sky and leaves broken lace.
     float sand=-.015+(p.y+12.)*(.268+.021*sin(p.x*.71)+.013*cos(p.x*1.34));
     float column=max(.0,pos.y-sand);
     float depth=smoothstep(.0,6.4,column);
     vec3 body=mix(vec3(.056,.221,.211),vec3(.002,.084,.137),depth);
     float caustic=pow(max(0.,1.-abs((micro.x+detail.y+slope.y)*5.)),5.);
     body*=max(.25,.79+waves.x*1.7-slope.y*.7+.45*caustic*(1.-depth));
     body=mix(body,mix(vec3(.04,.094,.132),vec3(.014,.046,.10),depth),dusk*.87);
     float fresnel=.048+.95*pow(1.-clamp(dot(n,eye),0.,1.),4.6);
     vec3 color=mix(body,sky,max(fresnel,object.a*.52));
     if(p.y> -25.) {
       vec2 tideUV=p*vec2(1.48,2.16)+vec2(.08,-.36)*time+micro*.89;
       float lace=.56*turbulence(tideUV)+.31*turbulence(3.8*tideUV)+.13*turbulence(17.*tideUV);
       float rim=1.-smoothstep(.016,.08+.25*lace,column);
       float bubbles=rim*smoothstep(.28,.62,lace+rim*.19);
       vec3 tint=mix(vec3(.308,.329,.26),vec3(.146,.081,.064),dusk);
       color=mix(color,mix(tint,sky,.35),.67*(1.-smoothstep(0.,.24,column)));
       color=mix(color,mix(vec3(.82,.91,.89),vec3(.71,.49,.38),dusk),.83*bubbles);
     }
     float shine=max(dot(ray,sunlight()),0.);
     color+=mix(vec3(1.,.94,.74),vec3(1.,.49,.16),dusk)*(pow(shine,260.)*.42+pow(shine,2400.)*4.)*(1.-object.a);
     float edge=abs(length(vec2(abs(p.x)-1.09,mod(p.y+13.425,2.45)-1.225))-.15);
     float foam=1.-smoothstep(.0,.24+waves.x,edge);
     if(p.y< -11.8 && p.y> -25.)color+=foam*vec3(.52,.67,.63)*(.3+caustic)*(1.-.65*dusk);
     if(surf.z>.001){
       vec2 drift=p*vec2(1.45,1.85)+vec2(.16,-.88)*time;
       float patches=turbulence(drift+micro*2.)*.49+turbulence(drift*3.5+detail)*.32+turbulence(drift*10.)*.19;
       float froth=smoothstep(.34,.61,patches+surf.z*.55-.27);
       float coverage=clamp(surf.z*(.24+froth)+smoothstep(.53,.75,patches)*surf.z,0.,1.);
       vec3 foamColor=mix(vec3(.82,1.,.99),vec3(.83,.58,.47),dusk)*(.69+.54*patches);
       color=mix(color,foamColor,coverage);
     }
     gl_FragColor=vec4(mix(color,horizon(normalize(vec3(-eye.x,.001,-eye.z))),smoothstep(67.,274.,dist)),1.);
     #include <colorspace_fragment>
   }`
 }))
 ocean.frustumCulled=false;scene.add(ocean)
 const boats=[]
 for(const [x,z,size] of [[-12,-69,1.04],[28,-95,.84],[-49,-103,.48],[6,-149,.51],[62,-34,1],[-40,-38,.72]]){
   const boat=new T.Group()
   boat.position.set(x,-1.34,z);boat.scale.setScalar(size);scene.add(boat);boats.push(boat)
   const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512
   const pen=canvas.getContext('2d')
   pen.fillStyle=x===-40?'#e5dfcb':'#fcf6e9';pen.fillRect(0,0,256,512)
   pen.fillStyle='#c5b9a85c'
   for(let y=10;y<512;y+=47)pen.fillRect(0,y,256,2)
   pen.fillStyle=x===-40?'#904633':'#273949'
   pen.fillRect(0,437,256,13);pen.fillRect(0,463,256,5)
   pen.font='bold 64px Helvetica';pen.fillText(String(76+boats.length),51,197)
   const canvasMap=new T.CanvasTexture(canvas);canvasMap.colorSpace=T.SRGBColorSpace
   const sail=new T.MeshStandardMaterial({color:0xfff8e7,side:T.DoubleSide,map:canvasMap})
   const enamel=new T.MeshStandardMaterial({color:0xfff6df,roughness:.28})
   const navy=new T.MeshStandardMaterial({color:0x233847})
   const hullShape=new T.CylinderGeometry(1,.62,.83,32,3)
   const shape=hullShape.attributes.position
   for(let i=0;i<shape.count;i++){
     const px=shape.getX(i),py=shape.getY(i),pz=shape.getZ(i)
     shape.setXYZ(i,3.38*px+.41*py,py+.098*px*px,pz*(.96-.47*px))
   }
   hullShape.computeVertexNormals()
   const hull=new T.Mesh(hullShape,x===-40?enamel:navy)
   boat.add(hull)
   const rim=new T.Mesh(hullShape,x===-40?navy:enamel)
   rim.scale.set(1.015,.073,1.016);rim.position.set(.16,.416,0);boat.add(rim)
   const rigging=[]
   for(const s of [-1,1]){
     rigging.push(0,8.27,0,3.19*s,.54,0,0,7.88,0,0,.46,s*.89)
     for(let k=-3;k<=3;k++){
       const w=s*.86*Math.sqrt(1-k*k/16)*(1-k*.086)
       rigging.push(k*.76,.47,w,k*.76,.83,w)
       if(k<3)rigging.push(k*.76,.83,w,(k+1)*.76,.83,s*.86*Math.sqrt(1-(k+1)**2/16)*(1-(k+1)*.086))
     }
   }
   const wires=new T.BufferGeometry()
   wires.setAttribute('position',new T.Float32BufferAttribute(rigging,3))
   boat.add(new T.LineSegments(wires,new T.LineBasicMaterial({color:0x493e34,transparent:true,opacity:.56})))
   const cabin=new T.Mesh(new T.BoxGeometry(2.35,.37,1.1),enamel)
   cabin.position.y=.57;boat.add(cabin)
   const windows=new T.Mesh(new T.BoxGeometry(1.88,.18,1.13),navy)
   windows.position.y=.59;boat.add(windows)
   const mast=new T.Mesh(new T.CylinderGeometry(.027,.044,8.6),navy)
   mast.position.y=4;boat.add(mast)
   boat.rotation.y=x===-40?-.22:x*.047
   for(let s of [-1,1]){
     if(s>0&&x===-49)continue
     const geo=new T.PlaneGeometry(1,1,12,12)
     const v=geo.attributes.position
     for(let i=0;i<v.count;i++){
       const u=v.getX(i)+.5,t=v.getY(i)+.5
       v.setXYZ(i,s*(.08+(1-t)*u*2.92),.99+t*(s<0?7.01:5.93)+.26*u*(1-t),(.52*Math.sin(u*Math.PI)+s*.39*u)*(1-t))
     }
     geo.computeVertexNormals();boat.add(new T.Mesh(geo,sail))
   }
 }
 const direction=new T.Vector3(),waterline=new T.Plane(new T.Vector3(0,1,0),1.36)
 const cut=new T.Plane(),q=new T.Vector4(),plane=new T.Vector4()
 const previousView=new T.Matrix4(),previousLens=new T.Matrix4()
 let previous=-1,previousDusk=-1
 return (t,d,renderer,cam,light,targetPoint,hull)=>{
   hull.boat.updateWorldMatrix(true,false)
   ocean.material.uniforms.worldToBoat.value.copy(hull.boat.matrixWorld).invert()
   ocean.material.uniforms.hullProfile.value=hull.profile
   uniforms.solar.value.subVectors(light,targetPoint).normalize()
   cam.getWorldDirection(direction)
   const halfAngle=Math.atan(Math.tan(cam.fov*Math.PI/360)*Math.hypot(1,cam.aspect))
   ocean.visible=cam.position.z< -11 || direction.z<Math.sin(halfAngle)
   if(ocean.visible)oceanField.advance(t)
   waveAges(t,uniforms.ages.value)
   uniforms.time.value=t;uniforms.dusk.value=d
   const env=d>.5?night:day
   if(env.image && scene.environment!==env){
     scene.environment=env
     scene.traverse(o=>{if(o.material?.isMeshStandardMaterial)o.material.needsUpdate=true})
   }
   boats.forEach((b,i)=>{
     const phase=i*6.93+t*(.89+.104*i)
     b.rotation.z=.034*Math.sin(phase)+.009*Math.cos(phase*2.6)
     b.rotation.x=.059*Math.sin(phase+.61)
     b.position.y=-1.34+.082*Math.sin(phase)+.029*Math.sin(phase*2.6)
   })
   if(!ocean.visible)return
   // Reuse the last projected view for stationary observers. Waves still
   // distort the reflection at full rate and boats refresh six times a second.
   const stable=previousView.equals(cam.matrixWorld)&&previousLens.equals(cam.projectionMatrix)
   if(stable&&Math.abs(d-previousDusk)<.02&&t-previous<1/6)return
   previousView.copy(cam.matrixWorld);previousLens.copy(cam.projectionMatrix);previousDusk=d
   previous=t
   mirror.copy(cam)
   mirror.position.y=-2.7-cam.position.y
   cam.getWorldDirection(direction);direction.y*=-1
   mirror.lookAt(direction.add(mirror.position))
   sky.visible=ocean.visible=false
   // Use the waterline as the reflected camera's oblique near plane.
   // This avoids a second set of every scene shader for global clipping.
   mirror.updateMatrixWorld()
   cut.copy(waterline).applyMatrix4(mirror.matrixWorldInverse)
   plane.set(cut.normal.x,cut.normal.y,cut.normal.z,cut.constant)
   q.set(Math.sign(plane.x),Math.sign(plane.y),1,1).applyMatrix4(mirror.projectionMatrixInverse)
   plane.multiplyScalar(2/plane.dot(q))
   const projection=mirror.projectionMatrix.elements
   projection[2]=plane.x;projection[6]=plane.y;projection[10]=plane.z+1;projection[14]=plane.w
   mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
   renderer.setRenderTarget(target)
   renderer.setClearAlpha(0)
   renderer.render(scene,mirror)
   renderer.setRenderTarget(null)
   renderer.setClearAlpha(1)
   sky.visible=ocean.visible=true
 }
}
