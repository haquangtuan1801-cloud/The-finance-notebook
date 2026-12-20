(() => {
  const gallery = document.querySelector('.milestones');
  if (!gallery) return;
  const preference = window.notebookMotion || matchMedia('(prefers-reduced-motion: reduce)');
  const reader = gallery.querySelector('.art-reader');
  const heading = gallery.querySelector('h2');
  const pieces = [...gallery.querySelectorAll('.exhibit')].map((el,i) => {
    const link = el.querySelector('.art-link');
    return {
      el,link,pendant:link.querySelector('.suspended'),caption:el.querySelector('figcaption'),
      get title(){return el.querySelector('h3').textContent},
      get alt(){return link.querySelector('img').alt},
      pages:[link.href,...(link.dataset.pages || '').split(' ').filter(Boolean)],
      entered:false, animation:null, direction:i%2 ? -1 : 1
    };
  });
  const canMove = () => !preference.matches && typeof gallery.animate === 'function';
  // Sample a damped oscillator, then taper the final return to zero velocity.
  const pendulum = Array.from({length:145},(_,i)=>{
    const t=i/144;
    return 1.96 * Math.sin(6*Math.PI*t) * Math.exp(-2.45*t) * (1-t*t);
  });
  const entrances = new Set();
  function fade(node,delay,rise=0) {
    if (!canMove()) return;
    const anim=node.animate([
      {opacity:0,transform:'translateY('+rise+'px)'},
      {opacity:1,transform:'translateY(0)'}
    ],{duration:710,delay,fill:'backwards',easing:'cubic-bezier(.22,.65,.3,1)'});
    entrances.add(anim);
    anim.onfinish=anim.oncancel=()=>entrances.delete(anim);
  }
  function swing(item,delay=0) {
    if (item.animation || !item.entered || reader.open || !canMove()) return;
    const frames=pendulum.map(angle=>({transform:'rotate('+(item.direction*angle)+'deg)'}));
    const anim=item.pendant.animate(frames,{duration:4800,delay,easing:'linear'});
    item.animation=anim;
    const unlock=()=>{ if(item.animation===anim) item.animation=null; };
    anim.onfinish=anim.oncancel=unlock;
  }
  function stopMotion() {
    if (!preference.matches) return;
    for (const anim of entrances) anim.cancel();
    for (const item of pieces) item.animation?.cancel();
  }
  preference.addEventListener?.('change',stopMotion);

  // The fixed link, never its rotating child, receives pointer events.
  let lastScroll=-Infinity;
  window.addEventListener('scroll',()=>{lastScroll=performance.now()}, {passive:true});
  pieces.forEach(item=>{
    let pointerInside=false;
    item.link.addEventListener('pointerenter',e=>{
      if (e.pointerType==='touch' || pointerInside) return;
      pointerInside=true;
      if (performance.now()-lastScroll>90) swing(item);
    });
    item.link.addEventListener('pointerleave',()=>{pointerInside=false});
    item.link.addEventListener('pointerup',e=>{
      // Panning a touch viewport produces pointercancel, not a tap.
      if(e.pointerType==='touch' && e.isPrimary) swing(item);
    });
  });
  function observe() {
    if (!('IntersectionObserver' in window)) {
      pieces.forEach(item=>{item.entered=true});
      return;
    }
    let headingShown=false;
    const observer=new IntersectionObserver(entries=>{
      let order=0;
      for(const entry of entries) {
        if(!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if(entry.target===heading) {
          if(!headingShown) fade(heading,0,15);
          headingShown=true;
          continue;
        }
        const item=pieces.find(p=>p.link===entry.target);
        if(!item || item.entered) continue;
        item.entered=true;
        if (entry.boundingClientRect.bottom<=0 || reader.open) continue;
        const delay=order++*125;
        fade(item.link,delay);
        fade(item.caption,delay+350,7);
        swing(item,delay+80);
      }
    },{threshold:0,rootMargin:'0px 0px -6% 0px'});
    observer.observe(heading);
    pieces.forEach(p=>observer.observe(p.link));
  }
  if(preference.pending) document.addEventListener('notebook-entered',observe,{once:true});
  else observe();

  if(typeof reader.showModal!=='function') return;
  const stage=reader.querySelector('.art-viewport');
  const img=stage.querySelector('img');
  const tool=name=>reader.querySelector('[data-act="'+name+'"]');
  const level=[100,125,150,200,250,300,400,500];
  let current=0, sheet=0, zoom=0, drag=null, opener, transition;
  const output=reader.querySelector('output');
  function scale(next,x=stage.clientWidth/2,y=stage.clientHeight/2) {
    const bounds=stage.getBoundingClientRect(),old=img.getBoundingClientRect();
    const u=(bounds.left+x-old.left)/(old.width||1);
    const v=(bounds.top+y-old.top)/(old.height||1);
    zoom=Math.max(0,Math.min(next,level.length-1));
    const ratio=img.naturalWidth && img.naturalHeight ? img.naturalWidth/img.naturalHeight : 1838/2600;
    const fit=Math.max(1,Math.min(stage.clientWidth-28,(stage.clientHeight-28)*ratio));
    img.style.width=Math.floor(fit*level[zoom]/100)+'px';
    img.classList.toggle('zoomed',!!zoom);
    stage.scrollLeft=zoom?u*img.offsetWidth+14-x:0;
    stage.scrollTop=zoom?v*img.offsetHeight+14-y:0;
    output.textContent=level[zoom]+'%';
    tool('less').disabled=!zoom;
    tool('more').disabled=zoom===level.length-1;
  }
  function show(index,pageIndex=0,opening=false) {
    const item=pieces[(index+pieces.length)%pieces.length];
    if(!item.pages[pageIndex]) return;
    current=pieces.indexOf(item);
    sheet=pageIndex;
    reader.querySelector('#art-title').textContent=item.title;
    reader.querySelector('.art-position').textContent=(current+1)+' / '+pieces.length;
    reader.querySelector('.art-pages').hidden=item.pages.length===1;
    reader.querySelector('.art-pages span').textContent=(document.documentElement.lang==='en'?'Page ':'Trang ')+(sheet+1)+' / '+item.pages.length;
    tool('page-prev').disabled=!sheet;
    tool('page-next').disabled=sheet===item.pages.length-1;
    img.alt=item.alt;
    img.src=item.pages[sheet];
    scale(0);
    transition?.cancel();
    if(canMove()) {
      const first=item.link.querySelector('img').getBoundingClientRect();
      const last=img.getBoundingClientRect();
      const x=first.left+first.width/2-last.left-last.width/2;
      const y=first.top+first.height/2-last.top-last.height/2;
      const from=opening && last.width ? 'translate('+x+'px,'+y+'px) scale('+first.width/last.width+')' : 'none';
      transition=img.animate([{transform:from,opacity:.25},{transform:'none',opacity:1}],
        {duration:opening?340:200,easing:'cubic-bezier(.23,.68,.27,1)'});
    }
  }
  img.onload=()=>{if(reader.open && zoom===0) scale(0)};
  pieces.forEach(({link},i)=>{
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
      e.preventDefault();
      opener=link;
      reader.showModal();
      show(i,0,true);
    });
  });
  function finishDrag(){
    drag=null;
    img.classList.remove('dragging');
  }
  reader.addEventListener('close',()=>{
    transition?.cancel();
    finishDrag();
    opener?.focus({preventScroll:true});
  });
  preference.addEventListener?.('change',()=>{if(preference.matches) transition?.cancel()});
  tool('close').onclick=()=>reader.close();
  tool('next').onclick=()=>show(current+1);
  tool('prev').onclick=()=>show(current-1);
  tool('page-next').onclick=()=>show(current,sheet+1);
  tool('page-prev').onclick=()=>show(current,sheet-1);
  tool('more').onclick=()=>scale(zoom+1);
  tool('less').onclick=()=>scale(zoom-1);
  tool('fit').onclick=()=>scale(0);
  reader.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey) return;
    switch(e.key){
      case 'Escape': reader.close(); break;
      case 'ArrowRight': show(current+1);break;
      case 'ArrowLeft': show(current-1);break;
      case 'PageDown': if(pieces[current].pages.length===1) return;show(current,sheet+1);break;
      case 'PageUp': if(pieces[current].pages.length===1) return;show(current,sheet-1);break;
      case '+': case '=': scale(zoom+1);break;
      case '-': scale(zoom-1);break;
      case '0': scale(0);break;
      default: return;
    }
    e.preventDefault();
  });
  reader.addEventListener('click',e=>{
    if(e.target===reader||e.target===stage) reader.close();
  });
  img.addEventListener('click',e=>{
    if(zoom) return;
    const rect=stage.getBoundingClientRect();
    scale(3,e.clientX-rect.left,e.clientY-rect.top);
  });
  // Touch uses the native two-axis scroll area, including inertial panning.
  img.addEventListener('pointerdown',e=>{
    if(!zoom||e.pointerType==='touch'||e.button!==0) return;
    img.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX+stage.scrollLeft,y:e.clientY+stage.scrollTop};
    img.classList.add('dragging');
  });
  img.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId || !drag) return;
    stage.scrollLeft=drag.x-e.clientX;
    stage.scrollTop=drag.y-e.clientY;
  });
  img.addEventListener('lostpointercapture',finishDrag);
  img.addEventListener('pointercancel',finishDrag);
  window.addEventListener('resize',()=>{if(reader.open)scale(zoom)});
})();
