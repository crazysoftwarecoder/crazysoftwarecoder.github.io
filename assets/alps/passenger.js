import {portrait} from './lena.js?v=portrait17'
import {surfaceDetail,jacket} from './portrait.js'
import {refine} from './refine.js'
import {wardrobe} from './styling.js?v=fit2'
// Adapted Microsoft Rocketbox, Male_Adult_07 and Female_Party_01.
// https://github.com/microsoft/Microsoft-Rocketbox (see rocketbox-license.txt)
// Blender world-space bind positions and UVs are stored in ten-thousandths.
// Sparse local deformations retain the face and grip controls.
import * as T from './three.module.min.js'

export async function model(loader,name){
  const replacement=name==='rider'?portrait(loader).catch(e=>{console.warn(e);return null}):null
  const [head,data,...materials]=await Promise.all([
    replacement,
    fetch('/assets/alps/'+name+'.json').then(r=>r.json()),
    ...['body','head','opacity'].map(async part=>{
      if(part==='opacity'&&await replacement)return new T.MeshStandardMaterial()
      const portrait=part==='head'
      const map=await loader.loadAsync(portrait?name+'-portrait.webp':name+'-'+part+'.webp')
      map.anisotropy=4
      map.colorSpace=T.SRGBColorSpace
      map.wrapS=map.wrapT=T.RepeatWrapping
      return new T.MeshStandardMaterial({map,roughness:.8,side:T.DoubleSide,
        alphaTest:part==='opacity'?.32:0})
    })
  ])
  const {bones,vertices,indices}=data
  if(head){
    // The body and collar retain their existing animation weights.
    // The detached bun occupies the top strip of the old head atlas (v >= .896).
    const neck=[]
    for(let i=0;i<indices[1].length;i+=3){
      const tri=indices[1].slice(i,i+3)
      if(tri.every(j=>vertices[13*j+4]<8960&&vertices[13*j+1]<15325&&(vertices[13*j+1]<15000||vertices[13*j+2]>-110)))neck.push(...tri)
    }
    indices[1]=neck
    indices[2]=[]
  }
  const geo=new T.BufferGeometry()
  const pos=[],uv=[],joints=[],weights=[]
  for(let k=0;k<vertices.length;k+=13){
    for(let i=0;i<3;i++)pos.push(vertices[k+i]/10000)
    const u=vertices[k+3]/10000,v=vertices[k+4]/10000
    // Register the new lip seam and nose to the original expression rig.
    const offset=name==='rider' ? .011*Math.exp(-(((v-.59)/.078)**2+((u-.5)/.103)**2)) : 0
    uv.push(u,v-offset)
    joints.push(...vertices.slice(k+5,k+9))
    weights.push(...vertices.slice(k+9,k+13))
  }
  // Keep the brow arch relaxed while preserving the eyelid vertices.
  if(name==='rider'&&!head)for(const i of new Set(indices[1])){
    const u=Math.abs(uv[2*i]-.5),v=uv[2*i+1]
    const arch=Math.exp(-(((v-.768)/.038)**2+((u-.085)/.066)**2))
    uv[2*i+1]+=.008*arch*Math.min(1,(u-.047)/.032)
  }
  // Tailor the upper silhouette to the cotton top.
  if(name==='rider')for(const i of new Set(indices[0])){
    const x=Math.abs(pos[3*i]),y=pos[3*i+1],z=pos[3*i+2]
    const panel=T.MathUtils.smoothstep(y,1.13,1.195)*(1-T.MathUtils.smoothstep(y,1.28,1.38))*
      (1-T.MathUtils.smoothstep(x,.135,.185))
    pos[3*i+2]+=Math.max(0,-z-.095)*panel*.37
  }
  // Tuck the lower neck under the bodice as the clavicle bends.
  if(name==='rider')for(const i of new Set(indices[1])){
    const y=pos[i*3+1]
    const x=Math.abs(pos[i*3])
    const overlap=(1-T.MathUtils.smoothstep(y,1.39,1.414))*(1-T.MathUtils.smoothstep(x,.068,.1))
    // Extend the weighted neck behind the jaw through head turns.
    const jaw=head?T.MathUtils.smoothstep(y,1.483,1.512):0
    pos[i*3+1]+=.031*jaw
    pos[i*3+2]+=.004*jaw
    pos[i*3+1]-=.007*overlap
    pos[i*3+2]-=.003*overlap
  }
  // Tuck the old cap below the swept part, blending into the hairline.
  if(name==='rider'&&!head)for(const group of [indices[1],indices[2]]){
    for(const i of new Set(group)){
      const root=T.MathUtils.smoothstep(pos[3*i+1],1.673,1.717)
      pos[3*i+1]-=.013*root
      pos[3*i+2]+=(.056-pos[3*i+2])*.096*root
    }
  }
  // Keep the underlying hair cards inside the narrower moving locks.
  // The lash vertices share this material, so only tuck the outer hair.
  if(name==='rider')for(const i of new Set(indices[2])){
    const outer=T.MathUtils.smoothstep(Math.abs(pos[3*i]),.055,.095)
    pos[3*i]*=1-.13*outer
    pos[3*i+1]-=.008*T.MathUtils.smoothstep(pos[3*i+1],1.695,1.75)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geo.setIndex(indices.flat())
  let offset=0
  indices.forEach((a,i)=>{geo.addGroup(offset,a.length,i);offset+=a.length})
  geo.computeVertexNormals()
  if(data.expressions){
    geo.morphTargetsRelative=true
    geo.morphAttributes.position=data.expressions.map(deltas=>{
      const offsets=new Float32Array(pos.length)
      for(let j=0;j<deltas.length;j+=4){
        const base=3*deltas[j]
        for(let axis=0;axis<3;axis++)offsets[base+axis]+=deltas[j+1+axis]*.0001
      }
      return new T.BufferAttribute(offsets,3)
    })
  }
  refine(geo,geo.morphAttributes.position)
  if(name==='rider')shapeRider(geo)
  const mesh=new T.SkinnedMesh(geo,materials)
  mesh.frustumCulled=false
  mesh.normalizeSkinWeights()
  const rest=bones.map(v=>new T.Vector3(...v).multiplyScalar(.0001))
  const joint=rest.map(v=>{
    const bone=new T.Bone()
    bone.position.copy(v)
    mesh.add(bone)
    return bone
  })
  mesh.updateMatrixWorld(true)
  mesh.bind(new T.Skeleton(joint))
  // Shorten the neck while moving the head and hair together.
  if(name==='rider'){
    rest[5].y-=.016
    joint[5].position.copy(rest[5])
  }
  if(name==='rider')wardrobe(materials,joint[5],rest[5])
  if(name==='driver')jacket(materials[0])
  const expression=new T.Vector3()
  portraitLight(materials[1],name==='rider',expression)
  if(head){
    head.root.position.y=-.008
    joint[5].add(head.root)
  }
  return {mesh,rest,joint,expression,animateHead:head?.animate}
}

export function occupants(loader){
  return Promise.all(['driver','rider'].map(name=>model(loader,name)))
}

// Both head atlases pack the cornea in the same separate UV island.
function portraitLight(material,rider,expression){
  const style=material.onBeforeCompile
  const contour=rider&&!matchMedia('(pointer:coarse)').matches
  material.roughness=.49
  material.onBeforeCompile=(shader,renderer)=>{
    style.call(material,shader,renderer)
    shader.uniforms.expression={value:expression}
    shader.vertexShader='uniform vec3 expression; varying float crown; varying float throat;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      throat=smoothstep(1.405,1.488,position.y);
      crown=smoothstep(${rider?'1.674,1.706':'1.732,1.76'},position.y);
    `)
    // Both eyes use the same iris island. Move the irises together behind
    // the blinking lids and lift the brow before applying the head bones.
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      float irisMask=1.-smoothstep(.028,.056,distance(uv,vec2(.263,.067)));
      vMapUv-=expression.xy*irisMask;
    `).replace('#include <skinning_vertex>',`
      vec2 brow=(abs(uv-vec2(.5,.762))-vec2(.079,0.))/vec2(.078,.043);
      transformed.y+=expression.z*(1.-smoothstep(.15,1.,length(brow)))*(.89+.11*sign(position.x));
      #include <skinning_vertex>
    `)
    shader.fragmentShader='varying float crown; varying float throat;\n'+surfaceDetail+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float pore=pores(vMapUv);
      float gloss=1.-smoothstep(.025,.043,length(vMapUv-vec2(.263,.067)));
      roughnessFactor=mix(roughnessFactor+.12*pore,.19,gloss);
    `).replace('#include <opaque_fragment>',`
      vec2 iris=(vMapUv-vec2(.263,.067))*30.;
      float eye=1.-smoothstep(.84,1.04,length(iris));
      float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      vec3 key=normalize(vec3(-.62,.65,.47));
      float soft=max(0.,dot(normal,key)*.65+.35);
      outgoingLight+=diffuseColor.rgb*(vec3(.21,.175,.15)*soft+.045);
      outgoingLight+=vec3(.28,.13,.075)*rim*rim*soft;
      outgoingLight*=1.+.084*pore-.28*eye;
      outgoingLight+=.32*warmEdge(normal,normalize(vViewPosition));
      // Shape the light under brows and cheekbones without painting shadows
      // into the face texture or darkening the separate eye island.
      vec2 cheek=(abs(vMapUv-vec2(.5,.644))-vec2(.103,0.))/vec2(.094,.046);
      outgoingLight*=1.-.15*exp(-dot(cheek,cheek));
      outgoingLight+=eye*(vec3(.003,.009,.012)+.53*exp(-95.*dot(iris-vec2(.17,.22),iris-vec2(.17,.22))));
      ${rider?'outgoingLight=mix(outgoingLight,collarLight(normal),neck);':''}
      ${contour?'outgoingLight*=mix(vec3(1.),vec3(.66,.53,.46),throat);':''}
      outgoingLight*=1.-.14*smoothstep(.6,.92,rim);
      vec3 rootTone=${rider?'vec3(.16,.089,.04)':'vec3(.012,.007,.005)'};
      outgoingLight=mix(outgoingLight,rootTone*(.54+2.*diffuseColor.rgb)+.04*warmEdge(normal,normalize(vViewPosition)),.91*crown);
      #include <opaque_fragment>
    `)
  }
  // Wardrobe adds a second shader variant on the passenger.
  material.customProgramCacheKey=()=>style.toString()
}

// Sculpt after subdivision so the silhouette follows a continuous curve.
// Use bind coordinates to keep duplicated UV boundaries coincident.
function shapeRider(geo){
  const p=geo.attributes.position
  const ramp=T.MathUtils.smoothstep
  const bell=t=>Math.exp(-t*t)
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i)
    if(x>.205||y<.69||y>1.41)continue
    if(z>0){
      const seat=ramp(z,.07,.16)*ramp(y,.72,.8)*(1-ramp(y,.96,1.04))
      const curve=.226-.99*(x-.059)**2-5.3*(y-.895)**2
      const waist=ramp(y,1.021,1.067)*(1-ramp(y,1.105,1.147))*ramp(z,-.005,.042)
      const lumbar=.108-.32*(y-1.083)+3.8*(y-1.083)**2-3.72*x*x
      p.setZ(i,z+seat*(curve-z)*.94+waist*(lumbar-z))
    }else if(y>1.155&&y<1.39){
      // Fit the fabric over two rounded volumes. A softer upper slope
      // runs into the straps while the underside curves into the ribcage.
      const h=y-1.238
      const u=(Math.sqrt(x*x+.000165)-.066)/.096
      const v=h/(h<0?.064:.099)
      const fullness=Math.exp(-.89*(u*u+v*v))
      const rib=.087-1.19*x*x+.048*h
      const fold=.010*bell(x/.022)*bell((y-1.284)/.052)
      const projection=rib+.064*fullness-fold
      const front=ramp(-z,.014,.082)*(1-ramp(x,.125,.178))
      const fit=ramp(y,1.155,1.197)*(1-ramp(y,1.282,1.37))
      const weight=fit*front
      const side=ramp(x,.09,.15)*(1-bell((y-1.248)/.057))
      p.setX(i,p.getX(i)*(1-weight*(.082+.085*side)))
      p.setZ(i,T.MathUtils.lerp(z,-projection,weight*.83))
    }
  }
  relaxTop(geo)
  geo.computeVertexNormals()
  // Blend across the separate fabric panels with the tangent of the fitted
  // surface. Fade into the original normals at the straps, hem and sides.
  const normals=geo.attributes.normal,n=new T.Vector3(),fitted=new T.Vector3()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y<1.15||y>1.37||Math.abs(x)>.17||z>-.025)continue
    const mix=ramp(y,1.15,1.2)*(1-ramp(y,1.31,1.37))*
      (1-ramp(Math.abs(x),.109,.17))*ramp(-z,.025,.089)
    const r=Math.sqrt(x*x+.000165),h=y-1.238,b=h<0?.064:.099
    const f=.064*Math.exp(-.89*(((r-.061)/.088)**2+(h/b)**2))
    fitted.set(2.38*x+1.78*f*(r-.061)*x/(r*.088**2),1.78*f*h/(b*b)-.048,-1).normalize()
    n.fromBufferAttribute(normals,i).lerp(fitted,.98*mix).normalize()
    normals.setXYZ(i,n.x,n.y,n.z)
  }
}

// Smooth the underlying triangle rings once at load time. Coincident vertices
// on different UV islands share a position but keep their own texture data.
function relaxTop(geo){
  const p=geo.attributes.position,idx=geo.index.array
  const groups=new Map(),lookup=new Map()
  const {start,count}=geo.groups[0]
  const ramp=T.MathUtils.smoothstep
  for(let j=start;j<start+count;j++){
    const i=idx[j]
    if(lookup.has(i))continue
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y<1.09||y>1.45||Math.abs(x)>.24||z>.085)continue
    const key=[x,y,z].map(v=>Math.round(v*100000)).join(',')
    if(!groups.has(key)){
      const upper=T.MathUtils.lerp(ramp(y,1.226,1.26),ramp(y,1.3,1.36),ramp(Math.abs(x),.11,.135))
      const weight=.62*ramp(y,1.142,1.19)*(1-upper)*
        (1-ramp(Math.abs(x),.145,.19))*(1-ramp(z,-.055,.023))
      groups.set(key,{pos:new T.Vector3(x,y,z),next:new T.Vector3(),neighbors:new Set(),weight})
    }
    lookup.set(i,groups.get(key))
  }
  for(let j=start;j<start+count;j+=3)for(let k=0;k<3;k++){
    const a=lookup.get(idx[j+k]),b=lookup.get(idx[j+(k+1)%3])
    if(a&&b&&a!==b){a.neighbors.add(b);b.neighbors.add(a)}
  }
  const active=[...groups.values()].filter(g=>g.weight&&g.neighbors.size)
  for(let pass=0;pass<4;pass++){
    for(const g of active){
      g.next.set(0,0,0)
      for(const n of g.neighbors)g.next.add(n.pos)
      g.next.divideScalar(g.neighbors.size)
    }
    for(const g of active)g.pos.lerp(g.next,g.weight)
  }
  for(const [i,{pos}] of lookup)p.setXYZ(i,pos.x,pos.y,pos.z)
}
