// Use undeformed body coordinates for the swimsuit piping. This keeps the
// edges attached as the hips turn and the knees bend over the door sill.
export function wardrobe([body,head,hair]){
  body.roughness=.68
  body.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 bindPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bindPoint=position;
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
        c=mix(skin*(.91+.25*grain),white,smoothstep(seam-.002,seam+.002,y));
      }else if(x<.209){
        float fabric=1.-smoothstep(.065,.174,c.r-c.b);
        c=mix(c,white,fabric);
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
