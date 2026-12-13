// Orthographic model space uses metres. X runs along the frontage, Y is height,
// and positive Z faces the verandah. Both renderers use the same faces and camera.
const clamp = n => Math.min(1, Math.max(0, n));
const mix = (a, b, t) => a + (b - a) * t;
function ease(a, b, p) {
  const t = clamp((p - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const materials = {
  base: ['#d8d7c6','#b1b19e','#c1c1ad'], floor: ['#e8e4d6','#a9aa9c','#cac8b7'],
  stone: ['#ebeadf','#bec1af','#d1d2bf'], white: ['#faf7ec','#b6b9a9','#dcddd0'],
  roof: ['#ede9dc','#929685','#c4c5b3'], wood: ['#c3a487','#876c51','#a58a6c'],
  pane: ['#aabbb4','#738785','#8b9c95'], iron: ['#5e665b','#485148','#535b50'],
  leaf: ['#a2ae85','#718165','#88966e'], soil: ['#b1b49b','#969b80','#a3a68d'],
  dark: ['#575e51','#444a41','#535a4f']
};
const ink = '#55594d';
const rgbaCache = new Map();
function rgb(hex) {
  if (!rgbaCache.has(hex)) {
    const n = parseInt(hex.slice(1),16);
    rgbaCache.set(hex,[(n>>16)/255,((n>>8)&255)/255,(n&255)/255]);
  }
  return rgbaCache.get(hex);
}
const wallRuns = [
  [-6.25,-3.5,-1.75,-3.5],[-6.25,-3.5,-6.25,2.8],[-6.25,2.8,-4.85,2.8],[-2.65,2.8,-1.75,2.8],
  [-1.75,-3.5,-1.75,-1.45],[-1.75,.42,-1.75,2.8],[-6.25,-.5,-4.05,-.5],
  [-3.15,-.5,-1.75,-.5],[-1.75,-3.5,2.05,-3.5],[-1.75,-1.42,2.05,-1.42],
  [2.05,-3.5,6.25,-3.5],[6.25,-3.5,6.25,2.8],[2.05,-3.5,2.05,-1.38],
  [2.05,.25,2.05,2.8],[2.05,2.8,2.85,2.8],[5.4,2.8,6.25,2.8],[2.05,-.58,3.75,-.58],[4.65,-.58,6.25,-.58]
];
const anchorPoints = {court:[.1,.18,.65], gallery:[-4.1,.45,3.62], screen:[4.35,3.98,1.7]};
function makeGL() {
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,depth:true});
  if (!gl) return null;
  function shader(type, source) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh,source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw new Error('Model shader unavailable');
    return sh;
  }
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec3 position;attribute vec3 pigment;varying vec3 color;void main(){gl_Position=vec4(position,1.);color=pigment;}'));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 color;void main(){gl_FragColor=vec4(color,1.);}'));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  const pos=gl.getAttribLocation(program,'position'), col=gl.getAttribLocation(program,'pigment');
  gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(col);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0,0,0,0);
  return function paint(ctx,faces,project,w,h,dpr) {
    if (gl.isContextLost()) return false;
    if(surface.width!==Math.round(w*dpr)||surface.height!==Math.round(h*dpr)){surface.width=Math.round(w*dpr);surface.height=Math.round(h*dpr);}
    gl.viewport(0,0,surface.width,surface.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const triangles=[],lines=[];
    for(const face of faces){
      const points=face.vertices.map(v=>{const [x,y,z]=project(...v);return [x/w*2-1,1-y/h*2,-z/35]});
      const fill=rgb(face.fill);
      for(let i=1;i<points.length-1;i++)for(const pi of [0,i,i+1])triangles.push(...points[pi],...fill);
      if(face.edge){
        const stroke=rgb(face.edge);
        for(let i=0;i<points.length;i++)lines.push(...points[i],...stroke,...points[(i+1)%points.length],...stroke);
      }
    }
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(triangles),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,triangles.length/6);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lines),gl.DYNAMIC_DRAW);gl.drawArrays(gl.LINES,0,lines.length/6);
    ctx.drawImage(surface,0,0,w,h);
    return true;
  };
}
export function createHouseModel(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx) return null;
  let paintGL;
  try{paintGL=makeGL()}catch{paintGL=null}
  let w=1,h=1,dpr=1;
  function size(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    dpr=Math.min(window.devicePixelRatio||1,w<600?1.65:1.8);
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  }
  function render(p,selected) {
    if(!w||!h)return {};
    const assemble=ease(.025,.24,p);
    const rise=ease(.28,.53,p), upper=ease(.385,.6,p), roof=ease(.47,.62,p);
    const split=ease(.56,.72,p)*(1-ease(.77,.92,p));
    const finish=ease(.77,.985,p);
    const az=mix(.008,.61,ease(.24,.56,p))-.2*split-.94*finish;
    const elevation=mix(1.565,.51,ease(.24,.55,p))+.14*split-.14*finish;
    const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(elevation),se=Math.sin(elevation);
    const k=Math.min(w/(w<600?19.6:23.5),h/(15.4+split*3.6))*(1+.09*rise);
    const baseY=h*.50+k*(1.8*rise+1.65*split);
    function project(x,y,z){const d=x*sa+z*ca;return [w*.5+(x*ca-z*sa)*k,baseY+(d*se-y*ce)*k,d*ce+y*se]}
    const faces=[];
    function face(vertices,fill,edge=ink){faces.push({vertices,fill,edge})}
    function box(x,y,z,dx,dy,dz,material,edge=ink){
      if(dx<.001||dy<.001||dz<.001)return;
      const [top,left,front]=materials[material];
      const X=x+dx,Y=y+dy,Z=z+dz;
      const v=[[x,y,z],[X,y,z],[X,y,Z],[x,y,Z],[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]];
      face([v[4],v[5],v[6],v[7]],top,edge);
      if(sa>=0)face([v[1],v[2],v[6],v[5]],left,edge);else face([v[0],v[3],v[7],v[4]],left,edge);
      if(ca>=0)face([v[3],v[2],v[6],v[7]],front,edge);else face([v[0],v[1],v[5],v[4]],front,edge);
    }
    function stroke(points,color,width=.8,dash=[],alpha=1){
      ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.globalAlpha=clamp(alpha);
      ctx.beginPath();points.forEach((v,i)=>{const [x,y]=project(...v);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();ctx.restore();
    }
    function inkPath(points,fill,color,width=.65){
      ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
      if(color){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#eaeae0';ctx.fillRect(0,0,w,h);
    // Ground-plane survey grid extends past the trim like a plotted drawing.
    const gridSpan=Math.ceil(Math.max(w/k,h/(k*Math.max(.18,se)))+12);
    for(let i=-gridSpan;i<=gridSpan;i++){
      const major=i%4===0;
      stroke([[i,-.21,-gridSpan],[i,-.21,gridSpan]],major?'#c6cabb':'#d9dbd0',major?.85:.5);
      stroke([[-gridSpan,-.21,i],[gridSpan,-.21,i]],major?'#c6cabb':'#d9dbd0',major?.85:.5);
    }
    stroke([[-8.2,-.18,-5.55],[8.2,-.18,-5.55],[8.2,-.18,5.55],[-8.2,-.18,5.55],[-8.2,-.18,-5.55]],'#989f8e',1,[4,4]);
    for(const x of [-8.2,8.2])for(const z of [-5.55,5.55]){
      stroke([[x-.3,-.17,z],[x+.3,-.17,z]],'#9f5839',1.2);
      stroke([[x,-.17,z-.3],[x,-.17,z+.3]],'#9f5839',1.2);
    }
    // A warm, offset footprint anchors the miniature on its drawing sheet.
    if(rise>.01){
      ctx.save();ctx.globalAlpha=.14*rise;
      inkPath([[-7,0,-4.35],[7,0,-4.35],[8.4,0,-3.7],[8.4,0,5.1],[-6.2,0,5.1]].map(v=>project(...v)),'#636957');
      ctx.restore()
    }
    box(-7,-.15,-4.4,14,.17,8.8,'base');
    box(-6.45,.02,-3.76,4.75,.14,6.73,'floor');
    box(1.87,.02,-3.76,4.63,.14,6.73,'floor');
    box(-1.69,.02,-3.76,3.56,.14,2.44,'floor');
    box(-6.51,.03,2.96,13,.13,1.12,'wood');
    for(let j=0;j<8;j++)box(-6.5,.161,3.02+j*.135,13,.008,.013,'wood',null);
    box(-1.38,.025,-1.15,2.93,.09,3.69,'soil');
    for(let i=0;i<6;i++)box(-.64,.12,-.85+i*.57,.88,.025,.38,'floor');
    for(let i=0;i<3;i++)box(-4.6,-.13+i*.053,4.15-i*.24,2.65,.075,.3,'stone');
    const wallHeight=.075+2.23*rise;
    wallRuns.forEach(([x1,z1,x2,z2],i)=>{
      const local=ease(.018+(i%5)*.015,.21+(i%5)*.013,p);
      const dir=Math.atan2((z1+z2)/2+.1,(x1+x2)/2);
      const offset=(1-local)*(1.35+.46*(i%4));
      let x=Math.min(x1,x2)+Math.cos(dir)*offset;
      let z=Math.min(z1,z2)+Math.sin(dir)*offset;
      const dx=Math.abs(x2-x1),dz=Math.abs(z2-z1);
      const material=rise<.12?(assemble>.8?'dark':'floor'):'white';
      box(x-.08,.17,z-.08,dx+.16,wallHeight,dz+.16,material);
    });
    if(assemble>.15){
      const t=ease(.13,.27,p);
      // Low furnishings remain inside their rooms through the cutaway.
      function bed(x,z){box(x,.17,z,1.55,.24*t,2.05,'wood');box(x+.05,.17+.24*t,z+.04,1.45,.13*t,1.95,'floor');box(x+.13,.17+.37*t,z+.1,1.28,.12*t,.42,'white')}
      bed(-5.7,-3.1);bed(4.35,-3.05);
      box(2.64,.17,.84,2.08,.42*t,1.01,'wood');
      for(let i=0;i<3;i++){box(2.68+i*.72,.17,.31,.39,.22*t,.4,'floor');box(2.68+i*.72,.17,1.98,.39,.22*t,.4,'floor')}
      box(-5.88,.17,.45,2.1,.32*t,.78,'floor');box(-5.89,.17,.41,2.18,.57*t,.16,'stone');
    }
    if(rise>.005){
      for(const x of [-6.29,-3.25,-.22,2.82,6.15])box(x,.16,3.58,.16,wallHeight,.16,'stone');
      function glazing(x,z,wide,y,height){
        box(x,y,z,wide,height,.07,'pane');
        for(let i=0;i<=3;i++)box(x+i*wide/3-.025,y,z+.06,.052,height,.065,'iron',null);
        box(x,y+height*.70,z+.065,wide,.045,.06,'iron',null);
      }
      for (const x of [-6.355,6.331]) {
        for(const z of [-2.74,.42]){
          box(x,.17+.72*rise,z,.025,1.12*rise,1.6,'pane');
          box(x-.012,.17+.72*rise,z+.78,.05,1.12*rise,.045,'iron',null);
          box(x-.045,.17+.65*rise,z-.06,.12,.067*rise,1.71,'stone');
        }
      }
      glazing(-4.85,2.74,2.2,.17,2.1*rise);glazing(2.85,2.74,2.55,.17,2.1*rise);
      const firstY=.19+wallHeight+split*.58;
      box(-6.65,firstY,-3.96,5.13,.19*upper,8.02,'roof');
      box(1.63,firstY,-3.96,5.04,.19*upper,8.02,'roof');
      box(-1.53,firstY,-3.96,3.16,.19*upper,2.76,'roof');
      box(-1.53,firstY,2.89,3.16,.19*upper,1.17,'roof');
      const secondY=firstY+.19*upper+split*1.06;
      const upperH=1.96*upper;
      if(upper>.003){
        box(-6.22,secondY,-3.53,.16,upperH,4.32,'white');
        box(-6.21,secondY,-3.51,12.4,upperH,.16,'white');
        box(-1.86,secondY,-3.35,.15,upperH,4.02,'stone');
        box(6.07,secondY,-3.53,.16,upperH,5.13,'white');
        box(1.94,secondY,-3.38,.14,upperH,4.95,'stone');
        glazing(-6.02,.72,4.14,secondY,upperH*.94);
        glazing(2.04,1.17,4.05,secondY,upperH*.95);
        glazing(-1.65,-1.69,3.57,secondY,upperH*.92);
        for(let i=0;i<21;i++)box(1.97+i*.211,secondY,1.65,.071,upperH,.24,'wood');
        for(let i=0;i<15;i++)box(-6.2+i*.315,secondY,1,.024,.67*upper,.035,'iron',null);
        box(-6.22,secondY+.67*upper,1,4.51,.043,.055,'iron',null);
      }
      const topY=secondY+upperH+.025+split*1.71;
      if(roof>.002){
        box(-6.58,topY,-3.93,5.02,.22*roof,5.18,'roof');
        box(1.66,topY,-3.93,4.97,.22*roof,5.98,'roof');
        box(-1.56,topY,-3.93,3.22,.22*roof,2.64,'roof');
        for(const [bx,ww,zz] of [[-6.58,5.02,1.25],[1.66,4.97,2.05]]){
          box(bx,topY+.22*roof,-3.93,ww,.095*roof,.075,'white',null);
          box(bx,topY+.22*roof,-3.93,.075,.095*roof,zz+3.93,'white',null);
          box(bx+ww-.075,topY+.22*roof,-3.93,.075,.095*roof,zz+3.93,'white',null);
          for(let j=1;j<=5;j++)box(bx+j*ww/6,topY+.22*roof,-3.85,.014,.006,zz+3.78,'stone',null);
        }
      }
      if(split>.08)for(const x of [-6.17,6.16])for(const z of [-3.48,1.24])stroke([[x,.18,z],[x,topY+.35,z]],'#b66142',.9,[4,4],split);
    }
    function palm(x,z,height,r,angle){
      const t=ease(.17,.42,p);if(t<.01)return;
      const H=height*t;
      box(x-.048,.14,z-.048,.096,H,.096,'wood',null);
      for(let j=0;j<9;j++){
        const a=angle+j*2.399, len=r*(.78+.14*Math.sin(j*2.1)), endX=Math.cos(a)*len,endZ=Math.sin(a)*len;
        const sideX=-Math.sin(a)*.19*r,sideZ=Math.cos(a)*.19*r, y=H+.14;
        const mid=[x+endX*.49,y+.19*r*t,z+endZ*.49],end=[x+endX,y-.31*r*t,z+endZ];
        const left=[mid[0]+sideX,mid[1]-.10*r,mid[2]+sideZ],right=[mid[0]-sideX,mid[1]-.10*r,mid[2]-sideZ];
        face([[x,y,z],left,mid],j%2?'#8d9c79':'#a5b28b',null);face([[x,y,z],mid,right],'#798b6c',null);
        face([mid,left,end],'#8f9f7c',null);face([mid,end,right],'#798c6d',null);
      }
    }
    palm(.67,.53,2.07,1.11,.8);palm(-.98,1.78,1.09,.6,.2);palm(7.13,-2.91,4.23,1.5,.4);palm(-7.08,-1.57,3.51,1.29,.9);
    const painted=paintGL?.(ctx,faces,project,w,h,dpr);
    if(!painted){
      const items=faces.map(f=>{const points=f.vertices.map(v=>project(...v));return {points,fill:f.fill,edge:f.edge,depth:points.reduce((s,v)=>s+v[2],0)/points.length}});
      items.sort((a,b)=>a.depth-b.depth);
      items.forEach(f=>inkPath(f.points,f.fill,f.edge,Math.max(.45,k*.017)));
    }
    // All callouts share the camera transform used for the physical model.
    const result={};
    for(const [key,v] of Object.entries(anchorPoints)){
      const [x,y,z]=v;
      const height=key==='screen'?(.17+wallHeight+.19*upper+(y-2.65)*upper+split*1.64):y;
      const [px,py]=project(x,height,z);
      result[key]=[px,py];
    }
    if(selected==='gallery'){
      const pts=[[-3.62,.24,4.42],[-3.62,.24,3.51],[.05,.24,3.51],[.05,.24,2.48]];
      stroke(pts,'#c54627',2,[4,3]);
    }
    if(selected==='court')stroke([[-1.45,.22,-1.21],[1.65,.22,-1.21],[1.65,.22,2.7],[-1.45,.22,2.7],[-1.45,.22,-1.21]],'#c54627',2,[4,3]);
    if(selected==='screen')stroke([[2.04,.2+wallHeight+split*1.64,1.94],[6.17,.2+wallHeight+split*1.64,1.94]],'#c54627',2.5);
    if(p>.13 && p<.38){
      const alpha=ease(.13,.23,p)*(1-ease(.28,.38,p));
      for(const [hx,hz,r,sign] of [[-4.02,-.49,.87,1],[3.77,-.57,.86,-1],[-1.72,.38,.85,-1]]){
        const arc=Array.from({length:15},(_,i)=>[hx+r*Math.cos(i*Math.PI/28),.2,hz+sign*r*Math.sin(i*Math.PI/28)]);
        stroke(arc,'#747d69',.8,[],alpha);
        stroke([[hx,.2,hz],[hx,.2,hz+sign*r]],'#515a4b',1,[],alpha);
      }
    }
    // Plotted dimensions and a north pointer complete the survey view.
    const dimAlpha=1-ease(.28,.49,p);
    if(dimAlpha>.01){
      const z=4.98;stroke([[-6.25,0,z],[6.25,0,z]],'#69715e',.85,[],dimAlpha);
      for(const x of [-6.25,6.25]){stroke([[x,0,z-.39],[x,0,z+.27]],'#69715e',1,[],dimAlpha);stroke([[x-.12,0,z+.12],[x+.12,0,z-.12]],'#69715e',1,[],dimAlpha)}
      const [tx,ty]=project(0,0,z);ctx.save();ctx.globalAlpha=dimAlpha;ctx.fillStyle='#eaeae0';ctx.fillRect(tx-25,ty-6,50,12);ctx.fillStyle='#59614f';ctx.textAlign='center';ctx.font='10px monospace';ctx.fillText('12.50 m',tx,ty+4);ctx.restore();
    }
    const nx=w-29,ny=38;
    ctx.save();ctx.translate(nx,ny);ctx.rotate(-az);ctx.fillStyle='#6c7463';ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(3.2,5);ctx.lineTo(0,2);ctx.lineTo(-3.2,5);ctx.fill();ctx.restore();ctx.fillStyle='#5c6254';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('N',nx,ny-15);
    return result;
  }
  size();
  return {size,render};
}
