(() => {
  const article = document.querySelector('.compound');
  if (!article) return;
  const en = document.documentElement.lang === 'en';
  const t = (vi,eng) => en ? eng : vi;
  const locale = t('vi-VN','en-US');
  const formatter = digits => new Intl.NumberFormat(locale,{maximumFractionDigits:digits});
  const vnd = formatter(0), dec = formatter(2);
  const money = v => vnd.format(Math.round(v))+' ₫';
  const percent = v => dec.format(Math.abs(v)<1e-10?0:v)+'%';
  const years = t('Năm','Year');
  const toc = article.querySelector('details.article-toc');
  toc.open = !matchMedia('(max-width:43rem)').matches;
  const stateKey = 'notebook-compound-v1';
  let stored = window.compoundSession || {};
  try { stored = JSON.parse(sessionStorage.getItem(stateKey)) || stored; } catch {}
  const initial = t('Vốn ban đầu','Initial capital');
  const duration = t('Thời gian (năm)','Duration (years)');
  const rate = t('Lãi suất năm','Annual rate');
  const diff = t('Chênh lệch','Difference');
  const capital = t('Vốn đã góp','Capital contributed');
  const returns = t('Lãi tích lũy','Accumulated returns');
  const value = t('Giá trị cuối kỳ','Final value');
  const profit = t('Lợi nhuận hoạt động sau thuế','After-tax operating profit');
  const principal = [initial,10000000,0,10000000000,'₫'];
  const period = [duration,20,1,50,''];
  const roi = ['ROIC',15,-30,50,'%'];
  const models = {
    comparison:{
      fields:{base:[initial,100000000,0,1000000000,'₫'],rate:[rate,8,0,30,'%'],years:[duration,30,1,50,'']},
      labels:[t('Lãi đơn','Simple interest'),t('Lãi kép','Compound interest'),diff],
      compute({base,rate,years:n}) {
        const r=rate/100;
        return series(n,i=>{
          const a=base*(1+r*i), b=base*(1+r)**i;
          return [a,b,b-a];
        });
      }
    },
    wealth:{
      fields:{base:principal,add:[t('Góp cuối tháng','Month-end deposit'),2000000,0,100000000,'₫'],
        rate:[t('Lợi suất danh nghĩa năm','Nominal annual return'),8,0,30,'%'],years:period,
        frequency:[t('Nhập lãi','Compounding'),12,1,12,'select']},
      labels:[capital,returns,value], stacked:true,
      compute({base,add,rate,years:n,frequency:m}){
        const logMonthly = Math.log1p(rate/100/m)*m/12;
        const r = Math.expm1(logMonthly);
        return series(n,i=>{
          const count=i*12, paid=base+count*add;
          const growth=Math.expm1(logMonthly*count);
          const total= r===0 ? paid : base*(1+growth)+add*growth/r;
          return [paid, Math.max(0,total-paid),total];
        });
      }
    },
    growth:{
      fields:{base:[profit,1500000000,1,10000000000,'₫'],roi,reinvest:[t('Tỷ lệ tái đầu tư','Reinvestment rate'),60,0,100,'%'],years:[duration,5,1,30,'']},
      labels:[profit],
      compute({base,roi,reinvest,years:n}){
        this.g=roi*reinvest/100;
        return series(n,i=>[base*(1+this.g/100)**i]);
      }
    },
    economic:{
      fields:{base:[t('Vốn đầu tư','Invested capital'),10000000000,0,100000000000,'₫'],roi,wacc:['WACC',10,0,50,'%']},
      compute({base,roi,wacc}) {
        const spread=roi-wacc;
        this.scenario=Math.sign(spread);
        return [[base*spread/100,spread]];
      }
    },
    risk:{
      fields:{base:[initial,100000000,0,1000000000,'₫'],a:[t('Lợi suất năm 1','Year 1 return'),50,-100,100,'%'],b:[t('Lợi suất năm 2','Year 2 return'),-50,-100,100,'%']},
      labels:[t('Giá trị danh mục','Portfolio value')],
      compute({base,a,b}){
        const factor=(1+a/100)*(1+b/100);
        this.stats=[(a+b)/2,(Math.sqrt(factor)-1)*100,(factor-1)*100];
        return [[base],[base*(1+a/100)],[base*factor]];
      }
    },
    fees:{
      fields:{base:[initial,100000000,0,1000000000,'₫'],years:[duration,30,1,50,''],rate:[t('Lợi suất trước phí','Gross annual return'),8,0,30,'%'],fee:[t('Phí hằng năm','Annual fee'),1,0,10,'%']},
      labels:[t('Không phí','No fee'),t('Sau phí','After fees'),diff],
      compute({base,years:n,rate,fee}){
        const gross=1+rate/100, net=1+(rate-fee)/100;
        this.net=(net-1)*100;
        return series(n,i=>{
          const a=base*gross**i,b=base*net**i;
          return [a,b,a-b];
        });
      }
    }
  };
  function series(years,fn){return Array.from({length:years+1},(_,i)=>fn(i));}
  const formatField = (v,u) => u==='₫'?money(v):u==='%'?percent(v):String(v);
  for(const box of article.querySelectorAll('[data-tool]')){
    const key=box.dataset.tool, model=models[key];
    const fields=Object.entries(model.fields);
    const saved=stored[key]||{}, params={};
    const result=box.querySelector('.totals');
    const form=box.querySelector('.inputs');
    const pairs=[];
    for(const [id,[name,def,min,max,unit]] of fields){
      const option=unit==='select',step=unit==='%'?0.01:1;
      const valid=v=>Number.isFinite(v)&&(step!==1||Number.isInteger(v))&&v>=min&&v<=max&&(!option||[1,12].includes(v));
      const val=valid(saved[id])?saved[id]:def;
      params[id]=val;
      const ref=key+'-'+id;
      const label=document.createElement('div');
      label.className='entry';
      label.innerHTML='<label for="'+ref+'">'+name+'</label>'+
        (option?'<select id="'+ref+'"><option value="12">'+t('Hằng tháng','Monthly')+'</option><option value="1">'+t('Hằng năm','Annually')+'</option></select>':
        '<span class="field"><input type="number" id="'+ref+'" inputmode="'+(step===1?'numeric':'decimal')+'" min="'+min+'" max="'+max+'" step="'+step+'" aria-label="'+name+' '+unit+'"><span>'+unit+'</span></span>'+
        '<input aria-label="'+name+' '+unit+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'">');
      form.append(label);
      const control=label.querySelector('input,select');
      const slider=label.querySelector('[type=range]');
      function sync(v,typing=false){
        params[id]=v;
        if(!typing)control.value=v;
        if(slider){
          slider.value=v;
          slider.setAttribute('aria-valuetext',formatField(v,unit));
          control.title=formatField(v,unit);
          slider.title=control.title;
          if(unit==='₫')label.querySelector('label').textContent=name+' · '+control.title;
        }
      }
      sync(val);
      pairs.push(()=>sync(def));
      let dragging=false;
      slider?.addEventListener('pointerdown',()=>{dragging=true});
      slider?.addEventListener('lostpointercapture',()=>{dragging=false});
      slider?.addEventListener('keydown',()=>{dragging=false});
      function input(event){
        const el=event.currentTarget;
        const raw=Number(el.value);
        if(el.value===''||!Number.isFinite(raw))return;
        const increment=unit==='₫' && el===slider && dragging ? max/1000 : step;
        const rounded=Math.round(raw/increment)*increment;
        const v=Number(Math.min(max,Math.max(min,rounded)).toFixed(2));
        sync(v,el===control&&!option&&event.type==='input'&&raw<=max&&raw>=min);
        update();
      }
      control.addEventListener('input',input);
      control.addEventListener('change',input);
      control.addEventListener('blur',()=>sync(params[id]));
      slider?.addEventListener('input',input);
    }
    box.querySelector('button.reset').onclick=()=>{pairs.forEach(reset=>reset());update()};
    const plot=box.querySelector('.plot'), cursor=box.querySelector('.inspect');
    const readout=box.querySelector('.readout'),table=box.querySelector('table');
    let rows, x, selected=Infinity, prevWidth;
    const metric=(label,v,c='')=>'<div class="'+c+'"><dt>'+label+'</dt><dd>'+v+'</dd></div>';
    const sign=v=>v>0?'positive':v<0?'negative':'';
    function update(){
      stored[key]={...params};
      window.compoundSession=stored;
      try{sessionStorage.setItem(stateKey,JSON.stringify(stored))}catch{}
      rows=model.compute(params);
      const [a,b,total]=rows.at(-1);
      let html='';
      if(key==='wealth'){
        html=metric(value,money(total),'main-figure')+metric(capital,money(a)+(total?' · '+percent(a/total*100):' · —'))+
          metric(returns,money(b)+(total?' · '+percent(b/total*100):' · —'),'positive');
      }else if(key==='growth'){
        html=metric(t('Tăng trưởng mỗi năm','Annual growth'),percent(model.g),sign(model.g))+metric(years+' '+params.years,money(a));
      }else if(key==='economic'){
        html=metric(t('Lợi nhuận kinh tế mỗi năm','Annual economic profit'),money(a),sign(a))+
          metric('ROIC − WACC',dec.format(b)+t(' điểm %',' pp'));
        for(const li of box.querySelectorAll('[data-case]'))li.setAttribute('aria-current',String(Number(li.dataset.case)===model.scenario));
      }else if(key==='risk'){
        html=metric(value,money(a))+[t('Trung bình cộng','Arithmetic mean'),t('Trung bình nhân mỗi năm','Geometric annual return'),t('Lợi suất tích lũy','Cumulative return')].map((name,i)=>metric(name,percent(model.stats[i]),sign(model.stats[i]))).join('');
      }else if(key==='fees'){
        html=metric(t('Lợi suất ròng năm','Annual net return'),percent(model.net))+metric(t('Tài sản giảm do phí','Wealth lost to fees'),money(total),sign(-total));
      }else html=metric(diff+' · '+years.toLowerCase()+' '+params.years,money(total),'main-figure');
      result.innerHTML=html;
      if(!plot)return;
      if(key==='fees')model.labels=[t('Trước phí','Before fees')+' · '+percent(params.rate),t('Sau phí','After fees')+' · '+percent(model.net),diff];
      cursor.max=rows.length-1;
      selected=rows.length-1;
      table.innerHTML='<thead><tr><th scope="col">'+years+'</th>'+model.labels.map(l=>'<th scope="col">'+l+'</th>').join('')+'</tr></thead><tbody>'+
        rows.map((row,i)=>'<tr><th scope="row">'+i+'</th>'+row.map(v=>'<td>'+money(v)+'</td>').join('')+'</tr>').join('')+'</tbody>';
      draw();
    }
    function inspect(i,force=false){
      if(!force && selected===i)return;
      selected=Math.min(rows.length-1,Math.max(0,i));
      cursor.value=selected;
      let caption=years+' '+selected;
      if(key==='risk'&&selected>0)caption+=' · '+percent(selected===1?params.a:params.b);
      cursor.setAttribute('aria-valuetext',caption);
      readout.innerHTML='<strong>'+caption+'</strong>'+rows[selected].map((v,j)=>'<div><span class="series-'+j+'">'+model.labels[j]+'</span><b>'+money(v)+'</b></div>').join('');
      plot.querySelector('.marker').setAttribute('transform','translate('+x(selected)+' 0)');
    }
    function draw(){
      const w=prevWidth=Math.max(180,plot.clientWidth||520), h=224;
      const n=rows.length-1,stack=model.stacked;
      const bound=Math.max(1,...rows.flat());
      const base=10**Math.floor(Math.log10(bound));
      const top=Math.ceil(bound/base*2)*base/2;
      const units=['₫',t('nghìn ₫','K ₫'),t('triệu ₫','M ₫'),t('tỷ ₫','B ₫'),t('nghìn tỷ ₫','T ₫')];
      const group=top>=1e6&&top<1e10&&key!=='growth'?2:Math.min(4,Math.floor(Math.log10(top)/3));
      const tick=v=>dec.format(v/1000**group);
      const left=12+Math.max(...series(4,i=>tick(i*top/4).length))*7,right=w-14;
      const columns=['risk','growth'].includes(key);
      const pad=(stack||columns)?(right-left)/(2*(n+1)):0;
      x=i=>left+pad+(right-left-2*pad)*i/n;
      const y=v=>h-(h-26)*v/top;
      let content='<text x="1" y="12">'+units[group]+'</text>';
      for(let j=0;j<=4;j++){
        const v=top*j/4,pos=y(v);
        content+='<path d="M'+left+' '+pos+'H'+right+'" stroke="var(--chart-grid)"/><text x="'+(left-7)+'" y="'+(pos+4)+'" text-anchor="end">'+tick(v)+'</text>';
      }
      const ticks=Math.min(n,Math.max(1,Math.floor((right-left)/44)));
      for(let j=0;j<=ticks;j++){
        const i=Math.round(n*j/ticks);
        content+='<text x="'+x(i)+'" y="244" text-anchor="middle">'+i+'</text>';
      }
      content+='<text x="'+((left+right)/2)+'" y="263" text-anchor="middle">'+years+'</text>';
      if(columns){
        const width=Math.min(68,pad*1.45);
        rows.forEach(([amount],i)=>{
          const rate=i===1?params.a:params.b;
          const tone=key!=='risk'||i===0||!rate?'--blue':rate>0?'--jade':'--coral';
          content+='<rect x="'+(x(i)-width/2)+'" y="'+y(amount)+'" height="'+(h-y(amount))+'" width="'+width+'" fill="var('+tone+')"/>';
        });
      }else if(stack){
        const width=Math.min(38,pad*1.6);
        rows.forEach(([paid,earned,total],i)=>{
          content+='<rect x="'+(x(i)-width/2)+'" y="'+y(paid)+'" height="'+(h-y(paid))+'" width="'+width+'" fill="var(--blue)"/>'+
            '<rect x="'+(x(i)-width/2)+'" y="'+y(total)+'" height="'+(y(paid)-y(total))+'" width="'+width+'" fill="var(--accent)"/>';
        });
      }else{
        const count=model.labels.length===1?1:2;
        for(let j=count-1;j>=0;j--){
          const line=rows.map((r,i)=>x(i)+','+y(r[j])).join(' ');
          content+='<polyline points="'+line+'" fill="none" stroke="'+(j?'var(--accent)':'var(--blue)')+'" stroke-width="2.6" '+(count>1&&j===0?'stroke-dasharray="5 4"':'')+'/>';
        }
      }
      plot.innerHTML='<svg aria-hidden="true" viewBox="0 0 '+w+' 270" width="100%" height="270">'+content+'<path class="marker" d="M0 18V224" stroke="var(--ink)" stroke-dasharray="2 3"/></svg>';
      inspect(selected,true);
    }
    update();
    if(plot){
      cursor.oninput=()=>inspect(Number(cursor.value));
      const trace=event=>{
        const rect=plot.getBoundingClientRect();
        const position=(event.clientX-rect.left)*prevWidth/rect.width;
        inspect(Math.round((position-x(0))/(x(1)-x(0))));
        hint.innerHTML=readout.innerHTML;
        hint.style.left=Math.min(Math.max(0,position-116),Math.max(0,plot.clientWidth-232))+'px';
        hint.hidden=false;
      };
      const hint=document.createElement('div');
      hint.className='chart-hint';
      hint.hidden=true;
      hint.setAttribute('aria-hidden','true');
      const holder=document.createElement('div');
      holder.className='plot-wrap';
      plot.replaceWith(holder);
      holder.append(plot,hint);
      plot.onpointerleave=()=>hint.hidden=true;
      plot.onpointercancel=()=>hint.hidden=true;
      plot.onpointerdown=trace;
      plot.onpointermove=e=>{if(e.pointerType==='mouse')trace(e)};
      if(window.ResizeObserver){
        const ro=new ResizeObserver(()=>{if(!plot.isConnected)ro.disconnect();else if(plot.clientWidth!==prevWidth)draw()});
        ro.observe(plot);
      }
    }
  }
  for(const table of article.querySelectorAll('.report-table')){
    table.addEventListener('click',event=>{
      const row=event.target.closest('tbody tr');
      if(!row)return;
      const active=row.classList.contains('marked');
      table.querySelectorAll('.marked').forEach(r=>r.classList.remove('marked'));
      if(!active)row.classList.add('marked');
    });
  }
  for(const flow of article.querySelectorAll('.concept')){
    const buttons=[...flow.querySelectorAll('button')];
    const select=b=>{
      for(const node of buttons)node.setAttribute('aria-pressed',String(b===node));
      flow.querySelector('figcaption').textContent=b.dataset.note;
    };
    for(const button of buttons){
      button.onclick=()=>select(button);
      button.onpointerenter=e=>{if(e.pointerType==='mouse')select(button)};
      button.onfocus=()=>select(button);
    }
    select(buttons[0]);
  }
})();
