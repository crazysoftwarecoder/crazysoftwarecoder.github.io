// Adapted Microsoft Rocketbox, Male_Adult_07 and Female_Party_01.
// https://github.com/microsoft/Microsoft-Rocketbox (see rocketbox-license.txt)
// Blender world-space bind positions and UVs are stored in ten-thousandths.
// Facial and finger weights are folded into head and wrist for mobile.
import * as T from './three.module.min.js'

async function model(loader,name){
  const [data,...materials]=await Promise.all([
    fetch('/assets/alps/'+name+'.json').then(r=>r.json()),
    ...['body','head','opacity'].map(async part=>{
      const map=await loader.loadAsync(name+'-'+part+'.webp')
      map.colorSpace=T.SRGBColorSpace
      map.wrapS=map.wrapT=T.RepeatWrapping
      return new T.MeshStandardMaterial({map,roughness:.8,side:T.DoubleSide,
        alphaTest:part==='opacity'?.32:0})
    })
  ])
  const {bones,vertices,indices}=data
  const geo=new T.BufferGeometry()
  const pos=[],uv=[],joints=[],weights=[]
  for(let k=0;k<vertices.length;k+=13){
    for(let i=0;i<3;i++)pos.push(vertices[k+i]/10000)
    uv.push(vertices[k+3]/10000,vertices[k+4]/10000)
    joints.push(...vertices.slice(k+5,k+9))
    weights.push(...vertices.slice(k+9,k+13))
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geo.setIndex(indices.flat())
  let offset=0
  indices.forEach((a,i)=>{geo.addGroup(offset,a.length,i);offset+=a.length})
  geo.computeVertexNormals()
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
  return {mesh,rest,joint}
}

export function occupants(loader){
  return Promise.all(['driver','rider'].map(name=>model(loader,name)))
}
