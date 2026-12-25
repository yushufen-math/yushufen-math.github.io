// 紙面透光只作用於填色，摺線、點位與文字維持原有對比。
const paperView = (() => {
  const xray = document.getElementById('chkXray');
  const hosts = document.querySelectorAll('.docked-controls, .stage-banner, #paperOptions');
  const menus = [];
  let mode = 'clear';
  const key = 'fold-math.paper.v2';
  try {
    const saved = localStorage.getItem(key);
    if (['solid','soft','clear'].includes(saved)) mode = saved;
  } catch {}
  function update(value) {
    mode = value;
    menus.forEach(menu => menu.value = value);
    try { localStorage.setItem(key,value); } catch {}
  }
  for (const host of hosts) {
    const label = document.createElement('label');
    label.style.cssText = 'display:inline-flex;align-items:center;gap:7px;font:600 13px/1.4 system-ui;white-space:nowrap;flex:none';
    label.textContent = '紙面';
    const menu = document.createElement('select');
    menu.style.cssText = 'font:inherit;cursor:pointer;border-radius:8px;border:1px solid #86b8b2;background:#effbf8;color:#145e59;padding:5px 7px;width:auto;min-height:32px';
    menu.add(new Option('實色','solid'));
    menu.add(new Option('半透明','soft'));
    menu.add(new Option('高透光','clear'));
    menu.value = mode;
    menus.push(menu);
    label.append(menu);
    if (host.matches('.docked-controls')) {
      label.style.marginBottom = '7px';
      host.prepend(label);
    } else {
      host.style.flexWrap = 'wrap';
      host.append(label);
    }
    menu.addEventListener('change', () => {
      update(menu.value);
      if (xray) {
        xray.checked = mode !== 'solid';
        xray.dispatchEvent(new Event('change'));
      } else window.dispatchEvent(new Event('paperchange'));
    });
  }
  if (xray) {
    xray.checked = mode !== 'solid';
    xray.addEventListener('change', () => update(xray.checked ? (mode === 'solid' ? 'clear' : mode) : 'solid'));
  }
  return {
    opacity(back = false, base = false) {
      if (base && mode === 'clear') return 1;
      if (mode === 'solid') return 1;
      return mode === 'clear' ? (back ? .34 : .43) : (back ? .60 : .72);
    }
  };
})();

// Use the current polygon path so overlays and labels keep their original styles.
function paintPaper(ctx, points, uv, opacity = paperView.opacity()) {
  if (typeof ctx.fillStyle !== 'string' || ctx.fillStyle.startsWith('rgba') || points.length < 3) {
    ctx.fill();
    return;
  }
  // Match the angle lesson: a single translucent fill and faint fibres.
  // Do not darken lower creases with an extra gradient or a panel shadow.
  if (opacity < .5) {
    ctx.save();
    ctx.globalAlpha *= opacity;
    ctx.fill();
    ctx.restore();
    if (Math.abs((points[1].x-points[0].x)*(points[2].y-points[0].y) -
                 (points[1].y-points[0].y)*(points[2].x-points[0].x)) > 24)
      paperGrain(ctx,points,uv,.82*opacity);
    return;
  }
  let lo=Infinity, hi=-Infinity, area=0, prev=points[points.length-1];
  for (const p of points) {
    const d=.6*p.x+.8*p.y;
    lo=Math.min(lo,d);
    hi=Math.max(hi,d);
    area+=prev.x*p.y-prev.y*p.x;
    prev=p;
  }
  const original = ctx.globalAlpha;
  ctx.globalAlpha = original * opacity;
  // Avoid extra passes on very fine tessellation.
  if (!(Math.abs(area)>600 && hi-lo>8)) { ctx.fill(); ctx.globalAlpha = original; return; }
  ctx.save();
  if (!ctx.shadowBlur && Math.abs(area)>4200) {
    ctx.shadowColor='rgba(17,28,46,.16)';
    ctx.shadowOffsetY=2.5;
    ctx.shadowOffsetX=1;
    ctx.shadowBlur=4;
  }
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.shadowColor='transparent';
  ctx.globalAlpha *= opacity;
  const g=ctx.createLinearGradient(.6*lo,.8*lo,.6*hi,.8*hi);
  g.addColorStop(0,'rgba(255,255,250,.23)');
  g.addColorStop(.38,'rgba(255,252,238,.055)');
  g.addColorStop(.85,'rgba(27,40,64,.075)');
  g.addColorStop(1,'rgba(27,40,64,.15)');
  ctx.fillStyle=g;
  ctx.fill();
  paperGrain(ctx,points,uv);
  ctx.clip();
  ctx.lineWidth=2.8;
  ctx.strokeStyle='rgba(255,255,255,.36)';
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = original;
}

// A repeatable translucent relief map. Generate once, never randomize per frame.
const paperGrain = (() => {
  const patterns = new WeakMap();
  let tile;
  function makeTile() {
    const n=512, c=document.createElement('canvas');
    c.width=c.height=n;
    const g=c.getContext('2d'), pixels=g.createImageData(n,n);
    let seed=4711;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const height=new Float32Array(n*n);
    // Periodic, multi-scale pulp density.
    for(const [size,weight] of [[8,13],[32,11],[128,13],[256,14],[512,14]]) {
      const field=Float32Array.from({length:size*size},()=>rand()-.5);
      for(let y=0;y<n;y++){
        const v=y*size/n, a=Math.floor(v)*size,b=(a+size)%field.length,t=v%1;
        for(let x=0;x<n;x++){
          const u=x*size/n,i=Math.floor(u),j=(i+1)%size,f=u%1;
          height[y*n+x]+=weight*((1-t)*((1-f)*field[a+i]+f*field[a+j])+t*((1-f)*field[b+i]+f*field[b+j]));
        }
      }
    }
    for(let i=0;i<height.length;i++){
      const h=height[i],v=h+.48*(h-height[(i+n+1)%height.length]);
      const k=i*4,light=v>0;
      pixels.data[k]=light?255:44;
      pixels.data[k+1]=light?253:37;
      pixels.data[k+2]=light?240:31;
      pixels.data[k+3]=Math.abs(v)*1.05;
    }
    g.putImageData(pixels,0,0);
    for(let i=0;i<5600;i++){
      const x=rand()*n,y=rand()*n,a=rand()*Math.PI,l=2+12*rand()**3;
      const dx=l*Math.cos(a),dy=l*Math.sin(a),curl=rand()-.5;
      g.strokeStyle=rand()<.58?'rgba(255,255,245,.26)':'rgba(58,40,25,.13)';
      g.lineWidth=.35+rand()*.8;
      g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+dx*.5-dy*curl*.35,y+dy*.5+dx*curl*.35,x+dx,y+dy);
      g.stroke();
    }
    return c;
  }
  return function grain(ctx,pts,uv,opacity=.78){
    if(pts.length<3)return;
    const p=pts[0];
    let a=.85,b=0,c=0,d=.85,e=p.x,f=p.y;
    if(uv){
      // Recover the local paper-to-screen transform, including reversed faces.
      const o=uv[0];
      let j=1,k=2,max=0,dist=0;
      for(let i=1;i<uv.length;i++){
        const r=(uv[i].x-o.x)**2+(uv[i].y-o.y)**2;
        if(r>dist){dist=r;j=i}
      }
      const u=uv[j].x-o.x,v=uv[j].y-o.y;
      for(let i=1;i<uv.length;i++){
        const det=u*(uv[i].y-o.y)-v*(uv[i].x-o.x);
        if(Math.abs(det)>Math.abs(max)){max=det;k=i}
      }
      if(Math.abs(max)<1e-10)return;
      const w=uv[k].x-o.x,h=uv[k].y-o.y;
      const x=pts[j].x-p.x,y=pts[j].y-p.y,X=pts[k].x-p.x,Y=pts[k].y-p.y;
      a=(x*h-X*v)/max;b=(y*h-Y*v)/max;c=(X*u-x*w)/max;d=(Y*u-y*w)/max;
      e-=a*o.x+c*o.y;f-=b*o.x+d*o.y;
      a/=512;b/=512;c/=512;d/=512;
    } else {
      const dx=pts[1].x-p.x,dy=pts[1].y-p.y,len=Math.hypot(dx,dy);
      if(len>1){a=d=.85*dx/len;b=.85*dy/len;c=-b}
    }
    if(Math.abs(a*d-b*c)<.002)return;
    if(!patterns.has(ctx))patterns.set(ctx,ctx.createPattern(tile ||= makeTile(),'repeat'));
    const pattern=patterns.get(ctx);
    pattern.setTransform({a,b,c,d,e,f});
    ctx.save();
    ctx.shadowColor='transparent';
    ctx.globalAlpha*=opacity;
    ctx.fillStyle=pattern;
    ctx.fill();
    ctx.restore();
  };
})();
