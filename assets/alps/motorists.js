import * as T from './three.module.min.js'
import {roadCar} from './roadcar.js'
import {bank,grade,heading} from './physics.js'

export function motorists(scene,point,sky){
  const fleet=[]
  const shade=new T.PlaneGeometry(2.28,4.98)
  shade.rotateX(-Math.PI/2)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q; void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q; void main(){
      vec2 edge=smoothstep(vec2(.54,.73),vec2(1.),abs(q));
      gl_FragColor=vec4(.003,.004,.006,.71*(1.-edge.x)*(1.-edge.y));
      #include <colorspace_fragment>
    }`
  })
  return (a,hood)=>{
    for(const car of fleet)if(car)car.root.visible=false
    for(const c of a.traffic||[]){
      const distance=c.s-a.s
      if(distance>275||distance<(hood===2?-155:-16))continue
      // Keep following cars out of the chase camera's boom.
      if(!hood&&distance< -4.4&&Math.abs(c.x-a.x)<1.91)continue
      let model=fleet[c.id]
      if(!model){
        model=fleet[c.id]=roadCar(c.id,sky)
        model.root.add(new T.Mesh(shade,material))
        scene.add(model.root)
      }
      const {root,brakes,wheels}=model
      root.visible=true
      root.position.copy(point(c.s,c.x,.018))
      root.rotation.set(Math.atan(grade(c.s)),-heading(c.s),bank(c.s),'YXZ')
      root.rotateY((c.dir<0?Math.PI:0)-c.turn*c.dir)
      brakes.visible=c.braking
      for(const wheel of wheels){
        wheel.rotation.order='YXZ'
        wheel.rotation.x=-c.spin
        if(wheel.position.z<0)wheel.rotation.y=-c.turn*c.dir
      }
    }
  }
}
