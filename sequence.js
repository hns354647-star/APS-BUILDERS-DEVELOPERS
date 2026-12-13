import {installFieldStudies} from './field-studies.js';
import {installArrival} from './arrival.js';
import {createSeal, createFolioScenes} from './folio-scenes.js';
'use strict';

(() => {
  const find = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = n => Math.min(1, Math.max(0, n));
  const between = (p, from, to) => clamp((p - from) / (to - from));
  const smooth = p => p * p * (3 - 2 * p);
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const mobile = matchMedia('(max-width:720px)');
  const header = find('.header');
  const endOpening = installArrival(reduce);

  const story = find('.plan-story'), pin = find('.plan-pin',story);
  const stage = find('.plan-stage',story), key = find('.plan-key',story);
  const paper = find('.plan-paper',story), mapNote = find('.map-note',story);
  const headings = all('.plan-heading span',story);
  const walls = all('.wall',paper).map(el=>({el,dx:+el.dataset.dx,dy:+el.dataset.dy,delay:+el.dataset.start}));
  const marks = all('[data-plan-note]',paper), rows = all('[data-row]',key);
  const details = [
    ['Entrance verandah','A sheltered threshold between the garden and the living room.'],
    ['Central courtyard','An open pocket of sky brings light into the heart of the house.'],
    ['Dining room','The family dining room opens onto the courtyard.']
  ];
  let activeNote = null;
  function noteAt(i) {
    activeNote = i;
    for (let j=0;j<marks.length;j++) {
      for (const el of [marks[j],rows[j]]) el.setAttribute('aria-pressed', String(i===j));
    }
    mapNote.hidden = i === null;
    if (i === null) return;
    find('span',mapNote).textContent = String(i+1).padStart(2,'0') + ' / ' + details[i][0];
    find('strong',mapNote).textContent = details[i][1];
    mapNote.style.left = 'clamp(4px,calc('+marks[i].style.getPropertyValue('--px')+' + 15px),calc(100% - var(--note-w) - 3px))';
    mapNote.style.top = 'calc('+marks[i].style.getPropertyValue('--py')+' - 12px)';
  }
  [...marks,...rows].forEach((el,i)=>el.addEventListener('click',()=>{const n=i%3;noteAt(activeNote===n?null:n)}));
  function closeMapNote(){const prev=activeNote;noteAt(null);if(prev!==null)marks[prev].focus({preventScroll:true})}
  find('button',mapNote).addEventListener('click',closeMapNote);
  story.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeNote!==null)closeMapNote()});

  const stagesLabel = find('.plan-readout');
  const route = find('.site-route');
  let previous = -1;
  function updatePlan() {
    const rect = story.getBoundingClientRect();
    if (rect.top > innerHeight+30 || rect.bottom < -30) return;
    const staticMode = reduce.matches || getComputedStyle(pin).position !== 'sticky';
    const p = staticMode ? 1 : clamp((header.offsetHeight-rect.top) / Math.max(1,story.offsetHeight-pin.offsetHeight));
    if(Math.abs(p-previous)<.00012)return;
    previous = p;
    const slide = smooth(between(p,.69,.865));
    const maps = smooth(between(p,.25,.39));
    const graphite = smooth(between(p,.47,.62));
    const firstExit=smooth(between(p,.07,.15));
    headings[0].style.opacity=String(1-firstExit);
    headings[0].style.transform='translateY('+(-3*firstExit)+'rem) scale('+(1-.04*firstExit)+')';
    const secondIn=smooth(between(p,.09,.17)), secondOut=smooth(between(p,.21,.31));
    headings[1].style.opacity=String(secondIn*(1-secondOut));
    headings[1].style.transform='translateY('+(3*(1-secondIn-secondOut))+'rem) scale('+(1+.04*(1-secondIn-secondOut))+')';
    stage.style.opacity = String(maps);
    stage.style.setProperty('--shift',slide);
    key.style.setProperty('--in',slide);
    key.inert = slide < .55;
    for(const {el,dx,dy,delay} of walls){
      const lock=smooth(between(p,.265+delay*.37,.48+delay*.27));
      el.style.opacity = lock.toFixed(3);
      el.style.scale = (1.1 - .1 * lock).toFixed(3);
      el.setAttribute('transform','translate('+((1-lock)*dx).toFixed(2)+' '+((1-lock)*dy).toFixed(2)+')');
    }
    paper.style.setProperty('--wall-tone',Math.round(245-209*smooth(between(p,.455,.58))));
    paper.style.setProperty('--details',graphite);
    paper.style.setProperty('--dimension',smooth(between(p,.54,.665)).toFixed(4));
    route.style.strokeDashoffset = String(1-smooth(between(p,.605,.77)));
    marks.forEach((el,i)=>{
      const fade=smooth(between(p,.605+i*.038,.654+i*.038));
      el.style.opacity=String(fade);
      el.disabled=fade<.8;
    });
    if(p<.60 && activeNote!==null)noteAt(null);
    pin.style.setProperty('--plan-progress',p);
    const title=p<.26?'Introduction':p<.49?'Wall layout':p<.55?'Furniture':p<.665?'Dimensions':'Plan notes';
    if(stagesLabel.textContent!==title)stagesLabel.textContent=title;
  }

  const updateSeal = createSeal(find('.studio-seal'), header, reduce);
  const updateFolio = createFolioScenes(schedule, reduce);
  const updateStudies = installFieldStudies(schedule, reduce);
  const tower=find('.tower-study'), towerSheet=find('.tower-sheet'), sun=find('.study-sun');
  const workflow=all('.workflow-row');
  const climate=all('.climate-card');
  // Each card's section line is measured in the drawing's own coordinate space.
  const sectionNames = ['Verandah', 'Courtyard', 'Openings', 'Landing'];
  const fineInput = matchMedia('(hover:hover) and (pointer:fine)');
  const sections = climate.map((card,i) => {
    const svg = card.querySelector('svg');
    const line = document.createElementNS(svg.namespaceURI,'g');
    line.setAttribute('class','climate-section-line');
    line.innerHTML='<path d="M0 0H232"/><rect x="153" y="-8" width="77" height="16"/><text x="191" y="3"></text>';
    line.querySelector('text').textContent = sectionNames[i];
    svg.append(line);
    const state = {line, y:90, pointer:null};
    svg.addEventListener('pointermove',e => {
      if(!fineInput.matches || e.pointerType==='touch' || reduce.matches)return;
      const matrix=svg.getScreenCTM();
      if(matrix){state.pointer=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()).y;schedule()}
    },{passive:true});
    const reset=()=>{state.pointer=null;schedule()};
    svg.addEventListener('pointerleave',reset);
    svg.addEventListener('pointercancel',reset);
    return state;
  });
  function updatePlates(){
    const r=tower.getBoundingClientRect();
    if(r.top<innerHeight&&r.bottom>0){
      const p=reduce.matches?1:clamp((innerHeight-r.top)/(innerHeight*.48+r.height*.62));
      towerSheet.style.setProperty('--dip',(87-71*p)+'%');
      sun.setAttribute('transform','translate(0 '+((1-p)*77).toFixed(1)+')');
    }
    for(const [i,card] of climate.entries()){
      const bounds=card.getBoundingClientRect();
      if(bounds.top>innerHeight||bounds.bottom<0)continue;
      const enter=reduce.matches?1:smooth(between((innerHeight-bounds.top)/(bounds.height+innerHeight*.19),i*.035,.98));
      card.style.setProperty('--lift',(1-enter).toFixed(4));
      const section=sections[i];
      const target=reduce.matches?90:Math.max(16,Math.min(164,section.pointer??(144-82*enter)));
      section.y+=(target-section.y)*(section.pointer===null?1:.2);
      section.line.setAttribute('transform','translate(0 '+section.y.toFixed(2)+')');
      if(Math.abs(target-section.y)>.12)schedule();
    }
    for(const row of workflow){
      const box=row.getBoundingClientRect();
      if(box.top>innerHeight+10||box.bottom<0)continue;
      const q=reduce.matches?1:clamp((innerHeight*.91-box.top)/(Math.min(innerHeight,box.height)*.89+innerHeight*.12));
      row.style.setProperty('--trace',1-between(q,0,.62));
      row.style.setProperty('--tag',smooth(between(q,.39,.78)));
      row.style.setProperty('--section',1-smooth(between(q,.03,.83)));
    }
  }
  let frame=0;
  function paint(){frame=0;updatePlan();updateSeal();updatePlates();updateFolio();updateStudies()}
  function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',()=>{previous=-1;schedule()},{passive:true});
  reduce.addEventListener('change',()=>{if(reduce.matches)endOpening();previous=-1;schedule()});
  mobile.addEventListener('change',()=>{previous=-1;schedule()});
  window.addEventListener('pageshow',schedule);schedule();

  // Close and reopen a rectangular sheet around an internal navigation jump.
  // The surrounding paper is opaque only during the covered change of position.
  const shutter=document.createElement('div');
  shutter.className='sheet-shutter';shutter.setAttribute('aria-hidden','true');
  shutter.innerHTML='<i></i><i></i><i></i><i></i>';document.body.append(shutter);
  let shutterFrame=0, pendingTarget=null;
  const setAperture=q=>shutter.style.setProperty('--aperture',q.toFixed(4));
  function releaseShutter(){cancelAnimationFrame(shutterFrame);shutterFrame=0;pendingTarget=null;shutter.hidden=true}
  releaseShutter();
  function activateTarget(target,hash){
    const top=target===document.body?0:window.scrollY+target.getBoundingClientRect().top-header.offsetHeight;
    window.scrollTo({top,behavior:'instant'});
    if(location.hash!==hash)history.pushState(null,'',hash);
    if(!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');
    target.focus({preventScroll:true});
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');
    if(!link||link.classList.contains('skip')||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||reduce.matches)return;
    const hash=link.getAttribute('href'),target=document.getElementById(hash.slice(1));
    if(!target)return;
    const distance=Math.abs(target.getBoundingClientRect().top-header.offsetHeight);
    if(distance<innerHeight*.45)return;
    e.preventDefault();endOpening();releaseShutter();shutter.hidden=false;pendingTarget=target;
    const start=performance.now();let arrived=false;
    setAperture(0);
    function tick(now){
      const t=now-start;
      if(t>=800&&!arrived){activateTarget(target,hash);arrived=true}
      setAperture(t<800?smooth(t/800):1-smooth(between(t,800,1600)));
      if(t<1600)shutterFrame=requestAnimationFrame(tick);else releaseShutter();
    }
    shutterFrame=requestAnimationFrame(tick);
  });
  window.addEventListener('popstate',releaseShutter);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&pendingTarget)releaseShutter()});

  const precise=matchMedia('(hover:hover) and (pointer:fine)');
  const trail=document.createElement('div');
  trail.className='pointer-trail';trail.setAttribute('aria-hidden','true');
  const grains=Array.from({length:6},(_,i)=>{const dot=document.createElement('i');dot.style.opacity=String(.82-i*.115);trail.append(dot);return {dot,x:0,y:0,size:1-i*.10}});
  document.body.append(trail);
  let cursorFrame=0,px=0,py=0,visible=false;
  function updateCursor(){
    cursorFrame=0;let x=px,y=py,more=false;
    for(const grain of grains){
      grain.x+=(x-grain.x)*.52;grain.y+=(y-grain.y)*.52;
      more ||= Math.abs(grain.x-x)+Math.abs(grain.y-y)>.18;
      grain.dot.style.transform='translate('+grain.x.toFixed(1)+'px,'+grain.y.toFixed(1)+'px) scale('+grain.size+')';
      x=grain.x;y=grain.y;
    }
    if(more&&visible)cursorFrame=requestAnimationFrame(updateCursor);
  }
  document.addEventListener('pointermove',e=>{
    if(!precise.matches||reduce.matches||e.pointerType==='touch')return;
    px=e.clientX-3;py=e.clientY-3;
    trail.classList.toggle('over-control',Boolean(e.target.closest('a,button,summary')));
    trail.classList.toggle('over-dark',Boolean(e.target.closest('.nav-enquire,.solid-link,.workflow-band,.plan-index strong')));
    if(!visible){for(const g of grains){g.x=px;g.y=py}visible=true;trail.classList.add('visible')}
    if(!cursorFrame)cursorFrame=requestAnimationFrame(updateCursor);
  },{passive:true});
  document.addEventListener('pointerdown',()=>trail.classList.add('aiming'));
  window.addEventListener('pointerup',()=>trail.classList.remove('aiming'));
  document.addEventListener('pointerleave',()=>{visible=false;trail.classList.remove('visible','aiming')});
})();
