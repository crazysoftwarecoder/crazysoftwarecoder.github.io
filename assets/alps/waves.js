import * as T from './three.module.min.js'

// Wave vectors in radians/metre. Deep-water dispersion makes the longer
// waves travel faster. Hulls and the vertex shader use the same phase.
const waves=[
  [.56,-.36,.068],[.91,.24,.039],[.78,-.89,.029],
  [-.28,1.32,.019],[1.69,-.36,.013],[1.47,1.27,.009]
].map(([x,z,h])=>new T.Vector4(x,z,h,Math.sqrt(9.81*Math.hypot(x,z))))

export function surfaceAt(x,z,time,out){
  out.set(0,0,0)
  for(const w of waves){
    const p=w.x*x+w.y*z-w.w*time
    const slope=w.z*Math.cos(p)
    out.x+=w.x*slope
    out.y+=w.z*Math.sin(p)
    out.z+=w.y*slope
  }
  return out
}

// Bake a periodic height gradient from a spread of wavelengths and angles.
// Filtering the slopes with mipmaps keeps the far shore free of shimmer.
function chop(){
  const size=256,field=new Float32Array(size*size*4)
  let seed=271
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const lut=Float32Array.from({length:size},(_,i)=>Math.cos(2*Math.PI*i/size))
  for(let n=0;n<72;n++){
    const angle=(rand()-.5)*1.85,k=5+rand()**2*31
    const dx=Math.round(k*Math.cos(angle)),dz=Math.round(k*Math.sin(angle))
    const phase=Math.floor(rand()*size)
    for(let z=0,i=0;z<size;z++){
      let j=z*dz+phase
      for(let x=0;x<size;x++,j+=dx,i+=4){
        const slope=lut[j&255]/k
        field[i]+=dx*slope
        field[i+1]+=dz*slope
        field[i+2]+=lut[(j+64)&255]*10/k
      }
    }
  }
  const data=new Uint8ClampedArray(field.length)
  for(let i=0;i<field.length;i++)data[i]=128+field[i]*7
  const map=new T.DataTexture(new Uint8Array(data.buffer),size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function waterUniforms(){
  return {swell:{value:waves},chop:{value:chop()}}
}

// Concentrate vertices near the road and gradually flatten out at distance.
export function lakeGrid(mobile){
  const count=mobile?112:176
  const grid=new T.PlaneGeometry(2,2,count,count)
  const pos=grid.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getY(i)
    pos.setXY(i,47*x+(x>0?731:255)*x**5,58*z+617*z**5)
  }
  return grid
}
