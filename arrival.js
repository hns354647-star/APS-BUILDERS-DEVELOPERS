const clamp = n => Math.min(1,Math.max(0,n));
const out = t => 1-(1-t)**2;
const between = (v,a,b) => clamp((v-a)/(b-a));

// Solve the horizontal position of the aperture's cubic Bézier to keep
// the cut in the paper and both moving rules on exactly the same frame.
function aperture(p){
  if(p===0||p===1)return p;
  let lo=0,hi=1;
  for(let i=0;i<12;i++){
    const t=(lo+hi)*.5, u=1-t;
    const x=3*u*u*t+1.32*u*t*t+t*t*t;
    if(x<p)lo=t;else hi=t;
  }
  const t=(lo+hi)*.5;return t*t*(3-2*t);
}

function installRulers(drawing,reduced){
  const rulers=drawing.querySelector('.drawing-rulers');
  const output=rulers.querySelector('output'),fine=matchMedia('(hover:hover) and (pointer:fine)');
  let frame=0,active=false,x=0,y=0,tx=0,ty=0,w=0,h=0;
  function stop(){active=false;cancelAnimationFrame(frame);frame=0;drawing.classList.remove('rulers-on')}
  function draw(){
    frame=0;
    const dx=tx-x,dy=ty-y;
    x+=dx*.30;y+=dy*.30;
    const edge=clamp(Math.min(x,w-x,y,h-y)/40);
    rulers.style.setProperty('--rx',x.toFixed(1)+'px');
    rulers.style.setProperty('--ry',y.toFixed(1)+'px');
    rulers.style.setProperty('--rule-alpha',(.06+.16*edge).toFixed(2));
    rulers.style.setProperty('--target-scale',(1.2-.2*edge).toFixed(2));
    rulers.classList.toggle('label-left',x>w-118);
    rulers.classList.toggle('label-above',y>h-32);
    output.textContent='X '+Math.round(x)+'  Y '+Math.round(y);
    if(active&&Math.abs(dx)+Math.abs(dy)>.45)frame=requestAnimationFrame(draw);
  }
  drawing.addEventListener('pointermove',e=>{
    if(!fine.matches||reduced.matches||e.pointerType==='touch'||e.target.closest('aside')){stop();return}
    const rect=drawing.getBoundingClientRect();w=rect.width;h=rect.height;
    tx=clamp((e.clientX-rect.left)/w)*w;ty=clamp((e.clientY-rect.top)/h)*h;
    if(!active){x=tx;y=ty;active=true;drawing.classList.add('rulers-on')}
    if(!frame)frame=requestAnimationFrame(draw);
  },{passive:true});
  drawing.addEventListener('pointerleave',stop);drawing.addEventListener('pointercancel',stop);
  window.addEventListener('scroll',stop,{passive:true});reduced.addEventListener('change',stop);
}

export function installArrival(reduced){
  const root=document.documentElement, overlay=document.querySelector('.opening'), page=document.querySelector('.page');
  const drawing=document.querySelector('#drawing'),plane=drawing.querySelector('.elevation-plane');
  const art=overlay.querySelector('.opening-art'),counter=overlay.querySelector('.datum-upper span');
  const strokes=[...art.querySelectorAll('path')],log=[...overlay.querySelectorAll('.arrival-log li')];
  const lastDash=new Array(strokes.length);
  const replay=document.querySelector('.arrival-replay'),skip=overlay.querySelector('.arrival-skip');
  let frame=0,run=false,replaying=false,start=0,bounds=null,origin=0;
  function layout(){
    if(!run)return;
    bounds=plane.getBoundingClientRect();
    art.style.cssText='left:'+bounds.left+'px;top:'+bounds.top+'px;width:'+bounds.width+'px;height:'+bounds.height+'px';
  }
  function finish(){
    if(!run&&!root.classList.contains('intro-playing'))return;
    run=false;cancelAnimationFrame(frame);frame=0;
    root.classList.remove('intro-playing','intro-reveal');
    page.inert=false;
    if(replaying||document.activeElement===skip)replay.focus({preventScroll:true});
    replaying=false;
  }
  function tick(now){
    if(!run)return;
    if(Math.abs(window.scrollY-origin)>20||reduced.matches)return finish();
    const time=now-start;
    const progress=time<=3000?.6*out(clamp(time/3000)):.6+.4*out(between(time,3000,5500));
    const split=aperture(between(time,5500,6300));
    const base=bounds.top+bounds.height*(.87-.38*progress);
    const upper=base*(1-split),lower=base+(innerHeight-base)*split;
    overlay.style.setProperty('--slit-top',upper.toFixed(2)+'px');
    overlay.style.setProperty('--slit-bottom',lower.toFixed(2)+'px');
    overlay.style.setProperty('--rule-width',(100*progress).toFixed(2)+'%');
    overlay.style.setProperty('--annotation-fade',String(1-between(time,5350,5760)));
    counter.textContent=Math.min(time<5500?99:100,Math.round(progress*100))+'%';
    for(let i=0;i<strokes.length;i++){
      const p=between(time,i*3000/(strokes.length-1),1300+i*3000/(strokes.length-1));
      const dash=(1-out(p)).toFixed(3);
      if(lastDash[i]!==dash){
        strokes[i].style.strokeDashoffset=dash;
        lastDash[i]=dash;
      }
    }
    log.forEach((line,i)=>line.classList.toggle('is-drawn',time>=470+i*305));
    if(time>=5500)root.classList.add('intro-reveal');
    if(time>=6350)return finish();
    frame=requestAnimationFrame(tick);
  }
  function begin(repeat){
    if(reduced.matches||innerHeight<=510)return finish();
    if(repeat)window.scrollTo({top:0,behavior:'instant'});
    if(!repeat&&scrollY>20)return finish();
    cancelAnimationFrame(frame);
    run=true;replaying=repeat;origin=window.scrollY;start=performance.now();
    overlay.style.removeProperty('--annotation-fade');
    root.classList.remove('intro-reveal');root.classList.add('intro-playing');
    page.inert=true;layout();tick(start);
    if(repeat)skip.focus({preventScroll:true});
  }
  skip.addEventListener('click',finish);replay.addEventListener('click',()=>begin(true));
  window.addEventListener('wheel',()=>{if(run)finish()},{passive:true});
  window.addEventListener('touchmove',()=>{if(run)finish()},{passive:true});
  document.addEventListener('keydown',e=>{if(run&&['Escape','Tab','PageDown','ArrowDown',' '].includes(e.key))finish()});
  window.addEventListener('pagehide',finish);
  new ResizeObserver(layout).observe(plane);
  window.addEventListener('resize',()=>{if(run&&innerHeight<=510)finish();else layout()},{passive:true});
  if(root.classList.contains('intro-playing'))begin(false);
  clearTimeout(window.apsIntroGuard);
  installRulers(drawing,reduced);

  const ticker=document.querySelector('.hero-ticker'),toggle=ticker.querySelector('button');
  toggle.addEventListener('click',()=>{
    const paused=toggle.getAttribute('aria-pressed')!=='true';
    ticker.classList.toggle('ticker-paused',paused);
    toggle.setAttribute('aria-pressed',String(paused));
    toggle.setAttribute('aria-label',paused?'Resume practice ticker':'Pause practice ticker');
  });
  new IntersectionObserver(([entry])=>ticker.classList.toggle('ticker-outside',!entry.isIntersecting)).observe(ticker);
  return finish;
}

// Preserve word wrapping and the accessible heading while darkening each glyph with scroll.
export function makeInkHeading(el){
  const letters=[];
  el.setAttribute('aria-label',el.innerText.replace(/\s+/g,' ').trim());
  for(const child of [...el.childNodes]){
    if(child.nodeType!==Node.TEXT_NODE)continue;
    const fragment=document.createDocumentFragment();
    for(const term of child.textContent.split(/(\s+)/)){
      if(!term.trim()){fragment.append(term);continue}
      const word=document.createElement('span');word.className='ink-word';word.setAttribute('aria-hidden','true');
      for(const char of term){
        const glyph=document.createElement('span');glyph.textContent=char;word.append(glyph);letters.push(glyph);
      }
      fragment.append(word);
    }
    child.replaceWith(fragment);
  }
  let last=-1;
  return function(p){
    const step=Math.round(p*160);if(step===last)return;last=step;
    letters.forEach((glyph,i)=>{
      const q=clamp((p*1.30 - i/Math.max(1,letters.length-1))/.30);
      glyph.style.color='rgb('+[125-88*q,127-90*q,114-83*q].map(Math.round).join(' ')+')';
    });
  };
}

