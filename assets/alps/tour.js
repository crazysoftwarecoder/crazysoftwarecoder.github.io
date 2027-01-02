import {gauge} from './gauge.js'
import {heading,elevation,lengthM} from './physics.js?v=sprint1'

export function tour(){
  const tach=gauge(document.querySelector('footer'))
  const profile=document.querySelector('#course svg')
  const coords=[]
  for(let x=0;x<=132;x++)coords.push((2+x)+','+(26-elevation(lengthM*x/132)*.178).toFixed(2))
  profile.innerHTML='<polyline fill="none" stroke="#ffca71" stroke-width="2" points="'+coords.join(' ')+'"/>'
  function glyph(id,d){
    const svg='<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke="white" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" d="'+d+'"/></svg>'
    document.getElementById(id).style.setProperty('--glyph','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")')
  }
  glyph('camera','M2 7H7L9 4H15L17 7H22V20H2Z M16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13')
  const audio=document.getElementById('sound')
  const volume=()=>glyph('sound','M3 9H7L12 5V19L7 15H3Z '+(audio.getAttribute('aria-pressed')==='true'?'M16 10L21 15M21 10L16 15':'M16 9Q19 12 16 15M19 6Q25 12 19 18'))
  volume()
  new MutationObserver(volume).observe(audio,{attributes:true,attributeFilter:['aria-pressed']})
  const nav=document.querySelector('#nav'),[outline,route,behind]=nav.querySelectorAll('path')
  const mobile=matchMedia('(pointer:coarse),(max-width:760px)')
  let station=-1,angle=-1
  return (a,input)=>{
    tach(a,input)
    if(mobile.matches||document.body.classList.contains('inside'))return
    const orientation=heading(a.s)+a.angle
    if(Math.abs(station-a.s)<.35&&Math.abs(orientation-angle)<.005)return
    station=a.s
    angle=orientation
    function trace(sign){
      let x=0,y=0,line='M0 0'
      for(let i=0;i<300;i+=2){
        const s=station+sign*(i+1)
        if(s<0||s>lengthM)break
        const theta=heading(s)-orientation
        x+=sign*1.48*Math.sin(theta)
        y-=sign*1.48*Math.cos(theta)
        line+='L'+x.toFixed(1)+' '+y.toFixed(1)
      }
      return line
    }
    const up=trace(1),down=trace(-1)
    outline.setAttribute('d',up+down)
    route.setAttribute('d',up)
    behind.setAttribute('d',down)
  }
}
