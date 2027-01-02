import * as T from '../alps/three.module.min.js'

// Travel a directional spectrum of deep-water waves, then synthesize a height
// field with separable inverse FFTs. The real component gives the surface.
export function oceanSpectrum(){
 const N=128, length=38, count=N*N, tau=2*Math.PI
 const field=()=>new Float32Array(count)
 const re=field(),im=field(),phase=field(),omega=field(),amp=field()
 const rev=new Int32Array(N),cos=new Float32Array(N),sin=new Float32Array(N)
 let seed=869
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 let variance=0
 for(let i=0;i<N;i++){
   cos[i]=Math.cos(tau*i/N);sin[i]=Math.sin(tau*i/N)
   for(let j=N;j>1;j>>=1)rev[i]=rev[i]*2+((i&(N/j))?1:0)
 }
 for(let i=1;i<count;i++){
   const freq=a=>(a<N/2?a:a-N)*tau/length
   const kx=freq(i%N),kz=freq(i>>7),k=Math.hypot(kx,kz)
   const wind=(.27*kx+.963*kz)/k
   const energy=Math.exp(-1.55/(k*k))*(.09+Math.max(0,wind)**4)/k**4
   amp[i]=Math.sqrt(-2*Math.log(random())*energy)
   variance+=amp[i]**2*.5
   phase[i]=tau*random();omega[i]=Math.sqrt(9.81*k)
 }
 const scale=.068/Math.sqrt(variance)
 function transform(start,stride){
   for(let i=0;i<N;i++){
     const a=start+i*stride,b=start+rev[i]*stride
     if(a>=b)continue
     let r=re[a],s=im[a];re[a]=re[b];im[a]=im[b];re[b]=r;im[b]=s
   }
   for(let size=2;size<=N;size*=2){
     for(let base=0;base<N;base+=size)for(let j=0;j<size/2;j++){
       const a=start+(base+j)*stride,b=a+size/2*stride,w=j*N/size
       const r=re[b]*cos[w]-im[b]*sin[w],s=re[b]*sin[w]+im[b]*cos[w]
       re[b]=re[a]-r;im[b]=im[a]-s;re[a]+=r;im[a]+=s
     }
   }
 }
 const data=new Uint8ClampedArray(count*4)
 const map=new T.DataTexture(new Uint8Array(data.buffer),N,N)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 let last=-1
 function advance(t){
   if(t-last<1/40)return
   last=t
   for(let i=0;i<count;i++){
     const p=phase[i]-omega[i]*t
     re[i]=Math.cos(p)*amp[i]*scale;im[i]=Math.sin(p)*amp[i]*scale
   }
   for(let i=0;i<N;i++)transform(i*N,1)
   for(let i=0;i<N;i++)transform(i,N)
   for(let i=0;i<count;i++){
     const x=i%N
     data[4*i]=127.5+re[i]*370
     data[4*i+1]=127.5+(re[x===N-1?i-N+1:i+1]-re[x===0?i+N-1:i-1])*N*127.5/length
     data[4*i+2]=127.5+(re[(i+N)%count]-re[(i+count-N)%count])*N*127.5/length
     data[4*i+3]=255
   }
   map.needsUpdate=true
 }
 return {map,advance}
}
