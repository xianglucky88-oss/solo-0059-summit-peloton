/**
 * Fixed-step simulation. `advance` returns whether anything moved; `render` runs
 * once per visible refresh, after the whole batch, so a refresh can contain more
 * than one race event and the audio layer can still voice each of them in order.
 */
export function animate(advance, render, rate) {
  const quantum=.08;
  let previous=null, credit=0;
  function frame(now) {
    if (previous !== null) credit += Math.min(.12,(now-previous)/1000)*rate();
    previous=now;
    let changed=false;
    while (credit >= quantum) { if (advance(quantum)) changed=true; credit-=quantum; }
    if (changed) render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
