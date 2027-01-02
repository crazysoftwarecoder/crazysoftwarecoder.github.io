import * as T from '../alps/three.module.min.js'

// A low coastal range wrapping the west end of the bay. Eroded shelves and
// ridgelines sit well beyond the residential blocks, through marine haze.
export function headlands(scene){
 const {sin,cos}=Math
 const hash=(i,j)=>{const n=sin(i*17.813+j*49.31)*43758.52;return n-Math.floor(n)}
 const blend=(a,b,t)=>a+(b-a)*t*t*(3-2*t)
 function noise(x,z){
   const i=Math.floor(x),j=Math.floor(z)
   return blend(blend(hash(i,j),hash(i+1,j),x-i),blend(hash(i,j+1),hash(i+1,j+1),x-i),z-j)
 }
 const hill=new T.PlaneGeometry(1,1,240,80),p=hill.attributes.position,colors=[]
 for(let i=0;i<p.count;i++){
   const u=p.getX(i)+.5,v=p.getY(i)+.5
   const theta=-2.23+u*4.06
   const distance=238+v*99+17*sin(theta*7.62+v)+19*sin(theta*3.75)
   const x=distance*sin(theta),z=distance*cos(theta)
   const ridge=.58*noise(x*.022,z*.022)+.26*noise(x*.05,z*.05)+.1*noise(x*.14,z*.14)+.06*noise(x*.33,z*.33)
   const y=-3+Math.min(1,Math.pow(v*3,.8))*(7+ridge*27+3*sin(theta*9))*Math.min(1,u*12,(1-u)*9)
   p.setXYZ(i,x,y,z)
   const c=new T.Color(0x716d51).lerp(new T.Color(0xcc975f),noise(x*.077,z*.074)).multiplyScalar(.62+ridge*.5)
   colors.push(c.r,c.g,c.b)
 }
 hill.setAttribute('color',new T.Float32BufferAttribute(colors,3));hill.computeVertexNormals()
 const surface=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
 // Coastal haze turns distant ridges violet. Retain relief at the crest.
 surface.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
     float air=smoothstep(129.,368.,vFogDepth);
     vec3 haze=mix(vec3(.211,.173,.25),vec3(.39,.525,.66),smoothstep(.18,.49,fogColor.b));
     gl_FragColor.rgb=mix(gl_FragColor.rgb*.32+haze*.26,haze,.49+.48*air);
   `)
 }
 scene.add(new T.Mesh(hill,surface))
}
