/* Tab Tiến độ tưới ải: thẻ tiến độ luôn hiện, khung nhập chỉ hiện khi đã đăng nhập */
document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
  const nav = document.querySelector('nav'), views = document.querySelector('section[data-view]');
  if (!nav || !views) return;
  const OFF = 'px-4 py-2 rounded-xl text-sm font-bold cursor-pointer bg-slate-100 text-slate-700';
  const ON = 'px-4 py-2 rounded-xl text-sm font-bold cursor-pointer bg-indigo-600 text-white';
  const INPUT = 'w-full px-2 py-2 rounded-lg border border-slate-300 text-sm bg-white';
  const BTN = 'px-4 py-2 rounded-xl text-sm font-bold text-white bg-blue-700';
  const tab = document.createElement('button');
  tab.type = 'button'; tab.dataset.tab = 'ai'; tab.textContent = 'Tiến độ tưới ải'; tab.className = OFF;
  nav.appendChild(tab);
  const page = document.createElement('div');
  page.className = 'hidden flex-1 max-w-7xl w-full mx-auto px-3 py-5 space-y-3';
  page.innerHTML = `<h2 class="text-lg font-extrabold text-blue-900">TIẾN ĐỘ TƯỚI ẢI</h2>
    <div data-cards class="space-y-3"></div>
    <div data-summary class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2"></div>
    <div data-entry class="hidden bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
      <h3 class="font-bold">Nhập diện tích tưới được trong ngày</h3>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input type="date" data-date class="${INPUT}"><select data-station class="${INPUT}"></select>
        <input data-ha inputmode="decimal" placeholder="Số ha tưới thêm" class="${INPUT}">
      </div>
      <button type="button" data-save class="${BTN}">Lưu</button>
      <div data-history class="pt-2"></div>
    </div>
    <details data-admin class="hidden bg-white rounded-2xl border border-slate-200 p-4">
      <summary class="font-bold cursor-pointer">Sửa kế hoạch (admin)</summary>
      <div data-plan class="space-y-2 mt-2"></div>
      <div class="flex gap-2 mt-2"><button type="button" data-add class="${BTN}">+ Thêm trạm</button><button type="button" data-save-plan class="${BTN}">Lưu kế hoạch</button></div>
    </details>`;
  [...document.querySelectorAll('section[data-view]')].pop().after(page);
  // Chia đôi: bên trái theo dõi tiến độ, bên phải tính thời gian đưa nước
  const split = document.createElement('div'), left = document.createElement('div'), right = document.createElement('div');
  split.className = 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-start';
  left.className = 'space-y-3 min-w-0'; right.className = 'min-w-0';
  left.append(...page.children);
  const frame = document.createElement('iframe');
  frame.title = 'Tính thời gian đưa nước';
  frame.className = 'w-full rounded-2xl border border-slate-200 bg-white';
  frame.style.height = '900px';
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (!doc?.body) return;
    // ẩn phần đầu trang riêng và cho khung cao vừa nội dung
    doc.head.insertAdjacentHTML('beforeend', '<style>body>header,body>footer{display:none!important}body{min-height:0!important}main{padding:12px!important}</style>');
    new ResizeObserver(() => { frame.style.height = doc.body.scrollHeight + 'px'; }).observe(doc.body);
  });
  right.appendChild(frame); split.append(left, right); page.appendChild(split);
  const $ = q => page.querySelector(q);

  let plan = [
    { id: 'kv', name: 'Kênh Vàng 1 + 3', area: 550, start: '2027-01-10', end: '2027-02-05' },
    { id: 'nq', name: 'Ngọc Quan', area: 1411.94, start: '2027-01-12', end: '2027-02-05' },
    { id: 'ad', name: 'Ấp Dừa', area: 204, start: '2027-01-05', end: '2027-01-25' }
  ];
  let log = {}, started = false;
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (x, d = 2) => x.toLocaleString('vi-VN', { maximumFractionDigits: d });
  const num = t => {
    let v = String(t ?? '').trim();
    if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
    return v === '' ? NaN : Number(v);
  };
  const day = iso => Date.parse(iso + 'T00:00:00Z') / 86400000;
  const today = () => new Date().toLocaleDateString('en-CA');
  const short = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const docRef = () => fb.doc(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports', 'luongtai_main_ai_2027');

  const render = () => {
    let sumArea = 0, sumDone = 0;
    const cards = plan.map(st => {
      const done = Object.entries(log).reduce((t, [k, v]) => t + (k.startsWith(st.id + '_') ? Number(v) || 0 : 0), 0);
      const total = day(st.end) - day(st.start) + 1;
      const passed = Math.min(Math.max(day(today()) - day(st.start) + 1, 0), total);
      const should = total > 0 ? st.area * passed / total : 0;
      const pct = st.area > 0 ? done / st.area * 100 : 0;
      const color = done + 0.5 < should ? '#c2410c' : '#1d4ed8';
      sumArea += st.area; sumDone += done;
      return `<div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
        <strong>${esc(st.name)}</strong>
        <div class="text-xs text-slate-500">${short(st.start)} – ${short(st.end)} (${total} ngày)</div>
        <div style="height:14px;border-radius:7px;background:#e2e8f0;overflow:hidden"><div style="height:14px;width:${Math.min(pct, 100)}%;background:${color}"></div></div>
        <div class="flex justify-between gap-2 text-sm"><span>Đã tưới ${fmt(done)} / ${fmt(st.area)} ha (kế hoạch đến nay ${fmt(should, 0)})</span><strong>${fmt(pct, 1)}%</strong></div></div>`;
    });
    $('[data-cards]').innerHTML = `<div class="flex justify-between rounded-2xl p-4 text-white" style="background:#1e3a8a"><span>Toàn đợt: ${fmt(sumDone)} / ${fmt(sumArea)} ha</span><strong>${fmt(sumArea ? sumDone / sumArea * 100 : 0, 1)}%</strong></div>` + cards.join('');
    const sel = $('[data-station]'), keep = sel.value;
    sel.innerHTML = plan.map(st => `<option value="${esc(st.id)}">${esc(st.name)}</option>`).join('');
    if (plan.some(st => st.id === keep)) sel.value = keep;
    showSaved();
    renderHistory();
  };
  // Danh sách các lần đã nhập, mới nhất ở trên, mỗi dòng xóa được
  const renderHistory = () => {
    const rows = Object.entries(log).map(([key, ha]) => {
      const cut = key.lastIndexOf('_'), id = key.slice(0, cut), date = key.slice(cut + 1);
      return { key, date, ha: Number(ha) || 0, name: plan.find(st => st.id === id)?.name || 'Trạm đã xóa khỏi kế hoạch' };
    }).sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
    $('[data-history]').innerHTML = !rows.length ? '' : `<p class="text-sm font-bold">Số liệu đã nhập</p>
      <div style="max-height:260px;overflow-y:auto">${rows.map(r => `<div class="flex items-center justify-between gap-2 border-t border-slate-100 py-1 text-sm">
        <span>${short(r.date)}/${r.date.slice(0, 4)} · ${esc(r.name)}: <strong>${fmt(r.ha)} ha</strong></span>
        <button type="button" data-remove="${esc(r.key)}" class="px-2 py-1 font-bold text-red-600">Xóa</button></div>`).join('')}</div>`;
  };
  const showSaved = () => {
    const v = log[`${$('[data-station]').value}_${$('[data-date]').value}`];
    if (document.activeElement !== $('[data-ha]')) $('[data-ha]').value = v === undefined ? '' : String(v).replace('.', ',');
  };
  const renderPlan = () => {
    $('[data-plan]').innerHTML = plan.map((st, i) => `<div class="grid grid-cols-2 sm:grid-cols-5 gap-2" data-row="${i}">
      <input data-k="name" value="${esc(st.name)}" placeholder="Tên trạm" class="${INPUT}">
      <input data-k="area" value="${String(st.area).replace('.', ',')}" placeholder="Diện tích (ha)" inputmode="decimal" class="${INPUT}">
      <input data-k="start" type="date" value="${st.start}" class="${INPUT}"><input data-k="end" type="date" value="${st.end}" class="${INPUT}">
      <button type="button" data-del="${i}" class="text-sm font-bold text-red-600">Xóa</button></div>`).join('');
  };
  const readPlan = () => [...page.querySelectorAll('[data-row]')].map(row => {
    const get = k => row.querySelector(`[data-k="${k}"]`).value.trim();
    return { id: plan[Number(row.dataset.row)].id, name: get('name'), area: num(get('area')), start: get('start'), end: get('end') };
  });

  // ===== Tổng hợp giờ máy và mực nước theo đúng khoảng ngày của từng trạm =====
  const PUMP_NAMES = ['Nhất Trai', 'Kênh Vàng 1', 'Kênh Vàng 2', 'Kênh Vàng 3', 'Ấp Dừa', 'Minh Tân', 'Văn Thai', 'Ngọc Quan', 'Ngọc Trì', 'Văn Dương'];
  const WATER_OF = [['Kênh Vàng', [['kv', 'Bể hút']]], ['Ấp Dừa', [['ad', 'Cầu Đào Xá']]], ['Ngọc Quan', [['nq_tl', 'TL'], ['nq_hl', 'HL']]],
    ['Văn Thai', [['vt_tl', 'TL'], ['vt_hl', 'HL']]], ['Văn Dương', [['vd', 'Cống Ngụ']]]];
  const pumpCols = name => {
    if (name.startsWith('Kênh Vàng')) return (name.match(/\d/g) || []).map(n => PUMP_NAMES.indexOf('Kênh Vàng ' + n)).filter(i => i >= 0);
    return PUMP_NAMES.map((n, i) => name.includes(n) ? i : -1).filter(i => i >= 0);
  };
  const average = list => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
  const show = x => x === null ? '–' : fmt(x, 2);
  let summaryNo = 0;

  const loadSummary = async () => {
    const box = $('[data-summary]'), no = ++summaryNo;
    if (!plan.length) return;
    if (!fb) { // vẫn hiện khung thẻ, tự tải lại khi kết nối được
      box.innerHTML = '<h3 class="font-bold">Tổng hợp mực nước, giờ máy</h3>' + plan.map(st =>
        `<div class="border-t border-slate-200 pt-2"><strong>${esc(st.name)}</strong><div class="text-sm text-slate-500">Giờ máy: – · Mực nước trung bình: – (chờ kết nối máy chủ)</div></div>`).join('');
      setTimeout(() => { if (no === summaryNo && !page.classList.contains('hidden')) loadSummary(); }, 1500);
      return;
    }
    const from = plan.map(st => st.start).sort()[0], to = plan.map(st => st.end).sort().pop();
    const read = async type => {
      const prefix = `luongtai_main_${type}_`;
      const snap = await fb.getDocs(fb.query(
        fb.collection(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports'),
        fb.where(fb.documentId(), '>=', prefix + from), fb.where(fb.documentId(), '<=', prefix + to)));
      return Object.fromEntries(snap.docs.map(d => [d.id.slice(prefix.length), d.data().values || {}]));
    };
    if (!box.innerHTML) box.innerHTML = '<p class="text-sm text-slate-500">Đang tải số liệu…</p>';
    try {
      const [gio, nuoc] = await Promise.all([read('gio'), read('nuoc')]);
      if (no !== summaryNo) return;
      const open = [...box.querySelectorAll('details')].map(d => d.open);
      box.innerHTML = '<h3 class="font-bold">Tổng hợp mực nước, giờ máy</h3>' + plan.map((st, i) => {
        const cols = pumpCols(st.name), points = WATER_OF.filter(([n]) => st.name.includes(n)).flatMap(x => x[1]);
        const dates = [...new Set([...Object.keys(gio), ...Object.keys(nuoc)])].filter(d => d >= st.start && d <= st.end).sort();
        let total = 0;
        const perPoint = points.map(() => []);
        const rows = dates.map(date => {
          const hours = Object.entries(gio[date] || {}).reduce((sum, [key, text]) => {
            const m = String(text).replace(/\s/g, '').replace(/,/g, '.').match(/^(\d{1,2}(?:\.\d+)?)-(\d{1,2}(?:\.\d+)?)=(\d{1,2})$/);
            return m && cols.includes(Number(key.split('_')[1])) ? sum + (m[2] - m[1]) * m[3] : sum;
          }, 0);
          const levels = points.map(([key], k) => {
            const avg = average(['6h', '13h', '16h'].map(t => (nuoc[date] || {})[`${t}_${key}`]).filter(v => v !== undefined && v !== '').map(Number).filter(Number.isFinite));
            if (avg !== null) perPoint[k].push(avg);
            return avg;
          });
          total += hours;
          if (!hours && levels.every(v => v === null)) return '';
          return `<tr class="border-t border-slate-100"><td class="py-1">${short(date)}</td><td class="text-right">${fmt(hours)}</td>${levels.map(v => `<td class="text-right">${show(v)}</td>`).join('')}</tr>`;
        }).join('');
        return `<div class="border-t border-slate-200 pt-2">
          <div class="flex justify-between gap-2"><strong>${esc(st.name)}</strong><span class="text-sm font-bold text-blue-800">${fmt(total)} giờ máy</span></div>
          <div class="text-sm text-slate-600">Mực nước trung bình: ${points.length ? points.map(([, label], k) => `${label} ${show(average(perPoint[k]))}`).join(' · ') : 'chưa có điểm đo tương ứng'}</div>
          ${rows ? `<details ${open[i] ? 'open' : ''}><summary class="text-sm font-bold cursor-pointer text-indigo-700">Xem theo ngày</summary>
            <table class="w-full text-xs mt-1"><tr><th class="text-left">Ngày</th><th class="text-right">Giờ máy</th>${points.map(([, label]) => `<th class="text-right">${label}</th>`).join('')}</tr>${rows}</table></details>`
          : '<div class="text-xs text-slate-400">Chưa có số liệu trong khoảng ngày này.</div>'}</div>`;
      }).join('');
    } catch (e) {
      console.error(e);
      box.innerHTML = '<p class="text-sm text-red-600">Không đọc được số liệu. Kiểm tra mạng rồi mở lại tab.</p>';
    }
  };

  // Chỉ admin và tài khoản tonghop được nhập, xóa số liệu tưới ải
  const canEnter = () => !!fb?.auth.currentUser && (cloudState.role === 'admin' || (fb.auth.currentUser.email || '').toLowerCase() === 'tonghop@luongtai.xn');
  const syncRole = () => {
    $('[data-entry]').classList.toggle('hidden', !canEnter());
    $('[data-admin]').classList.toggle('hidden', !(fb?.auth.currentUser && cloudState.role === 'admin'));
  };
  const connect = () => {
    if (!fb) return setTimeout(connect, 800);
    if (started) return;
    started = true;
    fb.onSnapshot(docRef(), snap => {
      const d = snap.data() || {};
      if (Array.isArray(d.plan) && d.plan.length) plan = d.plan;
      log = d.log || {};
      render();
      if (!page.classList.contains('hidden')) loadSummary();
      if (!$('[data-admin]').open) renderPlan();
    }, err => { console.error(err); started = false; });
    fb.onAuthStateChanged(fb.auth, () => setTimeout(syncRole, 0));
  };
  const write = async (data, ok) => {
    try { await fb.setDoc(docRef(), data, { merge: true }); showToast(ok, 'success'); }
    catch (e) { console.error(e); showToast('Không lưu được. Kiểm tra mạng và quyền tài khoản.', 'error'); }
  };

  $('[data-date]').value = today();
  ['[data-date]', '[data-station]'].forEach(q => $(q).addEventListener('change', showSaved));
  $('[data-save]').addEventListener('click', () => {
    const ha = num($('[data-ha]').value), date = $('[data-date]').value, id = $('[data-station]').value;
    if (!date || !(ha >= 0)) return showToast('Nhập ngày và số ha hợp lệ.', 'error');
    write({ log: { [`${id}_${date}`]: ha } }, 'Đã lưu diện tích trong ngày.');
  });
  $('[data-history]').addEventListener('click', async e => {
    const key = e.target.dataset.remove;
    if (!key || !confirm(`Xóa số ${fmt(Number(log[key]) || 0)} ha ngày ${short(key.slice(key.lastIndexOf('_') + 1))}?`)) return;
    try {
      await fb.updateDoc(docRef(), { [`log.${key}`]: fb.deleteField() });
      $('[data-ha]').value = '';
      showToast('Đã xóa số liệu.', 'success');
    } catch (err) { console.error(err); showToast('Không xóa được. Kiểm tra mạng và quyền tài khoản.', 'error'); }
  });
  $('[data-add]').addEventListener('click', () => {
    plan = [...readPlan(), { id: 't' + Date.now(), name: '', area: 0, start: today(), end: today() }];
    renderPlan();
  });
  $('[data-plan]').addEventListener('click', e => {
    if (e.target.dataset.del === undefined) return;
    plan = readPlan(); plan.splice(Number(e.target.dataset.del), 1); renderPlan();
  });
  $('[data-save-plan]').addEventListener('click', () => {
    const next = readPlan();
    if (!next.length || next.some(st => !st.name || !(st.area > 0) || !st.start || !(st.end >= st.start)))
      return showToast('Mỗi trạm cần tên, diện tích và ngày kết thúc sau ngày bắt đầu.', 'error');
    plan = next; render();
    write({ plan }, 'Đã lưu kế hoạch.');
  });

  tab.addEventListener('click', () => {
    document.querySelector('main')?.classList.add('hidden');
    document.querySelectorAll('section[data-view]').forEach(el => el.classList.add('hidden'));
    [...nav.children].forEach(b => b.className = b === tab ? ON : OFF);
    page.classList.remove('hidden');
    if (!frame.src) frame.src = 'tinh-dua-nuoc.html?v=4';
    connect(); syncRole(); render(); loadSummary();
  });
  nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b !== tab) { page.classList.add('hidden'); tab.className = OFF; } });
  window.addEventListener('click', e => {
    if (page.classList.contains('hidden') || !e.target.closest('#btn-export-excel')) return;
    e.stopImmediatePropagation();
    showToast('Tab này chưa hỗ trợ xuất Excel.', 'error');
  }, true);
  render(); renderPlan(); connect();
}, 0));
