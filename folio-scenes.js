import {makeInkHeading} from './arrival.js';
const NS = 'http://www.w3.org/2000/svg';
const clamp = n => Math.max(0,Math.min(1,n));
const between = (p,a,b) => clamp((p-a)/(b-a));
const ease = t => t*t*(3-2*t);
function element(tag,attrs,parent){
  const node=document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  parent.append(node);return node;
}

export function createSeal(section,header,reduced){
  const pin=section.querySelector('.seal-pin'),face=pin.querySelector('.logo-face'),trace=pin.querySelector('.logo-trace');
  const sides=pin.querySelector('.logo-depth');
  const layers=Array.from({length:16},(_,i)=>element('use',{href:'#aps-contour',fill:i<2?'#424337':'#727467'},sides));
  // Every depth slice references the same contours, including the negative space in the tower.
  let last=-1;
  return function(){
    const rect=section.getBoundingClientRect();
    if(rect.bottom<0||rect.top>innerHeight)return;
    const p=reduced.matches?1:clamp((header.offsetHeight-rect.top+innerHeight*.22)/(Math.max(1,section.offsetHeight-pin.offsetHeight)+innerHeight*.20));
    if(Math.abs(last-p)<.0002)return;
    last=p;
    const tilt=ease(between(p,.20,.63))*(1-ease(between(p,.66,.97)));
    const pitch=-.69*tilt, yaw=.60*tilt, cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch),sp=Math.sin(pitch);
    const relief=76*ease(between(p,.22,.69)), cx=608,mid=408;
    const matrix=z=>{
      const dx=cx-cy*cx+sy*z,dy=mid-sp*sy*cx-cp*mid-sp*cy*z;
      return 'matrix('+[cy,sp*sy,0,cp,dx,dy].map(x=>x.toFixed(4)).join(' ')+')';
    };
    for(let i=0;i<layers.length;i++)layers[i].setAttribute('transform',matrix(-relief*(1-i/layers.length)));
    sides.style.opacity=String(ease(between(p,.30,.55))*(tilt>.002?1:0));
    face.setAttribute('transform',matrix(0));trace.setAttribute('transform',matrix(0));
    face.style.opacity=String(ease(between(p,.35,.75)));
    trace.style.strokeDasharray='1';trace.style.strokeDashoffset=String(1-ease(between(p,0,.42)));
    trace.style.opacity=String(1-ease(between(p,.7,.98)));
    pin.style.setProperty('--guide',String(.84*(1-ease(between(p,.53,.95)))));
  };
}

const ink='#31342b', paper='#f4f3e9', light='#e2e2d5', shadow='#9da294', glass='#bcc7bb';
function practiceGeometry(which){
  const faces=[];
  const add=(v,fill,stroke=ink,width=.8)=>faces.push({v,fill,stroke,width});
  function box(x,y,z,w,d,h,side=light,top=paper){
    const X=x+w,Y=y+d,Z=z+h;
    add([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],top);
    add([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],side);
    add([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],shadow);
  }
  box(-79,-52,-4,158,104,4,'#c5c8b8','#e8e8dc');
  if(which===0){
    box(-54,-32,0,83,48,24,light);box(-53,-32,24,83,35,18,paper);
    box(-58,-36,41.8,93,43,2.7,ink);box(-59,0,23,96,24,2.8,ink);
    for(let x=-49;x<29;x+=12)box(x,15.3,3,8,.8,16,glass);
    for(let x=-44;x<29;x+=5.5)box(x,3.3,26,1.15,1.5,14,ink);
    for(let x=-52;x<36;x+=27)box(x,18,0,2,2,23);
    for(let n=0;n<4;n++)box(-55,20+n*3.7,0,36,3.8,4-n*.86);
    box(33,-22,0,25,33,17,light);box(31,-24,17,30,37,2.5);
  }else if(which===1){
    box(-58,-32,0,111,64,8,light);box(-50,-25,8,81,51,63,glass);
    for(let z=9;z<=72;z+=9)box(-53,-27,z,87,55,1.7,light,paper);
    for(let x=-48;x<=31;x+=11)box(x,25.8,9,1.35,1.2,61,ink);
    for(let y=-22;y<25;y+=9)box(30.8,y,9,.95,1.3,61,ink);
    box(-40,-21,72,35,26,5,light);
  }else{
    box(-77,-45,.1,154,89,1,'#b4bdaf','#cbd3c5');
    for(let x=-52;x<=53;x+=51)box(x,-11,0,7,22,24,light);
    box(-76,-16,24,150,31,4,shadow);box(-76,-17,28,150,33,1.2,light);
    for(let x=-75;x<=74;x+=10){box(x,14,29,.85,1,7,ink);box(x,-16,29,.85,1,7,ink)}
    for(const y of [-16,14])box(-76,y,35,150,1.1,1.15,ink);
  }
  return faces;
}
function createPractice(section,schedule){
  const svg=section.querySelector('.service-cut'),ground=svg.querySelector('.service-ground'),volume=svg.querySelector('.service-volume');
  const details=[...section.querySelectorAll('details')];
  let index=-1, faces=[], last=-1;
  const grid=[];
  for(let i=-90;i<=90;i+=15){
    grid.push([[-99,i,-5],[99,i,-5]],[ [i,-75,-5],[i,75,-5] ]);
  }
  const datum=element('path',{fill:'none',stroke:'#c5c7ba','stroke-width':'.6'},ground);
  function select(i){
    if(i===index)return;
    index=i;last=-1;volume.replaceChildren();
    faces=practiceGeometry(i).map(face=>({...face,node:element('polygon',{fill:face.fill,stroke:face.stroke,'stroke-width':face.width,'stroke-linejoin':'round'},volume)}));
    section.querySelector('.service-caption').textContent=details[i].querySelector('summary').textContent.trim();
  }
  select(0);
  details.forEach((d,i)=>d.addEventListener('toggle',()=>{if(d.open){select(i);schedule()}}));
  return function(p){
    if(Math.abs(p-last)<.001)return;
    last=p;
    const yaw=.42+.44*ease(p), pitch=.46+.12*p;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const transform=([x,y,z])=>[220+(x*cy-y*sy)*1.78,173+((x*sy+y*cy)*sp-z*cp)*1.78,(x*sy+y*cy)*cp+z*sp];
    const xy=v=>v[0].toFixed(1)+','+v[1].toFixed(1);
    datum.setAttribute('d',grid.map(pair=>'M'+xy(transform(pair[0]))+'L'+xy(transform(pair[1]))).join(''));
    for(const f of faces){
      const pts=f.v.map(transform);f.node.setAttribute('points',pts.map(xy).join(' '));
      f.depth=pts.reduce((n,v)=>n+v[2],0)/pts.length;
    }
    for(const f of faces.sort((a,b)=>a.depth-b.depth))volume.append(f.node);
  };
}

function createGuide(section,schedule){
  const paths=[
    'M12 20h74v85H12zM12 57h28m14 0h32M51 20v36M22 27h18v19H22zM61 63h17v27H61z',
    'M10 100l12-27 18-8 18-33 29-13M11 109l15-30 20-8 19-31 23-12M17 28l63 7-7 61-61-7zM45 54v20m-10-10h20',
    'M8 91h79M14 87V44l33-22 35 22v43M8 44l39-29 41 29M20 54h55M26 55v28m20-28v28m20-28v28'
  ];
  const leaves=[...section.querySelectorAll('.guide-leaf')];
  leaves.forEach((leaf,i)=>{
    element('rect',{x:0,y:0,width:96,height:123,fill:i===1?'#e3e5d7':paper,stroke:'#686d60'},leaf);
    element('path',{d:paths[i],stroke:'#555b4c','stroke-width':1.2,fill:'none'},leaf);
    element('path',{d:'M10 114h24m5 0h12',stroke:'#999d8f','stroke-width':1},leaf);
    element('rect',{x:78,y:108,width:7,height:7,fill:'#bc4227',class:'guide-focus'},leaf);
  });
  let selected=-1;
  const questions=[...section.querySelectorAll('details')];
  questions.forEach((el,i)=>el.addEventListener('toggle',()=>{if(el.open)selected=i;else if(i===selected)selected=questions.findIndex(q=>q.open);schedule()}));
  return function(p){
    const c=.44+.56*ease(p),s=.32*(1-ease(p)),w=96*c;
    const start=(375-3*w)/2;
    leaves.forEach((el,i)=>{
      const slope=i%2===0?s:-s;
      const y=i===1?23+s*96:23;
      el.setAttribute('transform','matrix('+[c,slope,0,1,start+i*w,y].map(n=>n.toFixed(3)).join(' ')+')');
      el.querySelector('.guide-focus').style.opacity=String(i===selected?1:0);
    });
  };
}

export function createFolioScenes(schedule,reduced){
  const services=document.querySelector('#services'),guide=document.querySelector('#faq');
  const practice=createPractice(services,schedule),fold=createGuide(guide,schedule);
  const practicePlate=document.querySelector('.practice-plate');
  const inkHeading=makeInkHeading(practicePlate.querySelector('h2'));
  const tracked=new Set(),active=new Set();
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){if(entry.isIntersecting)active.add(entry.target);else active.delete(entry.target)}
    schedule();
  },{rootMargin:'90px 0px'});
  function register(el){if(!tracked.has(el)){tracked.add(el);observer.observe(el)}}
  const projectGrid=document.querySelector('#project-grid');
  function cards(){
    for(const el of tracked)if(!el.isConnected){observer.unobserve(el);tracked.delete(el);active.delete(el)}
    for(const el of projectGrid.children)register(el);
    schedule();
  }
  new MutationObserver(cards).observe(projectGrid,{childList:true});
  for(const el of document.querySelectorAll('.hero,.practice-plate,.climate, #projects .section-heading,.project-card,#services,#about .studio-grid,#process .workflow-row,#process .stage-details,#faq,#contact,.footer-drawing'))register(el);
  return function(){
    const vh=innerHeight;
    for(const el of active){
      const r=el.getBoundingClientRect();
      const p=reduced.matches?1:clamp((vh*.96-r.top)/(vh*.43+Math.min(r.height,vh)*.56));
      const travel=reduced.matches?.5:clamp((vh-r.top)/(vh+r.height));
      el.style.setProperty('--enter',ease(p).toFixed(4));el.style.setProperty('--travel',travel.toFixed(4));
      if(el===services)practice(reduced.matches?.64:travel);
      if(el===guide)fold(p);
      if(el===practicePlate)inkHeading(p);
    }
  };
}

