import * as T from './three.module.min.js'

const up=new T.Vector3(0,1,0)
const {sin,cos,PI}=Math
function ease(t,a,b){
  const u=T.MathUtils.clamp((t-a)/(b-a),0,1)
  return u*u*(3-2*u)
}
// Position curves are in the passenger-side half of the car. Mirror the
// skeleton and its joint goals, leaving both faces in their own handedness.
export function boarding(body,side,head){
  const female=side>0
  const original=head.parent,position=head.position.clone(),rotation=head.quaternion.clone()
  const seated=body.worldToLocal(head.getWorldPosition(new T.Vector3()))
  const rig=new T.Group()
  body.add(rig)
  const xyz=(x,y,z)=>new T.Vector3(x*side,y,z)
  const cloth=(color,roughness=.84)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide})
  const coat=cloth(female?0xe4d4bb:0x16181c),trim=cloth(female?0xbba48d:0x282d34)
  const jeans=cloth(female?0x18202e:0x273140),shoes=cloth(0x201d1d,.43)
  const hand=cloth(female?0xe3a077:0x22242a,.63)
  const sole=cloth(female?0x443122:0xc1bdb7)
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
  function loft(parent,mat,rows){
    const pos=[],idx=[]
    rows.forEach(([y,w,d=w,z=0],i)=>{
      for(let j=0;j<16;j++){
        const theta=j*PI/8
        const a=pos.length/3,b=j===15?a-15:a+1
        pos.push(w*cos(theta),y,d*sin(theta)+z)
        if(i)idx.push(a-16,a,b,b,b-16,a-16)
      }
    })
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return add(parent,geo,mat)
  }
  const trunk=loft(rig,coat,[
    [-.078,.147,.101],[-.069,.18,.134],[.015,.17,.132],
    [.108,.15,.1],[.174,.143,.106],[.25,.153,.111],
    [.389,.194,.128],[.482,.208,.119],[.515,.176,.1],[.552,.077,.064]
  ])
  oval(trunk,trim,0,.547,0,.096,.036,.081)
  oval(trunk,cloth(female?0xe3a077:0xa55f3c),0,.55,0,.055,.065,.056)
  oval(trunk,jeans,0,-.034,.006,.16,.11,.117)
  oval(trunk,trim,0,.012,0,.174,.021,.135)
  for(const sign of [-1,1]){
    oval(trunk,trim,sign*.07,.445,-.105,.031,.115,.013).rotation.z=-.34*sign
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
  function bone(mesh,from,to){
    const axis=to.clone().sub(from)
    mesh.position.copy(from)
    mesh.scale.y=axis.length()
    mesh.quaternion.setFromUnitVectors(up,axis.normalize())
  }
  function chain(upper,lower,root,tip,pole,length){
    const axis=tip.clone().sub(root),span=axis.length()
    axis.normalize()
    pole.addScaledVector(axis,-axis.dot(pole)).normalize()
    const bend=Math.sqrt(Math.max(.0008,length*length-span*span*.25))
    const joint=root.clone().lerp(tip,.5).addScaledVector(pole,bend)
    bone(upper,root,joint)
    bone(lower,joint,tip)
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
    const thigh=loft(rig,jeans,[[-.12,.063],[.025,.098],[.35,.091],[.86,.071],[1,.067],[1.14,.018]])
    const calf=loft(rig,jeans,[[-.11,.031],[0,.067],[.3,.068],[.68,.049],[.85,.048],[.93,.053],[1.08,.047]])
    const upper=loft(rig,coat,[[-.188,.003],[-.117,.062],[.06,.08],[.28,.077],[.89,.058],[1,.056],[1.13,.023]])
    const lower=loft(rig,coat,[[-.136,.032],[0,.056],[.18,.06],[.43,.057],[.831,.039],[.92,.044],[1,.038]])
    const palm=oval(rig,hand,0,0,0,.043,.048,.073)
    const shoe=new T.Group()
    rig.add(shoe)
    oval(shoe,shoes,0,-.018,-.065,.057,.054,.138)
    oval(shoe,shoes,0,.007,.009,.056,.077,.064)
    oval(shoe,sole,0,-.06,-.065,.059,.022,.143)
    const contact=add(rig,new T.PlaneGeometry(.44,.68),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
    contact.rotation.x=-PI/2
    return {contact,thigh,calf,upper,lower,palm,shoe,sign,index:i}
  })
  let active=false
  return function update(t){
    if(t>=1){
      if(active){
        original.add(head)
        head.position.copy(position)
        head.quaternion.copy(rotation)
      }
      rig.visible=active=false
      return 0
    }
    if(!active)rig.add(head)
    rig.visible=active=true
    const hip=hips(t),top=neck(t)
    if(female){hip.y-=.053*(1-ease(t,.44,.68));top.y-=.096*(1-ease(t,.44,.68))}
    const yaw=1.32*(1-ease(t,.09,.24))+.76*(ease(t,.29,.42)-ease(t,.45,.64))-.41*(ease(t,.61,.74)-ease(t,.76,.955))
    const facing=new T.Quaternion().setFromAxisAngle(up,yaw*side)
    const spine=top.clone().sub(hip)
    trunk.position.copy(hip)
    trunk.scale.set(female?.89:1,spine.length()/.57,1)
    trunk.quaternion.setFromUnitVectors(up,spine.normalize()).multiply(facing)
    head.position.copy(top)
    head.rotation.set(-.18-.19*sin(t*PI),side*(yaw-.28*ease(t,.55,.751)),0,'YXZ')
    head.quaternion.slerp(rotation,ease(t,.79,1))
    const door=1.02*(ease(t,.08,.34)-ease(t,.74,.98))
    const outerHandle=xyz(.85+.04*cos(door)+1.33*sin(door),.76,-.84+1.33*cos(door)-.04*sin(door))
    const pull=xyz(.85-.139*cos(door)+.74*sin(door),.81,-.84+.74*cos(door)+.139*sin(door))
    for(const {contact,thigh,calf,upper,lower,palm,shoe,sign,index} of limbs){
      const foot=feet[index](t)
      const root=hip.clone().add(xyz(sign*.091,0,0).applyQuaternion(facing))
      const knee=xyz(sign*.18,0,-1).applyQuaternion(facing)
      knee.y=ease(t,.426,.614)*.7
      chain(thigh,calf,root,foot,knee,female?.397:.422)
      shoe.position.copy(foot)
      shoe.rotation.y=side*(yaw*(1-ease(t,.383,.577))-.06*sign)
      contact.position.set(foot.x-.065*sin(shoe.rotation.y),.005,foot.z-.065*cos(shoe.rotation.y))
      contact.rotation.z=shoe.rotation.y
      contact.material.opacity=1-ease(foot.y,.088,.28)
      const shoulder=top.clone().add(xyz(sign*(female?.166:.192),-.088,0).applyQuaternion(trunk.quaternion))
      const goal=hip.clone().add(xyz(sign*.26,-.059,-.156).applyQuaternion(facing))
      goal.lerp(xyz(.39+sign*.145,.806,female?-.07:-.285),ease(t,.37,.674))
      if(sign===1){
        goal.lerp(outerHandle,1-ease(t,.218,.37))
        goal.lerp(pull,ease(t,.59,.742)-ease(t,.938,1))
      }else goal.lerp(xyz(.873,.944,-.285),ease(t,.354,.47)-ease(t,.49,.673))
      const reach=goal.sub(shoulder).clampLength(0,female?.627:.666).add(shoulder)
      chain(upper,lower,shoulder,reach,xyz(sign*.35,-1,.73),female?.318:.34)
      palm.position.copy(reach)
      palm.quaternion.copy(lower.quaternion)
      palm.rotateX(PI/2)
    }
    return door
  }
}
