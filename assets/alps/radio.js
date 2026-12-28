export function radio(button,notice){
  const tracks=['Off','Altimeter','Switchback','Trance — Heavenless','free — pat102']
  const files=['','altimeter','switchback','heavenless-trance','pat102-free']
  const player=new Audio()
  player.loop=true
  player.preload='none'
  player.volume=.59
  let index=null,paused=true,timer,sequence=0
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
  function select(next){
    ++sequence
    player.pause()
    index=next
    display('♫  '+tracks[index])
    if(index){
      player.src='/assets/alps/'+files[index]+'.mp3'
      play()
    }else{
      player.removeAttribute('src')
      player.load()
    }
  }
  button.onclick=()=>select((index+1)%tracks.length)
  return {
    pause(){paused=true;sequence++;player.pause();notice.classList.remove('show')},
    resume(){
      paused=false
      // Start on the first user gesture. An explicit Off survives restarts.
      if(index===null)select(files.indexOf('heavenless-trance'))
      else if(index)play()
    }
  }
}
