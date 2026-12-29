import * as T from './three.module.min.js'

// Read the two Blender primitives. Both exports use packed float attributes,
// unsigned short indices and four relative position targets in the same order.
async function geometry(name){
  const r=await fetch('/assets/alps/'+name+'.glb.gz?v=portrait16')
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
  const [parts,map,lids]=await Promise.all([geometry(asset),loader.loadAsync(asset+'.webp'),loader.loadAsync('lids.webp')])
  lids.flipY=false
  lids.colorSpace=T.SRGBColorSpace
  const blink={value:0}
  map.flipY=false
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const root=new T.Group(),gaze=new T.Vector2()
  root.name='PassengerPortrait'
  const skin=new T.MeshStandardMaterial({map,roughness:.57,bumpMap:map,bumpScale:.00009,side:T.DoubleSide})
  skin.onBeforeCompile=s=>{
    s.uniforms.closedMap={value:lids}
    s.uniforms.blink=blink
    s.vertexShader='varying float travel; varying vec3 scalp;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      scalp=position*1000.;
    `)
    s.vertexShader=s.vertexShader.replace('#include <morphtarget_vertex>',`
      #include <morphtarget_vertex>
      travel=(position.y-transformed.y)/.171;
    `)
    s.fragmentShader='uniform sampler2D closedMap; uniform float blink; varying float travel; varying vec3 scalp;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      // Blend the side projection into the scan before the UVs stretch.
      float temple=smoothstep(43.,62.,abs(scalp.x))*smoothstep(-99.,-67.,scalp.z);
      vec2 local=vec2(.267+.00105*(scalp.z+60.),.637-.001*(scalp.y-60.));
      vec3 sideSkin=texture2D(map,local).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,sideSkin,temple);
      float hairY=scalp.y+2.6*sin(.12*scalp.x)+1.2*sin(.37*scalp.x);
      vec2 hairlineUV=vec2(.5+scalp.x*.0053+.002*(hairY-140.),clamp(.061-(hairY-139.)*.004,.004,.34));
      vec3 rootsColor=texture2D(map,hairlineUV).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,rootsColor,smoothstep(123.,138.,scalp.y));
      vec2 c=vec2(vMapUv.x<.5?.328:.674,.43);
      float mask=1.-smoothstep(.8,1.,length((vMapUv-c)/vec2(.127,.099)));
      float horizontal=(vMapUv.x-c.x)/.083;
      float top=.402+.035*horizontal*horizontal;
      float distanceToLash=vMapUv.y-top;
      float upper=1.-smoothstep(.005,.033,distanceToLash);
      float shift=.053*(1.-blink)*max(0.,1.-horizontal*horizontal)*upper;
      vec2 lidUV=vec2(vMapUv.x,((vMapUv.y+travel+shift)*1254.-384.)/300.);
      vec3 closed=texture2D(closedMap,lidUV).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,closed,mask*smoothstep(.08,.72,blink));
    `).replace('#include <opaque_fragment>',`
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=diffuseColor.rgb*(.125+.13*rim)+vec3(.063,.021,.012)*rim*rim;
      float side=smoothstep(42.,67.,abs(scalp.x));
      float jaw=1.-smoothstep(-9.,4.,scalp.y);
      outgoingLight*=1.-.27*side-.29*jaw;
      // Feather the warm shadow into the irregular edge of the hair.
      float edge=abs(scalp.x)/59.;
      float line=146.-19.*edge*edge*edge+2.2*sin(scalp.x*.13)+1.2*sin(scalp.x*.33);
      float roots=smoothstep(-13.,8.,scalp.y-line)*smoothstep(85.,119.,scalp.y);
      outgoingLight*=mix(vec3(1.),vec3(.49,.35,.27),roots);
      #include <opaque_fragment>
    `)
  }
  const eyes=new T.MeshPhysicalMaterial({map,roughness:.39,clearcoat:1,clearcoatRoughness:.08,side:T.DoubleSide})
  eyes.onBeforeCompile=s=>{
    s.uniforms.look={value:gaze}
    s.uniforms.blink=blink
    // Keep the iris round while the lids move over the cornea.
    s.vertexShader=s.vertexShader.replace('#include <morphtarget_vertex>',`
      #include <morphtarget_vertex>
      vMapUv.y+=(position.y-transformed.y)/.171;
    `)
    s.fragmentShader='uniform float blink; uniform vec2 look;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 center=vec2(vMapUv.x<.5?.329:.672,.42);
      float iris=1.-smoothstep(.032,.065,length(vMapUv-center));
      diffuseColor*=texture2D(map,vMapUv+look*iris);
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=.23*diffuseColor.rgb;
      outgoingLight*=1.-.64*blink;
      outgoingLight+=vec3(.4,.43,.46)*exp(-dot(vMapUv-center-vec2(.006,-.008),vMapUv-center-vec2(.006,-.008))*72000.)*(1.-blink);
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
      weights[0]=Math.min(face[0]*1.08,1);weights[1]=face[1];weights[2]=face[2];weights[3]=e.z*280
    }
    blink.value=face[0]
    gaze.set(e.x,e.y-.005)
  }
  return {root,animate}
}
