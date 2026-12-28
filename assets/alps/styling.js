import {surfaceDetail} from './portrait.js'
// Use undeformed body coordinates for the swimsuit piping. This keeps the
// edges attached as the hips turn and the knees bend over the door sill.
export function wardrobe([body,head,hair]){
  // Skin moisture is anchored to the mesh, independent of camera motion.
  const moisture=`
    float humidity(vec2 p){
      vec2 cell=floor(p);
      vec2 offset=fract(sin(vec2(dot(cell,vec2(37.,17.)),dot(cell,vec2(91.,53.))))*351.42);
      vec2 uv=fract(p)-.23-.54*offset;
      float bead=1.-smoothstep(.035,.136,length(uv*vec2(1.28,.88)));
      return bead*smoothstep(.43,.87,offset.x)*(1.-smoothstep(.22,.86,fwidth(p.y)));
    }
  `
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
    shader.fragmentShader=surfaceDetail+moisture+'varying vec3 bindPoint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 c=diffuseColor.rgb;
      vec3 skin=vec3(.587,.264,.15);
      float exposed=0.;
      float y=bindPoint.y,x=abs(bindPoint.x);
      float grain=dot(c,vec3(.299,.587,.114));
      vec3 white=vec3(.96,.976,1.)*(.84+.25*grain);
      if(y<.112){
        c*=vec3(.68,.54,.4);
      }else if(y<1.045 && x<.215){
        // High-cut white one-piece with a narrow back strap, wider front,
        // and continuous opaque coverage between the leg openings.
        float rear=smoothstep(.015,.105,bindPoint.z);
        float rise=smoothstep(.765,1.045,y);
        float front=.018+.051*smoothstep(.804,.942,y)+.089*rise*rise*rise;
        float strap=.011+.01*(1.-smoothstep(.78,.847,y))+.16*pow(rise,9.);
        float edge=mix(front,strap,rear)-x;
        float highHip=1.025-.038*smoothstep(.075,.195,x);
        float aa=clamp(fwidth(edge),.001,.005);
        float panel=smoothstep(-aa,aa,edge)*smoothstep(.789,.805,y);
        float fabric=max(panel,smoothstep(highHip-.002,highHip+.002,y));
        float crease=y-.783-.045*pow(abs(x-.091)/.094,2.);
        float shade=rear*(1.-smoothstep(.135,.19,x))*exp(-abs(crease+.003)*87.);
        float fold=rear*smoothstep(.79,.865,y)*(1.-smoothstep(.94,1.02,y))*exp(-x*62.);
        exposed=1.-fabric;
        c=mix(skin*(.96+.08*grain),white,fabric);
        c*=1.-.38*shade-.26*fold;
      }else if(x<.209){
        float fabric=1.-smoothstep(.065,.174,c.r-c.b);
        // Keep the scoop edge continuous across the overlapping neckline meshes.
        if(y>1.19 && y<1.43 && bindPoint.z<.0 && x<.116){
          float edge=1.258+.076*pow(x/.11,1.72);
          float rim=smoothstep(edge-.0015,edge+.0015,y);
          float blend=(1.-smoothstep(.072,.115,x))*(1.-smoothstep(1.395,1.43,y));
          float shade=exp(-pow(x/.016,2.))*(1.-smoothstep(1.26,1.326,y));
          vec3 neckline=skin*(.98+.08*grain)*(1.-.42*shade);
          c=mix(c,neckline,blend*rim);
          fabric=mix(fabric,1.-rim,blend);
        }
        exposed=1.-fabric;
        c=mix(c,white,fabric);
      }else{
        exposed=1.;
        // Keep knuckle shading while matching the hands to the forearms.
        float hands=smoothstep(.48,.54,x);
        c=mix(c,skin*(.58+.87*grain),hands*.78);
      }
      vec2 region=vec2(bindPoint.x+.52*bindPoint.z,y);
      float dew=humidity(region*76.);
      float film=.5+.25*sin(y*47.+x*14.)+.25*cos(x*59.-bindPoint.z*19.);
      diffuseColor.rgb=c*mix(vec3(1.),vec3(1.06,.975,.94)+.085*dew,exposed);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.41-.124*film-.115*dew,exposed);
    `).replace('#include <opaque_fragment>',`
      float weave=fibre(vMapUv*.48);
      outgoingLight*=1.+mix(.11*weave,.08*pores(vMapUv*.51),exposed);
      outgoingLight+=warmEdge(normal,normalize(vViewPosition))*mix(.55,.32,exposed);
      float collar=smoothstep(1.27,1.395,bindPoint.y);
      outgoingLight+=exposed*c*mix(vec3(.19,.145,.12),vec3(.07,.05,.035),collar);
      float grazing=1.-max(0.,dot(normal,normalize(vViewPosition)));
      outgoingLight+=vec3(1.,.82,.65)*exposed*pow(grazing,3.)*(.035+.065*film+.065*dew);
      float joinSkin=smoothstep(1.32,1.368,bindPoint.y)*(1.-smoothstep(.07,.106,abs(bindPoint.x)));
      outgoingLight=mix(outgoingLight,collarLight(normal),joinSkin*exposed);
      #include <opaque_fragment>
    `)
  }
  head.roughness=.42
  head.onBeforeCompile=shader=>{
    shader.vertexShader='varying float smile; varying float neck;\n'+shader.vertexShader.replace('#include <morphtarget_vertex>',`
      #include <morphtarget_vertex>
      neck=(1.-smoothstep(1.388,1.41,position.y))*(1.-smoothstep(.07,.106,abs(position.x)));
      smile=clamp(morphTargetInfluences[1],0.,1.);
    `)
    shader.fragmentShader=moisture+'varying float smile; varying float neck;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 lip=(vMapUv-vec2(.499,.583))/vec2(.055,.022);
      float stain=1.-smoothstep(.5,1.06,length(lip));
      diffuseColor.rgb*=mix(vec3(1.02,1.01,1.),vec3(1.04,.92,.97),stain);
      // Follow the pose morph so the smile relaxes after the photo.
      float x=abs(lip.x);
      float y=lip.y-.28*x*x;
      float open=smile*.25*max(0.,1.-x*x*1.3);
      float mouth=(1.-smoothstep(open,open+.08,abs(y)))*smoothstep(.02,.12,open);
      float edge=smoothstep(-.29,-.19,y+.045*cos(27.*x));
      float enamel=(.91+.09*cos(25.*x))*edge*(1.-smoothstep(.23,.36,y))*(1.-smoothstep(.42,.88,x));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.112,.028,.022),vec3(.54,.505,.47),enamel),mouth);
      vec2 blush=(abs(vMapUv-vec2(.5,.657))-vec2(.095,0.))/vec2(.066,.047);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.025,.975,.98),1.-smoothstep(.1,1.,length(blush)));
      vec2 brow=(abs(vMapUv-vec2(.5,.757))-vec2(.071,0.))/vec2(.05,.019);
      diffuseColor.rgb*=1.-.06*(1.-smoothstep(.55,1.,length(brow)));
      float dew=humidity(vMapUv*47.);
      diffuseColor.rgb*=1.+.052*dew;

    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor-=.095*dew+.06*smoothstep(.55,.78,vMapUv.y);
    `)
  }
  hair.roughness=.47
  hair.emissive.setHex(0x100702)
  hair.color.setRGB(.68,.52,.41)
}
