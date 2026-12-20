// The OS remains authoritative unless the reader explicitly chooses a site preference.
(() => {
  const root = document.documentElement;
  const key = 'finance-notebook-motion';
  const query = '(prefers-reduced-motion: reduce)';
  const os = window.matchMedia(query);
  const modes = ['system', 'full', 'reduced'];
  const motion = window.notebookMotion = new EventTarget();
  const canPrompt = typeof window.HTMLDialogElement?.prototype.showModal === 'function';
  let dialog, launcher, leaving, activeMode, memory;
  function read() {
    for (const area of ['localStorage', 'sessionStorage']) {
      try {
        const mode = window[area].getItem(key);
        if (modes.includes(mode)) return mode;
      } catch {}
    }
    return memory;
  }
  function save(mode) {
    activeMode = memory = mode;
    for (const area of ['localStorage', 'sessionStorage']) {
      try { window[area].setItem(key, mode); return; } catch {}
    }
  }
  function sync(force = false) {
    const previous = motion.matches;
    motion.matches = motion.pending || activeMode === 'reduced' || (activeMode !== 'full' && window.matchMedia(query).matches);
    root.dataset.motion = motion.matches ? 'reduced' : 'full';
    if (force || previous !== motion.matches) motion.dispatchEvent(new Event('change'));
  }
  activeMode = read();
  motion.pending = canPrompt && !activeMode && os.matches;
  if (motion.pending) root.setAttribute('data-welcome-pending','');
  sync();
  os.addEventListener?.('change', () => sync());

  const t = (vi, en) => root.lang === 'en' ? en : vi;
  const icon = path => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  const lines = icon('M3 6h10M3 12h6m-6 6h10M15 5l6 7-6 7M9 8l3 4-3 4');
  const check = icon('M4 12l5 5L20 6');
  const arrow = icon('M3 12h17m-6-6 6 6-6 6');
  const monitor = icon('M3 4h18v13H3zM8 21h8m-4-4v4');
  const phone = icon('M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1ZM11 19h2');
  function detect() {
    const ua = navigator.userAgent || '';
    const platform = navigator.userAgentData?.platform || navigator.platform || '';
    if (/iPad|iPhone|iPod/i.test(ua) || (/Mac/.test(platform) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Android/i.test(platform+' '+ua)) return 'android';
    if (/CrOS|Chrome OS/i.test(platform+' '+ua)) return 'chrome';
    if (/Mac/i.test(platform+' '+ua)) return 'mac';
    // Windows 10 and 11 share the same legacy user agent.
    if (/Win/i.test(platform) || /Windows NT/i.test(ua)) return 'windows';
    return '';
  }
  function platforms() {
    const settings=t('Cài đặt','Settings'), access=t('Trợ năng','Accessibility');
    const win11=[settings,access,t('Hiệu ứng hình ảnh','Visual effects'),t('Bật Animation effects','Turn on Animation effects')];
    const win10=[settings,t('Dễ truy nhập','Ease of Access'),t('Màn hình','Display'),t('Bật Hiển thị hoạt ảnh trong Windows','Turn on Show animations in Windows')];
    const reduce=t('Tắt Giảm chuyển động','Turn off Reduce Motion');
    return {
      '':[t('Chọn thiết bị','Select your device')],
      windows:['Windows',win11,win10],
      win11:['Windows 11',win11],
      win10:['Windows 10',win10],
      mac:['macOS',[t('Cài đặt hệ thống','System Settings'),access,t('Màn hình','Display'),reduce]],
      ios:['iPhone / iPad',[settings,access,t('Chuyển động','Motion'),reduce]],
      android:['Android',[settings,access,t('Màu sắc và chuyển động','Color and motion'),t('Tắt Xóa ảnh động','Turn off Remove animations')]],
      samsung:['Samsung Galaxy',[settings,access,t('Cải thiện thị giác','Vision enhancements'),t('Tắt Giảm ảnh động','Turn off Reduce animations')]],
      chrome:['ChromeOS',[settings,access,t('Màn hình và chế độ phóng đại','Display and magnification'),t('Tắt Giảm hiệu ứng động','Turn off Reduced animations')]],
      gnome:['Linux · GNOME',[settings,access,t('Thị giác','Seeing'),t('Bật Hiệu ứng động','Turn on Animation Effects')]],
      other:[t('Thiết bị khác','Other device'),[t('Tìm “Giảm chuyển động” hoặc “Hiệu ứng động” trong cài đặt trợ năng của thiết bị hoặc trình duyệt.','Search for “Reduce motion” or “Animation effects” in your device or browser accessibility settings.')]]
    };
  }

  function finishScreen(node) {
    if (dialog !== node) return;
    clearTimeout(leaving);
    leaving = null;
    const automatic = node.classList.contains('motion-welcome');
    if (node.open) node.close();
    node.remove();
    dialog = null;
    root.removeAttribute('data-motion-dialog');
    if (!automatic) {
      launcher?.focus({preventScroll:true});
      return;
    }
    const fragment = location.hash.split('#').at(-1);
    const anchor = fragment && document.getElementById(fragment);
    if (anchor && anchor.getBoundingClientRect().top >= innerHeight) anchor.scrollIntoView({behavior:'instant'});
    const target = anchor || document.querySelector('main');
    if (target) {
      const temporary = !target.hasAttribute('tabindex');
      if (temporary) target.tabIndex = -1;
      target.focus({preventScroll:true});
      if (temporary) target.removeAttribute('tabindex');
    }
    document.dispatchEvent(new Event('notebook-entered'));
  }

  function choose(mode, persist = true) {
    const node = dialog;
    if (!node || node.hasAttribute('data-leaving')) return;
    const welcome = motion.pending;
    if (persist) save(mode);
    else activeMode = mode;
    motion.pending = false;
    node.setAttribute('data-leaving','');
    sync(welcome);
    if (welcome && !motion.matches) {
      node.addEventListener('transitionend', e => {
        if (e.target === node && e.propertyName === 'opacity') finishScreen(node);
      });
      leaving = setTimeout(() => finishScreen(node), 350);
    } else finishScreen(node);
  }

  function showWelcome(node) {
    const devices = platforms();
    const headline = t('Trải nghiệm trọn vẹn','Experience it fully');
    const intro = t('Thiết bị của bạn đang hạn chế hiệu ứng chuyển động. Bạn có thể bật Animation effects để trải nghiệm đầy đủ các hiệu ứng tương tác của Sổ Tay Tài Chính.','Your device is currently reducing motion. Enable animation effects to experience the full visual and interactive features of The Finance Notebook.');
    node.className='motion-welcome';
    node.setAttribute('aria-describedby','welcome-intro');
    node.innerHTML=`
      <div class="welcome-page">
        <div class="welcome-bar shell">
          <span class="brand">${t('Sổ Tay Tài Chính','The Finance Notebook')}</span>
        </div>
        <div class="welcome-copy">
          <div class="welcome-ornament" aria-hidden="true">${lines}</div>
          <h2 id="motion-title" tabindex="-1" autofocus>${headline}<span>.</span></h2>
          <p id="welcome-intro">${intro}</p>
          <div class="welcome-guide">
            <div class="device-row">
              <label for="motion-device">${t('Hướng dẫn cho','Instructions for')}</label>
              <div class="device-picker">
                <span class="device-icon"></span>
                <select id="motion-device" aria-controls="device-steps"></select>
                ${icon('M6 9l6 6 6-6')}
              </div>
            </div>
            <div id="device-steps" aria-live="polite" aria-atomic="true"></div>
          </div>
          <div class="motion-answer" role="status" aria-live="polite"></div>
          <div class="welcome-actions">
            <button type="button" class="button motion-finished">${check}${t('Hoàn thành','Finished')}</button>
            <button type="button" class="button motion-full" hidden>${lines}${t('Bật hiệu ứng cho riêng trang web','Enable animations on this site')}</button>
            <button type="button" class="text-link motion-skip">${t('Tiếp tục với hiệu ứng giảm','Continue with reduced motion')}</button>
          </div>
        </div>
      </div>`;
    const bar = node.querySelector('.welcome-bar');
    const prefs = document.querySelector('.masthead .preferences, .sheet-bar .theme-toggle')?.cloneNode(true);
    if (prefs) {
      prefs.querySelector('a[aria-current]')?.removeAttribute('href');
      prefs.querySelectorAll('[data-language-target]').forEach(a=>{
        if (location.hash === '#cam-nhan') a.hash = location.hash;
        a.setAttribute('data-welcome-language','');
        a.removeAttribute('data-language-target');
      });
      bar.append(prefs);
    }
    const select = node.querySelector('select');
    const steps = node.querySelector('#device-steps');
    for (const [id,[name]] of Object.entries(devices)) select.add(new Option(name,id));
    select.value = detect();
    function instructions() {
      const id = select.value;
      node.querySelector('.device-icon').innerHTML = ['ios','android','samsung'].includes(id) ? phone : monitor;
      const [, ...paths] = devices[id];
      steps.innerHTML=paths.map((path,i)=>'<div class="device-path">'+
        (id==='windows'?'<strong>Windows '+(i===0?'11':'10')+'</strong>':'')+
        path.map((text,j)=>'<span>'+(j?arrow:'')+text+'</span>').join(' ')+'</div>').join('');
      if (!id) steps.textContent=t('Chọn hệ điều hành để xem các bước phù hợp.','Choose your operating system to see the steps.');
    }
    instructions();
    select.addEventListener('change', instructions);
    const full = node.querySelector('.motion-full');
    const done = node.querySelector('.motion-finished');
    done.addEventListener('click', () => {
      if (!window.matchMedia(query).matches) return choose('system');
      const answer = node.querySelector('.motion-answer');
      answer.textContent=t(
        'Thiết bị vẫn đang giảm chuyển động. Bạn có thể bật hiệu ứng riêng cho trang này hoặc tiếp tục với hiệu ứng giảm. Lựa chọn này không thay đổi cài đặt thiết bị.',
        'Your device is still reducing motion. Choose full or reduced motion for this site. Your device settings will stay the same.');
      done.className='text-link motion-finished';
      done.textContent=t('Kiểm tra lại','Check again');
      answer.append(' ',done);
      full.hidden=false;
      done.focus();
    });
    full.addEventListener('click',()=>choose('full'));
    node.querySelector('.motion-skip').addEventListener('click',()=>choose('reduced'));
  }

  function showSettings(node) {
    const options=[
      ['system',t('Theo thiết bị','Follow device')],
      ['full',t('Bật đầy đủ hiệu ứng','Full animations')],
      ['reduced',t('Giảm chuyển động','Reduced motion')]
    ];
    node.className='motion-settings';
    node.innerHTML=`
      <div class="motion-settings-head">
        <h2 id="motion-title" tabindex="-1" autofocus>${t('Hiệu ứng chuyển động','Motion settings')}</h2>
        <button type="button" class="motion-close" aria-label="${t('Đóng','Close')}">${icon('M6 6l12 12M6 18L18 6')}</button>
      </div>
      <p>${t('Lựa chọn chỉ áp dụng cho trang web này trên trình duyệt hiện tại.','Your choice applies only to this website in this browser.')}</p>
      ${options.map(([mode,label])=>`<button class="motion-option" type="button" value="${mode}" aria-pressed="${mode===(activeMode||'system')}">${label}${check}</button>`).join('')}`;
    node.querySelector('.motion-close').onclick=()=>finishScreen(node);
    node.querySelectorAll('.motion-option').forEach(b=>b.onclick=()=>choose(b.value));
  }

  function open(welcome) {
    if (dialog || !canPrompt) return;
    const node = document.createElement('dialog');
    dialog=node;
    node.setAttribute('aria-labelledby','motion-title');
    node.addEventListener('cancel', e=>{
      e.preventDefault();
      if (motion.pending) choose('reduced');
      else finishScreen(node);
    });
    if (welcome) showWelcome(node); else showSettings(node);
    document.body.append(node);
    root.setAttribute('data-motion-dialog','');
    node.showModal();
    node.querySelector('h2').focus({preventScroll:true});
  }

  function mount() {
    const host = document.querySelector('.footer-links, .feedback-sheet');
    if (host?.querySelector('.motion-launcher')) return;
    if (dialog) {
      clearTimeout(leaving);
      dialog.close();
      dialog.remove();
      dialog = null;
      root.removeAttribute('data-motion-dialog');
    }
    try {
      if (canPrompt && host) {
        launcher=document.createElement('button');
        launcher.className='motion-launcher';
        launcher.type='button';
        launcher.setAttribute('aria-haspopup','dialog');
        launcher.textContent=t('Hiệu ứng chuyển động','Motion settings');
        launcher.onclick=()=>open(false);
        host.append(launcher);
      }
      if (motion.pending && !window.matchMedia(query).matches) {
        motion.pending=false;
        sync(true);
        document.dispatchEvent(new Event('notebook-entered'));
      } else if (motion.pending) open(true);
    } catch (error) {
      dialog?.remove();
      dialog=null;
      root.removeAttribute('data-motion-dialog');
      motion.pending=false;
      sync(true);
      document.dispatchEvent(new Event('notebook-entered'));
      console.warn('Motion preferences unavailable',error);
    } finally {
      root.removeAttribute('data-welcome-pending');
    }
  }
  function restore() {
    const mode=read();
    if (mode && motion.pending && dialog) choose(mode,false);
    else { activeMode=mode; sync(); }
  }
  window.addEventListener('storage',e=>{
    if(e.key===key || e.key===null) {memory=undefined; restore();}
  });
  window.addEventListener('pageshow',e=>{if(e.persisted) restore()});
  document.addEventListener('DOMContentLoaded',mount,{once:true});
  document.addEventListener('reader-mounted',mount);
})();
