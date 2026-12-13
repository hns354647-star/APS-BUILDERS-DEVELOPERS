import {createHouseModel} from './house-model.js';
import {installFooterInk} from './signature.js';

const clamp = value => Math.max(0,Math.min(1,value));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scene = document.querySelector('#model');
const plate = scene.querySelector('.model-pin');
const header = document.querySelector('.header');
const canvas = document.querySelector('#house-canvas');
const view = scene.querySelector('.model-viewport');
const model = createHouseModel(canvas);
const stageButtons = [...scene.querySelectorAll('[data-phase]')];
const markers = [...scene.querySelectorAll('[data-detail]')];
const info = document.querySelector('#model-annotation');
const phases = [
  {at:0, title:'Set out the site.', text:'The survey fixes the footprint of two wings around an open courtyard.', view:'Survey / Ground plane'},
  {at:.245, title:'Assemble the plan.', text:'Walls align around the garden. Doorways connect the rooms to a continuous shaded verandah.', view:'Ground floor / Plan'},
  {at:.528, title:'Raise the frame.', text:'Columns carry the gallery slab as glazing and timber screens enclose the upper rooms.', view:'Axonometric / Structure'},
  {at:.715, title:'Lift the layers.', text:'The roof, upper floor and ground floor separate to reveal their connections.', view:'Exploded axonometric'},
  {at:1, title:'Walk around it.', text:'The layers settle into place as the view turns around the finished courtyard house.', view:'Exterior / Model view'}
];
const detailText={
  court:['Central courtyard','The open court brings light and air into the middle of the plan.'],
  gallery:['Wraparound verandah','A sheltered path links the entrance, living rooms and garden.'],
  screen:['Upper timber screen','Closely spaced vertical fins shade the terrace and filter views.']
};
let currentPhase=-1,progress=.245,lastRendered=-1,selected='',manual=.245,modelDirty=true;
let frame=0;
const inkSheets=new Set();
const allSheets=new Set();
const updateFooter = installFooterInk(document.querySelector('#signature'), reduced, requestFrame);
function requestFrame(){if(!frame)frame=requestAnimationFrame(paint)}
function setDetail(key){
  selected=key;
  info.hidden=!key;
  if(key){
    info.querySelector('strong').textContent=detailText[key][0];
    info.querySelector('p').textContent=detailText[key][1];
  }
  markers.forEach(marker=>marker.setAttribute('aria-pressed',String(marker.dataset.detail===key)));
  modelDirty=true;
  requestFrame();
}
markers.forEach(marker=>marker.addEventListener('click',()=>setDetail(selected===marker.dataset.detail?'':marker.dataset.detail)));
function dismissDetail(){
  const previous=markers.find(m=>m.dataset.detail===selected);
  setDetail('');
  if(previous&&!previous.hidden)previous.focus({preventScroll:true});
}
info.querySelector('button').addEventListener('click',dismissDetail);
scene.addEventListener('keydown',e=>{if(e.key==='Escape'&&selected)dismissDetail()});
function isPinned(){return !reduced.matches && getComputedStyle(plate).position==='sticky'}
function pickStage(i){
  if(!model)return;
  manual=phases[i].at;
  setDetail('');
  if(isPinned()){
    const top=scene.getBoundingClientRect().top+window.scrollY-header.offsetHeight;
    const run=Math.max(1,scene.offsetHeight-plate.offsetHeight);
    window.scrollTo({top:top+manual*run,behavior:'instant'});
  }
  requestFrame();
}
stageButtons.forEach((button,i)=>button.addEventListener('click',()=>pickStage(i)));
function updateScene(vh){
  if(!model)return;
  const rect=scene.getBoundingClientRect();
  if((rect.bottom<0||rect.top>vh+100)&&!modelDirty)return;
  const pinned=isPinned();
  progress=pinned?clamp((header.offsetHeight-rect.top)/Math.max(1,scene.offsetHeight-plate.offsetHeight)):manual;
  const thresholds=[0,.15,.374,.624,.855];
  const phase=thresholds.findLastIndex(value=>progress>=value);
  if(phase!==currentPhase){
    currentPhase=phase;
    const state=phases[phase];
    scene.querySelector('#phase-title').textContent=state.title;
    scene.querySelector('#phase-copy').textContent=state.text;
    scene.querySelector('.model-view').textContent=state.view;
    stageButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===phase)));
    const copy=scene.querySelector('.stage-copy');
    copy.classList.remove('phase-change');
    if(!reduced.matches){void copy.offsetWidth;copy.classList.add('phase-change')}
  }
  if(!modelDirty&&Math.abs(lastRendered-progress)<.00018)return;
  stageButtons.forEach((b,i)=>{
    const next=thresholds[i+1]??1;
    let fraction=clamp((progress-thresholds[i])/(next-thresholds[i]));
    if(!pinned&&i===phase)fraction=1;
    b.style.setProperty('--fill',fraction.toFixed(3));
  });
  const show=progress>.185;
  for(const marker of markers){
    const available=show&&(marker.dataset.detail!=='screen'||progress>.477);
    if(!available&&marker.dataset.detail===selected)setDetail('');
    marker.hidden=!available;
  }
  if(modelDirty)model.size();
  const points=model.render(progress,selected);
  markers.forEach(marker=>{
    const pos=points[marker.dataset.detail];
    if(pos&&!marker.hidden){marker.style.left=pos[0].toFixed(1)+'px';marker.style.top=pos[1].toFixed(1)+'px'}
  });
  lastRendered=progress;modelDirty=false;
}
if(model){
  scene.classList.add('ready');
  const sizing=new ResizeObserver(()=>{modelDirty=true;requestFrame()});
  sizing.observe(view);
  model.size();
}else{
  scene.querySelector('.model-instruction').hidden=true;
}
const previousInk=new WeakMap();
function applyInk(element,vh){
  const p=reduced.matches?1:clamp((vh-element.getBoundingClientRect().top)/(vh*.62+Math.min(element.offsetHeight,vh)*.79));
  const step=Math.round(p*185);
  if(previousInk.get(element)===step)return;
  previousInk.set(element,step);
  if(step===185){
    element.classList.remove('ink-active');
    return;
  }
  if(element.classList.contains('contact-drawing'))element.style.setProperty('--wash',(p*305).toFixed(2)+'%');
  element.style.setProperty('--dip',(85-p*66).toFixed(2)+'%');
  element.classList.add('ink-active');
}
const visibility=new IntersectionObserver(entries=>{
  for(const e of entries){
    if(e.isIntersecting)inkSheets.add(e.target);
    else inkSheets.delete(e.target);
  }
  requestFrame();
},{rootMargin:'80px 0px'});
function registerInk(){
  for(const el of [...allSheets])if(!el.isConnected){visibility.unobserve(el);allSheets.delete(el);inkSheets.delete(el)}
  for(const el of document.querySelectorAll('.ink-sheet')){
    if(allSheets.has(el))continue;
    allSheets.add(el);visibility.observe(el);
    if(el.getBoundingClientRect().top<window.innerHeight+80)inkSheets.add(el);
  }
  requestFrame();
}
registerInk();
new MutationObserver(registerInk).observe(document.querySelector('#project-grid'),{childList:true});
function paint(now){
  frame=0;
  const vh=window.innerHeight;
  updateScene(vh);
  inkSheets.forEach(el=>applyInk(el,vh));
  updateFooter(now, vh);
}
window.addEventListener('scroll',requestFrame,{passive:true});
window.addEventListener('resize',()=>{modelDirty=true;requestFrame()},{passive:true});
reduced.addEventListener('change',()=>{manual=phases[Math.max(currentPhase,0)].at;modelDirty=true;requestFrame()});
window.addEventListener('pageshow',()=>{modelDirty=true;requestFrame()});
requestFrame();

const glyphs=[
  'M2 18L15 6l13 12M5 16v11h19V16M11 27V17h7v10',
  'M3 27h25M6 26V10l9-6v22m0-18 10 3v15M9 13v2m0 3v2m9-6h4m-4 4h4m-4 4h4',
  'M2 24h27M3 20h25M6 20V9m18 11V9M6 11c5 9 13 9 18 0M9 15v5m6-3v3m6-5v5'
];
document.querySelectorAll('.services .service-list summary').forEach((summary,i)=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','service-glyph');svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',glyphs[i]);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.3');path.setAttribute('pathLength','1');
  svg.append(path);summary.prepend(svg);
});
