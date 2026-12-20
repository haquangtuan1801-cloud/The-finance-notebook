(() => {
  const root = document.documentElement;
  const english = root.lang === 'en';
  const motion = window.notebookMotion || matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const $ = selector => document.querySelector(selector);
  const header = $('.masthead'), hero = $('.hero'), book = $('.book');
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
      book.style.setProperty('--drift', Math.min(5,Math.max(0,scrollY*.018))+'px');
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

  let panFrame, panX=0, panY=0, turn;
  function pan() {
    panFrame=0;
    book.style.setProperty('--pan-x',panX+'px');
    book.style.setProperty('--pan-y',panY+'px');
  }
  function resetBook() {
    if (panFrame) cancelAnimationFrame(panFrame);
    panX=panY=0;
    pan();
  }
  book.addEventListener('pointermove',e=>{
    if (!canMove() || !pointer.matches || e.pointerType==='touch') return;
    const bounds=book.getBoundingClientRect();
    panX=(.5-(e.clientX-bounds.left)/bounds.width)*13;
    panY=(.5-(e.clientY-bounds.top)/bounds.height)*10;
    if (!panFrame) panFrame=requestAnimationFrame(pan);
  },{passive:true});
  book.addEventListener('pointerleave',resetBook);
  book.addEventListener('pointercancel',resetBook);
  pointer.addEventListener?.('change',()=>{resetBook();document.body.style.removeProperty('--depth');schedule()});
  book.addEventListener('click',event=>{
    if (!plain(event) || !canMove()) return;
    event.preventDefault();
    if (turn) return;
    book.classList.add('turning');
    turn=setTimeout(()=>{turn=0;location.assign(book.href)},305);
  });
  addEventListener('pagehide',()=>{clearTimeout(turn);turn=0;book.classList.remove('turning')});
  addEventListener('pageshow',event=>{
    if (event.persisted) {
      root.dataset.entrance=canMove()?'brief':'quiet';
      book.classList.remove('turning');
    }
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
      resetBook();
      book.style.removeProperty('--drift');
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
})();
