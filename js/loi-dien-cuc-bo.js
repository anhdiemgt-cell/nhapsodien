    // =========================================================================
    // 1. HẰNG SỐ ĐƠN GIÁ (CÓ THỂ THAY ĐỔI & LƯU LOCALSTORAGE)
    // =========================================================================
    const DEFAULT_PRICE_BT = 1987;
    const DEFAULT_PRICE_CD = 3640;
    const DEFAULT_PRICE_TD = 1300;
    const DEFAULT_VAT_PERCENT = 8;

    let PRICE_BT = DEFAULT_PRICE_BT;
    let PRICE_CD = DEFAULT_PRICE_CD;
    let PRICE_TD = DEFAULT_PRICE_TD;
    let VAT_ENABLED = true;
    let VAT_PERCENT = DEFAULT_VAT_PERCENT;
    let VAT_RATE = 1 + (VAT_PERCENT / 100);

    const STORAGE_KEY_DATA = 'dien_tbcb_luongtai_data_v2';
    const STORAGE_KEY_CFG = 'dien_tbcb_luongtai_cfg_v1';
    const STORAGE_KEY_PRICES = 'dien_tbcb_luongtai_prices_v1';
    const STORAGE_KEY_CLOUD = 'dien_tbcb_luongtai_cloud_v1';
    const STORAGE_KEY_LOGS = 'dien_tbcb_luongtai_logs_v1';
    const STORAGE_KEY_TEMPLATES = 'dien_tbcb_luongtai_templates_v1';
    const STORAGE_KEY_MONTHLY_PREFIX = 'dien_tbcb_luongtai_month_';

    const getPeriodKey = () => {
      const m = String(document.getElementById('cfg-month')?.value || '10').padStart(2, '0');
      const y = String(document.getElementById('cfg-year')?.value || '2026');
      return `${y}_${m}`;
    };

    const getPeriodStorageKey = (periodKey = getPeriodKey()) => `${STORAGE_KEY_MONTHLY_PREFIX}${periodKey}`;


    // Đưa lựa chọn tháng/năm ra ngay thẻ Bảng Tổng hợp sử dụng điện.
    // Giữ các trường cấu hình nội bộ trong DOM để không ảnh hưởng chức năng xuất báo cáo.
    const movePeriodSelectorsToTable = () => {
      const settings = document.querySelector('main > section');
      const month = document.getElementById('cfg-month');
      const year = document.getElementById('cfg-year');
      const toolbar = document.querySelector('#filter-search')?.parentElement?.parentElement;
      if (!settings || !month || !year || !toolbar || document.getElementById('table-period-selectors')) return;
      const monthField = month.closest('div');
      const yearField = year.closest('div');
      const controls = document.createElement('div');
      controls.id = 'table-period-selectors';
      controls.className = 'flex flex-wrap items-center gap-2';
      controls.innerHTML = '<span class="text-xs font-bold text-slate-600">Xem dữ liệu:</span>';
      [monthField, yearField].forEach((field, index) => {
        if (!field) return;
        field.className = 'flex items-center gap-1';
        const label = field.querySelector('label');
        if (label) label.className = 'text-xs font-semibold text-slate-600 whitespace-nowrap';
        const select = field.querySelector('select, input');
        if (select) select.className = 'px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold focus:ring-2 focus:ring-brand-500 outline-none';
        controls.appendChild(field);
      });
      toolbar.insertBefore(controls, toolbar.firstChild);
      settings.classList.add('hidden');
    };
    movePeriodSelectorsToTable();

    const updateTableHeading = () => {
      const el = document.getElementById('table-heading-title');
      if (!el) return;
      const m = String(document.getElementById('cfg-month')?.value || '10').padStart(2, '0');
      const y = String(document.getElementById('cfg-year')?.value || '2026');
      const cLabel = (CLUSTER_GROUPS[activeCluster] && CLUSTER_GROUPS[activeCluster].label) || '15 xã / khu vực';
      el.textContent = `Bảng Tổng hợp sử dụng điện (${cLabel}) - Tháng ${m}/${y}`;
    };

    const createEmptyStationsTemplate = () => {
      // Tạo danh sách trạm bơm giữ nguyên cấu trúc 15 xã nhưng chỉ số điện về 0 cho tháng mới
      const base = (stations && stations.length > 0) ? stations : DEFAULT_DATA;
      return base.map(s => ({
        ...s,
        bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, hours: 0, note: ''
      }));
    };

    const loadDataForCurrentPeriod = (showNotify = false) => {
      const periodKey = getPeriodKey();
      const m = String(document.getElementById('cfg-month')?.value || '10').padStart(2, '0');
      const y = String(document.getElementById('cfg-year')?.value || '2026');
      try {
        const savedMonth = localStorage.getItem(getPeriodStorageKey(periodKey));
        if (savedMonth) {
          const parsed = JSON.parse(savedMonth);
          if (Array.isArray(parsed) && parsed.length > 0) {
            stations = parsed;
          } else {
            stations = periodKey === '2026_10' ? JSON.parse(JSON.stringify(DEFAULT_DATA)) : createEmptyStationsTemplate();
          }
        } else {
          // Chưa có dữ liệu riêng cho tháng này
          if (periodKey === '2026_10') {
            const legacy = localStorage.getItem(STORAGE_KEY_DATA);
            stations = legacy ? JSON.parse(legacy) : JSON.parse(JSON.stringify(DEFAULT_DATA));
          } else {
            stations = createEmptyStationsTemplate();
          }
          localStorage.setItem(getPeriodStorageKey(periodKey), JSON.stringify(stations));
        }
      } catch (e) {
        console.error('Lỗi đọc dữ liệu theo tháng:', e);
        stations = JSON.parse(JSON.stringify(DEFAULT_DATA));
      }
      updateTableHeading();
      populateSelects();
      renderTable();
      resetForm();
      if (showNotify) {
        showToast(`Đã chuyển sang bảng dữ liệu Tháng ${m}/${y}`, 'info');
      }
    };
    let customTemplates = [];
    let activeCustomTemplate = null;

    const hexFromArgb = (rgb) => {
      if (!rgb || typeof rgb !== 'string') return '';
      const clean = rgb.replace(/^#/, '');
      if (clean.length === 8) return '#' + clean.slice(2);
      if (clean.length === 6) return '#' + clean;
      return '';
    };

    const escapeHtml = (str) => String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const renderCustomTemplateView = (tpl) => {
      const defaultWrap = document.getElementById('default-table-wrapper');
      const customView = document.getElementById('custom-template-view');
      const banner = document.getElementById('custom-template-banner');
      const bannerName = document.getElementById('custom-template-banner-name');
      const headingEl = document.getElementById('table-heading-title');
      if (!defaultWrap || !customView || !banner) return;

      activeCustomTemplate = tpl;
      if (!tpl || !tpl.sheetSnapshot) {
        defaultWrap.classList.remove('hidden');
        customView.classList.add('hidden');
        customView.innerHTML = '';
        banner.classList.add('hidden');
        updateTableHeading();
        return;
      }

      const snap = tpl.sheetSnapshot;
      const rows = snap.rows || [];
      const merges = snap.merges || [];
      const styles = snap.styles || {};
      const formulas = snap.formulas || {};
      const colWidths = snap.colWidths || [];

      const maxCols = Math.max(
        rows.reduce((m, r) => Math.max(m, r.length), 0),
        colWidths.length,
        1
      );

      // Build merge lookup maps
      const spanMap = {};
      const skipMap = {};
      merges.forEach(mg => {
        const key = `${mg.s.r}_${mg.s.c}`;
        spanMap[key] = {
          rowspan: mg.e.r - mg.s.r + 1,
          colspan: mg.e.c - mg.s.c + 1
        };
        for (let r = mg.s.r; r <= mg.e.r; r++) {
          for (let c = mg.s.c; c <= mg.e.c; c++) {
            if (r === mg.s.r && c === mg.s.c) continue;
            skipMap[`${r}_${c}`] = true;
          }
        }
      });

      let tableHtml = `<table class="w-full border-collapse text-xs" style="table-layout:auto; min-width:900px;">`;
      if (colWidths.length > 0) {
        tableHtml += '<colgroup>';
        for (let c = 0; c < maxCols; c++) {
          const w = colWidths[c] ? `style="min-width:${Math.max(48, colWidths[c])}px"` : '';
          tableHtml += `<col ${w} />`;
        }
        tableHtml += '</colgroup>';
      }
      tableHtml += '<tbody>';
      for (let r = 0; r < rows.length; r++) {
        tableHtml += '<tr>';
        for (let c = 0; c < maxCols; c++) {
          const key = `${r}_${c}`;
          if (skipMap[key]) continue;
          const sp = spanMap[key];
          const attrs = [];
          if (sp && sp.rowspan > 1) attrs.push(`rowspan="${sp.rowspan}"`);
          if (sp && sp.colspan > 1) attrs.push(`colspan="${sp.colspan}"`);

          const st = styles[key] || {};
          const cssParts = ['border:1px solid #cbd5e1', 'padding:4px 6px', 'vertical-align:middle'];
          if (st.bold) cssParts.push('font-weight:700');
          if (st.italic) cssParts.push('font-style:italic');
          if (st.color) cssParts.push(`color:${st.color}`);
          if (st.bg) cssParts.push(`background-color:${st.bg}`);
          if (st.align) cssParts.push(`text-align:${st.align}`);
          if (st.sz) cssParts.push(`font-size:${Math.max(10, Math.min(18, st.sz))}px`);

          const rawVal = (rows[r] && rows[r][c] !== undefined) ? rows[r][c] : '';
          const formulaTitle = formulas[key] ? ` title="Công thức: =${escapeHtml(formulas[key])}"` : '';
          const formulaBadge = formulas[key] ? `<span class="inline-block ml-1 text-[9px] text-indigo-600 font-mono" title="=${escapeHtml(formulas[key])}">ƒx</span>` : '';

          let displayVal = rawVal;
          if (typeof rawVal === 'number') {
            displayVal = rawVal.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
          } else {
            displayVal = escapeHtml(rawVal);
          }

          tableHtml += `<td ${attrs.join(' ')} style="${cssParts.join(';')}"${formulaTitle}>${displayVal}${formulaBadge}</td>`;
        }
        tableHtml += '</tr>';
      }
      tableHtml += '</tbody></table>';

      customView.innerHTML = tableHtml;
      customView.classList.remove('hidden');
      defaultWrap.classList.add('hidden');
      banner.classList.remove('hidden');
      if (bannerName) bannerName.textContent = tpl.name || 'Mẫu mới';
      if (headingEl) headingEl.textContent = `Bảng Tổng hợp sử dụng điện - ${tpl.name || 'Mẫu mới'}`;
      lucide.createIcons();
    };

    const PIN_ROLES = {
      xinghiep: { role: 'admin', label: 'Admin (Xí nghiệp)', cluster: 'ALL', actor: 'Admin Xí nghiệp' },
      ngocquan: { role: 'guest', label: 'Khách - Cụm Ngọc Quan', cluster: 'NGOC_QUAN', actor: 'Cụm Ngọc Quan' },
      thua: { role: 'guest', label: 'Khách - Cụm Thứa', cluster: 'THUA', actor: 'Cụm Thứa' },
      vanduong: { role: 'guest', label: 'Khách - Cụm Văn Dương', cluster: 'VAN_DUONG', actor: 'Cụm Văn Dương' },
      minhtan: { role: 'guest', label: 'Khách - Cụm Minh Tân', cluster: 'MINH_TAN', actor: 'Cụm Minh Tân' },
      kenhvang: { role: 'guest', label: 'Khách - Cụm Kênh Vàng', cluster: 'KENH_VANG', actor: 'Cụm Kênh Vàng' },
      nhattrai: { role: 'guest', label: 'Trạm Nhất Trai', cluster: 'MINH_TAN', actor: 'Trạm Nhất Trai' },
      tonghop: { role: 'guest', label: 'Tổng hợp', cluster: 'ALL', actor: 'Tổng hợp' }
    };

    let cloudState = {
      roomId: 'luongtai_main',
      pin: '',
      role: 'none', // 'none' | 'guest' | 'admin'
      cluster: 'ALL',
      inputVisible: false,
      actor: 'Chưa xác thực',
      canEdit: false,
      periodLocked: false,
      firebaseConfigJson: '',
      connected: false,
      lastSyncAt: null
    };

    const getAllowedGroupsForCurrentUser = () => {
      if (cloudState.role === 'admin' || cloudState.cluster === 'ALL') return GROUP_ORDER;
      const cfg = CLUSTER_GROUPS[cloudState.cluster];
      return (cfg && Array.isArray(cfg.groups)) ? cfg.groups : [];
    };

    const canManageGroup = (groupName) => {
      if (cloudState.role === 'admin') return true;
      if (cloudState.role !== 'guest') return false;
      const allowed = getAllowedGroupsForCurrentUser();
      return allowed.includes(groupName);
    };
    let auditLogs = [];
    let cloudUnsubscribe = null;
    let isApplyingRemoteUpdate = false;

    const DEFAULT_DATA = [
      { id: "1", group: "I. Xã Lâm Thao", stt: "1", name: "Ngọc Khám", makh: "PA22080800099077", makhNew: "", bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, note: "", hours: 0 },
      { id: "2", group: "I. Xã Lâm Thao", stt: "2", name: "Kim Thao 1", makh: "PA22080800099075", makhNew: "", bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, note: "", hours: 0 },
      { id: "3", group: "I. Xã Lâm Thao", stt: "3", name: "Kim Thao 2", makh: "PA22080800099076", makhNew: "", bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, note: "", hours: 0 },
      { id: "4", group: "II. Xã Bình Định", stt: "4", name: "Tỉnh Ngô 1", makh: "PA22080800099074", makhNew: "", bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, note: "", hours: 0 },
      { id: "5", group: "II. Xã Bình Định", stt: "5", name: "Quảng Cầu 1", makh: "PA22080800099073", makhNew: "", bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, note: "", hours: 0 },
      { id: "6", group: "II. Xã Bình Định", stt: "6", name: "Quảng Cầu 2", makh: "PA22080800099069", makhNew: "", bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, note: "", hours: 0 },
      { id: "7", group: "II. Xã Bình Định", stt: "", name: "Quảng Cầu 2 (mã phụ)", makh: "PA22080800099071", makhNew: "", bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, note: "", hours: 0 },
      { id: "8", group: "II. Xã Bình Định", stt: "7", name: "Ngọc Trì 1", makh: "PA22080800099072", makhNew: "", bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, note: "", hours: 0 },
      { id: "9", group: "II. Xã Bình Định", stt: "8", name: "Ngọc Trì 2", makh: "PA22080800099070", makhNew: "", bt: 0, cd: 0, td: 0, as: 0, slvc: 0, cspk: 0, note: "", hours: 0 },
      { id: "10", group: "III. Xã Quảng Phú", stt: "9", name: "Quảng Nạp", makh: "PA22080800099083", makhNew: "PA22080800099083", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "11", group: "III. Xã Quảng Phú", stt: "10", name: "Thanh Gia", makh: "PA22080800099085", makhNew: "PA22080800099085", bt: 1.0, cd: 0.0, td: 1.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "12", group: "III. Xã Quảng Phú", stt: "11", name: "Tuyên Bá", makh: "PA22080800099084", makhNew: "PA22080800099084", bt: 840.0, cd: 270.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "13", group: "III. Xã Quảng Phú", stt: "12", name: "Phú Thọ 1", makh: "PA22080800099079", makhNew: "PA22080800099079", bt: 2240.0, cd: 1000.0, td: 840.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "14", group: "III. Xã Quảng Phú", stt: "13", name: "Phú Thọ 2", makh: "PA22080800099080", makhNew: "PA22080800099080", bt: 747.0, cd: 200.0, td: 187.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "15", group: "III. Xã Quảng Phú", stt: "14", name: "Lĩnh Mai", makh: "PA22080800099078", makhNew: "PA22080800099078", bt: 250.0, cd: 50.0, td: 100.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "16", group: "III. Xã Quảng Phú", stt: "15", name: "Quảng Bố 1", makh: "PA22080800099082", makhNew: "PA22080800099082", bt: 360.0, cd: 60.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "17", group: "III. Xã Quảng Phú", stt: "16", name: "Quảng Bố 2", makh: "PA22080800099081", makhNew: "PA22080800099081", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "18", group: "IV. Xã Phú Lương", stt: "17", name: "Phú Lương 2", makh: "PA22080800099095", makhNew: "PA22080800099095", bt: 420.0, cd: 120.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "19", group: "IV. Xã Phú Lương", stt: "18", name: "Lường Xá", makh: "PA22080800099028", makhNew: "PA22080800099028", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "20", group: "IV. Xã Phú Lương", stt: "19", name: "Thọ Ninh", makh: "PA22080800099029", makhNew: "PA22080800099029", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "21", group: "V. Xã Phú Hòa", stt: "20", name: "Văn Ngoài 1", makh: "PA22080800099021", makhNew: "PA22080822863", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "22", group: "V. Xã Phú Hòa", stt: "21", name: "Văn Ngoài 2", makh: "PA22080800099022", makhNew: "PA22080871993", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "23", group: "V. Xã Phú Hòa", stt: "22", name: "Phương Xá", makh: "PA22080800099092", makhNew: "PA22080909961", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "24", group: "V. Xã Phú Hòa", stt: "", name: "Phương Xá (mã phụ)", makh: "PA22080800099019", makhNew: "PA22080908142", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "25", group: "V. Xã Phú Hòa", stt: "23", name: "Văn Trong 2", makh: "PA22080800099024", makhNew: "PA22080822792", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "26", group: "V. Xã Phú Hòa", stt: "24", name: "Văn Trong 1 (TB di động)", makh: "PA22080800099025", makhNew: "PA22080822796", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "27", group: "V. Xã Phú Hòa", stt: "", name: "Văn Trong 1 (TB di động) (mã phụ)", makh: "PA22080800099023", makhNew: "PA22080822788", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "28", group: "V. Xã Phú Hòa", stt: "", name: "Văn Trong 1 (TB di động) (mã phụ)", makh: "PA22080800099017", makhNew: "PA22080903390", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "29", group: "V. Xã Phú Hòa", stt: "25", name: "Phú Dưới", makh: "PA22080800099100", makhNew: "PA22080921401", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "30", group: "V. Xã Phú Hòa", stt: "", name: "Phú Dưới (mã phụ)", makh: "PA22080800099016", makhNew: "PA22080903128", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "31", group: "V. Xã Phú Hòa", stt: "26", name: "Phú Trên (TB di động)", makh: "PA22080800099101", makhNew: "PA22080907853", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "32", group: "V. Xã Phú Hòa", stt: "", name: "Phú Trên (TB di động) (mã phụ)", makh: "PA22080907854", makhNew: "", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "33", group: "V. Xã Phú Hòa", stt: "", name: "Phú Trên (TB di động) (mã phụ)", makh: "PA22080903924", makhNew: "", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "34", group: "V. Xã Phú Hòa", stt: "", name: "Phú Trên (TB di động) (mã phụ)", makh: "PA22080800099018", makhNew: "PA22080907854", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "35", group: "V. Xã Phú Hòa", stt: "27", name: "Duyện Dương (TB di động)", makh: "PA22080800099010", makhNew: "PA22080823318", bt: 60.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "36", group: "V. Xã Phú Hòa", stt: "", name: "Duyện Dương (TB di động) (mã phụ)", makh: "PA22080800099009", makhNew: "PA22080823315", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "37", group: "V. Xã Phú Hòa", stt: "", name: "Duyện Dương (TB di động) (mã phụ)", makh: "PA22080800099007", makhNew: "PA22080823321", bt: 2.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "38", group: "V. Xã Phú Hòa", stt: "", name: "Duyện Dương (TB di động) (mã phụ)", makh: "PA22080800099008", makhNew: "PA22080905165", bt: 110.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "39", group: "V. Xã Phú Hòa", stt: "28", name: "Mỹ Duệ", makh: "PA22080800099012", makhNew: "PA22080823099", bt: 515.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "40", group: "V. Xã Phú Hòa", stt: "29", name: "Phương Mới (TB di động)", makh: "PA22080800099014", makhNew: "PA22080871713", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "41", group: "V. Xã Phú Hòa", stt: "30", name: "Tĩnh Xá 1", makh: "PA22080800099090", makhNew: "PA22080800062", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "42", group: "V. Xã Phú Hòa", stt: "31", name: "Tĩnh Xá 2", makh: "PA22080800099091", makhNew: "PA22080907366", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "43", group: "V. Xã Phú Hòa", stt: "32", name: "Phương Thanh (TB di động)", makh: "PA22080800099015", makhNew: "PA22080903189", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "44", group: "V. Xã Phú Hòa", stt: "33", name: "Hương Chi", makh: "PA22080800099011", makhNew: "PA22080821018", bt: 498.0, cd: 113.0, td: 2.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "45", group: "V. Xã Phú Hòa", stt: "34", name: "Tỳ Điện", makh: "PA22080821077", makhNew: "", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "46", group: "V. Xã Phú Hòa", stt: "", name: "Tỳ Điện (mã phụ)", makh: "PA22080800099020", makhNew: "PA22080821077", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "47", group: "V. Xã Phú Hòa", stt: "35", name: "Ngọc Thượng", makh: "PA22080800099013", makhNew: "PA22080800205", bt: 800.0, cd: 80.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "48", group: "V. Xã Phú Hòa", stt: "36", name: "Bà Khê 1", makh: "PA22080800099006", makhNew: "PA22080871811", bt: 557.0, cd: 224.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "49", group: "V. Xã Phú Hòa", stt: "37", name: "Bà Khê 2", makh: "PA22080800099005", makhNew: "PA22080821457", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "50", group: "VI. TT Thứa", stt: "38", name: "Lâm Sản", makh: "PA22080800099097", makhNew: "PA22080921332", bt: 640.0, cd: 160.0, td: 240.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "51", group: "VI. TT Thứa", stt: "39", name: "Táo Đôi", makh: "PA22080800099001", makhNew: "PA22080800099", bt: 50.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "52", group: "VI. TT Thứa", stt: "40", name: "Đồng Lường Kim Đào", makh: "PA22080800099066", makhNew: "PA22080910018", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "53", group: "VI. TT Thứa", stt: "41", name: "Đạo Sử 1", makh: "PA22080800099064", makhNew: "PA22080817250", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "54", group: "VI. TT Thứa", stt: "42", name: "Đạo Sử 2", makh: "PA22080800099065", makhNew: "PA22080916788", bt: 26.0, cd: 29.0, td: 1.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "55", group: "VI. TT Thứa", stt: "43", name: "Đông Hương", makh: "PA22080800099063", makhNew: "PA22080818018", bt: 1482.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "56", group: "VI. TT Thứa", stt: "44", name: "Phượng Trì 1", makh: "PA22080800099062", makhNew: "PA22080815031", bt: 249.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "57", group: "VI. TT Thứa", stt: "45", name: "Phượng Trì 2", makh: "PA22080800099061", makhNew: "PA22080906105", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "58", group: "VI. TT Thứa", stt: "46", name: "Bùi", makh: "PA22080800099051", makhNew: "PA22080820050", bt: 640.0, cd: 255.0, td: 5.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "59", group: "VI. TT Thứa", stt: "", name: "Bùi (mã phụ)", makh: "PA22080800099052", makhNew: "PA22080872545", bt: 457.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "60", group: "VI. TT Thứa", stt: "", name: "Bùi (mã phụ)", makh: "PA22080800099053", makhNew: "PA22080871994", bt: 518.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "61", group: "VI. TT Thứa", stt: "", name: "Bùi (mã phụ)", makh: "PA22080800099055", makhNew: "PA22080872007", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "62", group: "VI. TT Thứa", stt: "", name: "Bùi (mã phụ)", makh: "PA22080800099057", makhNew: "PA22080872008", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "63", group: "VI. TT Thứa", stt: "47", name: "Giàng", makh: "PA22080800099056", makhNew: "PA22080820058", bt: 414.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "64", group: "VI. TT Thứa", stt: "", name: "Giàng (mã phụ)", makh: "PA22080800099054", makhNew: "PA22080904042", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "65", group: "VI. TT Thứa", stt: "48", name: "Phượng Giáo 1", makh: "PA22080800099060", makhNew: "PA22080903419", bt: 63.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "66", group: "VI. TT Thứa", stt: "49", name: "Phượng Giáo 2 (TB di động)", makh: "PA22080800099059", makhNew: "PA22080906181", bt: 1.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "67", group: "VI. TT Thứa", stt: "", name: "Phượng Giáo 2 (TB di động) (mã phụ)", makh: "PA22080800099058", makhNew: "PA22080909118", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "68", group: "VII. Xã Tân Lãng", stt: "50", name: "Tử Nê 2", makh: "PA22080800099099", makhNew: "PA22080921400", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "69", group: "VII. Xã Tân Lãng", stt: "51", name: "Tử Nê 1", makh: "PA22080800099050", makhNew: "PA22080800219", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "70", group: "VII. Xã Tân Lãng", stt: "52", name: "Hương Giang", makh: "PA22080800099044", makhNew: "PA22080842542", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "71", group: "VII. Xã Tân Lãng", stt: "53", name: "Hữu Ái", makh: "PA22080800099047", makhNew: "PA22080843020", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "72", group: "VII. Xã Tân Lãng", stt: "54", name: "Ngọc Cục", makh: "PA22080800099045", makhNew: "PA22080843474", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "73", group: "VII. Xã Tân Lãng", stt: "55", name: "Tam Sơn", makh: "PA22080800099046", makhNew: "PA22080870405", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "74", group: "VII. Xã Tân Lãng", stt: "56", name: "Lạng Khê 1", makh: "PA22080800099048", makhNew: "PA22080843699", bt: 0.0, cd: 1.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "75", group: "VII. Xã Tân Lãng", stt: "57", name: "Lạng Khê 2", makh: "PA22080800099049", makhNew: "PA22080915562", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "76", group: "VIII. Xã Trừng Xá", stt: "58", name: "Trừng Xá 1", makh: "PA22080800099088", makhNew: "PA22080800063", bt: 510.0, cd: 270.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "77", group: "VIII. Xã Trừng Xá", stt: "59", name: "Trừng Xá 2", makh: "PA22080800099086", makhNew: "PA22080800065", bt: 120.0, cd: 60.0, td: 60.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "78", group: "VIII. Xã Trừng Xá", stt: "60", name: "Nhị Trai", makh: "PA22080800099087", makhNew: "PA22080903145", bt: 402.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "79", group: "IX. Xã Trung Chính", stt: "61", name: "Đồng Khởi 1 (Lai Tê)", makh: "PA22080800099039", makhNew: "PA22080800101", bt: 30.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "80", group: "IX. Xã Trung Chính", stt: "62", name: "Đồng Khởi 2 (Ấp ngoài)", makh: "PA22080800099038", makhNew: "PA22080800172", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "81", group: "IX. Xã Trung Chính", stt: "63", name: "Trình Khê", makh: "PA22080800099040", makhNew: "PA22080800104", bt: 150.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "82", group: "IX. Xã Trung Chính", stt: "64", name: "Tuần La 1", makh: "PA22080800099041", makhNew: "PA22080800189", bt: 2.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "83", group: "IX. Xã Trung Chính", stt: "65", name: "Tuần La 2", makh: "PA22080800099042", makhNew: "PA22080841377", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "84", group: "IX. Xã Trung Chính", stt: "66", name: "Trung Phú", makh: "PA22080800099094", makhNew: "PA22080921176", bt: 160.0, cd: 80.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "85", group: "X. Xã Minh Tân", stt: "67", name: "Nhất Trai", makh: "PA22080800099043", makhNew: "PA22080800210", bt: 900.0, cd: 150.0, td: 30.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "86", group: "XI. Xã An Thịnh", stt: "68", name: "An Trụ 1", makh: "PA22080800099033", makhNew: "PA22080836130", bt: 1868.0, cd: 481.0, td: 199.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "87", group: "XI. Xã An Thịnh", stt: "", name: "An Trụ 1 (mã phụ)", makh: "PA22080800099032", makhNew: "PA22080914785", bt: 1032.0, cd: 498.0, td: 379.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "88", group: "XI. Xã An Thịnh", stt: "69", name: "Cường Tráng 1", makh: "PA22080800099096", makhNew: "PA22080921280", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "89", group: "XI. Xã An Thịnh", stt: "70", name: "Cường Tráng 2", makh: "PA22080800099036", makhNew: "PA22080838008", bt: 210.0, cd: 0.0, td: 330.0, as: 0.0, slvc: 300.0, cspk: 31532.0, note: "", hours: 0.0 },
      { id: "90", group: "XI. Xã An Thịnh", stt: "71", name: "Cường Tráng 3", makh: "PA22080800099034", makhNew: "PA22080870676", bt: 108.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "91", group: "XI. Xã An Thịnh", stt: "72", name: "Thanh Lâm", makh: "PA22080800099037", makhNew: "PA22080915115", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "92", group: "XI. Xã An Thịnh", stt: "73", name: "Thanh Hà 1", makh: "PA22080800099031", makhNew: "PA22080800286", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "93", group: "XI. Xã An Thịnh", stt: "74", name: "Thanh Hà 2", makh: "PA22080872399", makhNew: "", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "94", group: "XI. Xã An Thịnh", stt: "75", name: "An Phú", makh: "PA22080800099030", makhNew: "PA22080870089", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "95", group: "XI. Xã An Thịnh", stt: "76", name: "Cáp Thủy", makh: "PA22080800099035", makhNew: "PA22080873118", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "96", group: "XII. Xã Lai Hạ", stt: "77", name: "Lai Hạ", makh: "PA22080800099098", makhNew: "PA22080921392", bt: 1840.0, cd: 320.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "97", group: "XII. Xã Lai Hạ", stt: "78", name: "Văn Phạm", makh: "PA22080800099004", makhNew: "PA22080824519", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "98", group: "XII. Xã Lai Hạ", stt: "79", name: "Thanh Khê", makh: "PA22080800099003", makhNew: "PA22080823668", bt: 51.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "99", group: "XII. Xã Lai Hạ", stt: "80", name: "Bồng Lai", makh: "PA22080800099002", makhNew: "PA22080800194", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "100", group: "XIII. Xã Mỹ Hương", stt: "81", name: "Mỹ Hương 1", makh: "PA22080800099026", makhNew: "PA22080800085", bt: 320.0, cd: 0.0, td: 440.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "101", group: "XIII. Xã Mỹ Hương", stt: "82", name: "Mỹ Hương 2", makh: "PA22080800099093", makhNew: "PA22080912145", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "102", group: "XIII. Xã Mỹ Hương", stt: "83", name: "Mỹ Hương 3", makh: "PA22080800099027", makhNew: "PA22080922118", bt: 720.0, cd: 60.0, td: 690.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "103", group: "XIII. Xã Mỹ Hương", stt: "84", name: "Mỹ Hương 4", makh: "PA22080800099089", makhNew: "PA22080913710", bt: 6.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "104", group: "XIV. Quỳnh Phú", stt: "85", name: "Đổng Lâm 1", makh: "PA22020200278009", makhNew: "PA22020200093", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "105", group: "XIV. Quỳnh Phú", stt: "86", name: "Đổng Lâm 2", makh: "PA22020200278006", makhNew: "PA22020270120", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "106", group: "XIV. Quỳnh Phú", stt: "87", name: "Phú Dư 1", makh: "PA22020200278008", makhNew: "PA22020200277", bt: 2160.0, cd: 330.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "107", group: "XIV. Quỳnh Phú", stt: "88", name: "Phú Dư 2", makh: "PA22020200278012", makhNew: "PA22020301548", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "108", group: "XIV. Quỳnh Phú", stt: "89", name: "Đỗ Xá", makh: "PA22020200278013", makhNew: "PA22020254422", bt: 0.0, cd: 0.0, td: 0.0, as: 0.0, slvc: 0.0, cspk: 0.0, note: "", hours: 0.0 },
      { id: "109", group: "XV. An Thịnh", stt: "90", name: "An Trụ 2", makh: "PA22020200278081", makhNew: "PA22020305483", bt: 870.0, cd: 0.0, td: 720.0, as: 0.0, slvc: 1710.0, cspk: 65327.0, note: "", hours: 0.0 },
    ];

    const GROUP_ORDER = [
      'I. Xã Lâm Thao', 'II. Xã Bình Định', 'III. Xã Quảng Phú', 'IV. Xã Phú Lương',
      'V. Xã Phú Hòa', 'VI. TT Thứa', 'VII. Xã Tân Lãng', 'VIII. Xã Trừng Xá',
      'IX. Xã Trung Chính', 'X. Xã Minh Tân', 'XI. Xã An Thịnh', 'XII. Xã Lai Hạ',
      'XIII. Xã Mỹ Hương', 'XIV. Quỳnh Phú', 'XV. An Thịnh'
    ];

    const CLUSTER_GROUPS = {
      ALL: { label: 'Xí nghiệp (Tất cả 15 xã / khu vực)', groups: GROUP_ORDER },
      NGOC_QUAN: { label: 'Cụm Ngọc Quan', groups: ['I. Xã Lâm Thao', 'II. Xã Bình Định', 'III. Xã Quảng Phú'] },
      THUA: { label: 'Cụm Thứa', groups: ['IV. Xã Phú Lương', 'VI. TT Thứa', 'XIV. Quỳnh Phú'] },
      VAN_DUONG: { label: 'Cụm Văn Dương', groups: ['V. Xã Phú Hòa', 'VII. Xã Tân Lãng'] },
      MINH_TAN: { label: 'Cụm Minh Tân', groups: ['IX. Xã Trung Chính', 'VIII. Xã Trừng Xá', 'X. Xã Minh Tân'] },
      KENH_VANG: { label: 'Cụm Kênh Vàng', groups: ['XI. Xã An Thịnh', 'XII. Xã Lai Hạ', 'XIII. Xã Mỹ Hương', 'XV. An Thịnh'] }
    };
    let activeCluster = 'ALL';

    // Trạng thái ứng dụng
    let stations = [];
    let currentEditingId = null;
    let confirmCallback = null;

    // =========================================================================
    // 2. HÀM TIỆN ÍCH & TÍNH TOÁN
    // =========================================================================
    const num = (v) => {
      const n = parseFloat(v);
      return isNaN(n) ? 0 : n;
    };

    const fmtNum = (n, decimals = 0) => {
      if (!n && n !== 0) return '0';
      return Number(n).toLocaleString('vi-VN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
    };

    const calcRow = (row) => {
      const bt = num(row.bt);
      const cd = num(row.cd);
      const td = num(row.td);
      const as = num(row.as);
      const slvc = num(row.slvc);
      const cspk = num(row.cspk);
      const hours = num(row.hours);

      const tongDB = bt + cd + td;
      const tongDBAS = tongDB + as;
      const tdPct = tongDB > 0 ? (td / tongDB) * 100 : 0;
      const tienDBAS = Math.round((bt * PRICE_BT + cd * PRICE_CD + td * PRICE_TD) * VAT_RATE);
      const tongTien = tienDBAS + cspk;
      const csbq = hours > 0 ? tongDBAS / hours : 0;

      return { bt, cd, td, as, slvc, cspk, hours, tongDB, tongDBAS, tdPct, tienDBAS, tongTien, csbq };
    };

    const showToast = (message, type = 'success') => {
      const container = document.getElementById('toast-container');
      const el = document.createElement('div');
      const colors = {
        success: 'bg-emerald-600 text-white border-emerald-700',
        error: 'bg-red-600 text-white border-red-700',
        info: 'bg-brand-700 text-white border-brand-800'
      };
      el.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all duration-300 translate-x-0 ${colors[type] || colors.info}`;
      el.innerHTML = `<i data-lucide="${type === 'success' ? 'check-circle-2' : type === 'error' ? 'alert-circle' : 'info'}" class="w-4 h-4 shrink-0"></i><span>${message}</span>`;
      container.appendChild(el);
      lucide.createIcons();
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateX(20px)';
        setTimeout(() => el.remove(), 300);
      }, 3000);
    };

    const openConfirm = (title, message, onOk) => {
      document.getElementById('confirm-title').textContent = title;
      document.getElementById('confirm-message').textContent = message;
      const modal = document.getElementById('confirm-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      confirmCallback = onOk;
    };

    const closeConfirm = () => {
      const modal = document.getElementById('confirm-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      confirmCallback = null;
    };

    // =========================================================================
    // 3. LƯU TRỮ LOCALSTORAGE
    // =========================================================================
    const loadData = () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_DATA);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            stations = parsed;
          } else {
            stations = JSON.parse(JSON.stringify(DEFAULT_DATA));
          }
        } else {
          stations = JSON.parse(JSON.stringify(DEFAULT_DATA));
        }

        const savedCfg = localStorage.getItem(STORAGE_KEY_CFG);
        if (savedCfg) {
          const cfg = JSON.parse(savedCfg);
          if (cfg.month) document.getElementById('cfg-month').value = cfg.month;
          if (cfg.year) document.getElementById('cfg-year').value = cfg.year;
          if (cfg.day) document.getElementById('cfg-day').value = cfg.day;
          if (cfg.creator) document.getElementById('cfg-creator').value = cfg.creator;
          if (cfg.director) document.getElementById('cfg-director').value = cfg.director;
        }
      } catch (e) {
        console.error('Lỗi đọc localStorage:', e);
        stations = JSON.parse(JSON.stringify(DEFAULT_DATA));
      }

      // Đọc cài đặt đơn giá điện
      try {
        const savedPrices = localStorage.getItem(STORAGE_KEY_PRICES);
        if (savedPrices) {
          const p = JSON.parse(savedPrices);
          PRICE_BT = num(p.bt) >= 0 ? num(p.bt) : DEFAULT_PRICE_BT;
          PRICE_CD = num(p.cd) >= 0 ? num(p.cd) : DEFAULT_PRICE_CD;
          PRICE_TD = num(p.td) >= 0 ? num(p.td) : DEFAULT_PRICE_TD;
          VAT_ENABLED = typeof p.vatEnabled === 'boolean' ? p.vatEnabled : true;
          VAT_PERCENT = num(p.vatPercent) >= 0 ? num(p.vatPercent) : DEFAULT_VAT_PERCENT;
        }
      } catch (e) {
        console.error('Lỗi đọc cài đặt giá điện:', e);
      }
      applyPriceVars();
    };

    const applyPriceVars = () => {
      VAT_RATE = VAT_ENABLED ? 1 + (VAT_PERCENT / 100) : 1;
      const vatLabel = VAT_ENABLED ? `VAT ${VAT_PERCENT}%` : 'Không tính VAT';
      const footerInfo = document.getElementById('footer-price-info');
      if (footerInfo) {
        footerInfo.textContent = `Đơn giá áp dụng: BT ${fmtNum(PRICE_BT)}đ | CD ${fmtNum(PRICE_CD)}đ | TD ${fmtNum(PRICE_TD)}đ | ${vatLabel}`;
      }
      const prevLabel = document.getElementById('prev-money-db-label');
      if (prevLabel) {
        prevLabel.textContent = `Tiền ĐB + AS (${vatLabel})`;
      }
    };

    const savePrices = () => {
      try {
        localStorage.setItem(STORAGE_KEY_PRICES, JSON.stringify({
          bt: PRICE_BT,
          cd: PRICE_CD,
          td: PRICE_TD,
          vatEnabled: VAT_ENABLED,
          vatPercent: VAT_PERCENT
        }));
      } catch (e) {
        console.error('Lỗi lưu cài đặt giá điện:', e);
      }
    };

    const saveData = () => {
      try {
        localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(stations));
        localStorage.setItem(getPeriodStorageKey(), JSON.stringify(stations));
      } catch (e) {
        console.error('Lỗi lưu dữ liệu trạm bơm:', e);
      }
      if (!isApplyingRemoteUpdate) {
        pushCloudSnapshot('Cập nhật danh sách/số liệu trạm bơm');
      }
    };

    const saveConfig = () => {
      try {
        const cfg = {
          month: document.getElementById('cfg-month').value,
          year: document.getElementById('cfg-year').value,
          day: document.getElementById('cfg-day').value,
          creator: document.getElementById('cfg-creator').value,
          director: document.getElementById('cfg-director').value,
        };
        localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(cfg));
      } catch (e) {
        console.error('Lỗi lưu cấu hình:', e);
      }
      if (!isApplyingRemoteUpdate) {
        pushCloudSnapshot('Cập nhật kỳ báo cáo');
      }
    };

    const loadCloudMeta = () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_CLOUD);
        if (raw) cloudState = { ...cloudState, ...JSON.parse(raw) };
        const rawLogs = localStorage.getItem(STORAGE_KEY_LOGS);
        if (rawLogs) auditLogs = JSON.parse(rawLogs);
      } catch (e) {
        console.error('Lỗi đọc cấu hình đồng bộ:', e);
      }
      updateRoleUI();
      renderAuditLogs();
    };

    const saveCloudMeta = () => {
      try {
        localStorage.setItem(STORAGE_KEY_CLOUD, JSON.stringify(cloudState));
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(auditLogs.slice(0, 50)));
      } catch (e) {
        console.error('Lỗi lưu cấu hình đồng bộ:', e);
      }
    };

    const appendAuditLog = (action) => {
      auditLogs.unshift({
        time: new Date().toLocaleString('vi-VN'),
        actor: cloudState.actor || 'Cán bộ trực',
        action
      });
      auditLogs = auditLogs.slice(0, 50);
      saveCloudMeta();
      renderAuditLogs();
    };

    const renderAuditLogs = () => {
      const el = document.getElementById('audit-log-list');
      if (!el) return;
      if (!auditLogs.length) {
        el.innerHTML = '<p class="text-slate-400">Chưa có ghi nhận thay đổi nào.</p>';
        return;
      }
      el.innerHTML = auditLogs.map(item => `
        <div class="flex items-start justify-between gap-2 py-1 border-b border-slate-200/70 last:border-b-0">
          <span class="text-slate-700"><strong class="text-brand-800">${item.actor}</strong>: ${item.action}</span>
          <span class="text-[11px] text-slate-400 shrink-0">${item.time}</span>
        </div>
      `).join('');
    };

    const canMutateData = (actionLabel = 'thao tác') => {
      if (cloudState.periodLocked && cloudState.role !== 'admin') {
        showToast(`Kỳ báo cáo đang bị khóa, không thể ${actionLabel}!`, 'error');
        return false;
      }
      if (!cloudState.canEdit || cloudState.role === 'none') {
        showToast(`Vui lòng đăng nhập tại "Đăng nhập & Chỉnh sửa" để ${actionLabel}.`, 'error');
        return false;
      }
      return true;
    };

    const updateRoleUI = () => {
      const roleLabel = document.getElementById('cloud-role-label');
      const statusBadge = document.getElementById('sync-status-badge');
      const guestPanel = document.getElementById('guest-pin-panel');
      const adminPanel = document.getElementById('admin-pin-panel');
      const inputSection = document.getElementById('input-section');
      const submitBtn = document.querySelector('#entry-form button[type="submit"]');
      const addBtn = document.getElementById('btn-open-add-customer');
      const clearBtn = document.getElementById('btn-clear-month');
      const priceBtn = document.getElementById('btn-open-price-settings');

      const isAuthenticated = cloudState.role === 'guest' || cloudState.role === 'admin';
      const lockedOrReadonly = !isAuthenticated || (cloudState.periodLocked && cloudState.role !== 'admin');

      if (inputSection) {
        const shouldShow = isAuthenticated && Boolean(cloudState.inputVisible);
        inputSection.classList.toggle('hidden', !shouldShow);
      }

      if (guestPanel) {
        guestPanel.classList.toggle('hidden', cloudState.role !== 'guest');
      }
      if (adminPanel) {
        adminPanel.classList.toggle('hidden', cloudState.role !== 'admin');
      }

      if (roleLabel) {
        if (cloudState.role === 'admin') {
          roleLabel.textContent = 'Admin (Xí nghiệp) - Đầy đủ quyền';
        } else if (cloudState.role === 'guest') {
          roleLabel.textContent = `Khách (${cloudState.actor}) - Quyền chỉnh sửa`;
        } else {
          roleLabel.textContent = 'Chưa đăng nhập (chỉ xem)';
        }
      }

      if (statusBadge) {
        const roleText = cloudState.role === 'admin' ? 'Admin' : (cloudState.role === 'guest' ? 'Khách' : 'Chỉ xem');
        const modeText = cloudState.connected ? `Realtime: ${cloudState.roomId}` : 'Cục bộ';
        statusBadge.innerHTML = `<i data-lucide="${isAuthenticated ? 'shield-check' : 'lock'}" class="w-3.5 h-3.5 ${isAuthenticated ? 'text-emerald-300' : 'text-amber-300'}"></i><span>${modeText} • ${roleText}</span>`;
      }

      [submitBtn, addBtn, clearBtn].forEach(btn => {
        if (!btn) return;
        btn.disabled = lockedOrReadonly;
        btn.classList.toggle('opacity-50', lockedOrReadonly);
        btn.classList.toggle('cursor-not-allowed', lockedOrReadonly);
      });

      // Menu quản trị: chỉ Admin mới thấy
      ['btn-open-add-customer', 'btn-open-price-settings', 'btn-open-templates', 'btn-quick-import'].forEach(id => {
        document.getElementById(id)?.classList.toggle('hidden', cloudState.role !== 'admin');
      });

      if (priceBtn) {
        const isAdmin = cloudState.role === 'admin';
        priceBtn.disabled = !isAdmin;
        priceBtn.classList.toggle('opacity-50', !isAdmin);
        priceBtn.classList.toggle('cursor-not-allowed', !isAdmin);
        priceBtn.title = isAdmin ? 'Cài đặt giá điện 3 giá & VAT' : 'Chỉ Admin (xinghiep) mới được cài đặt giá điện';
      }
      lucide.createIcons();
    };

    // Chỉ cảnh báo khi người dùng đã thực sự nhập/sửa số liệu (bỏ qua ô đăng nhập)
    let userEdited = false;
    ['input', 'change'].forEach(type => document.addEventListener(type, e => {
      if (!['cloud-email-input', 'cloud-pin-input'].includes(e.target.id)) userEdited = true;
    }, true));

    const pushCloudSnapshot = (actionLabel = 'Cập nhật dữ liệu') => {
      if (!fb || !fb.auth.currentUser || cloudState.role === 'none') return;
      if (cloudPeriodKey !== getPeriodKey()) return;
      if (!cloudReady) {
        if (userEdited) showToast('Chưa kết nối máy chủ, thay đổi CHƯA được đồng bộ.', 'error');
        return;
      }
      if (!cloudDocExists && cloudState.role !== 'admin') {
        showToast('Admin cần đăng nhập mở tháng này trước.', 'error');
        return;
      }
      cloudDocExists = true;
      appendAuditLog(actionLabel);
      const cfg = {
        month: document.getElementById('cfg-month').value,
        year: document.getElementById('cfg-year').value,
        day: document.getElementById('cfg-day').value,
        creator: document.getElementById('cfg-creator').value,
        director: document.getElementById('cfg-director').value,
      };
      const payload = {
        stations,
        config: cfg,
        prices: {
          bt: PRICE_BT,
          cd: PRICE_CD,
          td: PRICE_TD,
          vatEnabled: VAT_ENABLED,
          vatPercent: VAT_PERCENT
        },
        periodLocked: cloudState.periodLocked,
        logs: auditLogs.slice(0, 30),
        updatedBy: cloudState.actor || 'Cán bộ trực',
        updatedAt: new Date().toISOString()
      };
      fb.setDoc(window.__cloudDocRef, payload).catch(err => {
        console.error('Lỗi đẩy dữ liệu đám mây:', err);
        showToast('Không thể đồng bộ lên đám mây, dữ liệu vẫn lưu cục bộ.', 'error');
      });
    };

    const FIREBASE_CONFIG = {
      apiKey: "AIzaSyAHZQqsONvVN9aJjY5ABJ2rWUCztjo6nsE",
      authDomain: "dulieusodien.firebaseapp.com",
      projectId: "dulieusodien",
      storageBucket: "dulieusodien.firebasestorage.app",
      messagingSenderId: "521631609353",
      appId: "1:521631609353:web:d14be15582f70cb483fed8"
    };
    const EMAIL_DOMAIN = '@luongtai.xn';
    let fb = null;            // các hàm và đối tượng Firebase
    let cloudReady = false;   // đã nhận dữ liệu từ máy chủ cho tháng đang xem
    let cloudDocExists = false;
    let cloudPeriodKey = '';

    const applyUser = (user) => {
      const name = user && user.email && user.email.endsWith(EMAIL_DOMAIN) ? user.email.split('@')[0] : '';
      const roleCfg = PIN_ROLES[name === 'admin' ? 'xinghiep' : name];
      cloudState.role = roleCfg ? roleCfg.role : 'none';
      cloudState.cluster = roleCfg ? roleCfg.cluster : 'ALL';
      cloudState.canEdit = Boolean(roleCfg);
      cloudState.actor = roleCfg ? roleCfg.actor : 'Chưa xác thực';
      cloudState.inputVisible = Boolean(roleCfg) && roleCfg.role === 'admin';
      const sel = document.getElementById('header-cluster-select');
      if (roleCfg && sel) {
        activeCluster = roleCfg.cluster;
        sel.value = roleCfg.cluster;
        document.getElementById('filter-commune').value = 'ALL';
      }
      updateTableHeading();
      populateSelects();
      renderTable();
      updateRoleUI();
      initPeriodIfMissing();
    };

    // Tháng chưa có trên máy chủ: chỉ Admin được đưa dữ liệu của máy mình lên
    const initPeriodIfMissing = () => {
      if (cloudReady && !cloudDocExists && cloudState.role === 'admin') {
        pushCloudSnapshot('Khởi tạo dữ liệu tháng');
      }
    };

    const applyRemote = (remote) => {
      isApplyingRemoteUpdate = true;
      try {
        if (Array.isArray(remote.stations) && remote.stations.length > 0) {
          stations = remote.stations;
          localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(stations));
          localStorage.setItem(getPeriodStorageKey(), JSON.stringify(stations));
        }
        if (remote.config) {
          ['day', 'creator', 'director'].forEach(k => {
            if (remote.config[k]) document.getElementById('cfg-' + k).value = remote.config[k];
          });
        }
        if (remote.prices) {
          PRICE_BT = num(remote.prices.bt);
          PRICE_CD = num(remote.prices.cd);
          PRICE_TD = num(remote.prices.td);
          VAT_ENABLED = Boolean(remote.prices.vatEnabled);
          VAT_PERCENT = num(remote.prices.vatPercent);
          applyPriceVars();
          savePrices();
        }
        cloudState.periodLocked = Boolean(remote.periodLocked);
        const lockChk = document.getElementById('cloud-period-locked');
        if (lockChk) lockChk.checked = cloudState.periodLocked;
        if (Array.isArray(remote.logs)) {
          auditLogs = remote.logs;
          renderAuditLogs();
        }
        saveCloudMeta();
        populateSelects();
        renderTable();
        updateFormPreview();
        updateRoleUI();
      } finally {
        isApplyingRemoteUpdate = false;
      }
    };

    const subscribePeriod = () => {
      if (!fb) return;
      if (typeof cloudUnsubscribe === 'function') cloudUnsubscribe();
      cloudReady = false;
      cloudState.periodLocked = false;
      cloudPeriodKey = getPeriodKey();
      const docRef = fb.doc(fb.db, 'artifacts', 'luongtai_electric', 'public', 'data', 'reports', 'luongtai_main_' + cloudPeriodKey);
      window.__cloudDocRef = docRef;
      cloudUnsubscribe = fb.onSnapshot(docRef, { includeMetadataChanges: true }, (snap) => {
        if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
        cloudReady = true;
        cloudDocExists = snap.exists();
        cloudState.connected = true;
        if (cloudDocExists) applyRemote(snap.data());
        else { updateRoleUI(); initPeriodIfMissing(); }
      }, (err) => {
        console.error('Lỗi lắng nghe đám mây:', err);
        cloudState.connected = false;
        updateRoleUI();
        showToast('Không đọc được dữ liệu dùng chung. Kiểm tra Rules trên Firebase.', 'error');
      });
    };

    let cloudError = '';
    async function connectRealtimeCloud() {
      try {
        const base = new URL('./', document.baseURI).href;
        const [appM, fsM, authM] = await Promise.all([
          import(base + 'firebase-app.js'),
          import(base + 'firebase-firestore.js'),
          import(base + 'firebase-auth.js')
        ]);
        const app = appM.initializeApp(FIREBASE_CONFIG);
        fb = { ...fsM, ...authM, db: fsM.getFirestore(app), auth: authM.getAuth(app) };
        subscribePeriod();
        fb.onAuthStateChanged(fb.auth, applyUser);
      } catch (err) {
        console.error('Lỗi khởi tạo đám mây:', err);
        cloudError = String((err && (err.code || err.message)) || err);
        showToast('Không kết nối được máy chủ. Đang hiện số liệu lưu trên máy.', 'error');
      }
    }

    // =========================================================================
    // 4. RENDER DROPDOWNS & BẢNG DỮ LIỆU
    // =========================================================================
    const populateSelects = () => {
      const quickSel = document.getElementById('inp-quick-select');
      const filterCommune = document.getElementById('filter-commune');
      const addGroupSel = document.getElementById('add-group');

      // Đổ danh sách chọn nhanh Mã KH / Tên trạm bơm
      if (quickSel) {
        const prevSelected = currentEditingId || quickSel.value;
        quickSel.innerHTML = '<option value="">-- Tìm & chọn trạm bơm để nhập số liệu --</option>';

        const allowedGroups = getAllowedGroupsForCurrentUser();
        GROUP_ORDER.forEach(groupName => {
          if (!allowedGroups.includes(groupName)) return;
          const groupStations = stations.filter(s => s.group === groupName);
          if (groupStations.length === 0) return;

          const optGroup = document.createElement('optgroup');
          optGroup.label = groupName;
          groupStations.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = `${s.makh} - ${s.name}`;
            optGroup.appendChild(opt);
          });
          quickSel.appendChild(optGroup);
        });

        const knownGroups = new Set(GROUP_ORDER);
        const extraStations = stations.filter(s => !knownGroups.has(s.group));
        if (extraStations.length > 0) {
          const optGroup = document.createElement('optgroup');
          optGroup.label = 'Khu vực khác';
          extraStations.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = `${s.makh} - ${s.name}`;
            optGroup.appendChild(optGroup);
          });
          quickSel.appendChild(optGroup);
        }

        if (prevSelected) {
          quickSel.value = prevSelected;
        }
      }

      // Filter commune
      filterCommune.innerHTML = '<option value="ALL">Tất cả 15 xã / khu vực</option>';
      if (addGroupSel) addGroupSel.innerHTML = '';
      const allowedAddGroups = getAllowedGroupsForCurrentUser();
      GROUP_ORDER.forEach(g => {
        const opt = document.createElement('option');
        opt.value = g;
        opt.textContent = g;
        filterCommune.appendChild(opt);

        if (addGroupSel && allowedAddGroups.includes(g)) {
          const opt2 = document.createElement('option');
          opt2.value = g;
          opt2.textContent = g;
          addGroupSel.appendChild(opt2);
        }
      });

    };

    const renderTable = () => {
      const tbody = document.getElementById('data-table-body');
      const tfoot = document.getElementById('data-table-foot');
      const search = (document.getElementById('filter-search').value || '').trim().toLowerCase();
      const commune = document.getElementById('filter-commune').value;

      const allowedGroups = (CLUSTER_GROUPS[activeCluster] && CLUSTER_GROUPS[activeCluster].groups) || GROUP_ORDER;
      const filtered = stations.filter(s => {
        const matchCluster = activeCluster === 'ALL' || allowedGroups.includes(s.group);
        const matchGroup = commune === 'ALL' || s.group === commune;
        const matchSearch = !search ||
          (s.name && s.name.toLowerCase().includes(search)) ||
          (s.makh && s.makh.toLowerCase().includes(search)) ||
          (s.makhNew && s.makhNew.toLowerCase().includes(search));
        return matchCluster && matchGroup && matchSearch;
      });

      let html = '';
      let sumBT = 0, sumCD = 0, sumTD = 0, sumDB = 0, sumAS = 0, sumDBAS = 0, sumSLVC = 0, sumCSPK = 0, sumTienDBAS = 0, sumTien = 0, sumHours = 0;
      let activeStations = 0;

      const groupsToRender = commune === 'ALL' ? GROUP_ORDER : [commune];
      const extraGroups = [...new Set(filtered.map(s => s.group))].filter(g => !groupsToRender.includes(g));
      const allGroups = [...groupsToRender, ...extraGroups];

      allGroups.forEach(groupName => {
        const rows = filtered.filter(s => s.group === groupName);
        if (rows.length === 0) return;

        html += `
          <tr class="bg-slate-100 text-brand-900 font-bold">
            <td colspan="19" class="border border-slate-200 px-3 py-1.5 text-left">${groupName}</td>
          </tr>
        `;

        rows.forEach((s, idx) => {
          const c = calcRow(s);
          sumBT += c.bt; sumCD += c.cd; sumTD += c.td; sumDB += c.tongDB;
          sumAS += c.as; sumDBAS += c.tongDBAS; sumSLVC += c.slvc;
          sumCSPK += c.cspk; sumTienDBAS += c.tienDBAS; sumTien += c.tongTien;
          sumHours += c.hours;
          if (c.tongDBAS > 0 || c.cspk > 0) activeStations++;

          const editingClass = currentEditingId === s.id ? 'editing-row' : '';
          html += `
            <tr class="hover:bg-blue-50/50 transition ${editingClass}">
              <td class="border border-slate-200 px-2 py-1.5 text-center sticky-col-1 bg-white font-medium text-slate-600">${s.stt || (idx + 1)}</td>
              <td class="border border-slate-200 px-3 py-1.5 sticky-col-2 bg-white font-semibold text-slate-900">${s.name}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-center font-mono text-[11px]">${s.makh}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-center font-mono text-[11px] text-slate-500">${s.makhNew || ''}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right">${fmtNum(c.bt)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right text-rose-700">${fmtNum(c.cd)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right text-emerald-700">${fmtNum(c.td)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right font-bold bg-slate-50/70">${fmtNum(c.tongDB)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right">${fmtNum(c.as)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right font-bold text-brand-800">${fmtNum(c.tongDBAS)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right ${c.slvc > 0 ? 'bg-amber-100 text-amber-900 font-bold' : ''}">${fmtNum(c.slvc)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-center">${c.tongDB > 0 ? c.tdPct.toFixed(1) + '%' : '0%'}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right ${c.cspk > 0 ? 'bg-rose-100 text-rose-800 font-bold' : ''}">${fmtNum(c.cspk)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right">${fmtNum(c.tienDBAS)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right font-bold text-emerald-700">${fmtNum(c.tongTien)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-slate-600">${s.note || ''}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right">${fmtNum(c.hours, 1)}</td>
              <td class="border border-slate-200 px-2 py-1.5 text-right">${fmtNum(c.csbq, 2)}</td>
              <td class="border border-slate-200 px-1.5 py-1.5 text-center whitespace-nowrap">
                <button type="button" data-edit-id="${s.id}" class="btn-edit-row p-1 rounded-lg text-brand-600 hover:bg-brand-50 transition cursor-pointer" title="Sửa">
                  <i data-lucide="pencil" class="w-3.5 h-3.5 inline"></i>
                </button>
                <button type="button" data-delete-id="${s.id}" class="btn-delete-row p-1 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer" title="Xóa">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5 inline"></i>
                </button>
              </td>
            </tr>
          `;
        });
      });

      tbody.innerHTML = html || `<tr><td colspan="19" class="py-8 text-center text-slate-500">Không tìm thấy trạm bơm phù hợp.</td></tr>`;

      const sumTdPct = sumDB > 0 ? ((sumTD / sumDB) * 100).toFixed(1) + '%' : '0%';
      tfoot.innerHTML = `
        <tr class="bg-brand-900 text-white font-extrabold text-xs">
          <td colspan="4" class="border border-brand-700 px-3 py-2 text-right uppercase">Tổng cộng Lương Tài</td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumBT)}</td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumCD)}</td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumTD)}</td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumDB)}</td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumAS)}</td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumDBAS)}</td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumSLVC)}</td>
          <td class="border border-brand-700 px-2 py-2 text-center">${sumTdPct}</td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumCSPK)}</td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumTienDBAS)}</td>
          <td class="border border-brand-700 px-2 py-2 text-right text-emerald-300">${fmtNum(sumTien)}</td>
          <td class="border border-brand-700 px-2 py-2"></td>
          <td class="border border-brand-700 px-2 py-2 text-right">${fmtNum(sumHours, 1)}</td>
          <td class="border border-brand-700 px-2 py-2"></td>
          <td class="border border-brand-700 px-2 py-2"></td>
        </tr>
      `;

      // Cập nhật KPI
      document.getElementById('kpi-total-kwh').textContent = fmtNum(sumDBAS);
      document.getElementById('kpi-total-money').textContent = fmtNum(sumTien) + ' đ';
      document.getElementById('kpi-td-pct').textContent = sumTdPct;
      document.getElementById('kpi-hours-stations').textContent = `${fmtNum(sumHours, 1)}h / ${activeStations}`;

      // Bind edit buttons
      document.querySelectorAll('.btn-edit-row').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-edit-id');
          loadStationToForm(id);
        });
      });

      // Bind delete buttons
      document.querySelectorAll('.btn-delete-row').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!canMutateData('xóa mã khách hàng')) return;
          const id = btn.getAttribute('data-delete-id');
          const target = stations.find(item => item.id === id);
          if (!target) return;
          if (!canManageGroup(target.group)) {
            showToast(`Mã PIN hiện tại chỉ được thao tác trên ${cloudState.actor}!`, 'error');
            return;
          }
          openConfirm(
            'Xóa mã khách hàng?',
            `Bạn có chắc chắn muốn xóa trạm bơm "${target.name}" (Mã KH: ${target.makh}) khỏi danh sách không?`,
            () => {
              stations = stations.filter(item => item.id !== id);
              if (currentEditingId === id) {
                resetForm();
              }
              saveData();
              populateSelects();
              renderTable();
              showToast(`Đã xóa mã khách hàng "${target.makh}" (${target.name})`, 'info');
            }
          );
        });
      });

      window.stations = stations;
      if (typeof window.syncAllCharts === 'function') window.syncAllCharts();
      lucide.createIcons();
    };

    const loadStationToForm = (id) => {
      const s = stations.find(item => item.id === id);
      if (!s) return;
      if (cloudState.role === 'guest' && !canManageGroup(s.group)) {
        showToast(`Mã PIN hiện tại chỉ được sửa trạm thuộc ${cloudState.actor}!`, 'error');
        return;
      }
      currentEditingId = s.id;
      document.getElementById('inp-id').value = s.id;
      document.getElementById('inp-quick-select').value = s.id;
      document.getElementById('inp-makh').value = s.makh || '';
      document.getElementById('inp-name').value = s.name || '';
      document.getElementById('inp-bt').value = s.bt || 0;
      document.getElementById('inp-cd').value = s.cd || 0;
      document.getElementById('inp-td').value = s.td || 0;
      document.getElementById('inp-hours').value = s.hours || 0;
      document.getElementById('inp-as').value = s.as || 0;
      document.getElementById('inp-slvc').value = s.slvc || 0;
      document.getElementById('inp-cspk').value = s.cspk || 0;
      document.getElementById('inp-note').value = s.note || '';
      document.getElementById('editing-badge').classList.remove('hidden');
      updateFormPreview();
      renderTable();
      document.getElementById('input-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const resetForm = () => {
      currentEditingId = null;
      document.getElementById('entry-form').reset();
      document.getElementById('inp-id').value = '';
      document.getElementById('inp-quick-select').value = '';
      document.getElementById('editing-badge').classList.add('hidden');
      updateFormPreview();
      renderTable();
    };

    const updateFormPreview = () => {
      const c = calcRow({
        bt: document.getElementById('inp-bt').value,
        cd: document.getElementById('inp-cd').value,
        td: document.getElementById('inp-td').value,
        as: document.getElementById('inp-as').value,
        slvc: document.getElementById('inp-slvc').value,
        cspk: document.getElementById('inp-cspk').value,
        hours: document.getElementById('inp-hours').value,
      });
      document.getElementById('prev-total-kwh').textContent = fmtNum(c.tongDB);
      document.getElementById('prev-td-pct').textContent = c.tdPct.toFixed(1) + '%';
      document.getElementById('prev-money-db').textContent = fmtNum(c.tienDBAS) + ' đ';
      document.getElementById('prev-money-total').textContent = fmtNum(c.tongTien) + ' đ';
      document.getElementById('prev-csbq').textContent = fmtNum(c.csbq, 2);
    };


    // =========================================================================
    // 5. XUẤT FILE EXCEL (.xlsx) CÓ ĐỊNH DẠNG & CÔNG THỨC
    // =========================================================================
    const exportToExcel = () => {
      if (typeof XLSX === 'undefined') {
        showToast('Chưa tải được thư viện xuất Excel (xlsx-js-style)!', 'error');
        return;
      }

      const month = String(document.getElementById('cfg-month').value || 10).padStart(2, '0');
      const year = document.getElementById('cfg-year').value || '2026';
      const day = String(document.getElementById('cfg-day').value || 31).padStart(2, '0');
      const creator = document.getElementById('cfg-creator').value || 'Hán Văn Quý';
      const director = document.getElementById('cfg-director').value || 'Lưu Xuân Kim';

      const borderThin = {
        top: { style: 'thin', color: { rgb: 'CBD5E1' } },
        bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
        left: { style: 'thin', color: { rgb: 'CBD5E1' } },
        right: { style: 'thin', color: { rgb: 'CBD5E1' } }
      };

      const titleStyle = {
        font: { name: 'Times New Roman', sz: 14, bold: true, color: { rgb: '1E3A8A' } },
        alignment: { horizontal: 'center', vertical: 'center' }
      };
      const subTitleStyle = {
        font: { name: 'Times New Roman', sz: 11, italic: true, color: { rgb: '334155' } },
        alignment: { horizontal: 'center', vertical: 'center' }
      };
      const thStyle = {
        font: { name: 'Times New Roman', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1E40AF' } },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: borderThin
      };
      const groupStyle = {
        font: { name: 'Times New Roman', sz: 10, bold: true, color: { rgb: '1E3A8A' } },
        fill: { fgColor: { rgb: 'E2E8F0' } },
        alignment: { horizontal: 'left', vertical: 'center' },
        border: borderThin
      };
      const cellBase = {
        font: { name: 'Times New Roman', sz: 10 },
        border: borderThin,
        alignment: { vertical: 'center' }
      };
      const totalStyle = {
        font: { name: 'Times New Roman', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1E3A8A' } },
        border: borderThin,
        alignment: { vertical: 'center' }
      };

      const aoa = [];
      const merges = [];

      aoa.push(['XÍ NGHIỆP KHAI THÁC CÔNG TRÌNH THỦY LỢI LƯƠNG TÀI']);
      merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: 17 } });

      aoa.push([`BÁO CÁO TỔNG HỢP SỬ DỤNG ĐIỆN TRẠM BƠM CỤC BỘ THÁNG ${month}/${year}`]);
      merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: 17 } });

      const vatText = VAT_ENABLED ? `VAT ${VAT_PERCENT}%` : 'Không tính VAT';
      aoa.push([`Đơn giá: BT ${fmtNum(PRICE_BT)} đ/kWh | CD ${fmtNum(PRICE_CD)} đ/kWh | TD ${fmtNum(PRICE_TD)} đ/kWh (${vatText})`]);
      merges.push({ s: { r: 2, c: 0 }, e: { r: 2, c: 17 } });

      aoa.push([]);

      aoa.push([
        'STT', 'Tên trạm bơm', 'Mã KH', 'Mã KH mới',
        'Điện Năng (kWh)', '', '', '', '', '', '',
        'Thấp điểm (%)',
        'Thành Tiền (VNĐ)', '', '',
        'Ghi chú', 'Giờ bơm', 'CS BQ (kW)'
      ]);
      aoa.push([
        '', '', '', '',
        'Tổng Điện Bơm', '', '', '', 'AS (kWh)', 'Tổng ĐB+AS', 'PK (SLVC)',
        '',
        'Tiền CSPK', 'Tiền ĐB+AS', 'Tổng Tiền',
        '', '', ''
      ]);
      aoa.push([
        '', '', '', '',
        'BT', 'CD', 'TD', 'Tổng', '', '', '',
        '', '', '', '', '', '', ''
      ]);

      [0, 1, 2, 3, 11, 15, 16, 17].forEach(c => merges.push({ s: { r: 4, c }, e: { r: 6, c } }));
      merges.push({ s: { r: 4, c: 4 }, e: { r: 4, c: 10 } });
      merges.push({ s: { r: 4, c: 12 }, e: { r: 4, c: 14 } });
      merges.push({ s: { r: 5, c: 4 }, e: { r: 5, c: 7 } });
      [8, 9, 10, 12, 13, 14].forEach(c => merges.push({ s: { r: 5, c }, e: { r: 6, c } }));

      const dataRowIndices = [];
      const groupRowIndices = [];
      let sumBT = 0, sumCD = 0, sumTD = 0, sumDB = 0, sumAS = 0, sumDBAS = 0, sumSLVC = 0, sumCSPK = 0, sumTienDBAS = 0, sumTien = 0, sumHours = 0;

      const extraGroups = [...new Set(stations.map(s => s.group))].filter(g => !GROUP_ORDER.includes(g));
      const allGroups = [...GROUP_ORDER, ...extraGroups];

      allGroups.forEach(groupName => {
        const rows = stations.filter(s => s.group === groupName);
        if (rows.length === 0) return;

        const grIdx = aoa.length;
        groupRowIndices.push(grIdx);
        aoa.push([groupName, ...Array(17).fill('')]);
        merges.push({ s: { r: grIdx, c: 0 }, e: { r: grIdx, c: 17 } });

        rows.forEach((s, idx) => {
          const c = calcRow(s);
          sumBT += c.bt; sumCD += c.cd; sumTD += c.td; sumDB += c.tongDB;
          sumAS += c.as; sumDBAS += c.tongDBAS; sumSLVC += c.slvc;
          sumCSPK += c.cspk; sumTienDBAS += c.tienDBAS; sumTien += c.tongTien;
          sumHours += c.hours;

          const rIdx = aoa.length;
          const excelRow = rIdx + 1;
          dataRowIndices.push(rIdx);

          aoa.push([
            s.stt || String(idx + 1),
            s.name || '',
            s.makh || '',
            s.makhNew || '',
            c.bt,
            c.cd,
            c.td,
            { t: 'n', f: `SUM(E${excelRow}:G${excelRow})`, v: c.tongDB },
            c.as,
            { t: 'n', f: `H${excelRow}+I${excelRow}`, v: c.tongDBAS },
            c.slvc,
            { t: 'n', f: `IF(H${excelRow}>0,G${excelRow}/H${excelRow},0)`, v: c.tongDB > 0 ? c.td / c.tongDB : 0 },
            c.cspk,
            { t: 'n', f: `ROUND((E${excelRow}*${PRICE_BT}+F${excelRow}*${PRICE_CD}+G${excelRow}*${PRICE_TD})*${VAT_RATE},0)`, v: c.tienDBAS },
            { t: 'n', f: `M${excelRow}+N${excelRow}`, v: c.tongTien },
            s.note || '',
            c.hours,
            { t: 'n', f: `IF(Q${excelRow}>0,J${excelRow}/Q${excelRow},0)`, v: c.csbq }
          ]);
        });
      });

      const totalRowIdx = aoa.length;
      aoa.push([
        'TỔNG CỘNG LƯƠNG TÀI', '', '', '',
        sumBT, sumCD, sumTD, sumDB, sumAS, sumDBAS, sumSLVC,
        sumDB > 0 ? sumTD / sumDB : 0,
        sumCSPK, sumTienDBAS, sumTien,
        '', sumHours, ''
      ]);
      merges.push({ s: { r: totalRowIdx, c: 0 }, e: { r: totalRowIdx, c: 3 } });

      aoa.push([]);
      const sigDateIdx = aoa.length;
      aoa.push(['', '', '', '', '', '', '', '', '', '', '', `Lương Tài, ngày ${day} tháng ${month} năm ${year}`]);
      merges.push({ s: { r: sigDateIdx, c: 11 }, e: { r: sigDateIdx, c: 17 } });

      const sigTitleIdx = aoa.length;
      aoa.push(['', 'NGƯỜI LẬP BIỂU', '', '', '', '', '', '', '', '', '', 'PHÓ GIÁM ĐỐC XÍ NGHIỆP']);
      merges.push({ s: { r: sigTitleIdx, c: 1 }, e: { r: sigTitleIdx, c: 5 } });
      merges.push({ s: { r: sigTitleIdx, c: 11 }, e: { r: sigTitleIdx, c: 17 } });

      aoa.push([]); aoa.push([]); aoa.push([]);
      const sigNameIdx = aoa.length;
      aoa.push(['', creator, '', '', '', '', '', '', '', '', '', director]);
      merges.push({ s: { r: sigNameIdx, c: 1 }, e: { r: sigNameIdx, c: 5 } });
      merges.push({ s: { r: sigNameIdx, c: 11 }, e: { r: sigNameIdx, c: 17 } });

      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!merges'] = merges;
      ws['!cols'] = [
        { wch: 6 }, { wch: 26 }, { wch: 16 }, { wch: 20 },
        { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 11 },
        { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 11 },
        { wch: 13 }, { wch: 14 }, { wch: 15 }, { wch: 18 },
        { wch: 10 }, { wch: 10 }
      ];

      const setCellStyle = (r, c, style, z) => {
        const addr = XLSX.utils.encode_cell({ r, c });
        if (!ws[addr]) ws[addr] = { t: 's', v: '' };
        ws[addr].s = style;
        if (z) ws[addr].z = z;
      };

      setCellStyle(0, 0, titleStyle);
      setCellStyle(1, 0, titleStyle);
      setCellStyle(2, 0, subTitleStyle);

      for (let r = 4; r <= 6; r++) {
        for (let c = 0; c <= 17; c++) setCellStyle(r, c, thStyle);
      }
      groupRowIndices.forEach(r => {
        for (let c = 0; c <= 17; c++) setCellStyle(r, c, groupStyle);
      });
      dataRowIndices.forEach(r => {
        for (let c = 0; c <= 17; c++) {
          const isRight = [4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 16, 17].includes(c);
          const isCenter = [0, 2, 3, 11].includes(c);
          const align = isRight ? 'right' : (isCenter ? 'center' : 'left');
          const numFmt = c === 11 ? '0.0%' : (c === 17 ? '#,##0.00' : (isRight ? '#,##0' : undefined));
          setCellStyle(r, c, { ...cellBase, alignment: { horizontal: align, vertical: 'center' } }, numFmt);
        }
      });
      for (let c = 0; c <= 17; c++) {
        const isRight = [4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 16].includes(c);
        const numFmt = c === 11 ? '0.0%' : (isRight ? '#,##0' : undefined);
        setCellStyle(totalRowIdx, c, { ...totalStyle, alignment: { horizontal: isRight ? 'right' : 'center', vertical: 'center' } }, numFmt);
      }

      setCellStyle(sigDateIdx, 11, { font: { name: 'Times New Roman', sz: 10, italic: true }, alignment: { horizontal: 'center' } });
      setCellStyle(sigTitleIdx, 1, { font: { name: 'Times New Roman', sz: 11, bold: true }, alignment: { horizontal: 'center' } });
      setCellStyle(sigTitleIdx, 11, { font: { name: 'Times New Roman', sz: 11, bold: true }, alignment: { horizontal: 'center' } });
      setCellStyle(sigNameIdx, 1, { font: { name: 'Times New Roman', sz: 11, bold: true }, alignment: { horizontal: 'center' } });
      setCellStyle(sigNameIdx, 11, { font: { name: 'Times New Roman', sz: 11, bold: true }, alignment: { horizontal: 'center' } });

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, `T${month}_${year}`);
      XLSX.writeFile(wb, `BaoCao_Dien_TBCB_LuongTai_T${month}_${year}.xlsx`);
      showToast(`Đã xuất file Excel tháng ${month}/${year} thành công!`, 'success');
    };

    document.addEventListener('DOMContentLoaded', () => {
      loadData();
      updateTableHeading();
      loadCloudMeta();
      cloudState.role = 'none';
      cloudState.cluster = 'ALL';
      cloudState.canEdit = false;
      cloudState.inputVisible = false;
      updateRoleUI();
      populateSelects();
      renderTable();
      updateFormPreview();
      connectRealtimeCloud();

      // Chọn nhanh trạm bơm từ dropdown
      document.getElementById('inp-quick-select').addEventListener('change', (e) => {
        const id = e.target.value;
        if (id) {
          loadStationToForm(id);
        } else {
          resetForm();
        }
      });

      // Xuất Excel
      document.getElementById('btn-export-excel').addEventListener('click', exportToExcel);

      // Xem trước khi nhập
      ['inp-bt', 'inp-cd', 'inp-td', 'inp-hours', 'inp-as', 'inp-slvc', 'inp-cspk'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateFormPreview);
      });

      // Submit Form
      document.getElementById('entry-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!canMutateData('lưu số liệu')) return;
        const id = document.getElementById('inp-id').value;
        const makh = document.getElementById('inp-makh').value.trim();
        const name = document.getElementById('inp-name').value.trim();
        const bt = num(document.getElementById('inp-bt').value);
        const cd = num(document.getElementById('inp-cd').value);
        const td = num(document.getElementById('inp-td').value);
        const hours = num(document.getElementById('inp-hours').value);
        const as = num(document.getElementById('inp-as').value);
        const slvc = num(document.getElementById('inp-slvc').value);
        const cspk = num(document.getElementById('inp-cspk').value);
        const note = document.getElementById('inp-note').value.trim();

        let target = id ? stations.find(s => s.id === id) : stations.find(s => s.makh.toLowerCase() === makh.toLowerCase());
        if (target && !canManageGroup(target.group)) {
          showToast(`Mã PIN hiện tại chỉ được nhập/sửa trạm thuộc ${cloudState.actor}!`, 'error');
          return;
        }
        if (target) {
          target.makh = makh;
          target.name = name;
          target.bt = bt;
          target.cd = cd;
          target.td = td;
          target.hours = hours;
          target.as = as;
          target.slvc = slvc;
          target.cspk = cspk;
          target.note = note;
          showToast(`Đã cập nhật số liệu trạm "${name}"`, 'success');
        } else {
          const newStation = {
            id: 'custom_' + Date.now(),
            group: GROUP_ORDER[0],
            stt: String(stations.length + 1),
            name,
            makh,
            makhNew: '',
            bt,
            cd,
            td,
            as,
            slvc,
            cspk,
            note,
            hours
          };
          stations.push(newStation);
          populateSelects();
          showToast(`Đã thêm mới trạm "${name}"`, 'success');
        }
        saveData();
        renderTable();
        resetForm();
      });

      document.getElementById('btn-reset-form').addEventListener('click', resetForm);

      const exitCustomBtn = document.getElementById('btn-exit-custom-template');
      if (exitCustomBtn) {
        exitCustomBtn.addEventListener('click', () => {
          renderCustomTemplateView(null);
          showToast('Đã quay lại bảng tổng hợp mặc định.', 'info');
        });
      }

      // Chọn cụm quản lý từ menu trên cùng
      const clusterSel = document.getElementById('header-cluster-select');
      if (clusterSel) {
        clusterSel.addEventListener('change', (e) => {
          activeCluster = e.target.value || 'ALL';
          document.getElementById('filter-commune').value = 'ALL';
          updateTableHeading();
          renderTable();
          const cInfo = CLUSTER_GROUPS[activeCluster];
          if (cInfo) {
            showToast(`Đang hiển thị: ${cInfo.label}`, 'info');
          }
        });
      }

      // Lọc bảng
      document.getElementById('filter-search').addEventListener('input', renderTable);
      document.getElementById('filter-commune').addEventListener('change', renderTable);

      // Xóa số liệu tháng
      document.getElementById('btn-clear-month').addEventListener('click', () => {
        if (!canMutateData('xóa số liệu tháng')) return;
        openConfirm(
          'Xóa toàn bộ số liệu tháng?',
          'Tất cả chỉ số BT, CD, TD, AS, SLVC, CSPK và Giờ bơm sẽ được đưa về 0. Danh sách 15 xã và trạm bơm vẫn được giữ nguyên.',
          () => {
            stations.forEach(s => {
              if (!canManageGroup(s.group)) return;
              s.bt = 0; s.cd = 0; s.td = 0; s.as = 0; s.slvc = 0; s.cspk = 0; s.hours = 0; s.note = '';
            });
            saveData();
            resetForm();
            showToast('Đã xóa sạch số liệu tháng về 0!', 'info');
          }
        );
      });

      // Quản lý & Thêm mẫu mới
      const loadTemplates = () => {
        try {
          const raw = localStorage.getItem(STORAGE_KEY_TEMPLATES);
          customTemplates = raw ? JSON.parse(raw) : [];
        } catch (e) {
          customTemplates = [];
        }
      };
      const saveTemplates = () => {
        try {
          localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(customTemplates));
        } catch (e) {
          console.error('Lỗi lưu danh sách mẫu:', e);
        }
      };

      const renderTemplatesList = () => {
        const listEl = document.getElementById('templates-list');
        if (!listEl) return;

        let html = '';
        if (customTemplates.length === 0) {
          html = '<p class="text-xs text-slate-400 text-center py-4">Chưa có mẫu nào được thêm từ thiết bị.</p>';
        }

        customTemplates.forEach(tpl => {
          html += `
            <div class="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition">
              <div class="min-w-0">
                <p class="text-sm font-bold text-slate-800 truncate">${tpl.name}</p>
                <p class="text-[11px] text-slate-500">${Array.isArray(tpl.data) ? tpl.data.length : 0} trạm bơm • Lưu lúc ${tpl.createdAt || ''}</p>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-tpl-apply="${tpl.id}" class="btn-apply-tpl px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer">Nạp</button>
                <button type="button" data-tpl-delete="${tpl.id}" class="btn-delete-tpl p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer" title="Xóa mẫu">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
              </div>
            </div>
          `;
        });

        listEl.innerHTML = html;

        listEl.querySelectorAll('.btn-apply-tpl').forEach(btn => {
          btn.addEventListener('click', () => {
            if (!canMutateData('nạp mẫu báo cáo')) return;
            const tplId = btn.getAttribute('data-tpl-apply');
            const isDefault = tplId === 'DEFAULT_T10';
            const tpl = isDefault ? null : customTemplates.find(t => t.id === tplId);
            const tplName = isDefault ? 'Mẫu mặc định Tháng 10' : (tpl ? tpl.name : '');
            const tplData = isDefault ? DEFAULT_DATA : (tpl ? tpl.data : null);
            if (!tplData) return;

            openConfirm(
              `Nạp "${tplName}"?`,
              'Toàn bộ dữ liệu hiện tại trên bảng sẽ được thay thế bằng dữ liệu của mẫu này.',
              () => {
                if (Array.isArray(tplData) && tplData.length > 0) {
                  stations = JSON.parse(JSON.stringify(tplData));
                  saveData();
                  populateSelects();
                  renderTable();
                }
                resetForm();
                if (tpl && tpl.sheetSnapshot) {
                  renderCustomTemplateView(tpl);
                } else {
                  renderCustomTemplateView(null);
                }
                closeTemplatesModal();
                showToast(`Đã nạp "${tplName}" thành công!`, 'success');
              }
            );
          });
        });

        listEl.querySelectorAll('.btn-delete-tpl').forEach(btn => {
          btn.addEventListener('click', () => {
            const tplId = btn.getAttribute('data-tpl-delete');
            const tpl = customTemplates.find(t => t.id === tplId);
            if (!tpl) return;
            openConfirm(
              'Xóa mẫu đã lưu?',
              `Bạn có chắc chắn muốn xóa mẫu "${tpl.name}" không?`,
              () => {
                customTemplates = customTemplates.filter(t => t.id !== tplId);
                saveTemplates();
                renderTemplatesList();
                showToast(`Đã xóa mẫu "${tpl.name}"`, 'info');
              }
            );
          });
        });

        lucide.createIcons();
      };

      const templatesModal = document.getElementById('templates-modal');
      const openTemplatesModal = () => {
        loadTemplates();
        renderTemplatesList();
        templatesModal.classList.remove('hidden');
        templatesModal.classList.add('flex');
      };
      const closeTemplatesModal = () => {
        templatesModal.classList.add('hidden');
        templatesModal.classList.remove('flex');
      };

      document.getElementById('btn-open-templates').addEventListener('click', openTemplatesModal);
      document.getElementById('btn-close-templates-modal').addEventListener('click', closeTemplatesModal);
      document.getElementById('btn-cancel-templates').addEventListener('click', closeTemplatesModal);

      const tplFileInput = document.getElementById('inp-template-file');
      const tplFileLabel = document.getElementById('inp-template-file-label');
      if (tplFileInput && tplFileLabel) {
        tplFileInput.addEventListener('change', () => {
          const f = tplFileInput.files && tplFileInput.files[0];
          tplFileLabel.textContent = f ? f.name : 'Chọn file từ thiết bị (.json, .xlsx, .xls)';
          const nameInput = document.getElementById('inp-template-name');
          if (f && nameInput && !nameInput.value.trim()) {
            nameInput.value = f.name.replace(/\.(json|xlsx|xls)$/i, '');
          }
        });
      }

      document.getElementById('add-template-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const nameInput = document.getElementById('inp-template-name');
        const fileInput = document.getElementById('inp-template-file');
        const file = fileInput && fileInput.files && fileInput.files[0];
        if (!file) {
          showToast('Vui lòng chọn file mẫu từ thiết bị (.json, .xlsx, .xls)!', 'error');
          return;
        }
        const name = (nameInput.value.trim() || file.name.replace(/\.(json|xlsx|xls)$/i, ''));
        const ext = (file.name.split('.').pop() || '').toLowerCase();

        const saveNewTpl = (parsedData, sheetSnapshot = null) => {
          if ((!Array.isArray(parsedData) || parsedData.length === 0) && !sheetSnapshot) {
            showToast('File không có dữ liệu trạm bơm hợp lệ!', 'error');
            return;
          }
          loadTemplates();
          const newTpl = {
            id: 'tpl_' + Date.now(),
            name,
            createdAt: new Date().toLocaleString('vi-VN'),
            data: Array.isArray(parsedData) ? parsedData : [],
            sheetSnapshot: sheetSnapshot || null
          };
          customTemplates.unshift(newTpl);
          saveTemplates();
          nameInput.value = '';
          fileInput.value = '';
          if (tplFileLabel) tplFileLabel.textContent = 'Chọn file từ thiết bị (.json, .xlsx, .xls)';
          renderTemplatesList();

          // Tự động cập nhật ngay khung nội dung "Bảng Tổng hợp sử dụng điện" theo đúng định dạng, công thức & bố cục mẫu mới
          if (newTpl.sheetSnapshot) {
            renderCustomTemplateView(newTpl);
            if (Array.isArray(newTpl.data) && newTpl.data.length > 0) {
              stations = JSON.parse(JSON.stringify(newTpl.data));
              saveData();
              populateSelects();
              renderTable();
            }
            closeTemplatesModal();
            showToast(`Đã thêm & áp dụng mẫu "${name}" (giữ nguyên định dạng, công thức & bố cục)!`, 'success');
          } else {
            stations = JSON.parse(JSON.stringify(newTpl.data));
            saveData();
            populateSelects();
            renderTable();
            renderCustomTemplateView(null);
            closeTemplatesModal();
            showToast(`Đã thêm & nạp mẫu "${name}" (${newTpl.data.length} trạm)!`, 'success');
          }
        };

        if (ext === 'json') {
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(reader.result);
              const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.stations) ? parsed.stations : []);
              saveNewTpl(list);
            } catch (err) {
              showToast('File JSON không đúng định dạng!', 'error');
            }
          };
          reader.readAsText(file);
        } else if (ext === 'xlsx' || ext === 'xls') {
          if (typeof XLSX === 'undefined') {
            showToast('Chưa tải được thư viện đọc file Excel!', 'error');
            return;
          }
          const reader = new FileReader();
          reader.onload = (evt) => {
            try {
              const wb = XLSX.read(evt.target.result, { type: 'array', cellStyles: true, cellFormula: true, cellNF: true });
              const ws = wb.Sheets[wb.SheetNames[0]];
              const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
              const merges = Array.isArray(ws['!merges']) ? ws['!merges'] : [];
              const styles = {};
              const formulas = {};
              const colWidths = Array.isArray(ws['!cols'])
                ? ws['!cols'].map(c => (c && c.wpx) ? c.wpx : ((c && c.wch) ? Math.round(c.wch * 7.5) : 0))
                : [];

              Object.keys(ws).forEach(addr => {
                if (addr.startsWith('!')) return;
                const cell = ws[addr];
                if (!cell) return;
                const pos = XLSX.utils.decode_cell(addr);
                const key = `${pos.r}_${pos.c}`;
                if (cell.f) {
                  formulas[key] = cell.f;
                }
                if (cell.s) {
                  const st = {};
                  if (cell.s.font) {
                    if (cell.s.font.bold) st.bold = true;
                    if (cell.s.font.italic) st.italic = true;
                    if (cell.s.font.sz) st.sz = cell.s.font.sz;
                    if (cell.s.font.color && cell.s.font.color.rgb) st.color = hexFromArgb(cell.s.font.color.rgb);
                  }
                  if (cell.s.fill && cell.s.fill.fgColor && cell.s.fill.fgColor.rgb) {
                    st.bg = hexFromArgb(cell.s.fill.fgColor.rgb);
                  }
                  if (cell.s.alignment && cell.s.alignment.horizontal) {
                    st.align = cell.s.alignment.horizontal;
                  }
                  if (Object.keys(st).length > 0) styles[key] = st;
                }
              });

              const sheetSnapshot = {
                sheetName: wb.SheetNames[0],
                rows,
                merges,
                styles,
                formulas,
                colWidths
              };
              const parsed = [];
              let currentGroup = GROUP_ORDER[0];
              rows.forEach((r, idx) => {
                if (!Array.isArray(r) || r.every(c => String(c).trim() === '')) return;
                const c0 = String(r[0] || '').trim();
                const c1 = String(r[1] || '').trim();
                const c2 = String(r[2] || '').trim();
                if (/^[IVX]+\./.test(c0) && !c1 && !c2) {
                  currentGroup = c0;
                  return;
                }
                if (!c2 || !/^PA/i.test(c2)) return;
                parsed.push({
                  id: 'tpl_row_' + Date.now() + '_' + idx,
                  group: currentGroup,
                  stt: c0 || String(parsed.length + 1),
                  name: c1 || c2,
                  makh: c2,
                  makhNew: String(r[3] || '').trim(),
                  bt: num(r[4]),
                  cd: num(r[5]),
                  td: num(r[6]),
                  as: num(r[8]),
                  slvc: num(r[10]),
                  cspk: num(r[12]),
                  note: String(r[15] || '').trim(),
                  hours: num(r[16])
                });
              });
              saveNewTpl(parsed, sheetSnapshot);
            } catch (err) {
              console.error(err);
              showToast('Không thể đọc file Excel. Hãy kiểm tra lại định dạng!', 'error');
            }
          };
          reader.readAsArrayBuffer(file);
        } else {
          showToast('Chỉ hỗ trợ file .json, .xlsx hoặc .xls!', 'error');
        }
      });


      // Modal Đăng nhập & Chỉnh sửa
      const cloudModal = document.getElementById('cloud-settings-modal');
      const openCloudModal = () => {
        const actorEl = document.getElementById('cloud-actor-name');
        const pinEl = document.getElementById('cloud-pin-input');
        const roomEl = document.getElementById('cloud-room-id');
        const fbEl = document.getElementById('cloud-firebase-json');
        const lockEl = document.getElementById('cloud-period-locked');
        if (actorEl) actorEl.value = cloudState.actor || '';
        if (pinEl) pinEl.value = '';
        if (roomEl) roomEl.value = cloudState.roomId || 'luongtai_main';
        if (fbEl) fbEl.value = cloudState.firebaseConfigJson || '';
        if (lockEl) lockEl.checked = Boolean(cloudState.periodLocked);
        updateRoleUI();
        renderAuditLogs();
        cloudModal.classList.remove('hidden');
        cloudModal.classList.add('flex');
      };
      const closeCloudModal = () => {
        cloudModal.classList.add('hidden');
        cloudModal.classList.remove('flex');
      };

      document.getElementById('btn-open-cloud-modal').addEventListener('click', openCloudModal);
      document.getElementById('btn-close-cloud-modal').addEventListener('click', closeCloudModal);

      const emailEl = document.getElementById('cloud-email-input');
      const passEl = document.getElementById('cloud-pin-input');
      const loginBtn = document.getElementById('btn-unlock-edit');
      // Dòng báo lỗi nằm ngay trong cửa sổ đăng nhập
      passEl.parentElement.insertAdjacentHTML('afterend', '<p id="login-error" role="alert" class="hidden text-sm font-bold text-red-600"></p>');
      const loginError = (text = '') => {
        const el = document.getElementById('login-error');
        el.textContent = text;
        el.classList.toggle('hidden', !text);
      };

      const doLogin = async () => {
        if (loginBtn.disabled) return;
        const email = emailEl.value.trim().toLowerCase();
        const password = passEl.value;
        loginError();
        if (!email || !password) return loginError('Vui lòng nhập đủ email và mật khẩu.');
        loginBtn.disabled = true;
        try {
          // Mạng điện thoại chậm: chờ tối đa 20 giây cho máy chủ sẵn sàng
          if (!fb) loginError('Đang kết nối máy chủ, vui lòng chờ…');
          for (let i = 0; i < 40 && !fb && !cloudError; i++) await new Promise(r => setTimeout(r, 500));
          if (!fb) return loginError(`Chưa kết nối được máy chủ (${cloudError || 'quá thời gian chờ'}). Hãy mở bằng Chrome hoặc Safari, đổi Wi-Fi/4G rồi tải lại trang.`);
          loginError();
          const cred = await fb.signInWithEmailAndPassword(fb.auth, email, password);
          passEl.value = '';
          applyUser(cred.user);
          if (cloudState.role === 'none') return loginError('Tài khoản này chưa được cấp quyền nhập liệu.');
          if (cloudState.role === 'admin') return showToast('Đăng nhập thành công', 'success'); // admin: giữ cửa sổ
          document.getElementById('btn-guest-edit-now')?.click(); // tài khoản cụm: mở khung nhập liệu
          closeCloudModal();
        } catch (e) {
          loginError(e.code === 'auth/network-request-failed' ? 'Lỗi mạng, chưa đăng nhập được.'
            : e.code === 'auth/too-many-requests' ? 'Sai quá nhiều lần, hãy chờ một lát rồi thử lại.'
            : 'Sai email hoặc mật khẩu!');
          passEl.select();
        } finally {
          loginBtn.disabled = false;
        }
      };

      loginBtn.addEventListener('click', doLogin);
      [emailEl, passEl].forEach(el => {
        el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doLogin(); } });
        el.addEventListener('input', () => loginError());
      });
      document.getElementById('btn-open-cloud-modal').addEventListener('click', () => loginError());

      const guestEditBtn = document.getElementById('btn-guest-edit-now');
      if (guestEditBtn) {
        guestEditBtn.addEventListener('click', () => {
          if (cloudState.role !== 'guest' && cloudState.role !== 'admin') return;
          cloudState.inputVisible = true;
          saveCloudMeta();
          updateRoleUI();
          closeCloudModal();
          document.getElementById('input-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
          showToast('Đã mở khung Nhập liệu nhanh trạm bơm.', 'success');
        });
      }

      document.getElementById('btn-lock-readonly').addEventListener('click', async () => {
        if (fb) await fb.signOut(fb.auth);
        showToast('Đã đăng xuất.', 'info');
      });

      document.getElementById('cloud-period-locked').addEventListener('change', (e) => {
        if (!cloudState.canEdit) {
          e.target.checked = cloudState.periodLocked;
          showToast('Cần mở khóa PIN chỉnh sửa trước khi đổi trạng thái khóa kỳ!', 'error');
          return;
        }
        cloudState.periodLocked = e.target.checked;
        saveCloudMeta();
        updateRoleUI();
        pushCloudSnapshot(cloudState.periodLocked ? 'Khóa kỳ báo cáo' : 'Mở khóa kỳ báo cáo');
        showToast(cloudState.periodLocked ? 'Đã khóa kỳ báo cáo!' : 'Đã mở khóa kỳ báo cáo!', 'info');
      });

      document.getElementById('btn-connect-cloud').addEventListener('click', () => {
        const actor = document.getElementById('cloud-actor-name').value.trim();
        const roomId = (document.getElementById('cloud-room-id').value || 'luongtai_main').trim();
        const jsonCfg = document.getElementById('cloud-firebase-json').value.trim();

        if (actor) cloudState.actor = actor;
        cloudState.roomId = roomId;
        cloudState.firebaseConfigJson = jsonCfg;
        saveCloudMeta();
        connectRealtimeCloud();
      });

      document.getElementById('btn-export-snapshot').addEventListener('click', () => {
        const snapshot = {
          exportedAt: new Date().toISOString(),
          roomId: cloudState.roomId,
          stations,
          prices: { bt: PRICE_BT, cd: PRICE_CD, td: PRICE_TD, vatEnabled: VAT_ENABLED, vatPercent: VAT_PERCENT },
          logs: auditLogs
        };
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `dien-luongtai-${cloudState.roomId}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Đã tải bản sao JSON!', 'success');
      });

      document.getElementById('input-import-snapshot').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file || !canMutateData('nạp bản sao JSON')) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            if (Array.isArray(parsed.stations) && parsed.stations.length > 0) {
              stations = parsed.stations;
              localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(stations));
            }
            if (parsed.prices) {
              PRICE_BT = num(parsed.prices.bt);
              PRICE_CD = num(parsed.prices.cd);
              PRICE_TD = num(parsed.prices.td);
              VAT_ENABLED = Boolean(parsed.prices.vatEnabled);
              VAT_PERCENT = num(parsed.prices.vatPercent);
              applyPriceVars();
              savePrices();
            }
            populateSelects();
            renderTable();
            updateFormPreview();
            pushCloudSnapshot(`Nạp dữ liệu từ file ${file.name}`);
            showToast('Đã nạp dữ liệu JSON thành công!', 'success');
          } catch (err) {
            showToast('File JSON không hợp lệ!', 'error');
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });

      // Toggle extra fields
      document.getElementById('btn-toggle-extra').addEventListener('click', () => {
        const extra = document.getElementById('extra-fields');
        extra.classList.toggle('hidden');
        extra.classList.toggle('grid');
      });

      // Config change (khi đổi tháng/năm thì nạp đúng bảng dữ liệu của tháng đó)
      ['cfg-month', 'cfg-year'].forEach(id => {
        document.getElementById(id).addEventListener('change', () => {
          saveConfig();
          loadDataForCurrentPeriod(true);
          subscribePeriod();
        });
      });
      ['cfg-day', 'cfg-creator', 'cfg-director'].forEach(id => {
        document.getElementById(id).addEventListener('change', saveConfig);
      });

      // Confirm modal
      document.getElementById('confirm-cancel-btn').addEventListener('click', closeConfirm);
      document.getElementById('confirm-ok-btn').addEventListener('click', () => {
        if (typeof confirmCallback === 'function') confirmCallback();
        closeConfirm();
      });

      // Price modal
      const priceModal = document.getElementById('price-settings-modal');
      const openPriceModal = () => {
        if (cloudState.role !== 'admin') {
          showToast('Chỉ mã PIN Admin mới được mở "Cài đặt giá điện"!', 'error');
          return;
        }
        if (!priceModal) return;
        document.getElementById('set-price-bt').value = PRICE_BT;
        document.getElementById('set-price-cd').value = PRICE_CD;
        document.getElementById('set-price-td').value = PRICE_TD;
        document.getElementById('set-vat-enabled').checked = VAT_ENABLED;
        document.getElementById('set-vat-percent').value = VAT_PERCENT;
        priceModal.classList.remove('hidden');
        priceModal.classList.add('flex');
      };
      const closePriceModal = () => {
        if (!priceModal) return;
        priceModal.classList.add('hidden');
        priceModal.classList.remove('flex');
      };

      document.getElementById('btn-open-price-settings').addEventListener('click', openPriceModal);
      document.getElementById('btn-close-price-modal').addEventListener('click', closePriceModal);
      document.getElementById('btn-cancel-prices').addEventListener('click', closePriceModal);

      document.getElementById('btn-reset-prices').addEventListener('click', () => {
        document.getElementById('set-price-bt').value = DEFAULT_PRICE_BT;
        document.getElementById('set-price-cd').value = DEFAULT_PRICE_CD;
        document.getElementById('set-price-td').value = DEFAULT_PRICE_TD;
        document.getElementById('set-vat-enabled').checked = true;
        document.getElementById('set-vat-percent').value = DEFAULT_VAT_PERCENT;
      });

      document.getElementById('btn-save-prices').addEventListener('click', () => {
        PRICE_BT = Math.max(0, num(document.getElementById('set-price-bt').value));
        PRICE_CD = Math.max(0, num(document.getElementById('set-price-cd').value));
        PRICE_TD = Math.max(0, num(document.getElementById('set-price-td').value));
        VAT_ENABLED = document.getElementById('set-vat-enabled').checked;
        VAT_PERCENT = Math.max(0, num(document.getElementById('set-vat-percent').value));

        applyPriceVars();
        savePrices();
        updateFormPreview();
        renderTable();
        pushCloudSnapshot('Cập nhật giá điện');
        closePriceModal();
        showToast('Đã lưu cài đặt giá điện mới và tính lại toàn bộ bảng!', 'success');
      });

      // Nhập số điện cục bộ từ file Excel tổng hợp (mỗi sheet một tháng)
      const readMonthSheet = (wb, month, year, list) => {
        const sheet = wb.SheetNames.find(n => Number((n.match(/th[aá]ng\s*(\d+)/i) || [])[1]) === month);
        if (!sheet) return { error: `File không có sheet tháng ${month}.` };
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: '', range: 0, blankrows: true });
        const title = rows.slice(0, 6).map(r => r.join(' ')).join(' ');
        const fileYear = Number((title.match(/năm\s*(\d{4})/i) || [])[1]);
        if (fileYear && fileYear !== year) return { error: `Sheet "${sheet}" ghi năm ${fileYear}, web đang chọn năm ${year}.` };
        const clean = v => String(v ?? '').trim().toUpperCase();
        const value = v => typeof v === 'number' && v >= 0 ? v : 0;
        const updates = new Map(), missing = [], total = { bt: 0, cd: 0, td: 0 };
        rows.forEach((r, n) => {
          if (!clean(r[2]).startsWith('PA') && !clean(r[3]).startsWith('PA')) return;
          const codes = [clean(r[3]), clean(r[2])].filter(Boolean);
          let st = null;
          for (const code of codes) {
            st = st || list.find(x => !updates.has(x.id) && [x.makh, x.makhNew].some(m => clean(m) === code));
          }
          // cột: E=BT, F=CD, G=TD, I=AS, K=PK, M=tiền CSPK, P=ghi chú, Q=giờ bơm
          const data = { bt: value(r[4]), cd: value(r[5]), td: value(r[6]), as: value(r[8]), slvc: value(r[10]), cspk: value(r[12]), note: String(r[15] ?? '').trim(), hours: value(r[16]) };
          if (!st) {
            if (data.bt || data.cd || data.td || data.as) missing.push(`Dòng ${n + 1}: ${String(r[1]).trim()} (${codes[0]})`);
            return;
          }
          updates.set(st.id, data);
          Object.keys(total).forEach(k => total[k] += data[k]);
        });
        return { sheet, updates, missing, total };
      };

      const xlsxInput = document.getElementById('quick-import-file');
      document.getElementById('btn-quick-import').addEventListener('click', () => {
        if (cloudState.role !== 'admin' || !canMutateData('nhập số từ Excel')) return;
        if (!cloudReady) { showToast('Chưa kết nối máy chủ, thử lại sau vài giây.', 'error'); return; }
        xlsxInput.value = '';
        xlsxInput.click();
      });
      xlsxInput.addEventListener('change', async () => {
        const file = xlsxInput.files[0];
        if (!file) return;
        try {
          const month = Number(document.getElementById('cfg-month').value);
          const year = Number(document.getElementById('cfg-year').value);
          const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
          const res = readMonthSheet(wb, month, year, stations);
          if (res.error) { alert(res.error); return; }
          if (!res.updates.size) { alert('Không khớp được mã khách hàng nào.'); return; }
          const miss = res.missing.length ? `\n\nCÓ SỐ nhưng KHÔNG tìm thấy trạm trên web (${res.missing.length}):\n${res.missing.slice(0, 8).join('\n')}` : '';
          const msg = `Sheet "${res.sheet}" → tháng ${month}/${year}\nKhớp ${res.updates.size} trạm\nBT: ${res.total.bt}   CD: ${res.total.cd}   TD: ${res.total.td}${miss}\n\nSố của tháng này trên web sẽ bị THAY bằng số trong file. Đồng ý?`;
          if (!confirm(msg)) return;
          stations.forEach(st => { if (res.updates.has(st.id)) Object.assign(st, res.updates.get(st.id)); });
          saveData();
          renderTable();
          updateFormPreview();
          showToast(`Đã nhập ${res.updates.size} trạm cho tháng ${month}/${year}.`, 'success');
        } catch (e) {
          console.error(e);
          alert('Không đọc được file Excel.');
        }
      });

      // Modal Thêm mới Mã KH / Trạm bơm
      const addCustomerModal = document.getElementById('add-customer-modal');
      const openAddCustomerModal = () => {
        if (!canMutateData('thêm mã khách hàng')) return;
        document.getElementById('add-customer-form').reset();
        document.getElementById('add-multiplier').value = 1;
        addCustomerModal.classList.remove('hidden');
        addCustomerModal.classList.add('flex');
        setTimeout(() => document.getElementById('add-makh').focus(), 50);
      };
      const closeAddCustomerModal = () => {
        addCustomerModal.classList.add('hidden');
        addCustomerModal.classList.remove('flex');
      };

      document.getElementById('btn-open-add-customer').addEventListener('click', openAddCustomerModal);
      document.getElementById('btn-close-add-modal').addEventListener('click', closeAddCustomerModal);
      document.getElementById('btn-cancel-add').addEventListener('click', closeAddCustomerModal);

      document.getElementById('add-customer-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const group = document.getElementById('add-group').value || GROUP_ORDER[0];
        const makh = document.getElementById('add-makh').value.trim();
        const makhNew = document.getElementById('add-makh-new').value.trim();
        const name = document.getElementById('add-name').value.trim();
        const multiplier = Math.max(1, num(document.getElementById('add-multiplier').value) || 1);
        const bt = num(document.getElementById('add-bt').value) * multiplier;
        const cd = num(document.getElementById('add-cd').value) * multiplier;
        const td = num(document.getElementById('add-td').value) * multiplier;
        const hours = num(document.getElementById('add-hours').value);

        if (!makh || !name) {
          showToast('Vui lòng nhập đầy đủ Mã khách hàng và Tên trạm bơm!', 'error');
          return;
        }

        const existed = stations.some(s => s.makh.toLowerCase() === makh.toLowerCase());
        if (existed) {
          showToast(`Mã khách hàng "${makh}" đã tồn tại trong danh sách!`, 'error');
          return;
        }

        const newStation = {
          id: 'custom_' + Date.now(),
          group,
          stt: String(stations.length + 1),
          name,
          makh,
          makhNew,
          bt,
          cd,
          td,
          as: 0,
          slvc: 0,
          cspk: 0,
          note: multiplier > 1 ? `HSN: x${multiplier}` : '',
          hours
        };

        stations.push(newStation);
        saveData();
        populateSelects();
        renderTable();
        closeAddCustomerModal();
        showToast(`Đã thêm mới "${name}" (${makh}) thành công!`, 'success');
      });
    });
  