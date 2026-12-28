// Texture detail is stable in the bind pose. Fade the weave and pores out
// before they become subpixel noise in the chase view.
export const surfaceDetail=`
  float fibre(vec2 uv){
    vec2 p=uv*1850.;
    float fade=1.-smoothstep(.3,1.25,length(fwidth(p)));
    vec2 thread=sin(6.283185*p);
    return thread.x*thread.y*fade;
  }
  float pores(vec2 uv){
    vec2 p=uv*1100.;
    float fade=1.-smoothstep(.45,2.2,length(fwidth(p)));
    vec3 q=fract(vec3(floor(p).xyx)*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return (fract((q.x+q.y)*q.z)-.5)*fade;
  }
  // Soft bounce below the jaw and the same sun-facing edge on both meshes.
  vec3 warmEdge(vec3 n,vec3 viewDir){
    vec3 sunDir=normalize(mat3(viewMatrix)*vec3(-.85,.39,-.86));
    float edge=1.-clamp(dot(n,viewDir),0.,1.);
    return vec3(1.,.66,.39)*edge*edge*smoothstep(-.16,.72,dot(n,sunDir));
  }
  vec3 collarLight(vec3 n){
    float facing=.5+.5*dot(n,normalize(vec3(-.57,.55,.67)));
    return vec3(.53,.25,.142)*(.54+.51*facing);
  }
`

export function jacket(material){
  material.roughness=.78
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=surfaceDetail+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float textile=1.-smoothstep(.018,.09,diffuseColor.r-diffuseColor.b);
      outgoingLight*=1.+.14*textile*fibre(vMapUv);
      outgoingLight+=warmEdge(normal,normalize(vViewPosition))*(.08+.08*textile);
      #include <opaque_fragment>
    `)
  }
}
