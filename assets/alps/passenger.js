import * as T from './three.module.min.js'

// Coordinates are local to the passenger's neck. The nose points along -Z.
export function passenger(body){
  const {PI,cos,sin}=Math
  const mount=new T.Group(),head=new T.Group()
  mount.position.set(.391,1.11,.121)
  body.add(mount)
  mount.add(head)
  const skin=0xe3a077,coat=0xe4d4bb,shade=0xbaa68d,navy=0x142332,bronze=0xba8554
  const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
  const vec=p=>new T.Vector3(...p)
  let v=[],c=[],indices=[]
  function strip(rows,tint){
    const n=rows[0].length
    rows.forEach((row,i)=>row.forEach((p,j)=>{
      const k=v.length/3
      v.push(...p)
      const rgb=typeof tint==='function'?tint(i,j):tint
      c.push(...new T.Color(rgb).toArray())
      if(i&&j)indices.push(k-n-1,k-n,k,k-n-1,k,k-1)
    }))
  }
  function finish(parent,roughness,metalness=0){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide})
    parent.add(new T.Mesh(g,m))
    v=[];c=[];indices=[]
    return m
  }
  function form(profile,tint,n=20){
    strip(profile.map(([x,y,z,w,d])=>sample(n,f=>[x+w*cos(2*PI*f),y,z+d*sin(2*PI*f)])),tint)
  }
  function bead(x,y,z,w,h,d,tint){
    form(sample(6,t=>[x,y-h*cos(t*PI),z,w*sin(t*PI),d*sin(t*PI)]),tint,10)
  }
  function line(points,size,tint){
    const path=new T.CatmullRomCurve3(points.map(vec))
    const count=points.length*2,frames=path.computeFrenetFrames(count,false)
    strip(sample(count,(t,i)=>sample(6,f=>path.getPointAt(t)
      .addScaledVector(frames.normals[i],size*cos(f*2*PI))
      .addScaledVector(frames.binormals[i],size*sin(f*2*PI)).toArray())),tint)
  }
  // Sand-coloured tailored jacket, navy blouse, turned lapels and a sash belt.
  form([[0,-.32,-.016,.129,.094],[0,-.23,.008,.136,.111],[0,-.124,.015,.172,.121],
    [0,-.063,.025,.191,.101],[0,-.032,.024,.164,.084],[0,-.01,.021,.083,.061]],coat)
  form([[0,-.051,.022,.053,.049],[0,.057,.017,.044,.045]],skin)
  strip([[[-.061,-.019,-.052],[.061,-.019,-.052]],[[-.057,-.061,-.084],[.057,-.061,-.084]],[[-.055,-.168,-.114],[.055,-.168,-.114]]],navy)
  for(const side of [-1,1]){
    form([[.201*side,-.234,-.034,.047,.057],[.195*side,-.168,-.014,.053,.058],
      [.175*side,-.079,.009,.049,.064],[.159*side,-.047,.014,.044,.049],
      [.142*side,-.026,.018,.009,.014]],coat,14)
    strip([[[.055*side,-.004,-.04],[.097*side,-.017,-.016]],
      [[.047*side,-.048,-.088],[.116*side,-.053,-.069]],
      [[.014*side,-.171,-.117],[.04*side,-.163,-.116]]],shade)
    line([[.053*side,-.004,.06],[.072*side,.001,.014],[.061*side,-.015,-.054],
      [.021*side,-.123,-.114]],.004,shade)
  }
  const belt=[[.194,-.059,.235],[.162,-.021,.071],[.139,-.023,-.029],[.104,-.06,-.083],
    [.032,-.135,-.117],[-.123,-.274,-.108]]
  strip(belt.map(([x,y,z])=>[[x-.021,y,z],[x+.021,y,z]]),0x21262b)
  line(belt.map(([x,y,z])=>[x+.018,y,z-.001]),.0013,0x595753)
  finish(mount,.8)

  form([[0,.001,-.061,.024,.026],[0,.013,-.033,.046,.063],[0,.042,-.014,.066,.088],
    [0,.076,-.005,.08,.098],[0,.104,-.001,.081,.099],[0,.144,.002,.082,.096],
    [0,.176,.01,.072,.083],[0,.204,.017,.046,.06],[0,.222,.02,.004,.005]],skin)
  form([[0,.059,-.101,.01,.007],[0,.069,-.107,.012,.012],[0,.081,-.101,.009,.012],
    [0,.112,-.092,.007,.006]],skin,10)
  line([[-.021,.048,-.097],[0,.043,-.106],[.021,.048,-.097]],.0034,0xaf5550)
  for(const side of [-1,1])bead(.079*side,.082,.006,.012,.024,.018,skin)
  finish(head,.67)
  // Fine metal-framed sunglasses and stud earrings.
  for(const side of [-1,1]){
    const rim=sample(13,t=>{
      const u=cos(t*2*PI),v=sin(t*2*PI)
      return [side*(.044+.041*u),.102+.026*v+.005*u,-.107+.016*u+.007*u*u]
    })
    strip([rim,rim.map(()=>[side*.044,.102,-.115])],0x152231)
    line(rim,.0021,0x2b211e)
    line([[side*.077,.107,-.094],[side*.085,.108,-.052],[side*.088,.102,.009]],.0028,bronze)
    bead(.088*side,.063,.004,.005,.006,.005,0xffdb8c)
  }
  line([[-.013,.103,-.115],[0,.108,-.11],[.013,.103,-.115]],.0024,bronze)
  finish(head,.16,.57)
  // Continuous crown beneath layered locks. Dark roots warm into honey and
  // champagne highlights, with finer swept strands along the temples.
  strip(sample(13,t=>sample(48,u=>{
    const a=u*PI*2,edge=.028-.91*sin(a)
    const f=edge+(PI/2-edge)*t
    const r=cos(f)*(1+.015*sin(14*a+3*t))
    return [.103*r*cos(a),.109+.132*sin(f),.017+.127*r*sin(a)]
  })),(i,j)=>[0xb8884a,0xce9e5e,0xb88243,0xe2ba78][(j+Math.floor(i*.23))%4])
  const tones=[0xe6bd7e,0xc79555,0xe1b675,0xd8a765,0xf1d597,0xc08a4b]
  for(const side of [-1,1])for(let i=0;i<19;i++){
    const f=i/18,theta=-.81+f*2.44
    const strand=sample(19,t=>sample(4,u=>{
      const taper=Math.min(1,(1.011-t)*4.7)
      const sweep=theta+(u-.5)*.337*taper+.119*sin(t*5+i*.37)
      const q=Math.min(1,t*1.68),tail=Math.max(0,t*1.68-1)
      const phi=q*1.48
      const wave=.009*sin(10*t+side*2+i*.52)
      const shell=sin(phi)*(1.02+.047*taper*sin(PI*u)+.019*cos(i))
      const x=.107*shell*cos(sweep)+tail*(.073+.034*sin(i*2.9))+wave*t
      const y=.113+.133*cos(phi)-tail*(.205+.069*sin(i*4.9))+.006*cos(sweep*8+t)
      const z=.019+.132*shell*sin(sweep)+tail*(.18-.115*sin(theta))+.009*t*sin(12*t+i)
      return [side*x,y,z]
    }))
    strip(strand,(k,j)=>new T.Color(tones[i%6]).multiplyScalar((j===0?.68:j===2?1.08:.93)*(.52+.48*Math.min(1,k/8))))
  }
  const hair=finish(head,.61,.045)
  const wind={value:new T.Vector2()}
  hair.onBeforeCompile=shader=>{
    shader.uniforms.airflow=wind
    shader.vertexShader='uniform vec2 airflow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float tip=1.-smoothstep(.015,.148,position.y);
      float gust=sin(airflow.x*7.+position.x*41.+position.z*21.);
      float ripple=cos(airflow.x*11.-position.y*30.+position.z*44.);
      transformed+=tip*airflow.y*vec3(.008*gust,.009*ripple+.012,.014+.006*gust);
    `)
  }
  function ride(a){
    const t=a.time
    head.rotation.set(.012*sin(t*1.57)+a.pitch*.53,-.125+.147*sin(t*.52)+.072*sin(t*.78)-a.yaw*.09,
      -.025+.016*sin(t*1.38)-a.roll*.72,'YXZ')
    wind.value.set(t,Math.min(1,.055+a.v/27))
  }
  return {mount,head,ride}
}
