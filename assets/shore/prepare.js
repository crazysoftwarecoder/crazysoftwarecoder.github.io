import * as T from '../alps/three.module.min.js'

const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))

// Include materials behind the player, on hidden meshes and in custom shaders.
// Render targets and their depth textures belong to their framebuffer.
function sceneTextures(scene){
 const textures=new Set(),materials=new Set()
 function collect(value){
   if(!value?.isTexture||value.isRenderTargetTexture||value.isDepthTexture)return
   if(value.image?.width&&value.image?.height)textures.add(value)
 }
 scene.traverse(({material})=>{
   if(!material)return
   if(Array.isArray(material))material.forEach(m=>materials.add(m))
   else materials.add(material)
 })
 for(const material of materials){
   Object.values(material).forEach(collect)
   if(material.uniforms)for(const u of Object.values(material.uniforms))collect(u.value)
 }
 return [...textures]
}

// Submit work without a blocking gl.finish(), keeping the loader responsive.
async function drain(renderer){
 const gl=renderer.getContext()
 if(!gl.fenceSync){await nextFrame();return}
 const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 if(!fence)return
 gl.flush()
 try{
   while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await nextFrame()
 }finally{gl.deleteSync(fence)}
 if(gl.isContextLost())throw Error('Graphics context lost during startup')
}

export async function prepare(renderer,scene,camera,draw,report){
 await nextFrame() // let model builders finish after the last file callback
 const textures=sceneTextures(scene)
 let start=performance.now()
 for(let i=0;i<textures.length;i++){
   renderer.initTexture(textures[i])
   if(performance.now()-start>7){
     report(68+Math.floor(14*(i+1)/textures.length),'Preparing textures')
     await nextFrame()
     start=performance.now()
   }
 }
 // Establish the actual light, reflection maps, shadow pass and post-processing
 // targets before compiling the remaining material variants.
 report(82,'Setting the light')
 draw(await nextFrame())
 report(86,'Preparing the view')
 await nextFrame()
 const target=new T.WebGLRenderTarget(96,96)
 const look=new T.PerspectiveCamera(94,1,camera.near,camera.far)
 look.position.copy(camera.position)
 const faces=[[0,0],[Math.PI/2,0],[Math.PI,0],[-Math.PI/2,0],[0,Math.PI/2],[0,-Math.PI/2]]
 try{
   renderer.setRenderTarget(target)
   await renderer.compileAsync(scene,look)
   // Real draws also upload vertex and index buffers skipped by shader compilation.
   for(const [i,[yaw,pitch]] of faces.entries()){
     look.rotation.set(pitch,yaw,0,'YXZ')
     renderer.render(scene,look)
     report(88+Math.floor(9*(i+1)/faces.length),'Preparing the view')
     await nextFrame()
   }
 }finally{
   renderer.setRenderTarget(null)
   target.dispose()
 }
 report(98,'Rendering the waterfront')
 draw(await nextFrame())
 await drain(renderer)
}
