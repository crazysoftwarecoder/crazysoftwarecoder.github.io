import * as T from './three.module.min.js'

// A scraped patch of clear coat, exposed primer and a few deep cuts.
// Draw once, then project in undeformed panel coordinates.
function abrasion(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=256
  let state=17
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const c=canvas.getContext('2d')
  for(let i=0;i<190;i++){
    const x=64+rand()*560,y=128+(rand()+rand()+rand()-1.5)*65
    const w=28+rand()**3*355,h=.5+rand()**5*6
    const rise=(rand()-.5)*28
    c.fillStyle=i<85?'#100f10ac':i%6?'#9a9a95a3':'#eeeaddd0'
    c.beginPath()
    c.moveTo(x,y)
    for(let j=1;j<9;j++)c.lineTo(x+w*j/9,y+rise*j/9-h*rand())
    c.lineTo(x+w,y+rise)
    for(let j=8;j>0;j--)c.lineTo(x+w*j/9,y+rise*j/9+h*rand())
    c.fill()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}
export function bodyDamage(materials){
  const levels=new T.Vector4(0,0,0,0),scars=abrasion()
  for(const material of materials){
    const compile=material.onBeforeCompile
    const key=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>key+'-panel-wear'
    material.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      shader.uniforms.wear={value:levels}
      shader.uniforms.scars={value:scars}
      shader.vertexShader='attribute vec3 restPanel; varying vec3 panel;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n panel=restPanel;')
      shader.fragmentShader='varying vec3 panel;uniform vec4 wear;uniform sampler2D scars;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float endHit=(panel.z<0.?wear.x:wear.y)*smoothstep(1.94,2.26,abs(panel.z));
        float flank=(panel.x<0.?wear.z:wear.w)*smoothstep(.78,.88,abs(panel.x));
        float force=max(endHit,flank);
        if(force>.001){
          float across=endHit>flank?(panel.x+.49)*1.82:panel.z*.68;
          float height=panel.y-(endHit>flank?.47:.54)+across*(endHit>flank?.14:.042);
          vec4 scar=texture2D(scars,vec2(across*.5,height*2.3)/(.43+.57*force)+.5);
          outgoingLight=mix(outgoingLight,scar.rgb*.52,scar.a*min(1.,force*3.));
        }
        #include <opaque_fragment>`)
    }
  }
  const panels=[]
  function register(parent){
    parent.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh)return
      o.updateMatrix()
      const g=o.geometry=o.geometry.clone()
      const rest=g.attributes.position.clone().applyMatrix4(o.matrix)
      if(materials.includes(o.material))g.setAttribute('restPanel',rest)
      panels.push({g,rest,inverse:o.matrix.clone().invert(),normals:g.attributes.normal.clone()})
    })
  }
  const v=new T.Vector3()
  function update({front=0,rear=0,left=0,right=0}={}){
    if(levels.x===front&&levels.y===rear&&levels.z===left&&levels.w===right)return
    levels.set(front,rear,left,right)
    for(const {g,rest,inverse,normals} of panels){
      const pos=g.attributes.position
      for(let i=0;i<rest.count;i++){
        const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i),depth=Math.abs(z)
        const end=(z<0?front:rear)*T.MathUtils.smoothstep(depth,1.46,2.36)
        const side=(x<0?left:right)*T.MathUtils.smoothstep(Math.abs(x),.6,.86)
        const dent=side*Math.max(0,1-Math.abs(y-.55+.04*z)*3.6)*Math.exp(-z*z*.65)
        const crush=end*Math.max(0,1-Math.abs(x+.54)*1.5)
        const buckle=Math.max(0,1-Math.abs(depth-2.05+.19*x)*4.3)*T.MathUtils.smoothstep(y,.58,.77)
        v.set(x-Math.sign(x)*.048*dent+.072*crush,
          y+crush*(buckle*.24-.063)+.015*dent,
          z-Math.sign(z)*(.035*end+.29*crush)).applyMatrix4(inverse)
        pos.setXYZ(i,v.x,v.y,v.z)
      }
      pos.needsUpdate=true
      if(front+rear+left+right)g.computeVertexNormals()
      else{g.attributes.normal.copyArray(normals.array);g.attributes.normal.needsUpdate=true}
    }
  }
  return {register,update}
}

// Give each breakable part its own pivot. Once released it travels in road
// coordinates, independent of the chase camera and of subsequent steering.
export function breakaways(scene,point){
  const parts=[]
  function part(parent,zone,limit,x,y,z){
    const pivot=new T.Group(),model=new T.Group()
    pivot.position.set(x,y,z)
    model.position.copy(pivot.position).negate()
    pivot.add(model)
    parts.push({parent,zone,limit,pivot,model,x,y,z})
    return model
  }
  function mount(batch){
    for(const p of parts){
      batch(p.model)
      p.parent.add(p.pivot)
    }
  }
  function update(a,dt){
    for(const p of parts){
      const {pivot,x,y,z}=p
      if((a.damage?.[p.zone]||0)<p.limit){
        if(p.flying){
          p.parent.add(pivot)
          pivot.position.set(x,y,z)
          pivot.rotation.set(0,0,0)
          pivot.visible=true
          p.flying=false
          p.settle=null
        }
        continue
      }
      if(!p.flying){
        scene.attach(pivot)
        const lateral=x*Math.cos(a.angle)-z*Math.sin(a.angle)
        const dir=Math.sign(x)||1
        Object.assign(p,{flying:true,s:a.s-z,offset:a.x+lateral,h:y,vy:1.29+p.limit*1.03,
          vx:dir*(z< -2?4.25:1.52),v:a.v*(z< -2?.94:.68),age:0,spin:dir*(y>.4?9:4.5)})
      }
      if(!pivot.visible)continue
      p.age+=dt
      p.h+=dt*(p.vy-=9.81*dt)
      p.offset+=p.vx*dt
      p.s+=p.v*dt
      if(p.h<.059){
        if(!p.settle){
          const yaw=new T.Euler().setFromQuaternion(pivot.quaternion,'YXZ').y
          p.settle=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw)
        }
        p.h=.059
        p.vy=Math.abs(p.vy)*.36
        p.spin*=.54
        p.v*=.73
        p.vx*=.7
      }
      if(Math.abs(p.offset)>4.44){p.offset=Math.sign(p.offset)*4.44;p.vx*=-.49}
      pivot.position.copy(point(p.s,p.offset,p.h))
      pivot.rotateX(p.spin*dt*(y>.4?1:.32))
      pivot.rotateZ(p.spin*.63*dt)
      if(p.settle)pivot.quaternion.slerp(p.settle,1-Math.exp(-dt*13))
      pivot.visible=p.age<4&&a.s-p.s<24
    }
  }
  return {part,mount,update}
}

// A failed latch lets the leading edge catch air. Break the hinges only
// after the panel has rotated clear of the bay, then simulate at its centre.
export function bonnetMotion(scene,body,point,panel,bay){
  const hinge=new T.Group(),centre=new T.Group()
  const pivot=new T.Vector3(0,.89,-.84)
  const origin=new T.Vector3(0,.82,-1.61)
  body.add(hinge)
  hinge.position.copy(pivot)
  centre.position.copy(origin).sub(pivot)
  hinge.add(centre)
  panel.position.copy(origin).negate()
  centre.add(panel)
  let flight=null,omega=0
  return (a,dt)=>{
    const front=a.damage?.front||0
    if(front<.39){
      if(flight){
        hinge.add(centre)
        centre.position.copy(origin).sub(pivot)
        centre.rotation.set(0,0,0)
        centre.visible=true
        flight=null
      }
      omega=hinge.rotation.x=0
      bay.visible=false
      return
    }
    bay.visible=true
    const speed=T.MathUtils.clamp((a.impactSpeed||a.v)/42,0,1)
    if(!flight){
      const torn=front>=.78
      const open=torn?1.5:.064+.16*(front-.39)+.012*Math.sin(a.time*29)
      for(let t=dt;t>0;t-=1/120){
        const h=Math.min(t,1/120)
        omega+=((open-hinge.rotation.x)*(torn?55+speed*28:145)-omega*(torn?4:12))*h
        hinge.rotation.x+=omega*h
      }
      if(!torn||hinge.rotation.x<1.16)return
      scene.attach(centre)
      const road=point(a.s,a.x,0)
      flight={age:0,x:a.x,base:centre.position.clone(),road,up:4.1+speed*2.5,
        spin:Math.max(omega,6),offset:0,station:a.s,height:centre.position.y-road.y,
        forward:a.v-6.8-speed*3.6}
      return
    }
    if(!centre.visible)return
    const f=flight
    f.age+=dt
    f.up-=9.81*dt
    f.height+=f.up*dt
    f.offset-=dt*(2.85+speed)
    f.station+=f.forward*dt
    f.forward*=Math.exp(-dt*.7)
    centre.rotateX(f.spin*dt)
    centre.rotateZ(dt*(1.2+speed))
    const road=point(f.station,Math.max(-4.15,f.offset+f.x),0)
    centre.position.copy(road).add(f.base).sub(f.road)
    centre.position.y=road.y+Math.max(.12,f.height)
    if(f.height<.12){
      f.height=.12;f.up=Math.abs(f.up)*.28;f.forward*=.45;f.spin*=.34
      f.landed=true
    }
    if(f.landed)centre.quaternion.slerp(new T.Quaternion(),1-Math.exp(-dt*12))
    centre.visible=f.age<3.2&&a.s-f.station<15
  }
}
