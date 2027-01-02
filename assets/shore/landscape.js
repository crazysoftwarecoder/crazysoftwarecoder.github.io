import * as T from '../alps/three.module.min.js'

// The tree crowns are three orthogonal-depth views rendered offline. Group
// them by view, with cutout foliage for correct sun shadows and occlusion.
// Share a gust field between the front beds, ground cover and tree crowns.
// Weight leaf motion by height so roots and tree trunks remain still.
const windTime={value:0}
// The same travelling gust as the hanging lights, sampled at each plant base.
const breeze=`
 float seaBreeze(vec2 root){
   float phase=windTime-root.x*.29+root.y*.12;
   return sin(phase*1.39)+.37*sin(phase*3.8);
 }
`
export function coastalLeaves(material){
 material.customProgramCacheKey=()=>'coastal-leaves'
 material.onBeforeCompile=shader=>{
   shader.uniforms.windTime=windTime
   shader.vertexShader='uniform float windTime; attribute vec4 bend;\n'+breeze+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float flutter=sin(windTime*4.6+bend.w+position.y*2.);
     float lean=seaBreeze(bend.xy)+.29*flutter;
     transformed+=bend.z*vec3(-lean,.37*flutter,.48*lean);
   `)
 }
}
function wind(material,canopy){
 const base=material.onBeforeCompile,key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+(canopy?'-crown':'-ground')
 material.onBeforeCompile=function(shader,renderer){
   base.call(this,shader,renderer)
   shader.uniforms.windTime=windTime
   shader.vertexShader='uniform float windTime;\n'+breeze+shader.vertexShader.replace('#include <project_vertex>',`
     vec3 point=(instanceMatrix*vec4(transformed,1.)).xyz;
     float gust=sin(point.x*.66+point.z*.23-windTime*1.51)+.48*sin(point.z*.93-point.x*.2-windTime*2.4);
     float flutter=sin(point.x*6.+point.z*7.8+windTime*4.9);
     float sway=${canopy?'smoothstep(.04,.68,position.y)*(-.014*seaBreeze(point.xz)+.004*gust+.0021*flutter)':'max(0.,position.y)*(.095*gust+.044*flutter)'};
     transformed.x+=sway;transformed.z+=sway*.34;
     #include <project_vertex>
   `)
 }
}
export function grove(scene,trees){
 const update=[]
 const loader=new T.TextureLoader(),dummy=new T.Object3D()
 const leafTexture=name=>{
   const map=loader.load('/assets/shore/'+name+'.webp')
   map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
   return map
 }
 for(const [name,scale] of [['olive',2.288],['jacaranda',1.79]]){
   const instances=trees.filter(t=>t.name===name)
   const distant=[]
   for(let j=0;j<3;j++){
     const mat=new T.MeshStandardMaterial({map:leafTexture(name+j),alphaTest:.39,side:T.DoubleSide,roughness:1})
     const geo=new T.PlaneGeometry(1,1,8,8)
     const {normal,position}=geo.attributes
     for(let i=0;i<normal.count;i++){
       normal.setXYZ(i,position.getX(i)*.29,.9,.24)
     }
     mat.onBeforeCompile=s=>{
       s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
         #include <normal_fragment_maps>
         normal *= faceDirection;
       `)
     }
     wind(mat,true)
     const mesh=new T.InstancedMesh(geo,mat,instances.length)
     instances.forEach(({x,z,h,angle},i)=>{
       dummy.position.set(x,h*.488,z);dummy.rotation.set(0,angle+j*2*Math.PI/3,0)
       dummy.scale.setScalar(h*scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
       mesh.setColorAt(i,new T.Color(.84,.98,.78).multiplyScalar(.86+.2*Math.abs(Math.sin(x))))
     })
     mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
     distant.push(mesh)
   }
   // Keep the photographic cutouts for the background. Near the camera
   // replace the entire silhouette with scanned branches and leaf clusters.
   const detail=detailedTrees(scene,name,instances,distant)
   detail.then(fn=>update.push(fn)).catch(err=>console.warn('Tree detail unavailable',err))
 }
 return (eye,renderer,t)=>{windTime.value=t;for(const refresh of update)refresh(eye,renderer)}
}
async function plantGeometry(id){
 const data=await new T.FileLoader().setResponseType('arraybuffer').loadAsync('/assets/shore/'+id+'.mesh')
 const [count,indices]=new Uint32Array(data,0,2)
 const geom=new T.BufferGeometry()
 let offset=8
 for(const [key,n] of [['position',3],['normal',3],['uv',2]]){
   geom.setAttribute(key,new T.BufferAttribute(new Float32Array(data,offset,count*n),n))
   offset+=4*count*n
 }
 geom.setIndex(new T.BufferAttribute(new Uint16Array(data,offset,indices),1))
 return geom
}
export async function gardenBeds(scene,renderer){
 let seed=2465
 const rnd=()=>(seed=seed*16807%2147483647)/2147483647
 const bush=[],daisies=[],grasses=[]
 for(const s of [-1,1]){
   for(let j=0;j<43;j++)bush.push([s*(16.65+rnd()*.63),-5+j*.919,.89+rnd()*.68])
   for(let j=0;j<27;j++)bush.push([s*(15.89+rnd()*.66),7+j*.998,.62+rnd()*.42])
   for(let j=0;j<35;j++)bush.push([s*(28+rnd()*11),12+rnd()*2,1+rnd()*.94])
   for(let j=0;j<20;j++)bush.push([s*(8+rnd()*10),52+rnd(),.7+rnd()*.9])
   for(let j=0;j<20;j++)bush.push([s*(7.94+rnd()),54+rnd()*16,.72+rnd()*.5])
   for(let j=0;j<300;j++){
     const z=7+rnd()*26
     daisies.push([s*(14.94+1.18*rnd()+.56*Math.sin(z*.63)),z,.37+rnd()*.52])
   }
 }
 for(let j=0;j<42;j++){
   const z=8+randomBorder(j)
   for(let k=0;k<6;k++)daisies.push([-5.24-rnd()*.64,z+rnd()*.31,.53+rnd()*.61])
   if(j%2===0)bush.push([-6.28-rnd()*.35,z,.46+rnd()*.42])
 }
 for(let j=0;j<200;j++){
   const z=7.8+rnd()*24
   const x=-.44+rnd()*.51
   daisies.push([x,z,.51+rnd()*.54])
   if(j%9===0)bush.push([x+.54,z,.57+rnd()*.11])
 }
 function randomBorder(j){return j*.55+rnd()*.56}
 for(let j=0;j<50;j++)bush.push([-17.3+34.6*rnd(),33.62+rnd(),1.17+rnd()*.51])
 for(let j=0;j<3800;j++){
   const x=-16+rnd()*32,z=7.62+rnd()*26
   if(x> -5.2&&x<-.84||x>1.9&&x<11.2&&z>18.6&&z<26.36||Math.abs(x-8.78)<.92&&z<22)continue
   grasses.push([x,z,.35+.6*rnd()])
 }
 // Clumps of beach grass on the upper, dry sand. Leave paths at the
 // stairs, pier and cross streets. Never place roots in the wash.
 for(let j=0;j<84;j++){
   const sign=j%2?1:-1
   const x=sign*(10+rnd()*64)
   if(Math.abs(Math.abs(x)-49)<6)continue
   const z=-7.25+rnd()*1.04
   for(let k=0;k<13;k++)grasses.push([x+rnd()*1.39,z+rnd()*.93,1.07+rnd()*1.25])
   if(j%3===0)bush.push([x,z+.78,.47+rnd()*.42])
 }
 const layout=new T.Object3D()
 await Promise.all([['shrub_02',bush],['flower_gazania',daisies],['grass_bermuda_01',grasses]].map(async([id,list])=>{
   const [geo,map]=await Promise.all([plantGeometry(id),new T.TextureLoader().loadAsync('/assets/shore/'+id+'.webp')])
   map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=4
   const mat=new T.MeshStandardMaterial({map,alphaTest:.39,side:T.DoubleSide,roughness:.93})
   wind(mat,false)
   const groups=new Map()
   for(const point of list){
     const [x,z]=point
     if(z>33&&z<35&&x>-5.58&&x<-.42)continue
     const key=Math.floor(x/13)+'/'+Math.floor(z/13)
     if(!groups.has(key))groups.set(key,[])
     groups.get(key).push(point)
   }
   for(const points of groups.values()){
     const mesh=new T.InstancedMesh(geo,mat,points.length)
     points.forEach(([x,z,h],i)=>{
       layout.position.set(x,z<7?-.027:.005,z);layout.rotation.set(0,6.28*rnd(),0)
       layout.scale.setScalar(h);layout.updateMatrix();mesh.setMatrixAt(i,layout.matrix)
       mesh.setColorAt(i,new T.Color(id==='shrub_02'?0xbff6a1:0xfffddd).multiplyScalar(.85+rnd()*.45))
     })
     mesh.castShadow=id!=='grass_bermuda_01';mesh.receiveShadow=true
     scene.add(mesh)
   }
   renderer.shadowMap.needsUpdate=true
 }))
}

async function detailedTrees(scene,name,instances,distant){
 const load=new T.TextureLoader()
 const [branches,crown,bark,leaves]=await Promise.all([
   plantGeometry(name+'Wood'),plantGeometry(name+'Leaf'),
   load.loadAsync('/assets/shore/rough_wood_diff.jpg'),
   load.loadAsync('/assets/shore/jacaranda_tree_leaves.webp')
 ])
 bark.wrapS=bark.wrapT=T.RepeatWrapping;bark.colorSpace=T.SRGBColorSpace
 leaves.flipY=false;leaves.colorSpace=T.SRGBColorSpace;leaves.anisotropy=4
 const wood=new T.MeshStandardMaterial({map:bark,color:0xbea588,side:T.DoubleSide})
 const sprays=new T.MeshStandardMaterial({map:leaves,alphaTest:.26,side:T.DoubleSide,roughness:.93})
 sprays.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     normal *= faceDirection;
   `)
 }
 wind(sprays,true)
 const dummy=new T.Object3D()
 const near=[new T.InstancedMesh(branches,wood,instances.length),new T.InstancedMesh(crown,sprays,instances.length)]
 for(const obj of near){
   obj.count=0;obj.castShadow=obj.receiveShadow=true;scene.add(obj)
 }
 const saved=distant.map(m=>m.instanceMatrix.array.slice())
 const savedColors=distant.map(m=>m.instanceColor.array.slice())
 const prev=new T.Vector3(Infinity,Infinity,Infinity)
 const visible=new Set()
 let first=true
 return (eye,renderer)=>{
   if(prev.distanceToSquared(eye)<.81)return
   prev.copy(eye)
   let changed=first
   first=false
   instances.forEach(({x,z},i)=>{
     const d=(x-eye.x)**2+(z-eye.z)**2+eye.y**2
     if(visible.has(i)&&d>33**2){visible.delete(i);changed=true}
     if(!visible.has(i)&&d<28**2){visible.add(i);changed=true}
   })
   if(!changed)return
   let high=0,low=0
   instances.forEach(({x,z,h,angle},i)=>{
     if(visible.has(i)){
       dummy.position.set(x,-.032,z);dummy.rotation.set(0,angle,0)
       dummy.scale.set(h*.82,h,h*.82);dummy.updateMatrix()
       for(const obj of near)obj.setMatrixAt(high,dummy.matrix)
       near[1].setColorAt(high,new T.Color(name==='olive'?0xa1ac88:0xa8cf86).multiplyScalar(1.74+.56*Math.cos(x)))
       high++
     }else{
       distant.forEach((m,j)=>{
         m.instanceMatrix.array.set(saved[j].subarray(16*i,16*i+16),16*low)
         m.instanceColor.array.set(savedColors[j].subarray(3*i,3*i+3),3*low)
       })
       low++
     }
   })
   for(const obj of [...near,...distant]){
     obj.count=near.includes(obj)?high:low
     obj.instanceMatrix.needsUpdate=true
     if(obj.instanceColor)obj.instanceColor.needsUpdate=true
     obj.computeBoundingSphere()
   }
   renderer.shadowMap.needsUpdate=true
 }
}

// Under the taller scanned tufts, bend individual grass blades in the same
// direction as the trees. Cluster in patches and clip around the stone paths.
export function lawn(scene){
 let seed=971
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 const shape=new T.BufferGeometry()
 shape.setAttribute('position',new T.Float32BufferAttribute([
   -.058,0,0, .058,0,0, -.034,.61,.093, .034,.61,.093, 0,1,.34
 ],3))
 shape.setAttribute('normal',new T.Float32BufferAttribute([
   -.3,.92,0,.3,.92,0,-.2,.91,-.31,.2,.91,-.31,0,.8,-.53
 ],3))
 shape.setAttribute('color',new T.Float32BufferAttribute([
   .22,.36,.16,.22,.36,.16,.71,.81,.51,.71,.81,.51,1.35,1.25,.82
 ],3))
 shape.setIndex([0,1,2,2,1,3,2,3,4])
 const turf=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.99})
 turf.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal *= faceDirection;
   `)
 }
 wind(turf,false)
 const dummy=new T.Object3D(),color=new T.Color()
 const patches=[]
 for(let i=0;i<6;i++)for(let j=0;j<5;j++){
   const ox=-16.5+i*5.5,oz=7.94+j*5.1
   const mesh=new T.InstancedMesh(shape,turf,7200)
   let index=0
   for(let k=0;k<7200;k++){
     const x=ox+5.5*random(),z=oz+5.1*random()
     if(x>-5.06&&x<-.94||x>2&&x<11&&z>19.41&&z<26.21)continue
     if(Math.abs(x-8.76)<.84&&z<20.94&&Math.abs((z-3.12)/1.22-Math.round((z-3.12)/1.22))<.46)continue
     if(x>1.47&&x<7.72&&Math.abs(z-18.95)<.58)continue
     const patch=.5+.25*Math.cos(x*1.61+z*.85)+.25*Math.sin(x*.94-z*1.58)
     const height=.033+.035*random()+.039*patch
     dummy.position.set(x,-.003,z)
     dummy.scale.setScalar(height)
     dummy.rotation.set((random()-.5)*.59,random()*6.283,0)
     dummy.updateMatrix()
     mesh.setMatrixAt(index,dummy.matrix)
     color.setRGB(.097+.088*patch,.186+.07*patch,.051).multiplyScalar(.67+random()*.68)
     mesh.setColorAt(index++,color)
   }
   mesh.count=index
   if(!index)continue
   mesh.receiveShadow=true;mesh.computeBoundingSphere();patches.push(mesh);scene.add(mesh)
 }
 return eye=>{
   for(const patch of patches){
     const distance=patch.boundingSphere.center.distanceTo(eye)
     patch.visible=distance<22
   }
 }
}
