import * as T from './three.module.min.js'

// The final breakdown has its own clock. Wheel motion and particle ages
// are evaluated from it so the sequence survives a slow frame or rotation.
const {sin,cos,exp,min,max}=Math
function cloud(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  let seed=591
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<105;i++){
    const a=rand()*6.283,r=rand()*43,x=64+cos(a)*r,y=64+sin(a)*r
    const brush=ctx.createRadialGradient(x,y,0,x,y,8+rand()*13)
    brush.addColorStop(0,'#ffffffb0')
    brush.addColorStop(.63,'#ffffff40')
    brush.addColorStop(1,'#ffffff00')
    ctx.fillStyle=brush
    ctx.fillRect(0,0,128,128)
  }
  return new T.CanvasTexture(canvas)
}

export function wreckEffects(frame,wheels){
  function build(){
    const root=new T.Group()
    frame.add(root)
    const map=cloud(),puffs=[]
    for(let i=0;i<46;i++){
      const flame=i<16
      const material=new T.SpriteMaterial({map,transparent:true,depthWrite:false,
        blending:flame?T.AdditiveBlending:T.NormalBlending})
      const sprite=new T.Sprite(material)
      sprite.renderOrder=flame?3:2
      root.add(sprite)
      puffs.push(sprite)
    }
    const lamp=new T.PointLight(0xff7324,0,4)
    lamp.position.set(0,1.14,-1.55)
    // Changing the light count invalidates shaders across the whole scene.
    // Keep the lamp registered, dark until impact, even when the debris hides.
    frame.add(lamp)
    const rays=new T.BufferGeometry()
    const pos=new T.BufferAttribute(new Float32Array(6*72),3)
    rays.setAttribute('position',pos)
    const sparks=new T.LineSegments(rays,new T.LineBasicMaterial({color:0xffce6e,transparent:true,depthWrite:false}))
    sparks.frustumCulled=false
    root.add(sparks)
    const tyre=new T.Group()
    const copy=wheels.find(w=>w.front).wheel.clone()
    tyre.add(copy)
    root.add(tyre)
    const bearing=new T.Group()
    root.add(bearing)
    for(const [radius,depth,color] of [[.191,.052,0x535254],[.079,.078,0x191915],[.046,.093,0x8b8480]]){
      const disc=new T.Mesh(new T.CylinderGeometry(radius,radius,depth,32),new T.MeshStandardMaterial({color,metalness:.65,roughness:.44}))
      disc.rotation.z=1.571
      bearing.add(disc)
    }
    const caliper=new T.Mesh(new T.BoxGeometry(.084,.159,.073),new T.MeshStandardMaterial({color:0xa41a12}))
    caliper.position.z=.153
    bearing.add(caliper)
    root.visible=false
    return {root,bearing,tyre,copy,lamp,sparks,pos,puffs}
  }
  const {root,bearing,tyre,copy,lamp,sparks,pos,puffs}=build()
  return a=>{
    if(a.wreck==null){
      if(root.visible){
        root.visible=false
        lamp.intensity=0
        for(const w of wheels)w.hub.visible=true
      }
      return
    }
    root.visible=true
    const dir=a.wreckSide,t=a.wreck
    for(const w of wheels)if(w.front)w.hub.visible=t<.24||Math.sign(w.hub.position.x)!==dir
    const flight=Math.max(0,t-.24)
    const rise=flight<1.03?flight*(5.05-4.905*flight):
      flight<1.49?(flight-1.03)*(2.26-4.905*(flight-1.03)):
      flight<1.68?(flight-1.49)*(.94-4.905*(flight-1.49)):0
    tyre.visible=bearing.visible=t>=.24
    bearing.position.set(dir*.794,.301,-1.43)
    const roll=min(1,max(0,(flight-1.42)*1.62))
    tyre.position.set(dir*(.81+2.13*(1-exp(-flight*1.7))),.345+rise-.19*roll,-1.43-1.41*(1-exp(-flight)))
    tyre.rotation.set(0,dir*(1-exp(-flight*3))*.95,dir*(.51*sin(flight*6)*(1-roll)+1.57*roll),'YXZ')
    copy.rotation.y=dir>0?Math.PI:0
    copy.rotation.x=-min(2.5,flight)*16+min(2.5,flight)**2*3.2
    const blast=max(0,t-.19)
    const pulse=t<.19?0:exp(-blast*3.6)
    lamp.intensity=37*pulse+1.9*(1+sin(t*31)*.4)
    sparks.material.opacity=pulse*1.5
    for(let i=0;i<72;i++){
      const speed=1.6+3.5*(.5+.5*cos(i*72.54))
      for(let j=0;j<2;j++){
        const f=max(0,blast-j*.035)
        pos.setXYZ(2*i+j,sin(i*14)*speed*f,.82+f*(2.6+2.4*sin(i*23)-5.8*f),-1.59+cos(i*14)*speed*f)
      }
    }
    pos.needsUpdate=true
    for(let i=0;i<puffs.length;i++){
      const o=puffs[i],fire=i<16
      const age=t-.19-(fire?i*.018:(i-16)*.059)
      o.visible=age>=0
      if(!o.visible)continue
      const u=(age/(fire?.46:1.82))%1
      const size=fire?(.22+pulse*1.33)*(1.2-u):.44+u*1.69
      o.position.set(.31*sin(i*24)+u*(.21*sin(i)-.56*dir),.83+u*(fire?.52+pulse:2.58),-1.57+.32*cos(i*19)+u*(fire?.25:1.17))
      o.scale.set(size,size*(fire?1.7:1),1)
      o.material.rotation=i+u*1.86
      if(fire)o.material.color.setRGB(1,.095+.62*(1-u)**3,.009)
      else o.material.color.setScalar(.018+.13*u)
      o.material.opacity=(fire?.96:Math.max(.25,.8-t*.133))*sin(u*Math.PI)**.63*(fire?max(.08,1-t*.29):1)
    }
  }
}
