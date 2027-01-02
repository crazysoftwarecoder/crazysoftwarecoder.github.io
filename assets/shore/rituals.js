import * as T from '../alps/three.module.min.js'

export function rituals(scene,cam,props,radio,pilot,soundscape,hands,effects){
 const bar=document.createElement('div')
 bar.id='actions'
 document.body.append(bar)
 function button(label){
   const b=document.createElement('button')
   b.textContent=label;b.hidden=true;bar.append(b);return b
 }
 const drink=button('Sip · G'),smoke=button('Cigar · H'),tuner=button('Radio · R')
 const sound=soundscape(document.getElementById('surf'),document.getElementById('soundicon'),radio,pilot,tuner,effects)
 const ember=new T.Mesh(new T.SphereGeometry(.012,12,8),new T.MeshBasicMaterial({color:0xff6520}))
 const mist=document.createElement('canvas')
 mist.width=mist.height=64
 const brush=mist.getContext('2d'),gradient=brush.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'#eee');gradient.addColorStop(1,'transparent')
 brush.fillStyle=gradient;brush.fillRect(0,0,64,64)
 const map=new T.CanvasTexture(mist)
 const wisps=Array.from({length:18},()=>{
   const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
   sprite.visible=false;scene.add(sprite);return sprite
 })
 let active,elapsed=0,near=false,reach={}
 function reset(leaving=true){
   if(active){
     effects.gesture(null)
     active.object.position.copy(active.home)
     active.object.quaternion.identity()
     active=null
   }
   ember.removeFromParent()
   for(const w of wisps)w.visible=false
   if(!leaving){drink.hidden=!reach.drink;smoke.hidden=!reach.smoke;return}
   reach={};near=false
   drink.hidden=smoke.hidden=tuner.hidden=true
 }
 function start(kind){
   if(active||!reach[kind])return
   active=reach[kind];elapsed=0
   effects.gesture(kind==='smoke'?'cigar':'drink')
   window.gtag?.('event',kind==='drink'?'stillwater_drink':'stillwater_cigar')
   if(kind==='smoke'){
     active.object.add(ember)
     ember.position.set(-.27,0,-.092)
   }
 }
 drink.onclick=()=>start('drink')
 smoke.onclick=()=>start('smoke')
 function key(k){
   if(k==='r'&&near)tuner.click()
   if(k==='g')start('drink')
   if(k==='h')start('smoke')
 }
 function tick(dt,seat,travel,run,living){
   sound(dt,cam.position,travel,run)
   near=living&&radio.distanceTo(cam.position)<4.8
   tuner.hidden=!near
   reach={}
   if(seat)for(const p of props){
     const d=p.home.distanceTo(cam.position)
     if(d<1.95&&d<(reach[p.kind]?.home.distanceTo(cam.position)??Infinity))reach[p.kind]=p
   }
   drink.hidden=!reach.drink||!!active
   smoke.hidden=!reach.smoke||!!active
   if(!active)return
   elapsed+=dt
   const cigar=active.kind==='smoke',end=cigar?2.65:2.12
   if(elapsed>=end){reset(false);return}
   const smooth=T.MathUtils.smoothstep
   const lift=smooth(elapsed,0,.78)*(1-smooth(elapsed,end-.81,end))
   const tilt=smooth(elapsed,.54,1.03)*(1-smooth(elapsed,end-.95,end-.41))
   const portrait=1-smooth(cam.aspect,.5,1)
   const dest=new T.Vector3(cigar?.012-.035*portrait:.012-.033*portrait,-.072,-.108-.044*portrait).applyQuaternion(cam.quaternion).add(cam.position)
   const obj=active.object
   obj.position.lerpVectors(active.home,dest,lift)
   obj.position.y+=.19*Math.sin(lift*Math.PI)
   const rotation=new T.Quaternion().setFromEuler(new T.Euler(cigar?.08:.55+tilt*1.12,cigar?-1.09:.095*portrait,cigar?-.11:.17-.29*portrait))
   obj.quaternion.identity().slerp(rotation.premultiply(cam.quaternion),lift)
   hands.hold(obj,cigar,lift)
   if(cigar){
     ember.material.color.setRGB(.34+tilt,.053+.16*tilt,.009)
     wisps.forEach((w,i)=>{
       const t=elapsed-.87-i*.052
       w.visible=t>0&&t<.87
       if(!w.visible)return
       w.position.set(.04+.09*t+.025*Math.sin(7*t+i*.2),-.065+.26*t,-.23-.38*t)
         .applyQuaternion(cam.quaternion).add(cam.position)
       w.scale.setScalar(.046+t*.19)
       w.material.opacity=.18*Math.sin(Math.PI*t/.87)
     })
   }
 }
 const bounds=new T.Box3().setFromCenterAndSize(radio,new T.Vector3(.68,.42,.34))
 return {tick,key,reset,get busy(){return !!active},hit(ray){
   if(!near||!ray.intersectsBox(bounds))return false
   tuner.click();return true
 }}
}
