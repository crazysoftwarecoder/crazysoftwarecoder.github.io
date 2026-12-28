export function radio(button,notice){
  const tracks=['Off','Altimeter','Switchback','Trance — Heavenless','free — pat102']
  const files=['','altimeter','switchback','heavenless-trance','pat102-free']
  const player=new Audio()
  player.loop=true
  player.preload='none'
  player.volume=.59
  let index=0,paused=true,timer,sequence=0
  function display(message){
    clearTimeout(timer)
    notice.textContent=message
    notice.classList.add('show')
    timer=setTimeout(()=>notice.classList.remove('show'),2400)
    const next=tracks[(index+1)%tracks.length]
    button.setAttribute('aria-label','Music '+tracks[index]+'. '+(next==='Off'?'Turn off music':'Play '+next))
    button.setAttribute('aria-pressed',String(index!==0))
    button.title='Music · '+tracks[index]
  }
  function play(){
    const token=++sequence
    player.play().catch(()=>{
      if(sequence!==token||paused)return
      display(tracks[index]+' unavailable')
    })
  }
  button.onclick=()=>{
    ++sequence
    player.pause()
    index=(index+1)%tracks.length
    display('♫  '+tracks[index])
    if(index){
      player.src='/assets/alps/'+files[index]+'.mp3'
      play()
    }else{
      player.removeAttribute('src')
      player.load()
    }
  }
  return {
    pause(){paused=true;sequence++;player.pause();notice.classList.remove('show')},
    resume(){paused=false;if(index)play()}
  }
}
