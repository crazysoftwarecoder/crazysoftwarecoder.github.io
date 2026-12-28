// One pass of curved edge interpolation in bind space. Reuse each midpoint
// across adjacent triangles and keep the original expression controls.
export function refine(geo,deltas){
  const {position,normal,skinIndex,skinWeight,uv}=geo.attributes
  const pos=Array.from(position.array),st=Array.from(uv.array)
  const ids=Array.from(skinIndex.array),weights=Array.from(skinWeight.array)
  const source=geo.index.array,triangles=[],pairs=[],cache=new Map()
  const N=position.count
  function split(a,b){
    const key=Math.min(a,b)*N+Math.max(a,b)
    if(cache.has(key))return cache.get(key)
    const i=pos.length/3
    cache.set(key,i)
    pairs.push(a,b)
    // Project the midpoint onto the two endpoint tangent planes.
    let da=0,db=0,align=0
    for(let j=0;j<3;j++){
      const d=pos[3*b+j]-pos[3*a+j]
      da+=d*normal.array[3*a+j]
      db+=d*normal.array[3*b+j]
      align+=normal.array[3*a+j]*normal.array[3*b+j]
    }
    const curve=.105*Math.min(1,Math.max(0,align*2))
    for(let j=0;j<3;j++)pos.push((pos[3*a+j]+pos[3*b+j])*.5+
      curve*(db*normal.array[3*b+j]-da*normal.array[3*a+j]))
    for(let j=0;j<2;j++)st.push((st[2*a+j]+st[2*b+j])*.5)
    const blend=new Map()
    for(const v of [a,b])for(let j=v*4;j<v*4+4;j++)
      blend.set(ids[j],(blend.get(ids[j])||0)+weights[j]*.5)
    const sorted=[...blend].sort((l,r)=>r[1]-l[1])
    for(let j=0;j<4;j++){
      ids.push(sorted[j]?.[0]||0)
      weights.push(sorted[j]?.[1]||0)
    }
    return i
  }
  for(const group of geo.groups){
    const {start,count,materialIndex}=group
    group.start=triangles.length
    for(let j=start;j<start+count;j+=3){
      const a=source[j],b=source[j+1],c=source[j+2]
      // Preserve the thin alpha cards and eyelashes.
      if(materialIndex===2){triangles.push(a,b,c);continue}
      const u=split(a,b),v=split(b,c),w=split(c,a)
      triangles.push(a,u,w,u,b,v,w,v,c,u,v,w)
    }
    group.count=triangles.length-group.start
  }
  geo.setIndex(triangles)
  for(const [key,data] of Object.entries({position:pos,uv:st,skinIndex:ids,skinWeight:weights})){
    const attr=geo.attributes[key]
    geo.setAttribute(key,new attr.constructor(data,attr.itemSize))
  }
  geo.deleteAttribute('normal')
  geo.computeVertexNormals()
  for(const morph of deltas){
    const values=new Float32Array(pos.length)
    values.set(morph.array)
    for(let k=0;k<pairs.length;k+=2)for(let j=0;j<3;j++)
      values[3*(N+k/2)+j]=(values[3*pairs[k]+j]+values[3*pairs[k+1]+j])*.5
    morph.array=values
    morph.count=values.length/3
  }
}
