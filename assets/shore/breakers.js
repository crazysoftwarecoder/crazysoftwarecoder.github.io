// Crest times follow the three rushes in the 20.5-second surf loop.
// Negative age approaches the beach, positive age spreads over wet sand.
export function waveAges(t,ages){
 const elapsed=peak=>(t-peak+30.75)%20.5-10.25
 ages.set(elapsed(1.95),elapsed(9.94),elapsed(15.32))
}
export const breakers=`
 uniform vec3 ages;
 float surfHash(vec2 p){
   vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
   v+=dot(v,v.yxz+33.33);
   return fract((v.x+v.y)*v.z);
 }
 float turbulence(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(surfHash(i),surfHash(i+vec2(1,0)),f.x),
              mix(surfHash(i+vec2(0,1)),surfHash(i+1.),f.x),f.y);
 }
 // Return displacement, cross-shore gradient, and aerated surface coverage.
 vec3 breaker(vec2 p){
   if(p.y< -31.||p.y> -12.)return vec3(0.);
   vec3 result=vec3(0.);
   for(int j=0;j<3;j++){
     float i=float(j);
     float age=ages[j]+.24*sin(p.x*.56+2.6*i)+.12*cos(p.x*1.47+i)+sin(p.x*.08)*.71;
     if(age< -5.||age>5.)continue;
     float run=max(0.,age);
     float crest=-18.15+2.32*min(age,0.)+3.36*(1.-exp(-.74*run));
     float dz=p.y-crest;
     float width=dz>0.?.58+run*.26:1.32+run*.38;
     float height=(j==0?.68:(j==1?.4:.57))*smoothstep(-5.,-.9,age)
           *(1.-smoothstep(1.62,4.82,age))*(.91+.11*sin(.8*p.x+i));
     float ridge=height*exp(-dz*dz/(width*width));
     float breaking=smoothstep(-.95,.28,age)*(1.-smoothstep(1.5,4.72,age));
     float foam=breaking*smoothstep(-4.-run,-.2,dz)*(1.-smoothstep(.12,.95,dz));
     result+=vec3(ridge,-2.*dz*ridge/(width*width),foam);
   }
   return result;
 }
`
