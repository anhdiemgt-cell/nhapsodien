/* Khung tính thời gian bơm đổ ải (đặt trong tab Giờ bơm) */
document.addEventListener('DOMContentLoaded', () => {
  const view = document.querySelector('[data-view="gio"]');
  if (!view) return;
  const KEY = 'luongtai_tinh_bom_ai';
  const FIELDS = [['name', 'Trạm bơm'], ['area', 'Diện tích phục vụ (ha)'], ['rate', 'Mức tưới ải (m³/ha)'], ['eta', 'Hệ số lợi dụng kênh η'],
    ['q', 'Lưu lượng 1 máy (m³/h)'], ['eff', 'Hiệu suất bơm n'], ['count', 'Số máy chạy'], ['hours', 'Giờ bơm mỗi ngày']];
  const SAMPLE = { name: 'Như Quỳnh', area: '1000', rate: '2.000', eta: '0,6', q: '7.000', eff: '0,8', count: '3', hours: '20' };
  const BLANK = { ...SAMPLE, name: '', area: '', q: '', count: '' };
  let rows;
  try { rows = JSON.parse(localStorage.getItem(KEY)); } catch (e) { rows = null; }
  if (!Array.isArray(rows) || !rows.length) rows = [{ ...SAMPLE }];

  const num = t => {
    let v = String(t ?? '').trim().replace(/\s/g, '');
    if (v.includes(',') || /^[1-9]\d{0,2}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, '').replace(',', '.');
    return Number(v) || 0;
  };
  const fmt = (x, d = 0) => x.toLocaleString('vi-VN', { maximumFractionDigits: d });
  const OPTIONS = {
    rate: Array.from({ length: 21 }, (_, i) => (1000 + i * 100).toLocaleString('vi-VN')),   // 1.000 – 3.000
    eta: Array.from({ length: 19 }, (_, i) => ((10 + i * 5) / 100).toLocaleString('vi-VN')) // 0,1 – 1
  };
  const CLS = 'mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-300 text-sm bg-white';
  const control = k => OPTIONS[k] ? `<select data-field="${k}" class="${CLS}"></select>`
    : `<input data-field="${k}" ${k === 'name' ? '' : 'inputmode="decimal"'} class="${CLS}">`;
  // nạp lựa chọn, giữ cả số đã nhập trước đó dù không có trong danh sách
  const fillOptions = (el, key, value) => {
    const list = [...OPTIONS[key]];
    if (value && !list.some(x => num(x) === num(value))) list.push(value);
    list.sort((a, b) => num(a) - num(b));
    el.innerHTML = list.map(x => `<option value="${num(x)}">${x}</option>`).join('') +
      (key === 'rate' ? '<option value="other">Số khác…</option>' : '');
    el.value = String(num(value));
  };
  const calc = r => {
    const area = num(r.area), rate = num(r.rate), eta = num(r.eta), q = num(r.q), eff = num(r.eff), count = num(r.count), hours = num(r.hours);
    if (!(area > 0 && rate > 0 && eta > 0 && eta <= 1 && q > 0 && eff > 0 && eff <= 1 && count > 0 && hours > 0 && hours <= 24)) return null;
    const water = area * rate / eta, perDay = q * count * hours * eff;
    return { water, perDay, days: water / perDay, machineHours: water / (q * eff) };
  };

  const card = document.createElement('div');
  card.className = 'mt-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3';
  card.innerHTML = `<h3 class="font-extrabold text-blue-900">TÍNH THỜI GIAN BƠM ĐỔ ẢI</h3>
    <div data-list class="space-y-3"></div>
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" data-add class="px-4 py-2 rounded-xl bg-blue-700 text-white text-sm font-bold">+ Thêm trạm</button>
      <p data-total class="text-sm font-bold text-slate-700"></p>
    </div>`;
  view.appendChild(card);
  const list = card.querySelector('[data-list]');

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} };
  const update = () => {
    let hoursSum = 0, waterSum = 0;
    rows.forEach((r, i) => {
      const out = list.children[i].querySelector('[data-out]'), x = calc(r);
      if (!x) { out.textContent = 'Nhập đủ số liệu (η và n từ 0 đến 1, giờ bơm tối đa 24).'; return; }
      waterSum += x.water; hoursSum += x.machineHours;
      out.textContent = `Lượng nước: ${fmt(x.water)} m³ · Bơm được: ${fmt(x.perDay)} m³/ngày · Thời gian bơm: ${fmt(x.days, 2)} ngày (làm tròn ${Math.ceil(x.days - 1e-9)} ngày) · Tổng giờ máy: ${fmt(x.machineHours)}`;
    });
    card.querySelector('[data-total]').textContent = waterSum ? `Tổng cộng: ${fmt(waterSum)} m³, ${fmt(hoursSum)} giờ máy` : '';
  };
  const render = () => {
    list.innerHTML = '';
    rows.forEach((r, i) => {
      const box = document.createElement('div');
      box.className = 'rounded-xl border border-slate-200 p-3';
      box.innerHTML = `<div class="grid grid-cols-2 md:grid-cols-4 gap-2">${FIELDS.map(([k, label]) =>
        `<label class="text-xs font-semibold text-slate-600">${label}${control(k)}</label>`).join('')}</div>
        <p data-out class="mt-2 text-sm font-bold text-emerald-700"></p>
        <button type="button" data-del class="mt-1 text-xs font-bold text-red-600">Xóa trạm này</button>`;
      box.querySelectorAll('[data-field]').forEach(inp => {
        const key = inp.dataset.field;
        if (OPTIONS[key]) fillOptions(inp, key, r[key]);
        else inp.value = r[key] ?? '';
        inp.addEventListener(OPTIONS[key] ? 'change' : 'input', () => {
          let value = inp.value;
          if (value === 'other') {
            const typed = num(prompt('Nhập mức tưới ải (m³/ha):'));
            value = typed > 0 ? typed.toLocaleString('vi-VN') : r[key];
          } else if (OPTIONS[key]) value = Number(value).toLocaleString('vi-VN');
          r[key] = value;
          if (OPTIONS[key]) fillOptions(inp, key, value);
          save(); update();
        });
      });
      box.querySelector('[data-del]').addEventListener('click', () => {
        rows.splice(i, 1);
        if (!rows.length) rows.push({ ...BLANK });
        save(); render();
      });
      list.appendChild(box);
    });
    update();
  };
  card.querySelector('[data-add]').addEventListener('click', () => { rows.push({ ...BLANK }); save(); render(); });
  render();
});
