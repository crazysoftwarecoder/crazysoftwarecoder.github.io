import {surfaceDetail} from './portrait.js'
// Distances are measured in the unposed mesh so seams and hardware stay
// attached during the handoff, walk, and transition into the seat.
const tailoring=`
  float bandAt(float d,float w){
    float aa=max(.00055,fwidth(d)*.64);
    return 1.-smoothstep(w-aa,w+aa,abs(d));
  }
  vec3 indigo(vec3 p,float hem,float waist){
    float x=abs(p.x),y=p.y;
    float back=smoothstep(.012,.085,p.z);
    float fly=x-.016;
    float belt=y-waist;
    float insideLeg=y-hem;
    float sideSeam=p.z-.025;
    float pocket=belt+.046+.048*smoothstep(.075,.167,x);
    float rear=max(abs(x-.099)-.057,abs(belt+.113+.018*smoothstep(.0,.057,abs(x-.099)))-.054);
    float seam=mix(max(-x+.074,pocket),rear,back);
    float stitch=bandAt(sideSeam,.0025)+bandAt(belt+.032,.0016);
    stitch+=mix(bandAt(fly,.0014)*smoothstep(-.139,-.104,belt),bandAt(x,.0035),back);
    stitch+=bandAt(seam,.0017)*smoothstep(.067,.084,x)*(1.-back)+bandAt(rear,.0017)*back;
    float cuff=1.-smoothstep(.035,.038,insideLeg);
    float wash=sin(76.*y+4.*sin(14.*p.x)+p.z*33.);
    float fold=sin(213.*y+3.*sin(p.z*33.+x*20.)+x*46.);
    float fade=smoothstep(.0,.074,x)*(1.-smoothstep(.13,.19,x));
    vec3 dye=mix(vec3(.021,.051,.105),vec3(.11,.191,.289),.21+.52*fade+.073*wash+.065*fold);
    dye*=1.-.22*smoothstep(-.034,-.031,belt);
    dye=mix(dye,vec3(.149,.236,.33)*(.9+.11*wash),cuff);
    dye*=1.-.44*bandAt(insideLeg-.038,.0027);
    dye*=1.-.49*min(stitch,1.);
    float loops=bandAt(x-.066,.006)*smoothstep(-.043,-.04,belt);
    dye=mix(dye,vec3(.062,.126,.221),loops);
    float thread=bandAt(belt+.026,.0008)+bandAt(belt+.006,.0008)+bandAt(insideLeg-.008,.001);
    thread+=bandAt(sideSeam-.005,.00085)+back*bandAt(rear+.005,.0012);
    dye+=vec3(.25,.134,.043)*min(thread,1.)*(.66+.34*sin(870.*(p.x+p.z+y)));
    // Diagonal cotton twill with softer whisker creases over the lap.
    float warp=dot(p,vec3(980.,625.,810.));
    float worn=sin(230.*belt+39.*x+3.5*sin(48.*x));
    dye*=1.+.10*sin(warp)*(1.-smoothstep(.9,3.,fwidth(warp)));
    dye+=vec3(.031,.044,.059)*pow(max(0.,worn),4.)*fade*(1.-back)*exp(-abs(belt+.11)*17.);
    dye*=1.-.21*bandAt(belt+.033,.004);
    float brass=bandAt(length(vec2(x,belt+.016)),.009)*(1.-back);
    brass+=bandAt(length(vec2(x-.14,pocket)),.004)*(1.-back);
    return mix(dye,vec3(.73,.39,.14),min(brass,1.));
  }
`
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
      bindPoint=position;
      float hem=.695+.022*smoothstep(.04,.18,abs(position.x));
      float cuff=smoothstep(hem-.016,hem,position.y)*(1.-smoothstep(hem+.036,hem+.051,position.y));
      transformed+=normal*.004*cuff;
    `).replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      // Blend normals across the old waistband without flattening the fold.
      float join=smoothstep(.865,.934,position.y)*(1.-smoothstep(.95,1.02,position.y))
        *smoothstep(.07,.16,position.z);
      vec3 panel=vec3(position.x*4.5-sign(position.x)*.56*exp(-abs(position.x)*48.),
        (position.y-.899)*7.,1.);
      objectNormal=normalize(mix(objectNormal,normalize(panel),join));
      float lumbar=smoothstep(1.016,1.069,position.y)*(1.-smoothstep(1.104,1.154,position.y))
        *smoothstep(.0,.05,position.z);
      vec3 backNormal=normalize(vec3(7.44*position.x,.32-7.6*(position.y-1.083),1.));
      objectNormal=normalize(mix(objectNormal,backNormal,lumbar));
      // Bridge the old garment cuffs in bind space, before skinning.
      float upper=smoothstep(.68,.755,position.y)*(1.-smoothstep(.79,.85,position.y));
      float lower=smoothstep(.355,.42,position.y)*(1.-smoothstep(.444,.49,position.y));
      vec2 axis=mix(vec2(.107,.044),vec2(.096,.023),upper);
      vec3 radial=vec3((abs(position.x)-axis.x)*sign(position.x),-.008,.79*(position.z-axis.y));
      objectNormal=normalize(mix(objectNormal,normalize(radial),max(upper,lower)));
    `)
    shader.fragmentShader=surfaceDetail+tailoring+moisture+'varying vec3 bindPoint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 c=diffuseColor.rgb;
      vec3 skin=vec3(.545,.251,.143);
      float exposed=0.;
      float y=bindPoint.y,x=abs(bindPoint.x);
      float grain=dot(c,vec3(.299,.587,.114));
      vec3 white=vec3(.96,.976,1.)*(.84+.25*grain);
      float waist=.991+.035*smoothstep(.02,.176,x)+.01*smoothstep(.026,.128,bindPoint.z);
      float hem=.695+.022*smoothstep(.04,.18,x);
      float front=1.-smoothstep(-.094,-.003,bindPoint.z);
      float tie=exp(-x*24.)*front;
      float edge=1.151+.022*tie+.004*sin(49.*bindPoint.x);
      if(y<.112){
        float strap=bandAt(bindPoint.z+.032,.027)+bandAt(y-.078,.01);
        c=mix(skin,white,min(strap,1.));
        c=mix(vec3(.064,.033,.018),c,smoothstep(.014,.017,y));
        exposed=y>.018?1.-min(strap,1.):0.;
      }else if(y<1.176 && x<.226){
        vec3 tint=skin*(.972+.09*grain);
        float seam=smoothstep(hem-.002,hem+.001,y)*(1.-smoothstep(waist-.001,waist+.001,y));
        float navel=length(vec2(bindPoint.x,(y-1.04)*.68));
        tint*=1.-front*(.49*exp(-navel*140.)+.079*exp(-x*36.));
        tint*=1.-.19*exp(-abs(edge-y)*84.)-.18*exp(-abs(y-waist)*103.)-.11*exp(-abs(y-hem)*75.);
        vec3 denim=indigo(bindPoint,hem,waist);
        c=mix(tint,denim,seam);
        float fabric=smoothstep(edge-.001,edge+.001,y);
        float ripple=sin(285.*(y-edge)+sin(61.*x)*1.8);
        c=mix(c,white*(.81+.137*ripple-.23*bandAt(y-edge-.007,.0016)),fabric);
        exposed=1.-max(fabric,seam);
      }else if(x<.209){
        float fabric=1.-smoothstep(.065,.174,c.r-c.b);
        // Keep the scoop edge continuous across the overlapping neckline meshes.
        if(y>1.19 && y<1.43 && bindPoint.z<.0 && x<.116){
          float edge=1.269+.079*pow(x/.11,1.52);
          float rim=smoothstep(edge-.0015,edge+.0015,y);
          float blend=(1.-smoothstep(.092,.115,x))*(1.-smoothstep(1.395,1.43,y));
          float shade=exp(-pow(x/.012,2.))*(1.-smoothstep(1.287,1.345,y));
          vec3 neckline=skin*(1.01+.018*grain)*(1.-.56*shade);
          c=mix(c,neckline,blend*rim);
          fabric=mix(fabric,1.-rim,blend);
        }
        exposed=1.-fabric;
        float folds=sin(263.*length(vec2(.57*x,y-1.163))+1.7*sin(45.*x-28.*y));
        c=mix(c,white*(.91+.142*folds*exp(-abs(y-1.17)*24.)),fabric);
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
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      // The overlapping neckline shares an outward fitted normal even
      // where a triangle of the inner lining is visible through the seam.
      if(!gl_FrontFacing&&front>.85&&x<.105&&y>1.24&&y<1.34)normal=-normal;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.49-.105*film-.115*dew,exposed);
    `).replace('#include <opaque_fragment>',`
      float weave=fibre(vMapUv*.48);
      outgoingLight*=1.+mix(.11*weave,.08*pores(vMapUv*.51),exposed);
      outgoingLight+=warmEdge(normal,normalize(vViewPosition))*mix(.55,.32,exposed);
      float collar=smoothstep(1.27,1.395,bindPoint.y);
      outgoingLight+=exposed*c*mix(vec3(.167,.127,.108),vec3(.07,.05,.035),collar);
      // Soft occlusion from the collar and the shadow beneath each cuff.
      float underArm=smoothstep(.116,.162,x)*(1.-smoothstep(.17,.227,x));
      outgoingLight*=1.-.16*underArm*exp(-abs(y-1.29)*21.);
      outgoingLight*=1.-.11*front*exp(-abs(y-edge)*58.);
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
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.112,.028,.022),vec3(.59,.545,.49),enamel),mouth);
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
  hair.roughness=.76
  hair.emissive.setHex(0x100702)
  hair.envMapIntensity=.3
  hair.color.setRGB(.35,.24,.18)
}
