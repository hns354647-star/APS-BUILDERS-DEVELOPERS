import {createHouseModel} from './house-model.js';

const clamp = n => Math.max(0, Math.min(1, n));
const roles = [
  {from:.24, to:.58, feature:'court', views:['Ground plan','Courtyard volume']},
  {from:.06, to:1, feature:'', views:['Site survey','Handover']},
  {from:.27, to:.72, feature:'gallery', views:['Room layout','Interior cutaway']},
  {from:.49, to:.75, feature:'screen', views:['Structural frame','Exploded section']}
];

// Allocate a renderer on first use. The drawing, projection and materials are
// shared with the main design study, including its Canvas fallback.
function drawing(canvas, schedule) {
  let model, initialized = false, last = -1, selection = null;
  new ResizeObserver(() => { last = -1; schedule(); }).observe(canvas);
  return (phase, feature) => {
    if (!initialized) {
      model = createHouseModel(canvas);
      initialized = true;
      if (!model) canvas.classList.add('drawing-fallback');
    }
    if (!model || (Math.abs(last-phase) < .0002 && selection === feature)) return;
    model.size();
    model.render(phase,feature);
    last = phase;
    selection = feature;
  };
}

export function installFieldStudies(schedule, reduced) {
  const dialog = document.querySelector('.profile-sheet');
  const run = dialog.querySelector('.profile-run');
  const plate = dialog.querySelector('.profile-board');
  const caption = dialog.querySelector('.profile-view');
  const renderProfile = drawing(plate.querySelector('canvas'), schedule);
  dialog.addEventListener('scroll', schedule, {passive:true});
  // Set the new drawing and caption before the slide-in's first paint.
  new MutationObserver(() => {
    if (dialog.open) profile();
    else schedule();
  }).observe(dialog, {attributes:true, attributeFilter:['open','data-discipline']});

  function profile() {
    const role = roles[Number(dialog.dataset.discipline)] || roles[0];
    const top = dialog.getBoundingClientRect().top + dialog.querySelector('.dialog-head').offsetHeight;
    const still = reduced.matches || getComputedStyle(plate).position !== 'sticky';
    const p = still ? 1 : clamp((top-run.getBoundingClientRect().top)/Math.max(1,run.offsetHeight-plate.offsetHeight));
    const t = p*p*(3-2*p);
    renderProfile(role.from+(role.to-role.from)*t, role.feature);
    const view = role.views[p < .5 ? 0 : 1];
    if (caption.textContent !== view) caption.textContent = view;
  }

  return () => {
    if (dialog.open) profile();
  };
}
