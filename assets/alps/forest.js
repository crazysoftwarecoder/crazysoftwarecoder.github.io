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
    const colors=['#26411d','#435f2a','#5e773a','#7c9543','#afbe68']
    const ice=['#677e88','#90a9b6','#b4ccdf','#dfecf5','#f7fbff']
    for(let i=0;i<29;i++){
      const t=i/29,side=i%2?1:-1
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
            cover?3.8:1.91,palette[shade+(rnd()>.63?1:0)])
        }
      }
    }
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

function spruce(variant,far){
  const rnd=generator(8604+variant)
  const position=[],color=[],uv=[],indices=[]
  const base=[.25,.26,.339][variant]
  const spread=[.163,.137,.186][variant]
  const layers=19
  for(let i=0;i<layers;i++){
    const f=i/(layers-1),h=base+(1-(1-f)**1.32)*(.986-base)
    const width=spread*(1-.958*f)**.97
    const count=8-(i>13?2:0)
    const tilt=i*2.4+rnd()*.48
    for(let j=0;j<count;j++){
      const theta=tilt+2*PI*(j+rnd()*.51)/count
      const x=cos(theta),z=sin(theta)
      const len=width*(.78+.48*rnd())
      const rise=h+(.5-rnd())*.062*(1-f)
      const drop=.72-.56*f+.27*rnd()
      const curl=.15+.22*rnd()
      const lit=.72+.46*rnd()+.19*f
      // Distant trees retain the same branch positions as their near counterparts.
      if(far&&i%2&&i<15)continue
      const cuts=far?1:3
      for(let k=0;k<=cuts;k++){
        const t=k/cuts
        const sweep=.014+.44*len*(.6+.4*sin(t*PI))
        const y=rise+len*(curl*t*t-drop*t)+f**6*t*.014
        const shade=lit*(.31+.97*t)*(.92+.23*sin(theta*6+8*t))
        for(let side=-1;side<=1;side++){
          const w=side*sweep*(1-.26*t)*(1-.53*f)*(far?1.28:1)
          const index=position.length/3
          position.push(x*t*len-z*w,y-Math.abs(w)*(1.1+.27*sin(theta*14)),z*t*len+x*w)
          uv.push(.5+side*(far?.35:.5),t)
          color.push(shade*.91,shade,shade*(variant===1?1.16:.93))
          if(k&&side>-1)indices.push(index-4,index-1,index,index-4,index,index-3)
        }
      }
    }
  }
  return geometry(position,color,uv,indices)
}

function verge(){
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
  return geometry(position,color,null,indices)
}

export function forest(){
  const treeShapes=Array.from({length:6},(_,i)=>spruce(i%3,i>=3))
  function foliage(winter){
    return new T.MeshLambertMaterial({
      map:needles(winter),alphaTest:.32,alphaToCoverage:true,
      side:T.DoubleSide,vertexColors:true
    })
  }
  const leaves=foliage(false),frost=foliage(true)
  const trunk=new T.CylinderGeometry(.002,.0145,.992,9)
  const bark=texture(ctx=>{
    const rnd=generator(304)
    ctx.fillStyle='#533d2d'
    ctx.fillRect(0,0,512,512)
    for(let i=0;i<5600;i++){
      ctx.fillStyle=rnd()>.47?'#b39c7c4a':'#130e0a66'
      ctx.fillRect(rnd()*512,rnd()*512,1+rnd()*10,3+rnd()*70)
    }
  })
  bark.wrapS=bark.wrapT=T.RepeatWrapping
  bark.repeat.set(1,4)
  const wood=new T.MeshLambertMaterial({map:bark})
  const tuft=verge()
  const grassMaterial=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const clock={value:0}
  wind(leaves,clock,.016)
  wind(frost,clock,.009)
  wind(grassMaterial,clock,.75)
  const leafTexture=canopy()
  function asset(kind,amount){
    const material=wind(new T.MeshLambertMaterial({
      side:T.DoubleSide,vertexColors:true,
      ...(kind==='wildflower'?{}:{map:leafTexture,alphaTest:.29,alphaToCoverage:true})
    }),clock,amount)
    return {geometry:plant(kind),material}
  }
  return {treeShapes,leaves,frost,trunk,wood,tuft,grassMaterial,
    animate(seconds){clock.value=seconds},
    broadleaf:asset('broadleaf',.024),
    shrub:asset('shrub',.071),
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
        ctx.quadraticCurveTo(.3*r,side*r*.58,r,0)
        ctx.fill()
      }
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
      const value=.49+rnd()*.43
      for(let j=0;j<22;j++){
        const k=j/22,angle=Math.atan2(dy,dx)+(j%2?1:-1)*(.33+.91*rnd())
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
  const position=[],color=[],indices=[],uv=[]
  function v(p,c,u=.5,t=.5){
    uv.push(u,t)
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
    const count=shrub?10:8
    for(let j=0;j<count;j++){
      const angle=j*2.4+rnd()*.6,dx=cos(angle),dz=sin(angle)
      const rise=(j+.5)/count*2-.85
      const reach=r*(.94+rnd()*.39)
      const radius=reach*Math.sqrt(Math.max(.1,1-rise*rise))
      const spread=reach*(.47+rnd()*.38)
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
  const bark=[.105,.071,.048],green=[.14,.25,.041]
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
    if(!shrub)twig([0,0,0],[.017,.79,0],.023,.009,bark)
    const count=shrub?7:15
    for(let i=0;i<count;i++){
      const f=i/count,a=i*2.4+rnd()*.52
      const d=(1-f*.83)*(shrub?.62:.245)*(.73+.35*rnd())
      const x=cos(a)*d,z=sin(a)*d,y=shrub?.31+.42*f:.47+.40*f
      twig([0,shrub?0:y-.25,0],[x,y,z],shrub?.027:.012,shrub?.009:.004,bark)
      lobe(x,y,z,(shrub?.37:.158)*(.79+rnd()*.39),tone(shrub?green:[.105,.203,.035],.57+.58*f+.28*rnd()))
    }
  }
  const shape=geometry(position,color,flower?null:uv,indices)
  shape.computeBoundingBox()
  const scale=1/(shape.boundingBox.max.y-shape.boundingBox.min.y)
  shape.translate(0,-shape.boundingBox.min.y,0)
  shape.scale(scale,scale,scale)
  return shape
}

// Phase follows world coordinates so nearby plants react to the same gust.
// Wind works in the instance's horizontal basis and leaves the roots anchored.
function wind(material,clock,strength){
  material.customProgramCacheKey=()=>'alpine-wind-'+strength
  material.onBeforeCompile=shader=>{
    shader.uniforms.windTime=clock
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 origin=instanceMatrix[3].xyz;
        float wave=windTime*1.78+dot(origin.xz,vec2(.21,.099));
        float tip=max(0.,position.y);
        float gust=.69*sin(wave+tip)+.31*sin(2.31*wave+position.x*11.);
        vec3 breeze=vec3(.91,0.,.4)*gust*tip*tip*${strength.toFixed(4)};
        transformed.xz+=vec2(dot(breeze,normalize(instanceMatrix[0].xyz)),
                             dot(breeze,normalize(instanceMatrix[2].xyz)));
      #endif
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
      vec3 needleColor=gl_FragColor.rgb;
      #include <fog_fragment>
      gl_FragColor.rgb=mix(gl_FragColor.rgb,needleColor,.36);
    `)
  }
  return material
}
