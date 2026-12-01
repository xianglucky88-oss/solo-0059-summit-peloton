import { armPuncture } from '../core/incident.js';

export function setupIncidentPanel(elements, state, render) {
  const { incidentRider, punctureAt, armPunctureBtn, changeBike, retire } = elements;
  incidentRider.replaceChildren();
  for (const rider of state.riders) {
    const option = document.createElement('option');
    option.value = rider.id;
    option.textContent = rider.name;
    incidentRider.appendChild(option);
  }
  punctureAt.value = Math.round(state.course.length / 2);
  punctureAt.max = state.course.length;

  armPunctureBtn.addEventListener('click', () => {
    const rider = state.riders.find(item => item.id === incidentRider.value);
    if (rider && armPuncture(state, rider, punctureAt.value)) render();
  });
  changeBike.addEventListener('click', () => render());
  retire.addEventListener('click', () => render());
}
