import {bakeCanopy,wearingCourse} from './verge.js?v=storm1'
import {trackingView} from './showcase.js?v=storm1'
import {railway,railCorridor} from './railway.js?v=storm1'
import {cirque} from './cirque.js?v=storm1'
import {mountainLight,frontGLSL} from './front.js?v=storm1'
import {duration as photoDuration,photoClock} from './photo.js?v=return1'
import {cloudVolume,mistGLSL} from './clouds.js'
import {wetPass} from './wet.js?v=storm1'
import {occupants} from './passenger.js?v=return1'
import {motorists} from './motorists.js'
import {flight} from "./flight.js"
import {horizonGLSL} from './horizon.js'
import {gallery} from './gallery.js?v=storm1'
import {entrance,exit,bay} from './route.js'
import {pass} from './pass.js?v=gallery1'
import {tireWake} from './wake.js'
import {interior,rearView} from './interior.js?v=sprint1'
import {optics} from "./optics.js?v=storm1"
import {sanctuary,plantBank,chapel} from './sanctuary.js'
import {lakeside} from "./lakeside.js?v=gallery1"
import {reflections} from './reflections.js?v=storm1'
import {alpineLake} from './lake.js?v=sprint1'
import {chalet} from './chalet.js'
import {geology} from './geology.js?v=alpine2'
import {forest} from './forest.js?v=gallery1'
import * as T from './three.module.min.js'
import {buildM4} from './m4.js?v=storm1'
import {curvature,snow,bank,heading,elevation,grade,clamp,lengthM} from './physics.js?v=sprint1'
const {sin,cos,abs,PI,max,min,floor}=Math
const points=[new T.Vector3()]
for(let i=1;i<=lengthM+700;i++){
  const h=heading(i-100.5)
  points.push(points[i-1].clone().add(new T.Vector3(sin(h),0,-cos(h))))
}
function point(s,x=0,y=0){
  const h=heading(s),i=floor(s)+100
  const p=points[i].clone().lerp(points[i+1],s-floor(s))
  return p.set(p.x+cos(h)*x,elevation(s)+x*bank(s)+y,p.z+sin(h)*x)
}
function meshData(vertices,uv,indices,colors){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
let seed=3612
function random(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  return seed/4294967296
}
export async function world(canvas){
  const mobile=matchMedia("(pointer: coarse)").matches
  const renderer=new T.WebGLRenderer({canvas,antialias:!mobile,powerPreference:'high-performance'})
  const camera=new T.PerspectiveCamera(48,1,.15,770)
  const scene=new T.Scene()
  const loader=new T.TextureLoader().setPath('/assets/alps/')
  const names=['lake.webp','car.webp','asphalt_02_diff_1k.jpg','asphalt_02_nor_gl_1k.jpg','grass_path_2_diff_1k.jpg','rock_face_03_diff_1k.jpg','rock_face_03_nor_gl_1k.jpg','rocky_terrain_02_diff_1k.jpg','rocky_terrain_02_nor_gl_1k.jpg','peaks.webp','snow_02_diff_1k.jpg','snow_02_nor_gl_1k.jpg','stone_wall_02_diff_1k.jpg','stone_wall_02_nor_gl_1k.jpg','walchen.webp']
  const [lake,rear,road,rn,grass,cliff,cn,stone,sn,peaks,powder,pn,wall,wn,arrival,people]=await Promise.all([...names.map(async name=>{
    const tex=await loader.loadAsync(name)
    if(!name.includes('nor_gl'))tex.colorSpace=T.SRGBColorSpace
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy())
    return tex
  }),occupants(loader)])
  for(const texture of [lake,arrival,peaks])texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping
  const noon=new T.Color(mobile?0xffedce:0xffd9a3),late=new T.Color(0xffc58e)
  const skyline=new T.ShaderMaterial({
    defines:{STEPS:mobile?5:9},
    uniforms:{front:{value:new T.Vector4(0,1,0,0)},direction:{value:new T.Vector3()},vapour:{value:cloudVolume()},seconds:{value:0},dusk:{value:0},lake:{value:lake},peaks:{value:peaks},framing:{value:new T.Vector4()}},
    vertexShader:`
      varying vec3 sight;
      void main(){
        sight=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      varying vec3 sight;
      uniform sampler2D lake,peaks;
      uniform vec3 direction;
      ${horizonGLSL}
      ${mistGLSL}
      ${mobile?'':frontGLSL}
      void main(){
        vec2 uv=horizonUV(sight);
        vec3 summer=texture2D(lake,uv).rgb;
        vec3 winter=texture2D(peaks,vec2(uv.x,uv.y-framing.x+.35)).rgb;
        // Blend into a zenith colour before the panorama runs out on tall displays.
        float level=uv.y+framing.w*(.35-framing.x);
        vec3 zenith=mix(vec3(.21,.33,.49),vec3(.065,.23,.49),smoothstep(.335,.408,framing.x));
        zenith=mix(zenith,vec3(.08,.24,.49),framing.w);
        gl_FragColor=vec4(mix(mix(summer,winter,framing.w),zenith,smoothstep(.911,1.,level)),1.);
        gl_FragColor.rgb=mountainClouds(gl_FragColor.rgb,uv,framing.w);
        ${mobile?'':`
        // Distant foothills scatter skylight. Retain the warmer upper snowfields.
        float height=normalize(sight).y;
        float valley=1.-smoothstep(.012,.275,height);
        float toward=pow(max(dot(normalize(sight),direction),0.),6.);
        vec3 haze=mix(vec3(.386,.556,.724),vec3(.87,.59,.34),toward*(.46+.38*dusk));
        vec3 ridge=gl_FragColor.rgb;
        gl_FragColor.rgb=mix(ridge,haze,(.029+.148*valley+.08*toward)*(1.-smoothstep(.26,.45,height)));
        gl_FragColor.rgb=skyLight(gl_FragColor.rgb,normalize(sight),height,toward);
        `}
        #include <colorspace_fragment>
      }`,depthTest:false,depthWrite:false
  })
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),skyline)
  backdrop.frustumCulled=false
  backdrop.renderOrder=-50
  scene.add(backdrop)
  const env=lake.clone()
  env.mapping=T.EquirectangularReflectionMapping
  env.needsUpdate=true
  scene.environment=env
  scene.fog=new T.FogExp2(0x93afc3,.00425)
  const sun=new T.DirectionalLight(0xffedce,2.55)
  const fill=mobile?new T.HemisphereLight(0xfffaff,0x70767a,1.12):new T.HemisphereLight(0xb9d5f3,0x8c7957,1.38)
  scene.add(fill,sun,sun.target)
  const lightFront=mobile?null:mountainLight(scene,skyline.uniforms,fill,sun)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  sun.castShadow=true
  const shadowSize=mobile?1024:3072
  const radius=mobile?35:62
  sun.shadow.mapSize.set(shadowSize,shadowSize)
  Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:1,far:mobile?155:285})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.025
  sun.shadow.bias=mobile?-.00023:-.00013
  // Quantize the shadow origin in the light plane to prevent crawling edges.
  const sunlight=new T.Vector3(-53,45,21),texel=2*radius/shadowSize
  const across=new T.Vector3().crossVectors(sun.up,sunlight).normalize()
  const vertical=new T.Vector3().crossVectors(sunlight,across).normalize()
  // Roadside world geometry is built once and culled by 80 m sectors.
  const car=buildM4(scene,rear,skyline.uniforms,people,point,!mobile)
  const chassis=scene.children.at(-1)
  function solid(color,props={}){
    return new T.MeshStandardMaterial({color,side:T.DoubleSide,...props})
  }
  const masonry=solid(mobile?0xb4b4af:0xe2dfd6,{map:wall,normalMap:wn})
  if(!mobile){
    // Carry the same mineral wash across sector boundaries. Use the physical
    // station and height so weep holes and wet streaks stay aligned on bends.
    masonry.onBeforeCompile=shader=>{
      shader.uniforms.aggregate={value:stone}
      shader.fragmentShader='uniform sampler2D aggregate;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float station=vMapUv.x*3.;
        float height=vMapUv.y*3.+1.14;
        vec3 grit=texture2D(aggregate,vec2(station*.116,height*.25)).rgb;
        float patina=texture2D(aggregate,vec2(station*.041,height*.064)).g;
        float wet=smoothstep(.115,.37,patina+grit.g*.37+.12*sin(.47*station));
        float joint=abs(mod(station+8.,16.)-8.);
        float jointLight=smoothstep(.016,.044,joint);
        float channel=mod(station,4.)-2.;
        float ooze=exp(-abs(channel+.09*grit.r)*9.)*(1.-smoothstep(.46,.6,height));
        float hole=length(vec2(channel,height-.55));
        vec3 granite=diffuseColor.rgb*vec3(1.5,1.76,1.98)+.34*grit;
        granite*=.75+2.*diffuseColor.r;
        float moss=smoothstep(2.75,3.64,height+grit.r*1.54-.45*wet);
        granite=mix(granite,vec3(.12,.151,.045)*(.34+3.*grit.g),moss);
        granite*=mix(.42,1.,jointLight)*(.67+.33*smoothstep(.0,.6,height));
        granite*=1.-.4*wet-.29*ooze;
        granite+=vec3(.14)*(1.-smoothstep(.078,.095,hole));
        diffuseColor.rgb=granite*mix(.045,1.,smoothstep(.054,.062,hole));
      `)
    }
  }
  const ice=solid(0xcbd8e8,{map:powder,normalMap:pn,normalScale:new T.Vector2(.4,.4)})
  const packed=solid(0x919fae,{map:powder,normalMap:rn,roughness:.6})
  const tar=solid(0xafb1b5,{map:road,normalMap:rn,normalScale:new T.Vector2(.29,.29),roughness:.84})
  const verge=solid(0xb5baba,{map:stone,normalMap:sn})
  const meadow=solid(0x839953,{map:grass})
  const rock=solid(0x999fa7,{map:cliff,normalMap:cn})
  // Vary grain and tyre wear along the route, including the transition to packed snow.
  const toChassis=new T.Matrix4(),lamps=new T.Vector2()
  tar.onBeforeCompile=shader=>{
      if(!mobile){
        shader.uniforms.chassisSpace={value:toChassis}
        shader.uniforms.beams={value:lamps}
        shader.fragmentShader='uniform mat4 chassisSpace; uniform vec2 beams;\n'+shader.fragmentShader
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 uvRoad=vMapUv;
        vec3 fine=texture2D(map,uvRoad*vec2(2.72,2.13)+.25).rgb;
        float tracks=smoothstep(.026,.11,abs(abs(abs(uvRoad.x)-.232)-.101));
        float tint=.91+tracks*.13+.047*sin(uvRoad.y*1.83+uvRoad.x*2.);
        float station=uvRoad.y*8.+(fine.r-.18)*10.;
        float damp=smoothstep(1610.,1840.,station)-smoothstep(2480.,2710.,station);
        diffuseColor.rgb=(diffuseColor.rgb*.68+fine*.32*diffuse)*tint;
        ${mobile?'':`
        float route=uvRoad.y*8.;
        float shelter=smoothstep(${entrance-3}.,${entrance+7}.,route)*(1.-smoothstep(${exit-7}.,${exit+3}.,route));
        damp*=1.-.91*shelter;
        vec3 weather=texture2D(map,vec2(uvRoad.x*.73,uvRoad.y*.157)).rgb;
        ${wearingCourse}
        float grit=smoothstep(.413,.519,abs(uvRoad.x)+.032*(fine.g-.16));
        diffuseColor.rgb*=vec3(1.12,1.085,1.01)*(.92+.76*weather.g);
        diffuseColor.rgb+=grit*vec3(.082,.066,.04)*(.64+2.4*fine.r);
        `}
        diffuseColor.rgb*=mix(vec3(1.),vec3(.416,.444,.51),damp);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.44+.09*tracks,damp);
      `).replace('#include <opaque_fragment>',`
        ${mobile?'':`
        vec3 roadWorld=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 localRoad=(chassisSpace*vec4(roadWorld,1.)).xyz;
        float forward=-localRoad.z-2.24;
        float beamWidth=1.25+.139*max(0.,forward);
        float sideDistance=(abs(localRoad.x)-.71)/beamWidth;
        float beam=exp(-1.75*sideDistance*sideDistance);
        float reach=26.+3.*smoothstep(-.2,1.6,localRoad.x);
        float cone=beam*smoothstep(0.,4.8,forward)*(1.-smoothstep(9.,reach,forward));
        outgoingLight+=vec3(.138,.178,.218)*beams.x*cone*(.42+fine.r*3.3);
        float back=localRoad.z-2.36;
        float trail=exp(-14.*pow(abs(abs(localRoad.x)-.65),2.)-.91*abs(back));
        outgoingLight+=vec3(.31,.009,.004)*trail*beams.y*(.22+1.9*weather.g)*smoothstep(.0,.28,back);
        float lampDist=mod(route,${bay}.)-${bay*.5}.;
        vec2 spill=vec2(uvRoad.x*8.+2.88,lampDist);
        outgoingLight*=1.-shelter*(.49-.32*smoothstep(-3.,4.,spill.x-2.88));
        outgoingLight+=shelter*vec3(.065,.092,.128)*smoothstep(-2.,4.,uvRoad.x*8.)*(1.-smoothstep(1.65,3.96,abs(lampDist+.34*uvRoad.x)));
        outgoingLight+=shelter*vec3(.087,.045,.014)*exp(-.163*dot(spill,spill));
        `}
        #include <opaque_fragment>
      `)
  }
  const updateWet=wetPass(renderer,scene,chassis,camera,tar,mobile,backdrop,point)
  // Let local terrain height and surface grain expose grass through the snowline.
  // The edge vertices are shared geometrically with the gravel, even on banks.
  const snowline=meadow.clone()
  snowline.onBeforeCompile=shader=>{
    shader.uniforms.cover={value:powder}
    shader.vertexShader='varying float altitude;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      altitude=position.y;
    `)
    shader.fragmentShader='varying float altitude; uniform sampler2D cover;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 snowColor=texture2D(cover,vMapUv*1.33).rgb;
      ${mobile?'':`
      // Broad hay patches and grit around the shoulder use independent scales.
      vec2 groundUV=vMapUv;
      vec3 field=texture2D(map,mat2(.8,.6,-.6,.8)*groundUV*.24).rgb;
      float sunward=smoothstep(.05,.27,field.g+.048*sin(groundUV.y*1.4));
      vec3 straw=mix(vec3(.78,1.,.86),vec3(1.69,1.48,.72),sunward);
      diffuseColor.rgb=mix(diffuseColor.rgb,field*diffuse,.22)*straw;
      float verge=1.-smoothstep(4.43,5.14,abs(groundUV.x)*7.-field.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.g*vec3(1.1,1.,.78),verge*.87);
      `}
      float drift=sin(vMapUv.y*1.88+sin(vMapUv.x*2.1))+.49*sin(vMapUv.x*4.15+vMapUv.y*5.);
      float line=altitude+2.8*drift+5.*(snowColor.g-.65)-14.*diffuseColor.g;
      float factor=smoothstep(109.,121.,line);
      diffuseColor.rgb=mix(diffuseColor.rgb,snowColor*vec3(.79,.86,.95),factor);
    `)
  }
  const bluff=rock.clone()
  const snowyRock=rock.clone()
  snowyRock.vertexColors=true
  const paint=solid(0xece9df),steel=solid(0x949597,{metalness:.64,roughness:.42,flatShading:true})
  const bolt=new T.CylinderGeometry(.026,.026,.018,7)
  bolt.rotateZ(Math.PI/2)
  const marker=solid(0xe2dec8,{roughness:.8})
  const stripe=solid(0xefe9d9,{map:road,roughness:.94})
  stripe.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 fleck=texture2D(map,vMapUv*vec2(1.,.32)).rgb;
      float wear=smoothstep(.021,.091,fleck.r);
      diffuseColor.rgb*=.27+.66*wear;
    `)
  }
  const black=solid(0x171819)
  const {treeShapes,leaves,frost,trunk,wood,tuft,grassMaterial,broadleaf,shrub,wildflower,animate}=forest(!mobile)
  const species=treeShapes.length/2
  const capture=reflections(renderer,scene,chassis,mobile,skyline.uniforms,treeShapes)
  const cube=new T.BoxGeometry()
  const formations=geology(rock,ice,snowyRock,mobile?null:stone)
  const houses=[chalet(0),chalet(1),chalet(2)]
  const chunks=[]
  const ridge=s=>clamp((elevation(s)-4)/28,0,1)
  const chevron=solid(0xe02b19)
  const barrier=solid(0xc6c8ca,{map:wall,normalMap:wn,normalScale:new T.Vector2(.35,.35)})
  const signPost=solid(0x6b7072)
  function ground(s,x){
    const d=abs(x)-4.35
    if(d<=0)return 0
    const m=x>0?ridge(s)*(1-snow(s)):1
    const noise=.44*sin(s*.31+x*.72)+.31*cos(x*2.5-s*.09)+.28*sin(s*.88)
    return snow(s)*clamp((d-.1)*1.04,0,1)*(.84+.22*sin(s*.72))+min(1,(d-.1)/3)*(.05+noise*.4)+max(0,d-1.7)*((.14+.09*sin(s/25)+ridge(s)*.43)*m-.54*(1-m))
  }
  // Break the exposed side of the pass into talus ledges with snow pockets.
  function flank(s,x){
    const out=clamp((x-7)/24,0,1)*snow(s)
    return out*(2.2*sin(s*.14+x*.21)+1.4*cos(.26*s)+3.8*sin(.052*s-.1*x)
        +.54*sin(s*.72-x*.61)-out*4.5)
  }
  const profile=mobile?[4.45,5,5.8,6.6,8,9,11,14,18,25,31]:[4.45,5,5.8,6.6,7.3,8,9,10,11,12,13,14,16,18,20,22,25,28,31]
  function chunk(start){
    const root=new T.Group()
    const end=start+80
    const winter=snow(start+40)>.48
    const upland=ridge(start+40)>.5
    const retainingWall=upland&&sin(start/178)>.015
    const village=!winter&&!upland&&(sin((start+35)/46)>.42||start>=lengthM-120||start===0)
    const yard=(s,x)=>village&&abs(s-start-35)<9&&x< -6&&x> -23
    const batches=new Map()
    // Continue the shelf to the waterline. Widen out in world X only, so
    // neighboring profile rows do not cross at tight switchbacks.
    for(const side of [-1,1]){
      const pos=[],uv=[],indices=[]
      for(let s=start;s<=end;s++){
        const edge=point(s,side*31,ground(s,side*31)+flank(s,side*31)-.026)
        for(let i=0;i<=6;i++){
          const t=i/6
          const noise=sin(.189*s+i)+sin(s*.045+i*.31)+.27*sin(s*.81)
          const depth=max(11,edge.y+12)
          const y=edge.y-t*depth+sin(t*PI)*noise*3.27
          const k=pos.length/3
          pos.push(edge.x+side*t*(48+10*noise),y,edge.z+sin(t*PI)*noise*2.25)
          uv.push(s/13,y/14)
          if(s>start&&i)indices.push(k-8,k-7,k,k-8,k,k-1)
        }
      }
      root.add(new T.Mesh(meshData(pos,uv,indices),bluff))
    }
    function item(geo,material,p,w,h,d,rot=0,tilt=0){
      // Position-based variation keeps the route RNG and mobile planting intact.
      if(!mobile){
        if(!p)return // reserved railway cutting, after consuming the usual planting seed
        const seed=sin(p.x*15.83+p.z*7.61)*15731.51
        const sample=seed-floor(seed)
        if(material===leaves||material===frost){
          const grove=sin(p.z*.077+p.x*.12)
          if(sample<.48)geo=treeShapes[3+(grove>.45?0:grove<-.45?1:2)]
          const width=.78+.48*sample
          w*=width
          d*=1.02+.19*cos(p.z*.77)
        }else if(material===broadleaf.material){
          w*=.73+sample*.63
          d*=1+.23*sin(p.z)
          h*=1+.21*cos(p.x)
        }
      }
      const key=geo.id+'-'+material.id
      if(!batches.has(key))batches.set(key,{geo,material,mats:[]})
      const q=new T.Quaternion().setFromEuler(new T.Euler(0,rot,tilt,'YXZ'))
      batches.get(key).mats.push(new T.Matrix4().compose(p,q,new T.Vector3(w,h,d)))
    }
    function strip(profile,m,repeat,terrain=false,vertical=false){
      const pos=[],uv=[],idx=[],n=profile.length
      for(let s=start;s<=end;s++){
        for(let i=0;i<n;i++){
          const [x,y]=profile[i]
          const k=pos.length/3
          let yLocal=y
          if(m===packed&&y>0)yLocal=y*snow(s)
          if(m===ice&&abs(x)<=6.4&&!vertical)yLocal=y*snow(s)
          pos.push(...point(s,x,yLocal+(terrain?ground(s,x)+flank(s,x):0)).toArray())
          if(vertical)uv.push(s/repeat,(y+x*.24)/repeat)
          else uv.push(x/repeat,s/repeat)
          if(s>start&&i)idx.push(k-n-1,k-n,k,k-n-1,k,k-1)
        }
      }
      const geo=meshData(pos,uv,idx)
      if(vertical){
        // Smooth the joins between wall panels along the road.
        const normals=geo.getAttribute('normal')
        for(let i=0;i<n;i++){
          const first=i,last=normals.count-n+i
          for(const [k,ref] of [[first,first+n],[last,last-n]]){
            normals.setXYZ(k,normals.getX(ref),normals.getY(ref),normals.getZ(ref))
          }
        }
      }
      const mesh=new T.Mesh(geo,m)
      mesh.receiveShadow=true
      if(!mobile&&(m===masonry||m===barrier))mesh.layers.enable(3)
      mesh.userData.solidBarrier=m===steel||m===barrier||m===masonry
      root.add(mesh)
    }
    const signStation=lengthM-6
    if(start<=signStation&&signStation<end){
      const label=document.createElement('canvas')
      label.width=1024
      label.height=384
      const g=label.getContext('2d')
      g.fillStyle='#ffc635'
      g.fillRect(0,0,1024,384)
      g.strokeStyle=g.fillStyle='#141619'
      g.lineWidth=16
      g.strokeRect(19,19,986,346)
      g.textAlign='center'
      g.font='bold 141px Arial'
      g.fillText('Walchensee',512,186,880)
      g.font='68px Arial'
      g.fillText('Gemeinde Kochel a. See',512,298)
      const map=new T.CanvasTexture(label)
      map.colorSpace=T.SRGBColorSpace
      const board=new T.Mesh(new T.BoxGeometry(2.55,.96,.065),solid(0xffffff,{map}))
      board.position.copy(point(signStation,5.97,2.03))
      board.rotation.y=-heading(signStation)-.13
      board.castShadow=true
      root.add(board)
      for(const x of [5.13,6.81])item(cube,steel,point(signStation,x,.89),.081,2.67,.081)
    }
    strip([[-4,0],[4,0]],tar,8)
    if(snow(start+40)>.05){
      for(const side of [-1,1]){
        strip([[3.84*side,.006],[4.07*side,.035],[4.45*side,.17]],packed,4)
        strip([[4.45*side,.17],[4.78*side,.46],[5.26*side,.74],[5.88*side,.77],[6.4*side,-.04]],ice,4)
      }
    }
    if(retainingWall){
      strip([[-4.68,-.28],[-4.76,1.67],[-5.39,3.62],[-5.85,3.68],[-6.27,0]],masonry,3,false,true)
      strip([[-5.24,3.52],[-5.24,3.74],[-5.9,3.74]],winter?ice:verge,3,false,true)
    }
    for(const side of [-1,1]){
      strip([[4*side,0],[4.45*side,-.026]],winter?packed:verge,3)
      strip(profile.map(x=>[side*x,-.026]),snowline,7,true)
      strip([[3.67*side,.009],[3.788*side,.009]],stripe,4)
      if(winter&&side===1){
        strip([[4.5,0],[4.53,.86],[4.89,.91],[5.05,0]],barrier,2,false,true)
        strip([[4.51,.856],[4.53,.94],[4.9,.97]],ice,2)
      }else if(side===1||!winter&&ridge(start)>.25){
        strip([[4.83,.47],[4.74,.54],[4.8,.6],[4.74,.67],[4.8,.76],[4.89,.76]].map(([x,y])=>[x*side,y]),steel,1)
        for(let j=0;j<25;j++){
          const s=start+j*3.2
          item(cube,steel,point(s,side*4.87,.31),.11,.86,.115,-heading(s))
          item(bolt,steel,point(s,side*4.785,.597),1,1,1,-heading(s))
          if(j%4===0)item(cube,marker,point(s,side*4.717,.609),.045,.091,.104,-heading(s))
        }
      }
      for(let s=start;s<end;s+=10){
        if(Math.abs(curvature(s))>.014&&side*curvature(s)<0){
          const phi=-heading(s),dir=-side
          const base=point(s,4.44*side)
          const mark=(l,y,z,w,h,d,r=0)=>item(cube,l,base.clone().add(new T.Vector3(0,y,z).applyAxisAngle(new T.Vector3(0,1,0),phi)),w,h,d,phi,r)
          mark(signPost,.87,0,.065,1.84,.065)
          mark(paint,1.59,0,.79,.78,.07)
          for(const up of [-1,1])mark(chevron,1.59+.146*up,.05,.48,.177,.04,-dir*up*.81)
        }
      }
      for(let s=start;s<end;s+=20){
        if(!mobile&&snow(s)>.62&&(s<entrance-3||s>exit+3)){
          const at=side*4.94
          item(cube,signPost,point(s,at,1.36),.048,2.94,.048)
          for(let j=0;j<3;j++)item(cube,chevron,point(s,at,1.74+j*.41),.061,.26,.061)
        }
        const x=4.45*side
        item(cube,paint,point(s,x,.48),.12,1,.1,-heading(s))
        item(cube,black,point(s,x,.77),.125,.264,.106,-heading(s))
        item(cube,paint,point(s,x,.77),.055,.132,.112,-heading(s))
      }
    }
    for(let s=start+2;s<end;s+=10){
      const pos=point(s,0,.013)
      const q=new T.Quaternion().setFromEuler(new T.Euler(Math.atan(grade(s)),-heading(s),bank(s),'YXZ'))
      const k=cube.id+'-'+paint.id
      batches.get(k).mats.push(new T.Matrix4().compose(pos,q,new T.Vector3(.132,.007,3.9)))
    }
    if(!winter)for(let j=0;j<266;j++){
      const s=start+random()*80
      const x=(j%2?-1:1)*(4.49+random()**2*1.83)
      const r=.52+random()*.88
      const strip=mobile?1:.48+.71*clamp((abs(x)-4.54)*1.45,0,1)
      item(tuft,grassMaterial,point(s,x,ground(s,x)-.054),r,r*.93*strip*max(.03,1-1.46*snow(s)),r,random()*PI)
    }
    if(!winter&&!mobile){
      // Follow the grade, leaving gravel at the paint and an open strip at water level.
      const before=seed
      for(let i=0;i<230;i++){
        const s=start+random()*80,x=(i%2?1:-1)*(5.06+random()*3.2)
        if(yard(s,x)||x<0&&retainingWall)continue
        const r=(.73+.51*random())*(1+.26*sin(.33*s+x))
        item(tuft,grassMaterial,point(s,x,ground(s,x)-.064),r,r*(1-snow(s)),r,random()*PI*2)
      }
      seed=before
    }
    if(!winter){
      for(let i=0;i<68;i++){
        const s=start+80*random()
        const plant=i%3?wildflower:shrub
        const x=(i%2||upland?-1:1)*(plant===shrub?5.54+random()*2.9:4.56+random()*.86)
        const size=plant===shrub?.55+random()**2*1.09:.25+random()*.29
        item(plant.geometry,plant.material,point(s,x,ground(s,x)-.05),size,size,size,random()*PI*2)
      }
    }
    for(let j=0;j<59;j++){
      const s=start+random()*80
      const side=j%3===0&&(ridge(s)>.52||s>636&&s<800||s>3440&&s<3580)?1:-1
      const x=side*(7.35+random()**1.5*22)
      const height=min(7+random()*14,(abs(x)-4.7)*5.35)
      if(yard(s,x)||abs(x)<14&&sin(s/46)>.58)continue
      if(winter&&(side===1||j%4!==1))continue
      const offset=!mobile&&s>entrance-5&&s<exit+5&&x<0&&x>-12?x-7:x
      const p=!mobile&&railCorridor(s,x)?null:point(s,offset,ground(s,offset)-.4)
      if(!winter&&j%4===0&&abs(x)>8.7){
        const size=6+random()*5
        item(broadleaf.geometry,broadleaf.material,p,size,size,size,random()*6)
        continue
      }
      const type=floor(random()*3)
      if(!mobile&&!winter&&type===1&&abs(x)>9&&sin(s*.063+x*.37)>.22){
        const size=min(14,height*.78)
        item(broadleaf.geometry,broadleaf.material,p,size,size,size,random()*6)
        continue
      }
      item(trunk,wood,p,height,height,height)
      item(treeShapes[type],winter?frost:leaves,p,height,height,height,random()*6)
    }
    if(winter){
      const original=seed
      for(let j=0;j<48;j++){
        const s=start+80*random(),x=10+random()*21
        const y=point(s,x,ground(s,x)+flank(s,x))
        const r=1+random()**2*6
        if(j%3!==1){
          const offset=x>25?5:0
          y.x+=offset
          y.y-=r*.42+offset*.89
          item(formations[j%6],snowyRock,y,r*1.44,r*(x>25?2:1.12),r*.91,random()*6,.14*random())
        }else{
          const height=3+random()*9
          y.y-=.36
          item(trunk,wood,y,height,height,height)
          item(treeShapes[j%3],frost,y,height,height,height,random()*6)
        }
      }
      seed=original
    }
    if(start>=560&&start<=960||start>=3200&&start<=3600){
      // Preserve the seeded sequence of the closer verge and forest.
      const original=seed
      for(let j=0;j<64;j++){
        const s=start+80*random(),x=22+random()*9
        const y=point(s,x,ground(s,x)-.55)
        if(y.y< -3.65)continue
        const site=!mobile&&railCorridor(s,x)?null:y
        const height=4+random()*10
        item(trunk,wood,site,height,height,height)
        item(treeShapes[j%3],leaves,site,height,height,height,random()*6)
      }
      seed=original
    }
    if(start>=560&&start<=800||start>=3360&&start<=3600){
      for(let j=0;j<45;j++){
        const s=start+random()*80
        const x=7+random()*22
        const height=3.8+random()*9
        const p=point(s,x,ground(s,x)-.5)
        if(p.y< -3.3)continue
        item(trunk,wood,p,height,height,height)
        item(treeShapes[j%3],leaves,p,height,height,height,random()*6)
      }
    }
    // Regeneration in small groups along the forest edge. Preserve the
    // route seed so planting never moves the boulders or changes the road.
    const plantingSeed=seed
    for(let j=0;j<6;j++){
      const station=start+4+random()*72
      const side=j%2&&ridge(station)>.56&&!winter?1:-1
      if(yard(station,side*8)||sin(station/46)>.6)continue
      for(let k=0;k<4;k++){
        const s=station+random()*6-3,x=side*(5.75+random()*4.74)
        const height=(k===0?2.77:.65)+random()**2*2.65
        const p=point(s,x,ground(s,x)-.14)
        if(!winter&&k===0&&j%3===0){
          item(broadleaf.geometry,broadleaf.material,p,height,height,height,random()*6)
        }else if(k<2){
          item(trunk,wood,p,height,height,height)
          item(treeShapes[j%2],winter?frost:leaves,p,height,height,height,random()*6)
        }else if(!winter){
          item(shrub.geometry,shrub.material,p,height*.71,height*.46,height*.72,random()*6)
        }
      }
    }
    seed=plantingSeed
    for(let j=0;j<38;j++){
      const s=start+random()*80
      const big=ridge(s)>.38&&j%2===0
      const x=big?-13-random()*7:-(6+random()*9)
      if(yard(s,x))continue
      const r=big?5.4+random()*4.8:.3+random()*1.6
      const ry=r*(.7+random()),rx=min(abs(x)-5.7,r)
      const boulder=formations[floor(random()*formations.length)]
      let yaw=-heading(s)+(random()-.5)*.5,tilt=random()*.165
      let offset=x,height=ry
      if(!mobile){
        yaw+=.55*sin(s*.14)
        tilt+=.085*cos(s*.36)
        height*=1+.13*sin(s*.27)
        // Keep the rotated rock behind the masonry even on steep faces.
        const rotation=new T.Quaternion().setFromEuler(new T.Euler(0,yaw+heading(s),tilt,'YXZ'))
        const axis=new T.Vector3(1,0,0).applyQuaternion(rotation.invert())
        const vertices=boulder.attributes.position
        let reach=0
        for(let i=0;i<vertices.count;i++){
          reach=max(reach,rx*axis.x*vertices.getX(i)+height*axis.y*vertices.getY(i)+r*axis.z*vertices.getZ(i))
        }
        offset=min(x,-reach-(retainingWall?6.15:5.62))
      }
      if(!mobile&&railCorridor(s,offset)&&height>3)continue
      item(boulder,winter?snowyRock:rock,point(s,offset,ground(s,offset)-(mobile?.45:Math.max(.45,height*.23))),rx,height,r,yaw,tilt)
    }
    if(village){
      const s=start+35,x=-13.5
      const house=houses[Math.abs(start/80)%houses.length].clone()
      house.position.copy(point(s,x,ground(s,x)-.81))
      house.rotation.y=-heading(s)+.27
      root.add(house)
    }
    for(const {geo,material,mats} of batches.values()){
      const mesh=new T.InstancedMesh(geo,material,mats.length)
      mats.forEach((m,i)=>mesh.setMatrixAt(i,m))
      if(!mobile&&(material===leaves||material===frost||material===broadleaf.material||material===shrub.material)){
        const tint=new T.Color()
        mats.forEach(({elements:e},i)=>{
          const warmth=sin(e[12]*.93+e[14]*.23)
          const light=1+.27*cos(e[14]*.43+e[12])
          const shift=material===frost?.08:.32
          tint.setRGB(1+shift*warmth,1+.33*shift*warmth,1-shift*warmth).multiplyScalar(light)
          mesh.setColorAt(i,tint)
        })
      }
      mesh.castShadow=mesh.receiveShadow=true
      if(material===frost||material===wood||(!mobile&&material===snowyRock))mesh.layers.enable(3)
      if(material.windDepth)mesh.customDepthMaterial=material.windDepth
      root.add(mesh)
    }
    scene.add(root)
    return {start,root}
  }
  for(let s=-80;s<lengthM+500;s+=80)chunks.push(chunk(s))
  if(!mobile){
    bakeCanopy(chunks,snowline,wood,broadleaf.material,rock,snowyRock)
    // Feather the light-space boundary on bends and fade distant receivers
    // before the next sector or its full-detail trees enter the shadow pass.
    const softShadow=T.ShaderChunk.shadowmap_pars_fragment.replace('return shadow;',`
      vec2 edge=abs(shadowCoord.xy-.5);
      float border=smoothstep(.36,.495,max(edge.x,edge.y));
      float distanceFade=smoothstep(72.,108.,length(vViewPosition));
      return mix(shadow,1.,max(border,distanceFade));`)
    const receivers=new Set()
    for(const {root} of chunks)for(const mesh of root.children){
      const m=mesh.material
      if(mesh.receiveShadow&&(m.isMeshStandardMaterial||m.isMeshLambertMaterial))receivers.add(m)
    }
    for(const material of receivers){
      const compile=material.onBeforeCompile,key=material.customProgramCacheKey()
      material.customProgramCacheKey=()=>key+'-soft-shadow'
      material.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer)
        shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',softShadow)
      }
    }
  }
  const mirror=rearView(renderer,scene,chassis,chunks,mobile)
  let cabin
  const traffic=motorists(scene,point,skyline.uniforms)
  const fly=flight(scene,point)
  const updateRail=mobile?null:railway(scene,point,wall,wn)
  const updateGallery=mobile?null:gallery(scene,point,wall,powder)
  const updatePass=pass(scene,point,mobile)
  const ridgeView=mobile?null:cirque(scene,skyline.uniforms,cliff,powder)
  let waterTime=0
  const island=mobile?null:sanctuary(scene,point,heading,stone,grass)
  if(island)plantBank(island,{treeShapes,leaves,wood,trunk,broadleaf,shrub,tuft,grassMaterial,rock,formations})
  if(island)chapel(island,stone)
  const wakes=mobile?[]:Array.from({length:3},()=>new T.Vector4())
  const updateBoats=lakeside(scene,point,heading,island)
  const finishFrame=optics(renderer,scene,camera,mobile,sun,skyline.uniforms)
  const updateLake=alpineLake(renderer,scene,skyline.uniforms,mobile,point,island,wakes)
  // Rubber laid down during a slide follows the banked road, never the camera.
  const marks=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    color:0x141317,transparent:true,opacity:.43,depthWrite:false,side:T.DoubleSide
  }),300)
  marks.count=0
  marks.frustumCulled=false
  scene.add(marks)
  const wake=tireWake(scene,mobile)
  let cursor=0,lastMark=null,previousStation=0
  function tracks(a){
    if(a.s<previousStation){marks.count=cursor=0;lastMark=null}
    previousStation=a.s
    const tires=[-.839,.839].map(x=>point(a.s-1.43*cos(a.angle)-x*sin(a.angle),a.x+x*cos(a.angle)-1.43*sin(a.angle),.019))
    wake(a,tires)
    if(a.slip<.34||a.v<3){lastMark=null;return}
    if(lastMark&&Math.abs(a.s-lastMark.s)<.19)return
    if(lastMark)tires.forEach((v,i)=>{
      const start=lastMark.tires[i],delta=v.clone().sub(start)
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(Math.atan2(delta.y,Math.hypot(delta.x,delta.z)),-Math.atan2(delta.x,-delta.z),bank(a.s),'YXZ'))
      rotation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-PI/2))
      const matrix=new T.Matrix4().compose(start.clone().lerp(v,.5),rotation,new T.Vector3(.218,delta.length()+.035,1))
      marks.setMatrixAt(cursor,matrix)
      cursor=(cursor+1)%300
      marks.count=min(300,marks.count+1)
      marks.instanceMatrix.needsUpdate=true
    })
    lastMark={s:a.s,tires}
  }
  let reveal=0,previousTime=0
  const motion=matchMedia("(prefers-reduced-motion: reduce)")
  let width,height,camYaw=0,camGrade=0,ratio=1,frameCost=16,frames=0
  function resize(){
    const cap=mobile?940000:width/height>2.05?2073600:2250000
    const budget=Math.sqrt(cap/(width*height))
    const scale=min(devicePixelRatio,budget,2)*ratio
    // Keep thin branches legible at normal desktop sizes without defeating
    // the pixel budget on large or high-density monitors.
    const floorScale=min(.70,budget*.665,devicePixelRatio)
    renderer.setDrawingBufferSize(width,height,mobile?scale:max(floorScale,scale))
  }
  function render(a,dt,hood=false,finish=null){
    if(width!==innerWidth||height!==innerHeight){
      width=innerWidth
      height=innerHeight
      resize()
      camera.aspect=width/height
    }
    if(dt>0){
      frameCost+=(dt*1000-frameCost)*.055
      // Avoid reallocating every render target as phone frame times fluctuate.
      const slow=frameCost>(mobile?34:22)
      if(++frames>=(mobile?(slow?60:240):(slow?32:85))){
        const next=mobile
          ? clamp(ratio+(slow?-.15:frameCost<19?.15:0),.7,1)
          : clamp(ratio+(slow?-.1:frameCost<17.5?.05:0),.665,1)
        if(next!==ratio){ratio=next;resize()}
        frames=0
      }
    }
    // Keep scenery, shadows, culling and motion blur at the camera station.
    // Only the M4 and its wheels move away from the line.
    if(finish){
      if(!finish.origin){
        finish.origin={position:camera.position.clone(),rotation:camera.quaternion.clone(),fov:camera.fov}
        if(finish.exterior){
          finish.origin.position.copy(point(lengthM-9,finish.car.x,2.1))
          finish.origin.rotation.setFromEuler(new T.Euler(-.079,-heading(lengthM),0,'YXZ'))
          finish.origin.fov=width<height?62:46
        }
      }
      const h=heading(a.s)
      car(a,point(a.s,a.x,.018),h,Math.atan(grade(a.s)),bank(a.s),0)
      a={...a,s:lengthM,x:1.86,v:0,side:0}
    }
    const s=a.s,h=heading(s),tilt=Math.atan(grade(s)),roll=bank(s)
    const p=point(s,a.x,.018)
    const vibration=Math.min(1,a.v/22)*(.00083+.0025*clamp((abs(a.x)-3.05)*1.6,0,1))
    const heave=vibration*(sin(s*1.7)+.43*sin(s*3.47)+.6*cos(s*.99))
    animate(dt)
    tracks(a)
    if(!finish)car(a,p,h,tilt,roll,hood)
    const inside=hood===2
    const body=chassis.children[0]
    if(!cabin)cabin=interior(body,mirror.texture)
    cabin(a,dt,inside)
    for(const {start,root} of chunks){
      root.visible=start<s+(mobile?300:390)&&start+80>s-(a.rig==='nose'?305:24)
      if(root.visible)for(const mesh of root.children){
        if(mesh.isInstancedMesh&&(mesh.material===leaves||mesh.material===frost)){
          const i=treeShapes.indexOf(mesh.geometry)%species
          mesh.geometry=treeShapes[i+(start-s>(mobile?48:145)?species:0)]
        }
        if(mesh.material===grassMaterial||mesh.material===wildflower.material)mesh.visible=start-s<(mobile?39:67)
        if(mesh.material===rock||mesh.material===snowyRock)mesh.visible=start-s<240
        if(mesh.material===shrub.material)mesh.visible=start-s<150
        mesh.castShadow=(mesh.isInstancedMesh||mesh.userData.solidBarrier)&&mesh.material!==grassMaterial&&start-s<(mobile?66:145)
      }
    }
    const tall=width/height<1.1
    const follow=1-Math.exp(-dt*8.2)
    // Follow body yaw, with a small velocity component during deliberate slides.
    const ideal=h+a.angle*(.88-.31*a.lock)+(a.sliding?.51:.11)*Math.atan2(a.side,max(4,a.v))
    if(!dt||a.time<.1){camYaw=ideal;camGrade=tilt}
    camYaw+=(ideal-camYaw)*(a.directSteer?1-Math.exp(-dt*20):follow)
    camGrade+=(tilt-camGrade)*follow
    // Pivot from the rear quarter into the chase position as the car rolls.
    if(a.boarding!=null)reveal=1
    else if(a.time<previousTime||a.time===0)reveal=0
    else if(a.v>.1||a.s>0||hood||motion.matches||reveal>0)reveal=Math.min(1,reveal+dt*1.4)
    previousTime=a.time
    const showcase=(!dt||motion.matches||a.s>8?0:1-reveal*reveal*(3-2*reveal))*(tall?.67:1)*Math.max(0,1-a.time/6)**2
    const boomYaw=camYaw+.48*showcase
    const radius=(tall?10.5:8.82)-2.04*showcase
    camera.position.copy(p).add(new T.Vector3(-sin(boomYaw)*radius,(tall?2.5:2.03)-radius*camGrade-.68*showcase,cos(boomYaw)*radius))
    // Restrict the chase boom to the open corridor at the inside of hairpins.
    const behind=s-radius*cos(boomYaw-h)
    const center=point(behind)
    const right=new T.Vector3(cos(heading(behind)),0,sin(heading(behind)))
    const lateral=camera.position.clone().sub(center).dot(right)
    camera.position.addScaledVector(right,clamp(lateral,-3.82,3.82)-lateral)
    const lookYaw=Math.atan2(p.x-camera.position.x,camera.position.z-p.z)
    camera.rotation.set(camGrade-(tall?.16:.065),-lookYaw,roll*.23,'YXZ')
    camera.fov=(tall?59:44)+min(a.v*.11,6)
    if(inside){
      body.updateWorldMatrix(true,false)
      const lateral=clamp(a.ay*.0017,-.017,.017)
      camera.position.set(-.391-lateral,1.202+a.pitch*.29+heave,.268+a.ax*.0015).applyMatrix4(body.matrixWorld)
      body.getWorldQuaternion(camera.quaternion)
      camera.rotateY(-clamp(a.yaw*.115,-.09,.09))
      camera.rotateX((tall?-.143:-.176)+.22*heave)
      camera.rotateZ(-a.roll*.55)
      camera.fov=tall?81:65
    }else if(hood){
      const euler=new T.Euler(tilt,-h-a.angle,roll,'YXZ')
      camera.position.copy(p).add(new T.Vector3(0,1.3,-.87).applyEuler(euler))
      camera.rotation.copy(euler)
      camera.rotateX(-.09+a.pitch*.5+.27*heave)
      camera.fov=tall?75:54+min(a.v*.13,7)
    }
    if(finish){
      const {origin,car,reduced}=finish
      // Travel-based easing keeps the lens behind even a crawling car.
      const line=point(lengthM,1.86,1.65)
      const distance=car.s-lengthM
      const remaining=(1-min(1,distance/(3*origin.position.distanceTo(line))))**3
      camera.position.copy(line).lerp(origin.position,remaining)
      camera.rotation.set(-.033,-heading(lengthM),0,'YXZ')
      camera.quaternion.slerp(origin.rotation,remaining)
      const target=reduced?origin.fov:tall?53:36
      camera.fov=target+(origin.fov-target)*remaining
    }
    if(a.boarding!=null){
      const t=a.boarding,blend=T.MathUtils.smoothstep(t,.79,1)
      const chase=camera.position.clone(),rotation=camera.quaternion.clone(),fov=camera.fov
      const front=t<-.316
      const az=front?h+PI+.25+.16*t:h+.21-.36*t
      const r=front?7.35-.82*t:5.42+.63*Math.max(0,t)
      camera.position.copy(p).add(new T.Vector3(-sin(az)*r,front?1.34:1.77+1.06*Math.max(0,t),cos(az)*r))
      if(front)camera.lookAt(p.x+sin(h)*2,p.y+.91,p.z-cos(h)*2)
      else camera.lookAt(p.x,p.y+.91,p.z)
      camera.fov=Math.max(front?25:28,2*Math.atan((front?.392:.51)/camera.aspect)*180/PI)
      // Begin on the couple and widen to the full car as they break the pose.
      const close=1-T.MathUtils.smoothstep(t,-.92,-.53)
      if(front){
        camera.position.lerp(point(s+4.57,a.x+.55,1.61),close)
        camera.lookAt(point(s+2+.94*close,a.x+.13*close,.928+(tall?.37:.61)*close))
        camera.fov=T.MathUtils.lerp(camera.fov,Math.max(21.5,2*Math.atan((tall?.33:.357)/camera.aspect)*180/PI),close)
      }
      const photo=photoClock(a)
      if(photo>0&&photo<photoDuration+1.65){
        const move=T.MathUtils.smoothstep(photo,.72,2.53)*(1-T.MathUtils.smoothstep(photo,photoDuration,photoDuration+1.65))
        const handoff=T.MathUtils.smoothstep(photo,0,.53)*(1-T.MathUtils.smoothstep(photo,.74,1.67))
        camera.position.lerp(point(s+5.28,a.x+.27,1.54),handoff)
        camera.position.lerp(point(s+6.54,a.x-.20,1.65),move)
        const target=point(s+2+.94*close,a.x+.13*close,.928+(tall?.37:.61)*close)
        target.lerp(point(s+3.16,a.x+.075,1.405),handoff)
        target.lerp(point(s+3.41,a.x-(tall?.475:.215),1.175),move)
        camera.lookAt(target)
        camera.fov=T.MathUtils.lerp(camera.fov,Math.max(24,2*Math.atan(.34/camera.aspect)*180/PI),handoff)
        camera.fov=T.MathUtils.lerp(camera.fov,Math.max(36,2*Math.atan((tall?.54:.46)/camera.aspect)*180/PI),move)
      }
      // Cut to the handset for the second portrait, looking past his hands.
      if(photo>=3.28&&photo<4.18){
        camera.position.copy(point(s+4.18,a.x-.51,1.55))
        camera.lookAt(point(s+2.93,a.x+.20,tall?.943:1.284))
        camera.fov=tall?75:49
      }
      camera.position.lerp(chase,blend)
      camera.quaternion.slerp(rotation,blend)
      camera.fov+=(fov-camera.fov)*blend
    }
    if(a.wreck!=null){
      const t=a.wreck
      const reaction=T.MathUtils.smoothstep(t,1.35,4.23)
      const az=h-a.wreckSide*(.59+.103*Math.min(t,1.35))*(1-.79*reaction)
      const r=(tall?9:8.28)-reaction*(tall?1.15:1.72)
      const shake=motion.matches?0:.084*Math.exp(-Math.abs(t-.23)*6)
      camera.position.copy(p).add(new T.Vector3(-sin(az)*r,1.65+.58*min(1,t)-.72*reaction+shake*sin(66*t),-cos(az)*r))
      const space=point(s+cos(az)*r)
      const across=new T.Vector3(cos(h),0,sin(h))
      const lateral=camera.position.clone().sub(space).dot(across)
      camera.position.addScaledVector(across,clamp(lateral,-4,4)-lateral)
      camera.lookAt(p.x,p.y+1.13+shake*cos(53*t),p.z-.34)
      camera.fov=clamp(2*Math.atan(.54/camera.aspect)*180/PI,37,94)
      const settle=T.MathUtils.smoothstep(t,6.04,6.96)
      camera.rotateY(tall?0:.193*settle)
      camera.rotateX(tall?-.21*settle:0)
    }
    if(a.rig)trackingView(camera,point,a)
    camera.updateProjectionMatrix()
    const high=clamp((elevation(s)-12)/75,0,1)
    // Both lake views are fully hidden by the high pass at the swap.
    const returning=s>2230
    skyline.uniforms.lake.value=returning?arrival:lake
    skyline.uniforms.framing.value.set(returning?.335:.412,clamp(p.x*.00006,-.026,.026),-.00033*p.y,high)
    const evening=T.MathUtils.smoothstep(s,2650,3730)
    sun.color.copy(noon).lerp(late,evening)
    sunlight.set(-48,21-6*evening,-49-8*evening)
    if(!mobile){
      sunlight.y=Math.hypot(sunlight.x,sunlight.z)*Math.tan((18-6*evening)*PI/180)
      sunlight.setLength(148)
      skyline.uniforms.direction.value.copy(sunlight).normalize()
    }
    across.crossVectors(sun.up,sunlight).normalize()
    vertical.crossVectors(sunlight,across).normalize()
    sun.intensity=(mobile?2.5:3)-.66*snow(s)+.29*evening
    scene.fog.density=mobile?.00155+high*.00010:.00235-high*.00035
    if(lightFront){
      lightFront(s,high,evening)
      const weather=skyline.uniforms.front.value
      chassis.updateMatrix()
      toChassis.copy(chassis.matrix).invert()
      lamps.set(Math.max(weather.w,.44*weather.x,.14*evening),(.007+.176*snow(s)*(1-.95*weather.w))*(a.brake>.12?4:1))
    }
    sun.target.position.copy(point(s+(mobile?18:29)))
    for(const axis of [across,vertical]){
      const projected=sun.target.position.dot(axis)
      sun.target.position.addScaledVector(axis,Math.round(projected/texel)*texel-projected)
    }
    sun.position.copy(sun.target.position).add(sunlight)
    traffic(a,hood)
    fly(a)
    updateRail?.(a)
    updateGallery?.(s)
    updatePass(a,camera)
    ridgeView?.(s)
    waterTime+=dt
    skyline.uniforms.seconds.value=waterTime
    skyline.uniforms.dusk.value=evening
    if(island)island.visible=s<500
    updateBoats(s,waterTime,camera,wakes)
    updateLake(camera,p,waterTime,frameCost)
    // Stagger the two auxiliary cameras on the pass. Avoid submitting
    // mirror, paint capture and planar reflection in the same frame.
    const mirrorDrawn=inside&&mirror.update(a,h,tilt,roll)
    if(mobile||!mirrorDrawn||!snow(s)||frameCost>32)capture(a,h,hood,frameCost)
    updateWet(s,snow(s),inside)
    finishFrame(a,dt,hood,frameCost)
  }
  return render
}
