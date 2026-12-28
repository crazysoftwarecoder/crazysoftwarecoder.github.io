import * as T from './three.module.min.js'

// Use the garment islands on the passenger's UV atlas to retain the
// original seams and folds while changing the fabric response.
export function wardrobe([body,head,hair],skull,origin){
  body.roughness=.61
  body.onBeforeCompile=shader=>{
    shader.vertexShader='varying float height;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      height=position.y;
    `)
    shader.fragmentShader='varying float height;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 uv=vMapUv;
      vec3 c=diffuseColor.rgb;
      float cloth=1.-smoothstep(.055,.17,c.r-c.b);
      if(height<.431){
        diffuseColor.rgb=c*vec3(.044,.029,.024);
      }else if(abs(uv.x-.5)<.181){
        vec3 silk=vec3(.93,.025,.046)*(.13+1.24*dot(c,vec3(.3,.52,.18)));
        diffuseColor.rgb=mix(c,silk,cloth);
      }else if(uv.y<.475&&uv.y>.325){
        diffuseColor.rgb=c*vec3(.18,.24,.32);

      }`)
  }
  head.roughness=.63
  head.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 lip=(vMapUv-vec2(.499,.594))/vec2(.051,.021);
      float stain=1.-smoothstep(.48,1.1,length(lip));
      diffuseColor.rgb*=mix(vec3(1.11,1.055,1.02),vec3(.89,.17,.29),stain);
      vec2 blush=(abs(vMapUv-vec2(.5,.657))-vec2(.095,0.))/vec2(.057,.041);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.12,.91,.94),1.-smoothstep(.1,1.,length(blush)));
    `)
  }
  hair.roughness=.46
  hair.emissive.setHex(0x251904)
  hair.color.setRGB(1.26,1.21,1.08)
  // Mount the frames on the head bone, in its original bind coordinates.
  const shades=new T.Group()
  skull.add(shades)
  shades.position.set(0,1.614,-.064).sub(origin)
  const gold=new T.MeshStandardMaterial({color:0xebba70,metalness:.72,roughness:.27})
  const lens=new T.MeshStandardMaterial({color:0x432a25,roughness:.18,metalness:.19,envMapIntensity:1.1,transparent:true,opacity:.84,side:T.DoubleSide})
  function tube(points,radius,closed=false){
    const curve=new T.CatmullRomCurve3(points,closed)
    shades.add(new T.Mesh(new T.TubeGeometry(curve,closed?36:10,radius,6,closed),gold))
  }
  const point=(x,y,z)=>new T.Vector3(x,y,z)
  for(const side of [-1,1]){
    const outline=[]
    const vertices=[],indices=[]
    const at=(x,y)=>point(side*x,y,-.008+.019*(x/.072)**2)
    vertices.push(...at(.038,0).toArray())
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,x=Math.cos(a),y=Math.sin(a)
      const p=at(.038+.031*x*(1+.17*y),.023*y+.006*x+.004*y*y)
      outline.push(p)
      vertices.push(...p.toArray())
      indices.push(0,i+1,(i+1)%32+1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    shades.add(new T.Mesh(geo,lens))
    tube(outline,.0023,true)
    tube([outline[1],point(side*.077,.01,.032),point(side*.081,.003,.093)],.0025)
  }
  tube([point(-.009,.004,-.008),point(0,.008,-.01),point(.009,.004,-.008)],.0018)
}
