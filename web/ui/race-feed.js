import { formatRaceTime } from '../core/clock.js';

export function raceFeed(target, entries) {
  target.replaceChildren(...entries.slice(-6).reverse().map(({ time,message }) => {
    const item=document.createElement('li');
    item.textContent=`${formatRaceTime(time)} ${message}`;
    return item;
  }));
}
