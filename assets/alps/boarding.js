import {duration as photoDuration,photoClock} from './photo.js?v=return1'
import {flowingHair} from './hair.js?v=portrait17'
import * as walks from './walk.js'
import * as T from './three.module.min.js'

const up=new T.Vector3(0,1,0)
const {sin,cos,PI}=Math
function ease(t,a,b){
  const u=T.MathUtils.clamp((t-a)/(b-a),0,1)
  return u*u*(3-2*u)
}
// Position curves are in the passenger-side half of the car. Mirror the
// skeleton and its joint goals, leaving both faces in their own handedness.
export function boarding(body,side,{mesh,rest,joint,expression,animateHead},sunDirection){
  const female=side>0
  const seated=new T.Vector3(.39*side,1.077,.158)
  const rig=new T.Group()
  body.add(rig)
  rig.add(mesh)
  const head=joint[5],pelvis=joint[0],trunk=joint[3]
  const expressive=female&&!matchMedia('(pointer:coarse)').matches
  const hair=female?flowingHair(head,sunDirection):null
  const rotation=new T.Quaternion()
  const legLength=rest[9].distanceTo(rest[10])+rest[10].distanceTo(rest[11])
  const reachLimit=rest[6].distanceTo(rest[7])+rest[7].distanceTo(rest[8])
  const clamp=T.MathUtils.clamp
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
  if(female){
    const gold=new T.MeshStandardMaterial({color:0xf8ca80,metalness:.83,roughness:.24})
    // The bracelets follow the forearm bones, independent of finger poses.
    for(const [arm,count] of [[7,1],[13,4]]){
      const axis=rest[arm+1].clone().sub(rest[arm])
      for(let i=0;i<count;i++){
        const bangle=add(joint[arm],new T.TorusGeometry(.032+(i%2)*.002,.0025,7,24),gold)
        bangle.position.copy(axis).multiplyScalar(.91-i*.033)
        bangle.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis.clone().normalize())
        bangle.rotateX(.065*sin(3.9*i))
      }
    }
    const cotton=cloth(0xe2dbd1)
    const tie=new T.Group()
    joint[2].add(tie)
    tie.position.set(0,-.007,-.117)
    oval(tie,cotton,0,0,0,.022,.014,.013).rotation.z=-.31
    oval(tie,cloth(0xf7f3ed),0,-.002,-.006,.011,.018,.011).rotation.z=.29
    for(const s of [-1,1]){
      const tail=new T.CatmullRomCurve3([xyz(0,0,.008),xyz(s*.012,-.012,-.006),
        xyz(s*.017,-.026,-.012),xyz(s*.018,-.038+s*.01,-.006)])
      const fold=add(tie,new T.TubeGeometry(tail,10,.009,7,false),cotton)
      fold.scale.set(1.07,1,.57)
      fold.rotation.z=.24
    }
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
    const length=clamp(span,Math.abs(a-b)+.001,a+b-.001)
    end.copy(start).addScaledVector(axis,length)
    const along=(a*a-b*b+length*length)/(2*length)
    const bend=Math.sqrt(Math.max(0,a*a-along*along))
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
  const approach=female?curve([[0,.227,.909,-2.94],[.2,1.06,.91,-2.74],[.35,1.37,.91,-2.28],
    [.72,1.41,.91,-.53],[.935,1.37,.91,.4],[1,1.2,.91,.54]]):
    curve([[0,.887,.909,-4.76],[.19,1.28,.91,-3.76],[.34,1.42,.91,-2.91],
      [.72,1.41,.91,-.84],[.935,1.37,.91,.4],[1,1.2,.91,.54]])
  // Match clip distance to the curved route instead of advancing by the
  // animation clock. Each rig keeps its own proportions and cadence.
  const clip=female?walks.rider:walks.driver
  const parents=[-1,0,1,2,3,4,3,6,7,0,9,10,3,12,13,0,15,16]
  const offsets=parents.map((parent,i)=>parent<0?null:rest[i].clone().sub(rest[parent]))
  const path=[0]
  for(let i=1;i<=100;i++)path.push(path[i-1]+approach(i/100).distanceTo(approach((i-1)/100)))
  const cycleDistance=-clip[clip.length-1][2]/1000
  const bones=joint.map(()=>({q:new T.Quaternion(),p:new T.Vector3()}))
  const dest=new T.Quaternion()
  function cycleAt(u){
    const i=Math.min(99,Math.floor(u*100))
    const distance=T.MathUtils.lerp(path[i],path[i+1],u*100-i)
    return (distance/cycleDistance+(female?.52:.035))%1
  }
  function stride(u,weight){
    const phase=cycleAt(u)
    const frame=phase*(clip.length-1),k=Math.floor(frame),frac=frame-k
    const a=clip[k],b=clip[k+1],value=j=>T.MathUtils.lerp(a[j],b[j],frac)*.001
    const route=approach(u)
    const tangent=approach(Math.min(1,u+.064)).sub(approach(Math.max(0,u-.064)))
    const yaw=Math.atan2(-tangent.x,-tangent.z)
    const turn=new T.Quaternion().setFromAxisAngle(up,yaw)
    // Restore lateral weight transfer and the slight fore/aft acceleration
    // within each stride after removing the source clip's forward travel.
    bones[0].p.set(value(0),value(1),value(2)+phase*cycleDistance)
      .applyQuaternion(turn).add(route.setY(0))
    for(let i=0;i<joint.length;i++){
      const {p,q}=bones[i],j=3+4*i
      q.fromArray(a,j).normalize().slerp(dest.fromArray(b,j).normalize(),frac).premultiply(turn)
      if(i){
        const parent=bones[parents[i]]
        p.copy(offsets[i]).applyQuaternion(parent.q).add(parent.p)
      }
      if(i===5)q.slerp(head.quaternion,.36)
      joint[i].position.lerp(p,weight)
      joint[i].quaternion.slerp(q,weight)
    }
    for(const {contact,shoe} of limbs){
      const forward=new T.Vector3(0,0,-.065).applyQuaternion(shoe.quaternion)
      contact.position.copy(shoe.position).add(forward).setY(.005)
      contact.rotation.z=Math.atan2(-forward.x,-forward.z)
      contact.material.opacity=1-ease(shoe.position.y,.103,.21)
    }
  }
  const offset=new T.Vector3(-.66,0,-1.82)
  const meet=new T.Vector3(.052,1.365,-3.285)
  const phone=new T.Group()
  // Each rig owns a copy. Switch visibility at the shared handoff position.
  {
    rig.add(phone)
    const shell=new T.Shape()
    const w=.039,h=.08,r=.009
    shell.moveTo(-w+r,-h)
    shell.lineTo(w-r,-h).quadraticCurveTo(w,-h,w,-h+r)
    shell.lineTo(w,h-r).quadraticCurveTo(w,h,w-r,h)
    shell.lineTo(-w+r,h).quadraticCurveTo(-w,h,-w,h-r)
    shell.lineTo(-w,-h+r).quadraticCurveTo(-w,-h,-w+r,-h)
    const casing=new T.ExtrudeGeometry(shell,{depth:.009,bevelThickness:.0015,bevelSize:.001,bevelSegments:3,curveSegments:5})
    add(phone,casing,new T.MeshStandardMaterial({color:0x41495a,metalness:.55,roughness:.34})).position.z=-.0045
    const glass=new T.MeshStandardMaterial({color:0x142337,metalness:.38,roughness:.12})
    for(const [x,y] of [[-.022,.061],[.002,.047],[-.022,.033]]){
      oval(phone,nickel,x,y,-.006,.012,.012,.004)
      oval(phone,glass,x,y,-.009,.009,.009,.002)
    }
    oval(phone,cloth(0xffedcf),.002,.065,-.006,.004,.004,.001)
  }
  function approachYaw(u){
    if(!female)return .19+.81*ease(u,0,.12)-.35*ease(u,.13,.34)-1.82*ease(u,.8,1)
    return .19-1.41*ease(u,.16,.38)-1.82*ease(u,.8,1)
  }
  // Each footprint owns a heading. Pivot only while the sole is in the air.
  const strides=9,angleToCar=2.68
  function plant(step,sign){
    if(step>=strides)return {at:feet[sign===1?1:0](0),yaw:approachYaw(1)}
    const u=clamp((step-.5)/strides,0,1)
    const yaw=approachYaw(u)
    // Start his support foot exactly where the final portrait planted it.
    const heading=female?yaw:yaw+angleToCar-.19
    const width=!female&&u===0?.113:.102
    const at=approach(u).add(xyz(width*sign*cos(heading),0,-sign*width*sin(heading))).setY(.088)
    return {at,yaw}
  }
  const prints=limbs.map(({sign})=>Array.from({length:strides+4},(_,i)=>plant(i-1,sign)))
  // Elbow poles can pass through the shoulder-to-wrist axis when reaching
  // up. Bound the twist rate there, resetting on cuts, skips and replays.
  let previous=null,scene='',pressure=0,windPhase=0
  const last=joint.map(()=>new T.Quaternion())
  return function update(progress,a,hood){
    const mode=a.wreck!=null?'exit':a.boarding!=null?'enter':'drive'
    const now=a.wreck??(mode==='enter'?progress*4.45+(a.photoTime||0):a.time)
    const dt=mode===scene?now-previous:0
    previous=now
    scene=mode
    rig.visible=female||hood!==2
    const clock=a.time+(female?2.13:0)
    const steer=clamp(-a.wheel*12.6,-1.08,1.08)
    const lean=clamp(a.ay*.0028,-.034,.034)
    rotation.setFromEuler(new T.Euler(.014*sin(clock*1.82)-a.pitch*.55,
      female?-.05+.16*sin(clock*.77)+.06*sin(clock*1.76):.27*steer-.075*a.yaw,
      -a.roll*.58+lean,'YXZ'))
    const t=Math.max(0,progress),q=1+Math.min(0,progress)
    const photo=mode==='enter'?photoClock(a):0
    const passing=ease(photo,0,.66)
    const reset=ease(photo,photoDuration,photoDuration+.48)
    const posing=passing*(1-reset)
    const turn=ease(photo,.84,2.13)
    const second=ease(photo,3.22,3.85)
    const pivotWeight=female?posing*second:0
    const raise=ease(photo,1.85,2.69)*(1-ease(photo,photoDuration,photoDuration+.35))
    // Four steps to the shooting mark. The driver route begins there.
    const travel=4*clamp((photo-.87)/1.76,0,1)
    const markWeight=travel/4
    const handed=photo>=.68
    const pivot=female?ease(photo,photoDuration,photoDuration+.4):0
    const start=female?.376:.31
    const walk=clamp((q-start)/(1-start),0,1)
    const step=walk*strides,phase=step*PI
    const pose=(1-ease(q,.306,.433))*(1-passing),join=1-ease(walk,.89,1)
    const gait=ease(walk,0,.12)*(1-ease(walk,.85,1))
    const change=ease(q,.164,.245)
    const seatedWeight=ease(t,.84,1)
    phone.visible=mode==='enter'&&(female?!handed:handed&&photo<4.52)
    const hip=hips(t),top=neck(t)
    // After climbing out, step away from the doors. Undo the wrecked
    // chassis tilt progressively as weight transfers onto the road.
    const after=(a.wreck??0)-3.54-(female?.27:0)
    const stepOut=ease(after,-.09,1.16),react=ease(after,.46,1.32)
    const glance=female?ease(after,1.36,1.74)-ease(after,2.18,2.6):
      ease(after,1.74,2.08)-ease(after,2.51,2.89)
    const impact=(a.wreck??-1)-(female?.048:0)
    const brace=ease(impact,0,.14)-ease(impact,.14,.43)
    const recoil=ease(impact,.14,.31)-ease(impact,.31,.68)
    top.z+=-.087*brace+.022*recoil
    top.y-=.039*brace
    rotation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.27*brace+.09*recoil))
    if(mesh.morphTargetInfluences){
      const face=mesh.morphTargetInfluences
      const blinkTime=now+(female?1.67:.28)
      const cycle=T.MathUtils.euclideanModulo(blinkTime+.21*sin(.98*blinkTime),female?3.17:3.94)
      const blink=ease(cycle,0,.061)-ease(cycle,.069,.182)
      const flinch=mode==='exit'?ease(now,.16,.23)-ease(now,.28,.46):0
      // Let the eyes lead the handoff, then settle on the lens before
      // each shutter. Stagger the expressions so the pair react individually.
      const beat=(time,start,peak,end)=>ease(time,start,peak)-ease(time,peak,end)
      const first=beat(q,0,.115,.19)
      const next=beat(q,.19,.28,.35)
      const lookDown=beat(photo,.06,female?.58:.72,1.46)
      const smile=beat(photo,2.15,3.05,3.48)+beat(photo,3.5,4.08,4.68)
      const between=beat(photo,3.14,3.36,3.65)
      const photoBlink=beat(photo,female?3.24:1.48,female?3.31:1.55,female?3.43:1.67)
      const ready=pose+posing
      const glanceX=female?-.006*lookDown+.004*between:.005*lookDown
      expression.set(
        glanceX+pose*(female?.003:.005)+.0013*sin(now*3.7+side),
        -.006*lookDown+.002*next*pose+.0008*sin(now*2.4),
        pose*(.0028*first+.004*next)+posing*(.0035*between+.002*smile-.0015*lookDown))
      face[0]=Math.max(flinch,photoBlink,blink*(1-ready),beat(q,female?.164:.186,female?.18:.202,female?.209:.231))
      face[1]=posing*(female?.17+.62*smile:.24+.24*lookDown)+
        pose*((female?.35:.49)+.59*first+.72*next)+seatedWeight*(mode==='exit'?0:.13)
      face[2]=mode==='exit'?(.56*ease(now,.21,.54)+.39*react)*(1-.36*glance):0
      if(expressive){
        // The phone is closer than the scenery. Look to it before the head
        // finishes turning, with a quick refocus between the two portraits.
        const focus=beat(photo,1.78,2.47,3.31)+beat(photo,3.32,3.7,4.47)
        expression.x+=.010*pose+.005*focus-.011*between
        expression.y-=.005*pose+.012*lookDown+.004*focus
        expression.z*=.64
        face[1]*=.94+.044*sin(now*2.2)
      }
      animateHead?.(face,expression)
      const release=.55*gait+.29*stepOut+.55*react+(female?.85*posing*ease(photo,.81,1.32):0)
      face[3]=clamp(release+(female?.29*seatedWeight:0),0,1)
      face[4]=clamp(release+(female?.4*seatedWeight:0),0,1)
      if(female&&face.length>=8){
        // Offset soft tissue behind pelvic rotation and settle at foot plant.
        const weight=gait+.65*stepOut*(1-stepOut)*4
        const stride=(gait?cycleAt(walk):stepOut)*2*PI
        face[5]=weight*sin(stride-.72)
        face[6]=weight*(1.32*sin(2*stride-1.12)+.32*sin(4*stride-.81))
        face[7]=seatedWeight
        // Small delayed response to each footfall. The fitted bodice and
        // underlying mesh share the same weights, fading to zero at the straps.
        if(face.length>8)face[8]=weight*(.8*sin(2*stride-1.42)+.2*sin(4*stride-1.96))
      }
      if(hair){
        // Airflow lifts the ends above the seat. The roots stay fixed,
        // with a lagging sideways sweep as the car turns or slows down.
        const speed=Math.hypot(a.v,a.side)
        const target=1-Math.exp(-speed*speed/374)
        if(dt>0&&dt<.25){
          pressure+=(target-pressure)*(1-Math.exp(-dt*(target>pressure?5:3)))
          windPhase+=dt*(2.2+speed*.16)
        }else if(!dt&&mode==='drive')pressure=target
        if(mode==='enter')pressure=0
        const drift=pressure*(.059*sin(windPhase)+.028*sin(windPhase*1.71)-clamp(.004*a.ay+.006*a.side,-.078,.078))
        // The tips lag the shoulder turn and settle after the second pose.
        const follow=mode==='enter'?.024*(second-ease(photo,3.38,4.02))-.009*sin(photo*4)*posing:0
        hair(Math.sqrt(pressure),windPhase,drift+follow+.013*gait*sin(phase))
      }
    }
    const stand=a.wreck==null?0:1-ease(t,.35,.69)
    rig.quaternion.copy(body.quaternion).invert().slerp(new T.Quaternion(),1-stand)
    rig.position.copy(body.position).multiplyScalar(-stand)
    if(stepOut){
      hip.lerp(xyz(1.61,.91+.014*sin(stepOut*PI*3),-.46),stepOut)
      top.lerp(xyz(1.61-.04*react,1.49+.007*sin(after*4),-.51-.036*react),stepOut)
    }
    const portraitYaw=female?passing*(.25+.92*second)+3.19*pivot:turn*(angleToCar-.19)
    const yaw=(stepOut?1.32-.39*stepOut:join?portraitYaw+approachYaw(walk)+PI*2:
      1.32*(1-ease(t,.09,.24))+.76*(ease(t,.29,.42)-ease(t,.45,.64))-.41*(ease(t,.61,.74)-ease(t,.76,.955)))
    const facing=new T.Quaternion().setFromAxisAngle(up,yaw*side)
    const twist=.105*cos(phase)*gait
    const hipsFacing=facing.clone().multiply(new T.Quaternion().setFromAxisAngle(up,-side*twist))
    if(join){
      const center=approach(walk)
      // Shift over the supporting leg, then dip as the other heel lands.
      center.add(xyz(.031*sin(phase)*gait,.029*gait*sin(phase)**2-.032*gait,0).applyQuaternion(facing))
      center.x+=side*pose*(female?.032:-.016)*change
      center.y+=pose*(.006*sin(q*22)+.008)
      if(female)center.x+=posing*(.039-.052*second)
      else{
        center.addScaledVector(offset,markWeight-1)
        center.y-=.027*Math.sin(travel*PI)**2
      }
      hip.lerp(center,join)
      top.lerp(center.clone().add(xyz(-.06*pose,.588+.007*sin(q*16),-.053*gait-.027*pose)
        .applyQuaternion(facing)),join)
    }
    if(female){
      top.x+=.047*pivotWeight
      top.z-=.012*pivotWeight
    }
    if(female){hip.y-=.004*(1-ease(t,.44,.68));top.y-=.022*(1-ease(t,.44,.68))}
    // Keep both knees within their reach through heel strike and toe-off.
    let drop=0
    for(const limb of limbs){
      const {index,sign}=limb,foot=feet[index](t)
      let angle=yaw*(1-ease(t,.383,.577)),toe=0
      if(join){
        const cycle=Math.floor((step+index)/2)*2-index
        const f=clamp(step-cycle,0,1),swing=ease(f,0,1)
        const from=prints[index][cycle+1],to=prints[index][cycle+3]
        const planted=from.at.clone().lerp(to.at,swing)
        const lift=sin(PI*f)
        toe=lift*(-.44*cos(PI*f)-.14)
        planted.y+=lift*(.087+.015*cos(PI*f))
        if(female&&posing){
          const pivot=posing*ease(photo,index?3.15:3.39,index?3.56:3.84)
          planted.lerp(approach(0).setY(.088).add(xyz(.094*sign,0,.067*sign).applyQuaternion(facing)),pivot)
          planted.y+=.028*sin(PI*pivot)
        }
        if(!female&&walk===0){
          const advance=index?ease(travel,1,2)*.625+ease(travel,3,4)*.375:ease(travel,0,1)*.375+ease(travel,2,3)*.625
          const pivot=index?ease(travel,1,2):ease(travel,0,1)
          const strideAngle=.19+pivot*(angleToCar-.19)
          planted.copy(approach(0)).setY(.088).addScaledVector(offset,advance-1)
          planted.add(xyz(.113*sign*cos(strideAngle),0,-.113*sign*sin(strideAngle)))
          planted.y+=.082*Math.abs(sin(PI*travel))*(Math.floor(travel)%2===index?1:0)
          angle=strideAngle
        }
        foot.lerp(planted,join)
        if(female||walk>0)angle+=join*(2*PI+portraitYaw+from.yaw+(to.yaw-from.yaw)*swing-angle)
      }
      if(stepOut){
        // Three short steps clear the open door. The inside foot supports
        // the weight twice instead of spanning the full distance in one leap.
        const first=index?0:ease(after,-.09,.31)
        const f=index?ease(after,.29,.735):ease(after,.72,1.16)
        foot.lerp(xyz(1.27,.088,.096),first)
        foot.lerp(xyz(1.61+sign*.112,.088,-.46-sign*.14),f)
        const lift=sin((first+f)*PI)
        foot.y+=.081*Math.abs(lift)
        toe=-.22*lift
        angle=1.32-.19*first-(index?.39:.20)*f
      }
      foot.y+=.012
      limb.foot=foot
      limb.angle=side*(angle-.06*sign)
      limb.toe=toe
      const root=hip.clone().add(xyz(sign*.089,0,0).applyQuaternion(hipsFacing))
      const lateral=(root.x-foot.x)**2+(root.z-foot.z)**2
      const available=Math.sqrt(Math.max(0,(legLength-.003)**2-lateral))
      drop=Math.max(drop,root.y-foot.y-available)
    }
    drop=Math.min(drop,.087)*(1-ease(t,.42,.62))
    hip.y-=drop
    top.y-=drop*.8
    top.x+=seatedWeight*(lean+.003*sin(clock*2.2))
    top.y+=seatedWeight*.005*sin(clock*2.04)
    top.z+=seatedWeight*(clamp(a.ax*.002,-.019,.017)+.004*cos(clock*2.04))
    const spine=top.clone().sub(hip)
    trunk.quaternion.setFromUnitVectors(up,spine.normalize()).multiply(facing)
    pelvis.position.copy(hip)
    pelvis.quaternion.copy(hipsFacing)
    pelvis.rotateZ(side*((female?.057:.036)*sin(phase)*gait+(female?.052:-.022)*pose))
    trunk.rotateY(side*twist+seatedWeight*(female?.035*sin(clock):steer*.086))
    trunk.rotateZ(-side*.035*sin(phase)*gait)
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
      const neutral=head.quaternion.clone()
      head.rotation.x=pose*(.05+.1*change)-.095*(1-pose)
      head.rotation.y=side*(yaw+.58*gait*(approachYaw(Math.min(1,walk+.048))-approachYaw(walk)))-(female?.77:.86)*pose
      head.rotation.z=side*(.076+.105*change)*pose
      head.rotation.x+=pose*.037*sin(22*q+side)+posing*.024*sin(4*photo+side)
      if(posing){
        const gaze=female?.51+.056*second+4.03*ease(photo,photoDuration,photoDuration+.36):-.44-(angleToCar-.44)*turn
        const delta=gaze-head.rotation.y
        head.rotation.y+=Math.atan2(sin(delta),cos(delta))*posing
        head.rotation.x+=posing*(female?.086-.051*second:-.33+.30*raise)
        head.rotation.z+=posing*(female?.075-.218*second:.04)
      }
      head.quaternion.slerp(neutral,1-join)
    }
    // Eyes and shoulders turn toward the seat before the hips settle.
    head.rotateY(side*(.23*(ease(t,.21,.33)-ease(t,.46,.56))-.17*(ease(t,.55,.66)-ease(t,.73,.81))))
    head.rotateX(-.17*(ease(t,.29,.41)-ease(t,.60,.72)))
    head.quaternion.slerp(rotation,seatedWeight)
    if(stepOut){
      const relaxed=head.quaternion.clone()
      head.rotation.set(-.21-.26*react+.44*glance,
        side*(.96+.57*glance+.105*sin(after*8)*react),side*.083*sin(after*3),'YXZ')
      head.quaternion.slerp(relaxed,1-ease(after,-.09,.42))
    }
    // The latch releases slowly and the door swings home under its own mass.
    const closing=ease(t,.762,.976)
    const door=1.02*(ease(t,.08,.32)-closing*closing)
    const outerHandle=xyz(.85+.04*cos(door)+1.33*sin(door),.76,-.84+1.33*cos(door)-.04*sin(door))
    const pull=xyz(.85-.139*cos(door)+.74*sin(door),.81,-.84+.74*cos(door)+.139*sin(door))
    for(const {contact,arm,shoe,sign,foot,angle,toe} of limbs){
      const root=hip.clone().add(xyz(sign*.089,0,0).applyQuaternion(hipsFacing))
      const knee=xyz(sign*.18,0,-1).applyQuaternion(facing)
      knee.y=ease(t,.426,.614)*.7
      chain(arm+3,root,foot,knee,facing)
      shoe.rotation.set(toe,angle,0,'YXZ')
      contact.position.set(foot.x-.065*sin(shoe.rotation.y),.005,foot.z-.065*cos(shoe.rotation.y))
      contact.rotation.z=shoe.rotation.y
      contact.material.opacity=1-ease(foot.y,.088,.28)
      const shoulder=top.clone().add(rest[arm].clone().sub(rest[4]).applyQuaternion(trunk.quaternion))
      const goal=hip.clone().add(xyz(sign*.26,-.059,-.156).applyQuaternion(facing))
      goal.lerp(xyz(.39+sign*.166,female?.806:.996,female?-.07:-.238),ease(t,.37,.674))
      if(!female&&seatedWeight){
        const radius=side*sign*.169,vertical=.018
        const y=radius*sin(steer)+vertical*cos(steer)
        goal.lerp(new T.Vector3(-.4+radius*cos(steer)-vertical*sin(steer),1.006+y*.971,-.239-y*.238),seatedWeight)
      }
      if(sign===1){
        goal.lerp(outerHandle,1-ease(t,.218,.37))
        goal.lerp(pull,ease(t,.59,.742)-ease(t,.938,1))
      }else goal.lerp(xyz(.873,.944,-.285),ease(t,.354,.47)-ease(t,.49,.673))
      if(join){
        const swing=hip.clone().add(xyz(sign*.25,-.123+.048*cos(phase)**2,-.056+sign*.219*cos(phase-.22)).applyQuaternion(facing))
        const still=sign<0?xyz(-.173,female?1.09:1.29,-2.77):
          female?xyz(.562-change*.089,1.546+change*.098,-3.49):xyz(.48,.897,-2.957)
        goal.lerp(swing.lerp(still,pose),join)
      }
      if(posing){
        if(female){
          if(sign===1){
            goal.lerp(meet.clone().add(new T.Vector3(.025,-.055,.016)),passing)
            const hand=hip.clone().add(new T.Vector3(.244,-.011,-.104))
            hand.lerp(hip.clone().add(xyz(.254,-.119,.154).applyQuaternion(facing)),second)
            goal.lerp(hand,ease(photo,.69,1.43))
          }else goal.lerp(hip.clone().add(xyz(-.267,-.132,-.076).applyQuaternion(facing)),posing)
          goal.lerp(hip.clone().add(xyz(sign*.25,-.123,-.056).applyQuaternion(facing)),reset)
        }else{
          const palm=top.clone().add(xyz(.085*sign,-.345+.35*raise,-.30-.13*raise).applyQuaternion(facing))
          if(sign<0){
            goal.lerp(meet.clone().add(new T.Vector3(-.004,-.055,.012)),ease(photo,.14,.66))
            goal.lerp(palm,ease(photo,.76,1.22))
            goal.lerp(hip.clone().add(xyz(-.17,-.04,-.015)),ease(photo,4.21,4.52))
          }else goal.lerp(palm,raise)
          goal.lerp(hip.clone().add(xyz(sign*.25,-.123,-.056).applyQuaternion(facing)),reset)
        }
      }
      const lift=sign>0?react:ease(after,.68,1.5)
      const shock=female&&sign>0?lift:0
      // A brief open-handed gesture at the wreck, then hands at the belt.
      const spread=female?0:lift*(1-ease(after,1.87,2.68))
      const mouth=head.position.clone().add(xyz(.024,.036,-.111).applyQuaternion(facing))
      if(stepOut){
        const rest=hip.clone().add(xyz(sign*.251,-.086,-.072).applyQuaternion(facing))
        const waist=hip.clone().add(xyz(-.184,.124,-.038).applyQuaternion(facing))
        goal.lerp(rest,stepOut)
        if(female){
          goal.lerp(sign>0?mouth:waist,lift)
          goal.add(xyz(sign*.099,0,-.255).applyQuaternion(facing).multiplyScalar(sin(lift*PI)))
        }else{
          const belt=xyz(sign*.19,.086,-.084)
          belt.lerp(xyz(sign*.435,.225,-.354),spread)
          goal.lerp(hip.clone().add(belt.applyQuaternion(facing)),lift)
        }
      }
      // Leave room for the palm and curl the fingers around the rim.
      const wheelHand=female?0:ease(t,sign>0?.92:.73,1)
      const direction=xyz(sign*.003,.048,-.083).normalize()
      if(wheelHand)direction.applyAxisAngle(new T.Vector3(0,.238,.971),steer)
      if(sign<0&&pose)goal.z-=.205*sin(pose*PI)
      const reach=goal.sub(shoulder)
      const wrist=reach.clone().addScaledVector(direction,-.088)
      reach.setLength(Math.min(reachLimit-.006,Math.max(.12,reach.length()-.08))).add(shoulder)
      if(wheelHand)reach.lerp(wrist.clampLength(.12,reachLimit-.006).add(shoulder),wheelHand)
      const elbow=xyz(sign*.68,-.78,.65).lerp(
        female?xyz(sign*.87,-.75,sign<0?.63:-.66):xyz(sign*.78,-.52-1.25*spread,.88-.65*spread),ease(lift,.05,.68))
      elbow.lerp(xyz(sign*.41,-.38,1),gait)
      if(sign<0)elbow.lerp(xyz(-.72,-.84,.78),pose)
      chain(arm,shoulder,reach,elbow.applyQuaternion(facing),facing)
      const grip=joint[arm+2]
      const knuckles=xyz(sign*.052,-.068,-.039).normalize()
      if(shock){
        const direction=xyz(sign*.08,1,female?-.42:.26).applyQuaternion(facing).normalize()
        grip.quaternion.slerp(new T.Quaternion().setFromUnitVectors(knuckles,direction),shock)
      }
      if(wheelHand){
        const wheelGrip=new T.Quaternion().setFromUnitVectors(knuckles,direction)
        grip.quaternion.slerp(wheelGrip,wheelHand)
      }
      if(female&&sign===1&&phone.visible){
        grip.quaternion.slerp(new T.Quaternion().setFromUnitVectors(knuckles,xyz(-.023,.079,-.044).normalize()),pose)
        phone.position.copy(reach).add(xyz(-.054,.055,-.098)).lerp(meet,passing)
        phone.rotation.set(-.18*(1-passing),.73*(1-passing),(-.09-.13*change)*(1-passing))
      }
      if(!female&&sign===-1&&phone.visible){
        const take=ease(photo,.76,1.22)
        const gripOffset=xyz(.061,.061+.047*raise,-.045-.057*raise).applyQuaternion(facing)
        phone.position.copy(meet).lerp(reach.clone().add(gripOffset),take)
        phone.rotation.set(-.13*raise,side*(yaw-2*PI)*take,-.08*(1-raise)*take,'YXZ')
        const axis=phone.position.clone().sub(reach).normalize()
        grip.quaternion.slerp(new T.Quaternion().setFromUnitVectors(knuckles,axis),take)
      }
    }
    const walking=ease(walk,.03,.17)*(1-ease(walk,.82,.984))
    if(walking)stride(walk,walking)
    for(const i of [6,7,8,12,13,14]){
      const orientation=joint[i].quaternion
      if(dt>0&&dt<.13)orientation.copy(last[i].rotateTowards(orientation,dt*10))
      else last[i].copy(orientation)
    }
    return door
  }
}
