'use strict';

const projects = [
  ['Crystal Point','Residential','Coastal Alappuzha','Featured','','crystal-point','A coastal residence with broad terraces and open living spaces facing the landscape.'],
  ['Modern Luxury Villa','Residential','Kalarcode, Alappuzha','Completed','2023','modern-luxury-villa','A minimal villa combining smart-home systems with sustainable cooling.'],
  ['Sustainable Home Project','Residential','Pazhaveedu, Alappuzha','Under construction','2024','sustainable-home','A planted residential setting with shaded outdoor connections between the buildings.'],
  ['Grand Residential Estate','Residential','Cherthala, Alappuzha','Completed','2022','grand-residential-estate','A residential estate with pitched roofs, deep verandahs and a landscaped courtyard.'],
  ['Luxury Apartment Complex','Residential','Alappuzha Town','Planning','2025','luxury-apartments','An apartment development organised around a landscaped ground level and a vertical rhythm of balconies.'],
  ['The Glass Tower Residence','Residential','Paravur, Alappuzha','Under construction','2024','glass-tower','A residential tower with a glazed façade and a sheltered arrival at street level.'],
  ['Premium Commercial Plaza','Commercial','Alappuzha','Planning','2025','commercial-plaza','A commercial development with glazed shopfronts and an open pedestrian frontage.'],
  ['Contemporary Duplex','Residential','Ambalappuzha, Alappuzha','Completed','2023','contemporary-duplex','A two-storey home with recessed balconies and a private garden approach.'],
  ['Premium Villa Development','Residential','Haripad, Alappuzha','Under construction','2024','premium-villa','A villa development arranged along the contours of its planted site.'],
  ['Educational Institute Block','Institutional','Mavelikkara, Alappuzha','Completed','2022','educational-block','An educational building with covered circulation and shared outdoor spaces for students.'],
  ['NSHSS School Gate','Infrastructure','Nedumudy, Alappuzha','Completed','2020','school-gate','An entrance structure marking the arrival at the NSHSS school campus.'],
  ['Institutional Facility','Institutional','Alappuzha','Planning','2026','institutional-facility','An institutional development arranged in linked blocks within a landscaped setting.']
].map(([name,category,location,status,year,image,description]) => ({ name,category,location,status,year,image,description }));

const stages = [
  ['Consultation','We discuss how you want to use the building, the requirements of the site and the budget you have in mind.'],
  ['Site survey','The team studies the terrain, access and applicable planning requirements.'],
  ['GPS surveying','Surveyors map the plot coordinates and alignments for the proposed layout.'],
  ['Architectural planning','The design team develops drawings and 3D views for review.'],
  ['Design approval','You review the layout and material choices with the team before work proceeds.'],
  ['Active construction','Site engineers and craftspeople coordinate the structure, building services and finishes.'],
  ['Project handover','A final walkthrough gives you the opportunity to inspect the finished building before receiving the keys.']
];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const menu = $('.menu-btn');
const mobileNav = $('#mobile-nav');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  mobileNav.hidden = !open;
}
menu.addEventListener('click', () => setMenu(mobileNav.hidden));
mobileNav.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('pointerdown', event => { if (!event.target.closest('.header')) setMenu(false); });
matchMedia('(min-width:721px)').addEventListener('change', () => setMenu(false));

const grid = $('#project-grid');
const more = $('#more-projects');
const dialog = $('#project-detail');
let filter = 'All';
let expanded = false;
function renderProjects() {
  const match = projects.filter(project => filter === 'All' || project.category === filter);
  const visible = filter === 'All' && !expanded ? match.slice(0, 3) : match;
  grid.replaceChildren(...visible.map(project => {
    const card = document.createElement('a');
    card.href = projectAddress(project.image);
    card.className = 'project-card';
    card.dataset.project = project.image;
    card.setAttribute('aria-label', 'View project sheet for ' + project.name);
    card.setAttribute('aria-haspopup', 'dialog');
    card.innerHTML = '<span class="card-image ink-sheet"><img class="card-sketch" loading="lazy" width="600" height="400" alt=""><img class="ink-finish" loading="lazy" width="600" height="400" alt=""><span class="project-open">Open sheet</span></span><span class="project-meta"><span></span><span></span></span><strong class="card-title"></strong><span class="card-location"></span>';
    $('.card-sketch', card).src = './assets/sketch-' + project.image + '.webp';
    $('.ink-finish', card).src = './assets/' + project.image + '.webp';
    $('.project-meta span', card).textContent = project.category;
    $('.project-meta span:last-child', card).textContent = project.year || 'Featured';
    $('.card-title', card).textContent = project.name;
    $('.card-location', card).textContent = project.location;
    return card;
  }));
  more.hidden = filter !== 'All';
  more.textContent = expanded ? 'Show featured projects' : 'View all 12 projects';
  $('#archive-count').textContent = visible.length + ' of ' + match.length + (match.length === 1 ? ' project' : ' projects');
  $('#project-count').textContent = 'Showing ' + visible.length + ' ' + (filter === 'All' ? '' : filter.toLowerCase() + ' ') + (visible.length === 1 ? 'project' : 'projects');
}
$('.filters').addEventListener('click', event => {
  const choice = event.target.closest('button[data-filter]');
  if (!choice) return;
  filter = choice.dataset.filter;
  expanded = false;
  $$('.filters button').forEach(button => button.setAttribute('aria-pressed', String(button === choice)));
  renderProjects();
});
more.addEventListener('click', () => {
  expanded = !expanded;
  renderProjects();
  if (expanded) {
    const firstNew = grid.children[3];
    firstNew?.focus({preventScroll:true});
    firstNew?.scrollIntoView({block:'nearest'});
  } else {
    $('.filters button[aria-pressed="true"]').focus({preventScroll:true});
    $('#projects').scrollIntoView();
  }
});
const sheetScroll = $('.sheet-scroll', dialog);
const sheetStage = $('.sheet-stage', dialog);
const steps = $$('.sheet-steps button',dialog);
const stillSheet = matchMedia('(prefers-reduced-motion:reduce)');
let sheetFrame = 0, currentProject = null, manualStep = 1, returnCard = null;
function projectAddress(slug) {
  const url=new URL(location.href);
  if(slug){url.searchParams.set('project',slug);url.hash=''}
  else url.searchParams.delete('project');
  return url;
}
function sheetTravel(){return Math.max(0,sheetScroll.offsetHeight-sheetStage.offsetHeight)}
function paintSheet(){
  sheetFrame=0;
  if(!dialog.open)return;
  const distance=sheetTravel();
  const p=stillSheet.matches||!distance?manualStep:Math.min(1,Math.max(0,dialog.scrollTop/distance));
  const eased=p*p*(3-2*p);
  dialog.style.setProperty('--sheet-p',eased.toFixed(4));
  const separation=stillSheet.matches||!distance?0:Math.sin(Math.PI*p);
  dialog.style.setProperty('--separation',separation.toFixed(4));
  dialog.style.setProperty('--wash',(300*eased).toFixed(2)+'%');
  dialog.style.setProperty('--sheet-dip',(86-68*eased).toFixed(2)+'%');
  const label=p<.08?'Line drawing':p>.94?'Finished view':'Ink study';
  $('.sheet-view',dialog).textContent=label;
  steps.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===0?p<.08:p>.94)));
}
function queueSheet(){if(!sheetFrame)sheetFrame=requestAnimationFrame(paintSheet)}
dialog.addEventListener('scroll',queueSheet,{passive:true});
window.addEventListener('resize',queueSheet,{passive:true});
stillSheet.addEventListener('change',queueSheet);
steps.forEach((b,i)=>b.addEventListener('click',()=>{
  manualStep=i;dialog.scrollTo({top:i*sheetTravel(),behavior:'instant'});paintSheet();
}));
$('.sheet-jump',dialog).addEventListener('click',()=>{
  const facts=$('#sheet-facts');
  dialog.scrollTo({top:dialog.scrollHeight,behavior:stillSheet.matches?'instant':'smooth'});
  facts.focus({preventScroll:true});
});
function showProject(project) {
  currentProject=project.image;manualStep=1;
  $('#project-sketch').src='./assets/sketch-'+project.image+'.webp';
  $('.sheet-location',dialog).textContent=project.location;
  document.title=project.name+' — APS Builders & Developers';
  $('#project-photo').src = './assets/' + project.image + '.webp';
  $('#project-photo').alt = project.name + ' in ' + project.location;
  $('#project-name').textContent = project.name;
  $('#project-category').textContent = project.category;
  $('#project-description').textContent = project.description;
  const specs = [['Location', project.location], ['Portfolio status', project.status], ['Portfolio year', project.year]].filter(pair => pair[1]);
  $('#project-specs').replaceChildren(...specs.map(([label, value]) => {
    const group = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    group.append(term, detail);
    return group;
  }));
  $('#project-enquiry').href = 'https://wa.me/917907656700?text=' + encodeURIComponent('Hello APS, I would like to enquire about ' + project.name + ' in ' + project.location + '.');
  document.body.classList.add('modal-open');
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop = 0;
  paintSheet();
  $('#close-project').focus({preventScroll:true});
}
const homeTitle = document.title;
function syncProject() {
  const slug=new URLSearchParams(location.search).get('project');
  const project=projects.find(item=>item.image===slug);
  if(project){if(!dialog.open||currentProject!==slug)showProject(project);return}
  if(dialog.open)dialog.close();
}
grid.addEventListener('click', event=>{
  const card=event.target.closest('[data-project]');
  if(!card||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
  event.preventDefault();
  returnCard=card;
  history.pushState({apsSheet:true},'',card.href);
  syncProject();
});
function leaveSheet(){
  if(!dialog.open)return;
  if(history.state?.apsSheet){dialog.close();history.back();return}
  const url=projectAddress(null);url.hash='projects';
  history.replaceState(null,'',url);dialog.close();
  $('#projects').scrollIntoView({behavior:'instant'});
}
$('#close-project').addEventListener('click',leaveSheet);
dialog.addEventListener('cancel',e=>{e.preventDefault();leaveSheet()});
dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  document.body.classList.remove('modal-open');document.title=homeTitle;currentProject=null;
  if(returnCard?.isConnected)returnCard.focus({preventScroll:true});
  returnCard=null;
});
dialog.addEventListener('click',event=>{
  const r=dialog.getBoundingClientRect();
  if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))leaveSheet();
});
window.addEventListener('popstate',syncProject);
renderProjects();
syncProject();

stages.forEach(([name, description], index) => {
  const detail = document.createElement('details');
  detail.name = 'process-stage';
  detail.open = index === 0;
  const summary = document.createElement('summary');
  const number = document.createElement('b');
  number.textContent = String(index + 1).padStart(2,'0');
  summary.append(number, document.createTextNode(name), document.createElement('span'));
  const body = document.createElement('p');
  body.textContent = description;
  detail.append(summary, body);
  $('#process-list').append(detail);
});

const drawing = $('#drawing');
const pins = $$('.pin', drawing);
const notes = $('.drawing-notes');
const selection = $('.selection');
const annotations = [
  ['Deep verandah','The projecting roof shades the entrance and shelters the outdoor room.'],
  ['Timber screen','Vertical fins shade the terrace while admitting light and air.']
];
function placePins() {
  const box = $('.elevation-plane',drawing).getBoundingClientRect();
  const field = drawing.getBoundingClientRect();
  const w=box.width, h=box.height;
  const s = Math.max(w / 2021, h / 778);
  const xAlign = matchMedia('(max-width:720px)').matches ? .52 : .5;
  pins.forEach((pin,i)=>{
    pin.style.left = (box.left-field.left+(w - 2021*s)*xAlign + Number(pin.dataset.x)*2021*s) + 'px';
    pin.style.top = (box.top-field.top+(h - 778*s)*.52 + Number(pin.dataset.y)*778*s) + 'px';
    const card=document.getElementById('drawing-note-'+i);
    if(card)positionNote(card,pin,i);
  });
}
function positionNote(card,pin,i){
  const narrow=drawing.clientWidth<520;
  card.style.setProperty('--x',(pin.offsetLeft + (i===0&&narrow?-102:12))+'px');
  card.style.setProperty('--y',(pin.offsetTop + (i===1?-65:15))+'px');
}
function dismissNote(i,focus=false){
  document.getElementById('drawing-note-'+i)?.remove();
  pins[i].setAttribute('aria-expanded','false');
  if(focus)pins[i].focus({preventScroll:true});
}
function openNote(i){
  if(pins[i].getAttribute('aria-expanded')==='true')return;
  const card=document.createElement('aside');
  card.id='drawing-note-'+i;card.className='detect-note';
  card.innerHTML='<h3></h3><p></p><button type="button">×</button>';
  const [title,description]=annotations[i];
  $('h3',card).textContent=title;$('p',card).textContent=description;
  const close=$('button',card);
  close.setAttribute('aria-label','Close '+title+' annotation');
  close.addEventListener('click',()=>dismissNote(i,true));
  pins[i].setAttribute('aria-expanded','true');
  notes.append(card);positionNote(card,pins[i],i);
}
pins.forEach((pin,i)=>pin.addEventListener('click',()=>{
  if(pin.getAttribute('aria-expanded')==='true')dismissNote(i);
  else openNote(i);
}));
const pinObserver=new ResizeObserver(placePins);pinObserver.observe(drawing);pinObserver.observe($('.elevation-plane',drawing));
placePins();
const viewButtons = $$('.view-toggle button');
viewButtons.forEach(button => button.addEventListener('click', () => {
  drawing.classList.toggle('linework', button.dataset.view === 'linework');
  viewButtons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
}));

let drag = null;
function localPoint(event) {
  const rect = drawing.getBoundingClientRect();
  return {x: Math.max(0, Math.min(rect.width,event.clientX - rect.left)), y:Math.max(0, Math.min(rect.height,event.clientY - rect.top))};
}
drawing.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || event.pointerType === 'touch' || event.target.closest('button,aside')) return;
  drag = { start: localPoint(event), id: event.pointerId };
  drawing.setPointerCapture(event.pointerId);
});
function updateDrag(event) {
  if (!drag || drag.id !== event.pointerId) return null;
  const end = localPoint(event);
  const box = {left:Math.min(drag.start.x, end.x),top:Math.min(drag.start.y, end.y),width:Math.abs(drag.start.x-end.x),height:Math.abs(drag.start.y-end.y)};
  Object.entries(box).forEach(([key,value]) => { selection.style[key] = value + 'px'; });
  const gradient='to '+(end.y>=drag.start.y?'bottom':'top')+' '+(end.x>=drag.start.x?'right':'left');
  selection.style.background='linear-gradient('+gradient+',transparent 32%,#e3502c95)';
  selection.hidden = Math.hypot(box.width,box.height)<2;
  if(!selection.hidden)pins.forEach((pin,i)=>{
    if(pin.offsetLeft>=box.left-8 && pin.offsetLeft<=box.left+box.width+8 &&
       pin.offsetTop>=box.top-8 && pin.offsetTop<=box.top+box.height+8)openNote(i);
  });
  return box;
}
drawing.addEventListener('pointermove', updateDrag);
drawing.addEventListener('pointerup', event => {
  const box = updateDrag(event);
  if (!box) return;
  selection.hidden = true;
  drag = null;
});
drawing.addEventListener('lostpointercapture', () => { drag = null; selection.hidden = true; });
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || dialog.open) return;
  if (!mobileNav.hidden) { setMenu(false); menu.focus(); }
  else if (notes.lastElementChild) dismissNote(Number(notes.lastElementChild.id.split('-').pop()),true);
});
const navLinks = $$('.desktop-nav a');
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    navLinks.forEach(link => {
      if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
},{rootMargin:'-12% 0px -60% 0px'});
$$('main>section').forEach(section => observer.observe(section));

const profileDialog=$('.profile-sheet');
const roleFocus=[
  'Architectural planning, the site brief and design review.',
  'Project coordination from survey through handover.',
  'Interior layouts, material selection and finishes.',
  'Structural engineering and construction review.'
];
for (const [i,entry] of $$('.team dl>div').entries()) {
  const term=$('dt',entry), name=term.textContent, role=$('dd',entry).textContent;
  const button=document.createElement('button');button.type='button';button.textContent=name;
  button.setAttribute('aria-label','View studio profile for '+name);
  button.setAttribute('aria-haspopup','dialog');term.replaceChildren(button);
  button.addEventListener('click',()=>{
    $('#person-name').textContent=name;
    $('.profile-role',profileDialog).textContent=role;
    $('.profile-scope',profileDialog).textContent=roleFocus[i];
    profileDialog.dataset.discipline=String(i);
    profileDialog.showModal();
    profileDialog.scrollTop=0;document.body.classList.add('modal-open');
    $('.dialog-head button',profileDialog).focus({preventScroll:true});
  });
}
$('.dialog-head button',profileDialog).addEventListener('click',()=>profileDialog.close());
$('.profile-copy a',profileDialog).addEventListener('click',()=>profileDialog.close());
profileDialog.addEventListener('close',()=>document.body.classList.toggle('modal-open',dialog.open));
profileDialog.addEventListener('click',e=>{
  const r=profileDialog.getBoundingClientRect();
  if(e.target===profileDialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))profileDialog.close();
});
