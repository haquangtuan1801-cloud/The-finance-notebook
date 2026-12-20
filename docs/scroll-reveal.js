(() => {
  const reduced = window.notebookMotion || matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const masthead = document.querySelector(".masthead, .sheet-masthead");
  const progress = document.createElement("div");
  progress.className = "reading-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.append(progress);

  // Read layout only when it changes. Animation transforms never move the
  // scroll targets used by the section indicator.
  const article = document.querySelector(".article-body");
  const cover = article && document.querySelector(".article-header .cover-art");
  const toc = article && document.querySelector(".article-toc");
  if (toc && !article.closest(".compound") && matchMedia("(max-width:43rem)").matches) toc.open = false;
  let coverHeight, lastDepth;
  const nav = document.querySelector(".site-nav");
  const links = [...document.querySelectorAll(article ? ".article-toc a" : ".site-nav a")];
  const sections = links.flatMap(link => {
    const target = link.hash && document.getElementById(link.hash.slice(1));
    return target ? [{ target, link, hash:link.hash }] : [];
  });
  if (article) nav?.querySelector('[href$="#bai-viet"]')?.setAttribute("aria-current", "location");

  for (const comparison of document.querySelectorAll(".comparison")) {
    const fields = [...comparison.querySelectorAll("dd")];
    // Both locales display whole VND with thousands separators.
    const values = fields.map(field => Number(field.textContent.replace(/[^0-9]/g, "")));
    const largest = Math.max(...values);
    if (largest > 0) fields.forEach((field, i) => field.style.setProperty("--magnitude", values[i] / largest));
  }

  const pictures = [...document.querySelectorAll(".hero-photo img, .journal-image img")]
    .map(photo => ({ photo }));
  let frame, maxScroll, readingEnd, offset, current;
  let dirty = true;
  function topOf(element) {
    let top = 0;
    for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
    return top;
  }

  function draw() {
    frame = null;
    const y = Math.max(0, window.scrollY);
    if (dirty) {
      const height = masthead?.offsetHeight ?? 0;
      if (cover) coverHeight = cover.parentElement.offsetHeight;
      offset = height + 20;
      maxScroll = Math.max(0, root.scrollHeight - innerHeight);
      readingEnd = article ? Math.max(1, topOf(article) + article.offsetHeight - innerHeight) : maxScroll;
      for (const item of sections) item.top = topOf(item.target);
      for (const picture of pictures) {
        picture.top = topOf(picture.photo);
        picture.height = picture.photo.offsetHeight;
      }
      root.style.setProperty("--header-offset", offset + "px");
      dirty = false;
    }
    if (cover) {
      // The newspaper stays fixed. Only move the photograph, inside its stationary mask.
      document.body.classList.toggle("reading-copy", y > coverHeight * .48);
      const depth = reduced.matches || !coverHeight ? 0 : Math.min(1, y / coverHeight);
      if (depth !== lastDepth) {
        cover.style.setProperty("--drift", (depth * Math.min(18, coverHeight * .032)).toFixed(2) + "px");
        lastDepth = depth;
      }
    }
    const ratio = maxScroll ? Math.min(1, y / maxScroll) : 0;
    const read = readingEnd ? Math.min(1, y / readingEnd) : 0;
    progress.style.transform = 'scaleX(' + read + ')';
    masthead?.classList.toggle("has-scrolled", y > 12);

    const line = y + offset + Math.min(100, innerHeight * .12);
    let active = null;
    for (const item of sections) {
      if (item.top <= line) active = item;
    }
    if (ratio >= .999) {
      // Several final headings can share the same clamped anchor position.
      active = sections.find(s => s.hash === location.hash && s.top >= y + offset - 2)
        || sections.at(-1);
    }
    if (current !== active) {
      current?.link.removeAttribute("aria-current");
      active?.link.setAttribute("aria-current", "location");
      current = active;
    }

    if (!reduced.matches) {
      for (const { photo, top, height } of pictures) {
        if (!height || top > y + innerHeight || top + height < y) continue;
        const travel = (y + (innerHeight - height) / 2 - top) / (height + innerHeight);
        const shift = Math.max(-.012, Math.min(.012, travel * .029));
        photo.style.transform = 'translateY(' + (shift * 100).toFixed(3) + '%) scale(1.026)';
      }
    }
  }
  function schedule() {
    if (frame == null) frame = requestAnimationFrame(draw);
  }
  function measure() {
    dirty = true;
    schedule();
  }
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", measure);
  addEventListener("pageshow", measure);
  addEventListener("hashchange", schedule);
  document.fonts?.ready.then(measure);
  if ("ResizeObserver" in window) {
    const resize = new ResizeObserver(measure);
    for (const node of [masthead, document.body, document.querySelector("main")]) {
      if (node) resize.observe(node);
    }
  }
  draw();

  // Each section has an independent queue. Reset these queues on a new
  // visit, including a page restored from the back/forward cache.
  const pending = new Map();
  const stagger = 125;
  let observer, entranceFrame, generation = 0;
  let waitingForTab = document.hidden, starting = false;

  function finish(block) {
    if (!block) return;
    if (pending.delete(block)) observer?.unobserve(block);
    block.classList.remove("reveal-ready", "reveal-in");
    block.style.removeProperty("--reveal-delay");
  }

  function clearVisit() {
    generation++;
    starting = false;
    cancelAnimationFrame(entranceFrame);
    observer?.disconnect();
    observer = null;
    pending.clear();
    root.classList.remove("entry-fade");
    document.querySelectorAll(".reveal-ready, .reveal-in").forEach(finish);
  }

  function play(block, now) {
    const group = pending.get(block);
    if (!group) return;
    if (block.contains(document.activeElement)) return finish(block);
    pending.delete(block);
    observer?.unobserve(block);
    const delay = Math.min(4 * stagger, Math.max(0, group.next - now));
    group.next = now + delay + stagger;
    block.style.setProperty("--reveal-delay", Math.round(delay) + "ms");
    block.classList.replace("reveal-ready", "reveal-in");
  }

  function register(elements) {
    const group = { next: 0 };
    for (const block of elements) {
      if (!block.contains(document.activeElement)) pending.set(block, group);
    }
  }

  function prepare() {
    for (const [container, children] of [
      [".hero", ".eyebrow, h1 .mask, .hero-copy > p:not(.eyebrow), .hero-links"],
      [".hero", ".hero-photo"],
      [".related", "h2, .article-card"],
      [".section-heading", "h2, .filters"],
      [".article-grid", ".article-card"],
      [".profile-aside", "h2, p, .cv-actions"],
      [".timeline", "li"],
      [".resume", ".cv-frame"],
      [".journal", "h2, .journal-copy > *"],
      [".support", ".support-copy > *, .support-action"],
      [".sheet-heading", "h1, p, button"]
    ]) {
      for (const section of document.querySelectorAll(container)) register(section.querySelectorAll(children));
    }
    if (article) {
      if (!cover) register(document.querySelectorAll(".article-header :is(p,h1,.article-cover)"));
      const longForm = article.closest(".compound");
      let group = [];
      for (const block of article.children) {
        if (block.matches("h2, h3")) {
          register(group);
          group = [];
        }
        if (longForm && !block.matches("h2, h3, figure, .report-table, .formula, blockquote")) continue;
        if (block.matches("ol, ul")) group.push(...block.children);
        else group.push(block);
      }
      register(group);
    }
    for (const block of pending.keys()) block.classList.add("reveal-ready");
  }

  function startVisit() {
    clearVisit();
    waitingForTab = document.hidden;
    if (waitingForTab || reduced.pending || document.querySelector("dialog[open]:not([data-leaving])")) return;
    const visit = generation;
    starting = true;
    root.classList.add("entry-managed");
    if (reduced.matches) {
      // Keep the introduction stationary when the OS requests less motion.
      entranceFrame = requestAnimationFrame(() => {
        if (visit !== generation || document.hidden) return;
        root.classList.add("entry-fade");
        starting = false;
      });
      return;
    }
    prepare();

    function begin() {
      if (visit !== generation || document.hidden || reduced.matches) return;
      // Let the browser restore its scroll position and paint the starting
      // state before the first reveal. No load event or scroll is required.
      entranceFrame = requestAnimationFrame(() => {
        if (visit !== generation || document.hidden) return;
        starting = false;
        const inset = Math.min(44, Math.round(innerHeight * .05));
        const now = performance.now();
        if ("IntersectionObserver" in window) {
          observer = new IntersectionObserver(entries => {
            if (visit !== generation) return;
            if (document.hidden) {
              if (entries.some(entry => entry.isIntersecting)) waitingForTab = true;
              return;
            }
            const time = performance.now();
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              if (entry.boundingClientRect.bottom <= 0) finish(entry.target);
              else play(entry.target, time);
            }
          }, {rootMargin: "0px 0px -" + inset + "px 0px"});
        }

        // Start the visible region directly. Only future sections depend
        // on IntersectionObserver, including photos below the mobile fold.
        const visible = [], outside = [], above = [];
        for (const block of pending.keys()) {
          const rect = block.getBoundingClientRect();
          if (rect.bottom > 0 && rect.top < innerHeight - inset) visible.push(block);
          else if (rect.bottom <= 0 && rect.height > 0) above.push(block);
          else outside.push(block);
        }
        above.forEach(finish);
        for (const block of visible) play(block, now);
        for (const block of outside) {
          if (observer) observer.observe(block);
          else finish(block);
        }
        measure();
      });
    }
    // Don't let a slow webfont or cover download block reading.
    const photo = document.querySelector(".hero-photo img, .article-cover");
    const assets = Promise.allSettled([document.fonts?.ready, photo?.decode?.()]);
    Promise.race([assets, new Promise(resolve => setTimeout(resolve, 180))]).then(() => {
      if (visit === generation && progress.isConnected) entranceFrame = requestAnimationFrame(begin);
    });
  }

  document.addEventListener("focusin", event => finish(event.target.closest(".reveal-ready, .reveal-in")));
  document.addEventListener("beforematch", event => finish(event.target.closest(".reveal-ready, .reveal-in")));
  document.addEventListener("animationend", event => {
    if (event.animationName === "editorial-rise") finish(event.target);
  });
  addEventListener("pageshow", event => {
    if (!event.persisted) return;
    if (cover && !reduced.matches && scrollY < 80) {
      const header = cover.parentElement;
      header.classList.add("restore-cover");
      requestAnimationFrame(() => requestAnimationFrame(() => header.classList.remove("restore-cover")));
    }
    startVisit();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      // Replay the opening on tab return. Leave a reader in the middle of
      // an article undisturbed, including their inputs and text selection.
      waitingForTab = waitingForTab || starting || window.scrollY < 80 || !!document.querySelector(".reveal-in");
    } else if (waitingForTab) {
      startVisit();
    }
  });
  reduced.addEventListener?.("change", () => {
    startVisit();
    if (reduced.matches) {
      for (const { photo } of pictures) photo.style.removeProperty("transform");
    }
    measure();
  });
  startVisit();
})();
