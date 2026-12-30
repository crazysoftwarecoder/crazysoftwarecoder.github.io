import * as T from './three.module.min.js'

// Height and breadth of each bedding plane, from the buried foot to the crown.
// Adjacent planes of very different widths cut the shadow lines between slabs.
const formations=[
  [[-1,.81],[-.74,1],[-.33,.96],[-.24,.81],[-.2,.93],[.17,.91],[.24,.74],[.29,.83],[.64,.76],[.78,.62],[.86,.37]],
  [[-1,.91],[-.6,1],[-.31,.91],[.02,.84],[.12,.68],[.17,.75],[.55,.62],[.83,.42],[.98,.17]],
  [[-1,.6],[-.71,.91],[-.38,1],[.04,.99],[.52,.87],[.69,.64],[.85,.33]],
  [[-1,.89],[-.67,1],[-.48,.96],[-.39,.78],[-.35,.92],[.14,.86],[.21,.62],[.26,.68],[.73,.58],[.9,.42]],
  [[-1,.83],[-.69,.89],[-.46,1],[-.09,.95],[.04,.72],[.14,.77],[.5,.62],[.62,.4],[.93,.19]],
  [[-1,.82],[-.55,.99],[-.25,1],[-.1,.89],[.16,.91],[.57,.91],[.64,.77],[.69,.85],[.82,.7],[.88,.38]]
]

function formation(planes,index){
  let seed=9137+2311*index
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const V=T.Vector3, nodes=[],faces=[]
  const sides=[7,6,9,5,7,6][index]
  const tilt=[.17,-.13,.06,-.22,.26,-.05][index]
  const shift=[-.09,.39,-.04,-.21,-.36,.09][index]
  const spin=rand()*3
  const outline=Array.from({length:sides},(_,i)=>{
    const a=spin+(i+rand()*.39)*2*Math.PI/sides
    const r=.83+.28*rand()
    return new V(r*Math.cos(a),0,r*Math.sin(a))
  })
  // Angular joints cut across several strata. Preserve their positions across
  // the stack so narrow recesses run vertically through the rock.
  const perimeter=[]
  outline.forEach((p,i)=>{
    const end=outline[(i+1)%sides]
    const t=.23+rand()*.41, depth=rand()<.66?.012:.08+rand()*.105
    perimeter.push(p,p.clone().lerp(end,t),p.clone().lerp(end,t+.09).multiplyScalar(1-depth),
      p.clone().lerp(end,t+.18).multiplyScalar(.94+rand()*.14))
  })
  // Chamfer projecting corners and add broken ledges between wide strata.
  // Insert extra rings only where long vertical faces would otherwise stretch.
  for(let i=0;i<perimeter.length;i+=4){
    const pt=perimeter[i]
    const mid=perimeter[(i+perimeter.length-1)%perimeter.length].clone().lerp(perimeter[i+1],.5)
    pt.lerp(mid,.23)
  }
  const layers=[]
  for(let i=0;i<planes.length;i++){
    const [y,r]=planes[i]
    if(i>0&&y-planes[i-1][0]>.36){
      const [lo,w]=planes[i-1]
      const t=.37+.26*rand()
      layers.push([lo+(y-lo)*t,w+(r-w)*t+rand()*.085-.025])
    }
    layers.push([y,r])
  }
  planes=layers
  const n=perimeter.length
  function node(p,shade){
    nodes.push({p,shade,adjacent:[]})
  }
  for(let j=0;j<planes.length;j++){
    const [y,r]=planes[j]
    const recess=j>0&&planes[j-1][1]>r&&planes[j+1]?.[1]>r
    const skew=.045*(rand()-.5)
    perimeter.forEach((pt,i)=>{
      const erosion=.038*Math.sin(7*pt.x+5*pt.z+4*y)+.042*Math.cos(10*pt.z-5*y+index)
      const base=pt.clone().multiplyScalar(r*(.947+rand()*.105+erosion))
      if(i%4===2){
        const neighbor=perimeter[i-1].clone().lerp(perimeter[i+1],.5)
        base.lerp(neighbor.multiplyScalar(r),.36+.31*Math.sin(i*.73+y*3.5))
      }
      // Interrupt long, uniform seams where adjacent layers fuse.
      if(recess){
        const fill=.5+.48*Math.cos(index*4+2*y+pt.z*4-pt.x*3)
        base.multiplyScalar(1+fill*.17)
        base.x+=.045*fill
      }
      base.x+=shift*y+skew
      base.z+=.12*y*Math.sin(index*3.6)
      base.y=y+tilt*base.z+.12*base.x+.032*(rand()-.5)+.038*Math.sin(i*1.57+index)+.093*Math.sin(pt.x*5+pt.z*6+index)+.035*Math.sin(pt.x*11+pt.z*4+y*3)
      node(base,(recess?.54:.96)*(i%4===2?.88:1)*(.9+rand()*.12))
    })
  }
  const top=n*(planes.length-1)
  const low=nodes.length,high=low+1
  node(new V(-shift,-1.01,0),.62)
  node(new V(shift,planes.at(-1)[0]+.062,.1*Math.sin(index*3.6)),1)
  // Round off exposed projections, leaving the narrow bedding cracks intact.
  for(let j=0;j<=top;j+=n){
    const ring=nodes.slice(j,j+n).map(o=>o.p.clone())
    for(let i=0;i<n;i++){
      const p=nodes[i+j].p
      const mid=ring[(i+1)%n].clone().lerp(ring[(i+n-1)%n],.5)
      p.lerp(mid,i%4===2?.12:.26)
      if(j===top)p.y+=.036*Math.cos(p.x*8+p.z*11)
    }
  }
  const box=new T.Box3().setFromPoints(nodes.map(o=>o.p))
  const center=box.getCenter(new V()),scale=box.getSize(new V()).multiplyScalar(.501)
  for(const {p} of nodes)p.sub(center).divide(scale)
  function face(a,b,c){
    const points=[a,b,c].map(i=>nodes[i])
    const normal=T.Triangle.getNormal(...points.map(o=>o.p),new V())
    for(const pt of points)pt.adjacent.push(normal)
    faces.push({points,normal})
  }
  for(let i=0;i<n;i++){
    const next=(i+1)%n
    face(low,i,next)
    face(high,top+next,top+i)
    for(let j=0;j<top;j+=n){
      const a=i+j,b=next+j
      if(rand()>.5){face(a,a+n,b);face(b,a+n,b+n)}
      else {face(a,a+n,b+n);face(a,b+n,b)}
    }
  }
  // Project each face along its dominant axis, avoiding pinched cap UVs.
  // Weld shading across shallow erosion facets and preserve fracture ridges.
  const positions=[],normals=[],uv=[],colors=[],catchment=[]
  for(const {points,normal} of faces){
    const x=Math.abs(normal.x),y=Math.abs(normal.y),z=Math.abs(normal.z)
    const density=1.12+index*.047
    for(const {p,shade,adjacent} of points){
      const smooth=new V()
      const average=new V()
      for(const other of adjacent){
        smooth.addScaledVector(other,Math.max(0,(other.dot(normal)-.22)*1.29))
        average.add(other)
      }
      catchment.push(...average.normalize().toArray())
      positions.push(...p.toArray())
      normals.push(...smooth.normalize().toArray())
      const u=x>y&&x>z?p.z:p.x
      const v=y>=x&&y>=z?p.z:p.y
      uv.push(u*density+.31*index,(v+.08*u)*density)
      colors.push(shade,shade,shade)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,array,width] of [['position',positions,3],['normal',normals,3],['uv',uv,2],['color',colors,3],['catchment',catchment,3]]){
    g.setAttribute(name,new T.Float32BufferAttribute(array,width))
  }
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

// Stone grain is measured in metres rather than scaled with each instance.
// On snowy slopes the unbroken average normal describes the bed where snow
// settles. Narrow seams and small crags can then protrude through the surface.
function limestone(material,snow,stone){
  if(!material?.map)return
  material.vertexColors=true
  material.customProgramCacheKey=()=> 'limestone-'+!!snow+'-'+!!stone
  material.onBeforeCompile=shader=>{
    const varyings='varying vec3 vRock; varying vec3 vBed;\n'
    shader.vertexShader=varyings+'attribute vec3 catchment;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      mat4 rockModel=modelMatrix;
      #ifdef USE_INSTANCING
        rockModel*=instanceMatrix;
      #endif
      vRock=(rockModel*vec4(position,1.)).xyz;
      mat3 basis=mat3(rockModel);
      vec3 stretch=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
      vBed=normalize(basis*(catchment/stretch));
    `)
    // Sample scree over 53 m and 2.4 m patches alongside the 6.5 m rock.
    // All three layers cross instance boundaries in world coordinates.
    if(stone){
      shader.uniforms.scree={value:stone}
      shader.fragmentShader='uniform sampler2D scree;\n'+shader.fragmentShader
    }
    shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 bed=normalize(vBed);
      vec3 blend=pow(abs(bed),vec3(3.));
      blend/=max(.001,blend.x+blend.y+blend.z);
      vec3 p=vRock*.155;
      ${stone?`
        vec2 slope=vec2(vRock.z+.71*vRock.x,vRock.y+.18*vRock.x);
        vec3 macro=texture2D(scree,slope*.019).rgb;
        float fault=sin(.061*slope.x+.094*slope.y)+.54*cos(.31*slope.y-.143*slope.x);
        p+=.18*macro+.105*vec3(fault,.52*fault,-fault);
      `:''}
      p.y+=.12*p.x-.22*p.z;
      float seam=abs(fract(.81*p.y+.26*sin(1.7*p.z+1.9*p.x)+.09*sin(4.*p.y))-.5);
      vec3 grain=texture2D(map,p.zy).rgb*blend.x+
                 texture2D(map,p.xz).rgb*blend.y+
                 texture2D(map,p.xy).rgb*blend.z;
      float chip=texture2D(map,p.xz*1.94+p.y*vec2(.33,1.79)).r;
      float rough=clamp((chip-.25)*1.8,-.28,.32);
      ${stone?`
        vec3 flakes=texture2D(scree,mat2(.8,.6,-.6,.8)*slope*.41).rgb;
        float band=smoothstep(-.58,.72,fault+(macro.g-.23)*2.4);
        float layer=sin(slope.y*2.19+.64*slope.x+fault*2.+rough*2.3);
        grain=mix(grain,flakes,.11+.28*band);
        vec3 mineral=mix(vec3(.92,1.05,1.25),vec3(1.76,1.43,1.08),band);
        diffuseColor.rgb*=mineral*(1.12+.23*layer+.69*macro.g);
      `:''}
      vec3 grey=vec3(dot(grain,vec3(.3,.55,.15)));
      float fissure=1.-smoothstep(.008,.027,seam+rough*.096);
      diffuseColor.rgb*=mix(grain,grey,.69)*vec3(1.4,1.46,1.54)*(1.+rough-.33*fissure);
    `)
    if(snow){
      shader.uniforms.cover={value:snow}
      shader.fragmentShader='uniform sampler2D cover;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 side=inverseTransformDirection(normal,viewMatrix);
        float ledge=mix(bed.y,side.y,.24);
        float drift=.074*sin(p.x*9.+p.z*2.)+.073*sin(p.z*12.+p.y*8.);
        ${stone?'drift+=.24*(macro.g-.19)+.095*layer+.075*fault;':''}
        float coverAmount=smoothstep(.145,.55,ledge+drift+rough*.6-.14*fissure);
        vec3 powder=texture2D(cover,p.xz*1.32+p.y*.54).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,powder*vec3(.78,.86,.98),coverAmount);
        vec3 overhang=normalize(bed+vec3(0.,.29,0.));
        normal=normalize(mix(normal,mat3(viewMatrix)*overhang,.83*coverAmount));
      `)
    }
  }
}

export function geology(rock,ice,snowyRock,stone){
  if(rock!==ice)limestone(rock,null,stone)
  if(snowyRock&&snowyRock!==ice)limestone(snowyRock,ice?.map,stone)
  return formations.map(formation)
}
