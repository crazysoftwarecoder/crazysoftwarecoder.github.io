import * as T from './three.module.min.js'

// Precompute the loss of skylight at ground level under trunks and outcrops.
// Include adjacent sectors so both copies of a boundary vertex agree. Keep
// this separate from cast shadows, which move with the sun and foliage.
export function bakeCanopy(chunks,meadow,wood,leaf,cliff,snow){
  meadow.vertexColors=true
  const patches=chunks.map(({root})=>{
    const patch=[]
    for(const {material,instanceMatrix} of root.children){
      if(!instanceMatrix)continue
      const rock=material===cliff||material===snow
      if(!rock&&material!==wood&&material!==leaf)continue
      const m=instanceMatrix.array
      for(let i=0;i<m.length;i+=16){
        const size=Math.hypot(m[i],m[i+1],m[i+2])
        const radius=rock?size*1.55:.74+size*.198
        if(radius<.75)continue
        patch.push({x:m[i+12],z:m[i+14],inv:1/(radius*radius),depth:rock?.72:.53})
      }
    }
    return patch
  })
  for(const [i,{root}] of chunks.entries()){
    const nearby=patches.slice(Math.max(0,i-1),i+2).flat()
    for(const {material,geometry} of root.children){
      if(material!==meadow)continue
      const pos=geometry.attributes.position
      const colors=new Float32Array(pos.count*3)
      for(let k=0;k<pos.count;k++){
        const x=pos.getX(k),z=pos.getZ(k)
        let cover=0
        for(const item of nearby){
          const r=((x-item.x)**2+(z-item.z)**2)*item.inv
          if(r<1)cover=Math.max(cover,item.depth*(1-r)**2)
        }
        colors.set([1-cover,1-.92*cover,1-.73*cover],k*3)
      }
      geometry.setAttribute('color',new T.BufferAttribute(colors,3))
    }
  }
}

// Break up long runs of freshly laid tarmac. Position the joints in survey
// coordinates, so the asphalt stays continuous through bends and sector joins.
export const wearingCourse=`
  float metresX=uvRoad.x*8.;
  float chips=texture2D(map,uvRoad*vec2(3.25,1.98)).r;
  float repair=abs(metresX+.034*(chips-.2)+.019*sin(route*.83));
  float aa=max(fwidth(metresX),.007);
  float seam=1.-smoothstep(.01,.023+aa,repair);
  float distanceFade=1.-smoothstep(16.,46.,length(vViewPosition));
  float shoulder=abs(metresX)+.26*(chips-.18)+.11*(weather.g-.17);
  float dust=smoothstep(3.24,4.15,shoulder);
  float asphalt=texture2D(map,vec2(.18*metresX+weather.g*.13,.14*route)).r;
  float lane=mix(.955,1.046,smoothstep(-.03,.03,metresX));
  diffuseColor.rgb*=lane*(.934+.37*asphalt)*(1.-seam*.47*distanceFade);
  diffuseColor.rgb+=dust*(.04+.21*chips)*vec3(.7,.58,.42);
  float slush=smoothstep(3.29,3.95,shoulder+.55*asphalt+.13*sin(route*.92));
  diffuseColor.rgb+=slush*damp*(.17+chips)*vec3(.67,.82,1.);
  // A few patch repairs leave a tar joint along their perimeter.
  float run=route+weather.g*.21;
  float patchID=floor(run/87.);
  float side=sign(sin(patchID*11.3));
  vec2 border=abs(vec2(metresX-1.75*side,mod(run,87.)-46.))-vec2(1.19,2.36+1.1*side);
  float edge=max(border.x,border.y)+.05*(chips-.2);
  float weight=distanceFade*(1.-shelter)*smoothstep(-.1,.77,sin(patchID*5.67));
  diffuseColor.rgb*=1.-weight*(.22*(1.-smoothstep(-.025,.025,edge))+.24*(1.-smoothstep(.01,.04+aa,abs(edge))));
`
