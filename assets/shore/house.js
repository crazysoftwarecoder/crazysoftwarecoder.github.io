import {boardRack,tracks} from './beach.js'
import {district} from './district.js?v=4'
import {coastalLeaves} from './landscape.js?v=4'
import {office} from './office.js'
import * as T from '../alps/three.module.min.js'
const {sin,cos,PI}=Math
let seed=734
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const tint=(c,s)=>new T.Color(c).multiplyScalar(s)
export function house(scene){
const loader=new T.TextureLoader()
function texture(name,repeat=1){
 const t=loader.load('/assets/shore/'+name+'.jpg')
 t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=4
 return t
}
const pine=texture('oak_veneer_01'),oak=texture('oak_wood_planks',3),tile=texture('marble_01',3)
function mat(color,map=null){return new T.MeshStandardMaterial({color,map,roughness:.83})}
function scanned(id,strength){
 const m=mat(0xffffff,texture(id+'_diff'))
 m.normalMap=normal(id+'_nor_gl',1);m.normalScale.setScalar(strength)
 m.roughnessMap=normal(id+'_rough',1);m.roughness=.94
 return m
}
const timber=scanned('rough_wood',.82),rail=timber.clone()
timber.color.setRGB(1.27,.94,.73);rail.color.setRGB(1.9,1.74,1.41)
const sidingPaint=scanned('blue_painted_planks',.69),palmSkin=scanned('palm_bark',1)
const roofing=scanned('corrugated_iron_02',.74)
roofing.metalness=.44
const deck=mat(0xe1d6cb,oak),inside=mat(0xffedd5,oak)
const cream=mat(0xfff1cd),seafoam=mat(0x70afa4),teal=mat(0x1a5554),dark=mat(0x332e28),rust=mat(0xb25330)
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,12)
const solid=[],seats=[],lights=[],fans=[],root=new T.Group()
scene.add(root)
function put(geo,m,x,y,z,parent=root){
 const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;parent.add(obj);return obj
}
// A short bevel along each edge catches grazing light. UVs are measured in
// metres along the grain so that long handrails never stretch a single knot.
function beam(w,h,d,m,x,y,z){
 const dims=[w,h,d],long=dims.indexOf(Math.max(...dims))
 const radius=Math.min(.009,.115*Math.min(...dims))
 const g=new T.BoxGeometry(w,h,d,3,3,3),{position:p,normal:n,uv}=g.attributes
 const shift=(sin(x*135+y*84+z*67)*.5+.5)
 for(let i=0;i<p.count;i++){
   const face=[n.getX(i),n.getY(i),n.getZ(i)].findIndex(v=>v!==0)
   const pos=[p.getX(i),p.getY(i),p.getZ(i)]
   const center=pos.map((a,j)=>Math.sign(a)*(dims[j]*.5-radius))
   const dir=new T.Vector3(...pos.map((v,j)=>Math.abs(v)>dims[j]*.4?Math.sign(v):0)).normalize()
   const b=center.map((v,j)=>v+radius*dir.getComponent(j))
   p.setXYZ(i,...b);n.setXYZ(i,dir.x,dir.y,dir.z)
   const along=face===long?(face+1)%3:long,cross=3-along-face
   if(m.map===sidingPaint.map)uv.setXY(i,b[along]/1.65,(b[cross]+h*.5)/1.65+Math.floor(shift*6)/6)
   else if(m===roofing)uv.setXY(i,b[along]/2.3,b[cross]/2.3)
   else uv.setXY(i,b[cross]/.94+shift,b[along]/1.85+shift)
 }
 return g
}
function box(x,y,z,w,h,d,m,rot=0,par=root){
 if(m===rail||m===timber||m===roofing||m===trim||m===teak||m.map===sidingPaint.map){
   const obj=put(beam(w,h,d,m,x,y,z),m,x,y,z,par)
   obj.rotation.y=rot;return obj
 }
 const obj=put(cube,m,x,y,z,par);obj.scale.set(w,h,d);obj.rotation.y=rot;return obj
}
function orb(x,y,z,w,h,d,m,par=root){
 const o=put(ball,m,x,y,z,par);o.scale.set(w,h,d);return o
}
function cyl(x,y,z,r,h,m,r2=r,par=root,n=16){return put(new T.CylinderGeometry(r,r2,h,n),m,x,y,z,par)}
function rod(a,b,r,m,par=root){
 const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start)
 const o=cyl(...start.addScaledVector(v,.5).toArray(),r,v.length(),m,r,par,8)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o
}
function round(x,y,z,w,h,d,r,m,par=root){
 const g=new T.BoxGeometry(w,h,d,8,6,8),a=g.attributes.position
 for(let i=0;i<a.count;i++){
  const v=new T.Vector3().fromBufferAttribute(a,i)
  const k=new T.Vector3(w/2-r,h/2-r,d/2-r),p=v.clone().clamp(k.clone().negate(),k)
  v.sub(p).normalize().multiplyScalar(r).add(p);a.setXYZ(i,v.x,v.y,v.z)
 }
 g.computeVertexNormals();return put(g,m,x,y,z,par)
}
function block(x,z,w,d,up=true){solid.push({x,z,w,d,up})}
function lamp(x,y,z){
 if(z> -7){
   const ceiling=y>4?6.48:3.06
   cyl(x,(ceiling+y)/2,z,.012,ceiling-y,dark)
   cyl(x,y+.066,z,.094,.112,trim,.238)
   orb(x,y-.033,z,.068,.08,.068,new T.MeshBasicMaterial({color:new T.Color(3,1.67,.52)}))
 }
 const l=new T.PointLight(0xffad58,0,6);l.position.set(x,y-.08,z);scene.add(l);lights.push(l)
}
const canvas=document.createElement('canvas');canvas.width=canvas.height=128
const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,1,64,64,64)
gradient.addColorStop(0,'#1a1009db');gradient.addColorStop(.72,'#2414096b');gradient.addColorStop(1,'#24190000')
ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
const ao=new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(canvas),depthWrite:false})
function shade(x,y,z,w,d){
 const o=put(new T.PlaneGeometry(w,d),ao,x,y+.012,z);o.rotation.x=-PI/2;o.castShadow=false
}
function normal(name,n){
 const map=texture(name,n);map.colorSpace=T.NoColorSpace;return map
}
deck.normalMap=inside.normalMap=normal('oak_wood_planks_nor_gl',3)
const weave=texture('rough_linen',2),clothNormal=normal('rough_linen_nor_gl',2)
const check=texture('fabric_pattern_05_col_01',2)
function fabric(color,pattern=weave){
 const m=mat(color,pattern);m.normalMap=clothNormal;m.normalScale.set(.42,.42)
 return m
}
const flax=fabric(new T.Color(3.25,2.03,1.24)),oceanBlue=fabric(0x529eab)
const plaid=fabric(0xffefd2,check),coral=fabric(new T.Color(2.8,.36,.086))
const brass=new T.MeshStandardMaterial({color:0xedb768,roughness:.25,metalness:.72})
const steel=new T.MeshStandardMaterial({color:0xc8d1d5,roughness:.21,metalness:.92})
const teak=timber.clone(),trim=timber.clone()
teak.color.setRGB(1.37,.89,.61);trim.color.setRGB(.71,.49,.34)
function cushion(parent,x,y,z,w,h,d,cloth,angle=0,throwPillow=false){
 // Inflate the faces, gather the corners and stitch a welt around the perimeter.
 const group=new T.Group();parent.add(group);group.position.set(x,y,z);group.rotation.x=angle
 const geo=new T.SphereGeometry(1,56,32),v=geo.attributes.position
 const pow=(a,n)=>Math.sign(a)*Math.pow(Math.abs(a),n)
 function shape(a,b,c){
  let power=throwPillow?.49:.31
  const X=pow(a,power),Y=pow(b,power),Z=pow(c,power)
  const crease=.009*Math.sin(X*33+Y*7)*Math.pow(Math.abs(Y),6)
  return new T.Vector3(X*w*.5,Y*h*.5+crease,Z*d*.5*(1+crease*6))
 }
 for(let i=0;i<v.count;i++){
   const p=shape(v.getX(i),v.getY(i),v.getZ(i))
   v.setXYZ(i,p.x,p.y,p.z)
 }
 geo.computeVertexNormals();put(geo,cloth,0,0,0,group)
 const seam=[]
 for(let i=0;i<96;i++){
   const t=i*PI/48
   seam.push(throwPillow?shape(cos(t),sin(t),0):shape(cos(t),0,sin(t)))
 }
 put(new T.TubeGeometry(new T.CatmullRomCurve3(seam,true),100,.005,5,true),cream,0,0,0,group)
 return group
}
function sofa(x,y,z,a,cloth){
 const group=new T.Group();root.add(group);group.position.set(x,y,z);group.rotation.y=a
 const b=(X,Y,Z,w,h,d,m)=>box(X,Y,Z,w,h,d,m,0,group)
 round(0,.225,0,3.22,.17,1.05,.05,teak,group)
 for(let i of [-1,1]){
   for(let j of [-1,1]){
     b(i*1.48,.36,j*.424,.09,.72,.095,trim)
     cyl(i*1.48,.048,j*.424,.072,.09,brass,.072,group)
   }
   round(i*1.5,.705,0,.178,.079,1.04,.034,teak,group)
   for(let j=-9;j<=9;j++)rod([i*1.5,.3,j*.04],[i*1.5,.69,j*.04+.05],.012,rail,group)
   cushion(group,i*1.364,.583,0,.225,.42,.88,cloth)
 }
 for(let i=0;i<5;i++)b(0,.4+i*.142,-.47,3.04,.112,.065,teak)
 for(let i of [-1,1]){
   cushion(group,i*.63,.449,.04,1.26,.304,1,cloth)
   cushion(group,i*.64,.87,-.315,1.286,.76,.35,cloth,-.19)
   const pillow=cushion(group,i*1.006,.875,.046,.61,.62,.29,i>0?plaid:coral,-.32,true)
   pillow.rotation.set(-.32,i*-.54,i*.218)
 }
 cushion(group,-.48,.769,.116,.66,.38,.27,oceanBlue,-.27,true).rotation.z=.09
 shade(x,y+.031,z,4.4,1.86);block(x,z,3.2,1,y>1)
 seats.push({x,y:y+1.19,z:z-.155,a:a+PI})
}
function label(name,background){
 const c=document.createElement('canvas');c.width=1024;c.height=384
 const g=c.getContext('2d');g.fillStyle=background;g.fillRect(0,0,1024,384)
 g.textAlign='center'
 for(let x of [256,768]){
   g.fillStyle='#f6dd9a'
   for(let y of [12,26,349,363])g.fillRect(0,y,1024,6)
   g.beginPath();g.arc(x,101,49,0,PI*2);g.fill()
   g.fillStyle=background
   for(let j=0;j<4;j++)g.fillRect(x-60,96+j*13,120,5)
   g.fillStyle='#fff8de';g.font='bold 78px Georgia';g.fillText(name,x,240)
   g.font='bold 29px sans-serif';g.fillText('I S L A N D   •   L A G E R',x,300)
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return mat(0xffffff,map)
}
const labels=[label('MARLIN','#0b4847'),label('PALMA','#b94219')]
const bottle=new T.MeshStandardMaterial({color:0x512209,metalness:.29,roughness:.124})
const brut=new T.MeshStandardMaterial({color:0x123729,roughness:.13})
const glass=new T.MeshPhysicalMaterial({color:0xf2fcff,transparent:true,opacity:.11,depthWrite:false,roughness:.06,side:T.DoubleSide,envMapIntensity:2.4})
const ice=new T.MeshStandardMaterial({color:0xd2ebee,roughness:.17})
const fizz=mat(0xecac3e),wrapper=mat(0x7f4222,pine)
function lathe(x,y,z,profile,m){
 return put(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),32),m,x,y,z)
}
// Movable props stay outside the static mesh batch. Pivot at the lip or mouthpiece.
const props=[]
function movable(kind,start,x,y,z){
 const object=new T.Group()
 object.position.set(x,y,z)
 scene.add(object)
 for(const part of root.children.slice(start))object.attach(part)
 props.push({kind,object,home:object.position.clone()})
}
function drinks(x,y,z){
 function beer(X,Z,i){
   shade(X,y-.01,Z,.21,.17)
   const start=root.children.length
   lathe(X,y,Z,[[0,0],[.039,0],[.046,.009],[.046,.181],[.044,.195],[.025,.23],[.019,.266],[.018,.314],[.022,.318],[.022,.327],[.016,.33],[.014,.313]],bottle)
   cyl(X,y+.105,Z,.0465,.102,labels[i],.0465,root,36).rotation.y=-1.45
   cyl(X,y+.273,Z,.021,.028,brass)
   cyl(X,y+.325,Z,.014,.002,dark)
   for(let j=0;j<18;j++){
     const a=j*2.4
     orb(X+.046*cos(a),y+.016+(j%6)*.023,Z+.046*sin(a),.002,.003,.002,glass)
   }
   movable("drink",start,X,y+.33,Z)
 }
 beer(x-.43,z-.114,0);beer(x-.303,z+.104,1)
 const X=x+.449,Z=z-.092
 shade(X,y-.01,Z,.48,.43)
 lathe(X,y,Z,[[.084,0],[.11,.013],[.156,.296],[.165,.302],[.162,.314],[.148,.313],[.135,.25]],steel)
 for(let i of [-1,1])put(new T.TorusGeometry(.044,.006,8,24),brass,X+i*.15,y+.227,Z).rotation.y=PI/2
 cyl(X,y+.255,Z,.144,.012,dark)
 for(let j=0;j<21;j++){
   let a=j*2.4
   round(X+.11*cos(a),y+.296+.024*sin(4*a),Z+.11*sin(a),.052,.053,.05,.009,ice).rotation.set(a,a*.67,a*.33)
 }
 lathe(X,y,Z,[[.067,.25],[.065,.385],[.061,.403],[.041,.426],[.026,.46],[.022,.568]],brut)
 cyl(X,y+.51,Z,.026,.13,brass,.032);cyl(X,y+.579,Z,.03,.031,brass)
 cyl(X,y+.359,Z,.067,.067,cream);cyl(X,y+.357,Z,.068,.023,dark)
 for(const a of [.148,.291]){
   const b=z+.182
   lathe(x+a,y,b,[[0,0],[.045,.003],[.045,.007],[.008,.014],[.005,.14],[.026,.161],[.039,.209],[.036,.315],[.032,.315],[.034,.211],[.02,.164],[0,.151]],glass)
   cyl(x+a,y+.079,b,.003,.134,steel)
   put(new T.TorusGeometry(.034,.0014,6,36),steel,x+a,y+.315,b).rotation.x=PI/2
   lathe(x+a,y,b,[[0,.156],[.022,.165],[.033,.207],[.032,.244],[0,.244]],fizz)
   for(let j=0;j<9;j++)orb(x+a+.019*sin(j),y+.193+j*.008,b+.022*cos(j),.0017,.0017,.0017,cream)
 }
 lathe(x-.058,y,z-.053,[[0,0],[.113,.002],[.133,.053],[.115,.057],[.098,.029],[0,.028]],teal)
 for(let i=0;i<2;i++){
   const start=root.children.length
   const h=y+.071,b=z-.139+i*.064
   rod([x-.19,h,b],[x+.08,h,b+.092],.012,wrapper)
   rod([x+.012,h,b+.069],[x+.043,h,b+.079],.0128,brass)
   rod([x+.023,h,b+.073],[x+.034,h,b+.077],.013,rust)
   movable("smoke",start,x+.08,h,b+.092)
 }
}
function table(x,y,z){
 for(let i=-2;i<=2;i++)round(x,y+.438,z+i*.178,1.68,.089,.174,.014,teak)
 for(let i of [-1,1]){
  for(let j of [-1,1])box(x+i*.69,y+.21,z+j*.326,.079,.42,.079,trim)
  box(x+i*.69,y+.126,z,.073,.07,.735,trim)
 }
 for(let j=-3;j<=3;j++)box(x,y+.172,z+j*.094,1.41,.036,.084,teak)
 shade(x,y+.03,z,2.31,1.45);drinks(x,y+.483,z);block(x,z,1.68,.89,y>1)
}
function plant(x,y,z,s=1,wild=false){
 if(!wild){
 cyl(x,y+s*.26,z,.32*s,.52*s,rust,.23*s)
 cyl(x,y+s*.52,z,.34*s,.066*s,rust)
 cyl(x,y+s*.56,z,.28*s,.02*s,dark)
 }
 // Curved, ridged leaves with a raised midrib and tapered tips.
 for(let i=0;i<24;i++){
   const a=i*2.4,r=s*(.27+.59*(i/24)+rand()*.15),h=s*(1.04-.61*i/24+rand()*.22)
   const w=s*(.061+rand()*.075),curl=rand()*.2+.17
   const g=new T.PlaneGeometry(1,1,8,20),p=g.attributes.position
   for(let j=0;j<p.count;j++){
     const u=p.getX(j)*2,t=.5+p.getY(j)
     const width=w*Math.pow(sin(PI*t),.68)*(1+.052*sin(t*29+i))
     const across=width*u
     const outward=r*t**1.53
     const rise=h*sin(t*1.82)-s*curl*t**4+width*(.25*Math.abs(u)-.18*u*u+.086*cos(u*PI*7+t*13))
     p.setXYZ(j,outward*cos(a)-across*sin(a),rise,outward*sin(a)+across*cos(a))
   }
   g.computeVertexNormals()
   const m=mat(tint(i%3?0x427640:0x839738,.49+rand()*.82));m.side=T.DoubleSide
   // UV height is distance along a leaf even where its tip curves down.
   const bend=new T.BufferAttribute(new Float32Array(p.count*4),4)
   for(let j=0;j<p.count;j++)bend.setXYZW(j,x,z,.095*s*g.attributes.uv.getY(j)**2,a)
   g.setAttribute('bend',bend)
   put(g,m,x,y+s*(wild?0:.54),z)
 }
 shade(x,y,z,s,s)
}
function palm(x,z,h,lean){
 const bark=palmSkin
 let last=[x,-.5,z]
 for(let i=1;i<=14;i++){
  const t=i/14,p=[x+lean*t*t,h*t,z+sin(t*4)*.25]
  rod(last,p,.215-.086*t,bark);cyl(...p,.23-.084*t,.06,bark);last=p
 }
 const [X,Y,Z]=last
 for(let b=0;b<22;b++){
  const a=b*2.4, R=2.55+rand()*1.95,up=1.7+rand()*3.5,drop=up+1.85-b*.19
  const c=mat(tint(0x537b39,.5+rand()*.9));c.side=T.DoubleSide
  const pt=(t,w=0,q=0)=>[X+cos(a)*R*t-sin(a)*w,Y+up*t-drop*t*t-q,Z+sin(a)*R*t+cos(a)*w]
  const points=[]
  for(let i=0;i<30;i++){
   const t=i/30,w=(.2+sin(t*PI)*.53)*(rand()*.35+.65)
   for(let s of [-1,1]){
    const v=pt(t+.085,w*s,w*.7)
    points.push(...pt(t),...pt(t+.033),...v,...v,...pt(t+.033),...pt(t+.107,w*s,w*.69))
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.computeVertexNormals()
  const bend=new T.BufferAttribute(new Float32Array(points.length/3*4),4)
  for(let j=0;j<bend.count;j++){
    const reach=Math.hypot(points[3*j]-X,points[3*j+2]-Z)
    bend.setXYZW(j,X,Z,.021*reach*reach,a)
  }
  geo.setAttribute('bend',bend)
  put(geo,c,0,0,0)
 }
 for(let i=0;i<6;i++)orb(X+.22*cos(i),Y-.26,Z+.22*sin(i),.15,.23,.15,mat(0x796127))
}
// Continuous coastal shelf and private jetty
const sandMap=texture("coast_sand_01")
sandMap.repeat.set(165,5)
box(0,-.83,-2,660,1.63,20,mat(0xfff2da,sandMap))
// Continue the dry beach under the swash so each crest runs up the slope.
const beach=new T.PlaneGeometry(660,10,1200,14)
beach.rotateX(-PI/2)
const sand=beach.attributes.position,uvs=beach.attributes.uv
for(let i=0;i<sand.count;i++){
 const x=sand.getX(i),z=sand.getZ(i)-17
 const slope=.268+.021*sin(x*.71)+.013*cos(x*1.34)
 sand.setXYZ(i,x,-.015+(z+12)*slope,z)
 uvs.setXY(i,x/4+.5,-z/4)
}
beach.computeVertexNormals()
const shoreSand=mat(0xfff2da,texture('coast_sand_01'))
shoreSand.roughness=.83
put(beach,shoreSand,0,0,0)
for(let i=0;i<34;i++){
 const x=(i%2?-1:1)*(14+rand()*4),r=.27+rand()*.68
 orb(x,-1.56,-16-rand()*2,r,r*.93,r,mat(tint(0xbbaa87,.58+rand()*.42)))
}

for(const p of [[-7,-10,8.3,-1.7],[7,-10,7.8,1.9],[13,-6,9,-1],[-14,-5,10,1],[13,4,8,2],[-10,5,9,-2]])palm(...p)
for(let i=0;i<48;i++)plant((rand()>.5?1:-1)*(15.4+rand()*2.5),-.11,rand()*20-10,.6+rand()*.85,true)
for(let i=0;i<32;i++)box(0,-.096,-11.9-i*.42,2.35,.19,.404,i%3===1?rail:timber)
for(let i=0;i<6;i++)for(let x of [-1.09,1.09]){
 cyl(x,-.6,-12.2-i*2.45,.126,2.45,timber)
 for(let j=0;j<4;j++)cyl(x,.42+j*.032,-12.2-i*2.45,.133,.028,cream)
}
box(0,-.1,0,16,.2,14.6,deck)
for(let x of [-7,7])block(x,-10,.46,.46,false)
for(const x of [-7.8,-4.6,-1.4,1.4,4.6,7.8])for(const z of [-7.2,-3.7,3.7,6.1]){
 box(x,1.6,z,.24,3.45,.24,timber);shade(x,0,z,1,1)
 block(x,z,.23,.23,false)
 for(const s of [-1,1])rod([x,2.04,z],[x+s*.95,3.15,z],.084,rail)
}
const H=3.4
box(0,H-.14,-.65,16,.28,14.3,deck)
box(0,H+.005,0,13,.03,7.7,inside)
for(let x=-7.8;x<8;x+=1.55)box(x,H-.38,-.65,.14,.26,14.3,timber)
// Siding with broad door and window openings
function siding(x,z,w,a=0,base=0,height=3.1){
 const count=Math.ceil(height/.205)
 for(let i=0;i<count;i++){
  const m=sidingPaint.clone();m.color.setRGB(1.03,1.86,1.58).multiplyScalar(.89+rand()*.22)
  box(x,H+base+(i+.5)*height/count,z,w,height/count-.009,.145,m,a)
 }
}
for(let x of [-6.5,-2.2,2.2,6.5]){
 box(x,H+1.55,-3.8,.16,3.1,.21,cream)
 block(x,-3.8,.16,.21)
}
for(let x of [-4.35,4.35]){
 siding(x,-3.8,4.15,0,0,.89);block(x,-3.8,4.3,.15)
 box(x,H+.91,-3.8,4.3,.107,.37,rail)
 for(let dx of [-1,1])box(x+dx,H+1.88,-3.8,.065,2,.075,cream)
}
siding(0,-3.8,13,0,2.72,.38)
for(let x of [-6.5,6.5]){
 siding(x,0,7.65,PI/2,0,1);siding(x,0,7.65,PI/2,2.65,.44)
 box(x,H+1,0,.32,.08,7.6,rail);block(x,0,.16,7.6)
 for(let z of [-3.75,-1.85,0,1.85,3.75])box(x,H+1.5,z,.14,3,.14,cream)
}
// Let light through behind the bed, between the prints. The kitchen
// keeps its shelf wall and has high clerestory lights above the shelves.
for(const [x,w,base,top] of [[-3.36,1.74,1.04,2.61],[4,3.87,2.47,2.93]]){
 const left=x<0?-6.5:1.5,right=x<0?-.5:6.5
 const a=x-w/2,b=x+w/2
 siding((left+a)/2,3.8,a-left);siding((b+right)/2,3.8,right-b)
 siding(x,3.8,w,0,0,base);siding(x,3.8,w,0,top,3.1-top)
 for(const h of [base,top])box(x,H+h,3.8,w+.23,.105,.29,cream)
 for(const side of [-1,1])box(x+side*w/2,H+(top+base)/2,3.8,.11,top-base,.196,cream)
 for(let j=1;j<4;j++)box(a+j*w/4,H+(top+base)/2,3.8,.042,top-base,.063,cream)
 if(x<0){
   box(x,H+1.89,3.8,w,.039,.091,cream)
   for(const side of [-1,1])for(let j=0;j<16;j++)box(x+side*1.29,H+base+.04+j*.1,3.935,.605,.093,.065,teal).rotation.x=-.42
 }
}
block(-3.5,3.8,6,.18);block(4,3.8,5,.18)
for(let z of [-2.5,2.35]){
 siding(-2.6,z,2.8,PI/2);block(-2.6,z,.16,2.85)
}
for(let x of [-7.8,-4.7,-1.6,1.6,4.7,7.8]){
 for(let z of [-7.57,6.25]){
  box(x,H+1.42,z,.152,2.84,.152,rail)
  for(const h of [.11,1,2.6]){
    box(x,H+h,z,.184,.047,.184,trim)
    box(x,H+h+.041,z,.175,.035,.175,rail)
  }
  block(x,z,.145,.145)
 }
}
function balustrade(x,z,len,side=false,y=H){
 const bar=(o,h,w,t,m)=>box(x+(side?0:o),y+h,z+(side?o:0),side?t:w,t,side?w:t,m)
 bar(0,.973,len,.086,rail);bar(0,.91,len,.051,trim);bar(0,.18,len,.085,timber)
 for(let i=-len/2+.13;i<len/2;i+=.53){
   const xx=x+(side?0:i),zz=z+(side?i:0)
   cyl(xx,y+1.016,zz,.007,.002,steel)
 }
 for(let i=-len/2+.13;i<len/2;i+=.265)box(x+(side?0:i),y+.56,z+(side?i:0),.045,.74,.045,rail)
}
balustrade(0,-7.59,15.7);balustrade(0,6.3,15.7);balustrade(-7.83,-5.995,3.19,true);balustrade(-7.83,3.95,4.7,true);balustrade(7.83,.7,11.25,true)
box(0,6.57,0,16.5,.17,8.45,inside)
for(let i of [-1,1]){
 const z=i<0?-6.04:5.23
 const roof=box(0,6.37,z,16.6,.15,i<0?4.6:3.5,deck)
 roof.rotation.x=.148*i
 for(let x=-8;x<=8;x+=1.6)box(x,6.23,z,.12,.16,i<0?4.55:3.46,timber).rotation.x=.148*i
}
// Corrugated gable roof, faded paint, and an attic louvre.
const zinc=roofing
for(const side of [-1,1]){
 const pitch=side*.42
 box(0,7.43,side*2.28,16.72,.16,5.13,zinc).rotation.x=pitch
 for(let x=-8.3;x<8.36;x+=.39)box(x,7.515,side*2.28,.037,.063,5.12,zinc).rotation.x=pitch
 for(let x of [-8.11,8.11]){
  box(x,7.38,side*2.28,.15,.21,5.1,cream).rotation.x=pitch
  box(x,6.41,side*1.85,.16,.23,3.72,cream)
 }
 for(let i=0;i<10;i++)box(7.95*side,6.65+i*.17,0,.11,.17,8-i*.79,mat(tint(0x65a095,.87+i*.012)))
 for(let j=0;j<8;j++)box(8.035*side,6.81+j*.09,0,.13,.068,1.23,teal)
}
for(let x of [-7.64,7.64]){
 box(x,5.88,.16,.2,.22,7.8,rail)
 for(let z of [-3.76,0,3.76])box(x,4.7,z,.16,2.6,.16,rail)
}
for(let x=-6.45;x<6.6;x+=2.15)box(x,6.32,0,.15,.27,7.9,rail)
// Exterior stairs descend toward the rear of the property.
box(8.77,H-.12,-6.27,1.62,.24,2.96,deck)
balustrade(9.51,-6.32,2.69,true);balustrade(8.68,-7.59,1.79)
for(let i=0;i<18;i++)box(8.76,H-(i+1)*H/18-.06,-4.63+i*.38,1.63,.12,.38,rail)
for(let x of [8.02,9.48]){
 rod([x,H-.19,-4.83],[x,-.19,2.04],.104,timber)
 rod([x,H+.96,-4.83],[x,.96,2.04],.064,rail)
 for(let i=0;i<=18;i+=3)box(x,H+.4-i*H/18,-4.83+i*.38,.09,1.17,.09,rail)
}
// Porch lounge, shaded sand-level bar and a couch in the great room.
const linen=flax,blue=oceanBlue
sofa(-3.7,H,-4.57,PI,linen);table(-3.7,H,-5.96)
sofa(4.3,0,-4.8,PI,blue);table(4.3,0,-6.18)
sofa(2.2,H+.023,.86,PI,blue);table(2.2,H+.02,-.52)

// A reading chair at the far end of the veranda.
const chair=new T.Group()
root.add(chair);chair.position.set(-5.98,H,-5.93);chair.rotation.y=1.85
seats.push({x:-5.88,y:H+1.25,z:-5.96,a:1.85-PI,porch:true})
for(const i of [-1,1]){
 for(const j of [-1,1])rod([i*.49,0,j*.42],[i*.46,.68,j*.34],.045,teak,chair)
 round(i*.46,.68,0,.12,.055,.89,.024,teak,chair)
 for(let j=-6;j<=6;j++)rod([i*.46,.26,j*.05],[i*.46,.67,j*.05],.014,rail,chair)
}
round(0,.268,0,1,.095,.93,.036,teak,chair)
for(let j=-7;j<=7;j++)rod([j*.06,.27,-.36],[j*.06,1.11,-.51],.024,teak,chair)
cushion(chair,0,.418,.038,.91,.26,.84,oceanBlue)
cushion(chair,0,.8,-.302,.92,.7,.27,oceanBlue,-.21)
cushion(chair,0,.724,-.052,.54,.426,.24,plaid,-.38,true)
shade(-5.98,H,-5.93,1.69,1.6);block(-5.98,-5.93,1.1,1.07)
function lantern(x,y,z){
 cyl(x,y+.029,z,.114,.05,trim)
 cyl(x,y+.215,z,.096,.34,glass)
 cyl(x,y+.374,z,.123,.035,brass)
 cyl(x,y+.43,z,.044,.084,trim,.112)
 put(new T.TorusGeometry(.065,.006,8,20),brass,x,y+.508,z)
 for(let i=0;i<4;i++)cyl(x+.099*cos(i*PI/2),y+.204,z+.099*sin(i*PI/2),.007,.322,brass)
 cyl(x,y+.119,z,.05,.146,cream)
 orb(x,y+.218,z,.014,.033,.014,new T.MeshBasicMaterial({color:0xffdb82}))
 shade(x,y,z,.41,.39)
}
lantern(-5.28,H+.033,-6.57);lantern(-5.56,H,-6.87)
lantern(5.84,0,-6.14)
function journal(x,y,z,a,m){
 box(x,y+.02,z,.255,.034,.341,cream,a)
 for(let h of [.002,.038])box(x,y+h,z,.267,.005,.35,m,a)
 box(x,y+.042,z,.172,.003,.038,brass,a)
}
journal(-3.075,H+.483,-5.713,-.12,teal)
journal(-3.075,H+.526,-5.713,.135,rust)
function rug(x,y,z,w,d){
 box(x,y+.017,z,w,.026,d,fabric(0xd59573,check))
 for(let s of [-1,1])for(let i=0;i<5;i++)box(x,y+.033,z+s*(d*.5-.085-i*.086),w,.008,.042,i%2?teal:cream)
}
rug(-3.69,H,-5.48,4.18,2.85);rug(2.2,H+.019,.05,4.68,3.1);rug(4.3,0,-5.15,4.04,3.27)
for(let p of [[-6.88,H,-4.67,1.09],[6.34,H,-6.76,1.35],[-7.16,H,-7.02,.78],[-1.61,H,-4.12,.61],[5.92,H,3.15,1.18],[-5.97,H,-3.24,.9],[6.6,0,-5,1.5],[-7,0,-6,1.28],[-2,0,-8,.88]])plant(...p)
const anchors=[]
for(let z of [-7.3,5.6]){
 for(let i=-16;i<16;i++){
  const t=x=>6.01-.35*Math.abs(sin(x*PI/8))
  rod([i*.48,t(i),z],[(i+1)*.48,t(i+1),z],.014,dark)
  if(i%2===0&&!(z<0&&(i===-2||i===-4)))anchors.push([i*.48,t(i),z])

 }
}
for(const p of [[-4,5.69,-7.3],[3.8,5.68,-7.3],[-4,2.72,-4],[4,2.72,-5],[-4.6,5.79,1],[2,5.8,2]])lamp(...p)
// Walnut tabletop receiver with a brass tuning scale and a live pilot lamp.
const radio=new T.Vector3(.13,H+.93,.86)
for(const x of [-.15,.41])for(const z of [.69,1.03])box(x,H+.35,z,.045,.7,.045,teak)
round(.13,H+.71,.86,.74,.07,.51,.025,teak)
block(.13,.86,.74,.51)
round(.13,H+.93,.86,.64,.37,.28,.046,timber)
round(.13,H+.93,1,.57,.29,.02,.009,dark)
for(let i=0;i<15;i++)box(-.13+i*.019,H+.93,1.015,.009,.25,.012,teak)
box(.29,H+.99,1.015,.208,.073,.01,cream)
for(let i=0;i<17;i++)box(.198+i*.011,H+1,1.022,.003,i%4?.019:.04,.004,dark)
box(.319,H+.99,1.024,.004,.061,.003,rust)
for(const x of [.226,.354])rod([x,H+.865,1.011],[x,H+.865,1.05],.041,brass)
const pilot=orb(.29,H+.866,1.022,.011,.011,.011,new T.MeshBasicMaterial({color:0x461a08}),scene)
// Old galley and a freestanding breakfast table
box(3.61,H+.45,3.28,4.04,.9,.9,teal);block(3.61,3.28,4.04,.9)
box(3.61,H+.94,3.28,4.17,.086,1,mat(0xffedd1,tile))
for(let i=0;i<6;i++){
 box(1.94+i*.665,H+.48,2.825,.623,.75,.04,seafoam)
 box(1.94+i*.665,H+.71,2.79,.21,.035,.04,timber)
}
for(let h of [1.49,2.04]){
 box(3.76,H+h,3.51,3.7,.063,.44,rail)
 for(let i=0;i<14;i++){
  const r=.06+rand()*.04
  cyl(2.2+i*.236,H+h+.14,3.47,r,.21,i%3?cream:rust)
 }
}
box(2.55,H+.994,3.2,1,.025,.53,dark)
rod([2.55,H+1,3.54],[2.55,H+1.36,3.54],.028,dark)
rod([2.55,H+1.36,3.54],[2.55,H+1.36,3.27],.028,dark)
for(let i=0;i<6;i++)orb(4.56+rand()*.34,H+1.07,3.23+rand()*.25,.094,.094,.094,mat(0xea8d29))
function cafe(x,y,z){
 cyl(x,y+.83,z,.77,.09,rail);cyl(x,y+.44,z,.114,.78,timber)
 for(let i of [-1,1]){
  if(i>0)seats.push({x:x+i*1.07,y:y+1.29,z,a:i*PI/2,porch:true})
  cyl(x+i*1.07,y+.5,z,.33,.1,i<0?mat(0x152123):teal)
  for(let j of [-1,1])for(let k of [-1,1])box(x+i*1.07+j*.17,y+.25,z+k*.17,.068,.5,.068,rail)
 }
 block(x,z,2.66,1.53,y>1);drinks(x,y+.88,z)
}
cafe(4.21,H,-5.6)
round(-4.63,H+.34,1.78,3.07,.51,3.35,.16,linen)
round(-4.63,H+.61,1.11,3.09,.14,1.93,.062,blue)
for(let x of [-5.38,-3.92])round(x,H+.73,2.92,1.3,.26,.72,.129,cream)
block(-4.63,1.78,3.07,3.35)
for(let [x,y,z] of [[2,6.06,.5],[-4.5,6.03,1],[2.8,2.66,-1]]){
 cyl(x,y+.16,z,.05,.41,dark);cyl(x,y,z,.2,.22,timber)
 const f=new T.Group();f.position.set(x,y,z);scene.add(f);fans.push(f)
 for(let j=0;j<5;j++){
  const a=j*2*PI/5
  box(.62*cos(a),0,.62*sin(a),1.08,.045,.19,timber,-a,f)
 }
}
// Slatted shutters, coastal prints and a dinghy by the pier
// Linen curtains gathered with a rope tie at the open seaward windows.
const voile=fabric(new T.Color(3.65,2.55,1.71))
voile.side=T.DoubleSide
for(let x of [-4.35,4.35]){
 rod([x-2.12,H+2.66,-3.59],[x+2.12,H+2.66,-3.59],.022,brass)
 for(let sign of [-1,1]){
   const cloth=new T.PlaneGeometry(1,1,54,42),pos=cloth.attributes.position
   for(let i=0;i<pos.count;i++){
     const u=pos.getX(i)+.5,t=pos.getY(i)+.5
     const fold=u*PI*10+.21*sin(6*t+u*7)
     const gather=1-Math.exp(-((t-.394)**2)*33)
     const width=.18+gather*(.5+t*.53)
     pos.setXYZ(i,x+sign*(1.881-u*width-.06*sin(t*PI)),H+.093+t*2.53+.024*cos(fold)*(1-t),-3.52+.105*sin(fold)*(.3+.7*gather)+.15*sin(t*PI))
   }
   cloth.computeVertexNormals();put(cloth,voile,0,0,0)
   for(let i=0;i<4;i++)cyl(x+sign*1.73,H+1.07+i*.012,-3.38,.135,.014,brass)
   for(let j=0;j<10;j++)put(new T.TorusGeometry(.048,.007,6,18),brass,x+sign*(1.87-.131*j),H+2.643,-3.59).rotation.y=PI/2
 }
}
for(let x of [-6.09,-2.68,2.67,6.09]){
 for(let j=0;j<16;j++)box(x,H+1.04+j*.108,-3.94,.71,.081,.07,teal).rotation.x=.32
}
for(let x of [-1.63,-5.09]){
 box(x,H+1.65,3.68,1.19,1.63,.09,timber)
 const z=3.616
 box(x,H+1.65,z,1.08,1.52,.034,cream)
 box(x,H+1.42,z-.023,.91,.49,.028,teal)
 orb(x,H+1.89,z-.03,.248,.248,.017,rust)
}

office({H,box,round,cyl,rod,orb,put,shade,block,siding,mat,root,teak,trim,rail,timber,roofing,inside,cream,steel,brass,teal,rust,pine,clothNormal,plant,lamp,journal,seats})
// A pair of teak chairs face the fire bowl. Each has a slung back,
 // upholstered seat, piping and woven side panels.
for(const s of [-1,1]){
 const g=new T.Group();root.add(g)
 g.position.set(6.5+s*2.32,.055,22.36)
 g.rotation.y=-s*1.38
 seats.push({x:g.position.x-s*.1,y:1.28,z:22.38,a:g.rotation.y+PI,garden:true})
 for(const side of [-1,1]){
   for(const k of [-1,1])rod([side*.472,.02,k*.44],[side*.472,.67,k*.35],.037,teak,g)
   round(side*.47,.699,0,.092,.078,1.05,.033,teak,g)
   for(let j=0;j<20;j++){
     const z=-.39+j*.041
     rod([side*.47,.25,z],[side*.47,.674,z+.044],.011,rail,g)
   }
   rod([side*.428,.22,-.34],[side*.428,1.07,-.55],.033,teak,g)
 }
 for(let i=0;i<6;i++)box(0,.42+i*.124,-.39-i*.031,.86,.093,.067,teak,0,g)
 round(0,.247,0,1.02,.144,.98,.038,teak,g)
 cushion(g,0,.413,.04,.88,.235,.84,linen)
 cushion(g,0,.812,-.306,.866,.673,.265,linen,-.215)
 cushion(g,s*.175,.695,-.104,.46,.48,.208,s<0?coral:oceanBlue,-.43,true).rotation.z=s*.126
 shade(g.position.x,.055,22.36,1.72,1.55);block(g.position.x,22.36,1.02,1.12,false)
 const x=6.5+s*1.98
 cyl(x,.278,23.45,.259,.47,teal);cyl(x,.527,23.45,.337,.048,teak)
 journal(x,.551,23.45,.26*s,s<0?rust:teal)
 block(x,23.45,.6,.6,false)
}
for(const z of [20.02,25.55]){
 const sag=j=>2.98-.27*sin(j*PI/24)
 for(let j=0;j<24;j++){
   const x=2.5+j/3
   rod([x,sag(j),z],[x+1/3,sag(j+1),z],.009,dark)
   if(j%3===1)anchors.push([x,sag(j),z])
 }
}
boardRack({root,put,box,rod,shade,block,teak,brass,cream})
tracks(scene)
const neighborhood=district(scene,{block,shade,palm,plant,box,rod,timber,rail,teak,trim,cream,sofa,seats,flax,lantern})
// Batch static meshes by surface type and bake their individual colors.
root.updateMatrixWorld()
const buckets=new Map()
root.traverse(o=>{
 if(!o.isMesh||o.material.transparent)return
 const m=o.material,k=[m.type,m.roughnessMap?.uuid,m.map?.uuid,m.normalMap?.uuid,m.side,m.roughness,m.metalness,o.geometry.hasAttribute('bend')].join(':')
 if(!buckets.has(k))buckets.set(k,{m,list:[]})
 buckets.get(k).list.push(o)
})
for(const {m,list} of buckets.values()){
 const count=list.reduce((n,o)=>n+o.geometry.attributes.position.count,0)
 const attr={},ix=[]
 for(const [name,n] of Object.entries({position:3,normal:3,color:3,uv:2}))attr[name]=new T.BufferAttribute(new Float32Array(n*count),n)
 if(list[0].geometry.hasAttribute('bend'))attr.bend=new T.BufferAttribute(new Float32Array(4*count),4)
 let offset=0
 for(const o of list){
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld),c=o.material.color
  if(attr.bend)attr.bend.array.set(g.attributes.bend.array,offset*4)
  for(const key of ['position','normal','uv'])if(g.attributes[key])attr[key].array.set(g.attributes[key].array,offset*attr[key].itemSize)
  for(let i=0;i<g.attributes.position.count;i++){
    const wet=o.material===shoreSand?1-.46*T.MathUtils.smoothstep(-g.attributes.position.getZ(i),14,16.6):1
    attr.color.setXYZ(offset+i,c.r*wet,c.g*wet,c.b*wet)
  }
  for(let i=0;i<(g.index?.count??g.attributes.position.count);i++)ix.push(offset+(g.index?g.index.array[i]:i))
  offset+=g.attributes.position.count;o.removeFromParent()
 }
 const geo=new T.BufferGeometry()
 // Soften indirect light beneath the roof and around floor contacts.
 for(let i=0;i<count;i++){
  const x=Math.abs(attr.position.getX(i)),z=attr.position.getZ(i),y=attr.position.getY(i)
  const height=y>=3.39?y-3.4:y
  const shelter=T.MathUtils.clamp(Math.min(attr.position.getX(i)<-7.8 && z>-4.4 && z<1.6?13.1-x:8.15-x,z+7.86,6.6-z),0,1)
  const ao=1-shelter*(.13+.39*Math.exp(-Math.max(.0,height)*5)+.23*Math.max(0,-attr.normal.getY(i)))
  for(let j=0;j<3;j++)attr.color.array[i*3+j]*=ao
 }
 for(const key in attr)geo.setAttribute(key,attr[key])
 geo.setIndex(ix)
 const mm=m.clone();mm.color.set(0xffffff);mm.vertexColors=true
 if(attr.bend)coastalLeaves(mm)
 if(m===shoreSand){
   mm.onBeforeCompile=shader=>{
     const field='varying vec3 beachPoint;\n'
     shader.vertexShader=field+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbeachPoint=position;')
     shader.fragmentShader=field+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       float wet=smoothstep(14.19,16.28,-beachPoint.z+.24*sin(beachPoint.x*1.9)+.17*cos(beachPoint.x*.84));
       roughnessFactor=mix(.87,.116,wet);
       diffuseColor.rgb*=1.-.31*wet;
     `)
   }
 }
 const mesh=new T.Mesh(geo,mm);mesh.castShadow=mesh.receiveShadow=!mm.isMeshBasicMaterial;scene.add(mesh)
}
return {timber,props,radio,pilot,solid,seats,lights,fans,anchors,neighborhood}
}
