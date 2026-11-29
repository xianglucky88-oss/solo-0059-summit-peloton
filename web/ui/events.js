import { formatClock } from '../core/clock.js';
export function renderEvents(target,events) {
  target.replaceChildren(...events.slice(0,6).map(({ time,message }) => {
    const item=document.createElement('li');
    item.textContent=`${formatClock(time)} ${message}`;
    return item;
  }));
}
