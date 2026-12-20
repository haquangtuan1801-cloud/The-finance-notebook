// Translate the mounted profile using its two canonical HTML pages. Only copy
// text and localised attributes, leaving the interactive components in place.
(() => {
  const root = document.documentElement;
  const selector = document.querySelector('.masthead .language-switch');
  const paper = document.querySelector('.cv-paper');
  if (!selector || !paper) return;
  const pages = [...paper.querySelectorAll('img')];
  const routes = new Map([...selector.querySelectorAll('a')].map(a => [a.hreflang, a.pathname]));
  const motion = window.notebookMotion || matchMedia('(prefers-reduced-motion: reduce)');
  let request, fade;
  async function getCopy(lang, signal) {
    const res = await fetch(routes.get(lang), {signal, credentials:'same-origin'});
    if (!res.ok) throw new Error('Profile unavailable');
    // Inert templates never activate scripts or request images.
    const template = document.createElement('template');
    template.innerHTML = await res.text();
    const copy = template.content;
    if (!copy.querySelector('#cv-title') || copy.querySelector('.language-switch [aria-current]')?.hreflang !== lang) {
      throw new Error('Unexpected language');
    }
    return copy;
  }

  function translate(copy, lang) {
    root.lang = lang;
    document.title = copy.querySelector('title').textContent;
    document.querySelector('meta[name=description]').content = copy.querySelector('meta[name=description]').content;
    for (const query of [
      '.skip-link', '.brand', '.site-nav a:not(.feedback-admin-link)', '.feedback-admin-link',
      '#profile-title .mask > span', '.hero-copy p', '.hero-links a', '.profile-aside h2', '.profile-aside p',
      '.timeline h3', '.timeline p', '#milestones-title', 'figcaption h3', 'figcaption p',
      '.piece-date', '.cv-bar > span', '[data-zoom=fit]', '.footer-links a'
    ]) {
      const sources = copy.querySelectorAll(query);
      document.querySelectorAll(query).forEach((node,i) => {
        const source = sources[i];
        if (!source) return;
        if (node.textContent !== source.textContent) node.textContent = source.textContent;
        if (source.hasAttribute('href')) node.setAttribute('href', source.getAttribute('href'));
      });
    }
    for (const query of ['.profile-return a','[data-open-cv]']) {
      const target = document.querySelector(query), source = copy.querySelector(query);
      target.lastChild.nodeValue = source.lastChild.nodeValue;
      if (source.hasAttribute('href')) target.setAttribute('href',source.getAttribute('href'));
    }
    for (const query of ['.site-nav','.masthead .language-switch','.masthead .language-switch a','.hero-photo img','.art-link img',
                         '[data-act]','#cv-reader','.cv-scroll img','.cv-close','[data-zoom]']) {
      const sources = copy.querySelectorAll(query);
      document.querySelectorAll(query).forEach((node,i)=>{
        for (const name of ['aria-label','title','alt']) {
          if (sources[i]?.hasAttribute(name)) node.setAttribute(name,sources[i].getAttribute(name));
        }
      });
    }
    for (const a of selector.querySelectorAll('a')) {
      a.toggleAttribute('data-language-target',a.hreflang!==lang);
      if (a.hreflang===lang) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
      a.hash = location.hash;
    }
    // Discard old translated labels retained by closed dialogs. They are
    // populated again from the current language when the viewer opens.
    for (const label of document.querySelectorAll(
      '.art-reader:not([open]) #art-title, .art-reader:not([open]) .art-pages span, ' +
      '.quick-dialog:not([open]) #quick-dialog-title, .quick-dialog:not([open]) .quick-dialog-status'
    )) label.textContent = '';
    const art = document.querySelector('.art-reader:not([open]) .art-viewport img');
    if (art) art.alt = '';
    const launcher = document.querySelector('.motion-launcher');
    if (launcher) launcher.textContent = lang==='en'?'Motion settings':'Hiệu ứng chuyển động';
    document.dispatchEvent(new Event('reader-mounted'));
  }

  const visible = node => {
    const box=node.getBoundingClientRect();
    return box.bottom>0 && box.top<innerHeight;
  };
  async function change(lang, push) {
    request?.abort();
    if (lang===root.lang) return;
    request = new AbortController();
    const {signal} = request;
    try {
      const copy = await getCopy(lang,signal);
      if (signal.aborted) return;
      const incoming = [...copy.querySelectorAll('.cv-paper img')];
      const urls = incoming.map(img=>img.dataset.src || img.getAttribute('src'));
      // Decode just the visible page. If the reader changes pages while
      // loading, finish the new page before committing the language change.
      let active;
      do {
        active = pages.findIndex(img=>!img.hidden);
        if (!visible(paper)) break;
        const next = new Image();
        next.src = urls[active];
        await next.decode?.();
        if (signal.aborted) return;
      } while (pages[active].hidden);
      if (signal.aborted) return;
      const anchor = visible(paper) ? paper : [...document.querySelectorAll(
        '.profile-intro,.timeline li,.exhibit,.resume,.profile-return'
      )].find(visible);
      const top = anchor?.getBoundingClientRect().top;
      fade?.cancel();
      const old = pages[active];
      if (visible(paper) && !motion.matches && old.complete && old.naturalWidth && old.animate) {
        // Fade the original over the fully opaque, already decoded new sheet.
        const layer = old.cloneNode();
        layer.loading='eager';
        layer.className='cv-outgoing';
        layer.setAttribute('aria-hidden','true');
        layer.removeAttribute('tabindex');
        layer.removeAttribute('aria-label');
        layer.alt = '';
        layer.inert=true;
        paper.append(layer);
        fade = layer.animate([{opacity:1},{opacity:0}],{duration:350,easing:'ease-in-out'});
        fade.onfinish=fade.oncancel=()=>layer.remove();
      }
      if (push) history.pushState({profile:lang},'',routes.get(lang)+location.search+location.hash);
      translate(copy,lang);
      pages.forEach((img,i)=>{
        img.alt = incoming[i].alt;
        img.dataset.src = urls[i];
        if (i===active) img.src = urls[i];
        else img.removeAttribute('src');
      });
      document.dispatchEvent(new Event('profile-language'));
      rememberLanguage(lang);
      if (anchor) {
        const delta = anchor.getBoundingClientRect().top-top;
        if (Math.abs(delta)>.5) window.scrollBy({top:delta,behavior:'instant'});
      }
    } catch (error) {
      if (signal.aborted) return;
      // Keep the original links usable even if an asynchronous fetch fails.
      if (push) location.assign(routes.get(lang)+location.search+location.hash);
      else location.reload();
    }
  }
  motion.addEventListener?.('change',()=>{ if (motion.matches) fade?.cancel(); });
  selector.addEventListener('click',e=>{
    const link = e.target.closest('a[hreflang]');
    if (!link || e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    change(link.hreflang,true);
  });
  window.addEventListener('popstate',()=>{
    for (const [lang,path] of routes) if (location.pathname===path) change(lang,false);
  });
})();
