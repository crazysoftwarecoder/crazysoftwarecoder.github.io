import * as T from '../alps/three.module.min.js'

// Each instance gets a building-sized facade. Define the window bays in
// metres so mullions stay the same width on hotel and office blocks.
export function towers(sundown){
 const material=new T.MeshStandardMaterial({roughness:.38,metalness:.22})
 material.onBeforeCompile=s=>{
   const vary='varying vec3 facade;varying float architecture;\n'
   s.vertexShader=vary+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
     vec3 q=(position+.5)*extent;
     facade=vec3(abs(normal.x)>.6?q.z:q.x,q.y,normal.y);
     architecture=fract(sin(dot(instanceMatrix[3].xz,vec2(31.7,41.3)))*132.47);
   `)
   s.uniforms.afterDark=sundown
   s.fragmentShader=vary+'uniform float afterDark;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 p=facade.xy/vec2(1.55+architecture*.9,3.15);
     vec2 room=floor(p);
     vec2 f=fract(p);
     vec2 pad=min(f,1.-f);
     vec2 aa=clamp(fwidth(p)*.55,.002,.25);
     vec2 border=architecture<.48?vec2(.035,.073):vec2(.146,.193);
     vec2 pane=smoothstep(border-aa,border+aa,pad);
     float glass=pane.x*pane.y*(1.-abs(facade.z))*step(.91,p.y);
     float shade=fract(sin(dot(room,vec2(12.204,94.637))+architecture*124.)*1034.);
     float lamp=step(.73,shade)*afterDark;
     float blind=smoothstep(.51,.66,f.y+.42*shade)*step(.44,shade);
     vec3 glazing=mix(vec3(.036,.064,.085),vec3(.17,.29,.39),architecture);
     glazing*=.68+.53*shade+.4*blind+.11*sin(facade.y*.16);
     diffuseColor.rgb=mix(diffuseColor.rgb,glazing,glass);
   `).replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     totalEmissiveRadiance+=glass*lamp*mix(vec3(.98,.48,.18),vec3(.52,.61,.7),step(.91,shade))*(.37+.53*blind);
   `)
 }
 return material
}
