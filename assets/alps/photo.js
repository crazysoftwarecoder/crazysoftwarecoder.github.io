// Hold the approach at the end of the second selfie. The walk keeps its
// original clock, including the stagger between the two doors.
const start=.31*4.45
export const duration=6.1
const shutters=[.12*4.45,.29*4.45,start+3.05,start+4.09]
export function advanceIntro(a,dt){
  const elapsed=(1+a.boarding)*4.45+(a.photoTime||0)+dt
  a.photoTime=Math.max(0,Math.min(duration,elapsed-start))
  a.boarding=Math.min(1,(elapsed-a.photoTime)/4.45-1)
  return shutters.some(at=>elapsed-dt<at&&at<=elapsed)
}
