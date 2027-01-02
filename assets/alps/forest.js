import * as T from './three.module.min.js'

const {sin,cos,PI}=Math

// Keep forest variation independent of track generation and camera position.
function generator(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

function texture(draw){
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=512
  draw(sheet.getContext('2d'))
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=2
  return map
}

// Cut needle detail into the folded surfaces of each individual bough.
// The texture runs from the trunk at the bottom to the tip at the top.
function needles(winter){
  return texture(ctx=>{
    const rnd=generator(782)
    function stem(x,y,u,v,width,color){
      ctx.lineWidth=width
      ctx.strokeStyle=color
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(u,v)
      ctx.stroke()
    }
    ctx.lineCap='round'
    stem(256,512,256,16,9,'#5e5030')
    const colors=['#173620','#2e5331','#527638','#7d9844','#b0bd61']
    const ice=['#677e88','#90a9b6','#b4ccdf','#dfecf5','#f7fbff']
    for(let i=0;i<21;i++){
      const t=i/21,side=i%2?1:-1
      const y=503-474*t
      const length=(1-.56*t)*(.45+rnd()*.55)
      const dx=side*226*length,dy=-Math.min(181*length,y-20)
      const cover=rnd()<.64&&winter
      const palette=cover?ice:colors
      stem(256,y,256+dx,y+dy,6,palette[0])
      for(let j=0;j<18;j++){
        const f=j/18,x=256+dx*f,v=y+dy*f
        const reach=(1-.5*f)*(.65+rnd()*.35)*(1-.5*t)
        const ex=side*reach*(29+30*rnd())
        const ey=-reach*(j%2?35+rnd()*32:-18+rnd()*22)
        const shade=Math.min(3,Math.floor(f*1.7+rnd()*2.2))
        stem(x,v,x+ex,v+ey,cover?10:5,palette[shade])
        for(let k=0;k<10;k++){
          const step=k*.1
          const a=x+ex*step,b=v+ey*step
          stem(a,b,a+side*(6+10*rnd()),b+(k%2?1:-1)*(5+rnd()*9)-4,
            cover?4.2:2.1,palette[shade+(rnd()>.63?1:0)])
        }
      }
    }
    ctx.fillStyle='white'
    ctx.fillRect(251,251,10,10)
  })
}

function geometry(position,color,uv,indices){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

// The silhouettes share the same atlas. Keep the main limbs identical at
// both distances, and unfold the finer lateral shoots only near the road.
function conifer(variant,far,rich){
  const rnd=generator(8604+variant),detail=generator(540+variant)
  const position=[],color=[],uv=[],indices=[],flex=[]
  const fir=variant===1,pine=variant===2
  // Long-skirt spruce, silver fir, pine, open larch, columnar fir and
  // broad mountain pine. The two detail levels use the same branch seeds.
  const base=[.204,.155,.436,.29,.085,.53][variant],layers=[18,21,14,15,23,12][variant]
  function vertex(x,y,z,u,t,light,bend,phase,bark=false){
    position.push(x,y,z)
    uv.push(u,t)
    // Retain the original wind attribute layout for mobile.
    if(!rich)flex.push(u===.5&&t===.5?0:t,phase)
    flex.push(bend,phase)
    if(bark)color.push(.108*light,.068*light,.041*light)
    else if(variant===3)color.push(1.91*light,1.48*light,.62*light)
    else if(variant===4)color.push(.66*light,.94*light,1.42*light)
    else if(variant===5)color.push(.84*light,.81*light,.87*light)
    else color.push(light*(fir?.8:pine?1.07:.95),light,light*(fir?1.18:pine?.72:.92))
  }
  function spray(x,y,z,a,size,width,dip,lift,light,phase,parent,twist,cuts){
    const dx=cos(a),dz=sin(a)
    for(let i=0;i<=cuts;i++){
      const t=i/cuts
      const rise=size*t*(lift*t-dip)
      const shade=light*(.45+.98*t)
      const lateral=width*(.59+.41*sin(PI*t))
      for(let k=-1;k<=1;k++){
        const w=k*lateral
        const n=position.length/3
        vertex(x+dx*size*t-dz*w,y+rise-Math.abs(w)*.47+twist*w,z+dz*size*t+dx*w,
          .5+k*.5,t,shade*(1+.16*k*twist),parent+(1-parent)*t,phase)
        if(i&&k>-1)indices.push(n-4,n-1,n,n-4,n,n-3)
      }
    }
  }
  for(let i=0;i<layers;i++){
    const f=i/(layers-1)
    const h=base+(1-(1-f)**1.24)*(.983-base)
    const radius=[.178,.126,.203,.189,.109,.234][variant]*(1-.965*f)**(pine?.66:variant===5?.46:.91)
    const count=(variant===3?5:pine?6:7)-(f>.76?2:0)
    const azimuth=i*2.4+rnd()*.95
    for(let j=0;j<count;j++){
      const a=azimuth+2*PI*(j+rnd()*.72)/count
      const len=radius*(.65+.56*rnd())*(pine?(.67+.39*sin(PI*f)):variant===5?.68+.52*sin(PI*f):1)
      const dx=cos(a),dz=sin(a)
      const y=h+(.5-rnd())*.062*(1-f)
      const lift=.19+.2*rnd()+(pine?.19:variant===5?.07:0)+.73*f**6
      const dip=(pine?.38:fir?.51:variant===3?.29:variant===5?.47:.81)*(1-.72*f)+.31*rnd()
      const phase=2*PI*rnd(),light=.63+.52*rnd()+.29*f,twist=.84*rnd()-.42
      if(far&&i%2&&i<layers-4)continue
      const width=len*(far?.68:variant===3?.24:.35)+.006
      spray(0,y,0,a,len,width,dip,lift,light,phase,0,twist,far?1:3)
      if(far||f>.85)continue
      // A visible woody spine and two or three angled sprays break up the
      // repeated triangular profile when seen from beneath the crown.
      const n=position.length/3
      for(let k=0;k<=2;k++){
        const t=k*.41,r=.0036*(1-t)
        for(const side of [-1,1])vertex(dx*t*len,y+len*t*(lift*t-dip)+r*side,dz*t*len,.5,.5,1.1,t,phase,true)
        if(k){
          const v=n+2*k
          indices.push(v-2,v-1,v,v,v-1,v+1)
        }
      }
      for(let k=0;k<(pine?4:3);k++){
        const side=k%2?1:-1,t=.26+.155*k+detail()*.12
        const reach=len*(.33+detail()*.32)*(1-.26*t)
        spray(dx*len*t,y+len*t*(lift*t-dip),dz*len*t,a+side*(.59+detail()*.76),
          reach,.37*reach,dip*(.57+detail()*.84),lift+.14,light*(.77+detail()*.45),
          phase,t,side*(detail()-.2),2)
      }
    }
  }
  const g=geometry(position,color,uv,indices)
  g.setAttribute('flex',new T.Float32BufferAttribute(flex,2))
  return g
}

function verge(rich){
  const rnd=generator(4321)
  const position=[],color=[],indices=[]
  for(let i=0;i<44;i++){
    const a=rnd()*PI*2,r=.43*Math.sqrt(rnd())
    const x=r*cos(a),z=r*sin(a)
    const h=.12+.23*rnd()*(1-r)
    const phi=rnd()*2*PI,dx=cos(phi),dz=sin(phi)
    const w=.009+rnd()*.014
    const lean=h*(.19+.46*rnd())
    const n=position.length/3
    position.push(x-dx*w,-.045,z-dz*w,x+dx*w,-.045,z+dz*w,
      x-dz*lean*.35,h*.64,z+dx*lean*.35,x+dx*w-dz*lean*.36,h*.64,z+dz*w+dx*lean*.36,
      x-dz*lean,h,z+dx*lean)
    const tint=.5+rnd()*.72
    for(const val of [.15,.15,.75,.75,1.18])color.push(.31*val*tint,.40*val*tint,.073*val*tint)
    indices.push(n,n+1,n+2,n+2,n+1,n+3,n+2,n+3,n+4)
  }
  // A handful of taller, bent panicles catch afternoon light above each tuft.
  if(rich)for(let i=0;i<9;i++){
    const x=rnd()*.67-.335,z=rnd()*.63-.315,h=.28+.19*rnd()
    const bend=.06+.09*rnd(),k=position.length/3
    for(const [f,w,t] of [[0,.009,.22],[.49,.006,.65],[.81,.004,.84],[.9,.016,1],[1,.002,1.3]]){
      for(const sign of [-1,1]){
        position.push(x+f*f*bend+sign*w,h*f-.04,z+f*f*.046+sign*w*.32)
        if(f>.81)color.push(.83*t,.64*t,.29*t)
        else color.push(.37*t,.38*t,.092*t)
      }
    }
    for(let n=k;n<k+8;n+=2)indices.push(n,n+1,n+2,n+2,n+1,n+3)
  }
  return geometry(position,color,null,indices)
}

export function forest(rich=false){
  const species=rich?6:3
  const treeShapes=Array.from({length:2*species},(_,i)=>conifer(i%species,i>=species,rich))
  function foliage(winter){
    return new T.MeshLambertMaterial({
      map:needles(winter),alphaTest:.32,alphaToCoverage:true,
      side:T.DoubleSide,vertexColors:true
    })
  }
  const leaves=foliage(false),frost=foliage(true)
  const trunk=new T.CylinderGeometry(.002,.013,.992,12,10)
  const woodPos=trunk.attributes.position
  for(let i=0;i<woodPos.count;i++){
    const x=woodPos.getX(i),y=woodPos.getY(i),z=woodPos.getZ(i)
    const flare=1+(.33+.19*sin(5*Math.atan2(x,z)))*Math.exp(-19*(y+.43))
    woodPos.setXYZ(i,x*flare+.003*sin(y*12),y,z*flare+.002*cos(y*8))
  }
  trunk.translate(0,.45,0)
  trunk.computeVertexNormals()
  const bark=texture(ctx=>{
    const rnd=generator(304)
    ctx.fillStyle='#493b2d'
    ctx.fillRect(0,0,512,512)
    for(let i=0;i<5600;i++){
      ctx.fillStyle=rnd()>.47?'#b39c7c4a':'#130e0a66'
      const x=rnd()*512,y=rnd()*512,w=.7+rnd()*6,h=4+rnd()*52
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+w,y+h*.34)
      ctx.lineTo(x+rnd()*3,y+h)
      ctx.lineTo(x-w*.3,y+h*.4)
      ctx.fill()
    }
  })
  bark.wrapS=bark.wrapT=T.RepeatWrapping
  bark.repeat.set(1,4)
  const wood=new T.MeshStandardMaterial({map:bark,bumpMap:bark,bumpScale:.018,roughness:.93})
  const tuft=verge(rich)
  const grassMaterial=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const clock={value:0}
  wind(leaves,clock,.032,true,true)
  wind(frost,clock,.032,true,true)
  wind(wood,clock,.032)
  wind(grassMaterial,clock,rich?.61:.75,false,false,rich)
  const leafTexture=canopy()
  function asset(kind,amount){
    const material=wind(new T.MeshLambertMaterial({
      side:T.DoubleSide,vertexColors:true,
      ...(kind==='wildflower'?{}:{map:leafTexture,alphaTest:.29,alphaToCoverage:true})
    }),clock,amount,kind!=='wildflower')
    return {geometry:plant(kind),material}
  }
  return {treeShapes,leaves,frost,trunk,wood,tuft,grassMaterial,
    animate(dt){clock.value+=dt},
    broadleaf:asset('broadleaf',.048),
    shrub:asset('shrub',.107),
    wildflower:asset('wildflower',.13)
  }
}

// Vary leaf size, translucency gaps, and value on each lateral spray.
function canopy(){
  return texture(ctx=>{
    const rnd=generator(319)
    function leaf(x,y,a,r,shade){
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(a)
      for(const side of [-1,1]){
        const tone=shade*(side<0?.79:1)
        ctx.fillStyle='rgb('+[tone*218,tone*245,tone*179].join(',')+')'
        ctx.beginPath()
        ctx.moveTo(0,0)
        ctx.bezierCurveTo(.17*r,side*r*.41,.68*r,side*r*.24,r,0)
        ctx.fill()
      }
      ctx.strokeStyle='#d4e09170'
      ctx.lineWidth=.85
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.lineTo(r*.81,0)
      ctx.stroke()
      ctx.restore()
    }
    ctx.lineCap='round'
    for(let i=-1;i<24;i++){
      const t=i/24,side=i%2?-1:1
      const start=i<0?530:490-t*370
      const dx=i<0?0:side*(150+rnd()*69)*(1-t*.42)
      const dy=i<0?-490:-Math.min(start-43,87+rnd()*130)
      ctx.strokeStyle='#79644c'
      ctx.lineWidth=i<0?9:3
      ctx.beginPath()
      ctx.moveTo(256,start)
      ctx.lineTo(256+dx,start+dy)
      ctx.stroke()
      const value=.55+rnd()*.4
      for(let j=0;j<16;j++){
        const k=j/16,angle=Math.atan2(dy,dx)+(j%2?1:-1)*(.33+.91*rnd())
        const x=256+dx*k,y=start+dy*k
        const shade=value*(.58+.64*k+.26*rnd())
        leaf(x,y,angle,24+rnd()*34,shade)
        leaf(x+9*cos(angle),y+9*sin(angle),angle+.74,19+rnd()*24,shade*.92)
      }
    }
    // The wood shares this draw call and samples a neutral patch.
    ctx.fillStyle='white'
    ctx.fillRect(245,245,22,22)
  })
}

// Each crown is a collection of folded leaf sprays on tapered branches.
function plant(kind){
  const shrub=kind==='shrub',flower=kind==='wildflower'
  const rnd=generator(shrub?506:flower?428:916)
  const position=[],color=[],indices=[],uv=[],flex=[]
  let phase=0
  function v(p,c,u=.5,t=.5){
    uv.push(u,t)
    flex.push(u===.5&&t===.5?0:t,phase)
    const i=position.length/3
    position.push(...p)
    color.push(...c)
    return i
  }
  function tone(c,m){return c.map(x=>x*m)}
  function twig(a,b,w,r,c){
    const n=position.length/3,sides=flower?3:5
    for(const edge of [0,1]){
      const [x,y,z]=edge?b:a
      const radius=edge?r:w
      for(let j=0;j<sides;j++){
        const angle=j*2*PI/sides
        v([x+radius*cos(angle),y,z+radius*sin(angle)],tone(c,.7+rnd()*.4))
      }
    }
    for(let j=0;j<sides;j++){
      const k=n+j,l=n+(j+1)%sides
      indices.push(k,k+sides,l,k+sides,l+sides,l)
    }
  }
  function spray(x,y,z,r,c){
    const angle=rnd()*PI*2,s=sin(angle),d=cos(angle)
    const bend=r*(rnd()-.35),w=r*(.15+.19*rnd())
    const a=v([x,y,z],tone(c,.52))
    v([x+.42*r*d+w*s,y+bend*.62,z+.42*r*s-w*d],c)
    v([x+.5*r*d-w*s,y+bend*.65,z+.5*r*s+w*d],tone(c,.84))
    v([x+r*d,y+bend,z+r*s],tone(c,1.35))
    indices.push(a,a+1,a+2,a+1,a+3,a+2)
  }
  function lobe(x,y,z,r,c){
    const count=shrub?10:11
    for(let j=0;j<count;j++){
      phase=j*2.4+y*9
      const angle=j*2.4+rnd()*.6,dx=cos(angle),dz=sin(angle)
      const rise=(j+.5)/count*2-.85
      const reach=r*(.94+rnd()*.39)
      const radius=reach*Math.sqrt(Math.max(.1,1-rise*rise))
      const spread=reach*(.38+rnd()*.39)
      const bend=reach*(.25+rnd()*.54)
      for(let k=0;k<3;k++){
        const t=k*.5,l=radius*t
        const value=(.35+.85*t)*(.85+.42*rise)
        for(const side of [-1,0,1]){
          const w=side*spread*(k===0?.32:k===1?1:.72)
          const yOffset=t*rise*reach+4*t*(1-t)*bend*.46-Math.abs(w)*.6
          const i=v([x+l*dx-w*dz,y+yOffset,z+l*dz+w*dx],tone(c,value),.5+.5*side,t)
          if(k&&side>-1)indices.push(i-4,i-1,i,i-4,i,i-3)
        }
      }
    }
  }
  const bark=[.088,.061,.04],green=[.14,.25,.041]
  if(flower){
    for(let i=0;i<7;i++){
      const a=i*2.399,t=.21+.6*rnd(),x=sin(a)*t,z=cos(a)*t,h=.52+.44*rnd()
      twig([x*.77,0,z*.77],[x,h,z],.014,.009,green)
      for(let j=0;j<5;j++)spray(x*.89,.1+j*.083,z*.89,.27,green)
      const petal=i%3?[.96,.68,.045]:[.88,.84,.79]
      const center=v([x,h,z],[.94,.38,.014])
      for(let j=0;j<7;j++){
        const b=j*PI*2/7
        const p=v([x+.098*cos(b),h+.038,z+.098*sin(b)],petal)
        v([x+.091*cos(b+.78),h+.017,z+.091*sin(b+.78)],petal)
        indices.push(center,p,p+1)
      }
    }
  }else{
    if(!shrub){
      twig([0,0,0],[-.012,.279,.006],.024,.014,bark)
      twig([-.012,.279,.006],[.017,.79,0],.015,.004,bark)
      for(let i=0;i<6;i++){
        const a=i*PI/3
        twig([.053*cos(a),0,.053*sin(a)],[-.005,.11,0],.018,.007,bark)
      }
    }
    const count=shrub?7:22
    for(let i=0;i<count;i++){
      const f=i/count,a=i*2.4+rnd()*.52
      const d=(1-f*.76)*(shrub?.62:.263)*(.65+.62*rnd())
      const x=cos(a)*d,z=sin(a)*d,y=shrub?.31+.42*f:.42+.46*f+.065*rnd()
      if(shrub)twig([0,0,0],[x,y,z],.027,.009,bark)
      else{
        const fork=[x*.59,y-.123,z*.67]
        twig([0,Math.max(.224,y-.29),0],fork,.011,.006,bark)
        twig(fork,[x,y,z],.006,.002,bark)
        if(i%2===0){
          const u=x*.95-.058*sin(a),v=z*.94+.058*cos(a)
          twig(fork,[u,y-.056,v],.005,.002,bark)
          lobe(u,y-.056,v,.093,tone([.17,.267,.051],.74+.39*f))
        }
      }
      lobe(x,y,z,(shrub?.37:.158)*(.79+rnd()*.39),tone(shrub?green:[.195,.339,.056],.6+.66*f+.34*rnd()))
    }
  }
  const shape=geometry(position,color,flower?null:uv,indices)
  shape.setAttribute('flex',new T.Float32BufferAttribute(flex,2))
  shape.computeBoundingBox()
  const scale=1/(shape.boundingBox.max.y-shape.boundingBox.min.y)
  shape.translate(0,-shape.boundingBox.min.y,0)
  shape.scale(scale,scale,scale)
  return shape
}

// Propagating wind fields are sampled in world space. Flex.x is the
// distance along a shoot, flex.y its phase. The shadow pass uses the
// same positions so the shade on the road travels with the branches.
function wind(material,clock,strength,tree=false,needles=false,meadow=false){
  const vertex=`
    #include <begin_vertex>
    #ifdef USE_INSTANCING
      vec3 origin=instanceMatrix[3].xyz;
      float phase=windTime*1.63-dot(origin.xz,vec2(.265,.124));
      float pulse=.61+.39*sin(phase*.44+.67*sin(phase*.33));
      float wave=pulse*(.75*sin(phase)+.25*sin(phase*2.19));
      float tip=max(0.,position.y);
      #ifdef USE_COLOR
        float aspect=sin(dot(origin.xz,vec2(7.63,1.82)));
        vColor.rgb*=vec3(1.+.16*aspect,1.+.074*aspect,1.-.09*aspect);
      #endif
      float sway=tip*tip*wave;
      float bounce=0.;
      ${meadow?`
        float swath=sin(dot(origin.xz,vec2(.36,.13))+sin(origin.z*.43));
        float gust=smoothstep(-.4,.9,sin(phase*.83+.4*swath));
        float flexion=tip*tip*gust;
        sway+=flexion*(.41+.17*sin(windTime*5.+position.x*6.));
        bounce-=.11*flexion;
        vColor.rgb*=mix(vec3(.64,.87,.72),vec3(1.49,1.19,.96),.52+.48*swath);
        vColor.rgb+=vec3(.33,.23,.07)*flexion;
      `:''}
      ${tree?`
        float branch=phase+flex.y;
        float moving=flex.x*(.33+.67*pulse)*${needles?'min(1.,.18+6.7*length(position.xz))':'1.'};
        float rustle=sin(windTime*7.8+branch+dot(position.xz,vec2(38.,51.)));
        float flutter=sin(2.38*phase+flex.y+position.y*13.);
        sway+=moving*(.38*flutter+.14*rustle+.54*wave);
        bounce=moving*(.26*flutter+.13*rustle-.17*wave);
      `:''}
      vec2 dir=vec2(.92,.39)*sway;
      vec2 axis=normalize(instanceMatrix[0].xz);
      transformed+=vec3(dot(dir,axis),bounce,dot(dir,vec2(-axis.y,axis.x)))*${strength.toFixed(4)};
    #endif
  `
  function apply(shader){
    shader.uniforms.windTime=clock
    shader.vertexShader='uniform float windTime;\n'+(tree?'attribute vec2 flex;\n':'')+
      shader.vertexShader.replace('#include <begin_vertex>',vertex)
  }
  material.customProgramCacheKey=()=>'alpine-wind-'+strength+'-'+tree
  material.onBeforeCompile=shader=>{
    apply(shader)
    if(meadow)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.27,.23,.15);
      #include <opaque_fragment>`)
    if(tree)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Soft transmission keeps the backs of sunlit leaves from going black.
      outgoingLight+=diffuseColor.rgb*(.18+.26*max(0.,-normal.y));
      #include <opaque_fragment>`)
  }
  if(material.map){
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:material.map,alphaTest:material.alphaTest,side:T.DoubleSide})
    depth.onBeforeCompile=apply
    depth.customProgramCacheKey=material.customProgramCacheKey
    material.windDepth=depth
  }
  return material
}
