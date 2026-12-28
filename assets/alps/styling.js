// Use undeformed body coordinates for the swimsuit piping. This keeps the
// edges attached as the hips turn and the knees bend over the door sill.
export function wardrobe([body,head,hair]){
  body.roughness=.68
  body.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 bindPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      // Recess the lower edge of each leg opening before the hip bones rotate.
      float across=(abs(position.x)-.091)/.094;
      float hem=.783+.045*across*across;
      float crease=smoothstep(.038,.117,position.z)*(1.-smoothstep(.14,.195,abs(position.x)));
      transformed.z-=.009*crease*exp(-pow(abs(position.y-hem)/.025,2.));
      bindPoint=position;
      // Shape the center-back seam before the pose and stride morphs.
      float gather=smoothstep(.105,.175,position.z)*smoothstep(.8,.865,position.y)
        *(1.-smoothstep(.925,1.014,position.y));
      transformed.z-=.023*gather*exp(-abs(position.x)*66.);
    `).replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      // Blend normals across the old waistband without flattening the fold.
      float join=smoothstep(.865,.934,position.y)*(1.-smoothstep(.95,1.02,position.y))
        *smoothstep(.07,.16,position.z);
      vec3 panel=vec3(position.x*4.5-sign(position.x)*.56*exp(-abs(position.x)*48.),
        (position.y-.899)*7.,1.);
      objectNormal=normalize(mix(objectNormal,normalize(panel),join));
      // Bridge the old garment cuffs in bind space, before skinning.
      float upper=smoothstep(.68,.755,position.y)*(1.-smoothstep(.79,.85,position.y));
      float lower=smoothstep(.355,.42,position.y)*(1.-smoothstep(.444,.49,position.y));
      vec2 axis=mix(vec2(.107,.044),vec2(.096,.023),upper);
      vec3 radial=vec3((abs(position.x)-axis.x)*sign(position.x),-.008,.79*(position.z-axis.y));
      objectNormal=normalize(mix(objectNormal,normalize(radial),max(upper,lower)));
    `)
    shader.fragmentShader='varying vec3 bindPoint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 c=diffuseColor.rgb;
      vec3 skin=vec3(.61,.316,.188);
      float y=bindPoint.y,x=abs(bindPoint.x);
      float grain=dot(c,vec3(.299,.587,.114));
      vec3 white=vec3(.96,.976,1.)*(.84+.25*grain);
      if(y<.112){
        c*=vec3(.68,.54,.4);
      }else if(y<.955){
        float seam=.786+.125*smoothstep(.022,.181,x)-.04*smoothstep(.02,.113,bindPoint.z);
        float rear=smoothstep(.015,.094,bindPoint.z);
        float across=(x-.091)/.094;
        float hem=.783+.045*across*across;
        seam=mix(seam,hem,rear);
        float edge=y-seam;
        float crease=rear*(1.-smoothstep(.135,.19,x));
        float shade=exp(-abs(edge+.003)*95.)*crease;
        c=mix(skin*(.98+.045*grain),white,smoothstep(-.002,.002,edge));
        c*=1.-.45*shade;
      }else if(x<.209){
        float fabric=1.-smoothstep(.065,.174,c.r-c.b);
        // Keep the scoop edge continuous across the overlapping neckline meshes.
        if(y>1.19 && y<1.38 && bindPoint.z<-.047 && x<.116){
          float edge=1.258+.076*pow(x/.11,1.72);
          float rim=smoothstep(edge-.0015,edge+.0015,y);
          float blend=(1.-smoothstep(.072,.115,x))*(1.-smoothstep(1.327,1.378,y));
          float shade=exp(-pow(x/.016,2.))*(1.-smoothstep(1.26,1.326,y));
          vec3 neckline=skin*(.98+.08*grain)*(1.-.42*shade);
          c=mix(c,neckline,blend*rim);
          fabric=mix(fabric,1.-rim,blend);
        }
        c=mix(c,white,fabric);
      }
      if(bindPoint.z>.07 && y>.77 && y<1.02){
        float back=smoothstep(.07,.14,bindPoint.z)*smoothstep(.84,.895,y)
          *(1.-smoothstep(.925,1.02,y));
        float width=clamp(abs(dFdx(bindPoint.x))*.62,.0035,.008);
        float stitch=1.-smoothstep(.001,.001+width,x);
        float fold=exp(-x*75.);
        float edge=1.-smoothstep(.0,.004,abs(x-.007));
        c=mix(c,vec3(.94,.955,.98),back*.62);
        c*=1.+back*(.07*edge-.43*fold-.28*stitch);
      }
      diffuseColor.rgb=c;
    `)
  }
  head.roughness=.58
  head.onBeforeCompile=shader=>{
    shader.vertexShader='varying float smile;\n'+shader.vertexShader.replace('#include <morphtarget_vertex>',`
      #include <morphtarget_vertex>
      smile=clamp(morphTargetInfluences[1],0.,1.);
    `)
    shader.fragmentShader='varying float smile;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 lip=(vMapUv-vec2(.499,.594))/vec2(.055,.022);
      float stain=1.-smoothstep(.5,1.06,length(lip));
      diffuseColor.rgb*=mix(vec3(1.12,1.035,.98),vec3(1.09,.45,.43),stain);
      // Follow the pose morph so the smile relaxes after the photo.
      float x=abs(lip.x);
      float y=lip.y-.28*x*x;
      float open=smile*.43*max(0.,1.-x*x*1.3);
      float mouth=(1.-smoothstep(open,open+.08,abs(y)))*smoothstep(.02,.12,open);
      float edge=smoothstep(-.29,-.19,y+.045*cos(27.*x));
      float enamel=edge*(1.-smoothstep(.23,.36,y))*(1.-smoothstep(.42,.88,x));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.112,.028,.022),vec3(1.,.965,.91),enamel),mouth);
      vec2 blush=(abs(vMapUv-vec2(.5,.657))-vec2(.095,0.))/vec2(.066,.047);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.14,.89,.88),1.-smoothstep(.1,1.,length(blush)));
      vec2 brow=(abs(vMapUv-vec2(.5,.757))-vec2(.071,0.))/vec2(.05,.019);
      diffuseColor.rgb*=1.-.27*(1.-smoothstep(.55,1.,length(brow)));
    `)
  }
  hair.roughness=.47
  hair.emissive.setHex(0x241605)
  hair.color.setRGB(1.32,1.17,.98)
}
