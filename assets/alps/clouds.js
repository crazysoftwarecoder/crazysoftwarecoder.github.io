import * as T from './three.module.min.js'

// Seamless three-dimensional density, with the fine octaves baked once.
export function cloudVolume(){
  const n=64,field=new Float32Array(n**3)
  let seed=823
  for(let cells=4;cells<=64;cells*=2){
    const values=Float32Array.from({length:cells**3},()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5)
    const at=(x,y,z)=>values[x%cells+cells*(y%cells+cells*(z%cells))]
    const curve=x=>x*x*(3-2*x)
    const mix=(a,b,t)=>a+(b-a)*t
    for(let z=0,j=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,j++){
      const X=x*cells/n,Y=y*cells/n,Z=z*cells/n
      const i=X|0,k=Y|0,l=Z|0,u=curve(X-i),v=curve(Y-k),w=curve(Z-l)
      const slice=r=>mix(mix(at(i,k,r),at(i+1,k,r),u),mix(at(i,k+1,r),at(i+1,k+1,r),u),v)
      field[j]+=mix(slice(l),slice(l+1),w)*(4/cells)**.78
    }
  }
  const data=Uint8Array.from(field,f=>Math.min(255,Math.max(0,128+f*194)))
  const tex=new T.Data3DTexture(data,n,n,n)
  tex.format=T.RedFormat
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

export const mistGLSL=`
  uniform highp sampler3D vapour;
  uniform float seconds,dusk;
  vec3 mountainClouds(vec3 sky,vec2 uv,float high){
    float alt=uv.y-framing.x;
    float base=mix(.30,.235,high)-.036*dusk;
    float h=(alt-base)*7.6;
    if(abs(h)>1.1)return sky;
    vec3 sum=vec3(0.);
    float transmission=1.;
    vec3 light=mix(vec3(.97,.975,1.),vec3(1.,.741,.486),dusk);
    for(int j=0;j<STEPS;j++){
      float z=(float(j)+.5)/float(STEPS);
      vec3 p=vec3(uv.x*3.15+seconds*.003,h*.23+.42,z*.34+.17+seconds*.001);
      float shape=texture(vapour,p).r+.29*texture(vapour,p*3.55-vec3(.009*seconds,0.,0.)).r;
      float density=smoothstep(.61,.88,shape-.38*h*h-.54*(z-.5)*(z-.5));
      float sun=texture(vapour,p+vec3(-.045,.069,.035)).r;
      float glow=clamp(.72+.38*h+.58*(.52-sun),0.,1.);
      float opacity=density*(2.45/float(STEPS));
      sum+=transmission*opacity*mix(vec3(.235,.302,.414),light,glow);
      transmission*=1.-opacity;
    }
    return sky*transmission+sum;
  }`
