import * as T from './three.module.min.js'
import {snow,heading,clamp} from './physics.js'

// Instanced volumes with optical density falling off towards grazing rays.
export function tireWake(scene,mobile){
  const capacity=mobile?56:110
  const shapes=new T.IcosahedronGeometry(1,1)
  const density=new T.InstancedBufferAttribute(new Float32Array(capacity),1)
  shapes.setAttribute('density',density)
  const mist=new T.InstancedMesh(shapes,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float density;
      varying vec4 haze;
      varying vec3 norm,ray;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        ray=-p.xyz;
        norm=normalMatrix*mat3(instanceMatrix)*normal;
        haze=vec4(instanceColor,density);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec4 haze;
      varying vec3 norm,ray;
      void main(){
        float thickness=max(0.,dot(normalize(norm),normalize(ray)));
        gl_FragColor=vec4(haze.rgb,haze.a*pow(thickness,4.));
        #include <colorspace_fragment>
      }`
  }),capacity)
  const pose=new T.Object3D(),pool=[]
  const smoke=new T.Color(0xb8b6b3),water=new T.Color(0xb2c4d8),dust=new T.Color(0xb49b78)
  mist.count=0
  mist.frustumCulled=false
  mist.setColorAt(0,smoke)
  scene.add(mist)
  let lastTime=0,last=null
  return (a,tires)=>{
    const dt=a.time-lastTime
    lastTime=a.time
    if(dt<0||dt>.25||!a.time){pool.length=0;last=null}
    if(dt>0&&dt<.25&&a.v>4){
      const damp=snow(a.s),speed=clamp((a.v-4)/21,0,1)
      const angle=heading(a.s)+a.angle
      const count=Math.max(1,Math.round(dt*(mobile?28:55)))
      tires.forEach((p,i)=>{
        const side=i?1:-1,shoulder=side*a.x>3.18
        const strength=Math.max(shoulder?.57:0,clamp((a.slip-.21)*1.4,0,1),damp*.24*speed)
        if(strength<.02)return
        for(let j=0;j<count;j++){
          const pos=p.clone()
          if(last)pos.lerp(last[i],j/count)
          const spread=side*(.28+Math.random()*.82)
          const color=shoulder?dust.clone().lerp(water,damp):smoke.clone().lerp(water,damp)
          pool.push({pos,color,start:a.time-j*dt/count,life:.42+.37*strength,
            opacity:strength*(mobile?.39:.23)*speed*Math.min(1,dt*(mobile?28:55)/count),
            radius:.32+Math.random()*.25+.31*strength,
            vx:Math.cos(angle)*spread,vy:.32+Math.random()*.44,vz:Math.sin(angle)*spread})
        }
      })
    }
    last=tires
    let n=0
    for(let i=pool.length-1;i>=0;i--){
      const q=pool[i],age=a.time-q.start,t=age/q.life
      if(t>=1||n>=capacity){pool.splice(i,1);continue}
      pose.position.copy(q.pos)
      pose.position.x+=q.vx*age
      pose.position.y+=.09+age*q.vy
      pose.position.z+=q.vz*age
      pose.scale.setScalar(.13+q.radius*Math.sqrt(t))
      pose.updateMatrix()
      mist.setMatrixAt(n,pose.matrix)
      mist.setColorAt(n,q.color)
      density.setX(n++,q.opacity*(1-t)**2)
    }
    mist.count=n
    if(n)mist.instanceMatrix.needsUpdate=mist.instanceColor.needsUpdate=density.needsUpdate=true
  }
}
