(function () {
  const STORAGE_KEY = 'clinic_db_live_state_v1';

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.tables && parsed.tables.patients) return parsed;
      }
    } catch (_) {}
    return {
      tables: clone(window.CLINIC_DATA.initialSeed),
      logs: [
        { ts: '00:00:00', text: 'تمت تهيئة الجداول العشرة بالبيانات المتزامنة مع clinic_db_mysql.sql.' }
      ]
    };
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function addLog(text) {
    const now = new Date();
    const ts = now.toTimeString().slice(0, 8);
    state.logs.unshift({ ts, text });
    if (state.logs.length > 40) state.logs.pop();
    saveState();
  }

  function resetState() {
    state = {
      tables: clone(window.CLINIC_DATA.initialSeed),
      logs: [{ ts: new Date().toTimeString().slice(0, 8), text: 'أُعيد ضبط قاعدة البيانات إلى الحالة الأصلية المطابقة لملف SQL.' }]
    };
    saveState();
  }

  function mapBy(arr, key) {
    const m = {};
    arr.forEach((row) => { m[row[key]] = row; });
    return m;
  }

  function getQueries() {
    const t = state.tables;
    const specMap = mapBy(t.specialties, 'specialty_id');
    const docMap = mapBy(t.doctors, 'doctor_id');
    const patMap = mapBy(t.patients, 'patient_id');
    const apptMap = mapBy(t.appointments, 'appointment_id');
    const recMap = mapBy(t.medical_records, 'record_id');
    const medMap = mapBy(t.medications, 'medication_id');

    const paidByInvoice = {};
    t.payments.forEach((py) => {
      paidByInvoice[py.invoice_id] = round2((paidByInvoice[py.invoice_id] || 0) + Number(py.amount_paid));
    });

    // Q1: 5-table INNER JOIN completed visits
    const q1Rows = t.appointments
      .filter((a) => a.status === 'Completed')
      .map((a) => {
        const rec = t.medical_records.find((r) => r.appointment_id === a.appointment_id);
        const doc = docMap[a.doctor_id];
        return {
          appointment_id: a.appointment_id,
          patient_name: patMap[a.patient_id].full_name,
          doctor_name: doc.full_name,
          specialty_name: specMap[doc.specialty_id].specialty_name,
          appointment_date: a.appointment_date,
          appointment_time: a.appointment_time,
          diagnosis: rec ? rec.diagnosis : '—'
        };
      })
      .sort((a, b) => (a.appointment_date + a.appointment_time).localeCompare(b.appointment_date + b.appointment_time))
      .map(({ appointment_time, ...rest }) => rest);

    // Q2: 4-table LEFT JOIN doctors & billed revenue
    const q2Rows = t.doctors.map((d) => {
      const activeAppts = t.appointments.filter((a) => a.doctor_id === d.doctor_id && a.status !== 'Cancelled');
      const billed = activeAppts.reduce((sum, a) => {
        const inv = t.invoices.find((i) => i.appointment_id === a.appointment_id);
        return sum + (inv ? Number(inv.total_amount) : 0);
      }, 0);
      return {
        doctor_id: d.doctor_id,
        doctor_name: d.full_name,
        specialty_name: specMap[d.specialty_id].specialty_name,
        active_appts: activeAppts.length,
        billed_total: round2(billed).toFixed(2)
      };
    }).sort((a, b) => Number(b.billed_total) - Number(a.billed_total) || a.doctor_id - b.doctor_id);

    // Q3: 6-table INNER JOIN prescriptions detail
    const q3Rows = t.prescriptions.map((pr) => {
      const rec = recMap[pr.record_id];
      const appt = apptMap[rec.appointment_id];
      const med = medMap[pr.medication_id];
      return {
        patient_name: patMap[appt.patient_id].full_name,
        doctor_name: docMap[appt.doctor_id].full_name,
        appointment_date: appt.appointment_date,
        med_name: med.med_name,
        quantity_dispensed: pr.quantity_dispensed,
        unit_price: Number(med.unit_price).toFixed(2),
        line_total: round2(pr.quantity_dispensed * med.unit_price).toFixed(2)
      };
    }).sort((a, b) => a.appointment_date.localeCompare(b.appointment_date) || a.patient_name.localeCompare(b.patient_name));

    // Q4: Revenue per specialty
    const specRev = {};
    t.invoices.forEach((inv) => {
      const appt = apptMap[inv.appointment_id];
      const doc = docMap[appt.doctor_id];
      const spec = specMap[doc.specialty_id];
      if (!specRev[spec.specialty_id]) {
        specRev[spec.specialty_id] = { specialty_name: spec.specialty_name, count: 0, total: 0 };
      }
      specRev[spec.specialty_id].count += 1;
      specRev[spec.specialty_id].total = round2(specRev[spec.specialty_id].total + Number(inv.total_amount));
    });
    const q4Rows = Object.values(specRev)
      .map((s) => ({
        specialty_name: s.specialty_name,
        invoice_count: s.count,
        total_revenue: s.total.toFixed(2),
        avg_invoice: round2(s.total / s.count).toFixed(2)
      }))
      .sort((a, b) => Number(b.total_revenue) - Number(a.total_revenue));

    // Q5: Doctors HAVING COUNT > 5
    const q5Rows = t.doctors.map((d) => ({
      doctor_name: d.full_name,
      specialty_name: specMap[d.specialty_id].specialty_name,
      appointment_count: t.appointments.filter((a) => a.doctor_id === d.doctor_id).length
    })).filter((r) => r.appointment_count > 5);

    // Q6: Medications dispensed >= 4 units
    const medStats = {};
    t.prescriptions.forEach((pr) => {
      const med = medMap[pr.medication_id];
      if (!medStats[med.medication_id]) {
        medStats[med.medication_id] = { med_name: med.med_name, times: 0, qty: 0, unit_price: med.unit_price };
      }
      medStats[med.medication_id].times += 1;
      medStats[med.medication_id].qty += Number(pr.quantity_dispensed);
    });
    const q6Rows = Object.values(medStats)
      .filter((m) => m.qty >= 4)
      .map((m) => ({
        med_name: m.med_name,
        times_prescribed: m.times,
        total_qty: m.qty,
        avg_qty: round2(m.qty / m.times).toFixed(2),
        sales_value: round2(m.qty * m.unit_price).toFixed(2)
      }))
      .sort((a, b) => b.total_qty - a.total_qty);

    // Q7: Patients with NO payments (NOT EXISTS)
    const q7Rows = t.patients.filter((p) => {
      const appts = t.appointments.filter((a) => a.patient_id === p.patient_id);
      return !appts.some((a) => {
        const inv = t.invoices.find((i) => i.appointment_id === a.appointment_id);
        return inv && (paidByInvoice[inv.invoice_id] || 0) > 0;
      });
    }).map((p) => ({
      patient_id: p.patient_id,
      full_name: p.full_name,
      phone: p.phone,
      city: p.city
    }));

    // Q8: Highest collected revenue doctor
    const docCollected = {};
    t.payments.forEach((py) => {
      const inv = t.invoices.find((i) => i.invoice_id === py.invoice_id);
      const appt = apptMap[inv.appointment_id];
      docCollected[appt.doctor_id] = round2((docCollected[appt.doctor_id] || 0) + Number(py.amount_paid));
    });
    const maxCol = Math.max(0, ...Object.values(docCollected));
    const q8Rows = Object.entries(docCollected)
      .filter(([, total]) => Math.abs(total - maxCol) < 0.001)
      .map(([docId, total]) => {
        const d = docMap[Number(docId)];
        return {
          doctor_id: d.doctor_id,
          doctor_name: d.full_name,
          specialty_name: specMap[d.specialty_id].specialty_name,
          collected_revenue: total.toFixed(2)
        };
      });

    // V1: vw_DoctorSchedule
    const v1Rows = t.doctor_schedules
      .filter((ds) => docMap[ds.doctor_id].is_active === 1)
      .map((ds) => {
        const d = docMap[ds.doctor_id];
        return {
          doctor_name: d.full_name,
          specialty_name: specMap[d.specialty_id].specialty_name,
          day_of_week: ds.day_of_week,
          start_time: ds.start_time.slice(0, 5),
          end_time: ds.end_time.slice(0, 5),
          room_number: ds.room_number,
          consultation_fee: Number(d.consultation_fee).toFixed(2),
          active_appointments: t.appointments.filter((a) => a.doctor_id === d.doctor_id && a.status !== 'Cancelled').length
        };
      });

    // V2: vw_PatientBillingSummary (pre-aggregated payments to avoid duplication)
    const v2Rows = t.patients.map((p) => {
      const patAppts = t.appointments.filter((a) => a.patient_id === p.patient_id);
      let invCount = 0;
      let totalBilled = 0;
      let totalPaid = 0;
      patAppts.forEach((a) => {
        const inv = t.invoices.find((i) => i.appointment_id === a.appointment_id);
        if (inv) {
          invCount += 1;
          totalBilled += Number(inv.total_amount);
          totalPaid += paidByInvoice[inv.invoice_id] || 0;
        }
      });
      return {
        patient_id: p.patient_id,
        patient_name: p.full_name,
        phone: p.phone,
        invoices_count: invCount,
        total_billed: round2(totalBilled).toFixed(2),
        total_paid: round2(totalPaid).toFixed(2),
        balance_due: round2(totalBilled - totalPaid).toFixed(2)
      };
    });

    return [
      {
        id: 'Q1', group: 'joins', badge: 'INNER JOIN · 5 TABLES',
        title: 'المرضى وأطبائهم وتخصصاتهم وتشخيصاتهم للمواعيد المكتملة',
        explain: 'يربط 5 جداول مترابطة لإظهار تقرير الزيارات المكتملة الكامل دون أي بيانات مكررة.',
        sql: `SELECT a.appointment_id, p.full_name AS patient_name, d.full_name AS doctor_name,\n       s.specialty_name, a.appointment_date, mr.diagnosis\nFROM appointments a\nINNER JOIN patients p ON a.patient_id = p.patient_id\nINNER JOIN doctors d ON a.doctor_id = d.doctor_id\nINNER JOIN specialties s ON d.specialty_id = s.specialty_id\nINNER JOIN medical_records mr ON mr.appointment_id = a.appointment_id\nWHERE a.status = 'Completed'\nORDER BY a.appointment_date, a.appointment_time;`,
        rows: q1Rows
      },
      {
        id: 'Q2', group: 'joins', badge: 'LEFT JOIN · 4 TABLES',
        title: 'جميع الأطباء وعدد مواعيدهم الفعّالة وإجمالي الفواتير',
        explain: 'استخدام LEFT JOIN يُظهر حتى الأطباء الذين ليس لديهم أي موعد بعد (مثل د. عمر كعبي) بقيمة 0.',
        sql: `SELECT d.doctor_id, d.full_name AS doctor_name, s.specialty_name,\n       COUNT(a.appointment_id) AS active_appts,\n       COALESCE(SUM(i.total_amount), 0.00) AS billed_total\nFROM doctors d\nINNER JOIN specialties s ON d.specialty_id = s.specialty_id\nLEFT JOIN appointments a ON d.doctor_id = a.doctor_id AND a.status <> 'Cancelled'\nLEFT JOIN invoices i ON i.appointment_id = a.appointment_id\nGROUP BY d.doctor_id, d.full_name, s.specialty_name\nORDER BY billed_total DESC, d.doctor_id;`,
        rows: q2Rows
      },
      {
        id: 'Q3', group: 'joins', badge: 'INNER JOIN · 6 TABLES',
        title: 'تفاصيل الوصفات والأدوية المصروفة وقيمة كل بند',
        explain: 'يربط جدول الوصفات الوسيط بالسجلات والمواعيد والمرضى والأطباء والأدوية لحساب إجمالي كل سطر.',
        sql: `SELECT p.full_name AS patient_name, d.full_name AS doctor_name, a.appointment_date,\n       m.med_name, pr.quantity_dispensed, m.unit_price,\n       ROUND(pr.quantity_dispensed * m.unit_price, 2) AS line_total\nFROM prescriptions pr\nINNER JOIN medical_records mr ON mr.record_id = pr.record_id\nINNER JOIN appointments a ON a.appointment_id = mr.appointment_id\nINNER JOIN patients p ON p.patient_id = a.patient_id\nINNER JOIN doctors d ON d.doctor_id = a.doctor_id\nINNER JOIN medications m ON m.medication_id = pr.medication_id\nORDER BY a.appointment_date, p.full_name;`,
        rows: q3Rows
      },
      {
        id: 'Q4', group: 'agg', badge: 'SUM · AVG · COUNT',
        title: 'إجمالي الإيرادات ومتوسط قيمة الفاتورة لكل تخصص طبي',
        explain: 'يجمّع الفواتير حسب التخصص ويستخرج عدد الفواتير والمجموع والمتوسط.',
        sql: `SELECT s.specialty_name, COUNT(i.invoice_id) AS invoice_count,\n       ROUND(SUM(i.total_amount), 2) AS total_revenue,\n       ROUND(AVG(i.total_amount), 2) AS avg_invoice\nFROM specialties s\nINNER JOIN doctors d ON d.specialty_id = s.specialty_id\nINNER JOIN appointments a ON a.doctor_id = d.doctor_id\nINNER JOIN invoices i ON i.appointment_id = a.appointment_id\nGROUP BY s.specialty_id, s.specialty_name\nORDER BY total_revenue DESC;`,
        rows: q4Rows
      },
      {
        id: 'Q5', group: 'agg', badge: 'GROUP BY · HAVING',
        title: 'الأطباء الذين لديهم أكثر من 5 مواعيد',
        explain: 'يطبّق HAVING بعد التجميع لاختيار الأطباء الأكثر طلباً (د. طارق الخطيب: 6 مواعيد).',
        sql: `SELECT d.full_name AS doctor_name, s.specialty_name,\n       COUNT(a.appointment_id) AS appointment_count\nFROM doctors d\nINNER JOIN specialties s ON d.specialty_id = s.specialty_id\nINNER JOIN appointments a ON a.doctor_id = d.doctor_id\nGROUP BY d.doctor_id, d.full_name, s.specialty_name\nHAVING COUNT(a.appointment_id) > 5;`,
        rows: q5Rows
      },
      {
        id: 'Q6', group: 'agg', badge: 'HAVING · AVG',
        title: 'الأدوية التي صُرف منها 4 وحدات فأكثر',
        explain: 'يساعد إدارة الصيدلية على معرفة الأصناف الأسرع دوراناً وإجمالي قيمتها.',
        sql: `SELECT m.med_name, COUNT(pr.prescription_id) AS times_prescribed,\n       SUM(pr.quantity_dispensed) AS total_qty,\n       ROUND(AVG(pr.quantity_dispensed), 2) AS avg_qty,\n       ROUND(SUM(pr.quantity_dispensed * m.unit_price), 2) AS sales_value\nFROM medications m\nINNER JOIN prescriptions pr ON pr.medication_id = m.medication_id\nGROUP BY m.medication_id, m.med_name\nHAVING SUM(pr.quantity_dispensed) >= 4\nORDER BY total_qty DESC;`,
        rows: q6Rows
      },
      {
        id: 'Q7', group: 'sub', badge: 'SUBQUERY · NOT EXISTS',
        title: 'المرضى الذين لم يدفعوا أي فاتورة على الإطلاق',
        explain: 'استخدام NOT EXISTS أكثر أماناً من NOT IN عند احتمالية وجود قيم NULL.',
        sql: `SELECT p.patient_id, p.full_name, p.phone, p.city\nFROM patients p\nWHERE NOT EXISTS (\n    SELECT 1 FROM appointments a\n    INNER JOIN invoices i ON i.appointment_id = a.appointment_id\n    INNER JOIN payments py ON py.invoice_id = i.invoice_id\n    WHERE a.patient_id = p.patient_id\n)\nORDER BY p.patient_id;`,
        rows: q7Rows
      },
      {
        id: 'Q8', group: 'sub', badge: 'SUBQUERY · MAX',
        title: 'الطبيب صاحب أعلى دخل محصّل فعلياً من المدفوعات',
        explain: 'استعلام فرعي مزدوج يحسب مجموع التحصيل لكل طبيب ثم يقارن بالقيمة العظمى (يُظهر جميع المتعادلين إن وجدوا).',
        sql: `SELECT d.doctor_id, d.full_name AS doctor_name, s.specialty_name,\n       ROUND(SUM(py.amount_paid), 2) AS collected_revenue\nFROM doctors d\nINNER JOIN specialties s ON s.specialty_id = d.specialty_id\nINNER JOIN appointments a ON a.doctor_id = d.doctor_id\nINNER JOIN invoices i ON i.appointment_id = a.appointment_id\nINNER JOIN payments py ON py.invoice_id = i.invoice_id\nGROUP BY d.doctor_id, d.full_name, s.specialty_name\nHAVING SUM(py.amount_paid) = (\n    SELECT MAX(doc_total) FROM (\n        SELECT SUM(py2.amount_paid) AS doc_total\n        FROM appointments a2\n        INNER JOIN invoices i2 ON i2.appointment_id = a2.appointment_id\n        INNER JOIN payments py2 ON py2.invoice_id = i2.invoice_id\n        GROUP BY a2.doctor_id\n    ) AS totals\n);`,
        rows: q8Rows
      },
      {
        id: 'V1', group: 'views', badge: 'VIEW · vw_DoctorSchedule',
        title: 'عرض جدول الأطباء اليومي والأسبوعي',
        explain: 'يختصر ربط الأطباء والتخصصات والدوام وعدد المواعيد الفعّالة في استعلام يومي متكرر.',
        sql: `CREATE OR REPLACE VIEW vw_DoctorSchedule AS\nSELECT d.doctor_id, d.full_name AS doctor_name, s.specialty_name,\n       ds.day_of_week, ds.start_time, ds.end_time, ds.room_number,\n       d.consultation_fee,\n       (SELECT COUNT(*) FROM appointments a\n        WHERE a.doctor_id = d.doctor_id AND a.status IN ('Scheduled','Completed')) AS active_appointments\nFROM doctor_schedules ds\nINNER JOIN doctors d ON d.doctor_id = ds.doctor_id\nINNER JOIN specialties s ON s.specialty_id = d.specialty_id\nWHERE d.is_active = 1;`,
        rows: v1Rows
      },
      {
        id: 'V2', group: 'views', badge: 'VIEW · vw_PatientBillingSummary',
        title: 'عرض الملخص المالي لكل مريض (دون مضاعفة الدفعات)',
        explain: 'تجميع payments أولاً داخل استعلام فرعي يمنع تكرار قيمة الفاتورة إذا سُدّدت على أكثر من دفعة.',
        sql: `CREATE OR REPLACE VIEW vw_PatientBillingSummary AS\nSELECT p.patient_id, p.full_name AS patient_name, p.phone, p.city,\n       COUNT(DISTINCT i.invoice_id) AS invoices_count,\n       ROUND(COALESCE(SUM(i.total_amount), 0), 2) AS total_billed,\n       ROUND(COALESCE(SUM(COALESCE(pay.paid_sum, 0)), 0), 2) AS total_paid,\n       ROUND(COALESCE(SUM(i.total_amount - COALESCE(pay.paid_sum, 0)), 0), 2) AS balance_due\nFROM patients p\nLEFT JOIN appointments a ON a.patient_id = p.patient_id\nLEFT JOIN invoices i ON i.appointment_id = a.appointment_id\nLEFT JOIN (SELECT invoice_id, SUM(amount_paid) AS paid_sum FROM payments GROUP BY invoice_id) pay\n  ON pay.invoice_id = i.invoice_id\nGROUP BY p.patient_id, p.full_name, p.phone, p.city;`,
        rows: v2Rows
      }
    ];
  }

  function nextId(arr, key) {
    return arr.reduce((m, r) => Math.max(m, Number(r[key]) || 0), 0) + 1;
  }

  function bookAppointment(patientId, doctorId, date, time, reason) {
    const t = state.tables;
    const normTime = time.length === 5 ? `${time}:00` : time;
    const pat = t.patients.find((p) => p.patient_id === Number(patientId));
    const doc = t.doctors.find((d) => d.doctor_id === Number(doctorId) && d.is_active === 1);
    if (!pat) return { ok: false, msg: 'SQLSTATE 45000: Patient does not exist.' };
    if (!doc) return { ok: false, msg: 'SQLSTATE 45000: Doctor does not exist or is inactive.' };
    if (!date || !normTime || !reason.trim()) return { ok: false, msg: 'خطأ: يرجى تعبئة التاريخ والوقت وسبب الزيارة.' };

    const conflict = t.appointments.find((a) =>
      a.doctor_id === doc.doctor_id &&
      a.appointment_date === date &&
      a.appointment_time === normTime &&
      a.status !== 'Cancelled'
    );
    if (conflict) {
      addLog(`sp_BookAppointment رُفض: تعارض زمني مع الموعد #${conflict.appointment_id} للطبيب ${doc.full_name} (${date} ${normTime.slice(0, 5)}).`);
      return { ok: false, msg: `SQLSTATE 45000: Time conflict — ${doc.full_name} لديه موعد فعّال (#${conflict.appointment_id}) في ${date} الساعة ${normTime.slice(0, 5)}.` };
    }

    const id = nextId(t.appointments, 'appointment_id');
    t.appointments.push({
      appointment_id: id,
      patient_id: pat.patient_id,
      doctor_id: doc.doctor_id,
      appointment_date: date,
      appointment_time: normTime,
      visit_reason: reason.trim(),
      status: 'Scheduled'
    });
    addLog(`sp_BookAppointment نجح: أُضيف الموعد #${id} للمريض ${pat.full_name} مع ${doc.full_name}.`);
    saveState();
    return { ok: true, id, msg: `تم تنفيذ الإجراء بنجاح. p_new_appointment_id = ${id}\nالمريض: ${pat.full_name} | الطبيب: ${doc.full_name} | ${date} ${normTime.slice(0, 5)}` };
  }

  function recalcInvoiceStatus(inv) {
    const paid = state.tables.payments
      .filter((py) => py.invoice_id === inv.invoice_id)
      .reduce((s, py) => s + Number(py.amount_paid), 0);
    inv.total_amount = round2(Number(inv.consultation_amount) + Number(inv.medication_amount) - Number(inv.discount_amount));
    if (paid <= 0) inv.status = 'Unpaid';
    else if (paid + 0.001 >= inv.total_amount) inv.status = 'Paid';
    else inv.status = 'Partially Paid';
    return round2(paid);
  }

  function dispensePrescription(recordId, medicationId, qty, days) {
    const t = state.tables;
    const rec = t.medical_records.find((r) => r.record_id === Number(recordId));
    const med = t.medications.find((m) => m.medication_id === Number(medicationId));
    const q = Math.floor(Number(qty));
    const d = Math.floor(Number(days));
    if (!rec || !med || q <= 0 || d <= 0) return { ok: false, msg: 'تحقق من السجل والدواء والكمية والمدة.' };

    const dup = t.prescriptions.find((pr) => pr.record_id === rec.record_id && pr.medication_id === med.medication_id);
    if (dup) {
      addLog(`رفض uq_record_medication: الدواء ${med.med_name} مصروف مسبقاً في السجل #${rec.record_id}.`);
      return { ok: false, msg: `ERROR 1062: Duplicate entry — القيد uq_record_medication يمنع تكرار ${med.med_name} داخل نفس السجل #${rec.record_id}.` };
    }

    if (med.stock_qty < q) {
      addLog(`trg_BeforePrescriptionInsert_CheckStock أوقف الصرف: المطلوب ${q} والمتوفر ${med.stock_qty} من ${med.med_name}.`);
      return { ok: false, msg: `SQLSTATE 45000: Insufficient medication stock — المطلوب ${q} والمتوفر في المخزون ${med.stock_qty} فقط.` };
    }

    const oldStock = med.stock_qty;
    med.stock_qty -= q;
    const prId = nextId(t.prescriptions, 'prescription_id');
    t.prescriptions.push({
      prescription_id: prId,
      record_id: rec.record_id,
      medication_id: med.medication_id,
      dosage_instructions: 'حسب إرشادات الطبيب المعالج',
      duration_days: d,
      quantity_dispensed: q
    });

    const inv = t.invoices.find((i) => i.appointment_id === rec.appointment_id);
    let invNote = 'لا توجد فاتورة مرتبطة.';
    if (inv) {
      const oldStatus = inv.status;
      inv.medication_amount = round2(Number(inv.medication_amount) + q * Number(med.unit_price));
      const paid = recalcInvoiceStatus(inv);
      invNote = `الفاتورة #${inv.invoice_id}: أُضيف ${round2(q * med.unit_price).toFixed(2)} → الإجمالي ${inv.total_amount.toFixed(2)} (المدفوع ${paid.toFixed(2)}) | الحالة: ${oldStatus} ← ${inv.status}`;
    }

    addLog(`Trigger صرف وصفة #${prId}: خُصم ${q} من ${med.med_name} (${oldStock} ← ${med.stock_qty}). ${invNote}`);
    saveState();
    return { ok: true, msg: `تم الصرف وتفعيل المحفزين:\n• المخزون (${med.med_name}): ${oldStock} ← ${med.stock_qty}\n• ${invNote}` };
  }

  function recordPayment(invoiceId, amount, method) {
    const t = state.tables;
    const inv = t.invoices.find((i) => i.invoice_id === Number(invoiceId));
    const amt = round2(Number(amount));
    if (!inv || amt <= 0) return { ok: false, msg: 'تحقق من الفاتورة والمبلغ (> 0).' };

    const oldStatus = inv.status;
    const payId = nextId(t.payments, 'payment_id');
    const refNo = `PAY-2026-${String(payId).padStart(3, '0')}`;
    t.payments.push({
      payment_id: payId,
      invoice_id: inv.invoice_id,
      payment_date: new Date().toISOString().slice(0, 10),
      amount_paid: amt,
      payment_method: method,
      reference_no: refNo
    });
    const paid = recalcInvoiceStatus(inv);
    addLog(`trg_AfterPaymentInsert_UpdateInvoice: دفعة ${refNo} (${amt.toFixed(2)}) ← الفاتورة #${inv.invoice_id}: ${oldStatus} → ${inv.status}`);
    saveState();
    return { ok: true, msg: `سُجلت الدفعة ${refNo} بمبلغ ${amt.toFixed(2)} (${method}).\nإجمالي المدفوع: ${paid.toFixed(2)} / ${inv.total_amount.toFixed(2)}\nتحديث حالة الفاتورة تلقائياً: ${oldStatus} ← ${inv.status}` };
  }

  function testPermission(role, action) {
    const matrix = {
      clinic_receptionist: {
        'SELECT appointments': { ok: true, note: 'مسموح عبر GRANT SELECT ON clinic_db.appointments.' },
        'INSERT appointments': { ok: true, note: 'مسموح عبر GRANT INSERT ON clinic_db.appointments.' },
        'DELETE invoices': { ok: false, note: 'مرفوض (ERROR 1142): سُحبت الصلاحية عبر REVOKE INSERT, UPDATE, DELETE ON clinic_db.invoices.' },
        'INSERT prescriptions': { ok: false, note: 'مرفوض (ERROR 1142): صرف الوصفات محصور بمستخدم clinic_pharmacist.' },
        'SELECT vw_PatientBillingSummary': { ok: false, note: 'مرفوض (ERROR 1142): هذا العرض مخصّص للمدقق المالي clinic_auditor.' }
      },
      clinic_pharmacist: {
        'SELECT appointments': { ok: false, note: 'مرفوض (ERROR 1142): الصيدلي لا يطّلع على جدول المواعيد مباشرة.' },
        'INSERT appointments': { ok: false, note: 'مرفوض (ERROR 1142): الحجز صلاحية موظف الاستقبال.' },
        'DELETE invoices': { ok: false, note: 'مرفوض (ERROR 1142): لا صلاحيات مالية للصيدلي.' },
        'INSERT prescriptions': { ok: true, note: 'مسموح عبر GRANT SELECT, INSERT ON clinic_db.prescriptions.' },
        'SELECT vw_PatientBillingSummary': { ok: false, note: 'مرفوض (ERROR 1142): خاص بالمدقق المالي.' }
      },
      clinic_auditor: {
        'SELECT appointments': { ok: false, note: 'مرفوض (ERROR 1142): المدقق معزول عن الجداول الخام ويقرأ العروض فقط.' },
        'INSERT appointments': { ok: false, note: 'مرفوض (ERROR 1142): حساب قراءة فقط (Read-Only).' },
        'DELETE invoices': { ok: false, note: 'مرفوض (ERROR 1142): حساب قراءة فقط.' },
        'INSERT prescriptions': { ok: false, note: 'مرفوض (ERROR 1142): حساب قراءة فقط.' },
        'SELECT vw_PatientBillingSummary': { ok: true, note: 'مسموح عبر GRANT SELECT ON clinic_db.vw_PatientBillingSummary.' }
      }
    };
    const res = matrix[role][action];
    addLog(`فحص أمني: ${role} → ${action} : ${res.ok ? 'ALLOWED' : 'DENIED'}`);
    return res;
  }

  function runTransaction(shouldFail) {
    const t = state.tables;
    const snapAppts = t.appointments.length;
    const snapInvs = t.invoices.length;
    const doc = t.doctors.find((d) => d.doctor_id === 6);
    const apptDate = '2026-03-01';
    const timeMin = 12 * 60 + ((snapAppts - 20) * 15);
    const hh = String(Math.floor(timeMin / 60) % 24).padStart(2, '0');
    const mm = String(timeMin % 60).padStart(2, '0');
    const apptTime = `${hh}:${mm}:00`;

    if (shouldFail) {
      addLog(`START TRANSACTION → أُدرج موعد مؤقت ثم فشلت الفاتورة (chk_inv_net_positive) → ROLLBACK. لم يتغير أي سجل (${snapAppts}/${snapInvs}).`);
      return {
        ok: false,
        msg: `START TRANSACTION;\n1) INSERT INTO appointments ... (نجح مؤقتاً)\n2) INSERT INTO invoices (consultation_amount=140, discount_amount=200) → ERROR 3819: Check constraint chk_inv_net_positive violated!\n3) ROLLBACK;\nالنتيجة: أُلغيت الخطوة الأولى تماماً. عدد المواعيد = ${snapAppts} | عدد الفواتير = ${snapInvs}`
      };
    }

    const newApptId = nextId(t.appointments, 'appointment_id');
    const newInvId = nextId(t.invoices, 'invoice_id');
    t.appointments.push({
      appointment_id: newApptId,
      patient_id: 4,
      doctor_id: doc.doctor_id,
      appointment_date: apptDate,
      appointment_time: apptTime,
      visit_reason: 'متابعة حساسية الجلد (معاملة)',
      status: 'Scheduled'
    });
    t.invoices.push({
      invoice_id: newInvId,
      appointment_id: newApptId,
      issue_date: apptDate,
      consultation_amount: doc.consultation_fee,
      medication_amount: 0,
      discount_amount: 0,
      total_amount: doc.consultation_fee,
      status: 'Unpaid'
    });
    addLog(`START TRANSACTION → حجز موعد #${newApptId} + فاتورة #${newInvId} → COMMIT.`);
    saveState();
    return {
      ok: true,
      msg: `START TRANSACTION;\n1) INSERT INTO appointments → appointment_id = ${newApptId}\n2) INSERT INTO invoices → invoice_id = ${newInvId} (مبلغ ${doc.consultation_fee}.00)\n3) COMMIT;\nالنتيجة: حُفظ السجلان معاً. المواعيد: ${snapAppts} ← ${t.appointments.length} | الفواتير: ${snapInvs} ← ${t.invoices.length}`
    };
  }

  function phoneIndexLookup(queryPhone) {
    const patients = state.tables.patients;
    const clean = queryPhone.trim();
    if (!clean) return { found: null, scanSteps: 0, btreeSteps: 0, total: patients.length };

    let scanSteps = 0;
    let found = null;
    for (let i = 0; i < patients.length; i += 1) {
      scanSteps += 1;
      if (patients[i].phone === clean) {
        found = patients[i];
        break;
      }
    }

    const sorted = [...patients].sort((a, b) => a.phone.localeCompare(b.phone));
    let lo = 0;
    let hi = sorted.length - 1;
    let btreeSteps = 0;
    while (lo <= hi) {
      btreeSteps += 1;
      const mid = (lo + hi) >> 1;
      const cmp = sorted[mid].phone.localeCompare(clean);
      if (cmp === 0) break;
      if (cmp < 0) lo = mid + 1;
      else hi = mid - 1;
    }

    return { found, scanSteps, btreeSteps, total: patients.length };
  }

  function getStats() {
    const t = state.tables;
    const billed = round2(t.invoices.reduce((s, i) => s + Number(i.total_amount), 0));
    const paid = round2(t.payments.reduce((s, p) => s + Number(p.amount_paid), 0));
    return {
      tableCount: Object.keys(t).length,
      patients: t.patients.length,
      appointments: t.appointments.length,
      billed,
      paid,
      due: round2(billed - paid)
    };
  }

  window.CLINIC_ENGINE = {
    getState: () => state,
    resetState,
    getQueries,
    bookAppointment,
    dispensePrescription,
    recordPayment,
    testPermission,
    runTransaction,
    phoneIndexLookup,
    getStats,
    clearLogs: () => { state.logs = []; saveState(); }
  };
})();
