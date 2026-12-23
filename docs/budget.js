(() => {
  const page = document.querySelector('.budget');
  if (!page) return;
  const find = selector => page.querySelector(selector);
  const en = document.documentElement.lang === 'en';
  const motion = window.notebookMotion || matchMedia('(prefers-reduced-motion: reduce)');
  const group = new Intl.NumberFormat(en ? 'en-US' : 'vi-VN', {maximumFractionDigits:0});
  const money = value => group.format(value) + (en ? ' VND' : ' ₫');

  // The exact figures are also available in the table immediately after the chart.
  const chart = find('.incomes');
  const tip = find('.budget-tip');
  const hide = () => { tip.hidden = true; };
  function show(bar) {
    tip.replaceChildren(document.createTextNode(bar.dataset.label), document.createElement('br'),
      document.createTextNode(bar.dataset.exact));
    tip.hidden = false;
    const x = bar.getBoundingClientRect().left - chart.getBoundingClientRect().left +
      (bar.offsetWidth - tip.offsetWidth) / 2;
    tip.style.left = Math.max(6, Math.min(x,chart.clientWidth-tip.offsetWidth-6)) + 'px';
    tip.style.top = (bar.getBoundingClientRect().top - chart.getBoundingClientRect().top -
      tip.offsetHeight - 30) + 'px';
  }
  for (const bar of chart.querySelectorAll('button')) {
    for (const name of ['focus','pointerenter','click']) bar.addEventListener(name,()=>show(bar));
    for (const name of ['blur','pointerleave']) bar.addEventListener(name,hide);
  }
  document.addEventListener('keydown',event=>{ if(event.key==='Escape') hide(); });
  document.addEventListener('pointerdown',event=>{ if(!event.target.closest('.incomes button')) hide(); });
  window.addEventListener('resize',hide);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries=>{
      for (const entry of entries) if(entry.isIntersecting) {
        entry.target.classList.add('entered');
        observer.unobserve(entry.target);
      }
    },{threshold:.2});
    observer.observe(chart);
    observer.observe(find('.cycle'));
  }

  const planner = find('.planner');
  const income = find('#income');
  const error = find('#income-error');
  const sliders = [find('#share-0'),find('#share-1')];
  const result = [find('#sum-0'),find('#sum-1'),find('#sum-2'),find('#annual')];
  const rates = [0,1,2].map(i=>find('#rate-'+i));
  const tracks = planner.querySelectorAll('.split span');
  const status = find('#budget-status');
  let announcement;
  function render() {
    const raw = income.value.trim();
    const valid = /^(?:\d+|\d{1,3}([., ])\d{3}(?:\1\d{3})*)$/.test(raw);
    const amount = Number(raw.replace(/[., ]/g,''));
    const invalid = !valid || amount > 999999999999;
    error.hidden = !invalid;
    income.setAttribute('aria-invalid',String(invalid));
    const shares = sliders.map(slider=>slider.valueAsNumber);
    shares.push(100-shares[0]-shares[1]);
    shares.forEach((share,i)=>{
      rates[i].textContent = share+'%';
      tracks[i].style.width = share+'%';
      if (sliders[i]) sliders[i].setAttribute('aria-valuetext',share+'%');
    });
    // Calculate the projection before rounding amounts for display in whole dong.
    const amounts = shares.map(share=>amount*(share/100));
    amounts.push(amounts[2]*12);
    result.forEach((node,i)=>{
      const text = invalid ? '—' : money(amounts[i]);
      if (node.textContent === text) return;
      node.textContent = text;
      node.getAnimations?.().forEach(a=>a.cancel());
      if (!motion.matches && !motion.pending && node.animate)
        node.animate([{opacity:.72,transform:'translateY(2px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'});
    });
    clearTimeout(announcement);
    announcement = setTimeout(()=>{
      status.textContent = invalid ? '' : (en ? 'Savings ' : 'Tiết kiệm ') + shares[2] + '%. ' +
        result[2].textContent + (en?' per month, ':' mỗi tháng, ') + result[3].textContent +
        (en?' per year.':' mỗi năm.');
    },280);
  }
  income.addEventListener('focus',()=>{
    if (error.hidden) income.value = income.value.replace(/\D/g,'');
    income.select();
  });
  income.addEventListener('input',render);
  income.addEventListener('blur',()=>{
    if(error.hidden) income.value = group.format(Number(income.value.replace(/\D/g,'')));
  });
  sliders.forEach((slider,i)=>{
    slider.addEventListener('input',()=>{
      const limit = 100 - sliders[1-i].valueAsNumber;
      slider.value = Math.min(slider.valueAsNumber, limit);
      render();
    });
  });
  find('.restore').addEventListener('click',()=>{
    for (const input of [income,...sliders]) input.value = input.defaultValue;
    render();
  });
  planner.hidden = false;
  render();
  window.addEventListener('pageshow',render);

  // Keep all four explanations in the document if scripting is unavailable.
  const wheel = find('.wheel');
  const buttons = [...wheel.querySelectorAll('button')];
  const number = wheel.querySelector('span');
  function stage(i) {
    number.textContent = '0'+(i+1);
    buttons.forEach((button,k)=>{
      button.setAttribute('aria-pressed',String(i===k));
      find('#step-'+k).hidden = i!==k;
    });
  }
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>stage(i));
    button.addEventListener('keydown',event=>{
      const keys = {ArrowLeft:i+3,ArrowUp:i+3,ArrowRight:i+1,ArrowDown:i+1,Home:0,End:3};
      if (!Object.hasOwn(keys,event.key)) return;
      event.preventDefault();
      const next = keys[event.key]%4;
      buttons[next].focus();
      stage(next);
    });
  });
  stage(0);
  wheel.hidden = false;
})();
