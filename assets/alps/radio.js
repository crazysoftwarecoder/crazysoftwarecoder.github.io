export function radio(button,notice){
  const tracks=['Off','Altimeter','Switchback','Trance — Heavenless','free — pat102']
  const files=['','altimeter','switchback','heavenless-trance','pat102-free']
  const player=new Audio()
  player.loop=true
  const initial=files.indexOf('heavenless-trance')
  const src=i=>'/assets/alps/'+files[i]+'.mp3'
  player.preload='auto'
  player.src=src(initial)
  player.hidden=true
  document.body.append(player)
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
    if(player.error)player.load()
    player.play().catch(()=>{
      if(sequence!==token||paused)return
      display(tracks[index]+' unavailable')
    })
  }
  function select(next){
    ++sequence
    if(index!==null)player.pause()
    index=next
    display('♫  '+tracks[index])
    if(index){
      if(player.getAttribute('src')!==src(index))player.src=src(index)
      play()
    }else{
      player.removeAttribute('src')
      player.load()
    }
  }
  // A mobile browser can interrupt playback when the audio session changes.
  // Retry within a trusted gesture, without overriding Pause or Music Off.
  function recover(e){
    if(!paused&&index&&player.paused&&!document.hidden&&!button.contains(e.target))play()
  }
  document.addEventListener('touchend',recover,{capture:true,passive:true})
  document.addEventListener('click',recover,true)
  button.onclick=()=>select((index+1)%tracks.length)
  return {
    pause(){paused=true;sequence++;player.pause();notice.classList.remove('show')},
    resume(){
      paused=false
      // Start on the first user gesture. An explicit Off survives restarts.
      if(index===null)select(initial)
      else if(index)play()
    }
  }
}
