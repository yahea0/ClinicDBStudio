(function () {
  const ENTITIES = [
    {
      name: 'specialties', x: 30, y: 30, w: 230, cols: [
        ['PK', 'specialty_id INT'],
        ['UQ', 'specialty_name'],
        ['', 'department_floor'],
        ['', 'description']
      ]
    },
    {
      name: 'doctors', x: 320, y: 30, w: 240, cols: [
        ['PK', 'doctor_id INT'],
        ['FK', 'specialty_id INT'],
        ['', 'full_name VARCHAR'],
        ['UQ', 'license_number'],
        ['UQ', 'phone / email'],
        ['', 'consultation_fee'],
        ['', 'hire_date / is_active']
      ]
    },
    {
      name: 'doctor_schedules', x: 620, y: 30, w: 230, cols: [
        ['PK', 'schedule_id INT'],
        ['FK', 'doctor_id INT'],
        ['', 'day_of_week ENUM'],
        ['', 'start_time TIME'],
        ['', 'end_time TIME'],
        ['', 'room_number']
      ]
    },
    {
      name: 'patients', x: 900, y: 30, w: 230, cols: [
        ['PK', 'patient_id INT'],
        ['UQ', 'national_id'],
        ['', 'full_name VARCHAR'],
        ['', 'gender / birth_date'],
        ['IX', 'phone VARCHAR'],
        ['', 'blood_type ENUM'],
        ['', 'city / created_at']
      ]
    },
    {
      name: 'invoices', x: 30, y: 310, w: 240, cols: [
        ['PK', 'invoice_id INT'],
        ['FK*', 'appointment_id UQ'],
        ['', 'issue_date DATE'],
        ['', 'consultation_amount'],
        ['', 'medication_amount'],
        ['', 'discount_amount'],
        ['GEN', 'total_amount / status']
      ]
    },
    {
      name: 'appointments', x: 445, y: 305, w: 250, cols: [
        ['PK', 'appointment_id INT'],
        ['FK', 'patient_id INT'],
        ['FK', 'doctor_id INT'],
        ['IX', 'appointment_date'],
        ['IX', 'appointment_time'],
        ['', 'visit_reason'],
        ['', 'status CHECK']
      ]
    },
    {
      name: 'medical_records', x: 880, y: 305, w: 250, cols: [
        ['PK', 'record_id INT'],
        ['FK*', 'appointment_id UQ'],
        ['', 'diagnosis VARCHAR'],
        ['', 'symptoms VARCHAR'],
        ['', 'blood_pressure'],
        ['', 'temperature_c'],
        ['', 'doctor_notes']
      ]
    },
    {
      name: 'payments', x: 30, y: 560, w: 240, cols: [
        ['PK', 'payment_id INT'],
        ['FK', 'invoice_id INT'],
        ['', 'payment_date DATE'],
        ['', 'amount_paid'],
        ['', 'payment_method'],
        ['UQ', 'reference_no']
      ]
    },
    {
      name: 'prescriptions', x: 495, y: 565, w: 250, cols: [
        ['PK', 'prescription_id INT'],
        ['FK', 'record_id INT'],
        ['FK', 'medication_id INT'],
        ['', 'dosage_instructions'],
        ['', 'duration_days'],
        ['', 'quantity_dispensed']
      ]
    },
    {
      name: 'medications', x: 880, y: 565, w: 250, cols: [
        ['PK', 'medication_id INT'],
        ['UQ', 'med_name VARCHAR'],
        ['', 'generic_name'],
        ['', 'dosage_form'],
        ['', 'unit_price DECIMAL'],
        ['', 'stock_qty / reorder']
      ]
    }
  ];

  // خطوط متعامدة بالكامل بدون أي تقاطع فوق الجداول
  const RELATIONS = [
    { d: 'M 260 100 L 320 100', lbl: '1:N', lx: 290, ly: 90, p1: [268, 100, 'v'], p2: [320, 100, 'crow-l'] },
    { d: 'M 560 115 L 620 115', lbl: '1:N', lx: 590, ly: 105, p1: [568, 115, 'v'], p2: [620, 115, 'crow-l'] },
    { d: 'M 480 218 L 480 305', lbl: '1:N', lx: 498, ly: 266, p1: [480, 226, 'h'], p2: [480, 305, 'crow-d'] },
    { d: 'M 1015 218 L 1015 274 L 640 274 L 640 305', lbl: '1:N', lx: 828, ly: 266, p1: [1015, 226, 'h'], p2: [640, 305, 'crow-d'] },
    { d: 'M 445 408 L 270 408', lbl: '1:1', lx: 358, ly: 398, p1: [437, 408, 'v'], p2: [278, 408, 'v'] },
    { d: 'M 695 408 L 880 408', lbl: '1:1', lx: 788, ly: 398, p1: [703, 408, 'v'], p2: [872, 408, 'v'] },
    { d: 'M 150 500 L 150 560', lbl: '1:N', lx: 168, ly: 534, p1: [150, 508, 'h'], p2: [150, 560, 'crow-d'] },
    { d: 'M 940 494 L 940 536 L 620 536 L 620 565', lbl: '1:N (M:N)', lx: 780, ly: 528, p1: [940, 502, 'h'], p2: [620, 565, 'crow-d'] },
    { d: 'M 880 650 L 745 650', lbl: '1:N (M:N)', lx: 812, ly: 640, p1: [872, 650, 'v'], p2: [745, 650, 'crow-r'] }
  ];

  function drawMarker(pt, stroke) {
    const [x, y, kind] = pt;
    if (kind === 'v') {
      return `<line x1="${x}" y1="${y - 7}" x2="${x}" y2="${y + 7}" stroke="${stroke}" stroke-width="1.6"/>` +
             `<line x1="${x - 5}" y1="${y - 7}" x2="${x - 5}" y2="${y + 7}" stroke="${stroke}" stroke-width="1.2" opacity="0.65"/>`;
    }
    if (kind === 'h') {
      return `<line x1="${x - 7}" y1="${y}" x2="${x + 7}" y2="${y}" stroke="${stroke}" stroke-width="1.6"/>` +
             `<line x1="${x - 7}" y1="${y + 5}" x2="${x + 7}" y2="${y + 5}" stroke="${stroke}" stroke-width="1.2" opacity="0.65"/>`;
    }
    if (kind === 'crow-l') {
      return `<path d="M ${x - 10} ${y} L ${x} ${y - 7} M ${x - 10} ${y} L ${x} ${y + 7}" stroke="${stroke}" stroke-width="1.6" fill="none"/>`;
    }
    if (kind === 'crow-r') {
      return `<path d="M ${x + 10} ${y} L ${x} ${y - 7} M ${x + 10} ${y} L ${x} ${y + 7}" stroke="${stroke}" stroke-width="1.6" fill="none"/>`;
    }
    if (kind === 'crow-d') {
      return `<path d="M ${x} ${y - 10} L ${x - 7} ${y} M ${x} ${y - 10} L ${x + 7} ${y}" stroke="${stroke}" stroke-width="1.6" fill="none"/>`;
    }
    return '';
  }

  function buildSvg(forPrint) {
    const light = forPrint || document.documentElement.getAttribute('data-theme') === 'light';
    const bg = light ? '#ffffff' : '#000000';
    const card = light ? '#fafafa' : '#0d0d0d';
    const headBg = light ? '#000000' : '#ffffff';
    const headInk = light ? '#ffffff' : '#000000';
    const ink = light ? '#000000' : '#ffffff';
    const inkSub = light ? '#404040' : '#b8b8b8';
    const line = light ? '#1a1a1a' : '#d4d4d4';
    const rule = light ? '#cccccc' : '#262626';

    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1160 760" width="1160" height="760" style="display:block;font-family:'IBM Plex Mono',monospace;">`;
    out += `<rect width="1160" height="760" fill="${bg}"/>`;

    RELATIONS.forEach((r) => {
      out += `<path d="${r.d}" fill="none" stroke="${line}" stroke-width="1.5"/>`;
      out += drawMarker(r.p1, line);
      out += drawMarker(r.p2, line);
      out += `<rect x="${r.lx - 26}" y="${r.ly - 10}" width="52" height="14" rx="3" fill="${bg}"/>`;
      out += `<text x="${r.lx}" y="${r.ly + 1}" text-anchor="middle" font-size="9.5" fill="${inkSub}">${r.lbl}</text>`;
    });

    ENTITIES.forEach((e) => {
      const headerH = 30;
      const rowH = 22;
      const h = headerH + e.cols.length * rowH + 6;
      out += `<g>`;
      out += `<rect x="${e.x}" y="${e.y}" width="${e.w}" height="${h}" rx="6" fill="${card}" stroke="${ink}" stroke-width="1.3"/>`;
      out += `<path d="M ${e.x} ${e.y + 6} Q ${e.x} ${e.y} ${e.x + 6} ${e.y} L ${e.x + e.w - 6} ${e.y} Q ${e.x + e.w} ${e.y} ${e.x + e.w} ${e.y + 6} L ${e.x + e.w} ${e.y + headerH} L ${e.x} ${e.y + headerH} Z" fill="${headBg}"/>`;
      out += `<text x="${e.x + 12}" y="${e.y + 19}" font-size="12" font-weight="600" fill="${headInk}">${e.name}</text>`;

      e.cols.forEach((c, idx) => {
        const cy = e.y + headerH + idx * rowH;
        if (idx > 0) {
          out += `<line x1="${e.x + 8}" y1="${cy}" x2="${e.x + e.w - 8}" y2="${cy}" stroke="${rule}" stroke-width="0.7"/>`;
        }
        if (c[0]) {
          out += `<text x="${e.x + 10}" y="${cy + 15}" font-size="9.5" font-weight="600" fill="${ink}">${c[0]}</text>`;
        }
        out += `<text x="${e.x + 42}" y="${cy + 15}" font-size="10.5" fill="${c[0] === 'PK' ? ink : inkSub}">${c[1]}</text>`;
      });
      out += `</g>`;
    });

    out += `<text x="1130" y="746" text-anchor="end" font-size="10" fill="${inkSub}">clinic_db — Crow's Foot ERD · 10 Entities · 3NF</text>`;
    out += `</svg>`;
    return out;
  }

  let scale = 0.72;

  function render(container) {
    if (!container) return;
    container.innerHTML = buildSvg(false);
    container.style.transform = `scale(${scale})`;
  }

  function setScale(next, container) {
    scale = Math.max(0.4, Math.min(1.6, Math.round(next * 100) / 100));
    if (container) container.style.transform = `scale(${scale})`;
  }

  function exportSvg() {
    const svg = buildSvg(true);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clinic_db_erd.svg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportPng() {
    const svg = buildSvg(true);
    const img = new Image();
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2320;
      canvas.height = 1520;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = 'clinic_db_erd.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(pngUrl);
      }, 'image/png');
    };
    img.src = url;
  }

  window.CLINIC_ERD = {
    buildSvg,
    render,
    zoomIn: (c) => setScale(scale + 0.14, c),
    zoomOut: (c) => setScale(scale - 0.14, c),
    reset: (c) => setScale(window.innerWidth < 600 ? 0.52 : 0.78, c),
    exportSvg,
    exportPng
  };
})();
