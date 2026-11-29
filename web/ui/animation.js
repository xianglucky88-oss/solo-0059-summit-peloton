export function animate(advance, render, rate) {
  const quantum=.08;
  let previous=null, credit=0;
  function frame(now) {
    if (previous !== null) credit += Math.min(.12,(now-previous)/1000)*rate();
    previous=now;
    let changed=false;
    while (credit >= quantum) { advance(quantum); credit-=quantum; changed=true; }
    if (changed) render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
