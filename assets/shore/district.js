import {towers} from './downtown.js'
import {grove} from './landscape.js?v=2'
import {glazing} from './windows.js'
import * as T from '../alps/three.module.min.js'
import {roadCar} from '../alps/roadcar.js'

// Local metres. The Pacific lies south (-Z). The lot runs from the beach to
// Ocean Avenue at Z=43. Bay Street ends at a residential T junction on Cedar Street.
export const streets=[-49,0,49]
export const avenues=[43,81]
export function onLand(x,z){
 if(z<=-11.65||Math.abs(x)>82||z>125)return false
 if(z< -7.9||Math.abs(x)<18&&z<37)return true
 if(avenues.some(a=>Math.abs(z-a)<7.4))return true
 return z> -8&&streets.some(a=>Math.abs(x-a)<7.1&&(a!==0||z>36&&z<88))
}
export function district(scene,{block,shade,palm,plant,box,rod,timber,rail,teak,trim,cream,sofa,seats,flax,lantern}){
 const {PI,cos,sin}=Math
 let seed=4827
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const batches=new Map(),m=new T.Object3D(),loader=new T.TextureLoader()
 const cube=new T.BoxGeometry(),pole=new T.CylinderGeometry(.5,.5,1,10)
 const foliage=new T.IcosahedronGeometry(.5,1)
 const plain=new T.MeshStandardMaterial({roughness:.81})
 const metal=new T.MeshStandardMaterial({roughness:.33,metalness:.57})
 const windows=glazing(),trees=[]
 const lamps=new T.MeshBasicMaterial({color:0xffefbd})
 const white=0xf1e9d9,wood=0x704737,iron=0x273038
 function texture(file,linear=false){
   const map=loader.load('/assets/'+file+'.jpg')
   map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8
   if(!linear)map.colorSpace=T.SRGBColorSpace
   return map
 }
 function surface(id,uv=1,alps=false){
   const path=alps?'alps/':'shore/',suffix=alps?'_1k':''
   const map=texture(path+id+'_diff'+suffix),normalMap=texture(path+id+'_nor_gl'+suffix,true)
   map.repeat.set(uv,uv);normalMap.repeat.copy(map.repeat)
   return new T.MeshStandardMaterial({map,normalMap,roughness:.84})
 }
 const stucco=surface('white_plaster_02',3),clay=surface('clay_roof_tiles_02',4)
 const leaves=surface('leafy_grass'),grass=surface('grass_ground'),stone=surface('concrete_pavement_02')
 const asphalt=surface('asphalt_02',1,true)
 // Batch repeated architecture by material and geometry, retaining per-instance tint.
 function part(g,mat,c,x,y,z,w,h,d,ry=0,rx=0,rz=0){
   const key=g.id+'-'+mat.id
   if(!batches.has(key))batches.set(key,{g,mat,items:[]})
   m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz,'YXZ');m.updateMatrix()
   batches.get(key).items.push([m.matrix.clone(),new T.Color(c)])
 }
 const b=(...args)=>part(cube,...args)
 const post=(x,z,h,r,color=iron)=>part(pole,metal,color,x,h/2,z,r,h,r)
 function ground(x,z,w,d,y,mat,color,tile){
   const g=new T.PlaneGeometry(w,d);g.rotateX(-PI/2)
   const uv=g.attributes.uv
   for(let i=0;i<4;i++)uv.setXY(i,uv.getX(i)*w/tile,uv.getY(i)*d/tile)
   const mesh=new T.Mesh(g,mat.clone());mesh.material.color.set(color)
   mesh.position.set(x,y,z);mesh.receiveShadow=true;scene.add(mesh)
 }
 // Prairie grasses and hedging, with individual shoots along the near fence.
 function hedge(x,z,w,d,h){
   const count=Math.ceil(Math.max(w,d)*1.35)
   for(let i=0;i<count;i++){
     const u=(i+.5)/count-.5
     part(foliage,leaves,new T.Color(.28,.61,.23).multiplyScalar(.7+random()*.65),
      x+(w>d?w*u:0),h*.39,z+(d>w?d*u:0),1.42,h*(1.31+random()*.32),1.45,random()*3)
   }
 }
 function tree(x,z,h){
   trees.push({x,z,h,angle:random()*PI,name:x<0?'olive':'jacaranda'})
   if(onLand(x,z))block(x,z,.48,.48,false)
 }
 // A shared fan palm crown for the boulevard and distant lots.
 const blades=[]
 for(let j=0;j<27;j++){
   const a=j*2.4,R=1.85+random()*1.52,s=j*.118-1.88
   const pt=(u,v)=>[R*u*cos(a)-sin(a)*v,3.2*u*(1-u)+s*u-.64*Math.abs(v),R*u*sin(a)+cos(a)*v]
   for(let k=0;k<14;k++){
     const u=k/14,w=.49*sin(PI*(u+.032))*(.68+.32*random())
     for(const sign of [-1,1])blades.push(...pt(u,0),...pt(u+.084,0),...pt(u+.106,w*sign),...pt(u+.106,w*sign),...pt(u+.084,0),...pt(u+.155,w*.88*sign))
   }
 }
 const crown=new T.BufferGeometry();crown.setAttribute('position',new T.Float32BufferAttribute(blades,3));crown.computeVertexNormals()
 const fronds=plain.clone();fronds.side=T.DoubleSide
 const trunk=new T.CylinderGeometry(.128,.245,1,9)
 const bark=surface('palm_bark')
 for(const m of [bark.map,bark.normalMap])m.repeat.set(1,6)
 function fan(x,z,h){
   const lean=random()*.13-.065
   part(trunk,bark,0xeed9bd,x-h*lean/2,h/2,z,1,h,1,0,0,lean)
   part(crown,fronds,random()<.45?0x455727:0x526635,x-h*lean,h,z,1,1,1,random()*PI)
   if(onLand(x,z))block(x,z,.44,.44,false)
 }
 ground(0,150,660,294,-.019,grass,0xacea86,7)
 ground(0,22,36,29.5,.002,grass,new T.Color(.76,1.33,.61),5.8)
 ground(-3,20.68,3.96,36,.033,stone,0xfff4e5,3.95)
 ground(-3,1,3.95,7,.026,stone,0xe4dbcf,3.6)
 for(let i=0;i<15;i++)ground(8.76,3.12+i*1.22,1.6,1.075,.032,stone,white,2.8)
 for(let i=0;i<4;i++)ground(6.97-i*1.57,18.95,1.4,1.075,.032,stone,white,2.8)
 for(const x of [-17.8,17.8]){
   b(plain,wood,x,.79,14.4,.09,1.56,40.5)
   block(x,14.4,.14,40.5,false)
   for(let z=-5.75;z<35;z+=2.5)b(plain,iron,x,.86,z,.15,1.72,.13)
   for(let i=0;i<10;i++)b(stucco,0xb99073,x,.102+i*.159,14.4,.11,.137,40.5)

 }
 for(const [x,w] of [[-11.62,12.4],[8.64,18.42]]){
   b(stucco,white,x,.73,34.7,w,1.46,.23);block(x,34.7,w,.27,false)
   b(plain,wood,x,1.49,34.7,w+.09,.085,.32);
 }
 for(const x of [-5.35,-.65]){
   b(stucco,white,x,.97,34.7,.47,1.94,.47);b(metal,iron,x,1.98,34.7,.54,.09,.54)
   b(lamps,white,x,2.13,34.7,.21,.27,.21)
 }
 for(const [x,z,h] of [[-14,11,8],[-13,29,10],[14,28,8],[14,10,7],[-8,32,6]]){
   tree(x,z,h);block(x,z,.44,.44,false)
 }
 for(const [x,z,h] of [[-9,10,12],[13,14,11],[12,31,15],[-14.5,22,10],[1,32,12]])palm(x,z,h,1.15)
 for(let i=0;i<22;i++)plant((i%2?1:-1)*15.78,0,8+i*1.07,.73+random()*.54,true)
 // Open cedar pergola, garden sofa and a circular fire bowl.
 ground(6.5,22.8,8.8,6.56,.045,stone,0xffe7c8,3.6)
 for(const x of [2.5,10.5])for(const z of [19.9,25.7]){
   box(x,1.53,z,.18,3.06,.18,teak);block(x,z,.18,.18,false)
   rod([x,2.28,z],[x+(x<6?1:-1),2.93,z],.068,rail)
 }
 for(const z of [19.9,25.7])box(6.5,3,z,8.65,.18,.195,trim)
 for(let i=0;i<22;i++)box(2.3+i*.4,3.18,22.8,.124,.195,6.59,teak)
 sofa(6.5,.06,24.66,PI,flax);seats.at(-1).garden=true
 const lip=new T.LatheGeometry([[.43,.046],[.49,.046],[.5,.089],[.57,.108],[.7,.202],[.797,.343],[.839,.45],[.838,.47],[.821,.49],[.707,.49],[.675,.475],[.656,.417],[.65,.32]].map(pair=>new T.Vector2(...pair)),96)
 part(lip,stone,0xd7c5ab,6.5,0,22.36,1,1,1)
 part(new T.CylinderGeometry(.668,.65,.036,96),metal,iron,6.5,.441,22.36,1,1,1)
 shade(6.5,.049,22.36,2.1,2.1)
 for(let i=0;i<47;i++)part(foliage,plain,i%3?0x4d4945:0x322e2b,6.5+.58*Math.sqrt(random())*cos(i),.488,22.36+.58*Math.sqrt(random())*sin(i),.173,.137,.182)
 block(6.5,22.36,1.67,1.67,false)
 for(const x of [3.22,9.78]){lantern(x,.05,20.97);plant(x,.05,24.9,1.26)}
 // Reuse the blog's original car geometry with local plates.
 function park(i,x,z,angle){
   const {root}=roadCar(i)
   root.position.set(x,.041,z);root.rotation.y=angle
   root.traverse(o=>{
     if(!o.isMesh)return
     o.material.userData.automotive=true
     if(o.material.map?.isCanvasTexture){
       const c=o.material.map.image,g=c.getContext('2d')
       g.fillStyle='#f5f2e4';g.fillRect(0,0,256,56);g.textAlign='center'
       g.font='italic bold 17px Georgia';g.fillStyle='#b73332';g.fillText('California',128,16)
       g.fillStyle='#173058';g.font='bold 35px monospace';g.fillText(i===0?'PACIFIC':'7SRF'+(417+i),128,50)
       o.material.map.needsUpdate=true
     }
   })
   const along=Math.abs(cos(angle))>.5
   scene.add(root);shade(x,.038,z,along?3.25:6.2,along?6.2:3.3)
   block(x,z,along?2.05:4.88,along?4.88:2.05,false)
 }
 park(0,-3,1.22,PI)
 for(const [i,x,z] of [[5,16,39.8],[7,-24,46.27],[3,34,46.24],[10,-36,39.8],[1,12,77.7],[6,-17,84.3]])park(i,x,z,PI/2)
 for(const [i,x,z] of [[8,-3.48,59],[4,3.47,68],[11,-3.48,72],[2,45.53,19],[10,-45.53,28],[9,-52.48,63],[6,45.53,96],[5,-45.53,111]])park(i,x,z,x%49<0?0:PI)
 // Asphalt, curb cuts, sidewalk joints, lane paint and zebra crossings.
 for(const z of avenues){
   ground(0,z,440,9.6,.027,asphalt,0x9ba0a4,5.5)
   for(const side of [-1,1]){
     for(const [x,w] of [[-118,127],[-24.5,38],[24.5,38],[118,127]]){
       if(z===43&&x===-24.5&&side<0){
         ground(-25.26,36.9,36.48,2.6,.059,stone,white,3.5)
         b(plain,0xb9b6aa,-25.26,.026,38.14,36.48,.107,.21)
         ground(-3,36.87,8,2.65,.037,stone,0xf7e7d1,3.5)
       }else{
         ground(x,z+6.1*side,w,2.6,.059,stone,white,3.5)
         b(plain,0xb9b6aa,x,.026,z+4.86*side,w,.107,.21)
       }
     }
   }
   for(let x=-150;x<=150;x+=5){
     if(streets.some(a=>Math.abs(x-a)<7))continue
     for(const side of [-1,1])b(plain,0xf5c054,x,.034,z+side*.12,4.99,.008,.076)
     for(const side of [-1,1])b(plain,white,x,.034,z+side*2.97,2.1,.008,.076)
   }
   for(const x of streets)for(const s of [-1,1]){
     for(let i=-4;i<=4;i++){
       b(plain,white,x+6*s,.047,z+i*.94,2.2,.008,.45)
       if(!(x===0&&(z===43?s<0:s>0)))b(plain,white,x+i*.94,.047,z+6*s,.45,.008,2.2)
     }
   }
 }
 for(const x of streets){
   const start=x===0?38.2:-7,end=x===0?85.8:202
   ground(x,(end+start)/2,9.6,end-start,.032,asphalt,0x9ba0a4,5.5)
   for(const s of [-1,1]){
     for(const [z,d] of [[62,27],...(x!==0?[[141,108],[15,44]]:[])]){
       ground(x+s*6.12,z,2.64,d,.059,stone,white,3.5)
       b(plain,0xb9b6aa,x+s*4.86,.026,z,.21,.107,d)
       if(x)b(plain,0xf5c054,x+s*.12,.04,z,.076,.008,d-3)
     }
   }
 }
 // Stop at Cedar. A small backplate and raised white rim catch the sun.
 const face=document.createElement('canvas');face.width=face.height=256
 const pen=face.getContext('2d')
 pen.fillStyle='#b22720';pen.fillRect(0,0,256,256)
 pen.fillStyle='#fff';pen.font='bold 72px Helvetica';pen.textAlign='center';pen.fillText('STOP',128,153,212)
 const stopMap=new T.CanvasTexture(face);stopMap.colorSpace=T.SRGBColorSpace
 const stop=new T.Mesh(new T.CircleGeometry(.424,8,PI/8),new T.MeshStandardMaterial({map:stopMap}))
 stop.position.set(-5.17,2.32,74.6);stop.rotation.y=PI;scene.add(stop)
 post(-5.17,74.68,2.35,.077);block(-5.17,74.68,.093,.093,false)
 part(new T.CylinderGeometry(.45,.45,.046,8,1,false,PI/8),plain,white,-5.17,2.32,74.63,1,1,1,0,PI/2)
 b(plain,white,-2.28,.048,73.32,4.48,.007,.27)
 function sign(x,z,text,y,angle){
   const c=document.createElement('canvas');c.width=768;c.height=144
   const g=c.getContext('2d');g.fillStyle='#104c48';g.fillRect(0,0,768,144)
   g.strokeStyle='#f7f4e5';g.lineWidth=5;g.strokeRect(7,7,754,130)
   g.fillStyle='#ffffff';g.font='600 85px Helvetica';g.textAlign='center';g.fillText(text,384,101,707)
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
   const mesh=new T.Mesh(new T.BoxGeometry(2,.37,.038),new T.MeshStandardMaterial({map}))
   mesh.position.set(x,y,z);mesh.rotation.y=angle;scene.add(mesh)
 }
 for(const z of avenues)for(const x of streets){
   const X=x+5.22,Z=z+5.22
   post(X,Z,3.86,.093);block(X,Z,.15,.15,false)
   sign(X,Z,z===43?'Ocean Ave':'Cedar St',3.55,0)
   sign(X,Z,x===0?'Bay St':x<0?'Palm Way':'Pacific St',3.12,PI/2)
 }
 // Low-cost ground lighting under each street lantern.
 const halo=document.createElement('canvas');halo.width=halo.height=128
 const ctx=halo.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [u,a] of [[0,1],[.34,.58],[.7,.156],[1,0]])gradient.addColorStop(u,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 const pool=new T.MeshBasicMaterial({map:new T.CanvasTexture(halo),transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const quad=new T.PlaneGeometry()
 function lamp(x,z,dx,dz){
   post(x,z,5.48,.117)
   part(pole,metal,iron,x,.39,z,.253,.78,.253)
   for(const y of [.14,.76,4.42,5.44])part(pole,metal,iron,x,y,z,.297,.062,.297)
   b(metal,iron,x+dx*.76,5.49,z+dz*.76,.11+Math.abs(dx)*1.47,.09,.11+Math.abs(dz)*1.47)
   const X=x+dx*1.54,Z=z+dz*1.54
   b(metal,iron,X,5.39,Z,.46+Math.abs(dx)*.28,.24,.46+Math.abs(dz)*.28)
   b(lamps,white,X,5.26,Z,.39+Math.abs(dx)*.25,.035,.39+Math.abs(dz)*.25)
   part(quad,pool,0xffad59,X+dx,.071,Z+dz,9.2,9.2,1,0,-PI/2)
   block(x,z,.22,.22,false)
 }
 for(let i=-6;i<=6;i++){
   for(const side of [-1,1]){
     const x=10.5+i*15.7,z=43+side*5.55
     if(streets.some(a=>Math.abs(x-a)<6.8))continue
     fan(x,z,11+random()*9)
     lamp(x+2.3,z,0,-side)
   }
 }
 for(const x of streets)for(let z=x===0?52:1;z<122;z+=10){
   if(avenues.some(a=>Math.abs(z-a)<8)||!x&&z>81)continue
   for(const s of [-1,1])fan(x+s*5.6,z,10+random()*8)
 }
 // Street furniture and intersections, with clearance around crossings.
 for(const x of streets){
   for(const sign of [-1,1]){
     for(const z of [56,71,...(x?[7,26,94,111]:[])])lamp(x+sign*5.21,z,-sign,0)
     const X=x+sign*5.66,Z=sign>0?51.05:72.9
     part(pole,metal,0xe49c2f,X,.465,Z,.243,.83,.243)
     part(foliage,metal,0xfcbc3f,X,.867,Z,.298,.253,.298)
     for(const y of [.144,.21,.73,.8])part(pole,metal,0xd59133,X,y,Z,.32,.047,.32)
     part(pole,metal,0x904c28,X,.528,Z,.155,.46,.155,0,PI/2)
     block(X,Z,.3,.45,false)
     for(const z of [54.1,69.3]){
       const xx=x+sign*6.96
       post(xx,z,1.1,.112)
       b(metal,iron,xx,1.171,z,.54,.24,.24)
       part(pole,metal,iron,xx,1.286,z,.24,.54,.24,0,0,PI/2)
       b(metal,0xc54d2b,xx,1.35,z+.128,.039,.223,.023)
       b(metal,0xdf3a2c,xx+.056,1.442,z+.128,.146,.068,.023)
       block(xx,z,.56,.3,false)
     }
     for(const z of [52,62,72,...(x?[92,102,112]:[])]){
       const x0=x+sign*5.6
       b(plain,0x564938,x0,.064,z,1.22,.013,1.22)
       for(let k=-4;k<=4;k++)b(metal,iron,x0+.129*k,.078,z,.045,.018,1.2)
     }
   }
 }
 // A triangular prism closes the gable without protruding through tile.
 const gable=new T.BufferGeometry()
 const points=[]
 for(const a of [-.5,.5]){
   const l=[a,0,-.5],r=[a,0,.5],u=[a,1,0]
   points.push(...(a>0?[...l,...u,...r]:[...l,...r,...u]))
 }
 gable.setAttribute('position',new T.Float32BufferAttribute(points,3))
 gable.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1,0,0,.5,1,1,0],2))
 gable.computeVertexNormals()
 const paint=[0xffedca,0xefebe4,0xe1ae83,0xb4d1cf,0xeee1ce,0x989e93]
 function house(x,z,w,d,floors,style){
   const h=3.24*floors
   const color=new T.Color(paint[style%paint.length]).multiplyScalar(2.12)
   const trimColor=style%2?0x364946:0x794631
   b(stucco,color,x,h*.5,z,w,h,d)
   if(style%2===0){
     // Horizontal clapboard trim, fascia, corner boards, and downpipes.
     for(let j=1;j<h/.22;j++){
       for(const side of [-1,1])b(plain,0xab9f88,x,.22*j,z+side*(d*.5+.006),w,.012,.016)
     }
   }
   for(const side of [-1,1])for(const end of [-1,1]){
     b(plain,white,x+side*w*.5,h/2,z+end*d*.5,.192,h,.192)
     b(metal,0x716658,x+side*(w*.5+.09),h*.49,z+end*(d*.5-.21),.099,h*.98,.094)
   }
   b(plain,trimColor,x,.23,z,w+.12,.41,d+.12)
   b(plain,white,x,h-.08,z,w+.27,.26,d+.27)
   if(style%3){
     const rise=d*.127
     part(gable,stucco,color,x,h,z,w,rise,d)
     for(const s of [-1,1]){
       const angle=s*.25
       b(clay,[0xc89b86,0xffead0,0xdab0a1,0x817f80][style%4],x,h+rise*.5,z+s*d*.25,w+1.04,.205,d*.54+.74,0,angle)
       b(plain,trimColor,x,h-.21,z+s*(d*.5+.39),w+1.12,.234,.16)

     }
     b(plain,0x914732,x,h+rise+.16,z,w+1.24,.148,.244)
   }else{
     b(plain,trimColor,x,h+.11,z,w+.49,.144,d+.49)
     b(stucco,color,x-w*.17,h+1.14,z+.8,w*.44,2.2,d*.44)
     b(plain,trimColor,x-w*.17,h+2.26,z+.8,w*.44+.52,.19,d*.44+.52)
   }
   b(stucco,color,x+w*.32,h+.34,z+.34,1.08,3.19,.84)
   b(plain,trimColor,x+w*.32,h+1.97,z+.34,1.24,.18,.97)
   for(let floor=0;floor<floors;floor++){
     const y=3.24*floor
     for(const s of [-1,1]){
       const Z=z+s*d*.5
       for(let j=-1;j<=1;j++){
         const X=x+j*w*.31,door=j===0&&floor===0
         const W=door?1.64:w*.219,H=door?2.53:1.87,Y=y+(door?1.29:1.67)
         b(plain,trimColor,X,Y,Z+s*.077,W+.215,H+.23,.205)
         b(door?plain:windows.material,door?wood:0x314959,X,Y,Z+s*.185,W,H,.038)
         b(plain,white,X,Y-H*.5-.095,Z+s*.136,W+.32,.124,.36)
         if(!door){
           if(style%3===1)for(const dir of [-1,1]){
             const sx=X+dir*(W/2+.387)
             b(plain,0x2a5555,sx,Y,Z+s*.12,.49,H+.17,.105)
             for(let k=0;k<11;k++)b(plain,0x3c6864,sx,Y-.83+k*.164,Z+s*.185,.41,.115,.058,0,.24*s)
           }
           if(style%3===0){
             b(plain,trimColor,X,Y+H/2+.21,Z+s*.48,W+.54,.085,1.08,0,s*.16)
             for(let k=0;k<7;k++)b(plain,white,X-W/2+k*W/6,Y+H/2+.227,Z+s*.48,.19,.1,1.075,0,s*.16)
           }
           b(plain,trimColor,X,Y,Z+s*.21,.065,H,.051)
           b(plain,trimColor,X,Y+.36,Z+s*.21,W,.062,.051)
         }else{
           b(windows.material,0x32444b,X,Y+.45,Z+s*.211,1.09,.98,.055)
           b(plain,trimColor,X,2.79,Z+s*.64,2.48,.115,1.45,0,.112*s)
           for(const k of [-1,1]){
             b(metal,iron,X+1.19*k,1.97,Z+s*.154,.19,.39,.19)
             b(lamps,white,X+1.19*k,1.97,Z+s*.261,.133,.291,.063)
           }
           for(let k=0;k<3;k++)b(stucco,white,X,.055*(k+1),Z+s*(1.12-.345*k),2.79-.14*k,.11*(k+1),.41)
           b(metal,0xedb55e,X+.6,Y,Z+s*.227,.057,.4,.08)
         }
       }
       for(let j=-1;j<=1;j++){
         const X=x+s*(w*.5+.06),Z2=z+j*d*.303
         b(plain,trimColor,X,y+1.65,Z2,.17,1.93,2.14)
         b(windows.material,0x2b4249,X+.094*s,y+1.65,Z2,.042,1.71,1.94)
         b(plain,white,X+.12*s,y+1.65,Z2,.04,1.74,.077)
         b(plain,white,X+.13*s,y+2.027,Z2,.049,.067,2.03)
         b(plain,white,X+.13*s,y+.681,Z2,.34,.125,2.42)
         if(style%2===0){
           b(plain,trimColor,X+.39*s,y+2.72,Z2,.98,.115,2.46,0,0,-.24*s)
           for(let k=0;k<7;k++)b(plain,white,X+.394*s,y+2.73,Z2-.99+k*.33,1.02,.133,.164,0,0,-.24*s)
         }
       }
       if(floor===1){
         b(plain,white,x,y,Z+s*.94,w*.91,.198,2.05)
         b(plain,trimColor,x,y+1.06,Z+s*1.87,w*.9,.085,.092)
         for(let i=-15;i<=15;i++)b(plain,trimColor,x+i*w*.0297,y+.53,Z+s*1.87,.049,1.06,.049)
         for(const side of [-1,1])b(plain,white,x+side*w*.42,y*.5,Z+s*1.82,.18,y,.18)
       }
     }
   }
   for(const s of [-1,1]){
     ground(x,z+s*(d*.5+2.9),2.1,5.8,.006,stone,white,2.3)
     b(stucco,0xc28a65,x+s*w*.305,.27,z+d*.5+.9,w*.29,.54,.91)
     hedge(x+s*w*.305,z+d*.5+.9,w*.285,.68,1.07)
   }
 }
 // Beachfront lots remain private. The public beach runs past every lot.
 for(const s of [-1,1]){
   for(const [i,x] of [31,66,86,106,126,146].entries()){
     ground(s*x,15,22.1,42,-.008,grass,0xa4c689,7)
     house(s*x,3+random()*2,14.7,13.7,2+(i%2),i+(s>0?1:2))
     house(s*x,26,13,10.8,2,i+(s>0?2:3))
     for(let j=0;j<3;j++){
       fan(s*(x+random()*17-8.5),-6,8+random()*7)
       tree(s*(x+random()*15-7.5),15+random()*2,6+random()*4)
     }
     tree(s*(x+6.2),34,6+random()*3)
   }
   for(let i=0;i<5;i++){
     const X=(i<2?16.5+i*16:65+(i-2)*19)*s
     house(X,62+1.5*s,13.8,15,2+(i%2),i+(s>0?1:3))
     tree(X+4.2,52.35,7);fan(X-4.45,52,12+random()*5)
     hedge(X,73,13,.9,1.34)
     for(let j=0;j<3;j++){
       house(X,99+j*22,12.8,12,1+(i+j)%2,i+j+(s>0?3:0))
       tree(X+s*4.2,90.5+j*22,6.5+3*random())
       tree(X-s*4.2,90.5+j*22,5+2*random())
     }
   }
 }
 // Bay Street terminates at a garden wall. Continue along Cedar and
 // turn at the next block to reach the inland residential streets.
 ground(0,87.1,11.01,2.6,.059,stone,white,3.5)
 b(plain,0xb9b6aa,0,.026,85.86,11,.107,.21)
 house(-.68,100,14.9,12.6,2,1)
 for(const s of [-1,1]){
   tree(s*6.12,90.6,9.5+1.5*s)
   fan(s*8.2,95.2,14+s)
   hedge(s*5.5-.68,89.74,7,.85,1.24)
   b(stucco,0xf6eaca,s*5.5-.68,.37,89.15,7.32,.74,.25)
   b(plain,0xb38666,s*5.5-.68,.778,89.15,7.54,.105,.37)
   for(let j=0;j<5;j++){
     const x=s*(9+7.5*j)
     tree(x,74.3,6+random()*4)
     tree(x+1,89.69,6+random()*3)
   }
   for(const x of [-49,49])for(const z of [91,103,117,128,143,154]){
     tree(x+s*8.95,z,8+random()*3)
   }
   for(const z of [55.5,65.9,71.53])tree(s*8.82,z,5+random()*3)
   for(const z of [58,67])hedge(s*8.56,z,.94,7.5,.61)
   for(let i=0;i<9;i++)tree(s*(4+random()*39),110+random()*39,9+random()*6)
 }
 // Staggered bungalows and detached garages beyond the walkable blocks.
 for(let j=0;j<4;j++)for(let i=-7;i<=7;i++){
   const x=i*20+(j%2)*4,z=164+j*22+random()*3
   if(Math.abs(Math.abs(x)-49)<13)continue
   const h=random()<.63?3.5:6.4
   b(stucco,paint[(i+7+j)%6],x,h/2,z,13,h,11)
   for(const s of [-1,1])b(clay,0xb08267,x,h+.58,z+s*2.8,14,.23,6.2,0,s*.2)
   tree(x-4.51,z-7,7+random()*7)
 }
 // Keep a distant commercial district along the coast, outside the
 // residential streets' sightlines. It is visible from high over the water.

 const facade=towers(windows.dusk)
 const palette=[0xe8d7be,0x72818b,0xc1bcc2,0x848787,0xffedcc,0x896951]
 for(let row=0;row<4;row++)for(let col=-10;col<=-7;col++){
   const x=col*25+random()*3-1.5,z=112+row*25+random()*4
   if((Math.abs(col)===2||!col)&&row<3||random()<.12)continue
   const w=13+random()*9,d=13+random()*9
   const f=3+Math.floor(random()**2*(row===0?4:7))
   const h=f*3.15,c=palette[Math.floor(random()*palette.length)]
   b(facade,c,x,h/2,z,w,h,d)
   b(plain,0xa8a89e,x,h,z,w+.38,.36,d+.38)
   if(col%3===0){
     b(facade,c,x+.8,h+3.15,z,w*.77,6.3,d*.82)
     b(plain,0x525252,x,h+6.3,z,w*.77+.23,.22,d*.82+.23)
   }
   const y=h+(col%3===0?6.3:0)
   b(plain,0x827e75,x,y+.91,z,w*.39,1.79,d*.38)
   for(let j=0;j<4;j++)part(pole,metal,0xa49f96,x-4+j*2.32,y+.93,z+4.9,1.72,1.82,1.72)
   if(f>10){
     part(pole,metal,iron,x,y+4,z,.165,8,.165)
     part(pole,lamps,0xff6543,x,y+8,z,.34,.44,.34)
   }
 }
 // Cross bracing, timber guardrails and a line of warm globe lamps.
 const globe=new T.SphereGeometry(.5,10,7)
 for(let i=0;i<25;i++)for(const side of [-1,1]){
   const x=-83+side*4,z=-10-i*3.72
   for(let j=0;j<5;j++)b(plain,wood,x,1.72,z+j*.744-1.48,.075,.8,.077)
   if(i<24)for(const sign of [-1,1])b(plain,wood,x,-.16,z-1.86,.195,.244,4.27,0,sign*.492)
   if(i%2===0){
     part(pole,metal,iron,x,2.68,z,.112,3.11,.112)
     part(globe,lamps,white,x,4.28,z,.47,.53,.47)
   }
 }
 for(let i=0;i<10;i++){
   const z=-62.7-i*3.37
   for(const x of [-96.7,-69.3]){
     part(pole,plain,wood,x,-.31,z,.53,3.36,.53)
     b(plain,wood,x,1.52,z,.113,1.35,.105)
     b(plain,white,x,2.13,z,.107,.102,3.46)
     if(i%3===0)part(globe,lamps,white,x,2.37,z,.34,.33,.34)
   }
 }
 for(let i=0;i<6;i++){
   const z=-64-i*4.9
   b(plain,wood,-83,.49,z,28,.48,.32)
   for(let j=0;j<5;j++)part(pole,plain,wood,-93+j*5,-.38,z,.43,3.81,.43)
 }
 // A recreational pier marks the western bend of the bay.
 for(let i=0;i<25;i++){
   b(plain,wood,-83,1,-10-i*3.72,9,.6,3.742)
   for(const s of [-1,1]){
     part(pole,plain,wood,-83+s*4,0,-10-i*3.72,.45,4.17,.45)
     b(plain,white,-83+s*4,2,-10-i*3.72,.096,.12,3.75)
   }
 }
 b(plain,wood,-83,1,-78,29,.69,32)
 for(let i=0;i<6;i++)for(const s of [-1,1])part(pole,plain,wood,-83+s*13,0,-63-i*5.6,.56,2.6,.56)
 for(let j=0;j<4;j++){
   b(stucco,j%2?0xffbf67:0x90c7c1,-89,3,-66-j*6,9,4,5.75)
   const z=-66-j*6
   for(const s of [-1,1]){
     b(plain,0x963a2b,-89,5.48,z+1.45*s,10,.21,3.43,0,s*.3)
     b(plain,white,-89,5.08,z+3.06*s,10,.21,.123)
   }
   b(plain,iron,-84.46,3.06,z,.095,1.63,4.55)
   for(let n=-3;n<=3;n++){
     b(lamps,white,-84.38,3.06,z+n*.63,.086,1.32,.55)
     b(plain,n%2?0xd55d39:white,-83.76,4.15,z+n*.63,1.61,.106,.63,0,0,-.27)
   }
 }
 const wheel=new T.Group();wheel.position.set(-77,15,-78);wheel.rotation.y=.7;scene.add(wheel)
 const rim=new T.MeshStandardMaterial({color:white,emissive:0xff9255})
 for(const s of [-1,1]){
   const ring=new T.Mesh(new T.TorusGeometry(12,.149,8,96),rim);ring.position.z=s*1.1;wheel.add(ring)
   b(plain,white,-77+s*2.5,8,-78,.61,15,.61,0,0,s*.36)
 }
 const hub=new T.Mesh(new T.CylinderGeometry(1.26,1.26,3.7,32),rim)
 hub.rotation.x=PI/2;wheel.add(hub)
 const framework=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xc8b9a4}))
 const truss=[]
 for(let i=0;i<96;i++){
   const a=i*PI/48,n=a+PI/48
   for(const s of [-1,1]){
     const pt=(a,r,z)=>[r*cos(a),r*sin(a),z]
     truss.push(...pt(a,12,s*1.1),...pt(n,11.28,s*1.1),...pt(a,11.28,s*1.1),...pt(n,11.28,s*1.1))
     if(i%4===0)truss.push(...pt(a,12,s*1.1),...pt(a+.23,1,s*1.1))
   }
 }
 framework.geometry.setAttribute('position',new T.Float32BufferAttribute(truss,3))
 wheel.add(framework)
 const gondolas=[]
 for(let i=0;i<24;i++){
   const a=2*PI*i/24
   const spoke=new T.Mesh(new T.BoxGeometry(.1,12,.109),rim)
   spoke.position.set(6*cos(a),6*sin(a),0);spoke.rotation.z=a-PI/2;wheel.add(spoke)
   const car=new T.Mesh(new T.BoxGeometry(1.68,1.16,2.69),new T.MeshStandardMaterial({color:[0xd44236,0xffc15e,0x38a3ba][i%3]}))
   const gondola=new T.Group()
   car.scale.y=.63;car.position.y=-.31;gondola.add(car)
   const canopy=new T.Mesh(new T.BoxGeometry(1.83,.135,2.81),car.material)
   canopy.position.y=.79;gondola.add(canopy)
   for(const s of [-1,1]){
     const strut=new T.Mesh(new T.BoxGeometry(.067,1.02,2.32),new T.MeshStandardMaterial({color:0x263742,transparent:true,opacity:.63}))
     strut.position.set(s*.684,.289,0);gondola.add(strut)
   }
   gondola.position.set(12*cos(a),12*sin(a),0);wheel.add(gondola);gondolas.push(gondola)
 }
 for(const {g,mat,items} of batches.values()){
   const mesh=new T.InstancedMesh(g,mat,items.length)
   items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
   mesh.receiveShadow=true;mesh.castShadow=mat!==lamps&&mat!==pool;scene.add(mesh)
 }
 const foliageLOD=grove(scene,trees)
 const haze=new T.FogExp2(0xbdd2dc,.0051);scene.fog=haze
 const day=new T.Color(0xbdd2dc),evening=new T.Color(0xe6b98f)
 return (t,dusk,eye,renderer)=>{
   if(eye)foliageLOD(eye,renderer,t)
   haze.density=.0051+.0009*dusk
   haze.color.copy(day).lerp(evening,dusk)
   windows.dusk.value=dusk
   pool.opacity=dusk*dusk*.247
   lamps.color.setRGB(1+4.2*dusk,.92+1.95*dusk,.77+.31*dusk)
   wheel.rotation.z=.047*t;gondolas.forEach(c=>c.rotation.z=-wheel.rotation.z)
   rim.emissiveIntensity=dusk*1.5
 }
}
