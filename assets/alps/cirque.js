import * as T from './three.module.min.js'

// A folded limestone escarpment on the far bank. Build it in world space,
// so the spurs separate as you round the switchbacks. Only the final row
// approaches the skyline. Snow collects on benches and in the gullies.
export function cirque(scene,sky,cliff,powder){
  const {sin,cos,abs,exp}=Math
  // Continuous value noise. Warp the drainage lines before cutting the
  // gullies so their direction changes between one spur and the next.
  const hash=(x,y)=>{
    let h=Math.imul(x,1664525)^Math.imul(y,1013904223)
    h=Math.imul(h^(h>>>16),0x45d9f3b)
    return ((h^(h>>>16))>>>0)/2147483648-1
  }
  const fade=t=>t*t*(3-2*t)
  function field(x,y){
    const a=Math.floor(x),b=Math.floor(y),u=fade(x-a),v=fade(y-b)
    const row=j=>hash(a,j)*(1-u)+hash(a+1,j)*u
    return row(b)*(1-v)+row(b+1)*v
  }
  const rows=560,cols=108,positions=[],indices=[]
  for(let j=0;j<=rows;j++){
    const z=1210+j*2.5
    const channel=sin(z*.025)+.34*sin(z*.069)+.16*cos(z*.146)
    const saddle=sin(.009*z)*.45+.32*sin(z*.017+2)+.2*cos(.038*z)
    const height=171+54*saddle+9*channel
    for(let i=0;i<=cols;i++){
      const t=i/cols,x=122+t*387
      const run=t+.059*channel+.056*sin(t*7+z*.041)
      const crest=1-abs(run-.66)*1.55
      const toe=exp(-(((run-.255)/.18)**2))
      const g=z+.27*x+23*field(.008*x,.012*z)+5*field(.04*x,.033*z)
      const cut=abs(field(g*.018,x*.006))+.38*abs(field(g*.049,x*.015))
      const ledge=field(.039*g,.024*x)+.35*field(.066*g,.078*x)
      const y=-58+height*crest+toe*(41+18*cos(.011*z))+cut*30+ledge*7+23*t
      positions.push(x,y,-z)
      const k=j*(cols+1)+i
      if(i&&j)indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material=new T.ShaderMaterial({
    uniforms:{presence:{value:0},rock:{value:cliff},ice:{value:powder},front:sky.front,solar:sky.direction,
      seconds:sky.seconds,vapour:sky.vapour},
    vertexShader:`
      varying vec3 world,n;
      void main(){
        world=position;
        n=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D rock,ice;
      uniform highp sampler3D vapour;
      uniform vec3 solar;
      uniform float seconds,presence;
      uniform vec4 front;
      varying vec3 world,n;
      void main(){
        vec3 N=normalize(n);
        vec3 ray=world-cameraPosition;
        float dist=length(ray);
        vec2 uv=vec2(world.z+.39*world.x,world.y+.17*world.z+.43*world.x);
        vec3 stone=texture2D(rock,uv*.025).rgb;
        float shelves=texture2D(rock,uv*vec2(.0074,.034)).r;
        float grain=texture2D(ice,world.xz*.034).r;
        float cap=smoothstep(.37,.68,N.y+.86*shelves+.004*(world.y-112.)-.25*grain);
        cap*=.71+.29*smoothstep(.08,.38,stone.g);
        float direct=max(dot(N,solar),0.);
        vec3 cold=vec3(.248,.377,.59)*(.42+.44*N.y);
        vec3 tint=mix(vec3(1.,.806,.61),vec3(1.22,.64,.28),front.z);
        vec3 light=cold+tint*direct*front.y;
        vec3 c=mix(stone*.77,vec3(.69+.45*grain),cap)*light;
        vec3 wind=vec3(-1.9,0.,.49)*seconds;
        vec3 uvw=(world+wind)*vec3(.0037,.009,.0037);
        float cloud=texture(vapour,uvw).r+.28*texture(vapour,uvw*3.4).r;
        float valley=1.-smoothstep(68.,159.,world.y+26.*cloud);
        float fog=1.-exp(-dist*(.0015+.0011*front.x));
        fog+=valley*(.4+.31*cloud);
        vec3 air=mix(vec3(.293,.411,.575),vec3(.116,.168,.24),front.x);
        air+=front.z*vec3(.4,.208,.084)*valley;
        c=mix(c,air,clamp(fog,0.,.965));
        gl_FragColor=vec4(c,presence*(1.-smoothstep(413.,607.,dist)));
        #include <colorspace_fragment>
      }`,
    transparent:true,depthWrite:false
  })
  const ridge=new T.Mesh(geometry,material)
  ridge.renderOrder=-30
  scene.add(ridge)
  return s=>{
    const presence=T.MathUtils.smoothstep(s,1490,1710)*(1-T.MathUtils.smoothstep(s,2630,2840))
    material.uniforms.presence.value=presence
    ridge.visible=presence>0
  }
}
