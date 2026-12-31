document.addEventListener('DOMContentLoaded', () => {
  const POINTS = ['Kênh Vàng', 'Văn Dương', 'Thứa', 'Văn Thai', 'Ngọc Quan'];
  const WATER = [['kv', 'Kênh Vàng', 'Bể hút TB Kênh Vàng 2'], ['vd', 'Văn Dương', 'Cống Ngụ'], ['ad', 'Ấp Dừa', 'Cầu Đào Xá'],
    ['vt_tl', 'Văn Thai TL', 'Bể hút TB Văn Thai'], ['vt_hl', 'Văn Thai HL', 'Bể hút TB Văn Thai'], ['nq_tl', 'Ngọc Quan TL', 'Cống số 1'], ['nq_hl', 'Ngọc Quan HL', 'Cống số 1']];
  const now = new Date();
  const today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const td = 'border border-slate-300 px-2 py-1.5 text-center';
  const input = key => `<input data-key="${key}" inputmode="decimal" disabled class="w-20 px-2 py-1 text-center rounded border border-slate-300 disabled:border-transparent disabled:bg-transparent">`;
  const header = document.querySelector('header');
  const main = document.querySelector('main');

  const RAIN_ROWS = k => [k, k + '2', k + '3'];
  const ALL_ROWS = [...RAIN_ROWS('dem'), ...RAIN_ROWS('ngay')];
  const PUMPS = ['Nhất Trai', 'Kênh Vàng 1', 'Kênh Vàng 2', 'Kênh Vàng 3', 'Ấp Dừa', 'Minh Tân', 'Văn Thai', 'Ngọc Quan', 'Ngọc Trì', 'Văn Dương'];
  const PUMP_ROWS = 12;
  // "7-12=3": bơm từ 7 đến 12 giờ, 3 máy. NCĐ, TD không tính giờ.
  const parsePump = text => {
    const t = String(text).replace(/\s/g, '').replace(/,/g, '.').toUpperCase();
    if (!t) return '';
    const m = t.match(/^(\d{1,2}(?:\.\d+)?)-(\d{1,2}(?:\.\d+)?)=(\d{1,2}|NCĐ|NCD|TD)$/);
    if (!m) return null;
    const from = Number(m[1]), to = Number(m[2]);
    if (from >= to || to > 24) return null;
    return { from, to, machines: Number(m[3]) || 0 };
  };
  const SLD = ['Minh Tân', 'Kênh Vàng I', 'Ngọc Quan', 'Ấp Dừa', 'Ngọc Trì', 'Văn Thai', 'Kênh Vàng II', 'Kênh Vàng III', 'Nhất Trai', 'Văn Dương'];
  // Số liệu có sẵn trong file mẫu tháng 11/2026
  const SLD_SEED = {};
  [['C', ['360','7040','1280','','','','','2100+240','']], ['D', ['120','','160','','','','','480','']], ['E', ['720','3520','','','','','','1400','']],
   ['G', ['','','619','235+80','80+20+40','618+211+176','1800+560+800','','270+90+180']], ['J', ['35','216','20','','','','','72','']],
   ['M', ['0,95','0,96','0,95','','','','','0,96','']], ['N', ['80','26','525','504','195','1390','1880','3996','633']], ['P', ['','Bơm tưới','','','','','','','']]]
    .forEach(([col, list]) => list.forEach((v, r) => { if (v) SLD_SEED[col + r] = v; }));
  // Cho phép gõ phép cộng như trong Excel, ví dụ 235+80
  const calc = text => String(text).replace(/\s/g, '').replace(/^=/, '').split('+').reduce((sum, part) => {
    if (sum === null || part === '') return sum;
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(part)) part = part.replace(/\./g, '');
    const n = parse(part);
    return n === null ? null : sum + n;
  }, 0);
  const cell = (key, w = 'w-20') => `<input data-key="${key}" disabled class="${w} px-1 py-1 text-center rounded border border-slate-300 disabled:border-transparent disabled:bg-transparent">`;
  const out = key => `<span data-c="${key}"></span>`;
  const sldTable = () => {
    const h = (text, attr = '') => `<th ${attr} class="${td}">${text}</th>`;
    const two = 'rowspan="2"', three = 'rowspan="3"';
    return `<tr class="bg-slate-100">${h('TT', three)}${h('TÊN TRẠM BƠM', three + ' style="text-align:left"')}${h('CÔNG SUẤT ĐIỆN BƠM (Kwh)', 'colspan="4" rowspan="2"')}${h('AS<br>TB, VP', two)}${h('TỔNG<br>Đ.BƠM + AS', two)}${h('THẤP<br>ĐIỂM', two)}${h('GIỜ<br>BƠM', two)}${h('CÔNG SUẤT<br>BƠM<br>BÌNH QUÂN', two)}${h('CÔNG SUẤT<br>PHẢN KHÁNG', two)}${h('HỆ SỐ<br>COS φ', three)}${h('<span data-c="prev"></span>', three)}${h('So sánh tăng giảm', three)}${h('GHI CHÚ', three)}</tr>
      <tr class="bg-slate-100"></tr>
      <tr class="bg-slate-100">${['Giá 1', 'Giá 2', 'Giá 3', 'Tổng', 'kwh', 'kwh', '%', 'Giờ', 'Kw', ''].map((t, i) => h(t, i < 4 ? 'style="width:6.5rem;min-width:6.5rem"' : '')).join('')}</tr>` +
      SLD.map((name, r) => `<tr><td class="${td}">${r + 1}</td><th class="${td} whitespace-nowrap" style="text-align:left">${name}</th>` +
        ['C', 'D', 'E'].map(c => `<td class="${td}">${cell(c + r)}</td>`).join('') +
        `<td class="${td} font-bold">${out('F' + r)}</td><td class="${td}">${cell('G' + r, 'w-28')}</td><td class="${td} font-bold">${out('H' + r)}</td><td class="${td}">${out('I' + r)}</td><td class="${td}">${cell('J' + r)}</td><td class="${td}">${out('K' + r)}</td>` +
        ['L', 'M', 'N'].map(c => `<td class="${td}">${cell(c + r)}</td>`).join('') +
        `<td class="${td}">${out('O' + r)}</td><td class="${td}">${cell('P' + r, 'w-32')}</td></tr>`).join('') +
      `<tr class="bg-amber-50 font-bold"><th class="${td}"></th><th class="${td}" style="text-align:left">TỔNG XN</th>${['C', 'D', 'E', 'F'].map(c => `<td class="${td}">${out(c + 'T')}</td>`).join('')}<td class="${td}"></td><td class="${td}">${out('HT')}</td><td class="${td}">${out('IT')}</td>` +
      `<td class="${td}"></td>`.repeat(4) + `<td class="${td}">${out('NT')}</td><td class="${td}">${out('OT')}</td><td class="${td}"></td></tr>`;
  };

  const checkPumpColumn = (el, c) => {
    let end = 0, error = null;
    const full = [];
    for (let r = 0; r < PUMP_ROWS; r++) {
      const input = el.querySelector(`[data-key="r${r}_${c}"]`);
      const x = parsePump(input.value);
      let message = '';
      if (end >= 24 && input.value.trim()) message = 'đã đủ 24 giờ, hãy chuyển sang ngày hôm sau và nhập từ 0 giờ';
      else if (x === null) message = `"${input.value}" sai cú pháp (ví dụ 7-12=3)`;
      else if (x && x.from < end) message = `giờ phải tăng dần, "${input.value}" phải bắt đầu từ ${String(end).replace('.', ',')} giờ trở đi`;
      // ô trống nằm dưới mốc 24 giờ thì khóa
      full.push({ input, locked: end >= 24 && !input.value.trim(), message });
      if (message && !error) error = { input, message };
      if (x && !message) end = x.to;
    }
    return { full, error };
  };
  // Định dạng số kiểu Việt Nam: 1.234.567,89
  const fmtVN = n => (Math.round(n * 100) / 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
  const fmtExpr = text => String(text ?? '').split('+').map(part => {
    const t = part.replace(/\s/g, '').replace(/^=/, '');
    if (t === '' || /^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(t)) return t;
    const n = parse(t);
    return n === null ? part : n.toLocaleString('vi-VN', { maximumFractionDigits: 4 });
  }).join('+');
  const views = {
    sld: { title: 'SẢN LƯỢNG TIÊU THỤ ĐIỆN TRẠM BƠM ĐẦU MỐI', table: sldTable },
    gio: {
      title: 'GIỜ MÁY TRẠM BƠM ĐẦU MỐI',
      table: () => `<tr class="bg-slate-100">${PUMPS.map(p => `<th class="${td}">${p}</th>`).join('')}</tr>` +
        Array.from({ length: PUMP_ROWS }, (_, r) => `<tr>${PUMPS.map((p, c) => `<td class="${td}"><input data-key="r${r}_${c}" disabled class="w-24 px-1 py-1 text-center rounded border border-slate-300 disabled:border-transparent disabled:bg-transparent"></td>`).join('')}</tr>`).join('') +
        [['hours', 'Tổng giờ bơm'], ['machine', 'Tổng giờ máy']].map(([k, n]) => `<tr class="bg-amber-50 font-bold">${PUMPS.map((p, c) => `<td class="${td}"><div class="text-[11px] font-normal">${n}</div><span data-${k}="${c}"></span></td>`).join('')}</tr>`).join('')
    },
    nuoc: {
      title: 'MỰC NƯỚC TẠI CÁC ĐIỂM ĐO XN LƯƠNG TÀI QUẢN LÝ',
      table: () => `<tr class="bg-slate-100"><th rowspan="2" class="${td}">Tên điểm đo</th>` +
        WATER.slice(0, 3).map(w => `<th rowspan="2" class="${td}">${w[1]}<div class="text-[11px] font-normal">${w[2]}</div></th>`).join('') +
        [['Văn Thai', 'Bể hút TB Văn Thai'], ['Ngọc Quan', 'Cống số 1']].map(g => `<th colspan="2" class="${td}">${g[0]}<div class="text-[11px] font-normal">${g[1]}</div></th>`).join('') +
        `</tr><tr class="bg-slate-100">${['TL', 'HL', 'TL', 'HL'].map(t => `<th class="${td}">${t}</th>`).join('')}</tr>` +
        ['6h', '13h', '16h'].map(t => `<tr><th class="${td}">${t}</th>${WATER.map(w => `<td class="${td}">${input(t + '_' + w[0])}</td>`).join('')}</tr>`).join('')
    },
    mua: {
      title: 'LƯỢNG MƯA TẠI CÁC ĐIỂM ĐO XN LƯƠNG TÀI QUẢN LÝ',
      table: () => `<tr class="bg-slate-100"><th class="${td}">Buổi</th><th class="${td}">Thời điểm đo</th>${POINTS.map(p => `<th class="${td}">${p}</th>`).join('')}<th class="${td}">Bình quân</th></tr>` +
        [['dem', 'Đêm'], ['ngay', 'Ngày']].map(([k, n]) => RAIN_ROWS(k).map((r, x) => `<tr>${x === 0 ? `<th rowspan="3" class="${td}">${n}</th>` : ''}<td class="${td}"><input type="time" data-key="${r}_t" disabled class="px-2 py-1 rounded border border-slate-300 disabled:border-transparent disabled:bg-transparent"></td>${POINTS.map((p, i) => `<td class="${td}">${input(r + '_' + i)}</td>`).join('')}<td class="${td} font-bold" data-avg="${r}"></td></tr>`).join('')).join('') +
        `<tr class="bg-amber-50 font-bold"><th colspan="2" class="${td}">Tổng</th>${POINTS.map((p, i) => `<td class="${td}" data-sum="${i}"></td>`).join('')}<td class="${td}" data-avg="tong"></td></tr>`
    }
  };

  const nav = document.createElement('nav');
  nav.className = 'bg-white border-b border-slate-200 px-3 py-2 flex flex-wrap justify-center gap-2';
  header.after(nav);
  const tabs = [['nuoc', 'Mực nước'], ['mua', 'Lượng mưa'], ['gio', 'Giờ bơm trạm bơm đầu mối'], ['sld', 'Sản lượng tiêu thụ điện trạm bơm đầu mối'], ['dien', 'Sản lượng tiêu thụ điện trạm bơm cục bộ']];

  const parse = v => { const t = String(v).trim().replace(',', '.'); return t === '' ? '' : (/^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null); };
  const show = v => v === '' || v === undefined ? '' : String(v).replace('.', ',');
  const round = n => String(Math.round(n * 100) / 100).replace('.', ',');

  Object.entries(views).forEach(([id, v]) => {
    const el = document.createElement('section');
    el.dataset.view = id;
    v.el = el; v.data = {}; v.dirty = new Set(); v.unsub = null;
    el.className = 'hidden flex-1 max-w-[1600px] w-full mx-auto px-3 py-5';
    el.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
      <h2 class="text-center font-extrabold text-slate-800">${v.title}</h2>
      <div class="flex flex-wrap items-center justify-start gap-2">
        <label class="text-sm font-semibold mr-2">Ngày <input type="date" value="${today}" class="ml-1 px-2 py-1 rounded border border-slate-300"></label>
        <button type="button" class="hidden px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold">Lưu số liệu</button>
      </div>
      <div class="overflow-x-auto"><table class="w-full border-collapse text-sm">${v.table()}</table></div>
      <p class="text-xs text-slate-500">Đăng nhập tại "Đăng nhập & Chỉnh sửa" để nhập số liệu.</p></div>`;
    main.after(el);
    v.date = el.querySelector('input[type=date]');
    v.button = el.querySelector('button');
    v.inputs = [...el.querySelectorAll('input[data-key]')];
    v.inputs.forEach(i => i.addEventListener('input', () => { v.dirty.add(i.dataset.key); totals(id); }));
    v.date.addEventListener('change', () => subscribe(id));
    if (id === 'sld') v.inputs.filter(i => !i.dataset.key.startsWith('P')).forEach(i => i.addEventListener('change', () => i.value = fmtExpr(i.value)));
    if (id === 'gio') v.inputs.forEach(i => i.addEventListener('change', () => {
      if (i.title) showToast(`${PUMPS[Number(i.dataset.key.split('_')[1])]}: ${i.title}.`, 'error');
    }));
    v.button.addEventListener('click', () => save(id));
  });

  // Thay lịch của trình duyệt bằng danh sách Tháng / Năm tiếng Việt
  function vietMonth(input) {
    const [y, m] = input.value.split('-').map(Number);
    const cls = 'mx-1 px-2 py-1 rounded border border-slate-300 bg-white text-sm';
    const box = document.createElement('span');
    const month = document.createElement('select');
    const year = document.createElement('select');
    month.className = year.className = cls;
    for (let i = 1; i <= 12; i++) month.add(new Option(`Tháng ${i}`, String(i).padStart(2, '0'), false, i === m));
    for (let i = 2020; i <= y + 5; i++) year.add(new Option(`Năm ${i}`, String(i), false, i === y));
    box.append(month, year);
    input.after(box);
    const update = e => {
      e.stopPropagation();
      input.value = `${year.value}-${month.value}`;
      input.dispatchEvent(new Event('change'));
    };
    month.addEventListener('change', update);
    year.addEventListener('change', update);
    return box;
  }

  {
    const v = views.sld;
    v.date.type = 'hidden';
    v.date.value = today.slice(0, 7);
    v.date.parentElement.firstChild.textContent = 'Chọn ';
    vietMonth(v.date);
    v.el.querySelector('h2').setAttribute('data-sub', '');
    v.el.querySelector('table').parentElement.nextElementSibling?.remove(); // bỏ dòng ghi chú dưới bảng
  }

  // 3 thẻ tổng hợp kéo ra ngoài thẻ "SẢN LƯỢNG TIÊU THỤ ĐIỆN TRẠM BƠM ĐẦU MỐI..."
  {
    const card = (key, label, icon, box, color) => `<div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center gap-3">
      <div class="p-3 rounded-xl ${box} shrink-0"><i data-lucide="${icon}" class="w-6 h-6"></i></div>
      <div class="min-w-0"><p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">${label}</p>
      <p data-kpi="${key}" class="text-lg sm:text-xl font-extrabold ${color} mt-0.5">0</p></div></div>`;
    const sldCard = views.sld.el.querySelector(':scope > div.rounded-2xl');
    if (sldCard) {
      sldCard.insertAdjacentHTML('beforebegin', '<div data-sld-kpi class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">' +
        card('total', 'Tổng điện bơm + ánh sáng (kWh)', 'zap', 'bg-blue-50 text-blue-600', 'text-blue-700') +
        card('pct', 'Tỷ lệ thấp điểm', 'gauge', 'bg-indigo-50 text-indigo-600', 'text-indigo-700') +
        card('hours', 'Tổng giờ bơm', 'clock', 'bg-amber-50 text-amber-600', 'text-amber-700') + '</div>');
    }
    window.lucide?.createIcons();
  }

  function totals(id) {
    if (id === 'sld') {
      const g = views.sld.el;
      const raw = k => g.querySelector(`[data-key="${k}"]`).value;
      const val = k => calc(raw(k)) || 0;
      const put = (k, v) => g.querySelector(`[data-c="${k}"]`).textContent = v === null ? '' : fmtVN(v);
      const total = { C: 0, D: 0, E: 0, F: 0, H: 0, N: 0 };
      SLD.forEach((name, r) => {
        const F = val('C' + r) + val('D' + r) + val('E' + r);
        const H = F + val('G' + r);
        put('F' + r, F);
        put('H' + r, H);
        put('I' + r, F ? val('E' + r) / F * 100 : null);
        put('K' + r, val('J' + r) ? F / val('J' + r) : null);
        put('O' + r, H - val('N' + r));
        ['C', 'D', 'E', 'N'].forEach(c => total[c] += val(c + r));
        total.F += F;
        total.H += H;
      });
      Object.entries(total).forEach(([c, v]) => put(c + 'T', v));
      put('IT', total.F ? total.E / total.F * 100 : null);
      put('OT', total.H - total.N);
      const kpi = (key, text) => g.querySelector(`[data-kpi="${key}"]`).textContent = text;
      kpi('total', fmtVN(total.H));
      kpi('pct', (total.F ? fmtVN(total.E / total.F * 100) : '0') + '%');
      kpi('hours', fmtVN(SLD.reduce((t, n, r) => t + val('J' + r), 0)) + ' giờ');
      const [y, m] = views.sld.date.value.split('-');
      g.querySelector('[data-c="prev"]').textContent = m ? `Tháng ${Number(m)}/${y - 1}` : '';
      g.querySelector('[data-sub]').textContent = `SẢN LƯỢNG TIÊU THỤ ĐIỆN TRẠM BƠM ĐẦU MỐI THÁNG ${Number(m)} NĂM ${y}`;
      return;
    }
    if (id === 'gio') {
      const g = views.gio.el;
      PUMPS.forEach((p, c) => {
        let hours = 0, machine = 0;
        for (let r = 0; r < PUMP_ROWS; r++) {
          const x = parsePump(g.querySelector(`[data-key="r${r}_${c}"]`).value);
          if (x && x.machines) { hours += x.to - x.from; machine += (x.to - x.from) * x.machines; }
        }
        const canEdit = Boolean(fb?.auth.currentUser?.email?.endsWith('@luongtai.xn'));
        checkPumpColumn(g, c).full.forEach(({ input, locked, message }) => {
          input.disabled = !canEdit || locked;
          input.placeholder = canEdit && locked ? 'Đủ 24 giờ' : '';
          input.style.borderColor = message ? '#dc2626' : '';
          input.title = message;
        });
        g.querySelector(`[data-hours="${c}"]`).textContent = round(hours);
        g.querySelector(`[data-machine="${c}"]`).textContent = round(machine);
      });
      updatePumpRowVisibility();
      return;
    }
    if (id !== 'mua') return;
    const el = views.mua.el;
    const val = k => Number(parse(el.querySelector(`[data-key="${k}"]`).value)) || 0;
    const sums = POINTS.map((p, i) => ALL_ROWS.reduce((t, r) => t + val(r + '_' + i), 0));
    ALL_ROWS.forEach(r => {
      el.querySelector(`[data-avg="${r}"]`).textContent = round(POINTS.reduce((t, p, i) => t + val(r + '_' + i), 0) / 5);
    });
    sums.forEach((v, i) => el.querySelector(`[data-sum="${i}"]`).textContent = round(v));
    el.querySelector('[data-avg="tong"]').textContent = round(sums.reduce((a, b) => a + b, 0) / 5);
  }

  function updatePumpRowVisibility() {
    const g = views.gio?.el;
    if (!g) return;
    let maxFilled = -1;
    for (let r = 0; r < PUMP_ROWS; r++) {
      const hasValue = PUMPS.some((p, c) => {
        const inp = g.querySelector(`[data-key="r${r}_${c}"]`);
        return inp && inp.value.trim() !== '';
      });
      if (hasValue) maxFilled = r;
    }
    const visibleCount = Math.min(PUMP_ROWS, Math.max(2, maxFilled + 2));
    for (let r = 0; r < PUMP_ROWS; r++) {
      const firstInput = g.querySelector(`[data-key="r${r}_0"]`);
      const tr = firstInput ? firstInput.closest('tr') : g.querySelector('table')?.rows[r + 1];
      if (!tr) continue;
      const hide = r >= visibleCount;
      tr.classList.toggle('hidden', hide);
      tr.style.display = hide ? 'none' : '';
    }
  }

  const fill = id => {
    const v = views[id];
    v.inputs.forEach(i => { if (!v.dirty.has(i.dataset.key)) i.value = id === 'sld' && !i.dataset.key.startsWith('P') ? fmtExpr(v.data[i.dataset.key]) : show(v.data[i.dataset.key]); });
    totals(id);
  };
  const ref = id => fb.doc(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports', `luongtai_main_${id}_${views[id].date.value}`);

  function subscribe(id) {
    const v = views[id];
    if (v.unsub) v.unsub();
    v.data = {}; v.dirty.clear(); fill(id);
    if (!fb || !v.date.value) return;
    v.unsub = fb.onSnapshot(ref(id), snap => { v.seeded = id === 'sld' && v.date.value === '2026-11' && !snap.data(); v.data = v.seeded ? SLD_SEED : (snap.data()?.values || {}); fill(id); },
      () => showToast('Không đọc được số liệu. Kiểm tra mạng và Rules.', 'error'));
  }

  async function save(id) {
    const v = views[id];
    if (!fb?.auth.currentUser) return showToast('Vui lòng đăng nhập để lưu.', 'error');
    const values = v.seeded ? { ...SLD_SEED } : {};
    if (id === 'sld') {
      const bad = v.inputs.find(i => !i.dataset.key.startsWith('P') && calc(i.value) === null);
      if (bad) { bad.focus(); return showToast(`Số không hợp lệ: ${bad.value}`, 'error'); }
    }
    if (id === 'gio') {
      for (let c = 0; c < PUMPS.length; c++) {
        const { error } = checkPumpColumn(v.el, c);
        if (error) { error.input.focus(); return showToast(`${PUMPS[c]}: ${error.message}.`, 'error'); }
      }
    }
    for (const i of v.inputs.filter(x => v.dirty.has(x.dataset.key))) {
      const n = id === 'sld' || id === 'gio' || i.type === 'time' ? i.value.trim() : parse(i.value);
      if (n === null || (id === 'mua' && n < 0)) { i.focus(); return showToast(`Số không hợp lệ: ${i.value}`, 'error'); }
      values[i.dataset.key] = n;
    }
    if (!Object.keys(values).length) return showToast('Chưa có số nào thay đổi.', 'info');
    const sent = v.date.value;
    try {
      await fb.setDoc(ref(id), { values }, { merge: true });
      if (v.date.value === sent) { v.dirty.clear(); fill(id); }
      showToast('Đã lưu số liệu.', 'success');
      if (id === 'mua') report();
      if (id === 'gio') pumpReport();
      if (id === 'sld') sldReport();
    } catch (e) {
      console.error(e);
      showToast('Lưu không thành công. Kiểm tra mạng và quyền tài khoản.', 'error');
    }
  }

  const box = document.createElement('div');
  box.className = 'mt-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3';
  const sel = 'px-2 py-1 rounded border border-slate-300 text-sm';
  box.innerHTML = `<h2 class="text-center font-extrabold text-slate-800">TỔNG HỢP LƯỢNG MƯA</h2>
    <div class="flex flex-wrap items-center gap-2">
      <select class="${sel}" data-r="type"><option value="thang">Theo tháng</option><option value="quy">Theo quý</option><option value="nam">Theo năm</option></select>
      <select class="${sel}" data-r="num"></select>
      <input type="number" class="${sel} w-24" data-r="year" min="2020" max="2099" value="${today.slice(0, 4)}">
    </div>
    <p class="text-sm font-semibold text-slate-600" data-r="note"></p>
    <div class="overflow-x-auto"><table class="w-full border-collapse text-sm" data-r="table"></table></div>`;
  views.mua.el.prepend(box);
  const R = name => box.querySelector(`[data-r="${name}"]`);
  const prevMonthDate = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth() + 1;
  const setNums = () => {
    const type = R('type').value;
    const count = type === 'thang' ? 12 : 4;
    R('num').classList.toggle('hidden', type === 'nam');
    R('num').innerHTML = Array.from({ length: count }, (_, i) => `<option value="${i + 1}">${type === 'thang' ? 'Tháng' : 'Quý'} ${i + 1}</option>`).join('');
    R('num').value = type === 'quy' ? Math.ceil(prevMonth / 3) : prevMonth;
    R('year').value = String(prevYear);
  };
  setNums();
  R('type').addEventListener('change', () => { setNums(); report(); });
  R('num').addEventListener('change', () => report());
  R('year').addEventListener('change', () => report());

  let reportNo = 0;
  async function report() {
    if (!fb) return;
    const type = R('type').value, n = Number(R('num').value), year = R('year').value;
    const months = type === 'thang' ? [n] : type === 'quy' ? [3 * n - 2, 3 * n - 1, 3 * n] : Array.from({ length: 12 }, (_, i) => i + 1);
    const pad = x => String(x).padStart(2, '0');
    const prefix = 'luongtai_main_mua_';
    const no = ++reportNo;
    try {
      const snap = await fb.getDocs(fb.query(
        fb.collection(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports'),
        fb.where(fb.documentId(), '>=', `${prefix}${year}-${pad(months[0])}-01`),
        fb.where(fb.documentId(), '<=', `${prefix}${year}-${pad(months[months.length - 1])}-31`)));
      if (no !== reportNo) return;
      const groups = new Map();
      if (type !== 'thang') months.forEach(m => groups.set(`Tháng ${m}`, [0, 0, 0, 0, 0]));
      let days = 0;
      snap.docs.forEach(d => {
        const date = d.id.slice(prefix.length);
        const values = d.data().values || {};
        if (!ALL_ROWS.some(r => POINTS.some((p, i) => values[r + '_' + i] !== undefined && values[r + '_' + i] !== ''))) return;
        days++;
        const key = type === 'thang' ? `${date.slice(8)}/${date.slice(5, 7)}` : `Tháng ${Number(date.slice(5, 7))}`;
        if (!groups.has(key)) groups.set(key, [0, 0, 0, 0, 0]);
        POINTS.forEach((p, i) => ALL_ROWS.forEach(r => groups.get(key)[i] += Number(values[r + '_' + i]) || 0));
      });
      const total = [0, 0, 0, 0, 0];
      groups.forEach(g => g.forEach((v, i) => total[i] += v));
      const row = (name, g, cls = '') => `<tr class="${cls}"><th class="${td}">${name}</th>${g.map(v => `<td class="${td}">${round(v)}</td>`).join('')}<td class="${td} font-bold">${round(g.reduce((a, b) => a + b, 0) / 5)}</td></tr>`;
      R('note').textContent = `${type === 'thang' ? `Tháng ${n}/` : type === 'quy' ? `Quý ${n}/` : 'Năm '}${year}: có số liệu ${days} ngày.`;
      R('table').innerHTML = `<tr class="bg-slate-100"><th class="${td}">${type === 'thang' ? 'Ngày' : 'Tháng'}</th>${POINTS.map(p => `<th class="${td}">${p}</th>`).join('')}<th class="${td}">Bình quân</th></tr>` +
        [...groups].map(([k, g]) => row(k, g)).join('') + row('Tổng', total, 'bg-amber-50 font-bold');
    } catch (e) {
      console.error(e);
      showToast('Không tổng hợp được. Kiểm tra mạng và Rules.', 'error');
    }
  }
  report();

  const pbox = document.createElement('div');
  pbox.className = 'mt-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3';
  const pcls = 'px-2 py-1 rounded border border-slate-300 text-sm';
  pbox.innerHTML = `<h2 class="text-center font-extrabold text-slate-800">BÁO CÁO GIỜ BƠM TRẠM BƠM ĐẦU MỐI</h2>
    <div class="flex flex-wrap items-center gap-2">
      <select class="${pcls}" data-p="type"><option value="ngay">Theo ngày</option><option value="thang">Theo tháng</option><option value="nam">Theo năm</option></select>
      <input type="date" class="${pcls}" data-p="day" value="${today}">
      <input type="month" class="${pcls} hidden" data-p="month" value="${today.slice(0, 7)}">
      <input type="number" class="${pcls} w-24 hidden" data-p="year" min="2020" max="2099" value="${today.slice(0, 4)}">
    </div>
    <div class="space-y-3" data-p="out"></div>`;
  views.gio.el.prepend(pbox);
  const P = name => pbox.querySelector(`[data-p="${name}"]`);
  P('month').type = 'hidden';
  const prevPumpDate = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1);
  const prevPumpMonth = `${prevPumpDate.getFullYear()}-${String(prevPumpDate.getMonth() + 1).padStart(2, '0')}`;
  P('month').value = prevPumpMonth;
  P('year').value = String(prevPumpDate.getFullYear());
  const monthBox = vietMonth(P('month'));
  const INPUT_OF = { ngay: 'day', thang: 'month', nam: 'year' };
  P('type').value = 'thang';
  P('day').classList.add('hidden');
  P('month').classList.remove('hidden');
  monthBox.classList.remove('hidden');
  P('type').addEventListener('change', () => {
    Object.entries(INPUT_OF).forEach(([t, n]) => P(n).classList.toggle('hidden', t !== P('type').value));
    monthBox.classList.toggle('hidden', P('type').value !== 'thang');
    pumpReport();
  });
  Object.values(INPUT_OF).forEach(n => P(n).addEventListener('change', () => pumpReport()));

  let pumpNo = 0;
  async function pumpReport() {
    if (!fb) return;
    const type = P('type').value, picked = P(INPUT_OF[type]).value;
    if (!picked) return showToast('Chọn thời gian cần báo cáo.', 'error');
    const prefix = 'luongtai_main_gio_';
    const first = type === 'ngay' ? picked : type === 'thang' ? `${picked}-01` : `${picked}-01-01`;
    const last = type === 'ngay' ? picked : type === 'thang' ? `${picked}-31` : `${picked}-12-31`;
    const no = ++pumpNo;
    try {
      const snap = await fb.getDocs(fb.query(
        fb.collection(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports'),
        fb.where(fb.documentId(), '>=', prefix + first),
        fb.where(fb.documentId(), '<=', prefix + last)));
      if (no !== pumpNo) return;
      const zero = () => PUMPS.map(() => 0);
      const groups = new Map();
      if (type === 'nam') for (let m = 1; m <= 12; m++) groups.set(`Tháng ${m}`, { hours: zero(), machine: zero() });
      snap.docs.forEach(d => {
        const date = d.id.slice(prefix.length);
        const values = d.data().values || {};
        if (!Object.values(values).some(Boolean)) return;
        const key = type === 'nam' ? `Tháng ${Number(date.slice(5, 7))}` : date.split('-').reverse().join('/');
        if (!groups.has(key)) groups.set(key, { hours: zero(), machine: zero() });
        const g = groups.get(key);
        PUMPS.forEach((p, c) => {
          for (let r = 0; r < PUMP_ROWS; r++) {
            const x = parsePump(values[`r${r}_${c}`] || '');
            if (x && x.machines) { g.hours[c] += x.to - x.from; g.machine[c] += (x.to - x.from) * x.machines; }
          }
        });
      });
      if (!groups.size) { P('out').innerHTML = '<p class="text-sm text-slate-600">Chưa có số liệu trong thời gian đã chọn.</p>'; return; }
      const sum = list => list.reduce((a, b) => a + b, 0);
      const table = (k, title) => {
        const total = zero();
        groups.forEach(g => g[k].forEach((v, i) => total[i] += v));
        const row = (name, list, cls = '') => `<tr class="${cls}"><th class="${td}">${name}</th>${list.map(v => `<td class="${td}">${round(v)}</td>`).join('')}<td class="${td} font-bold">${round(sum(list))}</td></tr>`;
        return `<h3 class="font-bold text-slate-700">${title}</h3><div class="overflow-x-auto"><table class="w-full border-collapse text-sm">
          <tr class="bg-slate-100"><th class="${td}">${type === 'nam' ? 'Tháng' : 'Ngày'}</th>${PUMPS.map(p => `<th class="${td}">${p}</th>`).join('')}<th class="${td}">Tổng</th></tr>
          ${[...groups].map(([name, g]) => row(name, g[k])).join('')}${row('Tổng', total, 'bg-amber-50 font-bold')}</table></div>`;
      };
      P('out').innerHTML = table('hours', 'Tổng giờ bơm') + table('machine', 'Tổng giờ máy');
    } catch (e) {
      console.error(e);
      showToast('Không lập được báo cáo. Kiểm tra mạng và Rules.', 'error');
    }
  }
  pumpReport();

  const qbox = document.createElement('div');
  qbox.className = 'mb-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3';
  const qcls = 'px-2 py-1 rounded border border-slate-300 bg-white text-sm';
  const thisYear = Number(today.slice(0, 4));
  qbox.innerHTML = `<h2 class="text-center font-extrabold text-slate-800">BÁO CÁO THEO QUÝ, NĂM</h2>
    <div class="flex flex-wrap items-center gap-2">
      <select class="${qcls}" data-q="type"><option value="thang">Theo tháng</option><option value="quy">Theo quý</option><option value="nam">Theo năm</option></select>
      <select class="${qcls}" data-q="num">${[1, 2, 3, 4].map(n => `<option value="${n}">Quý ${n}</option>`).join('')}</select>
      <select class="${qcls}" data-q="year">${Array.from({ length: thisYear - 2014 }, (_, i) => `<option value="${2020 + i}"${2020 + i === thisYear ? ' selected' : ''}>Năm ${2020 + i}</option>`).join('')}</select>
    </div>
    <div class="space-y-2" data-q="out"></div>`;
  const sldMainCard = views.sld.el.querySelector(':scope > div.rounded-2xl');
  // Đánh dấu riêng thẻ nhập liệu để logic phân quyền không nhầm với thẻ báo cáo.
  if (sldMainCard) {
    sldMainCard.dataset.sldEntryCard = 'true';
    sldMainCard.before(qbox);
  } else views.sld.el.prepend(qbox);
  const Q = name => qbox.querySelector(`[data-q="${name}"]`);
  // Mặc định xem tháng đã kết thúc gần nhất (tháng trước), kể cả khi đổi năm.
  const currentYear = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7));
  const previousMonth = currentMonth === 1 ? 12 : currentMonth - 1;
  const previousYear = currentMonth === 1 ? currentYear - 1 : currentYear;
  const updateSldPeriodOptions = () => {
    const type = Q('type').value;
    const count = type === 'thang' ? 12 : type === 'quy' ? 4 : 0;
    Q('num').innerHTML = Array.from({ length: count }, (_, i) =>
      `<option value="${i + 1}">${type === 'thang' ? 'Tháng' : 'Quý'} ${i + 1}</option>`
    ).join('');
    Q('num').classList.toggle('hidden', type === 'nam');
    Q('num').value = String(type === 'thang' ? previousMonth : Math.ceil(previousMonth / 3));
    Q('out').innerHTML = '';
  };
  Q('year').value = String(previousYear);
  Q('type').addEventListener('change', () => { updateSldPeriodOptions(); sldReport(); });
  ['num', 'year'].forEach(n => Q(n).addEventListener('change', () => sldReport()));
  updateSldPeriodOptions();

  let sldNo = 0;
  async function sldReport(silent = false) {
    if (!fb) {
      
      return;
    }
    const type = Q('type').value, n = Number(Q('num').value), year = Number(Q('year').value);
    const months = type === 'thang' ? [n]
      : type === 'quy' ? [3 * n - 2, 3 * n - 1, 3 * n]
      : Array.from({ length: 12 }, (_, i) => i + 1);
    const pad = x => String(x).padStart(2, '0');
    const prefix = 'luongtai_main_sld_';
    const no = ++sldNo;
    try {
      const snap = await fb.getDocs(fb.query(
        fb.collection(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports'),
        fb.where(fb.documentId(), '>=', `${prefix}${year}-${pad(months[0])}`),
        fb.where(fb.documentId(), '<=', `${prefix}${year}-${pad(months[months.length - 1])}`)));
      if (no !== sldNo) return;
      const title = `SẢN LƯỢNG TIÊU THỤ ĐIỆN TRẠM BƠM ĐẦU MỐI ${type === 'thang' ? `THÁNG ${n} ` : type === 'quy' ? `QUÝ ${n} ` : ''}NĂM ${year}`;
      const found = [];
      const zero = () => ({ C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, J: 0, FJ: 0, L: 0, N: 0 });
      const rows = SLD.map(zero);
      snap.docs.forEach(d => {
        const values = d.data().values || {};
        if (!Object.values(values).some(Boolean)) return;
        found.push(Number(d.id.slice(prefix.length + 5)));
        rows.forEach((t, r) => {
          const val = c => calc(values[c + r] || '') || 0;
          const F = val('C') + val('D') + val('E');
          ['C', 'D', 'E', 'G', 'J', 'L', 'N'].forEach(c => t[c] += val(c));
          t.F += F;
          t.H += F + val('G');
          if (val('J')) t.FJ += F; // chỉ tính bình quân cho tháng có giờ bơm
        });
      });
      const total = zero();
      rows.forEach(t => Object.keys(total).forEach(k => total[k] += t[k]));
      // KPI phản ánh đúng kỳ đang xem (tháng/quý/năm), không phụ thuộc tháng nhập liệu.
      const setKpi = (key, value) => {
        const node = views.sld.el.querySelector(`[data-kpi="${key}"]`);
        if (node) node.textContent = value;
      };
      setKpi('total', fmtVN(total.H));
      setKpi('pct', (total.F ? fmtVN(total.E / total.F * 100) : '0') + '%');
      setKpi('hours', fmtVN(total.J) + ' giờ');
      if (!found.length) {
        const seedRows = SLD.map((name, r) => {
          const val = c => calc(SLD_SEED[c + r] || '') || 0;
          const C = val('C'), D = val('D'), E = val('E'), G = val('G'), J = val('J'), N = val('N');
          const F = C + D + E, H = F + G;
          return { C, D, E, F, G, H, J, FJ: J ? F : 0, L: 0, N };
        });
        const seedTotal = zero();
        seedRows.forEach(t => Object.keys(seedTotal).forEach(k => seedTotal[k] += t[k]));
        setKpi('total', fmtVN(seedTotal.H));
        setKpi('pct', (seedTotal.F ? fmtVN(seedTotal.E / seedTotal.F * 100) : '0') + '%');
        setKpi('hours', fmtVN(seedTotal.J) + ' giờ');
        const lineSeed = (stt, name, t, cls = '') => `<tr class="${cls}"><td class="${td}">${stt}</td><th class="${td} whitespace-nowrap" style="text-align:left">${name}</th>` +
          [t.C, t.D, t.E, t.F, t.G, t.H, t.F ? t.E / t.F * 100 : null, t.J, t.J ? t.FJ / t.J : null, t.L, t.N, t.H - t.N]
            .map(v => `<td class="${td}">${v === null ? '' : fmtVN(v)}</td>`).join('') + '</tr>';
        const headsSeed = ['Giá 1', 'Giá 2', 'Giá 3', 'Tổng', 'AS TB, VP', 'Tổng Đ.bơm + AS', 'Thấp điểm (%)', 'Giờ bơm', 'CS bơm bình quân (Kw)', 'CS phản kháng', `Cùng kỳ năm ${year - 1}`, 'So sánh tăng giảm'];
        Q('out').innerHTML = `<p class="text-center font-bold text-slate-800">${title} (Số liệu mẫu tham khảo)</p>
          <p class="text-sm text-slate-600">Chưa có số liệu Firestore cho kỳ này — đang hiển thị bảng mẫu tham khảo.</p>
          <div class="overflow-x-auto"><table class="w-full border-collapse text-sm">
          <tr class="bg-slate-100"><th class="${td}">TT</th><th class="${td}" style="text-align:left">Tên trạm bơm</th>${headsSeed.map(h => `<th class="${td}">${h}</th>`).join('')}</tr>
          ${seedRows.map((t, r) => lineSeed(r + 1, SLD[r], t)).join('')}${lineSeed('', 'TỔNG XN', seedTotal, 'bg-amber-50 font-bold')}</table></div>`;
        return;
      }
      const line = (stt, name, t, cls = '') => `<tr class="${cls}"><td class="${td}">${stt}</td><th class="${td} whitespace-nowrap" style="text-align:left">${name}</th>` +
        [t.C, t.D, t.E, t.F, t.G, t.H, t.F ? t.E / t.F * 100 : null, t.J, t.J ? t.FJ / t.J : null, t.L, t.N, t.H - t.N]
          .map(v => `<td class="${td}">${v === null ? '' : fmtVN(v)}</td>`).join('') + '</tr>';
      const heads = ['Giá 1', 'Giá 2', 'Giá 3', 'Tổng', 'AS TB, VP', 'Tổng Đ.bơm + AS', 'Thấp điểm (%)', 'Giờ bơm', 'CS bơm bình quân (Kw)', 'CS phản kháng', `Cùng kỳ năm ${year - 1}`, 'So sánh tăng giảm'];
      Q('out').innerHTML = `<p class="text-center font-bold text-slate-800">${title}</p>
        <p class="text-sm text-slate-600">Cộng từ ${found.length}/${months.length} tháng đã lưu: tháng ${found.sort((a, b) => a - b).join(', ')}.</p>
        <div class="overflow-x-auto"><table class="w-full border-collapse text-sm">
        <tr class="bg-slate-100"><th class="${td}">TT</th><th class="${td}" style="text-align:left">Tên trạm bơm</th>${heads.map(h => `<th class="${td}">${h}</th>`).join('')}</tr>
        ${rows.map((t, r) => line(r + 1, SLD[r], t)).join('')}${line('', 'TỔNG XN', total, 'bg-amber-50 font-bold')}</table></div>`;
    } catch (e) {
      console.error(e);
      showToast('Không lập được báo cáo. Kiểm tra mạng và Rules.', 'error');
    }
  }

  // Tự động tải báo cáo ngay khi mở trang (không báo toast lỗi nếu fb chưa sẵn sàng).

  // Nhập số từ Excel cho sản lượng điện đầu mối (mỗi sheet một tháng, đúng bố cục file mẫu)
  {
    const v = views.sld;
    v.button.insertAdjacentHTML('afterend', '<button type="button" data-imp class="hidden px-4 py-2 rounded-xl text-white text-sm font-bold">Nhập số từ Excel</button><input type="file" data-impfile accept=".xlsx,.xls" class="hidden">');
    const button = v.el.querySelector('[data-imp]');
    const file = v.el.querySelector('[data-impfile]');
    new MutationObserver(() => button.classList.toggle('hidden', v.button.classList.contains('hidden')))
      .observe(v.button, { attributes: true, attributeFilter: ['class'] });
    button.classList.toggle('hidden', v.button.classList.contains('hidden'));
    // Bỏ tiền tố TB, T.B, khoảng trắng và dấu để "TB.Ngọc Quan", "TB Âp Dừa" vẫn khớp
    const norm = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^\s*t\s*\.?\s*b\s*\.?\s*/, '').replace(/[\s.]+/g, '');
    button.addEventListener('click', () => { file.value = ''; file.click(); });
    // Đọc một sheet; trạm không có trong sheet thì để trống
    function readSldSheet(wb, sheet) {
      const cols = ['C', 'D', 'E', 'G', 'J', 'L', 'M', 'N', 'P'];
      const values = {}, found = new Set(), unknown = [];
      SLD.forEach((name, i) => cols.forEach(col => values[col + i] = ''));
      sheet.rows.forEach((r, n) => {
        const i = SLD.findIndex(name => norm(name) === norm(r[1]));
        if (i < 0) {
          if (typeof r[0] === 'number' && String(r[1]).trim()) unknown.push(String(r[1]).trim());
          return;
        }
        found.add(i);
        cols.forEach(col => {
          const cell = wb.Sheets[sheet.name][col + (n + 1)];
          const sum = cell?.f && /^[\d.+ ]+$/.test(cell.f);
          const raw = sum ? cell.f : cell?.t === 'e' ? '' : String(cell?.v ?? '').trim();
          values[col + i] = col === 'P' ? raw : raw.replace(/\./g, ',');
        });
      });
      return { values, found, unknown };
    }
    const listSheets = wb => wb.SheetNames.map(name => {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', range: 'A1:P60', blankrows: true });
      const head = rows.slice(0, 7).map(r => r.join(' ')).join(' ').normalize('NFC');
      const m = head.match(/th[aá]ng\s*(\d{1,2})\s*năm\s*(\d{4})/i);
      const byName = name.normalize('NFC').trim().match(/^(?:th[aá]ng|t)\s*(\d{1,2})/i);
      return { name, rows, month: m ? Number(m[1]) : byName ? Number(byName[1]) : 0, year: m ? Number(m[2]) : 0 };
    });

    // Nhập một lần tất cả các tháng trong năm đang chọn (chỉ Admin)
    button.insertAdjacentHTML('afterend', '<button type="button" data-year class="hidden px-4 py-2 rounded-xl text-white text-sm font-bold">Nhập cả năm từ Excel</button><input type="file" data-yearfile accept=".xlsx,.xls" class="hidden">');
    const yearButton = v.el.querySelector('[data-year]');
    const yearFile = v.el.querySelector('[data-yearfile]');
    new MutationObserver(() => yearButton.classList.toggle('hidden', button.classList.contains('hidden') || cloudState.role !== 'admin'))
      .observe(button, { attributes: true, attributeFilter: ['class'] });
    yearButton.addEventListener('click', () => { yearFile.value = ''; yearFile.click(); });
    yearFile.addEventListener('change', async () => {
      if (!yearFile.files[0]) return;
      const year = Number(v.date.value.slice(0, 4));
      try {
        const wb = XLSX.read(await yearFile.files[0].arrayBuffer(), { type: 'array' });
        const months = new Map();
        const notes = [];
        listSheets(wb).forEach(sheet => {
          if (!sheet.month || sheet.month > 12 || (sheet.year && sheet.year !== year)) return;
          const data = readSldSheet(wb, sheet);
          if (!data.found.size) return;
          const total = SLD.reduce((t, n, i) => t + ['C', 'D', 'E'].reduce((a, c) => a + (calc(data.values[c + i]) || 0), 0), 0);
          if (!SLD.some((n, i) => ['C', 'D', 'E', 'G'].some(c => calc(data.values[c + i])))) return; // tháng chưa có số
          months.set(sheet.month, { ...data, total });
          if (data.unknown.length) notes.push(`Tháng ${sheet.month}: không có trên web: ${data.unknown.join(', ')}`);
        });
        if (!months.size) return alert(`Không tìm thấy số liệu năm ${year} trong file. Kiểm tra năm đang chọn.`);
        const sorted = [...months].sort((a, b) => a[0] - b[0]);
        const list = sorted.map(([m, d]) => `Tháng ${m}: ${d.found.size} trạm, điện bơm ${round(d.total)} kWh`).join('\n');
        if (!confirm(`Nhập năm ${year} lên máy chủ:\n${list}${notes.length ? '\n\n' + notes.join('\n') : ''}\n\nSố đã có của các tháng này sẽ bị THAY. Đồng ý?`)) return;
        let done = 0;
        for (const [m, d] of sorted) {
          const id = `luongtai_main_sld_${year}-${String(m).padStart(2, '0')}`;
          await fb.setDoc(fb.doc(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports', id), { values: d.values }, { merge: true });
          done++;
        }
        v.dirty.clear();
        fill('sld');
        showToast(`Đã nhập ${done} tháng.`, 'success');
      } catch (e) {
        console.error(e);
        alert('Nhập chưa xong. Kiểm tra file, mạng và tài khoản rồi thử lại.');
      }
    });
    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      const picked = v.date.value;
      const [year, month] = picked.split('-').map(Number);
      try {
        const wb = XLSX.read(await file.files[0].arrayBuffer(), { type: 'array' });
        const sheets = listSheets(wb);
        const sheet = sheets.find(x => x.month === month && (!x.year || x.year === year));
        if (!sheet) return alert(`File không có số liệu tháng ${month}/${year}. Trong file có: ${sheets.map(x => `${x.name} (tháng ${x.month || '?'}/${x.year || '?'})`).join(', ')}`);
        const { values, found } = readSldSheet(wb, sheet);
        if (!found.size) return alert('Không tìm thấy tên trạm nào ở cột B.');
        const missing = SLD.filter((name, i) => !found.has(i));
        if (!confirm(`Sheet "${sheet.name}" → tháng ${month}/${year}\nĐọc được ${found.size}/${SLD.length} trạm.${missing.length ? '\nThiếu: ' + missing.join(', ') : ''}\n\nĐiền vào bảng?`)) return;
        if (v.date.value !== picked) return;
        v.inputs.forEach(input => {
          const key = input.dataset.key;
          if (!(key in values)) return;
          input.value = key.startsWith('P') ? values[key] : fmtExpr(values[key]);
          v.dirty.add(key);
        });
        totals('sld');
        showToast('Đã điền vào bảng. Kiểm tra rồi bấm "Lưu số liệu".', 'info');
      } catch (e) {
        console.error(e);
        alert('Không đọc được file Excel.');
      }
    });
  }

  // Nhập nhanh giờ bơm trạm bơm đầu mối từ file Excel (chỉ hiển thị khi quyền admin)
  {
    const v = views.gio;
    const btnId = 'btn-gio-excel-import';
    const inpId = 'file-gio-excel-import';
    v.button.insertAdjacentHTML(
      'afterend',
      `<button type="button" id="${btnId}" class="hidden px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold">Nhập nhanh từ Excel</button><input type="file" id="${inpId}" accept=".xlsx,.xls" class="hidden">`
    );
    const impBtn = v.el.querySelector(`#${btnId}`);
    const impFile = v.el.querySelector(`#${inpId}`);

    const syncAdminVisibility = () => {
      const isAdmin = typeof cloudState !== 'undefined' && cloudState.role === 'admin';
      impBtn.classList.toggle('hidden', !isAdmin || v.button.classList.contains('hidden'));
    };
    new MutationObserver(syncAdminVisibility)
      .observe(v.button, { attributes: true, attributeFilter: ['class'] });
    syncAdminVisibility();

    const normStation = (t) => String(t ?? '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/\s*\(/g, '(')
      .trim();

    const pumpIndexMap = new Map(
      (typeof PUMPS !== 'undefined' ? PUMPS : []).map((name, idx) => [normStation(name), idx])
    );

    // Tách "0-17=3, 20-24=3" thành từng khoảng, mỗi khoảng nằm ở một ô
    const splitIntervals = (raw) => {
      const re = /(\d{1,2}(?:[.,]\d+)?)\s*-\s*(\d{1,2}(?:[.,]\d+)?)\s*=\s*(\d{1,2}|NCĐ|NCD|TD)/gi;
      const text = String(raw ?? '').normalize('NFC').trim();
      const list = [];
      let end = 0, ok = true;
      const rest = text.replace(re, (m, x, y, n) => {
        const from = Number(x.replace(',', '.')), to = Number(y.replace(',', '.'));
        if (from < end || from >= to || to > 24) ok = false;
        end = to;
        list.push(`${x}-${y}=${n.toUpperCase()}`);
        return '';
      });
      return { list, ok: ok && !/[^\s,;]/.test(rest) && list.length <= PUMP_ROWS };
    };

    impBtn.insertAdjacentHTML('beforebegin', '<select data-scope class="hidden px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"><option value="day">Ngày đang chọn</option><option value="month">Cả tháng đang chọn</option><option value="year">Cả năm đang chọn</option></select>');
    const scopeSel = v.el.querySelector('[data-scope]');
    scopeSel.classList.toggle('hidden', impBtn.classList.contains('hidden'));
    new MutationObserver(() => scopeSel.classList.toggle('hidden', impBtn.classList.contains('hidden')))
      .observe(impBtn, { attributes: true, attributeFilter: ['class'] });

    // Gom số liệu theo ngày: { 'YYYY-MM-DD': { r0_0: '0-17=3', ... } }
    const collectDays = (wb, scope, picked) => {
      const [py, pm, pd] = picked.split('-').map(Number);
      const days = {}, done = new Set(), skipped = [], errors = [];
      for (const sheetName of wb.SheetNames) {
        const col = pumpIndexMap.get(normStation(sheetName));
        if (col === undefined) { skipped.push(sheetName); continue; }
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: null });
        let m = 0, y = 0, detailCol = 26; // mặc định cột AA
        for (const row of rows) {
          // Có sheet ghi chi tiết ở cột khác (vd. cột B): tìm theo tiêu đề
          const found = (row || []).findIndex(c => /chi tiết giờ máy/i.test(String(c ?? '').normalize('NFC')));
          if (found >= 0) detailCol = found;
          const textA = String(row?.[0] ?? '').normalize('NFC').trim();
          const head = textA.match(/tháng\s*(\d{1,2})\s*năm\s*(\d{4})/i);
          if (head) { m = Number(head[1]); y = Number(head[2]); continue; }
          const d = Number(textA);
          if (y !== py || !Number.isInteger(d) || d < 1 || d > new Date(y, m, 0).getDate()) continue;
          if ((scope !== 'year' && m !== pm) || (scope === 'day' && d !== pd)) continue;
          const raw = row[detailCol];
          if (!String(raw ?? '').trim()) continue;
          const { list, ok } = splitIntervals(raw);
          if (!ok) { errors.push(`${sheetName} ngày ${d}/${m}: "${raw}"`); continue; }
          const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          days[date] = days[date] || {};
          for (let r = 0; r < PUMP_ROWS; r++) days[date][`r${r}_${col}`] = list[r] || '';
          done.add(PUMPS[col]);
        }
      }
      return { days, done, skipped, errors };
    };

    impBtn.addEventListener('click', () => {
      if (typeof cloudState === 'undefined' || cloudState.role !== 'admin') return;
      impFile.value = '';
      impFile.click();
    });

    impFile.addEventListener('change', async () => {
      const file = impFile.files?.[0];
      if (!file) return;
      try {
        const scope = scopeSel.value;
        const picked = v.date.value;
        if (!picked) return alert('Hãy chọn ngày trước.');
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        const { days, done, skipped, errors } = collectDays(wb, scope, picked);
        const dates = Object.keys(days).sort();
        const notes = [
          skipped.length ? `Sheet không dùng: ${skipped.join(', ')}` : '',
          errors.length ? `Sai quy tắc, chưa nhập:\n- ${errors.slice(0, 15).join('\n- ')}` : ''
        ].filter(Boolean).join('\n\n');
        if (!dates.length) return alert(`Không có số liệu phù hợp trong file.\n\n${notes}`);

        if (scope === 'day') {
          for (const [key, value] of Object.entries(days[picked])) {
            const inp = v.el.querySelector(`input[data-key="${key}"]`);
            if (inp.value === value) continue;
            inp.value = value;
            v.data[key] = value;
            v.dirty.add(key);
          }
          totals('gio');
          updatePumpRowVisibility();
          return alert(`Đã điền ${done.size} trạm. Kiểm tra rồi bấm Lưu.\n\n${notes}`);
        }

        if (!fb?.auth.currentUser) return alert('Vui lòng đăng nhập để lưu.');
        const label = scope === 'month' ? `tháng ${picked.slice(5, 7)}/${picked.slice(0, 4)}` : `năm ${picked.slice(0, 4)}`;
        if (!confirm(`Lưu ${dates.length} ngày của ${label} (${done.size} trạm) lên máy chủ?\nSố cũ của các trạm có trong file sẽ bị ghi đè.\n\n${notes}`)) return;
        const batch = fb.writeBatch(fb.db);
        for (const date of dates) {
          batch.set(fb.doc(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports', `luongtai_main_gio_${date}`), { values: days[date] }, { merge: true });
        }
        impBtn.disabled = true;
        await batch.commit();
        if (dates.includes(v.date.value)) { v.dirty.clear(); fill('gio'); }
        pumpReport();
        alert(`Đã lưu ${dates.length} ngày của ${label}.`);
      } catch (err) {
        console.error(err);
        alert('Không nhập được. Kiểm tra file, mạng và quyền tài khoản.');
      } finally {
        impBtn.disabled = false;
      }
    });
  }

  // Nhập nhanh lượng mưa từ Excel (chỉ admin): chỉ lấy ô Đêm, Ngày; bỏ qua mọi cột và dòng cộng
  {
    const v = views.mua;
    v.button.insertAdjacentHTML('afterend',
      `<select id="mua-excel-scope" class="hidden px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"><option value="day">Ngày đang chọn</option><option value="month" selected>Cả tháng đang chọn</option><option value="year">Cả năm đang chọn</option></select><button type="button" id="btn-mua-excel-import" class="hidden px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold">Nhập mưa từ Excel</button><input type="file" id="file-mua-excel-import" accept=".xlsx,.xls" class="hidden">`);
    const btn = v.el.querySelector('#btn-mua-excel-import');
    const fileInput = v.el.querySelector('#file-mua-excel-import');
    const scopeSel = v.el.querySelector('#mua-excel-scope');
    const syncVisibility = () => {
      const hide = !(typeof cloudState !== 'undefined' && cloudState.role === 'admin') || v.button.classList.contains('hidden');
      btn.classList.toggle('hidden', hide);
      scopeSel.classList.toggle('hidden', hide);
    };
    new MutationObserver(syncVisibility).observe(v.button, { attributes: true, attributeFilter: ['class'] });
    syncVisibility();

    const norm = t => String(t ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

    const collectRain = (wb, scope, picked) => {
      const [py, pm, pd] = picked.split('-').map(Number);
      const days = {}, errors = [];
      for (const name of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: null });
        let m = 0, y = 0, cols = [];
        for (const row of rows) {
          const first = String(row?.[0] ?? '').normalize('NFC').trim();
          const head = first.match(/tháng\s*(\d{1,2})\s*năm\s*(\d{4})/i);
          if (head) { m = Number(head[1]); y = Number(head[2]); cols = []; continue; }
          if (norm(first) === 'ngày') { // dòng tên điểm đo: ghép theo tên
            cols = POINTS.map(point => row.findIndex(cell => norm(cell) === norm(point)));
            continue;
          }
          const d = Number(first);
          if (!cols.length || y !== py || !Number.isInteger(d) || d < 1 || d > new Date(y, m, 0).getDate()) continue;
          if ((scope !== 'year' && m !== pm) || (scope === 'day' && d !== pd)) continue;
          const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          cols.forEach((col, i) => {
            if (col < 0) return;
            ['dem', 'ngay'].forEach((session, k) => {
              const text = String(row[col + k] ?? '').trim();
              if (!text) return;
              const n = Number(text.replace(',', '.'));
              if (!Number.isFinite(n) || n < 0) { errors.push(`${name} ${d}/${m} ${POINTS[i]}: "${text}"`); return; }
              days[date] = days[date] || {};
              const [main, second, third] = RAIN_ROWS(session);
              days[date][`${main}_${i}`] = n;
              days[date][`${second}_${i}`] = ''; // tránh cộng trùng với lần đo cũ
              days[date][`${third}_${i}`] = '';
            });
          });
        }
      }
      return { days, errors };
    };

    btn.addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const scope = scopeSel.value;
        const picked = v.date.value;
        if (!picked) return alert('Hãy chọn ngày trước.');
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        const { days, errors } = collectRain(wb, scope, picked);
        const dates = Object.keys(days).sort();
        const notes = errors.length ? `Ô không hợp lệ, đã bỏ qua:\n- ${errors.slice(0, 15).join('\n- ')}` : '';
        if (!dates.length) return alert(`Không có số liệu đêm, ngày phù hợp trong file.\n\n${notes}`);

        if (scope === 'day') {
          for (const [key, value] of Object.entries(days[picked])) {
            const inp = v.el.querySelector(`input[data-key="${key}"]`);
            inp.value = value;
            v.data[key] = value;
            v.dirty.add(key);
          }
          totals('mua');
          return alert(`Đã điền số liệu. Kiểm tra rồi bấm Lưu.\n\n${notes}`);
        }

        if (!fb?.auth.currentUser) return alert('Vui lòng đăng nhập để lưu.');
        const label = scope === 'month' ? `tháng ${picked.slice(5, 7)}/${picked.slice(0, 4)}` : `năm ${picked.slice(0, 4)}`;
        if (!confirm(`Lưu ${dates.length} ngày có số liệu của ${label} lên máy chủ?\nSố cũ ở các ô có trong file sẽ bị ghi đè.\n\n${notes}`)) return;
        btn.disabled = true;
        const batch = fb.writeBatch(fb.db);
        for (const date of dates) {
          batch.set(fb.doc(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports', `luongtai_main_mua_${date}`), { values: days[date] }, { merge: true });
        }
        await batch.commit();
        if (dates.includes(v.date.value)) { v.dirty.clear(); fill('mua'); }
        report();
        alert(`Đã lưu ${dates.length} ngày của ${label}.`);
      } catch (err) {
        console.error(err);
        alert('Không nhập được. Kiểm tra file, mạng và quyền tài khoản.');
      } finally {
        btn.disabled = false;
      }
    });
  }

  // Xóa số liệu giờ máy của cả tháng (chỉ admin)
  {
    const v = views.gio;
    v.button.insertAdjacentHTML('afterend', '<button type="button" id="btn-gio-delete-month" class="hidden px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold">Xóa số liệu tháng</button>');
    const btn = v.el.querySelector('#btn-gio-delete-month');
    const isAdmin = () => typeof cloudState !== 'undefined' && cloudState.role === 'admin';
    const syncVisibility = () => btn.classList.toggle('hidden', !isAdmin() || v.button.classList.contains('hidden'));
    new MutationObserver(syncVisibility).observe(v.button, { attributes: true, attributeFilter: ['class'] });
    syncVisibility();

    btn.addEventListener('click', async () => {
      if (!isAdmin() || !fb?.auth.currentUser) return alert('Chỉ tài khoản admin được xóa.');
      const picked = v.date.value;
      if (!picked) return alert('Hãy chọn một ngày trong tháng cần xóa.');
      const [y, m] = picked.split('-');
      const label = `${m}/${y}`;
      const prefix = `luongtai_main_gio_${y}-${m}-`;
      btn.disabled = true;
      try {
        const snap = await fb.getDocs(fb.query(
          fb.collection(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports'),
          fb.where(fb.documentId(), '>=', prefix),
          fb.where(fb.documentId(), '<=', `${prefix}31`)));
        if (!snap.docs.length) return alert(`Tháng ${label} không có số liệu giờ máy.`);
        const typed = prompt(`Sẽ xóa TOÀN BỘ giờ máy của tất cả trạm trong tháng ${label} (${snap.docs.length} ngày). Không khôi phục được.\n\nGõ ${label} để xác nhận:`);
        if (typed === null) return;
        if (typed.trim() !== label) return alert('Nhập không khớp, chưa xóa gì.');
        const batch = fb.writeBatch(fb.db);
        snap.docs.forEach(d => batch.delete(d.ref));
        await batch.commit();
        if (v.date.value.startsWith(`${y}-${m}-`)) { v.dirty.clear(); v.data = {}; fill('gio'); updatePumpRowVisibility(); }
        pumpReport();
        alert(`Đã xóa số liệu giờ máy tháng ${label}.`);
      } catch (err) {
        console.error(err);
        alert('Không xóa được. Kiểm tra mạng và quyền tài khoản.');
      } finally {
        btn.disabled = false;
      }
    });
  }

  const open = id => {
    currentTab = id;
    main.classList.toggle('hidden', id !== 'dien');
    Object.entries(views).forEach(([k, v]) => v.el.classList.toggle('hidden', k !== id));
    [...nav.children].forEach(b => b.className = 'px-4 py-2 rounded-xl text-sm font-bold cursor-pointer ' + (b.dataset.tab === id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'));
    if (id === 'gio') {
      updatePumpRowVisibility();
      pumpReport();
    }
    if (id === 'mua') report();
    if (id === 'sld') sldReport(true);
  };
  tabs.forEach(([id, name]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.tab = id; b.textContent = name;
    b.addEventListener('click', () => open(id));
    nav.appendChild(b);
  });
  // Nút "Xuất Excel" xuất đúng nội dung menu đang mở (menu cục bộ giữ cách xuất cũ)
  const toSheetTable = table => {
    const copy = table.cloneNode(true);
    const live = [...table.querySelectorAll('input')];
    [...copy.querySelectorAll('input')].forEach((el, i) => {
      let value = live[i].value;
      if (/^[CDEGN]\d$/.test(live[i].dataset.key || '') && value) value = String(calc(value) ?? value).replace('.', ',');
      el.replaceWith(value);
    });
    copy.querySelectorAll('br').forEach(el => el.replaceWith(' '));
    copy.querySelectorAll('th div').forEach(el => el.replaceWith(` (${el.textContent})`));
    return copy;
  };
  const addTable = (book, name, heading, table) => {
    const ws = XLSX.utils.aoa_to_sheet([...heading.map(t => [t]), []]);
    const copy = toSheetTable(table);
    const footers = [...copy.rows].filter(r => r.querySelector('[data-hours], [data-machine]'));
    const extra = footers.map(r => [...[...r.cells].map(c => c.querySelector('span').textContent), r.querySelector('div').textContent]);
    footers.forEach(r => r.remove());
    XLSX.utils.sheet_add_dom(ws, copy, { origin: -1, raw: true });
    if (extra.length) XLSX.utils.sheet_add_aoa(ws, extra, { origin: -1 });
    const range = XLSX.utils.decode_range(ws['!ref']);
    for (let r = heading.length; r <= range.e.r; r++) {
      for (let c = 0; c <= range.e.c; c++) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })];
        if (cell && typeof cell.v === 'string' && /^-?([1-9]\d{0,2}(\.\d{3})+|\d+)(,\d+)?$/.test(cell.v)) {
          cell.v = Number(cell.v.replace(/\./g, '').replace(',', '.'));
          cell.t = 'n';
        }
      }
    }
    ws['!cols'] = Array.from({ length: range.e.c + 1 }, (_, i) => ({ wch: i === 0 ? 16 : i === 1 ? 20 : 14 }));
    addFormulas(ws, table, heading.length + 1, copy.rows.length);
    styleSheet(ws, heading.length, [...copy.rows], extra.length);
    XLSX.utils.book_append_sheet(book, ws, name);
  };
  // Giữ công thức trong file Excel. top = số dòng Excel của dòng đầu bảng
  const addFormulas = (ws, table, top, count) => {
    const set = (ref, f) => {
      const old = ws[ref];
      const n = old && old.t === 'n';
      ws[ref] = { t: n ? 'n' : 's', v: n ? old.v : '', f };
    };
    const range = (a, b, col) => `SUM(${col}${a}:${col}${b})`;
    const section = table.closest('section');
    const last = top + count - 1; // dòng tổng
    if (section === views.sld.el) {
      const main = table === section.querySelector('table');
      const first = top + (main ? 3 : 1);
      const diff = main ? 'O' : 'N', base = main ? 'N' : 'M';
      for (let r = first; r <= last; r++) {
        const isTotal = r === last;
        if (isTotal) {
          (main ? ['C', 'D', 'E', 'F', 'H', 'N'] : ['C', 'D', 'E', 'F', 'G', 'H', 'J', 'L', 'M']).forEach(c => set(c + r, range(first, r - 1, c)));
        } else {
          set('F' + r, `SUM(C${r}:E${r})`);
          set('H' + r, `SUM(F${r}:G${r})`);
          if (main) set('K' + r, `IFERROR(F${r}/J${r},"")`);
        }
        set('I' + r, `IFERROR((E${r}/F${r})*100,"")`);
        set(diff + r, `H${r}-SUM(${base}${r})`);
      }
      if (!main) return;
      // Giữ phép cộng đã gõ trong ô, ví dụ =235+80
      section.querySelectorAll('input[data-key]').forEach(i => {
        const m = i.dataset.key.match(/^([CDEGN])(\d)$/);
        const parts = i.value.replace(/\s/g, '').replace(/^=/, '').split('+');
        if (!m || parts.length < 2 || calc(i.value) === null) return;
        const ref = m[1] + (first + Number(m[2]));
        ws[ref] = { t: 'n', v: calc(i.value), f: parts.filter(Boolean).map(p => calc(p)).join('+') };
      });
    } else if (section === views.mua.el) {
      const main = table === section.querySelector('table');
      const cols = main ? ['C', 'D', 'E', 'F', 'G'] : ['B', 'C', 'D', 'E', 'F'];
      const avg = main ? 'H' : 'G';
      for (let r = top + 1; r <= last; r++) {
        if (r === last && last > top + 1) cols.forEach(c => set(c + r, range(top + 1, r - 1, c)));
        set(avg + r, `SUM(${cols[0]}${r}:${cols[4]}${r})/5`);
      }
    } else if (section === views.gio.el && table !== section.querySelector('table')) {
      const cols = [...'BCDEFGHIJ'];
      for (let r = top + 1; r <= last; r++) {
        if (r === last) cols.forEach(c => set(c + r, range(top + 1, r - 1, c)));
        set('K' + r, `SUM(B${r}:J${r})`);
      }
    }
  };
  // Kẻ khung, tô màu giống bảng trên web
  const styleSheet = (ws, titleRows, rows, extraCount) => {
    const range = XLSX.utils.decode_range(ws['!ref']);
    const line = { style: 'thin', color: { rgb: '94A3B8' } };
    const start = titleRows;
    const font = extra => ({ name: 'Times New Roman', sz: 11, ...extra });
    ws['!merges'] = ws['!merges'] || [];
    for (let r = 0; r < titleRows; r++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c: 0 })];
      if (!cell) continue;
      cell.s = { font: font({ sz: r === 0 ? 14 : 11, bold: r === 0 }), alignment: { horizontal: 'center', vertical: 'center' } };
      ws['!merges'].push({ s: { r, c: 0 }, e: { r, c: range.e.c } });
    }
    for (let r = start; r <= range.e.r; r++) {
      const row = rows[r - start];
      const isHead = row && row.classList.contains('bg-slate-100');
      const isTotal = row ? row.classList.contains('bg-amber-50') : r > range.e.r - extraCount;
      for (let c = 0; c <= range.e.c; c++) {
        const ref = XLSX.utils.encode_cell({ r, c });
        const cell = ws[ref] || (ws[ref] = { t: 's', v: ' ' });
        if (cell.v === '' || cell.v === undefined) { cell.t = 's'; cell.v = ' '; } // ô trống vẫn cần khung
        const left = c === 1 && row && [...row.cells].some(x => x.style.textAlign === 'left');
        cell.s = {
          font: font({ bold: isHead || isTotal }),
          alignment: { horizontal: left ? 'left' : 'center', vertical: 'center', wrapText: true },
          border: { top: line, bottom: line, left: line, right: line }
        };
        if (isHead || isTotal) cell.s.fill = { patternType: 'solid', fgColor: { rgb: isHead ? 'F1F5F9' : 'FFFBEB' } };
        if (cell.t === 'n') cell.z = Number.isInteger(cell.v) ? '#,##0' : '#,##0.00';
      }
    }
  };
  let currentTab = 'dien';
  document.addEventListener('click', e => {
    if (!e.target.closest('#btn-export-excel') || currentTab === 'dien') return;
    e.stopPropagation();
    const v = views[currentTab];
    const names = { nuoc: 'MucNuoc', mua: 'LuongMua', gio: 'GioBom', sld: 'SanLuongDauMoi' };
    const date = v.date.value;
    const shown = date.split('-').reverse().join('/');
    try {
      const book = XLSX.utils.book_new();
      const title = currentTab === 'sld' ? v.el.querySelector('[data-sub]').textContent : v.title;
      addTable(book, names[currentTab], currentTab === 'sld' ? [title] : [title, `Ngày ${shown}`], v.el.querySelector('table'));
      // Bảng tổng hợp / báo cáo đang hiện trên trang thì xuất thêm sheet
      [...v.el.querySelectorAll('table')].slice(1).filter(t => t.rows.length).forEach((t, i) => {
        const label = currentTab === 'mua' ? [v.el.querySelector('[data-r="note"]').textContent]
          : currentTab === 'gio' ? [i === 0 ? 'Tổng giờ bơm' : 'Tổng giờ máy']
          : [...v.el.querySelectorAll('[data-q="out"] p')].map(p => p.textContent);
        addTable(book, `BaoCao${i + 1}`, label, t);
      });
      XLSX.writeFile(book, `${names[currentTab]}_${date}.xlsx`);
      showToast('Đã xuất file Excel.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Không xuất được file Excel.', 'error');
    }
  }, true);

  open('dien');

  // Chờ Firebase sẵn sàng rồi mới đọc số liệu
  const wait = setInterval(() => {
    if (!fb) return;
    clearInterval(wait);
    Object.keys(views).forEach(subscribe);
    report();
    pumpReport();
    sldReport(true);

    fb.onAuthStateChanged(fb.auth, user => {
      const ok = Boolean(user?.email?.endsWith('@luongtai.xn'));
      Object.entries(views).forEach(([id, v]) => {
        if (id === 'gio' || id === 'mua') {
          const entryCard = v.el.querySelector(':scope > div.rounded-2xl:not(.mt-4)');
          if (entryCard) entryCard.classList.toggle('hidden', !ok);
        }
        if (id === 'sld') {
          // Chưa đăng nhập: giữ thẻ báo cáo theo kỳ, ẩn riêng thẻ nhập số liệu.
          const sldEntryCard = v.el.querySelector('[data-sld-entry-card]');
          // KPI luôn hiển thị cho cả khách xem và người đã đăng nhập.
          // Chỉ ẩn/hiện thẻ nhập liệu theo trạng thái đăng nhập.
          if (sldEntryCard) sldEntryCard.classList.toggle('hidden', !ok);
        }
        v.button.classList.toggle('hidden', !ok);
        v.inputs.forEach(i => i.disabled = !ok);
        if (!ok) { v.dirty.clear(); fill(id); } else totals(id);
      });
      if (ok) updatePumpRowVisibility();
    });
  }, 300);
});
