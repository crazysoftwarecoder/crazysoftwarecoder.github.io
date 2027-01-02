// Hold the approach at the end of the second selfie. The walk keeps its
// original clock, including the stagger between the two doors.
const start=.31*4.45
export const duration=4.09
// After the last shutter the approach clock resumes. Keep the hand and
// camera transitions running on the same timeline while both actors walk.
export function photoClock(a){
  return (a.photoTime||0)+Math.max(0,(1+a.boarding)*4.45-start)
}
const shutters=[.12*4.45,.29*4.45,start+3.05,start+duration]
export function advanceIntro(a,dt){
  const elapsed=(1+a.boarding)*4.45+(a.photoTime||0)+dt
  a.photoTime=Math.max(0,Math.min(duration,elapsed-start))
  a.boarding=Math.min(1,(elapsed-a.photoTime)/4.45-1)
  return shutters.some(at=>elapsed-dt<at&&at<=elapsed)
}
