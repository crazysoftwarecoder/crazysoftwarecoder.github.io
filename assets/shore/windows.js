import * as T from '../alps/three.module.min.js'

// Glazing for the residential blocks. Trace the eye ray through each window
// into a shallow virtual room so blinds, curtains and lamps have parallax.
export function glazing(){
 const dusk={value:0}
 const material=new T.MeshStandardMaterial({color:0xffffff,metalness:.25,roughness:.185})
 material.onBeforeCompile=s=>{
   s.uniforms.sundown=dusk
   const declarations='varying vec2 opening; varying vec3 outside; varying float unitSeed;\n'
   s.vertexShader=declarations+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 anchor=instanceMatrix[3].xyz;
     vec3 world=(instanceMatrix*vec4(position,1.)).xyz;
     vec3 toEye=cameraPosition-world;
     bool side=length(instanceMatrix[0].xyz)<.22;
     opening=side?position.zy:position.xy;
     outside=side?toEye.zyx:toEye;
     unitSeed=fract(sin(dot(anchor,vec3(11.03,3.01,4.13)))*301.87);
   `)
   s.fragmentShader='uniform float sundown;'+declarations+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 dir=outside.xy/max(.18,abs(outside.z));
     vec2 uv=opening-.39*dir;
     float lamp=step(.4,unitSeed)*sundown;
     vec3 room=mix(vec3(.012,.017,.019),vec3(.78,.40,.145),lamp);
     float wall=smoothstep(.55,.57,max(abs(uv.x),abs(uv.y)));
     room*=mix(.55+unitSeed*.67,1.33,wall);
     room*=.81+.19*smoothstep(-.55,.21,uv.y);
     float frame=max(abs(opening.x),abs(opening.y));
     vec2 cloth=opening-dir*.054;
     float folds=.65+.25*sin(117.*cloth.x)+.1*sin(183.*cloth.x+.6);
     float curtain=smoothstep(.32*unitSeed+.075,.32*unitSeed+.09,abs(cloth.x));
     float shadeHeight=.43-.73*unitSeed;
     float blinds=step(shadeHeight,cloth.y)*step(.56,unitSeed);
     vec3 textile=mix(vec3(.12,.13,.112),vec3(.74,.473,.245),lamp);
     room=mix(room,textile*folds,curtain*.83);
     room=mix(room,textile*(.55+.26*smoothstep(.21,.38,fract(cloth.y*48.))),blinds);
     float fres=pow(1.-abs(normalize(outside).z),3.);
     vec3 reflection=mix(vec3(.114,.203,.268),vec3(.027,.018,.034),sundown);
     reflection*=smoothstep(-.24,.05,-normalize(outside).y)*.81+.19;
     vec3 glass=mix(room,reflection,.23+fres*.62)+outgoingLight*.22;
     outgoingLight=glass*(1.-smoothstep(.447,.54,frame)*.55);
     #include <opaque_fragment>
   `)
 }
 return {material,dusk}
}
