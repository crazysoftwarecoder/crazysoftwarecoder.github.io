// Distances in metres along the centreline.
export const entrance=2252,bay=8,bays=15,exit=entrance+bays*bay
export function enclosure(s){
  return Math.min(1,Math.max(0,(Math.min(s-entrance,exit-s)+3)/8))
}
