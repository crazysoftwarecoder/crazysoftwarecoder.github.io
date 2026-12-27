// One compound-curved surface for the glass and both sides of its surround.
// u crosses the car from -1 to 1, t follows the rake from cowl to header.
export function pane(u,t){
  const arch=1-u*u
  const bow=Math.sin(Math.PI*t)
  const width=.777-.099*t+.012*bow
  return [width*u,.891+.462*t+(.013+.054*t)*arch+.015*bow,
    -.864+.569*t-(.118-.034*t)*arch-.041*bow]
}

// Blend the pillars into the roof seal with a rounded intersection.
export function surround(inset=0){
  const path=[]
  const edge=1-inset/.69,top=1-inset/.73
  for(let j=0;j<=9;j++)path.push(pane(-edge,(top-.091)*j/9))
  for(let j=1;j<=6;j++){
    const a=j*Math.PI/12
    path.push(pane(-edge+.095*(1-Math.cos(a)),top-.091*(1-Math.sin(a))))
  }
  for(let j=1;j<=14;j++)path.push(pane((edge-.095)*(j/7-1),top))
  return path.concat(path.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z]))
}
