import * as T from '../alps/three.module.min.js'

export const officeX=-10.35
export const inOffice=(x,z)=>x< -7.84 && z> -4.4 && z<1.6
export function office({H,box,round,cyl,rod,orb,put,shade,block,siding,mat,root,teak,trim,
 rail,timber,roofing,inside,cream,steel,brass,teal,rust,pine,clothNormal,plant,lamp,journal,seats}){
 const X=officeX, Y=H+.02
 const {PI,sin,cos}=Math
 const walnut=mat(0xc59a78,pine),black=mat(0x191d20),suede=mat(0x21433f)
 const leather=mat(0x80432c)
 leather.normalMap=clothNormal;leather.normalScale.set(.18,.18);leather.roughness=.46
 // Extend the existing west gallery onto a braced platform, leaving its
 // covered walkway open between the bedroom, office and porch.
 box(-10.46,H-.14,-1.4,4.92,.28,6.26,timber)
 box(X,H+.005,-1.4,5,.03,6,inside)
 for(const x of [-8.13,-12.58])for(const z of [-4.16,1.35]){
   box(x,1.55,z,.25,3.14,.25,timber);block(x,z,.25,.25,false)
   rod([x,2.04,z],[x+(x<X?1:-1),3.13,z],.1,timber)
   rod([x,2.04,z],[x,3.13,z+(z<0?1:-1)],.1,timber)
 }
 for(let z=-4.41;z<1.75;z+=1.2)box(X,H-.36,z,5.1,.19,.15,trim)
 // Sloping metal roof and a continuous ocean-facing picture window.
 for(const [h,m] of [[3.14,inside],[3.26,roofing]])
   box(X,H+h,-1.4,5.83,.132,6.88,m).rotation.z=.074
 for(let z=-4.66;z<2;z+=1.06)box(X,H+2.99,z,5.74,.18,.11,timber).rotation.z=.074
 for(const x of [-12.85,-7.85]){
   for(const z of [-4.4,1.6])box(x,H+1.52,z,.19,3.1,.19,rail)
   box(x,H+2.82,-1.4,.18,.36,6.12,trim)
 }
 for(const z of [-4.4,1.6]){
   siding(X,z,5,0,0,z<0?.72:2.67)
   box(X,H+2.86,z,5.15,.43,.19,teak)
   block(X,z,5,.16)
 }
 box(X,H+.74,-4.4,5.12,.096,.36,rail)
 for(const x of [X-1.79,X+1.79])box(x,H+1.7,-4.4,.071,1.97,.085,teak)
 siding(-12.85,-1.4,6,PI/2,0,.87)
 box(-12.85,H+.91,-1.4,.35,.085,6,rail)
 for(let z=-2.9;z<1.6;z+=1.5)box(-12.85,H+1.8,z,.1,1.76,.095,rail)
 block(-12.85,-1.4,.16,6)
 for(const [z,len] of [[-3.58,1.64],[.32,2.56]]){
   siding(-7.85,z,len,PI/2,0,2.7);block(-7.85,z,.15,len)
 }
 for(const z of [-2.76,-.96])box(-7.85,H+1.33,z,.22,2.66,.12,rail)
 box(-7.85,H+2.53,-1.86,.23,.23,1.86,rail)
 // Built-in bookcase opposite the windows.
 for(const x of [X-1.73,X,X+1.73])box(x,Y+1.14,1.32,.075,2.28,.43,walnut)
 for(let i=0;i<6;i++)box(X,Y+.16+i*.424,1.32,3.56,.056,.43,teak)
 for(let i=0;i<68;i++){
   const x=X-1.58+(i%17)*.09+(i%3===0?1.77:0)
   const h=.23+.125*Math.abs(sin(i*3.57)),y=Y+.188+Math.floor(i/17)*.424
   box(x,y+h/2,1.27,.082,h,.254,[teal,rust,cream,trim][i%4])
   box(x,y+h-.06,1.14,.064,.009,.009,brass)
 }
 block(X,1.32,3.54,.43)
 plant(X-1.98,Y,-.26,1.15);plant(X+2,Y,.99,.94)
 lamp(X,5.94,-.48)
 // Wide writing desk with two under-desk drawers and an inset leather blotter.
 const top=Y+.785
 round(X,top-.048,-3.26,3.9,.096,1.16,.032,walnut)
 block(X,-3.26,3.9,1.16);shade(X,Y,-3.26,4.72,1.92)
 for(const side of [-1,1]){
   const x=X+side*1.64
   for(const z of [-3.68,-2.84]){
     box(x,Y+.35,z,.112,.7,.112,trim)
     cyl(x,Y+.045,z,.083,.09,brass)
   }
   round(x,top-.185,-3.25,.514,.19,.97,.028,teak)
   rod([x-.085,top-.18,-2.747],[x+.085,top-.18,-2.747],.012,brass)
 }
 round(X,top+.006,-3,2.32,.012,.538,.006,suede)
 // The two panels have independent illuminated desktop surfaces.
 function screen(side){
   const c=document.createElement('canvas');c.width=960;c.height=540
   const g=c.getContext('2d')
   const gradient=g.createLinearGradient(0,0,0,540)
   const colors=side<0?['#23395d','#de8973','#f8c177']:['#133656','#5facae','#f4dbb4']
   colors.forEach((v,i)=>gradient.addColorStop(i*.5,v))
   g.fillStyle=gradient;g.fillRect(0,0,960,540)
   g.fillStyle='#fff3d5';g.beginPath();g.arc(side<0?660:330,264,52,0,2*PI);g.fill()
   for(let i=0;i<5;i++){
     g.fillStyle=['#38597166','#24456388','#193f51','#123247','#0d2634'][i]
     g.beginPath();g.moveTo(0,540)
     for(let x=0;x<=960;x+=2){
       const u=x+side*313+i*185
       g.lineTo(x,303+i*50+48*sin(u*.009)+19*sin(u*.02)+4*cos(u*.11))
     }
     g.lineTo(960,540);g.fill()
   }
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   return new T.MeshBasicMaterial({map})
 }
 for(const side of [-1,1]){
   const x=X+side*.408
   round(x,top+.022,-3.642,.36,.044,.235,.019,black)
   box(x,top+.163,-3.684,.065,.306,.06,steel)
   const group=new T.Group();root.add(group);group.position.set(x,top+.29,-3.602)
   group.rotation.y=-side*.091;group.scale.setScalar(.815)
   round(0,0,0,.942,.551,.045,.016,black,group)
   put(new T.PlaneGeometry(.918,.516),screen(side),0,.005,.024,group)
   orb(.429,-.265,.024,.003,.003,.002,cream,group)
 }
 const keyboard=X-.48
 round(keyboard,top+.026,-2.937,.517,.027,.187,.012,black)
 for(let row=0;row<6;row++)for(let j=0;j<18;j++){
   if(row===5&&j>3&&j<10)continue
   const space=row===5&&j===3
   box(keyboard+(j-8.5+(space?3:0))*.0278,top+.046,-3.01+row*.029,space?.191:.025,.016,.025,row===0&&j===0?rust:cream)
 }
 const legends=document.createElement('canvas')
 legends.width=1080;legends.height=360
 const ink=legends.getContext('2d')
 ink.fillStyle='#212422';ink.font='bold 23px sans-serif';ink.textAlign='center'
 const rows=[' 1234567890-=    /',' QWERTYUIOP[]  789',' ASDFGHJKL;    456',' ZXCVBNM,./    123','             ↑ 0. ','            ←↓→   ']
 rows.forEach((keys,i)=>[...keys].forEach((key,j)=>ink.fillText(key,30+j*60,38+i*60)))
 const print=new T.MeshBasicMaterial({map:new T.CanvasTexture(legends),transparent:true,depthWrite:false})
 const caps=put(new T.PlaneGeometry(.5004,.174),print,keyboard,top+.0546,-2.9375)
 caps.rotation.x=-PI/2;caps.castShadow=false
 orb(keyboard+.393,top+.038,-2.92,.043,.032,.071,black)
 journal(X+1.45,top,-3.05,.12,teal)
 journal(X+1.45,top+.042,-3.05,-.07,rust)
 plant(X-1.65,top,-3.52,.37)
 // High-backed leather swivel chairs, each with a five-spoke caster base.
 for(const side of [-1,1]){
   const x=X+side*.605,z=-2.108
   shade(x,Y,z,1.21,1.23);block(x,z,.812,.85)
   cyl(x,Y+.267,z,.046,.384,steel)
   cyl(x,Y+.219,z,.062,.198,black)
   for(let i=0;i<5;i++){
     const a=i*PI*.4,dx=.382*cos(a),dz=.382*sin(a)
     rod([x,Y+.156,z],[x+dx,Y+.092,z+dz],.024,steel)
     cyl(x+dx,Y+.066,z+dz,.015,.068,black)
     cyl(x+dx,Y+.045,z+dz,.045,.062,black).rotation.z=PI/2
   }
   round(x,Y+.432,z,.685,.126,.634,.061,black)
   round(x,Y+.526,z,.707,.145,.676,.072,leather)
   round(x,Y+.94,z+.338,.679,.846,.128,.061,leather).rotation.x=.11
   round(x,Y+1.406,z+.375,.573,.205,.155,.076,leather).rotation.x=.11
   for(const s of [-1,1]){
     rod([x+s*.29,Y+.52,z+.218],[x+s*.272,Y+1.294,z+.439],.015,brass)
     rod([x+s*.167,Y+1.274,z+.382],[x+s*.167,Y+1.426,z+.382],.014,steel)
   }
   for(let k=0;k<4;k++){
     round(x,Y+.638+k*.177,z+.357+k*.02,.588,.18,.084,.04,leather).rotation.x=.11
   }
   round(x,Y+1.17,z+.468,.126,.026,.009,.004,brass)
   for(let j=0;j<5;j++){
     const head=j===4
     round(x,Y+.651+j*.182,z+.209+j*.021,head?.592:.681,head?.229:.188,.17,.082,leather).rotation.x=.11
   }
   for(const s of [-1,1]){
     const arm=x+s*.363
     rod([arm,Y+.478,z-.208],[arm,Y+.747,z-.121],.024,steel)
     rod([arm,Y+.478,z+.201],[arm,Y+.747,z+.164],.024,steel)
     round(arm,Y+.756,z,.103,.088,.521,.042,leather)
   }
   seats.push({x,y:Y+1.38,z,a:side*.289,office:true})
 }
}
