// The full dial sits off the racing line. Between thumb controls the same
// rev range runs across a shallow arc so it stays below the rear bumper.
const compact='(pointer:coarse), (max-width:760px), (max-height:440px)'
const styles=`
.alpine-dial {
  width:clamp(164px,min(18vw,30vh),240px);
  bottom:3.8vh;right:3.8vw;aspect-ratio:220/190;pointer-events:none;
  color:#fff;font-family:Arial,sans-serif;font-variant-numeric:tabular-nums;
  text-shadow:0 1px 4px #000c;text-align:center;
  filter:drop-shadow(0 2px 7px #0005);
  background:radial-gradient(ellipse at 50% 54%,#07101ac9 10%,#07101a9c 51%,#07101a00 72%);
}
.alpine-dial svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.alpine-dial .short-tach{display:none}
.alpine-dial b,.alpine-dial label{
  position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);line-height:1;
}
.alpine-dial b{
  font:bold italic clamp(42px,min(4.65vw,7.8vh),62px)/1 Arial;
  letter-spacing:-.06em;padding-right:.065em;top:48%;
}
.alpine-dial .speed-unit{top:68%;font:600 10px/1 Arial;letter-spacing:2px;color:#eceeef}
.alpine-dial #gear{
  top:82%;font:bold italic 15px/1 Arial;letter-spacing:.4px;color:#ffca71;
  padding:3px 8px 2px;border:1px solid #ffca71b3;border-radius:5px;
  background:#1c1914b0;transition:color .09s,background .09s;
}
.alpine-dial.shift #gear{color:#181710;background:#ffca71;text-shadow:none}
.alpine-dial .brake-indicator{
  top:96%;font:bold 10px/1 Arial;letter-spacing:1.45px;white-space:nowrap;
  color:#ffd086;text-shadow:0 1px 2px #000,0 0 9px #ff95005c;
}
.alpine-dial.locked .brake-indicator{color:#ff926d}
@media ${compact}{
  .alpine-dial{
    right:50%;bottom:max(2vh,env(safe-area-inset-bottom));transform:translateX(50%);
    width:clamp(110px,min(24vw,34vh),170px);aspect-ratio:210/92;
    background:linear-gradient(90deg,transparent,#07101a73 20%,#07101a73 80%,transparent);
  }
  .alpine-dial .round-tach{display:none}
  .alpine-dial .short-tach{display:block}
  .alpine-dial b{font-size:clamp(26px,min(5.1vw,7.6vh),36px);top:50%}
  .alpine-dial #gear{top:55%;left:12%;padding:2px 4px;font-size:11px}
  .alpine-dial .speed-unit{top:57%;left:87%;font-size:8px;letter-spacing:.75px}
  .alpine-dial .brake-indicator{font-size:9px;letter-spacing:1px;top:93%}
}
@media (orientation:portrait) and (pointer:coarse), (orientation:portrait) and (max-width:760px), (max-width:455px){
  .alpine-dial{
    left:6vw;right:auto;transform:none;
    bottom:calc(max(6vh,env(safe-area-inset-bottom)) + clamp(74px,20vh,108px) + 15px);
    width:min(40vw,150px)
  }
  .alpine-dial b{font-size:clamp(26px,9vw,34px)}
}
`
const point=(r,t)=>{
  const theta=(146+248*t)*Math.PI/180
  return [110+r*Math.cos(theta),103+r*Math.sin(theta)]
}
const position=([x,y])=>x.toFixed(2)+' '+y.toFixed(2)
function dial(small){
  const at=t=>small?[6+198*t,14-32*t*(1-t)]:point(93,t)
  const segment=(a,b)=>small?
    `M${position(at(a))} Q${position([6+99*(a+b),14-16*(a+b)+32*a*b])} ${position(at(b))}`:
    `M${position(at(a))} A93 93 0 ${b-a>.72?1:0} 1 ${position(at(b))}`
  let ticks=''
  for(let i=0;i<=32;i++){
    const t=i/32,major=i%4===0,warning=i>=28
    const color=warning?'#ff745c':'#f6f8fa'
    if(small){
      if(major)ticks+=`<path d="M${position(at(t))}v9" stroke="${color}" stroke-width="2"/>`
      continue
    }
    ticks+=`<path d="M${position(point(88,t))}L${position(point(major?80:85,t))}" stroke="${color}" opacity="${major?1:.67}" stroke-width="${major?2:1.2}"/>`
    if(major){
      const [x,y]=point(70,t)
      ticks+=`<text x="${x}" y="${y+4}" fill="${color}" font-size="12" font-weight="bold" text-anchor="middle">${i/4}</text>`
    }
  }
  const full=segment(0,1)
  return `<svg class="${small?'short':'round'}-tach" viewBox="0 0 ${small?'210 92':'220 190'}" aria-hidden="true">
    <path d="${full}" stroke="#0007" stroke-width="9" fill="none"/>
    <path d="${full}" stroke="#e1e9f073" stroke-width="5" fill="none"/>
    <path d="${segment(.875,1)}" stroke="#f45741" stroke-width="5" fill="none"/>
    <path class="sweep" d="${full}" stroke="#ffca71" stroke-width="5" fill="none" pathLength="1" stroke-dasharray="1 1"/>
    ${ticks}
    <path class="needle" d="${small?'M0 -5v14':'M203 103h-15'}" stroke="white" stroke-width="3"/>
    ${small?'':'<text x="110" y="54" fill="#d6dee4" text-anchor="middle" font-size="9" font-weight="bold" letter-spacing="1">RPM × 1000</text>'}
  </svg>`
}

export function gauge(footer){
  const speed=footer.querySelector('b'),gear=footer.querySelector('#gear')
  footer.classList.add('alpine-dial')
  footer.querySelector('label:last-child').classList.add('speed-unit')
  const sheet=document.createElement('style')
  sheet.textContent=styles
  document.head.append(sheet)
  footer.insertAdjacentHTML('afterbegin',dial(false)+dial(true))
  const brake=document.createElement('label')
  brake.className='brake-indicator'
  footer.append(brake)
  const dials=Array.from(footer.querySelectorAll('svg'),svg=>({
    sweep:svg.querySelector('.sweep'),needle:svg.querySelector('.needle')
  }))
  const mini=matchMedia(compact)
  const write=(el,text)=>{if(el.textContent!==text)el.textContent=text}
  return function update(a,input){
    const t=Math.min(1,Math.max(0,a.rpm/8000))
    const small=mini.matches
    const {sweep,needle}=dials[+small]
    sweep.setAttribute('stroke-dashoffset',1-t)
    sweep.setAttribute('stroke',t>=.875?'#ff7354':'#ffca71')
    needle.setAttribute('transform',small?
      `translate(${6+198*t} ${14-32*t*(1-t)})`:`rotate(${146+248*t} 110 103)`)
    write(speed,String(Math.round(Math.hypot(a.v,a.side||0)*3.6)))
    write(gear,'D'+(a.gear+1))
    const locked=input.hand||a.lock>.24
    write(brake,locked?'HANDBRAKE':input.brake||a.brake>.17?'BRAKE':'')
    footer.classList.toggle('shift',a.shift>0)
    footer.classList.toggle('locked',!!locked)
  }
}
