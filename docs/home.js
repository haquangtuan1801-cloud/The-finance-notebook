(() => {
  const root = document.documentElement;
  const english = root.lang === 'en';
  const motion = window.notebookMotion || matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const $ = selector => document.querySelector(selector);
  const header = $('.masthead'), hero = $('.hero');
  const progress = $('.reading-progress');
  const library = $('.library'), support = $('.support');
  const nav = [...header.querySelectorAll('.site-nav a')];
  const homeLink = $('.site-nav .home-link');
  const readingLink = nav.find(a => a.hash === '#bai-viet');
  const supportLink = nav.find(a => a.hash === '#ung-ho');
  const plain = event => !event.button && !event.defaultPrevented && !event.metaKey &&
    !event.ctrlKey && !event.altKey && !event.shiftKey;
  const canMove = () => !motion.pending && !motion.matches;

  // Measure on layout changes, batch scrolling in one frame.
  let frame, dirty = true, end, offset, storiesTop, supportTop, fold, active;
  function draw() {
    frame = 0;
    if (dirty) {
      fold = hero.offsetHeight;
      offset = header.offsetHeight + 20;
      end = Math.max(root.scrollHeight - innerHeight,1);
      storiesTop = library.getBoundingClientRect().top + scrollY;
      supportTop = support.getBoundingClientRect().top + scrollY;
      root.style.setProperty('--header-offset',offset+'px');
      root.style.setProperty('--fold',fold+'px');
      dirty = false;
    }
    const read = Math.min(1,Math.max(0,scrollY/end));
    progress.style.transform='scaleX('+read+')';
    header.classList.toggle('has-scrolled',scrollY>12);
    const line = scrollY + offset + 90;
    const current = scrollY < 10 ? homeLink :
      read >= .998 || line >= supportTop ? supportLink :
      line >= storiesTop ? readingLink : homeLink;
    if (current!==active) {
      active?.removeAttribute('aria-current');
      current?.setAttribute('aria-current','location');
      active=current;
    }
    if (canMove()) {
      if (pointer.matches) document.body.style.setProperty('--depth', (8-16*read)+'px');
    }
  }
  function schedule(){ if (!frame) frame=requestAnimationFrame(draw); }
  function measure(){ dirty=true; schedule(); }
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',measure);
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(measure);
    for (const el of [header,hero,library,document.body]) resize.observe(el);
  }
  document.fonts?.ready.then(measure);
  draw();

  pointer.addEventListener?.('change',()=>{document.body.style.removeProperty('--depth');schedule()});
  addEventListener('pageshow',event=>{
    if (event.persisted) root.dataset.entrance=canMove()?'brief':'quiet';
    measure();
  });

  // Observe each piece once. Filtering or scrolling back never restarts a reveal.
  const targets=[...document.querySelectorAll('[data-rise],.spread')];
  let observer;
  function show(node,delay=0) {
    observer?.unobserve(node);
    const waiting=node.classList.contains('waiting');
    node.classList.remove('waiting');
    if (!waiting || !canMove()) return;
    node.style.setProperty('--lag',delay+'ms');
    node.classList.add(node.matches('.spread')?'lined':'arrived');
  }
  function observe() {
    if (motion.pending || !canMove() || !('IntersectionObserver' in window)) return;
    observer?.disconnect();
    observer=new IntersectionObserver(entries=>{
      const groups=new Map();
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const node=entry.target, group=node.closest('section');
        const delay=groups.get(group)||0;
        if (!node.matches('.spread')) groups.set(group,Math.min(350,delay+110));
        show(node,delay);
      }
    },{rootMargin:'0px 0px -3% 0px'});
    for(const node of targets){
      if(node.matches('.arrived,.lined,[data-seen]') || node.contains(document.activeElement)) continue;
      node.classList.add('waiting');
      observer.observe(node);
    }
  }
  document.addEventListener('animationend',e=>{
    if (!['lift','rule'].includes(e.animationName) || !e.target.matches('.arrived,.lined')) return;
    e.target.dataset.seen='true';
  });
  document.addEventListener('focusin',event=>{
    const parent=event.target.closest('[data-rise]');
    if (parent) show(parent);
  });
  motion.addEventListener?.('change',()=>{
    if (!canMove()) {
      root.dataset.entrance='quiet';
      observer?.disconnect();
      // Do not replay sections already read when motion is re-enabled.
      for (const node of targets) {
        if (node.classList.contains('waiting')) node.classList.remove('waiting');
        else if (node.matches('.arrived,.lined')) {node.dataset.seen='true'; node.classList.remove('arrived','lined');}
      }
      document.body.style.removeProperty('--depth');
    } else if (!document.querySelector('.motion-welcome')) observe();
    schedule();
  });
  if (motion.pending) document.addEventListener('notebook-entered',observe,{once:true});
  else observe();

  // Each lesson owns its inputs, units and drawing. No financial data is sent.
  const lessons = {
    compound(section) {
      const years=section.querySelector('input[type=range]');
      const term=section.querySelector('#term'), total=section.querySelector('output');
      const graph=section.querySelector('.graph'), marker=graph.querySelector('.year-marker');
      const clip=graph.querySelector('clipPath rect');
      const currency=new Intl.NumberFormat(english?'en-US':'vi-VN',{
        style:'currency', currency:'VND',currencyDisplay:english?'code':'symbol',maximumFractionDigits:0
      });
      const principal=1000000, rate=.05, ceiling=7600000;
      const balance=t=>principal*Math.pow(1+rate,t);
      const horizon=Number(years.max);
      // The axis stays fixed, so a year means the same distance at every setting.
      const points=Array.from({length:horizon+1},(_,i)=>
        (100*i/horizon)+','+(100-100*balance(i)/ceiling).toFixed(4)).join(' ');
      for(const line of graph.querySelectorAll('polyline')) line.setAttribute('points',points);
      graph.querySelector('polygon').setAttribute('points','0,100 '+points+' 100,100');
      let pulse;
      function update(animate) {
        const n=Number(years.value), amount=balance(n);
        const pretty=currency.format(Math.round(amount));
        const label=n+(english?(n===1?' year':' years'):' năm');
        term.textContent=label;
        years.setAttribute('aria-valuetext',label);
        years.style.setProperty('--track',100*(n-1)/(horizon-1)+'%');
        total.value=pretty;
        graph.setAttribute('aria-label',english?'Balance after '+label+' is '+pretty:'Số dư sau '+label+' là '+pretty);
        clip.setAttribute('width',100*n/horizon);
        marker.style.left=100*n/horizon+'%';
        marker.style.top=100-100*amount/ceiling+'%';
        if (animate && canMove() && total.animate) {
          pulse?.cancel();
          pulse=total.animate([{opacity:.78,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:200,easing:'ease-out'});
        }
      }
      years.addEventListener('input',()=>update(true));
      years.addEventListener('change',()=>update(false));
      addEventListener('pageshow',()=>update(false));
      motion.addEventListener?.('change',()=>pulse?.cancel());
      update(false);
    }
  };
  for(const section of document.querySelectorAll('[data-lesson]')) lessons[section.dataset.lesson]?.(section);

  // Keep the URL clean. Only a deliberate navbar action visits the library.
  let interacted = false;
  const intent = () => { interacted = true; };
  for (const type of ['pointerdown','wheel','keydown','click']) {
    addEventListener(type,intent,{passive:true,capture:true,once:true});
  }
  function cleanURL() {
    if (location.hash) history.replaceState(history.state,'',location.pathname+location.search);
  }
  function goTop(animate=false) {
    cleanURL();
    scrollTo({left:0,top:0,behavior:animate && canMove()?'smooth':'instant'});
  }
  function goToLibrary() {
    cleanURL();
    const title=library.querySelector('h2');
    title.tabIndex=-1;
    title.focus({preventScroll:true});
    library.scrollIntoView({block:'start',behavior:canMove()?'smooth':'instant'});
  }
  for (const a of [homeLink,...document.querySelectorAll('a.brand')]) {
    a.addEventListener('click',event=>{
      if (!plain(event)) return;
      event.preventDefault();
      goTop(true);
      homeLink.focus({preventScroll:true});
    });
  }
  readingLink.addEventListener('click',event=>{
    if (!plain(event)) return;
    event.preventDefault();
    goToLibrary();
  });
  const requested=root.dataset.openArticles;
  delete root.dataset.openArticles;
  if (requested) {
    if (motion.pending) document.addEventListener('notebook-entered',goToLibrary,{once:true});
    else goToLibrary();
  }
  addEventListener('pageshow',event=>{
    // Also cover Back/Forward cache restores, without undoing an early click.
    if (event.persisted || (!interacted && !requested && !location.hash)) goTop();
  });
  library.querySelector('.filters').addEventListener('click',measure);

  const response=$('#response');
  let answer;
  motion.addEventListener?.('change',()=>answer?.cancel());
  for(const option of document.querySelectorAll('[data-choice]')){
    option.addEventListener('click',()=>{
      if(option.getAttribute('aria-pressed')==='true') return;
      for(const item of document.querySelectorAll('[data-choice]')) item.setAttribute('aria-pressed',String(item===option));
      for(const copy of response.querySelectorAll('[data-reply]')) copy.hidden=copy.dataset.reply!==option.dataset.choice;
      response.hidden=false;
      answer?.cancel();
      if(canMove() && response.animate) answer=response.animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],{duration:420,easing:'ease-out'});
      measure();
    });
  }
  // The library is the catalogue for this edition. Filtering it doesn't unpublish a story.
  const showcase = $('.showcase');
  if (!showcase) return;
  const grid = library.querySelector('.article-grid');
  const find = selector => showcase.querySelector(selector);
  const story = find('.showcase-story'), images = find('.showcase-images');
  const steps = find('.showcase-steps'), count = find('.showcase-count');
  const autoplay = find('.autoplay'), status = find('.showcase-status');
  const interval = 6000;
  const slideKey = 'notebook-language-story';
  const pad = n => String(n).padStart(2,'0');
  let stories = [], index = -1, target = -1, generation = 0;
  let paused = false, hovered = false, visible = !('IntersectionObserver' in window);
  let timer = null, started, remaining = interval, gesture, suppressClick = false;
  let translation;
  try {
    translation = JSON.parse(sessionStorage.getItem(slideKey));
    sessionStorage.removeItem(slideKey);
  } catch {}
  document.addEventListener('click', event => {
    const language = event.target.closest('.language-switch [data-language-target]');
    if (!language || !plain(event) || !stories[index]) return;
    try {
      sessionStorage.setItem(slideKey,JSON.stringify({
        lang:language.hreflang, key:stories[index].key, paused, at:Date.now()
      }));
    } catch {}
  });
  function stopClock() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
      remaining = Math.max(0,remaining - (performance.now() - started));
    }
    showcase.removeAttribute('data-running');
  }
  function syncClock() {
    const run = stories.length > 1 && index >= 0 && index === target && canMove() && !paused &&
      visible && !document.hidden && !hovered && !gesture && !showcase.contains(document.activeElement) &&
      !document.querySelector('dialog[open]');
    if (!run) return stopClock();
    if (timer !== null) return;
    started = performance.now();
    showcase.setAttribute('data-running','');
    timer = setTimeout(() => select(index+1,false),remaining);
  }
  function syncControl() {
    autoplay.hidden = !canMove();
    const label = paused ? (english?'Play slideshow':'Phát trình chiếu') :
      (english?'Pause slideshow':'Tạm dừng trình chiếu');
    autoplay.setAttribute('aria-label',label);
    autoplay.title = label;
    autoplay.toggleAttribute('data-paused',paused);
    syncClock();
  }
  function textNode(cls, value) {
    const node = document.createElement('span');
    node.className = cls;
    node.textContent = value;
    return node;
  }
  function select(n, manual = true) {
    if (!stories.length) return;
    stopClock();
    target = (n + stories.length) % stories.length;
    const item = stories[target];
    const visit = ++generation;
    const picture = new Image();
    picture.alt = '';
    picture.draggable = false;
    picture.decoding = 'async';
    picture.fetchPriority = index < 0 ? 'high' : 'auto';
    picture.style.objectPosition = item.focus;
    picture.src = item.src;
    function display() {
      if (visit !== generation) return;
      const previous = images.lastElementChild;
      const layer = document.createElement('span');
      layer.className = 'showcase-layer';
      layer.dataset.story = item.key;
      layer.append(picture);
      if (previous && canMove()) {
        // One opaque outgoing picture under the incoming fade prevents a dark flash.
        images.querySelector('.leaving')?.remove();
        previous.classList.remove('entering');
        previous.classList.add('leaving');
        layer.classList.add('entering');
        images.append(layer);
        layer.addEventListener('animationend',e=>{
          if (e.target === layer) previous.remove();
        });
      } else images.replaceChildren(layer);
      index = target;
      story.href = item.href;
      const meta = textNode('showcase-meta','');
      meta.append(textNode('showcase-category',item.category),textNode('showcase-time',item.time));
      find('.showcase-copy').replaceChildren(meta,textNode('showcase-title',item.title));
      find('#showcase-summary').textContent = item.description;
      count.replaceChildren(textNode('current',pad(index+1)),document.createTextNode(' / '+pad(stories.length)));
      for (const [i,button] of [...steps.children].entries()) {
        if (i === index) button.setAttribute('aria-current','true');
        else button.removeAttribute('aria-current');
      }
      const current = steps.children[index];
      current.replaceChildren(document.createElement('span'));
      if (steps.scrollWidth > steps.clientWidth) {
        steps.scrollLeft = current.offsetLeft - (steps.clientWidth-current.offsetWidth)/2;
      }
      if (manual) status.textContent = (index+1)+' / '+stories.length+' · '+item.title;
      remaining = interval;
      syncClock();
    }
    if (index < 0 || picture.complete || !picture.decode) display();
    else picture.decode().then(display,display);
  }
  function catalogue() {
    const selected = stories[index]?.key;
    stopClock();
    generation++;
    stories = [...grid.querySelectorAll('.article-card')].flatMap(card=>{
      const link = card.querySelector('a[href]'), image = card.querySelector('.card-image img[src]');
      const read = selector => card.querySelector(selector)?.textContent.trim() || '';
      const title = read('h3');
      if (!link || !image || !title) return [];
      const published = Date.parse(card.dataset.published || card.querySelector('time')?.dateTime);
      return [{
        key:card.dataset.story || image.src, href:link.href, src:image.src,
        title, description:read('.card-summary'), category:read('.category'), time:read('.read-time'),
        focus:card.dataset.focus || '50% 50%',
        // Undated new cards go first. Equal dates keep editorial order.
        date:Number.isFinite(published) ? published : Number.MAX_SAFE_INTEGER
      }];
    }).sort((a,b)=>b.date-a.date);
    showcase.hidden = !stories.length;
    find('.showcase-bar').hidden = stories.length < 2;
    if (!stories.length) { index = target = -1; return; }
    steps.replaceChildren(...stories.map((item,i)=>{
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label',(i+1)+' · '+item.title);
      button.addEventListener('click',()=>select(i));
      return button;
    }));
    const translated = translation?.lang === root.lang && Date.now()-translation.at < 60000;
    const wanted = translated ? translation.key : selected;
    if (translated) paused = translation.paused;
    translation = null;
    const start = Math.max(0,stories.findIndex(item=>item.key === wanted));
    if (index < 0) {
      const preload = document.createElement('link');
      preload.rel = 'preload';
      preload.as = 'image';
      preload.href = stories[start].src;
      preload.fetchPriority = 'high';
      document.head.append(preload);
    }
    select(start,false);
    syncControl();
  }
  catalogue();
  new MutationObserver(catalogue).observe(grid,{
    subtree:true, childList:true, characterData:true, attributes:true,
    attributeFilter:['src','href','data-story','data-focus','data-published','datetime']
  });

  find('.previous').addEventListener('click',()=>select(target-1));
  find('.next').addEventListener('click',()=>select(target+1));
  autoplay.addEventListener('click',()=>{ paused = !paused; syncControl(); });
  showcase.addEventListener('keydown',event=>{
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const keys = {ArrowLeft:target-1,ArrowRight:target+1,Home:0,End:stories.length-1};
    if (!Object.hasOwn(keys,event.key)) return;
    event.preventDefault();
    select(keys[event.key]);
    if (steps.contains(event.target)) steps.children[target].focus({preventScroll:true});
  });
  // Pointer use should not leave a button focused and suspend playback indefinitely.
  showcase.addEventListener('mousedown',e=>{if (!e.button) e.preventDefault()});
  showcase.addEventListener('pointerenter',e=>{
    if (e.pointerType === 'mouse') { hovered = true; syncClock(); }
  });
  showcase.addEventListener('pointerleave',e=>{
    if (e.pointerType === 'mouse') { hovered = false; syncClock(); }
  });
  showcase.addEventListener('focusin',stopClock);
  showcase.addEventListener('focusout',()=>queueMicrotask(syncClock));
  story.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    gesture = {id:event.pointerId, x:event.clientX, y:event.clientY};
    story.setPointerCapture?.(event.pointerId);
    stopClock();
  });
  story.addEventListener('pointermove',event=>{
    if (gesture?.id === event.pointerId && Math.abs(event.clientX-gesture.x)>9) suppressClick = true;
  });
  function finishGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX-gesture.x, dy = event.clientY-gesture.y;
    gesture = null;
    if (event.type === 'pointerup' && Math.abs(dx)>Math.max(32,Math.abs(dy)*1.25)) {
      suppressClick = true;
      select(target+(dx<0 ? 1 : -1));
    }
    syncClock();
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) story.addEventListener(type,finishGesture);
  story.addEventListener('click',event=>{
    if (suppressClick && event.detail) event.preventDefault();
    suppressClick = false;
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      visible = entry.isIntersecting && entry.intersectionRatio >= .15;
      syncClock();
    },{threshold:[0,.15]}).observe(showcase);
  }
  document.addEventListener('visibilitychange',syncClock);
  document.addEventListener('close',syncClock,true);
  document.addEventListener('toggle',event=>{if(event.target.matches('dialog')) syncClock();},true);
  document.addEventListener('notebook-entered',syncControl);
  motion.addEventListener?.('change',()=>{
    if (!canMove()) {
      images.querySelector('.leaving')?.remove();
      remaining = interval;
    }
    syncControl();
  });
  addEventListener('pagehide',stopClock);
  addEventListener('pageshow',syncClock);
})();
