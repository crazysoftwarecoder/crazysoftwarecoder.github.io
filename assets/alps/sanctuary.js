import {model} from './lakeside.js?v=gallery1'
import * as T from './three.module.min.js'

// A glacial outcrop on the first sweep. Keep the bank and water shader
// in the same local coordinates so shallow water follows the actual island.
export const islandStation=338, islandOffset=38
export function sanctuary(scene,point,heading,stone,grass){
  const island=new T.Group()
  island.position.copy(point(islandStation,islandOffset))
  island.position.y=-3.6
  island.rotation.y=-heading(islandStation)
  island.userData.lakeside=true
  const pos=[],uv=[],colors=[],faces=[]
  const rings=[[0,2.55],[.42,2.55],[.58,2.39],[.68,2.16],[.76,1.51],[.85,.81],[.92,.28],[1,-.1],[1.13,-1.24]]
  const segments=112
  rings.forEach(([r,h],j)=>{
    for(let i=0;i<segments;i++){
      const a=i*Math.PI*2/segments
      const irregular=.074*Math.sin(3*a)+.05*Math.cos(7*a)+.03*Math.sin(13*a)+.014*Math.sin(29*a)
      const radius=r*(1+irregular*r)
      const x=radius*15*Math.cos(a),z=radius*23*Math.sin(a)
      const y=h+Math.min(1,Math.max(0,(r-.48)*3))*(.26*Math.sin(5*a+r*8)+.12*Math.cos(37*a))
      pos.push(x,y,z);uv.push(x*.154,(z+y*.58)*.154)
      const tint=new T.Color(j<4?0xabad65:j===4?0x989053:j<7?0xbdb8a8:0x746d5b)
      colors.push(...tint.multiplyScalar(1+.12*Math.sin(21*a)).toArray())
      if(j){
        const k=j*segments+i,n=j*segments+(i+1)%segments
        faces.push(k-segments,n-segments,k,k,n-segments,n)
      }
    }
  })
  const bank=new T.BufferGeometry()
  bank.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  bank.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  bank.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  bank.setIndex(faces)
  bank.addGroup(0,segments*18,0)
  bank.addGroup(segments*18,faces.length-segments*18,1)
  bank.computeVertexNormals()
  const surface=new T.Mesh(bank,[grass,stone].map(map=>new T.MeshStandardMaterial({map,vertexColors:true,roughness:.95})))
  surface.receiveShadow=true
  island.add(surface)
  scene.add(island)
  return island
}

// Share the highway's wind and material clocks. One instance buffer per
// species, with a small break in the pines on the side facing the road.
export function plantBank(island,{treeShapes,leaves,wood,trunk,broadleaf,shrub,tuft,grassMaterial,rock,formations}){
  const groups=new Map(),node=new T.Object3D()
  let seed=47
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function add(geo,material,x,y,z,w,h,d){
    node.position.set(x,y,z)
    node.rotation.y=rnd()*6.283
    node.scale.set(w,h,d)
    node.updateMatrix()
    if(!groups.has(geo))groups.set(geo,{material,matrices:[]})
    groups.get(geo).matrices.push(node.matrix.clone())
  }
  for(const [x,z,h,type] of [[-4,-13,11,2],[-6,-10,8,0],[.9,-14,12,1],[3,-13,7,0],[6,-9,14,2],[8,-5,10,0],[8,3,13,2],[7,7,8,1],[5,11,11,0],[-8,10,4.5,2]]){
    const w=h*(.75+.27*rnd())
    add(trunk,wood,x,1.77,z,h,h,h)
    add(treeShapes[type],leaves,x,1.77,z,w,h,w)
  }
  add(broadleaf.geometry,broadleaf.material,-8.5,1.71,7,4.7,5,4)
  add(broadleaf.geometry,broadleaf.material,1,1.91,14,4,5,5)
  for(let i=0;i<270;i++){
    const a=rnd()*Math.PI*2
    const r=.56+.19*rnd()
    const x=r*15*Math.cos(a),z=r*23*Math.sin(a)
    if(z>0&&Math.abs(x)<1.6)continue
    const y=2.33-Math.max(0,r-.58)*5.2
    const size=.73+rnd()*1.24
    if(i<67){
      add(shrub.geometry,shrub.material,x,y-.36,z,size,.91*size,size)
    }else add(tuft,grassMaterial,x,y-.14,z,size,size,size)
  }
  for(let i=0;i<128;i++){
    const a=rnd()*Math.PI*2
    const r=.94+.091*rnd()+.074*Math.sin(3*a)+.05*Math.cos(7*a)+.03*Math.sin(13*a)
    const w=.32+rnd()**2*1.35
    if(Math.sin(a)>0&&Math.abs(Math.cos(a))<.12)continue
    add(formations[i%3],rock,15*r*Math.cos(a),.03,23*r*Math.sin(a),w,w*.62,w*.84)
  }
  for(const [geo,{material,matrices}] of groups){
    const mesh=new T.InstancedMesh(geo,material,matrices.length)
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
    mesh.castShadow=material!==grassMaterial
    mesh.receiveShadow=true
    if(material.windDepth)mesh.customDepthMaterial=material.windDepth
    island.add(mesh)
  }
}

// Small wayside church in the foothills style. Local +Z faces the approach.
// Bake the entire nave, clock, lantern and pier into one vertex-coloured mesh.
export function chapel(island,plaster){
  const {box,face,rod,part,bake}=model()
  const lime=0xf4e5c6,trim=0xfff4d9,stone=0x978677,oak=0x523428
  const copper=0x39504e,slate=0x343338,bronze=0xd7a259,shade=0x544b45
  const pi=Math.PI
  const lathe=(x,z,profile,col,n=24)=>{
    const geo=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n)
    part(geo,new T.Vector3(x,0,z),new T.Vector3(1,1,1),new T.Quaternion(),col)
    geo.dispose()
  }
  // Recessed round-headed lancets, with a limestone surround and sill.
  function arch(cx,y,cz,direction,w,h,door=false){
    const c=Math.cos(direction),s=Math.sin(direction)
    const at=(u,v,d)=>[cx+c*u+s*d,y+v,cz-s*u+c*d]
    const panel=(u,v,d,b,l,t,color)=>box(...at(u,v,d),b,l,t,color,direction)
    const radius=w/2
    panel(0,h/2,0,w,h,.12,door?oak:0x293537)
    for(const sign of [-1,1])panel(sign*(radius+.065),h/2,.03,.13,h,.16,trim)
    for(let j=0;j<12;j++){
      const arc=(k,r)=>at(Math.cos(pi*k/12)*r,h+Math.sin(pi*k/12)*r,.06)
      face(arc(j,0),arc(j,radius),arc(j+1,radius),arc(j+1,0),door?oak:0x232c2a)
      face(arc(j,radius),arc(j,radius+.14),arc(j+1,radius+.14),arc(j+1,radius),trim)
    }
    panel(0,0,.06,w+.38,.13,.28,stone)
    panel(0,h*.5,.074,.057,h,.036,door?shade:bronze)
    if(!door)for(let j=1;j<=3;j++)panel(0,h*j/4,.074,w,.044,.038,stone)
  }
  box(0,2.48,0,7.8,.7,13.2,stone)
  box(0,5.55,0,7.32,5.7,12.8,lime)
  for(const side of [-1,1]){
    for(const z of [-4.49,-1.3,1.86,4.59])arch(3.66*side,4.39,z,side*pi/2,1.02,2.21)
    for(const z of [-6.27,6.27])box(3.66*side,5.55,z,.23,5.63,.43,trim)
    box(3.68*side,8.1,0,.28,.23,13.17,shade)
    box(3.68*side,7.9,0,.24,.19,13.12,trim)
    face([-3.66,8.39,6.4*side],[3.66,8.39,6.4*side],[0,12.22,6.4*side],[0,12.22,6.4*side],lime)
    const roof=(t,z)=>[t*4.23*side,12.45-4.26*t,z]
    for(let i=0;i<30;i++){
      const a=i/30,b=(i+1)/30
      face(roof(a,-6.91),roof(b,-6.91),roof(b,6.91),roof(a,6.91),[0x554846,0x554b46,0x4f4441,0x493f3c][i%4])
    }
    for(const z of [-6.88,6.88])rod(roof(0,z),roof(1,z),.124,oak)
  }
  rod([0,12.45,-7],[0,12.45,7],.135,slate)
  arch(0,2.8,6.4,0,1.73,2.27,true)
  for(let j=0;j<4;j++)box(0,2.76-.135*j,6.73+j*.34,2.6+.21*j,.31,.44,stone)
  // Square campanile with stepped cornices and paired belfry openings.
  const x=-4.03,z=2.37
  box(x,8.14,z,3.65,11.77,3.65,lime)
  for(const y of [2.83,8.93,11.43,13.73]){
    box(x,y,z,3.98,.13,3.98,stone)
    box(x,y+.13,z,4.08,.16,4.08,trim)
  }
  for(let n=0;n<4;n++){
    const a=n*pi/2,s=Math.sin(a),c=Math.cos(a)
    const at=(dx,y,d)=>[x+c*dx+s*d,y,z-s*dx+c*d]
    arch(...at(0,11.84,1.825),a,1.11,1.13)
    for(let j=0;j<6;j++)box(...at(0,11.98+j*.18,1.914),1.09,.088,.093,oak,a)
    const dial=(b,r,d)=>at(r*Math.sin(b),10.29+r*Math.cos(b),d)
    for(let j=0;j<32;j++){
      const b=pi*j/16
      face(dial(0,0,1.85),dial(b,.83,1.85),dial(b+pi/16,.83,1.85),dial(0,0,1.85),slate)
      rod(dial(b,.84,1.87),dial(b+pi/16,.84,1.87),.045,bronze)
    }
    for(let j=0;j<12;j++)rod(dial(pi*j/6,.62,1.89),dial(pi*j/6,.74,1.89),.034,trim)
    for(const [b,r] of [[-1.3,.49],[1.05,.65]])rod(dial(0,0,1.93),dial(b,r,1.93),.052,bronze)
  }
  box(x,14,z,4.22,.16,4.22,copper)
  const dome=[[2.12,14],[1.83,14.27],[1.79,14.7],[1.92,15.3],[1.84,15.94],[1.57,16.44],[.87,17.06],[.61,17.56],[.82,17.69]]
  lathe(x,z,dome,copper)
  for(let i=0;i<12;i++){
    const pt=([r,y])=>[x+r*Math.cos(i*pi/6),y,z+r*Math.sin(i*pi/6)]
    for(let j=1;j<dome.length;j++)rod(pt(dome[j-1]),pt(dome[j]),.024,0x647772)
    if(i%2===0)rod(pt([.58,17.6]),pt([.58,18.76]),.108,oak)
  }
  lathe(x,z,[[.79,18.62],[.57,18.88],[.72,19.22],[.68,19.6],[.39,19.93],[.1,20.44],[.04,20.7]],copper)
  lathe(x,z,[[.02,20.58],[.19,20.77],[.02,20.96]],bronze)
  rod([x,20.79,z],[x,22.2,z],.042,bronze)
  rod([x-.49,21.69,z],[x+.49,21.69,z],.042,bronze)
  // Glazed rose window, limestone band and the sheltered oak entrance.
  const rose=(a,r,d)=>[r*Math.cos(a),8.34+r*Math.sin(a),6.42+d]
  for(let i=0;i<32;i++){
    const a=i*pi/16,b=a+pi/16
    face(rose(a,0,0),rose(a,.86,0),rose(b,.86,0),rose(b,0,0),0x31424a)
    rod(rose(a,.96,.058),rose(b,.96,.058),.12,stone)
    rod(rose(a,.83,.085),rose(b,.83,.085),.045,trim)
    if(i%4===0)rod(rose(a,0,.04),rose(a,.82,.04),.034,bronze)
  }
  for(const side of [-1,1]){
    arch(2.31*side,4.05,6.41,0,.68,1.81)
    rod([0,11.89,6.42],[3.61*side,8.26,6.42],.11,stone)
    box(1.23*side,4.35,7.39,.16,3.13,.16,oak)
    face([0,6.45,6.36],[1.53*side,5.71,6.36],[1.53*side,5.71,7.85],[0,6.45,7.85],copper)
    rod([0,6.45,7.84],[1.54*side,5.71,7.84],.105,oak)
    rod([1.23*side,5.39,7.39],[.47*side,6.15,7.39],.072,oak)
  }
  // Descent from the nave to a timber boat landing.
  for(let j=0;j<34;j++){
    const level=2.55-2.12*T.MathUtils.smoothstep(j,12,33)
    const d=7.88+j*.435
    box(0,level-.23,d,2.02,.52,.46,j%2?0xa08d73:0xb3a18c)
    for(const side of [-1,1]){
      if(j%3===0){
        const y=2.55-2.12*T.MathUtils.smoothstep(j-3,12,33)
        box(side,level+.33,d,.094,1.23,.094,oak)
        if(j)rod([side,level+.89,d],[side,y+.89,d-1.305],.064,oak)
      }
    }
  }
  for(let j=0;j<31;j++)box(0,.42,22.54+j*.219,2.11,.13,.209,j%3?0x906a4d:0x825335)
  for(let i=0;i<5;i++)for(const side of [-1,1])rod([side,-1,22.64+i*1.57],[side,.79,22.64+i*1.57],.119,oak)
  const finish=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.8})
  // Continuous local coordinates across baked fittings. Modulate the plaster
  // and stone with a low-frequency wash and fine pitting from the scree map.
  finish.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:plaster}
    shader.vertexShader='varying vec3 building;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      building=position;`)
    shader.fragmentShader='uniform sampler2D grain; varying vec3 building;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 wall=vec2(building.x+building.z,building.y+.14*building.z);
      float fleck=texture2D(grain,wall*.23).g;
      float stain=texture2D(grain,wall*vec2(.1,.032)).r;
      float apron=1.-smoothstep(2.7,4.3,building.y+.54*stain);
      diffuseColor.rgb*=clamp(.84+.51*fleck+.23*stain,.76,1.22)*(1.-.23*apron);
      diffuseColor.rgb*=1.-.18*exp(-abs(building.y-7.89)*3.);`)
  }
  const church=new T.Mesh(bake(),finish)
  church.castShadow=church.receiveShadow=true
  island.add(church)
}
