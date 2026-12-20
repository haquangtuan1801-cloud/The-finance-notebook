function initQuickActions() {
  let en = document.documentElement.lang === "en";
  const translations = en => en ? {
    open: "Open Shortcuts", close: "Close Shortcuts", group: "Shortcuts",
    donation: "Support", feedback: "Share Feedback", resources: "Resources", dismiss: "Close",
    message: "Your thoughts", placeholder: "What stood out to you?",
    send: navigator.share ? "Share via device" : "Copy feedback", saved: "Copied. You can now paste this in a message to the author.", pending: "",
    empty: "Write a few words first.", failure: "Select your text and copy it manually.",
    resourcesIntro: "Sources cited in the notebook’s article on loss aversion.",
    article: "Read the article and its references",
  } : {
    open: "Mở lối tắt", close: "Đóng lối tắt", group: "Lối tắt",
    donation: "Ủng hộ", feedback: "Chia sẻ cảm nhận", resources: "Tài liệu", dismiss: "Đóng",
    message: "Cảm nhận của bạn", placeholder: "Điều gì khiến bạn ấn tượng?",
    send: navigator.share ? "Chia sẻ qua thiết bị" : "Sao chép cảm nhận", saved: "Đã sao chép. Bạn có thể dán nội dung vào tin nhắn cho tác giả.", pending: "",
    empty: "Bạn hãy viết vài dòng trước nhé.", failure: "Bạn hãy chọn nội dung và sao chép thủ công.",
    resourcesIntro: "Các nguồn được trích dẫn trong bài viết về nỗi sợ mất mát.",
    article: "Đọc bài viết và tài liệu tham khảo",
  };

  let labels = translations(en);
  const home = en => en ? "/The-finance-notebook/en/" : "/The-finance-notebook/";
  const article = en => en ? "/The-finance-notebook/en/articles/prospect-theory-and-loss-aversion/" : "/The-finance-notebook/bai-viet/ly-thuyet-trien-vong/";
  const icon = path => `<svg class="quick-icon" aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const heart = icon("M20.5 5.8a5.2 5.2 0 0 0-7.4 0L12 6.9l-1.1-1.1a5.23 5.23 0 0 0-7.4 7.4l8.5 8 8.5-8a5.2 5.2 0 0 0 0-7.4Z");
  const messageIcon = icon("M8 9h8m-8 4h5M7 18l-4 3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3Z");
  const book = icon("M12 6Q7.5 3 2 5v14q5.5-2 10 1 4.5-3 10-1V5Q16.5 3 12 6Zm0 0v14");
  const shortcuts = document.createElement("div");
  shortcuts.className = "quick-actions";
  shortcuts.innerHTML = `
    <button type="button" class="quick-toggle" aria-label="${labels.open}" aria-expanded="false" aria-controls="quick-list">
      <span class="quick-plus" aria-hidden="true">${icon("M5 12h14M12 5v14")}</span>${labels.group}
    </button>
    <ul class="quick-list" id="quick-list" aria-label="${labels.group}" inert>
      <li><a class="quick-item" href="${home(en)}#ung-ho">${heart}${labels.donation}</a></li>
      <li><button type="button" class="quick-item" aria-haspopup="dialog" data-quick-panel="feedback">${messageIcon}${labels.feedback}</button></li>
      <li><button type="button" class="quick-item" aria-haspopup="dialog" data-quick-panel="resources">${book}${labels.resources}</button></li>
    </ul>`;

  const dialog = document.createElement("dialog");
  dialog.className = "quick-dialog";
  dialog.setAttribute("aria-labelledby", "quick-dialog-title");
  dialog.innerHTML = `
    <header class="quick-dialog-heading">
      <h2 id="quick-dialog-title"></h2>
      <button type="button" class="quick-close" aria-label="${labels.dismiss}">${icon("M6 6l12 12M18 6 6 18")}</button>
    </header>
    <form data-quick-content="feedback" hidden>
      <label for="quick-message">${labels.message}</label>
      <textarea id="quick-message" rows="5" maxlength="2000" placeholder="${labels.placeholder}" required></textarea>
      <div class="quick-dialog-buttons">
        <button type="submit" class="button">${labels.send}</button>
      </div>
      <p class="quick-dialog-status" role="status"></p>
    </form>
    <div data-quick-content="resources" hidden>
      <p>${labels.resourcesIntro}</p>
      <ul class="quick-resources">
        <li><a href="https://doi.org/10.2307/1914185" lang="en">Prospect Theory: An Analysis of Decision under Risk</a><span>Kahneman &amp; Tversky · 1979</span></li>
        <li><a href="https://doi.org/10.1007/BF00122574" lang="en">Advances in Prospect Theory: Cumulative Representation of Uncertainty</a><span>Tversky &amp; Kahneman · 1992</span></li>
      </ul>
      <a class="text-link" href="${article(en)}#tai-lieu-tham-khao">${labels.article}</a>
    </div>`;
  document.body.append(shortcuts, dialog);

  const toggle = shortcuts.querySelector(".quick-toggle");
  const list = shortcuts.querySelector(".quick-list");
  const items = [...list.querySelectorAll(".quick-item")];
  setExpanded(false);
  const close = dialog.querySelector(".quick-close");
  const message = dialog.querySelector("#quick-message");
  const status = dialog.querySelector(".quick-dialog-status");
  const form = dialog.querySelector("form");
  const send = form.querySelector("button");


  document.addEventListener('profile-language', () => {
    en = document.documentElement.lang === 'en';
    labels = translations(en);
    toggle.lastChild.nodeValue = labels.group;
    list.setAttribute('aria-label', labels.group);
    items.forEach((item, i) => item.lastChild.nodeValue = [labels.donation, labels.feedback, labels.resources][i]);
    items[0].href = home(en) + '#ung-ho';
    close.setAttribute('aria-label', labels.dismiss);
    form.querySelector('label').textContent = labels.message;
    message.placeholder = labels.placeholder;
    send.textContent = labels.send;
    dialog.querySelector('[data-quick-content="resources"] p').textContent = labels.resourcesIntro;
    const reference = dialog.querySelector('.text-link');
    reference.href = article(en) + '#tai-lieu-tham-khao';
    reference.textContent = labels.article;
    setExpanded(false);
  });

  function setExpanded(expanded, restoreFocus = false) {
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.setAttribute("aria-label", expanded ? labels.close : labels.open);
    shortcuts.classList.toggle("is-expanded", expanded);
    if (restoreFocus) toggle.focus({ preventScroll: true });
    list.inert = !expanded;
    list.setAttribute("aria-hidden", String(!expanded));
    // Keep closing items out of the tab order, including in older browsers.
    for (const item of items) item.tabIndex = expanded ? 0 : -1;
  }

  toggle.addEventListener("click", () => setExpanded(list.inert));
  shortcuts.addEventListener("keydown", event => {
    if (!["ArrowUp","ArrowDown","Home","End"].includes(event.key)) return;
    if (list.inert && ["Home","End"].includes(event.key)) return;
    event.preventDefault();
    const index = items.indexOf(document.activeElement);
    const up = event.key === "ArrowUp";
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 :
      index < 0 ? (up ? items.length - 1 : 0) :
      (index + (up ? -1 : 1) + items.length) % items.length;
    if (list.inert) setExpanded(true);
    items[next].focus();
  });
  document.addEventListener("focusin", event => {
    if (!list.inert && !shortcuts.contains(event.target)) setExpanded(false);
  });
  shortcuts.querySelector("a").addEventListener("click", () => setExpanded(false, true));
  document.addEventListener("click", (event) => {
    if (!list.inert && !shortcuts.contains(event.target)) setExpanded(false, shortcuts.contains(document.activeElement));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !list.inert) {
      event.preventDefault();
      setExpanded(false, true);
    }
  });

  close.addEventListener("click", () => dialog.close());
  dialog.querySelector(".text-link").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => toggle.focus({ preventScroll: true }));
  for (const control of shortcuts.querySelectorAll("[data-quick-panel]")) {
    control.addEventListener("click", () => {
      const panel = control.dataset.quickPanel;
      setExpanded(false, true);
      dialog.querySelector("h2").textContent = labels[panel];
      for (const content of dialog.querySelectorAll("[data-quick-content]")) {
        content.hidden = content.dataset.quickContent !== panel;
      }
      status.textContent = "";
      dialog.showModal();
      close.focus();
    });
  }

  if (location.hash === "#cam-nhan") {
    const openFeedback = () => shortcuts.querySelector('[data-quick-panel="feedback"]').click();
    if (window.notebookMotion?.pending) document.addEventListener("notebook-entered", openFeedback, {once:true});
    else openFeedback();
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (send.disabled) return;
    const text = message.value.trim();
    if (!text) {
      status.textContent = labels.empty;
      message.focus();
      return;
    }
    send.disabled = true;
    status.textContent = "";
    try {
      if (navigator.share) {
        await navigator.share({text, url: location.href.split("#")[0]});
      } else {
        await navigator.clipboard.writeText(text);
        status.textContent = labels.saved;
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        message.select();
        status.textContent = labels.failure;
      }
    } finally {
      send.disabled = false;
    }
  });
}

initQuickActions();
