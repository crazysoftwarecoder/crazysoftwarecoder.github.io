import * as T from './three.module.min.js'
import {entrance,exit} from './route.js'

// The weather boundary is fixed to the road. Reversing or stopping doesn't
// advance the front. Only the individual cloud cells move with the wind.
// x: overcast, y: direct sun, z: lit edge of the clearing, w: gallery shade
export function mountainLight(scene,sky,fill,sun){
  const smooth=T.MathUtils.smoothstep
  const blue=fill.color.clone(),ground=fill.groundColor.clone()
  const shade=new T.Color(0x91afd6),bounce=new T.Color(0x8799ad)
  const fog=new T.Color(0x819bad),rain=new T.Color(0x70879c),gold=new T.Color(0xf1bc83)
  const cloudLight=new T.Color(0xc7dbfb),rim=new T.Color(0xffbf73)
  return (s,high,evening)=>{
    const cover=smooth(s,1450,1850)*(1-smooth(s,2280,2390))
    const edge=smooth(s,2310,2398)*(1-smooth(s,2500,2760))
    const shadeIn=smooth(s,entrance-1,entrance+9)*(1-smooth(s,exit-12,exit+1))
    const open=1-cover*.89
    sky.front.value.set(cover,open,edge,shadeIn)
    sun.intensity*=open*(1+.34*edge+.1*evening)
    sun.color.lerp(cloudLight,cover).lerp(rim,edge)
    fill.color.copy(blue).lerp(shade,cover)
    fill.groundColor.copy(ground).lerp(bounce,high)
    fill.intensity=(1.18+.14*cover-.29*evening)*(1-.52*shadeIn)
    scene.fog.color.copy(fog).lerp(rain,cover).lerp(gold,.27*evening+.22*edge)
    scene.fog.density+=cover*.0036+edge*.00048
  }
}

// Sample a low cloud ceiling in world space. Oblique rays cross more
// cloud. A second, lower bank pools in the cirques below the snow line.
export const frontGLSL=`
  uniform vec4 front;
  vec3 skyLight(vec3 c,vec3 ray,float slope,float solar){
    float lum=dot(c,vec3(.2126,.7152,.0722));
    float crest=smoothstep(.41,.87,lum);
    float base=1.-smoothstep(.0,.18,slope);
    vec3 warm=vec3(1.,.58,.287);
    float sunset=.69*dusk+.89*front.z;
    c*=mix(vec3(1.04,1.023,.99),vec3(1.41,.968,.708),sunset*crest);
    c+=sunset*solar*.31*warm;
    c=mix(c,vec3(.225,.339,.484),.17*base);
    if(front.x+front.z>.001){
      vec3 drift=vec3(-seconds*2.7,0.,seconds*.93);
      vec3 deck=(cameraPosition+ray*(68./max(.095,ray.y+.056))+drift)*vec3(.0027,.006,.0027);
      float roll=texture(vapour,deck).r+.31*texture(vapour,deck*3.15).r;
      float layer=smoothstep(.055,.225,slope+.079*roll);
      vec3 under=mix(vec3(.19,.258,.36),vec3(.044,.073,.119),smoothstep(.17,1.,roll));
      vec3 shadow=mix(vec3(lum)*vec3(.41,.54,.69),c*.47,.34);
      vec3 storm=mix(shadow,under,layer*(.43+.55*smoothstep(.36,.85,roll)));
      c=mix(c,storm,front.x);
      float border=smoothstep(.5,.8,roll)*front.z*layer;
      c=mix(c,vec3(.82,.60,.44),.33*border);
      vec3 low=(cameraPosition+ray*215.+drift*.44)*vec3(.0031,.013,.0031);
      float bank=texture(vapour,low).r+.23*texture(vapour,low*3.22).r;
      float falloff=abs(slope+.043)*5.7;
      float veil=smoothstep(.41,.92,bank-.52*falloff*falloff);
      c=mix(c,mix(vec3(.33,.434,.55),vec3(1.24,.914,.62),front.z),.76*veil*(front.x+front.z));
    }
    // Alpenglow reaches the upper ridges after the valley is in shadow.
    // Keep the haze at water level cooler than the reflected clouds.
    if(dusk>.001){
      float warmth=smoothstep(.015,.162,slope+.052*(lum-.41));
      vec3 shade=c*vec3(.55,.66,.85);
      vec3 rose=c*vec3(1.07,.689,.536)+vec3(.218,.064,.009)*crest;
      vec3 duskSky=mix(shade,rose,warmth);
      duskSky+=vec3(.42,.136,.024)*exp(-10.*abs(slope-.103))*(.12+.82*solar);
      c=mix(c,duskSky,dusk);
    }
    return c;
  }
`
