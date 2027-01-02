// Timber boathouses on piles. Geometry shares the dock's material and
// reflection pass. X runs out into the water, Z along the shore.
export function boathouse(model,variant){
  const {box,rod,face,bake}=model()
  const timbers=variant?[0x784634,0x84462e,0x784133,0x925237]:[0x24554d,0x1e574d,0x315951,0x2d5047]
  const dark=0x3a291f,trim=0xcdb79a,slate=variant?0x463836:0x525454
  const length=variant?8.4:10.1,half=variant?2.5:3.1
  const high=3.9
  const wood=i=>timbers[(i*7+Math.floor(i/3))%4]
  for(const side of [-1,1]){
    const z=side*half
    box(length/2,.44,z,length,.29,.24,dark)
    for(let i=0;i<=5;i++){
      const x=length*i/5
      rod([x,-1.64,z],[x,.62,z],.154,0x503928)
      rod([x,-.31,z],[x+(i===5?-.72:.72),.43,z],.087,0x61472f)
    }
    box(length/2,2.18,z,length,3.4,.08,dark)
    const n=Math.ceil(length/.21)
    for(let i=0;i<n;i++)box(length*(i+.5)/n,2.19,z,length/n-.012,3.34,.17,wood(i))
    for(const y of [.67,3.74])box(length/2,y,z+side*.09,length+.13,.14,.15,dark)
    for(const u of [.28,.68]){
      const x=length*u
      box(x,2.5,z+side*.11,1.59,1.27,.11,trim)
      box(x,2.5,z+side*.18,1.41,1.08,.061,0x3d5460)
      for(const dx of [-.24,.24])box(x+dx,2.5,z+side*.23,.047,1.11,.06,trim)
      box(x,2.5,z+side*.23,1.48,.056,.07,trim)
      box(x,1.87,z+side*.17,1.79,.13,.38,0x765041)
    }
    // Overlapping courses and exposed purlins at each gable end.
    const roof=(x,u)=>[x,high+1.75-u*1.79,z*u*1.145]
    for(let j=0;j<14;j++){
      const a=j/14,b=(j+1)/14
      face(roof(-.53,a),roof(length+.53,a),roof(length+.53,b),roof(-.53,b),j%3?slate:0x61554a)
    }
    rod(roof(-.53,1),roof(length+.53,1),.095,0x483c33)
    for(const x of [-.53,length+.53])rod(roof(x,0),roof(x,1),.115,trim)
    for(const x of [0,length])box(x,2.22,z,.17,3.49,.22,trim)
  }
  for(const x of [0,length]){
    face([x,high,-half],[x,high,half],[x,5.65,0],[x,5.65,0],wood(0))
    box(x,3.86,0,.24,.26,half*2+.42,dark)
    for(let i=-2;i<=2;i++)box(x,4.4+.13*i,0,.12,.08,1.15,dark)
  }
  box(0,2.1,0,.18,3.21,half*2,wood(1))
  box(-.11,1.82,0,.14,2.56,2.16,trim)
  box(-.21,1.77,0,.13,2.42,1.92,wood(2))
  for(const side of [-1,1]){
    rod([-.29,.66,side*.89],[-.29,2.92,0],.057,trim)
    box(length,2.17,side*(half-.36),.2,3.4,.72,wood(3))
  }
  for(let j=0;j<46;j++)box(-1.12,.49,(j-22.5)*.186,1.99,.146,.18,[0x836347,0x745949,0x996e49][j%3])
  for(let j=0;j<8;j++)rod([-2,-1,j*1.15-4],[-2,.94,j*1.15-4],.095,dark)
  return bake()
}

// A small Bavarian lozenge pennant. Phase lags from the mast to the free
// corner, keeping both hoist points fixed even at the peak of a gust.
export function pennant(T,root,model){
  const {rod,bake}=model()
  rod([8.24,.42,-.89],[8.24,6.74,-.89],.045,0xa7a297)
  const pole=new T.Mesh(bake(),new T.MeshLambertMaterial({vertexColors:true}))
  root.add(pole)
  const cloth=new T.PlaneGeometry(1,1,24,9)
  const seconds={value:0}
  const flag=new T.Mesh(cloth,new T.ShaderMaterial({
    uniforms:{seconds},side:T.DoubleSide,
    vertexShader:`
      uniform float seconds;
      varying vec2 st;
      varying float light;
      void main(){
        st=uv;
        float x=uv.x;
        float phase=seconds*4.7-x*7.+.39*sin(seconds*2.3)-.44*uv.y;
        float gust=.56+.38*sin(seconds*1.13);
        float flap=sin(phase)+.23*sin(phase*2.13);
        vec3 p=vec3(x*(1.65+.27*gust),uv.y-.18*x*x+.082*x*flap,x*flap*(.18+.14*gust));
        light=.73+.25*cos(phase)+.11*cos(phase*2.13);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float light;
      void main(){
        vec2 q=vec2(st.x*4.+st.y*.72,st.y*1.87);
        float u=sin(3.14159*(q.x+q.y))*sin(3.14159*(q.x-q.y));
        float edge=max(.01,fwidth(u)*.48);
        gl_FragColor=vec4(mix(vec3(.025,.32,.71),vec3(.96,.94,.87),smoothstep(-edge,edge,u))*light,1.);
        #include <colorspace_fragment>
      }`
  }))
  flag.position.set(8.24,5.58,-.89)
  flag.frustumCulled=false
  root.add(flag)
  return seconds
}
