(() => {
  const dialog = document.querySelector('#cv-reader');
  const previews = [...document.querySelectorAll('.cv-frame img')];
  if (!previews.length || !dialog || typeof dialog.showModal !== 'function') return;
  const trigger = document.querySelector('[data-open-cv]');
  const stage = dialog.querySelector('.cv-scroll');
  const page = stage.querySelector('img');
  const zoomOut = dialog.querySelector('[data-zoom="out"]');
  const zoomIn = dialog.querySelector('[data-zoom="in"]');
  const english = () => document.documentElement.lang === 'en';
  const pagers = document.querySelectorAll('.cv-pager');
  const ratio = Number(page.getAttribute('width')) / Number(page.getAttribute('height'));
  const stops = [100,125,150,200,250,300,400,500];
  let index = 0;
  function render(next, x=stage.clientWidth/2, y=stage.clientHeight/2) {
    const old = page.getBoundingClientRect();
    const box = stage.getBoundingClientRect();
    const fx = (box.left + x - old.left) / (old.width || 1);
    const fy = (box.top + y - old.top) / (old.height || 1);
    index = Math.max(0, Math.min(next, stops.length-1));
    const fit = Math.max(1, Math.min(stage.clientWidth-24,(stage.clientHeight-24)*ratio));
    page.style.width = Math.floor(fit*stops[index]/100)+'px';
    page.toggleAttribute('data-zoomed',index>0);
    dialog.querySelector('output').textContent = stops[index]+'%';
    zoomOut.disabled = index===0;
    zoomIn.disabled = index===stops.length-1;
    stage.scrollLeft = index ? fx*page.offsetWidth + 12 - x : 0;
    stage.scrollTop = index ? fy*page.offsetHeight + 12 - y : 0;
  }
  let current = 0;
  function selectPage(n) {
    if (n < 0 || n >= previews.length) return;
    current = n;
    const en = english();
    const selected = previews[n];
    if (!selected.hasAttribute('src')) selected.src = selected.dataset.src;
    const where = en ? `Page ${n+1} of ${previews.length}` : `Trang ${n+1} / ${previews.length}`;
    previews.forEach((image,i) => { image.hidden = i !== n; });
    pagers.forEach(pager => {
      pager.querySelector('span').textContent = where;
      const [prev,next] = pager.querySelectorAll('button');
      prev.setAttribute('aria-label',en?'Previous page':'Trang trước');
      next.setAttribute('aria-label',en?'Next page':'Trang sau');
      prev.setAttribute('aria-disabled',String(n===0));
      next.setAttribute('aria-disabled',String(n===previews.length-1));
    });
    stage.setAttribute('aria-label',where);
    if (dialog.open) {
      page.src = previews[n].src;
      page.alt = previews[n].alt;
      render(0);
    }
  }
  for (const pager of pagers) {
    const prev = document.createElement('button');
    const next = document.createElement('button');
    const counter = document.createElement('span');
    counter.setAttribute('role','status');
    counter.setAttribute('aria-atomic','true');
    prev.type = next.type = 'button';
    prev.textContent = '←';
    next.textContent = '→';
    prev.onclick=()=>selectPage(current-1);
    next.onclick=()=>selectPage(current+1);
    pager.append(prev,counter,next);
    pager.hidden=previews.length<2;
  }
  function refreshLanguage() {
    if (!dialog.open) page.removeAttribute('src');
    for (const image of previews) {
      image.setAttribute('aria-label',trigger.textContent.trim()+' · '+image.alt);
    }
    selectPage(current);
  }
  refreshLanguage();
  document.addEventListener('profile-language',refreshLanguage);
  let opener;
  function open(e) {
    opener=e.currentTarget;
    dialog.showModal();
    selectPage(current);
  }
  dialog.addEventListener('close',()=>{
    const focus = opener===trigger ? trigger : previews[current];
    focus.focus({preventScroll:true});
  });
  trigger.hidden=false;
  trigger.onclick=open;
  for (const preview of previews) {
    preview.setAttribute('role','button');
    preview.setAttribute('aria-haspopup','dialog');
    preview.setAttribute('aria-controls',dialog.id);
    preview.tabIndex=0;
    preview.onclick=open;
    preview.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' ') {e.preventDefault();open(e)}
    };
  }
  dialog.querySelector('.cv-close').onclick=()=>dialog.close();
  zoomIn.onclick=()=>render(index+1);
  zoomOut.onclick=()=>render(index-1);
  dialog.querySelector('[data-zoom="fit"]').onclick=()=>render(0);
  dialog.onkeydown=e=>{
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key==='PageUp'||e.key==='PageDown'||(!index && ['ArrowLeft','ArrowRight'].includes(e.key))) {
      e.preventDefault();
      selectPage(current + (['PageUp','ArrowLeft'].includes(e.key) ? -1 : 1));
    }
    if(e.key==='+'||e.key==='=') render(index+1);
    if(e.key==='-') render(index-1);
    if(e.key==='0') render(0);
  };
  // Keep browser shortcuts and context menus elsewhere on the site intact.
  for (const area of [document.querySelector('.cv-stage'),dialog]) {
    for (const type of ['contextmenu','dragstart']) {
      area.addEventListener(type,e=>e.preventDefault());
    }
    area.addEventListener('keydown',e=>{
      if ((e.ctrlKey || e.metaKey) && ['p','s'].includes(e.key.toLowerCase())) e.preventDefault();
    });
  }

  // Native overflow handles touch, trackpads and arrow keys. Add mouse dragging.
  let drag;
  page.onpointerdown=e=>{
    if (!index || e.pointerType==='touch' || e.button!==0) return;
    page.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX+stage.scrollLeft,y:e.clientY+stage.scrollTop};
    page.toggleAttribute('data-panning',true);
  };
  page.onpointermove=e=>{
    if (drag?.id!==e.pointerId) return;
    stage.scrollLeft=drag.x-e.clientX;
    stage.scrollTop=drag.y-e.clientY;
  };
  page.onlostpointercapture=()=>{
    drag=null;
    page.removeAttribute('data-panning');
  };
  page.ondblclick=e=>{
    const box=stage.getBoundingClientRect();
    render(index?0:3,e.clientX-box.left,e.clientY-box.top);
  };
  window.addEventListener('resize',()=>{ if(dialog.open) render(index) });
})();
