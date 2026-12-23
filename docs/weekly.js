(() => {
  const page = document.querySelector('.weekly');
  if (!page) return;
  const find = selector => page.querySelector(selector);
  const en = document.documentElement.lang === 'en';
  const motion = window.notebookMotion || matchMedia('(prefers-reduced-motion: reduce)');
  const locale = en ? 'en-US' : 'vi-VN';
  const integer = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, {maximumFractionDigits:1});
  const money = n => integer.format(n) + (en ? ' VND' : ' ₫');
  const share = (n,total) => {
    if (!total || !n) return '0%';
    const ratio = n/total*100;
    if (ratio < .05) return en ? '<0.1%' : '<0,1%';
    if (ratio >= 99.95 && n !== total) return en ? '>99.9%' : '>99,9%';
    return percent.format(ratio) + '%';
  };

  const chart = find('.weekly-bars');
  let tip;
  function dismiss(){
    if (tip) tip.hidden = true;
    tip = null;
  }
  for (const bar of chart.querySelectorAll('button')) {
    const show = () => {
      dismiss();
      tip = bar.nextElementSibling;
      tip.style.top = bar.offsetTop + 'px';
      tip.hidden = false;
    };
    bar.addEventListener('focus',show);
    bar.addEventListener('click',show);
    bar.addEventListener('pointerenter',show);
    bar.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse') dismiss(); });
    bar.addEventListener('blur',dismiss);
  }
  document.addEventListener('pointerdown',e=>{if(!chart.contains(e.target))dismiss()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()});
  window.addEventListener('resize',dismiss);

  const tool = find('.wk-tool');
  const fields = [...tool.querySelectorAll('input')];
  const labels = fields.slice(1).map(input=>input.labels[0].textContent);
  const pieces = [...tool.querySelectorAll('.wk-strip button')];
  const detail = find('#wk-detail');
  const leader = find('.wk-leader');
  const totalText = find('#wk-total'), balanceText = find('#wk-balance');
  const state = find('#wk-state'), error = find('#wk-error');
  let values = [], total = 0, announce;
  function display(node,text) {
    if (node.textContent === text) return;
    node.textContent = text;
    node.getAnimations?.().forEach(a=>a.cancel());
    if (!motion.matches && !motion.pending && node.animate) {
      node.animate([{opacity:.7,translate:'0 2px'},{opacity:1,translate:'0 0'}],{duration:180,easing:'ease-out'});
    }
  }
  function inspect(i) {
    pieces.forEach((piece,k)=>piece.setAttribute('aria-pressed',String(i===k && values[k]>0)));
    detail.textContent = total ? pieces[i].getAttribute('aria-label') : (en?'No spending recorded.':'Chưa có khoản chi nào.');
  }
  function parse(field) {
    const raw = field.value.trim();
    // Accept ungrouped digits or correctly grouped thousands, never strip a negative sign.
    if (!/^(?:\d+|\d{1,3}([., ])\d{3}(?:\1\d{3})*)$/.test(raw)) return null;
    const amount = Number(raw.replace(/[., ]/g,''));
    return amount <= 999999999999 ? amount : null;
  }
  function update(changed) {
    clearTimeout(announce);
    const amounts = fields.map(parse);
    fields.forEach((input,i)=>input.setAttribute('aria-invalid', String(amounts[i]===null)));
    const valid = !amounts.includes(null);
    error.hidden = valid;
    find('.wk-breakdown').hidden = !valid;
    const [budget,...costs] = amounts;
    values = costs;
    total = valid ? costs.reduce((sum,n)=>sum+n,0) : 0;
    const balance = budget-total;
    display(totalText,valid ? money(total) : '—');
    display(balanceText,valid ? money(Math.abs(balance)) : '—');
    state.textContent = !valid ? (en?'Budget balance':'Chênh lệch ngân sách') :
      balance<0 ? (en?'Over budget':'Vượt ngân sách') :
      balance>0 ? (en?'Remaining budget':'Ngân sách còn lại') : (en?'On budget':'Vừa đủ ngân sách');
    balanceText.dataset.over = String(valid && balance<0);
    pieces.forEach((part,i)=>{
      const pct = valid ? share(values[i],total) : '—';
      find('#share'+(i+1)).textContent = pct;
      part.style.width = (total ? values[i]/total*100 : 0)+'%';
      part.disabled = !total || !values[i];
      part.setAttribute('aria-label',labels[i]+' · '+money(values[i])+' · '+pct);
    });
    if (!valid) return;
    const maximum = Math.max(...values);
    const top = values.map((v,i)=>v===maximum ? labels[i] : null).filter(Boolean);
    const tied = top.length > 1;
    leader.hidden = !total;
    const prefix = tied ? (en?'Joint largest categories':'Các nhóm chi nhiều nhất') :
      (en?'Largest category':'Nhóm chi nhiều nhất');
    leader.textContent = total ? prefix + ' — ' + top.join(', ') + ' · ' + money(maximum) +
      ' (' + share(maximum,total) + ')' + (tied ? (en?' each':' mỗi nhóm') : '') : '';
    inspect(changed>0 && values[changed-1] ? changed-1 : values.indexOf(maximum));
    announce = setTimeout(()=>{
      find('#wk-status').textContent = [totalText.parentElement.textContent,state.textContent,
        balanceText.textContent,leader.textContent].join('. ');
    },300);
  }
  pieces.forEach((part,i)=>{
    part.addEventListener('click',()=>inspect(i));
    part.addEventListener('focus',()=>inspect(i));
    part.addEventListener('pointerenter',()=>inspect(i));
  });
  fields.forEach((input,i)=>{
    input.addEventListener('focus',()=>{
      const amount = parse(input);
      if(amount!==null) input.value=String(amount);
      input.select();
    });
    input.addEventListener('input',()=>update(i));
    input.addEventListener('blur',()=>{
      const amount = parse(input);
      if(amount!==null) input.value = integer.format(amount);
    });
  });
  find('.wk-reset').addEventListener('click',()=>{
    fields.forEach(input=>input.value=input.defaultValue);
    update();
  });
  tool.hidden = false;
  update();
  window.addEventListener('pageshow',()=>update());
})();
