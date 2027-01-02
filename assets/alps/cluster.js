import * as T from './three.module.min.js'
import {heading,lengthM,grade,clamp} from './physics.js?v=sprint1'

const {sin,cos,round,PI}=Math
const white='#f6faff',silver='#acd0e7',red='#ff342f',blue='#43d6ff'

// Integrate the same centreline as the road mesh, with north pointing up.
const east=new Float32Array(lengthM+1),north=new Float32Array(lengthM+1)
for(let i=1;i<=lengthM;i++){
  const h=heading(i-.5)
  east[i]=east[i-1]+sin(h)
  north[i]=north[i-1]+cos(h)
}

export function cluster(){
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=384
  const c=canvas.getContext('2d',{alpha:false})
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.generateMipmaps=false
  texture.minFilter=T.LinearFilter
  function label(text,x,y,size,color=white,align='center',weight=600,italic=false){
    c.fillStyle=color
    c.font=(italic?'italic ':'')+weight+' '+size+'px "Helvetica Neue", Arial, sans-serif'
    c.textAlign=align
    c.textBaseline='middle'
    c.fillText(text,x,y)
  }
  function trace(points,ink,width=0){
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    if(width){
      c.lineWidth=width
      c.strokeStyle=ink
      c.stroke()
    }else{
      c.fillStyle=ink
      c.fill()
    }
  }
  function fade(y0,y1,...colors){
    const g=c.createLinearGradient(0,y0,0,y1)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function gauge(side,progress,count){
    // Swept outer tick rail, with the shift warning at the end of the rev scale.
    function at(t,inset=0){
      return [512+side*(442-93*t*t-204*t**5-inset),320-260*t-14*t*t+inset*.45*t]
    }
    const pts=Array.from({length:61},(_,i)=>at(i/60))
    trace(pts,'#566879',3)
    trace(pts.map((_,i)=>at(i/60,58)),'#27333d',2)
    for(let i=0;i<60;i++){
      const a=i/60,b=a+.014
      const active=a<progress
      const tint=active?(side===1?red:blue):side===1&&i>=52?'#ac1a25':'#1a2b3b'
      trace([at(a,6),at(b,6),at(b,25),at(a,25)],tint)
    }
    for(let i=0;i<=count*5;i++){
      const t=i/(count*5),big=i%5===0
      trace([at(t,31),at(t,big?54:41)],big?white:silver,big?4:2)
      if(big){
        const [x,y]=at(t,82)
        label(i/5*(side===1?1:50),x,y,27,i>=35&&side===1?red:white)
      }
    }
    const t=clamp(progress,0,1)
    c.save()
    c.shadowColor=side===1?red:blue
    c.shadowBlur=16
    trace([at(t,-11),at(t,65)],white,6)
    c.restore()
  }
  function instruments(a){
    c.fillStyle=fade(0,384,'#111c29','#04080d','#010206')
    c.fillRect(0,0,1024,384)
    const kmh=round(Math.hypot(a.v,a.side||0)*3.6)
    gauge(-1,kmh/300,6)
    gauge(1,a.rpm/8000,8)
    const tint=a.lock>.15?red:a.shift>0?'#ffc655':white
    for(const [i,col] of ['#36b4ff','#2658c4',red].entries()){
      const x=442+i*16
      trace([[x,67],[x+17,35],[x+31,35],[x+14,67]],col)
    }
    label('M4',497,54,46,white,'left',800,true)
    label(kmh,423,192,154,white,'center',600)
    label('km/h',423,283,32,silver)
    trace([[590,130],[563,269]],'#425462',3)
    label(a.boarding!=null||a.wreck!=null||!a.time?'P':'D'+(a.gear+1),673,195,86,tint,'center',600,true)
    label(a.lock>.15?'BRAKE':'SPORT',673,267,29,red)
    label('1/min × 1000',811,351,21,silver)
    label((a.s/1000).toFixed(2)+' km',204,351,25,silver)
    const slope=round(grade(a.s)*100)
    label((slope>0?'+':'')+slope+' %',512,351,26,white)
    trace([[320,335],[449,335]],'#324352',2)
    trace([[575,335],[704,335]],'#324352',2)
  }

  function navigation(a){
    c.save()
    c.beginPath()
    c.rect(1024,0,1024,384)
    c.clip()
    c.fillStyle=fade(0,384,'#294453','#182a36','#091625')
    c.fillRect(1024,0,1024,384)
    const s=clamp(a.s,0,lengthM),h=heading(s),cs=cos(h),sn=sin(h)
    const origin=round(s)
    // A tilted local map, with the driver at the vanishing axis.
    function project(x,z){
      const scale=680/(215+Math.max(-75,z))
      return [1536+x*scale,275-1.61*z*scale*.39]
    }
    const road=[]
    for(let i=Math.max(0,origin-70);i<Math.min(lengthM,origin+534);i+=3){
      const x=east[i]-east[origin],z=north[i]-north[origin]
      road.push(project(x*cs-z*sn,z*cs+x*sn))
    }
    if(origin+534>=lengthM){
      const x=east[lengthM]-east[origin],z=north[lengthM]-north[origin]
      road.push(project(x*cs-z*sn,z*cs+x*sn))
    }
    // Stylized relief contours slide under the course as the car moves.
    for(let i=-11;i<12;i++){
      const contours=[]
      for(let j=0;j<=22;j++){
        const z=j*23-74
        const x=i*41+34*sin((s+z)*.018+i*.54)+13*cos((s+z)*.042+i*.32)
        contours.push(project(x,z))
      }
      trace(contours,i%4?'#41607277':'#56788688',i%4?1.5:3)
    }
    c.lineJoin='round'
    c.lineCap='round'
    trace(road,'#00101e',32)
    trace(road,'#1478c1',24)
    trace(road,'#64e5ff',11)
    const region=s<650?'Kochelsee':s<1650?'Kesselberg':s<2650?'Alpenpass':s<3600?'Talabfahrt':'Walchensee'
    c.fillStyle=fade(0,110,'#04101af5','#06142100')
    c.fillRect(1024,0,1024,110)
    label(region,1064,48,37,white,'left')
    c.fillStyle='#071623cc'
    c.fillRect(1752,14,280,111)
    label(region==='Walchensee'?'Ziel':'Walchensee',2010,46,32,silver,'right')
    const remaining=lengthM-s
    label(remaining<500?round(remaining)+' m':(remaining/1000).toFixed(1)+' km',2010,93,35,white,'right')
    c.save()
    c.translate(1536,275)
    c.rotate(a.angle)
    c.shadowColor='#001a31'
    c.shadowBlur=15
    trace([[0,-42],[-35,33],[0,22],[35,33]],white)
    trace([[0,-24],[-21,21],[0,13],[21,21]],'#006ccd')
    c.restore()
    c.save()
    c.translate(1097,309)
    c.beginPath()
    c.arc(0,0,44,0,2*PI)
    c.fillStyle='#071623cc'
    c.fill()
    c.rotate(-h)
    trace([[0,-34],[-14,0],[14,0]],red)
    trace([[0,34],[-14,0],[14,0]],silver)
    c.restore()
    trace([[1864,325],[1864,336],[2008,336],[2008,325]],white,3)
    label('50 m',1936,306,24,silver)
    c.restore()
  }
  let last=-Infinity
  function update(a){
    if(a.time>0&&a.time>=last&&a.time-last<.049)return
    last=a.time
    instruments(a)
    navigation(a)
    c.fillStyle='#010409'
    c.fillRect(1010,0,19,384)
    texture.needsUpdate=true
  }
  update({time:0,v:0,gear:0,rpm:850,angle:0,s:0})
  return {texture,update}
}
