import * as T from './three.module.min.js'

// Four widths of textured fibres, from dense underlayer to flyaways.
const atlas=[[.167,.126],[.414,.117],[.641,.078],[.842,.061]]
// Keep a small strand mask available if the detailed atlas cannot load.
const fibres=await new T.TextureLoader().loadAsync('/assets/alps/fibers.webp').catch(()=>{
  const data=new Uint8Array(512*4)
  for(let i=0;i<512;i++){
    const x=i/512
    const density=Math.max(...atlas.map(([c,w])=>Math.max(0,1-Math.abs(x-c)/w)))
    const v=density**.42*(193+28*Math.sin(i*31.2))
    data.set([v,.79*v,.57*v,255],4*i)
  }
  const texture=new T.DataTexture(data,512,1)
  texture.needsUpdate=true
  return texture
})
fibres.flipY=false
fibres.anisotropy=4

export function flowingHair(head,sunDirection){
  const mobile=matchMedia('(pointer:coarse)').matches
  const {sin,cos,PI}=Math
  const pos=[],uv=[],tangent=[],params=[],index=[]
  let seed=8729
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const V=T.Vector3
  const steps=mobile?29:52
  const columns=mobile?2:4
  function lock(points,axis,width,slot,phase,shade=1){
    const path=new T.CatmullRomCurve3(points.map(a=>new V(...a)))
    const [center,half]=atlas[slot]
    const flip=rnd()>.5?1:-1
    const root=rnd()*.07
    let across=new V(...axis).normalize()
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=path.getPoint(t),d=path.getTangent(t)
      // Parallel-transport the cross-section through the bends.
      across.addScaledVector(d,-across.dot(d)).normalize()
      const a=across.clone().applyAxisAngle(d,.36*sin(phase+9*t))
      const normal=new V().crossVectors(a,d)
      const facing=normal.dot(new V(p.x,p.y-110,p.z))
      normal.multiplyScalar(Math.tanh(facing/55))
      const w=width*(.3+.7*T.MathUtils.smoothstep(t,0,.26))*(1-.91*t**5)
      for(let j=0;j<=columns;j++){
        const u=j*2/columns-1,n=pos.length/3
        const v=p.clone().addScaledVector(a,u*w).addScaledVector(normal,(1-u*u)*w*.19)
        // Round the fringe back into the crown instead of a projecting ridge.
        const round=T.MathUtils.smoothstep(v.y,137,205)
        v.z+=round*T.MathUtils.smoothstep(-v.z,20,112)*39
        v.y-=round*2
        v.y-=T.MathUtils.smoothstep(-v.z,38,91)*T.MathUtils.smoothstep(v.y,161,191)*10
        // Soft fit to the frontal bone around the part.
        const bulge=-111+.0035*(v.x*v.x)+.008*(v.y-125)**2
        if(v.z<bulge&&v.y>124){
          v.z+=.65*(bulge-v.z)*T.MathUtils.smoothstep(v.y,124,148)
        }
        pos.push(v.x*.001,v.y*.001,v.z*.001)
        tangent.push(...d.toArray())
        uv.push(center+half*u*flip,root+t*(1-root))
        params.push(phase,shade,t,u)
        if(i&&j)index.push(n-columns-2,n-columns-1,n,n-columns-2,n,n-1)
      }
    }
  }
  // Crown, sides and nape. The last ranks overlap across the centre back.
  for(let layer=0;layer<3;layer++){
    const count=mobile?19:27
    for(const side of [-1,1])for(let i=0;i<count;i++){
      const q=(i+rnd()*.48)/count
      const a=q*1.98-.52
      const z=-75+152*q
      const lift=layer*4.2+5*rnd()
      const x=side*(79+lift-15*q**5)
      const part=14-15*q+3*rnd()
      const h=194+lift-20*(2*q-1)**2-20*q**6
      const wave=side+q*17+rnd()*1.3
      const end=123+45*rnd()-25*cos(q*9)
      const wing=cos(a),back=sin(a)
      lock([[part,h-12,z],[part+side*24,h+3-3*side,z-4],
        [x*.84,h-21,z+4],[x*(1-.67*q**5),112,z+10],
        [x*wing+side*6,57,back*(108+lift)],
        [x*wing+side*9+8*sin(wave),-3,back*(118+lift)+8*cos(wave)],
        [x*wing+side*13+13*sin(wave+2),-71,back*128+11*cos(wave+2)],
        [x*wing+side*15+15*sin(wave+4),-end,back*138+16*cos(wave+4)]],
        [0,0,1],layer===0?24:18,layer,wave,.69+.16*layer+.23*rnd())
    }
    for(let i=0;i<count;i++){
      const u=2*(i+rnd()*.4)/count-1,x=u*84,phase=6*u+layer*.65
      const z=layer*6-37*u*u
      lock([[x*.23,181,14],[x*.54,201+layer*4-18*u*u,54],
        [x*.9,165,107+z],[x,100,119+z],[x+9*sin(phase),20,124+z],
        [x+14*sin(phase+2),-55,134+z],[x+16*sin(phase+4),-142-28*rnd(),145+z]],
        [1,0,0],21,layer,phase,.68+layer*.14+.23*rnd())
    }
  }
  // Root coverage beneath the separation of the two swept sections.
  for(let i=0;i<29;i++){
    const u=(i-14)/14
    lock([[u*44,136,-78],[u*54,153,-93+22*u*u],
      [u*63,176-12*u*u,-70],[u*65,194-13*u*u,-34],
      [u*61,196-16*u*u,21],[u*58,182,61]],
      [1,0,0],16,0,2*u,.41)
  }
  // Parting and staggered face-framing waves.
  for(const side of [-1,1])for(let i=0;i<(mobile?23:34);i++){
    const q=rnd(),phase=q*9+side,dx=5*sin(phase)+rnd()*5
    const x=side*(68+q*13+dx),start=22+4*rnd()-7*q
    const z=-85+q*39
    const h=159+q*30+dx*.65
    lock([[start,137+q*27,z+25],[start+side*20-8,h+6,z-4],
      [x*.82,h-10,z+11],[x,103+9*sin(phase),z+33],
      [x+side*10,41,z+40+10*cos(phase)],[x+side*3+9*sin(phase),-18,z+42],
      [x+side*13+7*cos(phase),-62,z+55],[x+side*7,-80-70*rnd(),z+42]],
      [0,1,side*.5],11+5*rnd(),i%4,phase,.85+.32*rnd())
  }
  for(let i=0;i<(mobile?31:54);i++){
    const q=rnd(),side=i%4===0?1:-1
    const phase=14*q+side
    const x=side*(63+18*q+4*sin(phase))
    const z=-93+20*q+4*cos(phase)
    lock([[16,144+q*19,-87],[14+side*17,154+q*32,-102],
      [side<0?-29:53,143+q*31,z-9],[x,112+q*27,z+16],
      [x+side*11,64,z+34+7*sin(phase)],[x+8*sin(phase),8,z+15],
      [x+side*14,-54,z+32],[x+side*4,-120+40*sin(phase),z+14]],
      [0,1,.52],6+6*rnd(),i%3?3:2,phase,.75+.46*rnd())
  }
  // Sweep the fringe across the part with offset roots and irregular depth.
  for(let i=0;i<(mobile?25:39);i++){
    const q=rnd(),p=q*12,offset=4*sin(p),s=12*rnd()
    const x=-63-16*q
    lock([[30+s,140+q*15,-74],[24+s,147+q*36,-99],
      [10+s,152+q*47,-101+offset],[-20,145+q*48,-100+offset],
      [x*.91,129+q*22,-85+offset],[x-8,81,-60+6*sin(p)],
      [x-16,19,-62+9*cos(p)],[x-10,-32,-82+offset],
      [x-16,-121+33*cos(p),-68+offset]],
      [0,1,.5],7+5*rnd(),i%3?3:2,p,.85+.45*rnd())
  }
  // Narrow broken edges where the hair falls over the temples.
  for(let i=0;i<(mobile?25:45);i++){
    const q=rnd(),side=i%3===0?1:-1,p=q*18
    const x=side*(68+q*11+4*sin(p))
    lock([[side*14,165,-66],[side*40,169+q*21,-82],
      [x*.96,124+q*21,-75+6*cos(p)],[x,76,-68+9*sin(p)],
      [x+side*11,20,-71+13*cos(p)],[x-side*4,-36,-57+7*sin(p)],
      [x+side*16,-108+24*sin(p),-78]],
      [0,1,.45],6+7*rnd(),3,p,.64+.49*rnd())
  }
  // Broken waves on top of the broad supporting layers.
  for(let i=0;i<(mobile?31:54);i++){
    const q=rnd(),side=i%2===0?1:-1,p=q*23
    const x=side*(88+5*cos(p)),z=-58+130*q
    const h=206-21*(2*q-1)**2
    lock([[10,165,z],[side*29,h-1,z],[side*64,h-13,z-5],
      [x,128,z],[x+side*6,70,z+11*sin(p)],
      [x+side*4,22,z+18*cos(p)],[x+side*10,-39,z+8*sin(p)],
      [x+side*6,-96,z+24*cos(p)],[x+side*9,-115-52*rnd(),z+27]],
      [0,0,1],6+5*rnd(),3,p,.7+.7*rnd())
  }
  // Dense interior layer below the part, with no exposed edge.
  for(let i=0;i<16;i++){
    const x=(i-7.5)*5
    lock([[x,146,-73],[x,165,-81],[x,185,-56],[x,192,-20],[x,178,28]],
      [1,0,0],17,0,i,.55)
  }
  // The finest flyaways share one translucent pass.
  const veilStart=index.length
  for(let i=0;i<(mobile?390:940);i++){
    const side=i%2===0?1:-1,q=rnd(),fringe=i%3===0
    const fly=i%5===0
    const noise=(rnd()-.45)*(fly?17:9)
    const phase=side+15*q+noise*.11
    const x=side*(89+noise-23*q**5)
    const z=-79+q*151+noise
    const h=199-36*(2*q-1)**2+noise
    const a=q*2.1-.58
    const bend=11*sin(phase)
    const outer=side*(70+10*q+noise)
    const path=new T.CatmullRomCurve3((fringe?[
      [20+noise,142+q*17,-90],[15+side*12,155+q*28,-103+noise+24*q],
      [side<0?-35:58,141+q*34,-103+noise+14*q],[outer,111+q*20,-84+noise],
      [outer+side*11,36,-86+bend],[outer+side*bend,-4,-75+noise],
      [outer+side*13,-60,-82-bend],[outer,-82-61*rnd(),-67+noise]
    ]:[
      [13-17*q,h-14,z],[side*41,h+4,z-3],[x*.86,h-16,z],
      [x,111,z+4],[x*cos(a)+side*8,40,117*sin(a)+bend],
      [x*cos(a)+side*17+bend,-16,125*sin(a)-7*cos(phase)],
      [x*cos(a)+side*14-bend,-93,134*sin(a)+12*cos(phase)],
      [x*cos(a)+side*18,-119-53*rnd(),144*sin(a)-bend]
    ]).map(p=>new V(...p).multiplyScalar(.001)))
    const width=(fly?.00016:.00031)*(mobile?1.45:1)
    const shade=.24+1.48*rnd()
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=path.getPoint(t),d=path.getTangent(t)
      const w=width*(1-t*t),n=pos.length/3
      for(const e of [-1,1]){
        pos.push(p.x+w*e*sin(t*4+phase),p.y+w*e*cos(t*5),p.z+w*e*cos(phase))
        tangent.push(...d.toArray())
        uv.push(.166+e*.005,t)
        params.push(phase,shade,t,e)
      }
      if(k)index.push(n-2,n-1,n,n,n-1,n+1)
    }
  }
  // Short tapered hairs soften the transition from skin into the long locks.
  for(let i=0;i<(mobile?215:490);i++){
    const x=rnd()*126-63,side=x<17?-1:1,edge=Math.abs(x)/62
    const y=133-13*edge**3+2*sin(.18*x)+8*rnd()
    const z=-105+.42*(y-134)+.004*x*x+8*edge**4
    const phase=rnd()*6.28,shade=.34+rnd()
    const lift=11+21*rnd(),sweep=side*(11+18*rnd())
    const path=new T.CatmullRomCurve3([
      [x,y-5,z+3],[x+sweep*.16,y+1,z-2],
      [x+sweep*.57,y+lift*.64,z-3+4*sin(phase)],
      [x+sweep,y+lift,z+10+9*sin(phase)]
    ].map(v=>new V(...v).multiplyScalar(.001)))
    for(let j=0;j<=12;j++){
      const t=j/12,p=path.getPoint(t),d=path.getTangent(t),n=pos.length/3
      const w=.0002*sin(PI*t)
      for(const e of [-1,1]){
        pos.push(p.x+e*w*d.y,p.y-e*w*d.x,p.z)
        tangent.push(...d.toArray())
        uv.push(.165+e*.008,t)
        params.push(phase,shade,t,e)
      }
      if(j)index.push(n-2,n-1,n,n,n-1,n+1)
    }
  }
  // The lightest front fibres pass over the opaque roots and skim the brow.
  for(let i=0;i<(mobile?135:290);i++){
    const q=rnd(),side=i%4===0?1:-1,phase=q*12+side
    const x=side*(62+q*14),n=(rnd()-.5)*14
    const path=new T.CatmullRomCurve3([
      [21+n,140+q*21,-87],[15+n,146+q*34,-111+q*17],
      [side<0?-15:42,137+q*35+n,-114+q*15],
      [x*.86,114+q*38+n,-103+q*12],
      [x,92+q*12,-81+7*sin(phase)],[x+side*9,49,-77+n],
      [x+side*5,-12,-62+11*cos(phase)]
    ].map(p=>new V(...p).multiplyScalar(.001)))
    const shade=.33+1.32*rnd()
    for(let j=0;j<=24;j++){
      const t=j/24,p=path.getPoint(t),d=path.getTangent(t),start=pos.length/3
      const w=(mobile?.00045:.00036)*sin(PI*t)
      for(const e of [-1,1]){
        pos.push(p.x+e*w*d.y,p.y-e*w*d.x,p.z+e*w*.36)
        tangent.push(...d.toArray())
        uv.push(.165+e*.008,t)
        params.push(phase,shade,t,e)
      }
      if(j)index.push(start-2,start-1,start,start,start-1,start+1)
    }
  }
  // Shape complete groups of locks together, including the fine veil. The
  // analytic derivative keeps the strand highlights on the curved section.
  if(!mobile)for(let i=0;i<pos.length;i+=3){
    const x=pos[i],y=pos[i+1],z=pos[i+2]
    const side=x<0?-1:1
    const weight=T.MathUtils.smoothstep(.138-y,0,.155)
    const front=T.MathUtils.smoothstep(-z,-.03,.064)
    const shift=side*.001+front*.003
    const group=sin(params[(i/3)*4])
    const phase=y*30+z*18+side*.85+.77*group
    const bow=.008*Math.sin(phase)+.0026*Math.sin(phase*1.72+1.2)
    const slope=.008*Math.cos(phase)+.004472*Math.cos(phase*1.72+1.2)
    const delta=30*tangent[i+1]+18*tangent[i+2]
    pos[i]+=weight*(side*bow+shift)
    // Separate the tips and let the longer locks land at uneven heights.
    pos[i+1]+=T.MathUtils.smoothstep(-y,.035,.16)*(.014*group+.008*sin(53*z))
    pos[i+2]+=weight*(.014*Math.cos(phase)-front*(side<0?.034:.008))
    tangent[i]+=weight*side*slope*delta
    tangent[i+2]-=weight*.014*Math.sin(phase)*delta
  }
  const g=new T.BufferGeometry()
  for(const [key,data,n] of [['position',pos,3],['uv',uv,2],['axis',tangent,3],['lockInfo',params,4]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,n))
  g.setIndex(index)
  const flow=new V()
  const lighting=(!mobile&&sunDirection)||new V(-.65,.79,-.45)
  const material=new T.MeshBasicMaterial({map:fibres,side:T.DoubleSide})
  material.onBeforeCompile=s=>{
    s.uniforms.flow={value:flow}
    s.uniforms.hairLight={value:lighting}
    s.vertexShader='attribute vec3 axis; attribute vec4 lockInfo; uniform vec3 flow; varying float boundary; varying vec3 radial; varying vec4 info; varying vec3 hairAxis;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      info=lockInfo;
      vec3 p=position*1000.;
      float line=146.-21.*pow(abs(p.x)/62.,3.)+3.*sin(.14*p.x)+1.8*sin(.37*p.x);
      boundary=mix(1.,smoothstep(-7.,17.,p.y-line),smoothstep(66.,91.,-p.z)*(1.-smoothstep(52.,72.,abs(p.x)))*smoothstep(96.,120.,p.y));
      radial=normalMatrix*normalize(vec3(position.x,max(-.02,position.y-.108),position.z));
      float drop=max(.088-position.y,0.);
      float flex=smoothstep(0.,.19,drop);
      float wave=flow.y-9.*drop+.38*sin(info.x);
      float air=flow.x*(.82+.17*sin(info.x));
      float angle=air*(.64+.095*sin(wave))*flex;
      transformed.x+=flex*(flow.z*.65+air*(.11*position.x+.009*sin(wave)));
      transformed.y+=drop*(1.-cos(angle))+.005*air*flex*cos(wave+info.x);
      transformed.z+=drop*sin(angle);
      ${mobile?'':`
      // A slight breeze at rest with different travel times down the hair.
      float movement=sin(wave*1.56+info.x*.52)+.38*sin(wave*2.31+info.x);
      transformed.x+=flex*(.00165+.005*air)*movement;
      transformed.z+=flex*(.0016+.004*air)*cos(wave*1.34+info.x*.7);
      `}
      vec3 d=axis;
      d.yz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*d.yz;
      hairAxis=normalMatrix*d;
    `)
    s.fragmentShader='uniform vec3 hairLight; varying float boundary; varying vec3 radial; varying vec4 info; varying vec3 hairAxis;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 tex=texture2D(map,vMapUv).rgb;
      float coverage=smoothstep(.08,.48,tex.r)*(1.-smoothstep(.82,1.,abs(info.w)));
      tex/=max(.48,smoothstep(.04,.72,tex.r));
      coverage*=smoothstep(.015,.16,info.z)*boundary*(1.-smoothstep(.86,.998,info.z));
      if(coverage<.83)discard;
      vec3 L=normalize(mat3(viewMatrix)*hairLight);
      vec3 D=normalize(hairAxis);
      vec3 H=normalize(L+vec3(0.,0.,1.));
      ${mobile?`
      float angle=dot(D,H)+.08+.055*sin(info.x);
      float gloss=exp(-30.*angle*angle);
      float glint=exp(-155.*(angle-.21)*(angle-.21));
      float depth=.84+.16*cos(info.x*2.34+3.*info.z);
      float streak=.89+.11*cos(21.*info.w+info.x)*max(0.,1.-fwidth(info.w)*5.);
      float root=smoothstep(.055,.64,info.z);
      diffuseColor.rgb=pow(tex,vec3(2.1))*mix(vec3(.21,.15,.11),vec3(.61,.56,.51),root)*info.y;
      float sideLight=smoothstep(-.65,1.,dot(normalize(radial),L));
      float rim=pow(1.-abs(normalize(radial).z),3.);
      diffuseColor.rgb*=(.41+.87*sideLight)*depth*streak;
      diffuseColor.rgb+=vec3(.18,.134,.095)*(gloss+.29*glint)*tex.r*(.18+sideLight)+vec3(.23,.14,.068)*rim;
      `:`
      vec3 N=normalize(radial);
      float along=dot(D,H);
      float phase=info.x+info.w*.47;
      float visibility=smoothstep(-.52,.83,dot(N,L));
      float crown=smoothstep(.02,.54,info.z);
      float scatter=pow(1.-min(1.,abs(N.z)),2.4);
      float diffuse=.32+.71*visibility+.09*max(0.,N.y);
      float ambient=smoothstep(.058,.113,length(radial.xz)*.11);
      diffuse*=mix(.74,1.,ambient);
      float ribbon=sin(phase*3.31+info.z*4.);
      float fibre=sin(43.*info.w+phase)*max(0.,1.-fwidth(info.w)*10.);
      vec3 color=pow(tex,vec3(2.05))*mix(vec3(.17,.107,.074),vec3(.64,.53,.402),crown);
      color*=info.y*(.91+.21*ribbon+.081*fibre);
      // Two lobes model surface reflection and warm transmitted light.
      float reflection=along+.105+.072*sin(phase)+.021*fibre;
      float transmission=along-.19+.06*ribbon;
      vec3 sheen=vec3(.21,.181,.144)*exp(-63.*reflection*reflection)
                +vec3(.135,.079,.029)*exp(-23.*transmission*transmission);
      diffuseColor.rgb=color*diffuse+sheen*tex.r*(.09+.68*visibility)*(.55+.45*crown);
      diffuseColor.rgb+=vec3(.245,.149,.071)*scatter*(.07+.86*visibility)*tex.r;
      `}
    `)
  }
  const edges=material.clone()
  edges.transparent=true
  edges.depthWrite=false
  edges.forceSinglePass=true
  edges.onBeforeCompile=s=>{
    material.onBeforeCompile(s)
    s.fragmentShader=s.fragmentShader.replace('if(coverage<.83)discard;',
      'if(coverage>=.83||coverage<.02)discard; diffuseColor.a=coverage;')
  }
  const veil=edges.clone()
  veil.onBeforeCompile=s=>{
    material.onBeforeCompile(s)
    s.fragmentShader=s.fragmentShader.replace('if(coverage<.83)discard;', 'diffuseColor.a=.39*smoothstep(.04,.23,info.z)*(1.-smoothstep(.15,1.,abs(info.w)));')
  }
  g.addGroup(0,veilStart,0)
  g.addGroup(0,veilStart,1)
  g.addGroup(veilStart,index.length-veilStart,2)
  const hair=new T.Mesh(g,[material,edges,veil])
  hair.frustumCulled=false
  head.add(hair)
  return (lift,time,drift,key)=>{
    flow.set(lift,time,drift)
    if(key)lighting.copy(key)
  }
}
