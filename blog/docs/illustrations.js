// Illustrations use only the assumptions displayed beside the controls.
(() => {
  const en = document.documentElement.lang === "en";
  const t = (vi, eng) => en ? eng : vi;
  const format = new Intl.NumberFormat(en ? "en-US" : "vi-VN", { maximumFractionDigits: 2 });
  const money = value => {
    const amount = format.format(Math.round(Math.abs(value)));
    return (value < 0 ? "−" : "") + (en ? "VND " + amount : amount + " đ");
  };
  const change = value => (value > 0 ? "+" : "") + money(value);
  const control = (name,label,min,max,step,initial) =>
    `<label class="slider"><span>${label}</span><b></b>
      <input name="${name}" aria-label="${label}" type="range" min="${min}" max="${max}" step="${step}" value="${initial}">
    </label>`;
  function init(box) {
    const compound = box.dataset.model === "compound";
    const title = compound ? t("Tự tính lãi kép","Explore compound interest") : t("Nếu giá cổ phiếu thay đổi?","What if the share price changes?");
    const note = compound
      ? t("Ví dụ giả định. Lãi suất cố định, nhập lãi cuối mỗi năm. Không nộp thêm, không rút tiền, chưa tính thuế và phí. Số tiền được làm tròn đến đồng.",
          "Hypothetical example. Interest compounds annually at a fixed rate, with no deposits or withdrawals. Taxes and fees are excluded. Amounts are rounded to the nearest VND.")
      : t("Ví dụ giả định. A mua ở mức 80.000 đ, B mua ở mức 120.000 đ. Lãi hoặc lỗ tính trên mỗi cổ phiếu trước phí và thuế.",
          "Hypothetical example. A paid VND 80,000 and B paid VND 120,000. Gains and losses are per share before fees and taxes.");
    const controls = compound ?
      control("principal",t("Vốn ban đầu","Initial investment"),1,100,1,1) +
      control("rate",t("Lãi suất năm","Annual rate"),0,15,.5,5) +
      control("years",t("Thời gian","Time horizon"),1,30,1,3)
      : control("price",t("Giá giả định","Hypothetical price"),60,140,1,100);
    box.setAttribute("role","group");
    box.setAttribute("aria-label",title);
    box.innerHTML = `<div class="model-heading"><h3>${title}</h3><button type="button">${t("Đặt lại","Reset")}</button></div>
      <p class="model-note">${note}</p>
      <div class="sliders">${controls}</div>
      <div class="model-results" aria-live="polite" aria-atomic="true"></div>
      <div class="plot" aria-hidden="true"></div>`;
    const sliders = [...box.querySelectorAll("input")];
    const plot = box.querySelector(".plot");
    const summary = box.querySelector(".model-results");
    const display = (i,label) => {
      sliders[i].previousElementSibling.textContent = label;
      sliders[i].setAttribute("aria-valuetext",label);
    };
    const metric = (label,value,kind="") => `<div>${label}<strong class="${kind}">${value}</strong></div>`;
    function growth(principal,rate,years) {
      const p = principal * 1000000;
      display(0,money(p));
      display(1,format.format(rate) + "%");
      display(2,years + t(" năm", years === 1 ? " year" : " years"));
      const balance = n => p * Math.pow(1 + rate / 100, n);
      const end = balance(years);
      summary.innerHTML = metric(t("Tổng cuối kỳ","Final balance"),money(end)) +
        metric(t("Tiền lãi","Interest earned"),money(end - p),"positive");
      // A zero baseline and a common vertical scale preserve the size of gains.
      const x = n => 6 + 588 * n / years;
      const y = amount => 160 - 148 * amount / end;
      const points = Array.from({ length:years+1 }, (_,n) => x(n) + "," + y(balance(n))).join(" ");
      plot.innerHTML = `<div class="chart-label"><span>${money(p)}</span><span>${money(end)}</span></div>
        <svg viewBox="0 0 600 170" width="600" height="170" focusable="false">
          <path d="M6 12H594M6 86H594M6 160H594" fill="none" stroke="var(--chart-grid)"/>
          <polygon points="6,160 ${points} 594,160" fill="currentColor" opacity=".10"/>
          <path d="M6 ${y(p)}H594" stroke="var(--muted)" stroke-dasharray="5 6" fill="none"/>
          <polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2.4" vector-effect="non-scaling-stroke"/>
          <circle cx="6" cy="${y(p)}" r="5" fill="currentColor"/><circle cx="594" cy="12" r="5" fill="currentColor"/>
        </svg><div class="chart-label"><span>${t("Năm 0","Year 0")}</span><span>${t("Năm ","Year ")+years}</span></div>
        <div class="legend">${t("Đường nét đứt biểu thị vốn ban đầu.","Dashed line shows the initial investment.")}</div>`;
    }
    function gains(price) {
      display(0,money(price*1000));
      const deltas = [(price-80)*1000,(price-120)*1000];
      const names = ["A","B"];
      const kind = x => x === 0 ? "" : x > 0 ? "positive" : "negative";
      summary.innerHTML = deltas.map((delta,i) => metric(t("Nhà đầu tư ","Investor ")+names[i],
        delta ? change(delta) : t("Hòa vốn","Break-even"),kind(delta))).join("");
      plot.innerHTML = deltas.map((delta,i) =>
        `<div class="bar-row">${names[i]}<div class="bar-track"><i class="${kind(delta)}" style="${delta<0?"right":"left"}:50%;width:${Math.abs(delta)/1200}%"></i></div></div>`).join("") +
        `<div class="chart-label signed"><span>${change(-60000)}</span><span>0</span><span>${change(60000)}</span></div>`;
    }
    function update(){
      (compound ? growth : gains)(...sliders.map(s => s.valueAsNumber));
    }
    box.addEventListener("input", update);
    box.querySelector("button").addEventListener("click", () => {
      sliders.forEach(input => input.value = input.defaultValue);
      update();
    });
    update();
    box.hidden=false;
  }
  document.querySelectorAll(".experiment").forEach(init);
})();
