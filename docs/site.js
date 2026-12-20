// Keep old bookmarks to the former homepage section useful.
if (document.querySelector(".library")) {
  const openProfile = () => {
    if (location.hash === "#ve-minh") location.replace(document.querySelector(".hero-links .text-link").href);
  };
  openProfile();
  window.addEventListener("hashchange", openProfile);
}

const filters = document.querySelector(".filters");

if (filters) {
  const cards = [...document.querySelectorAll(".article-card")];
  const buttons = [...filters.querySelectorAll("button")];
  const status = document.querySelector("#filter-status");
  const grid = document.querySelector(".article-grid");
  const english = document.documentElement.lang === "en";

  filters.addEventListener("click", (event) => {
    const selected = event.target.closest("button[data-filter]");
    if (!selected || selected.getAttribute("aria-pressed") === "true") return;

    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button === selected));
    }

    const category = selected.dataset.filter;
    grid.dataset.active = category;
    grid.classList.remove("refilter");
    requestAnimationFrame(() => requestAnimationFrame(() => grid.classList.add("refilter")));
    for (const card of cards) {
      card.hidden = category !== "all" && category !== card.dataset.category;
    }

    const count = cards.filter((card) => !card.hidden).length;
    const noun = english ? (count === 1 ? "article" : "articles") : "bài viết";
    status.textContent = `${count} ${noun} · ${selected.textContent.trim()}`;
  });

  filters.hidden = false;
}

// Keep locale-specific routes shareable. Remember only explicit language choices.
const languageKey = 'finance-notebook-language';
function rememberLanguage(lang) {
  try { localStorage.setItem(languageKey, lang); } catch {}
}
function updateLanguageLink() {
  const link = document.querySelector('.masthead [data-language-target]');
  if (!link) return;
  // The language switch on the front page always opens the new edition at the top.
  const hash = document.querySelector('.library') ? '' : location.hash;
  link.hash = document.getElementById(hash.slice(1)) ? hash : '';
}
updateLanguageLink();
window.addEventListener('hashchange',updateLanguageLink);
document.addEventListener('click', event => {
  const link = event.target.closest('.language-switch a[hreflang]');
  if (link && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    rememberLanguage(link.hreflang);
  }
});
// Restore the chosen edition on a fresh visit to the bare homepage only.
if (location.pathname === '/The-finance-notebook/' && !location.hash && !location.search && !document.referrer && !document.documentElement.dataset.openArticles && !document.documentElement.dataset.openList) {
  try {
    if (localStorage.getItem(languageKey) === 'en') location.replace('/The-finance-notebook/en/');
  } catch {}
}

const donationUrl = window.siteConfig?.donationUrl?.trim();
if (donationUrl) {
  try {
    const url = new URL(donationUrl);
    if (url.protocol === "https:") {
      const link = document.querySelector("#donation-link");
      if (link) {
        link.href = url.href;
        link.hidden = false;
        document.querySelector("#donation-note").hidden = true;
      }
    }
  } catch {
    // Keep the setup message visible until a valid HTTPS URL is configured.
  }
}

// Other reading links offer a compact index without moving the underlying page.
(() => {
  const local = document.querySelector('.library');
  if (typeof window.HTMLDialogElement?.prototype.showModal !== 'function') return;
  async function openIndex(trigger) {
    const lang = document.documentElement.lang;
    const en = lang === 'en';
    const path = trigger.dataset.path;
    const dialog = document.createElement('dialog');
    dialog.className = 'quick-dialog story-index';
    dialog.setAttribute('aria-labelledby','index-heading');
    dialog.innerHTML = '<header class="quick-dialog-heading"><h2 id="index-heading"></h2><button class="quick-close" type="button" autofocus>×</button></header><div class="index-links" aria-live="polite"></div>';
    const list = dialog.querySelector('.index-links');
    const close = dialog.querySelector('button');
    close.setAttribute('aria-label',en?'Close':'Đóng');
    close.onclick=()=>dialog.close();
    dialog.querySelector('h2').textContent = path ? trigger.querySelector('h3').textContent : (en?'All articles':'Tất cả bài viết');
    dialog.addEventListener('click',event=>{
      if (event.target.closest('a')) dialog.close();
      if (event.target!==dialog) return;
      const box=dialog.getBoundingClientRect();
      if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close();
    });
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);
    dialog.showModal();
    let source=local;
    if (!source) {
      list.textContent=en?'Loading articles…':'Đang tải bài viết…';
      try {
        const response=await fetch(en?'/The-finance-notebook/en/':'/The-finance-notebook/');
        if (!response.ok) throw new Error('Index unavailable');
        const template=document.createElement('template');
        template.innerHTML=await response.text();
        source=template.content.querySelector('.library');
      } catch {}
      if (!dialog.open) return;
    }
    const links=[];
    for (const card of source?.querySelectorAll('.article-card') || []) {
      if (path==='thinking' ? card.dataset.category!=='thoi-quen' && !card.classList.contains('article-card--lead') :
          path && card.dataset.category!==path) continue;
      const link=document.createElement('a');
      link.href=card.querySelector('a').getAttribute('href');
      link.textContent=card.querySelector('h3').textContent;
      const arrow=document.createElement('span');
      arrow.setAttribute('aria-hidden','true');
      arrow.textContent='↗';
      link.append(arrow);
      links.push(link);
    }
    if (!links.length) {
      const retry=document.createElement('a');
      retry.href=(en?'/The-finance-notebook/en/':'/The-finance-notebook/')+'?list=articles';
      retry.textContent=en?'Open the list on the homepage':'Mở danh sách trên trang chủ';
      links.push(retry);
    }
    list.replaceChildren(...links);
  }
  document.addEventListener('click',event=>{
    const trigger=event.target.closest('a[data-contents],a[data-path]');
    if (!trigger || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    openIndex(trigger);
  });
  if (local && document.documentElement.dataset.openList) {
    delete document.documentElement.dataset.openList;
    const open=()=>openIndex(document.querySelector('[data-contents]'));
    if (window.notebookMotion?.pending) document.addEventListener('notebook-entered',open,{once:true});
    else open();
  }
})();
