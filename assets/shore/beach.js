import * as T from '../alps/three.module.min.js'

// A low rack fixed to the ocean-side posts. The rails taper along the
// length of each board. The nose lifts more than the tail (rocker).
export function boardRack({root,put,box,rod,shade,block,teak,brass,cream}){
 const x=-3.16,z=-7.71
 for(const dx of [-1.26,1.26]){
   box(x+dx,.68,z,.098,1.33,.097,teak)
   box(x+dx,.082,z-.17,.153,.13,.65,teak)
   rod([x+dx,.077,z-.39],[x+dx,.49,z],.044,teak)
 }
 for(const y of [.148,1.124])box(x,y,z,2.71,.112,.112,teak)
 for(const dx of [-1.08,-.37,.37,1.08]){
   box(x+dx,1.12,z-.19,.052,.067,.38,teak)
   box(x+dx,1.12,z-.384,.062,.074,.036,brass)
 }
 box(x,.124,z-.36,2.62,.12,.29,teak)
 block(x,z-.21,2.71,.57,false)
 shade(x,.009,z-.2,3.25,1.05)
 for(const [i,h] of [2.35,2.02,2.72].entries()){
   const board=new T.Group()
   board.position.set(x+(i-1)*.726,.18,z-.43)
   board.rotation.set(.16,i===1?-.27:.09,.03-i*.022)
   root.add(board)
   const art=document.createElement('canvas');art.width=512;art.height=1024
   const paint=art.getContext('2d')
   const accent=['#a33e25','#215952','#db992c'][i]
   paint.fillStyle=['#e6dac4','#589e95','#f7dfb8'][i];paint.fillRect(0,0,512,1024)
   paint.fillStyle=accent
   for(const u of [6,449])paint.fillRect(u,0,57,1024)
   paint.save();paint.translate(256,710);paint.rotate([.11,-.26,.23][i])
   for(const [a,b] of [[-84,8],[-68,51],[-9,13]])paint.fillRect(-380,a,760,b)
   paint.restore()
   paint.fillStyle='#8c572d';paint.fillRect(253,0,6,1024)
   paint.fillStyle='#efe9d3';paint.beginPath();paint.arc(256,215,53,0,2*Math.PI);paint.fill()
   paint.strokeStyle=accent;paint.lineWidth=6
   for(let k=-1;k<2;k++){
     paint.beginPath();paint.moveTo(221,216+k*11);paint.quadraticCurveTo(239,197+k*11,256,216+k*11)
     paint.quadraticCurveTo(272,232+k*11,291,216+k*11);paint.stroke()
   }
   const skin=new T.CanvasTexture(art);skin.colorSpace=T.SRGBColorSpace;skin.anisotropy=4
   const shell=new T.MeshStandardMaterial({map:skin,roughness:.283,side:T.DoubleSide})
   const g=new T.SphereGeometry(1,36,72)
   const p=g.attributes.position,uv=g.attributes.uv
   for(let j=0;j<p.count;j++){
     const f=(p.getY(j)+1)*.5,a=p.getX(j),b=p.getZ(j)
     const width=[.287,.274,.305][i]*(1+.15*f)*(i===1?1.24-.62*f:1)
     const rail=Math.sign(b)*Math.pow(Math.abs(b),.64)*.044
     p.setXYZ(j,a*width,h*f,rail-.116*f**6-.037*(1-f)**5)
     uv.setXY(j,.5+.493*a,f)
   }
   g.computeVertexNormals()
   put(g,shell,0,0,0,board)
   const fin=new T.Shape()
   fin.moveTo(0,0);fin.lineTo(.24,0);fin.quadraticCurveTo(.16,.045,-.034,.19);fin.quadraticCurveTo(.012,.087,0,0)
   const blade=put(new T.ExtrudeGeometry(fin,{depth:.013,bevelThickness:.004,bevelSize:.004,bevelSegments:2}),cream,0,.19,.024,board)
   blade.rotation.set(Math.PI/2,0,Math.PI/2)
 }
}

// Foot impressions are dark at the lip and pale on the sunlit inner edge.
// Leave the wet swash and the walking path clear of scattered shell debris.
export function tracks(scene){
 let seed=612
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 const c=document.createElement('canvas');c.width=128;c.height=256
 const ctx=c.getContext('2d')
 function mark(x,y,w,h){
   const g=ctx.createRadialGradient(x,y,0,x,y,w)
   g.addColorStop(0,'#6b4b2c3a');g.addColorStop(.68,'#52341973');g.addColorStop(1,'#77583500')
   ctx.save();ctx.translate(x,y);ctx.scale(1,h/w);ctx.translate(-x,-y)
   ctx.fillStyle=g;ctx.fillRect(x-w,y-w,w*2,w*2);ctx.restore()
 }
 mark(62,188,31,39);mark(79,142,19,53);mark(59,92,43,48)
 for(let i=0;i<5;i++)mark(28+i*16,39+i*5,13-i*1.42,16-i*1.65)
 const print=new T.CanvasTexture(c);print.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshBasicMaterial({map:print,transparent:true,opacity:.68,depthWrite:false})
 const plane=new T.PlaneGeometry(.207,.335);plane.rotateX(-Math.PI/2)
 const left=plane.clone()
 for(let i=0;i<4;i++)left.attributes.uv.setX(i,1-left.attributes.uv.getX(i))
 const pair=[plane,left].map(g=>new T.InstancedMesh(g,mat,32))
 pair.forEach(o=>o.count=0)
 const temp=new T.Object3D()
 for(const [x,z,endX,endZ,n] of [[-3.2,-8.46,-.51,-11.57,7],[1,-11.5,7.9,-8.23,13],[9.88,.57,10.35,-7.9,14]]){
   const a=Math.atan2(x-endX,z-endZ)
   for(let j=0;j<n;j++){
     const s=j%2?1:-1,delta=.137*s+.16*Math.sin(j*.52)
     temp.position.set(x+(endX-x)*j/n+delta*Math.cos(a),-.009,z+(endZ-z)*j/n-delta*Math.sin(a))
     temp.rotation.set(0,a-.12*s+.11*random(),0);temp.updateMatrix()
     // Mirror UV through the vertex layout for left and right footprints.
     const mesh=pair[j%2];mesh.setMatrixAt(mesh.count++,temp.matrix)
   }
 }
 scene.add(...pair)
}
