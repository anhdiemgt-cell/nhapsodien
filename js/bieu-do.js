document.addEventListener('DOMContentLoaded', () => {
  if (typeof Chart === 'undefined') return;

  const charts = {};
  const mountChartCardTop = (container, beforeEl, id, title, subtitle) => {
    if (!container || document.getElementById(id)) return null;
    const wrap = document.createElement('section');
    wrap.className = 'bg-white rounded-2xl shadow-sm border border-slate-200 p-4 mb-4';
    wrap.innerHTML = `
      <div class="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h3 class="text-sm sm:text-base font-bold text-brand-900">${title}</h3>
        <span class="text-xs text-slate-500">${subtitle}</span>
      </div>
      <div class="relative h-64 sm:h-72"><canvas id="${id}"></canvas></div>
    `;
    if (beforeEl && beforeEl.parentNode === container) {
      container.insertBefore(wrap, beforeEl);
    } else {
      container.prepend(wrap);
    }
    return document.getElementById(id);
  };

  const upsertChart = (key, canvas, config) => {
    if (!canvas) return;
    if (charts[key]) {
      charts[key].data = config.data;
      charts[key].options = config.options;
      charts[key].update();
      return;
    }
    charts[key] = new Chart(canvas, config);
  };

  // =========================================================================
  // 1) TAB ĐIỆN CỤC BỘ (dien): Đặt ở trên, ngay dưới các thẻ KPI
  // =========================================================================
  const dienMain = document.querySelector('main');
  const dienInputSection = document.getElementById('input-section');
  const dienCanvas = mountChartCardTop(
    dienMain,
    dienInputSection,
    'chart-dien-groups',
    'Biểu đồ cơ cấu điện năng 3 giá (kWh)',
    'Tự động cập nhật theo cụm, bộ lọc và kỳ báo cáo'
  );

  // Ô chọn cách gom biểu đồ: theo xã hoặc theo cụm
  dienCanvas?.closest('section').querySelector('h3').insertAdjacentHTML('afterend',
    '<select id="chart-dien-mode" class="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"><option value="xa">Theo xã / khu vực</option><option value="cum">Theo cụm quản lý</option></select>');
  document.getElementById('chart-dien-mode')?.addEventListener('change', () => renderDienChart());

  const renderDienChart = () => {
    if (!dienCanvas || !Array.isArray(window.stations)) return;
    const allowed = (typeof CLUSTER_GROUPS !== 'undefined' && typeof activeCluster !== 'undefined' && CLUSTER_GROUPS[activeCluster] && CLUSTER_GROUPS[activeCluster].groups) || (typeof GROUP_ORDER !== 'undefined' ? GROUP_ORDER : []);
    const commune = document.getElementById('filter-commune')?.value || 'ALL';
    const search = (document.getElementById('filter-search')?.value || '').trim().toLowerCase();
    const baseGroups = (commune === 'ALL' ? (typeof GROUP_ORDER !== 'undefined' ? GROUP_ORDER : []) : [commune]);
    const groups = baseGroups.filter(g => typeof activeCluster === 'undefined' || activeCluster === 'ALL' || allowed.includes(g));

    const byCluster = document.getElementById('chart-dien-mode')?.value === 'cum';
    const buckets = byCluster
      ? Object.entries(CLUSTER_GROUPS).filter(([key]) => key !== 'ALL')
          .map(([, c]) => ({ label: c.label, groups: groups.filter(g => (c.groups || []).includes(g)) }))
      : groups.map(g => ({ label: g.replace(/^[IVX]+\.\s*/, ''), groups: [g] }));

    const labels = [], btArr = [], cdArr = [], tdArr = [];
    buckets.forEach(bucket => {
      const rows = window.stations.filter(s =>
        bucket.groups.includes(s.group) &&
        (!search || (s.name || '').toLowerCase().includes(search) || (s.makh || '').toLowerCase().includes(search))
      );
      if (!rows.length) return;
      labels.push(bucket.label);
      btArr.push(rows.reduce((t, s) => t + (parseFloat(s.bt) || 0), 0));
      cdArr.push(rows.reduce((t, s) => t + (parseFloat(s.cd) || 0), 0));
      tdArr.push(rows.reduce((t, s) => t + (parseFloat(s.td) || 0), 0));
    });

    upsertChart('dien', dienCanvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'BT (kWh)', data: btArr, backgroundColor: '#2563eb' },
          { label: 'CD (kWh)', data: cdArr, backgroundColor: '#e11d48' },
          { label: 'TD (kWh)', data: tdArr, backgroundColor: '#059669' }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: { y: { beginAtZero: true } }
      }
    });
  };

  // =========================================================================
  // 2) TAB ĐIỆN ĐẦU MỐI (sld): Chỉ giữ 1 biểu đồ Sản lượng điện ở trên cùng
  // =========================================================================
  const sldView = document.querySelector('section[data-view="sld"]');
  const sldFirstChild = sldView?.firstElementChild;
  const sldKwhCanvas = mountChartCardTop(
    sldView,
    sldFirstChild,
    'chart-sld-kwh',
    'Biểu đồ sản lượng điện đầu mối (Tổng Đ.bơm + AS)',
    'Cập nhật theo tháng đang chọn'
  );

  // =========================================================================
  // 2b) TAB GIỜ BƠM ĐẦU MỐI (gio): Chuyển biểu đồ Giờ bơm sang tab này
  // =========================================================================
  const gioView = document.querySelector('[data-view="gio"]');
  const gioFirstChild = gioView?.firstElementChild;
  const sldHoursCanvas = mountChartCardTop(
    gioView,
    gioFirstChild,
    'chart-sld-hours',
    'Biểu đồ giờ bơm và giờ máy trạm bơm đầu mối (giờ)',
    'Cập nhật theo tháng đang chọn'
  );

  const parseNumVN = txt => {
    const clean = String(txt || '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
    const n = Number(clean);
    return Number.isFinite(n) ? n : 0;
  };

  const renderSldCharts = () => {
    const calcLocal = txt => String(txt || '').replace(/\s/g, '').split('+').reduce((s, p) => {
      const n = Number(String(p).replace(/\./g, '').replace(',', '.'));
      return Number.isFinite(n) ? s + n : s;
    }, 0);

    // 1) Biểu đồ sản lượng điện đầu mối (tab sld): Ưu tiên bảng báo cáo [data-q="out"], nếu chưa có thì lấy từ ô nhập liệu
    if (sldView && sldKwhCanvas) {
      const namesDefault = ['Minh Tân', 'Kênh Vàng I', 'Ngọc Quan', 'Ấp Dừa', 'Ngọc Trì', 'Văn Thai', 'Kênh Vàng II', 'Kênh Vàng III', 'Nhất Trai', 'Văn Dương'];
      let labels = [];
      let totalKwh = [];

      const reportTbl = sldView.querySelector('[data-q="out"] table');
      if (reportTbl && reportTbl.rows.length > 2) {
        const rows = [...reportTbl.rows].slice(1, -1); // bỏ dòng tiêu đề và dòng TỔNG XN
        rows.forEach(tr => {
          const name = tr.cells[1]?.textContent.trim();
          const valTxt = tr.cells[7]?.textContent.trim(); // cột Tổng Đ.bơm + AS (index 7)
          if (name) {
            labels.push(name);
            totalKwh.push(parseNumVN(valTxt));
          }
        });
      }

      if (!labels.length) {
        labels = namesDefault;
        totalKwh = namesDefault.map((_, r) => {
          const c = calcLocal(sldView.querySelector(`[data-key="C${r}"]`)?.value);
          const d = calcLocal(sldView.querySelector(`[data-key="D${r}"]`)?.value);
          const e = calcLocal(sldView.querySelector(`[data-key="E${r}"]`)?.value);
          const g = calcLocal(sldView.querySelector(`[data-key="G${r}"]`)?.value);
          return c + d + e + g;
        });
      }

      upsertChart('sld_kwh', sldKwhCanvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{ label: 'Tổng Đ.bơm + AS (kWh)', data: totalKwh, backgroundColor: '#1d4ed8' }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
      });
    }

    // 2) Biểu đồ giờ bơm trạm đầu mối (tab gio): Đọc trực tiếp từ bảng đầu tiên ("Tổng giờ bơm") trong [data-p="out"]
    if (gioView && sldHoursCanvas) {
      const pumpOut = gioView.querySelector('[data-p="out"]');
      const pumpTbl = pumpOut?.querySelector('table');
      let labels = [];
      let hours = [];
      let machine = [];

      if (pumpTbl && pumpTbl.rows.length >= 2) {
        const headerCells = [...pumpTbl.rows[0].cells].slice(1, -1);
        const totalRow = pumpTbl.rows[pumpTbl.rows.length - 1];
        const totalCells = [...totalRow.cells].slice(1, -1);
        labels = headerCells.map(th => th.textContent.trim());
        hours = totalCells.map(td => parseNumVN(td.textContent));
        // Bảng thứ hai là "Tổng giờ máy"
        const machineTbl = pumpOut.querySelectorAll('table')[1];
        if (machineTbl) machine = [...machineTbl.rows[machineTbl.rows.length - 1].cells].slice(1, -1).map(td => parseNumVN(td.textContent));
      }

      if (labels.length) {
        upsertChart('sld_hours', sldHoursCanvas, {
          type: 'bar',
          data: {
            labels,
            datasets: [
              { label: 'Tổng giờ bơm', data: hours, backgroundColor: '#d97706' },
              { label: 'Tổng giờ máy', data: machine, backgroundColor: '#93c5fd' }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
        });
      }
    }
  };

  // =========================================================================
  // 3) TAB LƯỢNG MƯA (mua): Đặt ở trên cùng
  // =========================================================================
  const muaView = document.querySelector('section[data-view="mua"]');
  const muaReportBox = muaView?.querySelector(':scope > div.mt-4');
  const muaCanvas = mountChartCardTop(
    muaView,
    muaView?.firstElementChild,
    'chart-mua-points',
    'Biểu đồ tổng lượng mưa theo điểm đo (mm)',
    'Lấy trực tiếp từ dòng Tổng của bảng tổng hợp lượng mưa'
  );

  // Ô chọn so sánh lượng mưa 3 năm liền nhau
  const RAIN_POINTS = ['Kênh Vàng', 'Văn Dương', 'Thứa', 'Văn Thai', 'Ngọc Quan'];
  const thisYear = new Date().getFullYear();
  const cmpCls = 'px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white';
  muaCanvas?.closest('section').querySelector('h3').insertAdjacentHTML('afterend', `<div class="flex flex-wrap gap-2">
    <select id="mua-chart-mode" class="${cmpCls}"><option value="points">Theo điểm đo</option><option value="years">So sánh 3 năm</option></select>
    <select id="mua-chart-point" class="${cmpCls} hidden">${RAIN_POINTS.map((n, i) => `<option value="${i}">${n}</option>`).join('')}<option value="all">Bình quân 5 điểm</option></select>
    <select id="mua-chart-year" class="${cmpCls} hidden">${Array.from({ length: thisYear - 2019 }, (_, k) => thisYear - k).map(y => `<option value="${y}">${y - 2} – ${y}</option>`).join('')}</select>
  </div>`);
  const cmpEl = name => document.getElementById(`mua-chart-${name}`);
  let cmpNo = 0;

  const renderMuaCompare = async () => {
    const no = ++cmpNo;
    if (!fb) return showToast('Chưa kết nối máy chủ, thử lại sau.', 'error');
    const end = Number(cmpEl('year').value), point = cmpEl('point').value;
    const years = [end - 2, end - 1, end];
    const prefix = 'luongtai_main_mua_';
    try {
      const snap = await fb.getDocs(fb.query(
        fb.collection(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports'),
        fb.where(fb.documentId(), '>=', `${prefix}${years[0]}-01-01`),
        fb.where(fb.documentId(), '<=', `${prefix}${end}-12-31`)));
      if (no !== cmpNo || cmpEl('mode').value !== 'years') return;
      const sums = years.map(() => Array(12).fill(0));
      const has = years.map(() => false);
      snap.docs.forEach(d => {
        const [y, m] = d.id.slice(prefix.length).split('-').map(Number);
        const k = years.indexOf(y);
        if (k < 0) return;
        const values = d.data().values || {};
        (point === 'all' ? [0, 1, 2, 3, 4] : [Number(point)]).forEach(i => {
          ['dem', 'dem2', 'dem3', 'ngay', 'ngay2', 'ngay3'].forEach(r => {
            const raw = values[`${r}_${i}`];
            if (raw === undefined || raw === '') return;
            has[k] = true;
            sums[k][m - 1] += (Number(raw) || 0) / (point === 'all' ? 5 : 1);
          });
        });
      });
      const round1 = x => Math.round(x * 10) / 10;
      const colors = ['#94a3b8', '#f59e0b', '#0284c7'];
      upsertChart('mua', muaCanvas, {
        type: 'bar',
        data: {
          labels: Array.from({ length: 12 }, (_, i) => `T${i + 1}`),
          datasets: years.map((y, k) => ({
            label: has[k] ? `${y}: ${round1(sums[k].reduce((a, b) => a + b, 0))} mm` : `${y}: chưa có số liệu`,
            data: sums[k].map(round1),
            backgroundColor: colors[k]
          }))
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
      });
    } catch (e) {
      console.error(e);
      showToast('Không đọc được số liệu 3 năm. Kiểm tra mạng.', 'error');
    }
  };

  ['mode', 'point', 'year'].forEach(name => cmpEl(name)?.addEventListener('change', () => {
    const compare = cmpEl('mode').value === 'years';
    cmpEl('point').classList.toggle('hidden', !compare);
    cmpEl('year').classList.toggle('hidden', !compare);
    renderMuaChart();
  }));

  const renderMuaChart = () => {
    if (cmpEl('mode')?.value === 'years') return renderMuaCompare();
    const tbl = muaReportBox?.querySelector('table[data-r="table"]');
    const totalRow = tbl?.querySelector('tr:last-child');
    if (!muaCanvas || !totalRow) return;
    const headers = [...tbl.querySelectorAll('tr:first-child th')].slice(1, -1).map(th => th.textContent.trim());
    const values = [...totalRow.querySelectorAll('td')].slice(0, -1).map(td => Number(String(td.textContent).replace(/\./g, '').replace(',', '.')) || 0);
    if (!headers.length) return;

    upsertChart('mua', muaCanvas, {
      type: 'bar',
      data: {
        labels: headers,
        datasets: [{ label: 'Tổng lượng mưa (mm)', data: values, backgroundColor: '#0284c7' }]
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
    });
  };

  // =========================================================================
  // So sánh 3 năm cho biểu đồ giờ bơm, điện đầu mối, điện cục bộ
  // =========================================================================
  const toNum = text => {
    let t = String(text ?? '').trim();
    if (t.includes(',') || /^[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    return Number(t) || 0;
  };
  const addCompare = (canvas, { items, prefix, sep, read }) => {
    if (!canvas) return;
    const card = canvas.closest('section'), mainBox = canvas.parentElement;
    const year = new Date().getFullYear();
    const cls = 'px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white';
    const bar = document.createElement('div');
    bar.className = 'flex flex-wrap gap-2 mb-2';
    bar.innerHTML = `<select class="${cls}"><option value="now">Đang xem</option><option value="years">So sánh 3 năm</option></select>
      <select class="${cls} hidden">${items.map((n, i) => `<option value="${i}">${n}</option>`).join('')}</select>
      <select class="${cls} hidden">${Array.from({ length: year - 2019 }, (_, k) => year - k).map(y => `<option value="${y}">${y - 2} – ${y}</option>`).join('')}</select>`;
    const box = document.createElement('div');
    box.className = 'relative h-64 sm:h-72 hidden';
    box.innerHTML = '<canvas></canvas>';
    card.insertBefore(bar, mainBox);
    card.appendChild(box);
    const [mode, item, range] = bar.children;
    let chart = null, no = 0;
    const draw = async () => {
      const compare = mode.value === 'years', mine = ++no;
      [item, range, box].forEach(el => el.classList.toggle('hidden', !compare));
      mainBox.classList.toggle('hidden', compare);
      if (!compare) return;
      if (chart) { chart.destroy(); chart = null; }
      if (!fb) return showToast('Chưa kết nối máy chủ, thử lại sau.', 'error');
      const end = Number(range.value), years = [end - 2, end - 1, end];
      try {
        const snap = await fb.getDocs(fb.query(
          fb.collection(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports'),
          fb.where(fb.documentId(), '>=', `${prefix}${years[0]}`),
          fb.where(fb.documentId(), '<=', `${prefix}${end}\uf8ff`)));
        if (mine !== no) return;
        const sums = years.map(() => Array(12).fill(0)), has = years.map(() => false);
        snap.docs.forEach(d => {
          const [y, m] = d.id.slice(prefix.length).split(sep).map(Number);
          const k = years.indexOf(y);
          if (k < 0 || !(m >= 1 && m <= 12)) return;
          const value = read(d.data(), Number(item.value));
          if (value) { sums[k][m - 1] += value; has[k] = true; }
        });
        const round1 = x => Math.round(x * 10) / 10;
        chart = new Chart(box.firstElementChild, {
          type: 'bar',
          data: {
            labels: Array.from({ length: 12 }, (_, i) => `T${i + 1}`),
            datasets: years.map((y, k) => ({
              label: has[k] ? `${y}: ${round1(sums[k].reduce((a, b) => a + b, 0)).toLocaleString('vi-VN')}` : `${y}: chưa có số liệu`,
              data: sums[k].map(round1),
              backgroundColor: ['#94a3b8', '#f59e0b', '#0284c7'][k]
            }))
          },
          options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
        });
      } catch (e) {
        console.error(e);
        showToast('Không đọc được số liệu 3 năm. Kiểm tra mạng.', 'error');
      }
    };
    [mode, item, range].forEach(el => el.addEventListener('change', draw));
  };

  // Giờ bơm, giờ máy trạm đầu mối (lưu theo ngày)
  const GIO_NAMES = ['Nhất Trai', 'Kênh Vàng 1', 'Kênh Vàng 2', 'Kênh Vàng 3', 'Ấp Dừa', 'Minh Tân', 'Văn Thai', 'Ngọc Quan', 'Ngọc Trì', 'Văn Dương'];
  const gioTypes = ['Giờ bơm', 'Giờ máy'];
  const gioItems = gioTypes.flatMap(t => ['Tất cả trạm', ...GIO_NAMES].map(n => `${t} – ${n}`));
  addCompare(sldHoursCanvas, {
    items: gioItems, prefix: 'luongtai_main_gio_', sep: '-',
    read: (data, index) => {
      const size = GIO_NAMES.length + 1, machine = index >= size, station = (index % size) - 1;
      return Object.entries(data.values || {}).reduce((sum, [key, text]) => {
        const col = Number(key.split('_')[1]);
        const m = String(text).replace(/\s/g, '').replace(/,/g, '.').match(/^(\d{1,2}(?:\.\d+)?)-(\d{1,2}(?:\.\d+)?)=(\d{1,2})$/);
        if (!m || !key.startsWith('r') || (station >= 0 && col !== station)) return sum;
        return sum + (Number(m[2]) - Number(m[1])) * (machine ? Number(m[3]) : 1);
      }, 0);
    }
  });

  // Sản lượng điện trạm đầu mối (lưu theo tháng)
  const SLD_NAMES = ['Minh Tân', 'Kênh Vàng I', 'Ngọc Quan', 'Ấp Dừa', 'Ngọc Trì', 'Văn Thai', 'Kênh Vàng II', 'Kênh Vàng III', 'Nhất Trai', 'Văn Dương'];
  addCompare(sldKwhCanvas, {
    items: ['Tất cả trạm (kWh)', ...SLD_NAMES], prefix: 'luongtai_main_sld_', sep: '-',
    read: (data, index) => Object.entries(data.values || {}).reduce((sum, [key, text]) => {
      const m = key.match(/^[CDEG](\d+)$/);
      if (!m || (index && Number(m[1]) !== index - 1)) return sum;
      return sum + String(text).replace(/\s|^=/g, '').split('+').reduce((a, b) => a + toNum(b), 0);
    }, 0)
  });

  // Điện trạm cục bộ (lưu theo tháng, mã dạng năm_tháng)
  const clusters = Object.entries(CLUSTER_GROUPS).filter(([key]) => key !== 'ALL').map(([, c]) => c);
  addCompare(dienCanvas, {
    items: ['Toàn xí nghiệp (kWh)', ...clusters.map(c => c.label)], prefix: 'luongtai_main_', sep: '_',
    read: (data, index) => (data.stations || [])
      .filter(st => !index || clusters[index - 1].groups.includes(st.group))
      .reduce((sum, st) => sum + (parseFloat(st.bt) || 0) + (parseFloat(st.cd) || 0) + (parseFloat(st.td) || 0), 0)
  });

  const syncAllCharts = () => {
    renderDienChart();
    renderSldCharts();
    renderMuaChart();
  };
  window.syncAllCharts = syncAllCharts;

  ['filter-search', 'filter-commune', 'header-cluster-select', 'cfg-month', 'cfg-year'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', syncAllCharts);
    document.getElementById(id)?.addEventListener('input', syncAllCharts);
  });

  sldView?.addEventListener('input', renderSldCharts);
  const sldReportOut = sldView?.querySelector('[data-q="out"]');
  if (sldReportOut) {
    new MutationObserver(renderSldCharts).observe(sldReportOut, { childList: true, subtree: true });
  }
  const gioReportOut = gioView?.querySelector('[data-p="out"]');
  if (gioReportOut) {
    new MutationObserver(renderSldCharts).observe(gioReportOut, { childList: true, subtree: true });
  }
  if (muaReportBox) {
    new MutationObserver(renderMuaChart).observe(muaReportBox, { childList: true, subtree: true });
  }

  document.querySelectorAll('body > nav button').forEach(btn => {
    btn.addEventListener('click', () => setTimeout(syncAllCharts, 50));
  });

  setTimeout(syncAllCharts, 700);
});
