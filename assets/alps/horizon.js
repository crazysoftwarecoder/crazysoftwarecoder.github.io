// Project view and reflection rays into the same distant Alpine panorama.
// A small lateral offset supplies parallax between the road and far ridge.
export const horizonGLSL=`
  uniform vec4 framing;
  vec2 horizonUV(vec3 ray){
    float yaw=atan(ray.x,max(abs(ray.z),.0001));
    float pitch=atan(ray.y,length(ray.xz));
    float u=yaw*.447;
    if(abs(u)>.355)u=sign(u)*(.355+.117*(1.-exp(-8.547*(abs(u)-.355))));
    return vec2(.5+u+framing.y,framing.x+pitch*mix(1.48,1.78,1.-smoothstep(.33,.41,framing.x))+framing.z);
  }
`
