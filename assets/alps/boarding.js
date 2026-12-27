import * as T from './three.module.min.js'

const up=new T.Vector3(0,1,0)
const {sin,cos,PI}=Math
function ease(t,a,b){
  const u=T.MathUtils.clamp((t-a)/(b-a),0,1)
  return u*u*(3-2*u)
}
// Position curves are in the passenger-side half of the car. Mirror the
// skeleton and its joint goals, leaving both faces in their own handedness.
export function boarding(body,side,{mesh,rest,joint}){
  const female=side>0
  const seated=new T.Vector3(.39*side,1.077,.158)
  const rig=new T.Group()
  body.add(rig)
  rig.add(mesh)
  const head=joint[5],pelvis=joint[0],trunk=joint[3]
  const rotation=new T.Quaternion()
  const xyz=(x,y,z)=>new T.Vector3(x*side,y,z)
  const nickel=new T.MeshStandardMaterial({color:0x999fa3,metalness:.7})
  const shoes=new T.MeshStandardMaterial({color:0x0e1014})
  const cloth=color=>new T.MeshStandardMaterial({color})
  function add(parent,geometry,material){
    const mesh=new T.Mesh(geometry,material)
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  const ball=new T.SphereGeometry(1,12,9)
  function oval(parent,m,x,y,z,w,h,d){
    const o=add(parent,ball,m)
    o.position.set(x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  function curve(keys){
    // Time-weighted cubic Hermite interpolation avoids a full stop at
    // every intermediate pose. Duplicate keys keep planted feet fixed.
    return t=>{
      let i=0
      while(i<keys.length-2&&t>keys[i+1][0])i++
      const a=keys[i],b=keys[i+1],p=keys[i-1]||a,n=keys[i+2]||b
      const d=b[0]-a[0],u=T.MathUtils.clamp((t-a[0])/d,0,1)
      const blend=j=>{
        const delta=b[j]-a[j]
        if(!delta)return a[j]
        const m=(a[j]-p[j])*delta>0?(b[j]-p[j])*d/(b[0]-p[0]):0
        const k=(n[j]-b[j])*delta>0?(n[j]-a[j])*d/(n[0]-a[0]):0
        return a[j]+delta*u*u*(3-2*u)+u*(1-u)*((1-u)*m-u*k)
      }
      return xyz(blend(1),blend(2),blend(3))
    }
  }
  const hips=curve([
    [0,1.2,.91,.54],[.086,1.24,.896,.666],[.16,1.43,.89,.869],
    [.246,1.72,.89,.79],[.315,1.66,.897,.539],[.403,1.31,.9,.29],
    [.49,1.116,.84,.146],[.567,.94,.755,.103],[.657,.612,.562,.104],
    [.727,.413,.536,.123],[1,.397,.537,.116]
  ])
  const neck=curve([
    [0,1.075,1.48,.48],[.086,1.166,1.452,.602],[.16,1.44,1.46,.775],
    [.246,1.71,1.451,.66],[.315,1.58,1.467,.448],[.403,1.166,1.44,.18],
    [.49,.97,1.38,-.011],[.567,.791,1.25,-.131],[.657,.59,1.038,-.176],
    [.74,.662,.996,-.117],[.81,.633,1.015,-.098],[.91,.458,1.081,.079],
    [1,Math.abs(seated.x),seated.y,seated.z]
  ])
  const feet=[
    curve([[0,1.09,.088,.406],[.11,1.1,.088,.406],[.168,1.32,.187,.54],
      [.225,1.57,.088,.638],[.293,1.57,.088,.638],[.363,1.31,.161,.22],
      [.405,1.084,.088,.027],[.42,1.084,.088,.027],[.46,.998,.271,-.07],
      [.5,.834,.413,-.176],[.56,.577,.398,-.32],[.655,.338,.306,-.5],[1,.32,.306,-.5]]),
    curve([[0,1.302,.088,.642],[.08,1.459,.177,.877],[.162,1.672,.088,.98],
      [.247,1.672,.088,.98],[.324,1.655,.165,.608],[.409,1.31,.088,.369],
      [.461,1.31,.088,.369],[.513,1.18,.133,.233],[.552,1.08,.088,.166],
      [.605,1.08,.088,.166],[.672,1.023,.351,.022],[.73,.904,.453,-.113],
      [.791,.694,.412,-.255],[.852,.531,.303,-.394],[1,.509,.304,-.448]])
  ]
  // Solve each arm and leg in car coordinates, then rotate from its
  // own bind direction. The elbow and knee poles rotate with the actor.
  function aim(i,start,end,facing){
    const axis=rest[i+1].clone().sub(rest[i]).applyQuaternion(facing)
    const target=end.clone().sub(start)
    joint[i].position.copy(start)
    joint[i].quaternion.setFromUnitVectors(axis.normalize(),target.normalize()).multiply(facing)
  }
  function chain(i,start,end,pole,facing){
    const axis=end.clone().sub(start),span=Math.max(.001,axis.length())
    axis.normalize()
    pole.addScaledVector(axis,-axis.dot(pole)).normalize()
    const a=rest[i].distanceTo(rest[i+1]),b=rest[i+1].distanceTo(rest[i+2])
    const along=(a*a-b*b+span*span)/(2*span)
    const bend=Math.sqrt(Math.max(.0005,a*a-along*along))
    const middle=start.clone().addScaledVector(axis,along).addScaledVector(pole,bend)
    aim(i,start,middle,facing)
    aim(i+1,middle,end,facing)
    joint[i+2].position.copy(end)
    joint[i+2].quaternion.copy(joint[i+1].quaternion)
  }
  // Small contact patches stay under the soles as each foot lifts off the asphalt.
  const patch=document.createElement('canvas')
  patch.width=patch.height=64
  const ctx=patch.getContext('2d'),fade=ctx.createRadialGradient(32,32,0,32,32,32)
  fade.addColorStop(0,'#000d')
  fade.addColorStop(1,'#0000')
  ctx.fillStyle=fade
  ctx.fillRect(0,0,64,64)
  const map=new T.CanvasTexture(patch)
  const limbs=[-1,1].map((sign,i)=>{
    const contact=add(rig,new T.PlaneGeometry(.44,.68),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
    contact.rotation.x=-PI/2
    const arm=sign*side<0?6:12
    return {contact,arm,shoe:joint[arm+5],sign,index:i}
  })
  // The first half of the shot uses negative time, meeting the original
  // boarding pose at zero. Both feet use fixed world-space plant points.
  const approach=curve([[0,.227,.909,-2.94],[.2,1.06,.91,-2.74],[.35,1.37,.91,-2.28],
    [.72,1.41,.91,-.53],[.935,1.37,.91,.4],[1,1.2,.91,.54]])
  const phone=new T.Group()
  if(female){
    rig.add(phone)
    add(phone,new T.BoxGeometry(.087,.17,.016),nickel)
    add(phone,new T.BoxGeometry(.081,.164,.018),cloth(0x263748))
    for(const [x,y] of [[-.022,.057],[.005,.04],[-.022,.024]])oval(phone,shoes,x,y,-.012,.012,.012,.005)
  }
  function approachYaw(u){
    return .19-1.63*ease(u,0,.14)-1.7*ease(u,.15,.38)-1.823*ease(u,.8,1)
  }
  function plant(step,sign){
    const u=Math.max(0,Math.min(1,(step<=1?0:(step-.5)/9)))
    if(u===1)return feet[sign===1?1:0](0)
    const yaw=approachYaw(u)
    return approach(u).add(xyz(.107*sign*cos(yaw),0,-sign*.107*sin(yaw))).setY(.088)
  }
  let settled=false
  return function update(progress,a,hood){
    rig.visible=female||hood!==2
    if(progress>=1){
      rotation.setFromEuler(new T.Euler(.01*sin(a.time),female?-.09+.16*sin(a.time*.55):-.18*a.wheel-.075*a.yaw,-a.roll*.58))
      if(settled){
        head.quaternion.copy(rotation)
        return 0
      }
    }
    settled=progress>=1
    const t=Math.max(0,progress),q=1+Math.min(0,progress)
    const walk=T.MathUtils.clamp((q-.354)/.646,0,1),step=walk*9,phase=step*PI
    const pose=1-ease(q,.32,.44),join=1-ease(walk,.88,1)
    const change=ease(q,.164,.245)
    phone.visible=q<.437
    const hip=hips(t),top=neck(t)
    // After climbing out, step away from the doors. Undo the wrecked
    // chassis tilt progressively as weight transfers onto the road.
    const after=(a.wreck??0)-3.54-(female?.27:0)
    const stepOut=ease(after,-.14,.92),react=ease(after,.24,1.12)
    const glance=ease(after,1.51,1.96)-ease(after,2.26,2.8)
    const stand=a.wreck==null?0:1-ease(t,.35,.69)
    rig.quaternion.copy(body.quaternion).invert().slerp(new T.Quaternion(),1-stand)
    rig.position.copy(body.position).multiplyScalar(-stand)
    if(stepOut){
      hip.lerp(xyz(1.61,.91+.018*sin(stepOut*PI*3),-.46),stepOut)
      top.lerp(xyz(1.61-.04*react,1.49+.007*sin(after*4),-.51-.036*react),stepOut)
    }
    if(join){
      const center=approach(walk)
      center.y+=.012-.024*cos(phase)**2+.024*pose
      hip.lerp(center,join)
      top.lerp(center.clone().add(xyz(-.06*pose, .584+.014*sin(phase),-.027+.05*walk)),join)
    }
    if(female){hip.y-=.004*(1-ease(t,.44,.68));top.y-=.022*(1-ease(t,.44,.68))}
    const yaw=stepOut?1.32-.39*stepOut:join?approachYaw(walk)+PI*2:1.32*(1-ease(t,.09,.24))+.76*(ease(t,.29,.42)-ease(t,.45,.64))-.41*(ease(t,.61,.74)-ease(t,.76,.955))
    const facing=new T.Quaternion().setFromAxisAngle(up,yaw*side)
    const spine=top.clone().sub(hip)
    trunk.quaternion.setFromUnitVectors(up,spine.normalize()).multiply(facing)
    pelvis.position.copy(hip)
    pelvis.quaternion.copy(facing)
    pelvis.rotateZ(female?side*(.09*sin(phase)+.073*pose):0)
    if(female)trunk.rotateZ(-.046*sin(phase))
    for(let i=1;i<=4;i++){
      const u=(rest[i].y-rest[0].y)/(rest[4].y-rest[0].y)
      joint[i].position.lerpVectors(hip,top,u)
      if(i!==3)joint[i].quaternion.copy(pelvis.quaternion).slerp(trunk.quaternion,Math.min(1,u*1.8))
    }
    head.position.copy(top).add(rest[5].clone().sub(rest[4]).applyQuaternion(trunk.quaternion))
    head.rotation.set(-.18-.19*sin(t*PI),side*(yaw-.28*ease(t,.55,.751)),0,'YXZ')
    head.rotation.y+=side*(female?.14:-.13)*sin(8*t+.7)*(1-ease(t,.35,.55))
    head.rotation.z+=side*.076*sin(9*t)
    if(join){
      head.rotation.x=pose*(.05+.1*change)-.095*(1-pose)
      head.rotation.y=side*yaw-(female?.58:.7)*pose
      head.rotation.z=side*(.076+.105*change)*pose
    }
    head.quaternion.slerp(rotation,ease(t,.79,1))
    if(stepOut){
      head.rotation.set(-.21-.26*react+.44*glance,
        side*(.96+.57*glance+.105*sin(after*8)*react),side*.083*sin(after*3),'YXZ')
    }
    const door=1.02*(ease(t,.08,.34)-ease(t,.74,.98))
    const outerHandle=xyz(.85+.04*cos(door)+1.33*sin(door),.76,-.84+1.33*cos(door)-.04*sin(door))
    const pull=xyz(.85-.139*cos(door)+.74*sin(door),.81,-.84+.74*cos(door)+.139*sin(door))
    for(const {contact,arm,shoe,sign,index} of limbs){
      const foot=feet[index](t)
      if(join){
        const offset=index?1:0,cycle=Math.floor((step+offset)/2)*2-offset
        const f=ease(step-cycle,0,1)
        const planted=plant(cycle,sign).lerp(plant(cycle+2,sign),f)
        planted.y+=.124*sin(f*PI)
        foot.lerp(planted,join)
      }
      if(stepOut){
        const f=ease(after,index?.29:-.14,index?.94:.46)
        foot.lerp(xyz(1.61+sign*.112,.088,-.46-sign*.14),f)
        foot.y+=.131*sin(f*PI)
      }
      const root=hip.clone().add(xyz(sign*.091,0,0).applyQuaternion(facing))
      const knee=xyz(sign*.18,0,-1).applyQuaternion(facing)
      knee.y=ease(t,.426,.614)*.7
      foot.y+=.012
      chain(arm+3,root,foot,knee,facing)
      shoe.rotation.set(0,side*(yaw*(1-ease(t,.383,.577))-.06*sign),0)
      contact.position.set(foot.x-.065*sin(shoe.rotation.y),.005,foot.z-.065*cos(shoe.rotation.y))
      contact.rotation.z=shoe.rotation.y
      contact.material.opacity=1-ease(foot.y,.088,.28)
      const shoulder=top.clone().add(rest[arm].clone().sub(rest[4]).applyQuaternion(trunk.quaternion))
      const goal=hip.clone().add(xyz(sign*.26,-.059,-.156).applyQuaternion(facing))
      goal.lerp(xyz(.39+sign*.166,female?.806:.996,female?-.07:-.238),ease(t,.37,.674))
      if(sign===1){
        goal.lerp(outerHandle,1-ease(t,.218,.37))
        goal.lerp(pull,ease(t,.59,.742)-ease(t,.938,1))
      }else goal.lerp(xyz(.873,.944,-.285),ease(t,.354,.47)-ease(t,.49,.673))
      if(join){
        const swing=hip.clone().add(xyz(sign*.266,-.082,sign*.237*cos(phase)).applyQuaternion(facing))
        const still=sign<0?xyz(-.173,female?1.09:1.29,-2.77):
          female?xyz(.562-change*.089,1.546+change*.098,-3.49):xyz(.48,.897,-2.957)
        goal.lerp(swing.lerp(still,pose),join)
      }
      const shock=react*(female&&sign<0?0:1)
      const temple=head.position.clone().add(xyz(sign*.107,.125,.038).applyQuaternion(facing))
      const mouth=head.position.clone().add(xyz(.024,.036,-.111).applyQuaternion(facing))
      if(stepOut){
        const rest=hip.clone().add(xyz(sign*.251,-.086,-.072).applyQuaternion(facing))
        const waist=hip.clone().add(xyz(-.184,.124,-.038).applyQuaternion(facing))
        goal.lerp(rest,stepOut)
        goal.lerp(female?(sign>0?mouth:waist):temple,react)
      }
      const reach=goal.sub(shoulder)
      reach.setLength(Math.min(female?.51:.567,Math.max(.12,reach.length()-.08))).add(shoulder)
      const elbow=xyz(sign*.35,-1,.73).lerp(
        xyz(sign*(female?.68:1.1),female?-.83:-.15,female&&sign<0?.63:-.82),react)
      chain(arm,shoulder,reach,elbow.applyQuaternion(facing),facing)
      const grip=joint[arm+2]
      const knuckles=xyz(sign*.052,-.068,-.039).normalize()
      if(shock){
        const direction=(female?mouth:temple).sub(reach).normalize()
        grip.quaternion.slerp(new T.Quaternion().setFromUnitVectors(knuckles,direction),shock)
      }
      if(!female&&t>.73){
        const wheelGrip=new T.Quaternion().setFromUnitVectors(knuckles,xyz(sign*.003,.048,-.083).normalize())
        grip.quaternion.slerp(wheelGrip,ease(t,sign>0?.92:.73,1))
      }
      if(female&&sign===1&&phone.visible){
        grip.quaternion.slerp(new T.Quaternion().setFromUnitVectors(knuckles,xyz(-.023,.079,-.044).normalize()),pose)
        phone.position.copy(reach).add(xyz(-.025,.057,-.061))
        phone.rotation.set(-.18,.73,-.09-.13*change)
      }
    }
    return door
  }
}
