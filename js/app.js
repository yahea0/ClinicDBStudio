(function () {
  const DATA = window.CLINIC_DATA;
  const ENGINE = window.CLINIC_ENGINE;
  const ERD = window.CLINIC_ERD;

  const TABLE_ORDER = [
    'specialties', 'doctors', 'doctor_schedules', 'patients', 'appointments',
    'medical_records', 'medications', 'prescriptions', 'invoices', 'payments'
  ];

  const STATUS_CLASSES = {
    'Paid': 'solid',
    'Completed': 'solid',
    'Partially Paid': 'dashed',
    'Scheduled': 'dashed',
    'Unpaid': 'muted-pill',
    'Cancelled': 'muted-pill'
  };

  let activeTable = 'patients';
  let activeQGroup = 'all';
  let rawSqlText = '';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      toast(successMsg || 'تم النسخ');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast(successMsg || 'تم النسخ');
    }
  }

  // إدارة المظهر أبيض / أسود فقط
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    $('#metaThemeColor').setAttribute('content', theme === 'dark' ? '#000000' : '#ffffff');
    const icon = $('#themeIcon');
    if (theme === 'dark') {
      icon.innerHTML = `<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>`;
    } else {
      icon.innerHTML = `<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"></path>`;
    }
    try { localStorage.setItem('clinic_theme', theme); } catch (_) {}
    ERD.render($('#erdCanvas'));
  }

  function renderKPIs() {
    const s = ENGINE.getStats();
    $('#kpiStrip').innerHTML = `
      <div class="kpi-card"><span class="kpi-val">${s.tableCount}</span><span class="kpi-lbl">جداول علائقية (3NF)</span></div>
      <div class="kpi-card"><span class="kpi-val">${s.patients} / ${s.appointments}</span><span class="kpi-lbl">مرضى / مواعيد</span></div>
      <div class="kpi-card"><span class="kpi-val">${s.billed.toFixed(0)}</span><span class="kpi-lbl">إجمالي الفواتير</span></div>
      <div class="kpi-card"><span class="kpi-val">${s.paid.toFixed(0)}</span><span class="kpi-lbl">المحصّل (متبقٍ ${s.due.toFixed(0)})</span></div>
    `;
  }

  function renderStage1() {
    renderKPIs();
    $('#businessRulesList').innerHTML = DATA.businessRules.map((r) => `
      <li class="rule-item">
        <div class="rule-body">
          <span class="rule-idx">${String(r.id).padStart(2, '0')}</span>
          <span>${esc(r.text)}</span>
        </div>
        <button type="button" class="info-btn" data-info="${r.infoKey}" aria-label="شرح القاعدة ${r.id}">i</button>
      </li>
    `).join('');
    ERD.reset($('#erdCanvas'));
    ERD.render($('#erdCanvas'));
  }

  function renderStage2() {
    $('#relationalSchemaList').innerHTML = DATA.relationalSchema.map((t) => {
      const cols = t.cols.map((c) => {
        if (c.t === 'pk') return `<span class="pk-col">${esc(c.n)}</span>`;
        if (c.t === 'fk') return `<span class="fk-col" title="FK → ${esc(c.ref)}">${esc(c.n)}</span>`;
        if (c.t === 'fk-uq') return `<span class="fk-col" title="FK UQ (1:1) → ${esc(c.ref)}">${esc(c.n)}*</span>`;
        if (c.t === 'uq') return `<span>${esc(c.n)} [UQ]</span>`;
        return `<span>${esc(c.n)}</span>`;
      }).join(', ');
      return `<div class="schema-row"><span class="schema-name">${esc(t.name)}</span> ( ${cols} )</div>`;
    }).join('');

    $('#normalizationSteps').innerHTML = DATA.normalizationSteps.map((s) => `
      <div class="norm-card">
        <span class="norm-tag">${esc(s.stage)}</span>
        <h4>${esc(s.title)}</h4>
        <p>${esc(s.desc)}</p>
        <div class="norm-code">${esc(s.code)}</div>
      </div>
    `).join('');

    $('#normProofTable').innerHTML = `
      <thead><tr><th>Table</th><th>PK</th><th>1NF</th><th>2NF</th><th>3NF</th><th>ملاحظة</th></tr></thead>
      <tbody>${DATA.normProof.map((r) => `
        <tr>
          <td class="mono">${esc(r.table)}</td>
          <td class="mono">${esc(r.pk)}</td>
          <td>${esc(r.f1)}</td>
          <td>${esc(r.f2)}</td>
          <td>${esc(r.f3)}</td>
          <td>${esc(r.note)}</td>
        </tr>`).join('')}
      </tbody>`;
  }

  function renderTableHTML(rows, targetEl) {
    if (!rows || !rows.length) {
      targetEl.innerHTML = '<tbody><tr><td>لا توجد سجلات مطابقة.</td></tr></tbody>';
      return;
    }
    const cols = Object.keys(rows[0]);
    const head = `<thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>`;
    const body = `<tbody>${rows.map((row) => `<tr>${cols.map((c) => {
      const val = row[c];
      if (c === 'status' && STATUS_CLASSES[val]) {
        return `<td><span class="status-pill ${STATUS_CLASSES[val]}">${esc(val)}</span></td>`;
      }
      const isNum = typeof val === 'number' || /^\d+(\.\d{2})?$/.test(String(val)) || /^\d{4}-\d{2}-\d{2}$/.test(String(val)) || /^\d{2}:\d{2}/.test(String(val));
      return `<td class="${isNum ? 'num' : ''}">${esc(val)}</td>`;
    }).join('')}</tr>`).join('')}</tbody>`;
    targetEl.innerHTML = head + body;
  }

  function renderStage3() {
    const tables = ENGINE.getState().tables;
    $('#tableSelectorChips').innerHTML = TABLE_ORDER.map((name) => `
      <button type="button" class="glass-btn sm ${name === activeTable ? 'is-active' : ''}" data-table="${name}">
        ${name} (${tables[name].length})
      </button>
    `).join('');

    const rows = tables[activeTable];
    $('#activeTableMeta').innerHTML = `
      <span class="mono">${activeTable}</span>
      <span>${rows.length} سجل · ${Object.keys(rows[0] || {}).length} عمود</span>
    `;
    renderTableHTML(rows, $('#liveTableView'));
    $('#activeTableDDL').textContent = DATA.tableDDLs[activeTable] || '';
  }

  function runPhoneSearch() {
    const val = $('#phoneSearchInput').value;
    const res = ENGINE.phoneIndexLookup(val);
    const out = $('#phoneLookupResult');
    if (!val.trim()) {
      out.textContent = 'أدخل رقم هاتف مثل 0598211009.';
      return;
    }
    if (res.found) {
      out.textContent = `تم العثور على المريض: ${res.found.full_name} (${res.found.city} · فصيلة ${res.found.blood_type})\n• مسح كامل Full Table Scan: ${res.scanSteps} / ${res.total} خطوة (O(N))\n• بحث بالفهرس idx_patients_phone (B-Tree): ${res.btreeSteps} خطوات فقط (O(log N))`;
    } else {
      out.textContent = `لم يُعثر على رقم مطابق.\n• مسح كامل Full Table Scan: ${res.scanSteps} خطوة\n• بحث بالفهرس B-Tree: ${res.btreeSteps} خطوات`;
    }
  }

  function renderStage4() {
    const queries = ENGINE.getQueries().filter((q) => activeQGroup === 'all' || q.group === activeQGroup);
    $('#queriesContainer').innerHTML = queries.map((q) => {
      const cols = q.rows.length ? Object.keys(q.rows[0]) : [];
      const tableHtml = q.rows.length ? `
        <table class="data-table">
          <thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>${q.rows.map((row) => `<tr>${cols.map((c) => {
            const v = row[c];
            const isNum = typeof v === 'number' || /^\d+(\.\d{2})?$/.test(String(v));
            return `<td class="${isNum ? 'num' : ''}">${esc(v)}</td>`;
          }).join('')}</tr>`).join('')}</tbody>
        </table>` : '<div class="console-note">0 صفوف</div>';

      return `
        <article class="surface">
          <div class="surface-head">
            <div class="query-card-meta">
              <span class="query-badge">${esc(q.id)}</span>
              <span class="query-badge">${esc(q.badge)}</span>
            </div>
            <button type="button" class="glass-btn sm" data-copy-q="${esc(q.id)}">نسخ SQL</button>
          </div>
          <h3 style="margin:0 0 5px;font-size:14.5px;">${esc(q.title)}</h3>
          <p class="prose-sm">${esc(q.explain)} <span class="mono">(${q.rows.length} صف)</span></p>
          <div class="table-wrap">${tableHtml}</div>
          <details class="code-details">
            <summary>عرض نص الاستعلام SQL</summary>
            <pre class="sql-block" dir="ltr"><code>${esc(q.sql)}</code></pre>
          </details>
        </article>`;
    }).join('');

    $('#indexesContainer').innerHTML = DATA.indexesInfo.map((ix) => `
      <div class="norm-card" style="margin-bottom:8px;">
        <span class="norm-tag">INDEX</span>
        <h4 class="mono" dir="ltr" style="text-align:left;">${esc(ix.name)} ON ${esc(ix.table)}</h4>
        <p style="margin:0;">${esc(ix.reason)}</p>
      </div>
    `).join('');
  }

  function renderStage5() {
    const t = ENGINE.getState().tables;
    $('#spPatientSelect').innerHTML = t.patients.map((p) => `<option value="${p.patient_id}">${p.patient_id} — ${esc(p.full_name)}</option>`).join('');
    $('#spDoctorSelect').innerHTML = t.doctors.map((d) => `<option value="${d.doctor_id}">${d.doctor_id} — ${esc(d.full_name)}</option>`).join('');
    $('#trgRecordSelect').innerHTML = t.medical_records.map((r) => `<option value="${r.record_id}">سجل #${r.record_id} — ${esc(r.diagnosis)}</option>`).join('');
    $('#trgMedSelect').innerHTML = t.medications.map((m) => `<option value="${m.medication_id}">${esc(m.med_name)} (مخزون: ${m.stock_qty} · سعر: ${m.unit_price})</option>`).join('');
    $('#trgInvoiceSelect').innerHTML = t.invoices.map((i) => `<option value="${i.invoice_id}">فاتورة #${i.invoice_id} — ${Number(i.total_amount).toFixed(2)} (${i.status})</option>`).join('');

    const logs = ENGINE.getState().logs;
    $('#auditLog').innerHTML = logs.length
      ? logs.map((l) => `<div class="audit-item"><span class="audit-time">${esc(l.ts)}</span>${esc(l.text)}</div>`).join('')
      : '<div class="console-note">السجل فارغ.</div>';
  }

  function renderStage6() {
    const items = [
      'ملف التقرير الجامعي PDF بصفحة غلاف ووصف وقواعد عمل ومخطط ERD',
      'المخطط العلائقي Relational Schema وإثبات تطبيع الجداول إلى 3NF',
      'نصوص الاستعلامات المتقدمة (Joins / Aggregation / Subqueries / Views) مع نتائجها',
      'الإجراء المخزن sp_BookAppointment والمحفزات والفهارس',
      'مستخدمو الأمن (GRANT / REVOKE) ومعاملة (TRANSACTION / COMMIT / ROLLBACK)',
      'ملف السكريبت الجاهز للتشغيل المباشر: database/clinic_db_mysql.sql'
    ];
    $('#deliverableChecklist').innerHTML = items.map((txt, idx) => `
      <li>
        <div class="check-left"><span class="check-box">✓</span><span>${esc(txt)}</span></div>
        <span class="mono muted">${String(idx + 1).padStart(2, '0')}</span>
      </li>
    `).join('');
  }

  async function loadSqlFile() {
    try {
      const res = await fetch('./database/clinic_db_mysql.sql');
      if (!res.ok) throw new Error('HTTP');
      rawSqlText = await res.text();
      $('#fullSqlPreview').textContent = rawSqlText;
      const lines = rawSqlText.split('\n').length;
      const kb = (rawSqlText.length / 1024).toFixed(1);
      $('#sqlStats').textContent = `${lines} lines · ${kb} KB`;
    } catch (_) {
      $('#fullSqlPreview').textContent = 'تعذر قراءة الملف محلياً. شغّل التطبيق عبر HTTPS أو GitHub Pages أو خادم محلي.';
    }
  }

  function buildPrintableReport() {
    const univ = $('#covUniversity').value.trim() || 'الجامعة';
    const dept = $('#covDepartment').value.trim() || 'كلية تقنية المعلومات وعلوم الحاسوب';
    const course = $('#covCourse').value.trim() || 'قواعد البيانات العلائقية (SQL)';
    const student = $('#covStudent').value.trim() || 'اسم الطالب';
    const studentId = $('#covStudentId').value.trim() || '—';
    const instructor = $('#covInstructor').value.trim() || 'مدرس المساق';
    const today = new Date().toISOString().slice(0, 10);

    const rulesHtml = DATA.businessRules.map((r) => `<li><strong>(${r.id})</strong> ${esc(r.text)}</li>`).join('');
    const schemaHtml = DATA.relationalSchema.map((t) => {
      const c = t.cols.map((x) => x.t === 'pk' ? `<u><b>${esc(x.n)}</b></u>` : x.t === 'fk' || x.t === 'fk-uq' ? `<i>${esc(x.n)}</i>` : esc(x.n)).join(', ');
      return `<div style="font-family:monospace;font-size:8pt;direction:ltr;text-align:left;margin:1.5mm 0;"><b>${esc(t.name)}</b> ( ${c} )</div>`;
    }).join('');
    const normHtml = DATA.normalizationSteps.map((s) => `
      <div style="margin-bottom:3mm;">
        <b>${esc(s.stage)} — ${esc(s.title)}</b>
        <p style="margin:1mm 0;font-size:9pt;">${esc(s.desc)}</p>
        <div class="rpt-code">${esc(s.code)}</div>
      </div>`).join('');

    const proofRows = DATA.normProof.map((r) => `
      <tr><td style="font-family:monospace;">${esc(r.table)}</td><td style="font-family:monospace;">${esc(r.pk)}</td><td>${esc(r.f1)}</td><td>${esc(r.f2)}</td><td>${esc(r.f3)}</td><td>${esc(r.note)}</td></tr>
    `).join('');

    const queriesHtml = ENGINE.getQueries().map((q) => {
      const cols = q.rows.length ? Object.keys(q.rows[0]) : [];
      const rows = q.rows.map((row) => `<tr>${cols.map((c) => `<td>${esc(row[c])}</td>`).join('')}</tr>`).join('');
      return `
        <div class="rpt-shot-frame">
          <div class="rpt-shot-bar"><span>${esc(q.id)} · ${esc(q.badge)}</span><span>${q.rows.length} row(s) returned</span></div>
          <div style="font-weight:700;font-size:9.5pt;margin-bottom:1.5mm;">${esc(q.title)}</div>
          <div class="rpt-code">${esc(q.sql)}</div>
          <table class="rpt-table"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
        </div>`;
    }).join('');

    $('#printReport').innerHTML = `
      <section class="rpt-cover">
        <div>
          <div style="font-size:12pt;font-weight:600;">${esc(univ)}</div>
          <div style="font-size:10.5pt;margin-top:2mm;">${esc(dept)}</div>
        </div>
        <div>
          <div style="font-family:monospace;font-size:9pt;letter-spacing:0.15em;">DATABASE SYSTEMS PROJECT REPORT</div>
          <h1>نظام إدارة العيادات والمواعيد الطبية</h1>
          <div style="font-size:11pt;">Clinic Management Relational Database — MySQL 8.0 · 3NF</div>
        </div>
        <div class="rpt-cover-meta">
          <div><b>المساق:</b> ${esc(course)}</div>
          <div><b>المدرس:</b> ${esc(instructor)}</div>
          <div><b>اسم الطالب:</b> ${esc(student)}</div>
          <div><b>الرقم الجامعي:</b> ${esc(studentId)}</div>
          <div><b>عدد الجداول:</b> 10 جداول مترابطة</div>
          <div><b>تاريخ الإعداد:</b> ${today}</div>
        </div>
      </section>

      <section class="rpt-page-break">
        <h2 class="rpt-section-title">1. وصف المشروع وقواعد العمل (Business Rules)</h2>
        <p style="font-size:9.5pt;">تطوير قاعدة بيانات علائقية متكاملة لنظام إدارة العيادات والمواعيد الطبية، تتيح إدارة المرضى والأطباء والتخصصات وجداول الدوام والمواعيد والزيارات والسجلات الطبية والوصفات وصرف الأدوية والفواتير والمدفوعات المتعددة مع ضمان سلامة البيانات عبر القيود والمعاملات الذرية.</p>
        <ol style="font-size:9.2pt;padding-right:6mm;">${rulesHtml}</ol>

        <h2 class="rpt-section-title">2. مخطط الكيانات والعلاقات (ERD — Crow's Foot)</h2>
        <div class="rpt-erd-box">${ERD.buildSvg(true)}</div>
      </section>

      <section class="rpt-page-break">
        <h2 class="rpt-section-title">3. المخطط العلائقي (Relational Schema)</h2>
        ${schemaHtml}
        <h2 class="rpt-section-title">4. التطبيع (Normalization: UNF → 1NF → 2NF → 3NF)</h2>
        ${normHtml}
        <h2 class="rpt-section-title">5. مصفوفة إثبات 3NF لجميع الجداول</h2>
        <table class="rpt-table"><thead><tr><th>Table</th><th>PK</th><th>1NF</th><th>2NF</th><th>3NF</th><th>ملاحظة</th></tr></thead><tbody>${proofRows}</tbody></table>
      </section>

      <section class="rpt-page-break">
        <h2 class="rpt-section-title">6. الاستعلامات المتقدمة والعروض ونتائج التنفيذ</h2>
        ${queriesHtml}
        <h2 class="rpt-section-title">7. الفهارس المبررة والإجراءات المخزنة والأمن</h2>
        ${DATA.indexesInfo.map((ix) => `<p style="font-size:9pt;"><b>${esc(ix.name)} ON ${esc(ix.table)}:</b> ${esc(ix.reason)}</p>`).join('')}
        <div class="rpt-code">${esc(DATA.spBookCode)}</div>
        <p style="font-size:9pt;margin-top:3mm;">تم إنشاء مستخدمين فعليين (<b>clinic_receptionist</b>, <b>clinic_pharmacist</b>, <b>clinic_auditor</b>) وتطبيق <b>GRANT / REVOKE</b>، كما أُضيف مثال معاملة ذرية كاملة باستخدام <b>START TRANSACTION / COMMIT / ROLLBACK</b> في نهاية ملف <span style="font-family:monospace;">database/clinic_db_mysql.sql</span>.</p>
      </section>
    `;
  }

  function refreshAll() {
    renderKPIs();
    renderStage3();
    renderStage4();
    renderStage5();
  }

  function switchStage(num) {
    $$('.stage-panel').forEach((p) => p.classList.toggle('is-active', p.id === `stage-${num}`));
    $$('.dock-btn').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.stage) === Number(num)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openInfo(key) {
    const entry = DATA.infoEntries[key];
    if (!entry) return;
    $('#infoModalRef').textContent = entry.ref;
    $('#infoModalTitle').textContent = entry.title;
    $('#infoModalBody').innerHTML = entry.body;
    $('#infoModal').hidden = false;
  }

  function closeInfo() {
    $('#infoModal').hidden = true;
  }

  function bindEvents() {
    $$('.dock-btn').forEach((b) => b.addEventListener('click', () => switchStage(b.dataset.stage)));

    $('#btnThemeToggle').addEventListener('click', () => {
      const curr = document.documentElement.getAttribute('data-theme');
      applyTheme(curr === 'dark' ? 'light' : 'dark');
    });

    $('#btnResetState').addEventListener('click', () => {
      ENGINE.resetState();
      refreshAll();
      toast('تمت إعادة ضبط البيانات الأصلية');
    });

    document.addEventListener('click', (e) => {
      const infoBtn = e.target.closest('[data-info]');
      if (infoBtn) { openInfo(infoBtn.dataset.info); return; }

      const tableBtn = e.target.closest('[data-table]');
      if (tableBtn) {
        activeTable = tableBtn.dataset.table;
        renderStage3();
        return;
      }

      const qGroupBtn = e.target.closest('[data-qgroup]');
      if (qGroupBtn) {
        activeQGroup = qGroupBtn.dataset.qgroup;
        $$('#queryGroupFilter [data-qgroup]').forEach((el) => el.classList.toggle('is-active', el.dataset.qgroup === activeQGroup));
        renderStage4();
        return;
      }

      const copyQBtn = e.target.closest('[data-copy-q]');
      if (copyQBtn) {
        const q = ENGINE.getQueries().find((x) => x.id === copyQBtn.dataset.copyQ);
        if (q) copyText(q.sql, `تم نسخ استعلام ${q.id}`);
      }
    });

    $('#btnCloseInfo').addEventListener('click', closeInfo);
    $('#infoModal').addEventListener('click', (e) => { if (e.target.id === 'infoModal') closeInfo(); });

    $('#erdZoomIn').addEventListener('click', () => ERD.zoomIn($('#erdCanvas')));
    $('#erdZoomOut').addEventListener('click', () => ERD.zoomOut($('#erdCanvas')));
    $('#erdReset').addEventListener('click', () => ERD.reset($('#erdCanvas')));
    $('#erdExportSvg').addEventListener('click', () => { ERD.exportSvg(); toast('تم تصدير clinic_db_erd.svg'); });
    $('#erdExportPng').addEventListener('click', () => { ERD.exportPng(); toast('جارٍ تجهيز clinic_db_erd.png'); });

    $('#btnPhoneLookup').addEventListener('click', runPhoneSearch);

    $('#btnRunSP').addEventListener('click', () => {
      const res = ENGINE.bookAppointment(
        $('#spPatientSelect').value,
        $('#spDoctorSelect').value,
        $('#spDate').value,
        $('#spTime').value,
        $('#spReason').value
      );
      $('#spOutput').textContent = res.msg;
      refreshAll();
      toast(res.ok ? 'تم حجز الموعد' : 'رُفض الموعد بسبب تعارض أو خطأ');
    });

    $('#btnCopySP').addEventListener('click', () => copyText(DATA.spBookCode, 'تم نسخ كود sp_BookAppointment'));

    $('#btnRunRxTrigger').addEventListener('click', () => {
      const res = ENGINE.dispensePrescription(
        $('#trgRecordSelect').value,
        $('#trgMedSelect').value,
        $('#trgQty').value,
        $('#trgDays').value
      );
      $('#trgRxOutput').textContent = res.msg;
      refreshAll();
      toast(res.ok ? 'تم صرف الوصفة وتحديث الفاتورة' : 'أُوقف الصرف بواسطة القيد/المحفز');
    });

    $('#btnRunPayTrigger').addEventListener('click', () => {
      const res = ENGINE.recordPayment(
        $('#trgInvoiceSelect').value,
        $('#trgPayAmount').value,
        $('#trgPayMethod').value
      );
      $('#trgPayOutput').textContent = res.msg;
      refreshAll();
      toast(res.ok ? 'تم تسجيل الدفعة وتحديث الحالة' : 'تحقق من القيمة');
    });

    $('#btnTestPermission').addEventListener('click', () => {
      const role = $('#secRoleSelect').value;
      const action = $('#secActionSelect').value;
      const res = ENGINE.testPermission(role, action);
      $('#secOutput').textContent = `${role} → ${action}\nالنتيجة: ${res.ok ? 'مسموح (ALLOWED)' : 'ممنوع (DENIED)'}\nالتفسير: ${res.note}`;
      renderStage5();
    });

    $('#btnTxCommit').addEventListener('click', () => {
      const res = ENGINE.runTransaction(false);
      $('#txOutput').textContent = res.msg;
      refreshAll();
      toast('COMMIT نجح');
    });

    $('#btnTxRollback').addEventListener('click', () => {
      const res = ENGINE.runTransaction(true);
      $('#txOutput').textContent = res.msg;
      renderStage5();
      toast('ROLLBACK: حُفظت سلامة البيانات');
    });

    $('#btnClearLog').addEventListener('click', () => { ENGINE.clearLogs(); renderStage5(); });

    $('#btnPrintReport').addEventListener('click', () => {
      buildPrintableReport();
      setTimeout(() => window.print(), 120);
    });

    $('#btnDownloadSql').addEventListener('click', async () => {
      if (!rawSqlText) await loadSqlFile();
      if (!rawSqlText) { toast('تعذر تحميل ملف SQL'); return; }
      const blob = new Blob([rawSqlText], { type: 'text/sql;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'clinic_db_mysql.sql';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast('تم تحميل clinic_db_mysql.sql');
    });

    $('#btnCopyAllSql').addEventListener('click', async () => {
      if (!rawSqlText) await loadSqlFile();
      if (rawSqlText) copyText(rawSqlText, 'تم نسخ ملف SQL كاملاً');
    });
  }

  function init() {
    let savedTheme = 'dark';
    try { savedTheme = localStorage.getItem('clinic_theme') || 'dark'; } catch (_) {}
    applyTheme(savedTheme);
    renderStage1();
    renderStage2();
    renderStage3();
    renderStage4();
    renderStage5();
    renderStage6();
    runPhoneSearch();
    bindEvents();
    loadSqlFile();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
