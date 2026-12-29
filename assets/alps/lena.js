import * as T from './three.module.min.js'

// Read the two Blender primitives. Both exports use packed float attributes,
// unsigned short indices and four relative position targets in the same order.
async function geometry(name){
  const r=await fetch('/assets/alps/'+name+'.glb.gz')
  if(!r.ok)throw Error('Missing '+name)
  let data=await r.arrayBuffer()
  if(new Uint8Array(data)[0]===31)
    data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const size=new DataView(data).getUint32(12,true)
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,size)))
  function attribute(i,n){
    const a=doc.accessors[i],view=doc.bufferViews[a.bufferView]
    const ArrayType=a.componentType===5123?Uint16Array:Float32Array
    return new T.BufferAttribute(new ArrayType(data,28+size+(view.byteOffset||0)+(a.byteOffset||0),a.count*n),n)
  }
  return doc.meshes.map(({name,primitives:[p]})=>{
    const g=new T.BufferGeometry(),a=p.attributes
    g.setAttribute('position',attribute(a.POSITION,3))
    g.setAttribute('normal',attribute(a.NORMAL,3))
    g.setAttribute('uv',attribute(a.TEXCOORD_0,2))
    g.setIndex(attribute(p.indices,1))
    g.morphTargetsRelative=true
    g.morphAttributes.position=p.targets.map(t=>attribute(t.POSITION,3))
    return {name,g}
  })
}

export async function portrait(loader,light=matchMedia('(pointer:coarse)').matches){
  const asset=light?'lena-light':'lena'
  const [parts,map]=await Promise.all([geometry(asset),loader.loadAsync(asset+'.webp')])
  map.flipY=false
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const root=new T.Group(),gaze=new T.Vector2()
  root.name='PassengerPortrait'
  const skin=new T.MeshStandardMaterial({map,roughness:.57,bumpMap:map,bumpScale:.00009,side:T.DoubleSide})
  skin.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 scalp;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      scalp=position*1000.;
    `)
    s.fragmentShader='varying vec3 scalp;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=diffuseColor.rgb*(.19+.15*rim)+vec3(.063,.021,.012)*rim*rim;
      // Feather the warm shadow into the irregular edge of the hair.
      float edge=abs(scalp.x)/59.;
      float line=146.-19.*edge*edge*edge+2.2*sin(scalp.x*.13)+1.2*sin(scalp.x*.33);
      float roots=smoothstep(-9.,11.,scalp.y-line)*smoothstep(85.,119.,scalp.y);
      outgoingLight*=mix(vec3(1.),vec3(.48,.36,.27),roots);
      #include <opaque_fragment>
    `)
  }
  const eyes=new T.MeshPhysicalMaterial({map,roughness:.39,clearcoat:1,clearcoatRoughness:.08,side:T.DoubleSide})
  eyes.onBeforeCompile=s=>{
    s.uniforms.look={value:gaze}
    s.fragmentShader='uniform vec2 look;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 center=vec2(vMapUv.x<.5?.329:.672,.42);
      float iris=1.-smoothstep(.032,.065,length(vMapUv-center));
      diffuseColor*=texture2D(map,vMapUv+look*iris);
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=.25*diffuseColor.rgb;
      #include <opaque_fragment>
    `)
  }
  for(const {name,g} of parts){
    const piece=new T.Mesh(g,name==='Eyes'?eyes:skin)
    root.add(piece)
  }
  function animate(face,e){
    for(const m of root.children){
      const weights=m.morphTargetInfluences
      weights[0]=face[0];weights[1]=face[1];weights[2]=face[2];weights[3]=e.z*280
    }
    gaze.set(e.x,e.y-.005)
  }
  return {root,animate}
}
