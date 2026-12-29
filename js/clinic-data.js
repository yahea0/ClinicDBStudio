window.CLINIC_DATA = {
  businessRules: [
    {
      id: 1,
      text: 'كل طبيب يتبع تخصصاً طبياً واحداً فقط، بينما يضم التخصص الواحد عدة أطباء (علاقة 1:N).',
      infoKey: 'rule-1'
    },
    {
      id: 2,
      text: 'كل طبيب يملك جدول دوام أسبوعياً قد يشمل عدة أيام وفترات، ولا يتكرر نفس وقت البدء للطبيب في اليوم ذاته.',
      infoKey: 'rule-2'
    },
    {
      id: 3,
      text: 'يمتلك كل مريض رقم هوية وطنياً فريداً، ولا يُشترط تفرد رقم الهاتف لاحتمال اشتراك أفراد العائلة بنفس الرقم.',
      infoKey: 'rule-3'
    },
    {
      id: 4,
      text: 'الموعد الواحد يربط مريضاً واحداً بطبيب واحد في تاريخ ووقت محددين وحالة ضمن: Scheduled أو Completed أو Cancelled.',
      infoKey: 'rule-4'
    },
    {
      id: 5,
      text: 'لا يُسمح للطبيب بوجود موعدين فعّالين (غير ملغيين) في نفس التاريخ والساعة، ويُفرض ذلك عبر الإجراء المخزن sp_BookAppointment.',
      infoKey: 'rule-5'
    },
    {
      id: 6,
      text: 'ينتج عن الموعد المكتمل سجل طبي واحد فقط يوثق الأعراض والتشخيص والعلامات الحيوية (علاقة 1:1 عبر قيد UNIQUE).',
      infoKey: 'rule-6'
    },
    {
      id: 7,
      text: 'قد يتضمن السجل الطبي عدة أدوية، وقد يُصرف الدواء في عدة سجلات؛ لذا فُكّت علاقة M:N عبر الجدول الوسيط prescriptions.',
      infoKey: 'rule-7'
    },
    {
      id: 8,
      text: 'تُمنع عملية صرف أي دواء إذا لم تتوفر كميته في المخزون، وعند نجاح الصرف تُخصم الكمية تلقائياً وتُحدّث الفاتورة.',
      infoKey: 'rule-8'
    },
    {
      id: 9,
      text: 'لكل موعد فاتورة واحدة كحد أقصى (علاقة 1:1) تحفظ قيمة الكشفية وقت الحجز، ويُحسب الإجمالي تلقائياً كعمود STORED.',
      infoKey: 'rule-9'
    },
    {
      id: 10,
      text: 'تدعم الفاتورة الواحدة عدة دفعات (نقد، بطاقة، تحويل، أو تأمين)، وتتحدث حالة الفاتورة تلقائياً بعد كل دفعة عبر Trigger.',
      infoKey: 'rule-10'
    }
  ],

  relationalSchema: [
    { name: 'specialties', cols: [{ n: 'specialty_id', t: 'pk' }, { n: 'specialty_name', t: 'uq' }, { n: 'department_floor' }, { n: 'description' }] },
    { name: 'doctors', cols: [{ n: 'doctor_id', t: 'pk' }, { n: 'specialty_id', t: 'fk', ref: 'specialties' }, { n: 'full_name' }, { n: 'license_number', t: 'uq' }, { n: 'phone', t: 'uq' }, { n: 'email', t: 'uq' }, { n: 'consultation_fee' }, { n: 'hire_date' }, { n: 'is_active' }] },
    { name: 'doctor_schedules', cols: [{ n: 'schedule_id', t: 'pk' }, { n: 'doctor_id', t: 'fk', ref: 'doctors' }, { n: 'day_of_week' }, { n: 'start_time' }, { n: 'end_time' }, { n: 'room_number' }] },
    { name: 'patients', cols: [{ n: 'patient_id', t: 'pk' }, { n: 'national_id', t: 'uq' }, { n: 'full_name' }, { n: 'gender' }, { n: 'birth_date' }, { n: 'phone' }, { n: 'blood_type' }, { n: 'city' }, { n: 'created_at' }] },
    { name: 'appointments', cols: [{ n: 'appointment_id', t: 'pk' }, { n: 'patient_id', t: 'fk', ref: 'patients' }, { n: 'doctor_id', t: 'fk', ref: 'doctors' }, { n: 'appointment_date' }, { n: 'appointment_time' }, { n: 'visit_reason' }, { n: 'status' }, { n: 'created_at' }] },
    { name: 'medical_records', cols: [{ n: 'record_id', t: 'pk' }, { n: 'appointment_id', t: 'fk-uq', ref: 'appointments' }, { n: 'diagnosis' }, { n: 'symptoms' }, { n: 'blood_pressure' }, { n: 'temperature_c' }, { n: 'doctor_notes' }, { n: 'recorded_at' }] },
    { name: 'medications', cols: [{ n: 'medication_id', t: 'pk' }, { n: 'med_name', t: 'uq' }, { n: 'generic_name' }, { n: 'dosage_form' }, { n: 'unit_price' }, { n: 'stock_qty' }, { n: 'reorder_level' }] },
    { name: 'prescriptions', cols: [{ n: 'prescription_id', t: 'pk' }, { n: 'record_id', t: 'fk', ref: 'medical_records' }, { n: 'medication_id', t: 'fk', ref: 'medications' }, { n: 'dosage_instructions' }, { n: 'duration_days' }, { n: 'quantity_dispensed' }] },
    { name: 'invoices', cols: [{ n: 'invoice_id', t: 'pk' }, { n: 'appointment_id', t: 'fk-uq', ref: 'appointments' }, { n: 'issue_date' }, { n: 'consultation_amount' }, { n: 'medication_amount' }, { n: 'discount_amount' }, { n: 'total_amount [GEN]' }, { n: 'status' }] },
    { name: 'payments', cols: [{ n: 'payment_id', t: 'pk' }, { n: 'invoice_id', t: 'fk', ref: 'invoices' }, { n: 'payment_date' }, { n: 'amount_paid' }, { n: 'payment_method' }, { n: 'reference_no', t: 'uq' }] }
  ],

  normalizationSteps: [
    {
      stage: 'UNF — غير مطبّع',
      title: 'نموذج فاتورة وزيارة مجمّع في جدول واحد',
      desc: 'تظهر قيم متكررة داخل الخلية الواحدة (أكثر من دواء وسعر وكمية) مع تكرار اسم المريض والطبيب والتخصص في كل صف، ما يسبّب شذوذ الإضافة والتعديل والحذف.',
      code: 'VisitSheet(appointment_id, appt_date, patient_name, patient_phone, doctor_name, specialty_name, dept_floor, diagnosis, [med_name, unit_price, qty, dosage], invoice_total)'
    },
    {
      stage: '1NF — الشكل الطبيعي الأول',
      title: 'إزالة المجموعات المتكررة وجعل كل قيمة ذرّية',
      desc: 'نفصل كل دواء مصروف في سطر مستقل، فتصبح كل خلية تحتوي قيمة مفردة واحدة، ويكون المفتاح المركّب (appointment_id, medication_id).',
      code: 'VisitSheet_1NF(PK: appointment_id, PK: medication_id | appt_date, patient_id, patient_name, doctor_id, doctor_name, specialty_name, dept_floor, diagnosis, med_name, unit_price, qty, dosage)'
    },
    {
      stage: '2NF — الشكل الطبيعي الثاني',
      title: 'إزالة الاعتماديات الجزئية على جزء من المفتاح المركّب',
      desc: 'اسم الدواء وسعره يعتمدان فقط على medication_id، وبيانات الموعد والمريض والطبيب تعتمد فقط على appointment_id؛ لذا نفصلها في جداول مستقلة.',
      code: 'Appointments_2NF(PK: appointment_id | appt_date, patient_id, patient_name, doctor_id, doctor_name, specialty_name, dept_floor, diagnosis)\nMedications(PK: medication_id | med_name, generic_name, unit_price, stock_qty)\nPrescriptions(PK: prescription_id | FK: record_id, FK: medication_id, qty, duration_days, dosage_instructions)'
    },
    {
      stage: '3NF — الشكل الطبيعي الثالث',
      title: 'إزالة الاعتماديات المتعدية (Transitive Dependencies)',
      desc: 'الطابق department_floor يعتمد على specialty_id وليس على appointment_id؛ واسم الطبيب يعتمد على doctor_id؛ وبيانات المريض تعتمد على patient_id. بفصلها تتحقق 3NF بالكامل.',
      code: 'specialties(specialty_id PK, specialty_name, department_floor)\ndoctors(doctor_id PK, specialty_id FK, full_name, consultation_fee)\npatients(patient_id PK, national_id, full_name, phone, city)\nappointments(appointment_id PK, patient_id FK, doctor_id FK, appointment_date, appointment_time, status)\nmedical_records(record_id PK, appointment_id FK UQ, diagnosis, symptoms)\ninvoices(invoice_id PK, appointment_id FK UQ, consultation_amount, medication_amount, discount_amount, total_amount GENERATED)'
    }
  ],

  normProof: [
    { table: 'specialties', pk: 'specialty_id', f1: 'ذرّية', f2: 'مفتاح مفرد', f3: 'لا توجد متعدية', note: 'کل صفة تصف التخصص فقط' },
    { table: 'doctors', pk: 'doctor_id', f1: 'ذرّية', f2: 'مفتاح مفرد', f3: 'مفصول للتخصص', note: 'استُبدل اسم التخصص بـ specialty_id' },
    { table: 'doctor_schedules', pk: 'schedule_id', f1: 'ذرّية', f2: 'مفتاح بديل + مفرد', f3: 'لا توجد متعدية', note: 'الوقت والغرفة مرتبطان بالفترة' },
    { table: 'patients', pk: 'patient_id', f1: 'ذرّية', f2: 'مفتاح مفرد', f3: 'لا توجد متعدية', note: 'المدينة نص مرجعي بسيط' },
    { table: 'appointments', pk: 'appointment_id', f1: 'ذرّية', f2: 'مفتاح مفرد', f3: 'لا توجد متعدية', note: 'بيانات المريض والطبيب بمفاتيح أجنبية' },
    { table: 'medical_records', pk: 'record_id', f1: 'ذرّية', f2: 'مفتاح مفرد', f3: 'لا توجد متعدية', note: 'تصف الزيارة الفعلية فقط (1:1)' },
    { table: 'medications', pk: 'medication_id', f1: 'ذرّية', f2: 'مفتاح مفرد', f3: 'لا توجد متعدية', note: 'كتالوج الأدوية والمخزون' },
    { table: 'prescriptions', pk: 'prescription_id', f1: 'ذرّية', f2: 'مفتاح مفرد', f3: 'لا توجد متعدية', note: 'لا يُخزّن السعر لتجنب الاعتماد على الدواء' },
    { table: 'invoices', pk: 'invoice_id', f1: 'ذرّية', f2: 'مفتاح مفرد', f3: 'عمود محسوب STORED', note: 'لقطة الكشفية تاريخية؛ الإجمالي مُولّد' },
    { table: 'payments', pk: 'payment_id', f1: 'ذرّية', f2: 'مفتاح مفرد', f3: 'لا توجد متعدية', note: 'تفصيل كل دفعة مرجعية مستقل' }
  ],

  tableDDLs: {
    specialties: `CREATE TABLE specialties (
    specialty_id INT AUTO_INCREMENT PRIMARY KEY,
    specialty_name VARCHAR(100) NOT NULL UNIQUE,
    department_floor TINYINT UNSIGNED NOT NULL,
    description VARCHAR(255) DEFAULT NULL,
    CONSTRAINT chk_specialty_floor CHECK (department_floor BETWEEN 1 AND 10)
) ENGINE=InnoDB;`,
    doctors: `CREATE TABLE doctors (
    doctor_id INT AUTO_INCREMENT PRIMARY KEY,
    specialty_id INT NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    license_number VARCHAR(30) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL UNIQUE,
    email VARCHAR(120) NOT NULL UNIQUE,
    consultation_fee DECIMAL(10,2) NOT NULL,
    hire_date DATE NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT chk_doctor_fee CHECK (consultation_fee > 0),
    CONSTRAINT fk_doctors_specialty FOREIGN KEY (specialty_id)
        REFERENCES specialties(specialty_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;`,
    doctor_schedules: `CREATE TABLE doctor_schedules (
    schedule_id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    day_of_week ENUM('Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday') NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room_number VARCHAR(15) NOT NULL,
    CONSTRAINT chk_schedule_hours CHECK (end_time > start_time),
    CONSTRAINT uq_doctor_shift UNIQUE (doctor_id, day_of_week, start_time),
    CONSTRAINT fk_schedules_doctor FOREIGN KEY (doctor_id)
        REFERENCES doctors(doctor_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;`,
    patients: `CREATE TABLE patients (
    patient_id INT AUTO_INCREMENT PRIMARY KEY,
    national_id VARCHAR(20) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    gender CHAR(1) NOT NULL,
    birth_date DATE NOT NULL,
    phone VARCHAR(20) NOT NULL,
    blood_type ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') DEFAULT NULL,
    city VARCHAR(60) NOT NULL DEFAULT 'رام الله',
    created_at DATE NOT NULL DEFAULT (CURRENT_DATE),
    CONSTRAINT chk_patient_gender CHECK (gender IN ('M', 'F'))
) ENGINE=InnoDB;`,
    appointments: `CREATE TABLE appointments (
    appointment_id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    visit_reason VARCHAR(200) NOT NULL,
    status VARCHAR(15) NOT NULL DEFAULT 'Scheduled',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_appointment_status CHECK (status IN ('Scheduled','Completed','Cancelled')),
    CONSTRAINT fk_appointments_patient FOREIGN KEY (patient_id)
        REFERENCES patients(patient_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_appointments_doctor FOREIGN KEY (doctor_id)
        REFERENCES doctors(doctor_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;`,
    medical_records: `CREATE TABLE medical_records (
    record_id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL UNIQUE,
    diagnosis VARCHAR(200) NOT NULL,
    symptoms VARCHAR(255) NOT NULL,
    blood_pressure VARCHAR(15) DEFAULT NULL,
    temperature_c DECIMAL(4,1) DEFAULT NULL,
    doctor_notes TEXT DEFAULT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_record_temp CHECK (temperature_c IS NULL OR temperature_c BETWEEN 34.0 AND 43.0),
    CONSTRAINT fk_records_appointment FOREIGN KEY (appointment_id)
        REFERENCES appointments(appointment_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;`,
    medications: `CREATE TABLE medications (
    medication_id INT AUTO_INCREMENT PRIMARY KEY,
    med_name VARCHAR(100) NOT NULL UNIQUE,
    generic_name VARCHAR(120) NOT NULL,
    dosage_form VARCHAR(20) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    stock_qty INT NOT NULL DEFAULT 0,
    reorder_level INT NOT NULL DEFAULT 15,
    CONSTRAINT chk_med_price CHECK (unit_price > 0),
    CONSTRAINT chk_med_stock CHECK (stock_qty >= 0)
) ENGINE=InnoDB;`,
    prescriptions: `CREATE TABLE prescriptions (
    prescription_id INT AUTO_INCREMENT PRIMARY KEY,
    record_id INT NOT NULL,
    medication_id INT NOT NULL,
    dosage_instructions VARCHAR(200) NOT NULL,
    duration_days SMALLINT UNSIGNED NOT NULL,
    quantity_dispensed SMALLINT UNSIGNED NOT NULL,
    CONSTRAINT chk_rx_duration CHECK (duration_days > 0),
    CONSTRAINT chk_rx_qty CHECK (quantity_dispensed > 0),
    CONSTRAINT uq_record_medication UNIQUE (record_id, medication_id),
    CONSTRAINT fk_rx_record FOREIGN KEY (record_id)
        REFERENCES medical_records(record_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_rx_medication FOREIGN KEY (medication_id)
        REFERENCES medications(medication_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;`,
    invoices: `CREATE TABLE invoices (
    invoice_id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL UNIQUE,
    issue_date DATE NOT NULL,
    consultation_amount DECIMAL(10,2) NOT NULL,
    medication_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(10,2)
        GENERATED ALWAYS AS (consultation_amount + medication_amount - discount_amount) STORED,
    status VARCHAR(20) NOT NULL DEFAULT 'Unpaid',
    CONSTRAINT chk_inv_net_positive CHECK ((consultation_amount + medication_amount - discount_amount) > 0),
    CONSTRAINT chk_inv_status CHECK (status IN ('Unpaid','Partially Paid','Paid','Voided')),
    CONSTRAINT fk_invoices_appointment FOREIGN KEY (appointment_id)
        REFERENCES appointments(appointment_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;`,
    payments: `CREATE TABLE payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id INT NOT NULL,
    payment_date DATE NOT NULL,
    amount_paid DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    reference_no VARCHAR(30) NOT NULL UNIQUE,
    CONSTRAINT chk_pay_amount CHECK (amount_paid > 0),
    CONSTRAINT chk_pay_method CHECK (payment_method IN ('Cash','Card','Bank Transfer','Insurance')),
    CONSTRAINT fk_payments_invoice FOREIGN KEY (invoice_id)
        REFERENCES invoices(invoice_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;`
  },

  initialSeed: {
    specialties: [
      { specialty_id: 1, specialty_name: 'طب الباطنية', department_floor: 2, description: 'تشخيص وعلاج أمراض الجهاز الهضمي والسكري والضغط' },
      { specialty_id: 2, specialty_name: 'طب الأطفال', department_floor: 1, description: 'متابعة نمو الأطفال والأمراض الشائعة والتحصينات' },
      { specialty_id: 3, specialty_name: 'أمراض القلب والأوعية', department_floor: 3, description: 'فحوصات تخطيط القلب وارتفاع الضغط والذبحة الصدرية' },
      { specialty_id: 4, specialty_name: 'جراحة العظام والمفاصل', department_floor: 3, description: 'علاج الكسور وإصابات الملاعب والتهابات المفاصل' },
      { specialty_id: 5, specialty_name: 'الأنف والأذن والحنجرة', department_floor: 2, description: 'التهابات الجيوب الأنفية واللوزتين وفحوصات السمع' },
      { specialty_id: 6, specialty_name: 'الأمراض الجلدية', department_floor: 4, description: 'علاج الحساسية والأكزيما والأمراض الجلدية المزمنة' },
      { specialty_id: 7, specialty_name: 'طب العيون', department_floor: 4, description: 'فحص النظر وعلاج التهابات العين وضغط العين' },
      { specialty_id: 8, specialty_name: 'الأعصاب والدماغ', department_floor: 5, description: 'تشخيص الصداع المزمن والصرع والتهابات الأعصاب' },
      { specialty_id: 9, specialty_name: 'طب الأسنان', department_floor: 1, description: 'علاج التسوس واللثة وتقويم وتركيب الأسنان' },
      { specialty_id: 10, specialty_name: 'الغدد الصماء والسكري', department_floor: 5, description: 'متابعة الغدة الدرقية والاضطرابات الهرمونية والسكري' }
    ],
    doctors: [
      { doctor_id: 1, specialty_id: 1, full_name: 'د. طارق الخطيب', license_number: 'MED-1041', phone: '0599100101', email: 't.khatib@alshifa-clinic.ps', consultation_fee: 120, hire_date: '2019-03-10', is_active: 1 },
      { doctor_id: 2, specialty_id: 2, full_name: 'د. ريم النجار', license_number: 'MED-1042', phone: '0599100102', email: 'r.najjar@alshifa-clinic.ps', consultation_fee: 100, hire_date: '2020-01-15', is_active: 1 },
      { doctor_id: 3, specialty_id: 3, full_name: 'د. سامر عوض', license_number: 'MED-1043', phone: '0599100103', email: 's.awad@alshifa-clinic.ps', consultation_fee: 200, hire_date: '2018-07-01', is_active: 1 },
      { doctor_id: 4, specialty_id: 4, full_name: 'د. باسل حامد', license_number: 'MED-1044', phone: '0599100104', email: 'b.hamed@alshifa-clinic.ps', consultation_fee: 180, hire_date: '2021-02-20', is_active: 1 },
      { doctor_id: 5, specialty_id: 5, full_name: 'د. ندى أبو عياش', license_number: 'MED-1045', phone: '0599100105', email: 'n.ayyash@alshifa-clinic.ps', consultation_fee: 130, hire_date: '2020-09-05', is_active: 1 },
      { doctor_id: 6, specialty_id: 6, full_name: 'د. لينا شحادة', license_number: 'MED-1046', phone: '0599100106', email: 'l.shehadeh@alshifa-clinic.ps', consultation_fee: 140, hire_date: '2022-04-12', is_active: 1 },
      { doctor_id: 7, specialty_id: 7, full_name: 'د. مهند الديك', license_number: 'MED-1047', phone: '0599100107', email: 'm.deek@alshifa-clinic.ps', consultation_fee: 150, hire_date: '2019-11-18', is_active: 1 },
      { doctor_id: 8, specialty_id: 8, full_name: 'د. هيثم برغوثي', license_number: 'MED-1048', phone: '0599100108', email: 'h.barghouti@alshifa-clinic.ps', consultation_fee: 220, hire_date: '2017-06-25', is_active: 1 },
      { doctor_id: 9, specialty_id: 9, full_name: 'د. دانا صالحة', license_number: 'MED-1049', phone: '0599100109', email: 'd.salha@alshifa-clinic.ps', consultation_fee: 110, hire_date: '2023-05-01', is_active: 1 },
      { doctor_id: 10, specialty_id: 10, full_name: 'د. عمر كعبي', license_number: 'MED-1050', phone: '0599100110', email: 'o.kaabi@alshifa-clinic.ps', consultation_fee: 190, hire_date: '2025-11-01', is_active: 1 }
    ],
    doctor_schedules: [
      { schedule_id: 1, doctor_id: 1, day_of_week: 'Saturday', start_time: '08:30:00', end_time: '14:00:00', room_number: 'B-201' },
      { schedule_id: 2, doctor_id: 1, day_of_week: 'Monday', start_time: '08:30:00', end_time: '14:00:00', room_number: 'B-201' },
      { schedule_id: 3, doctor_id: 1, day_of_week: 'Wednesday', start_time: '12:00:00', end_time: '17:00:00', room_number: 'B-201' },
      { schedule_id: 4, doctor_id: 2, day_of_week: 'Sunday', start_time: '09:00:00', end_time: '15:00:00', room_number: 'A-102' },
      { schedule_id: 5, doctor_id: 2, day_of_week: 'Tuesday', start_time: '09:00:00', end_time: '15:00:00', room_number: 'A-102' },
      { schedule_id: 6, doctor_id: 3, day_of_week: 'Saturday', start_time: '10:00:00', end_time: '16:00:00', room_number: 'C-301' },
      { schedule_id: 7, doctor_id: 3, day_of_week: 'Tuesday', start_time: '10:00:00', end_time: '16:00:00', room_number: 'C-301' },
      { schedule_id: 8, doctor_id: 3, day_of_week: 'Thursday', start_time: '09:00:00', end_time: '13:30:00', room_number: 'C-301' },
      { schedule_id: 9, doctor_id: 4, day_of_week: 'Sunday', start_time: '10:00:00', end_time: '15:30:00', room_number: 'C-304' },
      { schedule_id: 10, doctor_id: 4, day_of_week: 'Wednesday', start_time: '09:30:00', end_time: '14:30:00', room_number: 'C-304' },
      { schedule_id: 11, doctor_id: 5, day_of_week: 'Monday', start_time: '09:00:00', end_time: '14:00:00', room_number: 'B-205' },
      { schedule_id: 12, doctor_id: 5, day_of_week: 'Thursday', start_time: '10:00:00', end_time: '15:00:00', room_number: 'B-205' },
      { schedule_id: 13, doctor_id: 6, day_of_week: 'Saturday', start_time: '11:00:00', end_time: '16:00:00', room_number: 'D-402' },
      { schedule_id: 14, doctor_id: 6, day_of_week: 'Wednesday', start_time: '11:00:00', end_time: '16:00:00', room_number: 'D-402' },
      { schedule_id: 15, doctor_id: 7, day_of_week: 'Sunday', start_time: '08:30:00', end_time: '13:30:00', room_number: 'D-405' },
      { schedule_id: 16, doctor_id: 7, day_of_week: 'Tuesday', start_time: '12:00:00', end_time: '17:00:00', room_number: 'D-405' },
      { schedule_id: 17, doctor_id: 8, day_of_week: 'Monday', start_time: '11:00:00', end_time: '16:30:00', room_number: 'E-501' },
      { schedule_id: 18, doctor_id: 9, day_of_week: 'Saturday', start_time: '09:00:00', end_time: '14:00:00', room_number: 'A-108' },
      { schedule_id: 19, doctor_id: 9, day_of_week: 'Wednesday', start_time: '10:00:00', end_time: '15:00:00', room_number: 'A-108' },
      { schedule_id: 20, doctor_id: 10, day_of_week: 'Thursday', start_time: '11:00:00', end_time: '16:00:00', room_number: 'E-504' }
    ],
    patients: [
      { patient_id: 1, national_id: '401283910', full_name: 'خليل محمود دار عاصي', gender: 'M', birth_date: '1986-04-12', phone: '0598211001', blood_type: 'O+', city: 'رام الله', created_at: '2025-10-02' },
      { patient_id: 2, national_id: '402519822', full_name: 'ميساء عدنان طه', gender: 'F', birth_date: '1993-08-27', phone: '0598211002', blood_type: 'A+', city: 'نابلس', created_at: '2025-10-14' },
      { patient_id: 3, national_id: '400984115', full_name: 'جمال فوزي أبو سنينة', gender: 'M', birth_date: '1972-01-19', phone: '0598211003', blood_type: 'B+', city: 'الخليل', created_at: '2025-11-01' },
      { patient_id: 4, national_id: '403771204', full_name: 'شهد وائل الحسن', gender: 'F', birth_date: '2018-05-09', phone: '0598211004', blood_type: 'O-', city: 'البيرة', created_at: '2025-11-08' },
      { patient_id: 5, national_id: '401650933', full_name: 'رامي سعيد الجعبري', gender: 'M', birth_date: '1989-12-03', phone: '0598211005', blood_type: 'AB+', city: 'بيت لحم', created_at: '2025-11-22' },
      { patient_id: 6, national_id: '402904411', full_name: 'هالة نضال قاسم', gender: 'F', birth_date: '1995-03-14', phone: '0598211006', blood_type: 'A-', city: 'طولكرم', created_at: '2025-12-01' },
      { patient_id: 7, national_id: '400312879', full_name: 'وليد عصام زكارنة', gender: 'M', birth_date: '1965-09-28', phone: '0598211007', blood_type: 'O+', city: 'جنين', created_at: '2025-12-05' },
      { patient_id: 8, national_id: '403118540', full_name: 'تسنيم يونس مرقة', gender: 'F', birth_date: '2001-06-17', phone: '0598211008', blood_type: 'B-', city: 'قلقيلية', created_at: '2025-12-10' },
      { patient_id: 9, national_id: '401842667', full_name: 'أنس إبراهيم ردايدة', gender: 'M', birth_date: '1991-10-22', phone: '0598211009', blood_type: 'A+', city: 'أريحا', created_at: '2025-12-18' },
      { patient_id: 10, national_id: '402395708', full_name: 'رزان مصطفى عودة', gender: 'F', birth_date: '1988-02-05', phone: '0598211010', blood_type: 'O+', city: 'سلفيت', created_at: '2026-01-04' },
      { patient_id: 11, national_id: '403440192', full_name: 'كريم فادي شقير', gender: 'M', birth_date: '2016-07-30', phone: '0598211011', blood_type: 'A+', city: 'رام الله', created_at: '2026-01-12' },
      { patient_id: 12, national_id: '402778356', full_name: 'ديما غالب نصار', gender: 'F', birth_date: '1997-11-11', phone: '0598211012', blood_type: 'AB-', city: 'نابلس', created_at: '2026-01-19' }
    ],
    medications: [
      { medication_id: 1, med_name: 'Augmentin 1g', generic_name: 'Amoxicillin/Clavulanate', dosage_form: 'Tablet', unit_price: 42, stock_qty: 85, reorder_level: 20 },
      { medication_id: 2, med_name: 'Acamol 500mg', generic_name: 'Paracetamol', dosage_form: 'Tablet', unit_price: 15, stock_qty: 140, reorder_level: 30 },
      { medication_id: 3, med_name: 'Zithromax Syrup', generic_name: 'Azithromycin', dosage_form: 'Syrup', unit_price: 38, stock_qty: 48, reorder_level: 12 },
      { medication_id: 4, med_name: 'Concor 5mg', generic_name: 'Bisoprolol', dosage_form: 'Tablet', unit_price: 55, stock_qty: 62, reorder_level: 15 },
      { medication_id: 5, med_name: 'Lipitor 20mg', generic_name: 'Atorvastatin', dosage_form: 'Tablet', unit_price: 70, stock_qty: 50, reorder_level: 12 },
      { medication_id: 6, med_name: 'Voltaren Gel 1%', generic_name: 'Diclofenac Diethylamine', dosage_form: 'Cream', unit_price: 32, stock_qty: 74, reorder_level: 15 },
      { medication_id: 7, med_name: 'Ventolin Inhaler', generic_name: 'Salbutamol', dosage_form: 'Inhaler', unit_price: 45, stock_qty: 36, reorder_level: 10 },
      { medication_id: 8, med_name: 'Nexium 40mg', generic_name: 'Esomeprazole', dosage_form: 'Capsule', unit_price: 64, stock_qty: 58, reorder_level: 15 },
      { medication_id: 9, med_name: 'Tobrex Drops', generic_name: 'Tobramycin', dosage_form: 'Drops', unit_price: 29, stock_qty: 40, reorder_level: 10 },
      { medication_id: 10, med_name: 'Elocon Cream', generic_name: 'Mometasone Furoate', dosage_form: 'Cream', unit_price: 48, stock_qty: 33, reorder_level: 10 },
      { medication_id: 11, med_name: 'Glucophage 850mg', generic_name: 'Metformin', dosage_form: 'Tablet', unit_price: 26, stock_qty: 110, reorder_level: 25 },
      { medication_id: 12, med_name: 'Neurobion Forte', generic_name: 'Vitamin B1/B6/B12', dosage_form: 'Tablet', unit_price: 35, stock_qty: 90, reorder_level: 20 }
    ],
    appointments: [
      { appointment_id: 1, patient_id: 1, doctor_id: 1, appointment_date: '2026-02-02', appointment_time: '09:00:00', visit_reason: 'ألم معدة متكرر وحموضة', status: 'Completed' },
      { appointment_id: 2, patient_id: 2, doctor_id: 1, appointment_date: '2026-02-02', appointment_time: '10:00:00', visit_reason: 'فحص دوري وضغط مرتفع', status: 'Completed' },
      { appointment_id: 3, patient_id: 3, doctor_id: 3, appointment_date: '2026-02-03', appointment_time: '10:30:00', visit_reason: 'خفقان في القلب ومراجعة تخطيط', status: 'Completed' },
      { appointment_id: 4, patient_id: 4, doctor_id: 2, appointment_date: '2026-02-03', appointment_time: '09:30:00', visit_reason: 'ارتفاع حرارة وسعال حاد', status: 'Completed' },
      { appointment_id: 5, patient_id: 5, doctor_id: 4, appointment_date: '2026-02-04', appointment_time: '10:00:00', visit_reason: 'التواء في الكاحل الأيمن', status: 'Completed' },
      { appointment_id: 6, patient_id: 6, doctor_id: 6, appointment_date: '2026-02-04', appointment_time: '11:30:00', visit_reason: 'طفح جلدي وحكة مستمرة', status: 'Completed' },
      { appointment_id: 7, patient_id: 7, doctor_id: 3, appointment_date: '2026-02-05', appointment_time: '10:00:00', visit_reason: 'مراجعة دهون وضغط الدم', status: 'Completed' },
      { appointment_id: 8, patient_id: 8, doctor_id: 5, appointment_date: '2026-02-05', appointment_time: '11:00:00', visit_reason: 'انسداد جيوب أنفية وصداع', status: 'Completed' },
      { appointment_id: 9, patient_id: 9, doctor_id: 7, appointment_date: '2026-02-08', appointment_time: '09:00:00', visit_reason: 'احمرار وحرقة في العين اليمنى', status: 'Completed' },
      { appointment_id: 10, patient_id: 10, doctor_id: 8, appointment_date: '2026-02-09', appointment_time: '12:00:00', visit_reason: 'تنميل في الأطراف وصداع نصفي', status: 'Completed' },
      { appointment_id: 11, patient_id: 11, doctor_id: 2, appointment_date: '2026-02-10', appointment_time: '10:00:00', visit_reason: 'التهاب حلق وألم عند البلع', status: 'Completed' },
      { appointment_id: 12, patient_id: 1, doctor_id: 1, appointment_date: '2026-02-11', appointment_time: '12:30:00', visit_reason: 'متابعة علاج القرحة الهضمية', status: 'Completed' },
      { appointment_id: 13, patient_id: 3, doctor_id: 1, appointment_date: '2026-02-14', appointment_time: '09:30:00', visit_reason: 'استشارة قراءات السكر التراكمي', status: 'Completed' },
      { appointment_id: 14, patient_id: 12, doctor_id: 9, appointment_date: '2026-02-14', appointment_time: '11:00:00', visit_reason: 'ألم في الضرس الخلفي', status: 'Cancelled' },
      { appointment_id: 15, patient_id: 5, doctor_id: 1, appointment_date: '2026-02-16', appointment_time: '09:00:00', visit_reason: 'إرهاق عام وفحص فيتامينات', status: 'Scheduled' },
      { appointment_id: 16, patient_id: 7, doctor_id: 1, appointment_date: '2026-02-18', appointment_time: '13:00:00', visit_reason: 'مراجعة نتائج تحاليل الكبد', status: 'Scheduled' },
      { appointment_id: 17, patient_id: 2, doctor_id: 3, appointment_date: '2026-02-19', appointment_time: '10:30:00', visit_reason: 'فحص جهد قلبي وقائي', status: 'Scheduled' },
      { appointment_id: 18, patient_id: 12, doctor_id: 4, appointment_date: '2026-02-20', appointment_time: '10:00:00', visit_reason: 'آلام أسفل الظهر', status: 'Cancelled' },
      { appointment_id: 19, patient_id: 9, doctor_id: 5, appointment_date: '2026-02-23', appointment_time: '10:30:00', visit_reason: 'متابعة الجيوب الأنفية', status: 'Scheduled' },
      { appointment_id: 20, patient_id: 6, doctor_id: 9, appointment_date: '2026-02-25', appointment_time: '11:00:00', visit_reason: 'تنظيف لثة وفحص دوري', status: 'Cancelled' }
    ],
    medical_records: [
      { record_id: 1, appointment_id: 1, diagnosis: 'التهاب معدة حاد وارتجاع مريئي', symptoms: 'حموضة، ألم أعلى البطن', blood_pressure: '120/80', temperature_c: 36.8 },
      { record_id: 2, appointment_id: 2, diagnosis: 'ارتفاع ضغط دم أولي بسيط', symptoms: 'صداع خفيف صباحاً', blood_pressure: '145/92', temperature_c: 36.7 },
      { record_id: 3, appointment_id: 3, diagnosis: 'اضطراب نبض أذيني حميد', symptoms: 'خفقان متقطع عند الجهد', blood_pressure: '138/88', temperature_c: 36.6 },
      { record_id: 4, appointment_id: 4, diagnosis: 'التهاب شعيبات هوائية حاد', symptoms: 'حرارة 38.6، سعال جاف', blood_pressure: '95/65', temperature_c: 38.6 },
      { record_id: 5, appointment_id: 5, diagnosis: 'التواء رباط الكاحل الدرجة الأولى', symptoms: 'تورم وألم عند الضغط', blood_pressure: '122/78', temperature_c: 36.9 },
      { record_id: 6, appointment_id: 6, diagnosis: 'أكزيما تلامسية موضعية', symptoms: 'حكة واحمرار وجفاف باليدين', blood_pressure: '118/76', temperature_c: 36.7 },
      { record_id: 7, appointment_id: 7, diagnosis: 'ارتفاع كوليسترول الدم', symptoms: 'لا توجد أعراض واضحة', blood_pressure: '136/86', temperature_c: 36.6 },
      { record_id: 8, appointment_id: 8, diagnosis: 'التهاب جيوب أنفية بكتيري', symptoms: 'احتقان أنفي وصداع جبهي', blood_pressure: '124/80', temperature_c: 37.8 },
      { record_id: 9, appointment_id: 9, diagnosis: 'التهاب ملتحمة جرثومي بسيط', symptoms: 'احمرار وإفرازات صباحية', blood_pressure: '119/79', temperature_c: 36.7 },
      { record_id: 10, appointment_id: 10, diagnosis: 'اعتلال أعصاب طرفية خفيف', symptoms: 'وخز وتنميل بالأطراف', blood_pressure: '125/82', temperature_c: 36.8 },
      { record_id: 11, appointment_id: 11, diagnosis: 'التهاب لوزتين حاد', symptoms: 'صعوبة بلع وحرارة متوسطة', blood_pressure: '100/68', temperature_c: 38.2 },
      { record_id: 12, appointment_id: 12, diagnosis: 'تحسن ملحوظ في التهاب المعدة', symptoms: 'تراجع الحموضة بنسبة 80%', blood_pressure: '118/78', temperature_c: 36.6 },
      { record_id: 13, appointment_id: 13, diagnosis: 'سكري النوع الثاني غير مضبوط بالكامل', symptoms: 'عطش زائد وإرهاق', blood_pressure: '140/90', temperature_c: 36.8 }
    ],
    prescriptions: [
      { prescription_id: 1, record_id: 1, medication_id: 8, dosage_instructions: 'حبة واحدة قبل الإفطار بنصف ساعة', duration_days: 14, quantity_dispensed: 2 },
      { prescription_id: 2, record_id: 1, medication_id: 2, dosage_instructions: 'حبة عند اللزوم بحد أقصى 3 حبات يومياً', duration_days: 5, quantity_dispensed: 1 },
      { prescription_id: 3, record_id: 2, medication_id: 2, dosage_instructions: 'حبة عند الصداع كل 8 ساعات', duration_days: 7, quantity_dispensed: 1 },
      { prescription_id: 4, record_id: 3, medication_id: 4, dosage_instructions: 'حبة واحدة صباحاً بعد الأكل', duration_days: 30, quantity_dispensed: 3 },
      { prescription_id: 5, record_id: 3, medication_id: 5, dosage_instructions: 'حبة واحدة مساءً قبل النوم', duration_days: 30, quantity_dispensed: 2 },
      { prescription_id: 6, record_id: 4, medication_id: 3, dosage_instructions: '5 مل مرة واحدة يومياً', duration_days: 5, quantity_dispensed: 2 },
      { prescription_id: 7, record_id: 4, medication_id: 7, dosage_instructions: 'بختان عند ضيق التنفس أو السعال', duration_days: 15, quantity_dispensed: 1 },
      { prescription_id: 8, record_id: 5, medication_id: 6, dosage_instructions: 'دهن موضع الإصابة 3 مرات يومياً', duration_days: 10, quantity_dispensed: 2 },
      { prescription_id: 9, record_id: 5, medication_id: 2, dosage_instructions: 'حبة كل 6 ساعات للألم', duration_days: 5, quantity_dispensed: 1 },
      { prescription_id: 10, record_id: 6, medication_id: 10, dosage_instructions: 'طبقة رقيقة مساءً على المنطقة المصابة', duration_days: 14, quantity_dispensed: 2 },
      { prescription_id: 11, record_id: 7, medication_id: 5, dosage_instructions: 'حبة يومياً بعد العشاء', duration_days: 60, quantity_dispensed: 4 },
      { prescription_id: 12, record_id: 7, medication_id: 4, dosage_instructions: 'نصف حبة صباحاً بانتظام', duration_days: 30, quantity_dispensed: 2 },
      { prescription_id: 13, record_id: 8, medication_id: 1, dosage_instructions: 'حبة كل 12 ساعة بعد الأكل', duration_days: 7, quantity_dispensed: 3 },
      { prescription_id: 14, record_id: 8, medication_id: 2, dosage_instructions: 'حبة كل 8 ساعات لتخفيف الصداع', duration_days: 5, quantity_dispensed: 1 },
      { prescription_id: 15, record_id: 9, medication_id: 9, dosage_instructions: 'قطرتان في العين اليمنى 4 مرات يومياً', duration_days: 7, quantity_dispensed: 2 },
      { prescription_id: 16, record_id: 10, medication_id: 12, dosage_instructions: 'حبة واحدة يومياً بعد الغداء', duration_days: 30, quantity_dispensed: 3 },
      { prescription_id: 17, record_id: 11, medication_id: 3, dosage_instructions: '5 مل يومياً بعد الإفطار', duration_days: 5, quantity_dispensed: 1 },
      { prescription_id: 18, record_id: 12, medication_id: 8, dosage_instructions: 'حبة واحدة قبل الإفطار', duration_days: 14, quantity_dispensed: 2 },
      { prescription_id: 19, record_id: 13, medication_id: 11, dosage_instructions: 'حبة مرتين يومياً مع الوجبات', duration_days: 30, quantity_dispensed: 4 },
      { prescription_id: 20, record_id: 13, medication_id: 12, dosage_instructions: 'حبة صباحاً لدعم الأعصاب', duration_days: 30, quantity_dispensed: 2 }
    ],
    invoices: [
      { invoice_id: 1, appointment_id: 1, issue_date: '2026-02-02', consultation_amount: 120, medication_amount: 143, discount_amount: 0, total_amount: 263, status: 'Paid' },
      { invoice_id: 2, appointment_id: 2, issue_date: '2026-02-02', consultation_amount: 120, medication_amount: 15, discount_amount: 0, total_amount: 135, status: 'Paid' },
      { invoice_id: 3, appointment_id: 3, issue_date: '2026-02-03', consultation_amount: 200, medication_amount: 305, discount_amount: 20, total_amount: 485, status: 'Paid' },
      { invoice_id: 4, appointment_id: 4, issue_date: '2026-02-03', consultation_amount: 100, medication_amount: 121, discount_amount: 0, total_amount: 221, status: 'Paid' },
      { invoice_id: 5, appointment_id: 5, issue_date: '2026-02-04', consultation_amount: 180, medication_amount: 79, discount_amount: 0, total_amount: 259, status: 'Paid' },
      { invoice_id: 6, appointment_id: 6, issue_date: '2026-02-04', consultation_amount: 140, medication_amount: 96, discount_amount: 0, total_amount: 236, status: 'Paid' },
      { invoice_id: 7, appointment_id: 7, issue_date: '2026-02-05', consultation_amount: 200, medication_amount: 390, discount_amount: 15, total_amount: 575, status: 'Paid' },
      { invoice_id: 8, appointment_id: 8, issue_date: '2026-02-05', consultation_amount: 130, medication_amount: 141, discount_amount: 0, total_amount: 271, status: 'Paid' },
      { invoice_id: 9, appointment_id: 9, issue_date: '2026-02-08', consultation_amount: 150, medication_amount: 58, discount_amount: 0, total_amount: 208, status: 'Unpaid' },
      { invoice_id: 10, appointment_id: 10, issue_date: '2026-02-09', consultation_amount: 220, medication_amount: 105, discount_amount: 0, total_amount: 325, status: 'Unpaid' },
      { invoice_id: 11, appointment_id: 11, issue_date: '2026-02-10', consultation_amount: 100, medication_amount: 38, discount_amount: 0, total_amount: 138, status: 'Paid' },
      { invoice_id: 12, appointment_id: 12, issue_date: '2026-02-11', consultation_amount: 120, medication_amount: 128, discount_amount: 0, total_amount: 248, status: 'Paid' },
      { invoice_id: 13, appointment_id: 13, issue_date: '2026-02-14', consultation_amount: 120, medication_amount: 174, discount_amount: 10, total_amount: 284, status: 'Partially Paid' },
      { invoice_id: 14, appointment_id: 15, issue_date: '2026-02-16', consultation_amount: 120, medication_amount: 0, discount_amount: 0, total_amount: 120, status: 'Partially Paid' },
      { invoice_id: 15, appointment_id: 16, issue_date: '2026-02-18', consultation_amount: 120, medication_amount: 0, discount_amount: 0, total_amount: 120, status: 'Paid' },
      { invoice_id: 16, appointment_id: 17, issue_date: '2026-02-19', consultation_amount: 200, medication_amount: 0, discount_amount: 0, total_amount: 200, status: 'Unpaid' },
      { invoice_id: 17, appointment_id: 19, issue_date: '2026-02-23', consultation_amount: 130, medication_amount: 0, discount_amount: 0, total_amount: 130, status: 'Unpaid' }
    ],
    payments: [
      { payment_id: 1, invoice_id: 1, payment_date: '2026-02-02', amount_paid: 263, payment_method: 'Cash', reference_no: 'PAY-2026-001' },
      { payment_id: 2, invoice_id: 2, payment_date: '2026-02-02', amount_paid: 135, payment_method: 'Card', reference_no: 'PAY-2026-002' },
      { payment_id: 3, invoice_id: 4, payment_date: '2026-02-03', amount_paid: 221, payment_method: 'Bank Transfer', reference_no: 'PAY-2026-003' },
      { payment_id: 4, invoice_id: 5, payment_date: '2026-02-04', amount_paid: 259, payment_method: 'Cash', reference_no: 'PAY-2026-004' },
      { payment_id: 5, invoice_id: 6, payment_date: '2026-02-04', amount_paid: 236, payment_method: 'Card', reference_no: 'PAY-2026-005' },
      { payment_id: 6, invoice_id: 8, payment_date: '2026-02-05', amount_paid: 271, payment_method: 'Bank Transfer', reference_no: 'PAY-2026-006' },
      { payment_id: 7, invoice_id: 12, payment_date: '2026-02-11', amount_paid: 248, payment_method: 'Bank Transfer', reference_no: 'PAY-2026-007' },
      { payment_id: 8, invoice_id: 3, payment_date: '2026-02-03', amount_paid: 300, payment_method: 'Insurance', reference_no: 'PAY-2026-008' },
      { payment_id: 9, invoice_id: 3, payment_date: '2026-02-03', amount_paid: 185, payment_method: 'Cash', reference_no: 'PAY-2026-009' },
      { payment_id: 10, invoice_id: 7, payment_date: '2026-02-05', amount_paid: 350, payment_method: 'Insurance', reference_no: 'PAY-2026-010' },
      { payment_id: 11, invoice_id: 7, payment_date: '2026-02-05', amount_paid: 225, payment_method: 'Card', reference_no: 'PAY-2026-011' },
      { payment_id: 12, invoice_id: 11, payment_date: '2026-02-10', amount_paid: 80, payment_method: 'Cash', reference_no: 'PAY-2026-012' },
      { payment_id: 13, invoice_id: 11, payment_date: '2026-02-11', amount_paid: 58, payment_method: 'Card', reference_no: 'PAY-2026-013' },
      { payment_id: 14, invoice_id: 13, payment_date: '2026-02-14', amount_paid: 100, payment_method: 'Cash', reference_no: 'PAY-2026-014' },
      { payment_id: 15, invoice_id: 14, payment_date: '2026-02-12', amount_paid: 50, payment_method: 'Bank Transfer', reference_no: 'PAY-2026-015' },
      { payment_id: 16, invoice_id: 15, payment_date: '2026-02-13', amount_paid: 120, payment_method: 'Insurance', reference_no: 'PAY-2026-016' }
    ]
  },

  indexesInfo: [
    {
      name: 'idx_patients_phone',
      table: 'patients (phone)',
      reason: 'موظف الاستقبال يبحث عن ملف المريض يومياً برقم هاتفه عند الحجز. دون فهرس ينفذ MySQL مسحاً كاملاً للجدول (Full Table Scan — O(N))؛ ومع فهرس B-Tree ينزل زمن البحث إلى O(log N) مع إبقاء القيد غير UNIQUE حتى لا يُمنع اشتراك أفراد العائلة الواحدة بنفس رقم الهاتف.'
    },
    {
      name: 'idx_appointments_doc_datetime',
      table: 'appointments (doctor_id, appointment_date, appointment_time, status)',
      reason: 'يُستخدم بشكل مباشر في العرض vw_DoctorSchedule وفي استعلام التحقق من التعارض داخل الإجراء المخزن sp_BookAppointment، كما يغطي الفحص دون قراءة الصفوف الزائدة (Covering Lookup).'
    }
  ],

  spBookCode: `DELIMITER $$
CREATE PROCEDURE sp_BookAppointment (
    IN p_patient_id INT,
    IN p_doctor_id INT,
    IN p_appt_date DATE,
    IN p_appt_time TIME,
    IN p_visit_reason VARCHAR(200),
    OUT p_new_appointment_id INT
)
BEGIN
    DECLARE v_patient_exists INT DEFAULT 0;
    DECLARE v_doctor_active INT DEFAULT 0;
    DECLARE v_conflict_count INT DEFAULT 0;

    SELECT COUNT(*) INTO v_patient_exists FROM patients WHERE patient_id = p_patient_id;
    IF v_patient_exists = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Patient does not exist.';
    END IF;

    SELECT COUNT(*) INTO v_doctor_active FROM doctors WHERE doctor_id = p_doctor_id AND is_active = 1;
    IF v_doctor_active = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Doctor does not exist or is inactive.';
    END IF;

    SELECT COUNT(*) INTO v_conflict_count
    FROM appointments
    WHERE doctor_id = p_doctor_id
      AND appointment_date = p_appt_date
      AND appointment_time = p_appt_time
      AND status <> 'Cancelled';

    IF v_conflict_count > 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Time conflict: doctor already has an active appointment at this slot.';
    END IF;

    INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, visit_reason, status)
    VALUES (p_patient_id, p_doctor_id, p_appt_date, p_appt_time, p_visit_reason, 'Scheduled');

    SET p_new_appointment_id = LAST_INSERT_ID();
END$$
DELIMITER ;`,

  infoEntries: {
    'app-overview': {
      ref: 'GUIDE',
      title: 'عن التطبيق وكيف تستخدمه للتسليم',
      body: `<p>يجمع هذا التطبيق جميع مراحل مشروع قاعدة البيانات المطلوبة في الصور الثماني داخل واجهة واحدة تعمل دون إنترنت على هاتفك، وتطابق ملف <span class="mono">database/clinic_db_mysql.sql</span> صفاً بصف ورقماً برقم.</p>
      <ul>
        <li>كل علامة <span class="mono">(i)</span> بجانب أي مرحلة أو خطوة تفتح لك شرحاً مختصراً يشمل سبب القرار الهندسي وما قد يسأله المدرس عند المناقشة.</li>
        <li>أي تعديل تجرّبه في المرحلة 05 (حجز موعد، صرف دواء، تسجيل دفعة، أو معاملة) يُحدّث الجداول والاستعلامات والأرقام فورياً، ويمكنك إعادتها لحالتها الأصلية من زر التدوير في الأعلى.</li>
        <li>في المرحلة 06 يمكنك تحميل ملف <span class="mono">.sql</span> وتوليد تقرير <strong>PDF</strong> جاهز بصفحة غلاف ومخطط ERD ونتائج الاستعلامات.</li>
      </ul>`
    },
    'stage-1': {
      ref: 'STAGE 01',
      title: 'المرحلة الأولى: التصميم المفاهيمي',
      body: `<p>تبدأ أي قاعدة بيانات سليمة بفهم قواعد العمل قبل كتابة سطر SQL واحد. هذه المرحلة تحوّل وصف النظام في الورقة (1) و(2) إلى كيانات واضحة وعلاقات دقيقة.</p>
      <div class="modal-qa"><strong>سؤال متوقع في المناقشة:</strong>لماذا لدينا 10 جداول رغم أن المطلوب 6 إلى 8؟ لأن فصل دوام الأطباء (<span class="mono">doctor_schedules</span>) وفصل المدفوعات (<span class="mono">payments</span>) عن الفواتير يحققان تطبيع 3NF فعلياً ويدعمان الدفع الجزئي والتأمين الطبي.</div>`
    },
    'project-scope': {
      ref: 'SCOPE',
      title: 'نطاق المشروع الفعلي',
      body: `<p>يغطي النظام دورة العمل الكاملة داخل عيادة تخصصية: تسجيل المريض ← تحديد التخصص والطبيب وجدول دوامه ← حجز الموعد ومنع التعارض ← توثيق التشخيص والعلامات الحيوية ← صرف الوصفات من المخزون ← إصدار الفاتورة وتحصيل الدفعات.</p>`
    },
    'business-rules': {
      ref: 'RULES 01–10',
      title: 'كيف تُصاغ قواعد العمل الصحيحة؟',
      body: `<p>كل قاعدة عمل هنا تُترجم مباشرة إلى قيد فعلي داخل MySQL: إما مفتاح أجنبي <span class="mono">FOREIGN KEY</span> أو <span class="mono">UNIQUE</span> أو <span class="mono">CHECK</span> أو إجراء مخزن <span class="mono">PROCEDURE</span> أو محفز <span class="mono">TRIGGER</span>. هذه الصلة المباشرة بين الكلام النظري والكود هي أهم معيار تقييم في المشاريع الجامعية.</p>`
    },
    'erd-guide': {
      ref: 'ERD',
      title: 'قراءة مخطط ERD بترميز Crow\'s Foot',
      body: `<p>الخط المزدوج (<span class="mono">||</span>) يعني "واحد بالضبط"، والرمز (<span class="mono">|&lt;</span> أو <span class="mono">0&lt;</span>) يعني "متعدد". تم توجيه الخطوط بزوايا قائمة دون تقاطع فوق الجداول لتبقى واضحة عند التصغير أو الطباعة في التقرير.</p>
      <ul>
        <li><strong>1:1</strong>: بين <span class="mono">appointments</span> وكل من <span class="mono">medical_records</span> و<span class="mono">invoices</span> بفضل قيد <span class="mono">UNIQUE</span> على <span class="mono">appointment_id</span>.</li>
        <li><strong>M:N مفكوكة</strong>: بين <span class="mono">medical_records</span> و<span class="mono">medications</span> عبر الجدول الوسيط <span class="mono">prescriptions</span>.</li>
      </ul>
      <p>يمكنك التكبير والتصغير أو تصدير المخطط مباشرة بصيغة SVG أو PNG لإدراجه أينما تريد.</p>`
    },
    'stage-2': {
      ref: 'STAGE 02',
      title: 'المرحلة الثانية: التصميم المنطقي والتطبيع',
      body: `<p>تثبت هذه المرحلة تحويل كل كيان وعلاقة في مخطط ERD إلى جدول علائقي، ثم تبرهن أن جميع الجداول وصلت إلى الشكل الطبيعي الثالث (3NF) مع تخلص تام من التكرار وشذوذ التعديل.</p>`
    },
    'relational-schema': {
      ref: 'SCHEMA',
      title: 'قراءة المخطط العلائقي',
      body: `<p>الأسماء <u>تحتها خط متصل</u> تمثل المفتاح الأساسي (PK)، والأسماء ذات الخط المتقطع تمثل مفتاحاً أجنبياً (FK) يشير إلى جدول أب. لاحظ الوسم <span class="mono">[GEN]</span> بجانب <span class="mono">total_amount</span> لأنه عمود محسوب ومخزن تلقائياً فلا يتعارض مع مكونات الفاتورة.</p>`
    },
    'normalization-example': {
      ref: '3NF PROOF',
      title: 'لماذا اخترنا جدول الزيارة والوصفة كمثال؟',
      body: `<p>لأنه يحتوي في حالته غير المطبّعة (UNF) على كل العلل دفعة واحدة: قيم متعددة داخل نفس الخلية (أكثر من دواء)، اعتماد جزئي على <span class="mono">medication_id</span>، واعتماد متعدٍ من <span class="mono">department_floor</span> عبر <span class="mono">specialty_id</span>.</p>
      <div class="modal-qa"><strong>سؤال متوقع:</strong>أليس تخزين <span class="mono">consultation_amount</span> في جدول الفواتير تكراراً لـ <span class="mono">consultation_fee</span> في جدول الأطباء؟ لا؛ فالكشفية في <span class="mono">doctors</span> هي السعر الحالي، بينما في <span class="mono">invoices</span> هي السعر التاريخي لحظة الزيارة (Historical Snapshot) حتى لا تتغير الفواتير القديمة عند تعديل التسعيرة.</div>`
    },
    'norm-proof': {
      ref: 'MATRIX',
      title: 'مصفوفة إثبات 3NF لكل الجداول',
      body: `<p>تعرض المصفوفة جميع الجداول العشرة وتوضح لماذا يحقق كل جدول 1NF (قيم ذرّية)، و2NF (لا اعتماد جزئي لأن كل المفاتيح الأساسية مفردة)، و3NF (لا اعتماد متعدٍ بين أعمدة غير مفتاحية).</p>`
    },
    'stage-3': {
      ref: 'STAGE 03',
      title: 'المرحلة الثالثة: التنفيذ الفعلي DDL & DML',
      body: `<p>تضم هذه المرحلة الجداول العشرة الفعلية مع كل القيود المطلوبة في الصورة (4): <span class="mono">PRIMARY KEY</span> و<span class="mono">FOREIGN KEY</span> مع تفعيل <span class="mono">ON DELETE</span> و<span class="mono">ON UPDATE</span>، إضافة إلى <span class="mono">NOT NULL</span> و<span class="mono">UNIQUE</span> و<span class="mono">DEFAULT</span> و<span class="mono">CHECK</span>.</p>
      <p>التزمنا بسياسة حذف منطقية: <span class="mono">RESTRICT</span> لحماية البيانات الطبية والمالية من الحذف العَرَضي، و<span class="mono">CASCADE</span> فقط على الجداول التابعة تماماً مثل <span class="mono">doctor_schedules</span>.</p>`
    },
    'phone-index-lab': {
      ref: 'INDEX LAB',
      title: 'تجربة البحث بالفهرس idx_patients_phone',
      body: `<p>عندما تكتب رقم هاتف المريض، يقارن المختبر بين خطوتين: المسح التسلسلي الكامل للجدول (يقرأ كل الصفوف واحداً تلو الآخر) مقابل البحث الثنائي في شجرة B-Tree المفهرسة التي تصل للهدف بعدد خطوات لوغاريتمي صغير جداً.</p>`
    },
    'tables-browser': {
      ref: 'LIVE DATA',
      title: 'تصفح البيانات الفعلية وأمر الإنشاء',
      body: `<p>اختر أي جدول من الشريط الأفقي لمشاهدة السجلات المباشرة (10–12 سجلاً في الجداول الرئيسية و16–20 سجلاً في جداول الحركة) مع إمكانية فتح أمر <span class="mono">CREATE TABLE</span> الخاص به.</p>`
    },
    'stage-4': {
      ref: 'STAGE 04',
      title: 'المرحلة الرابعة: الاستعلامات المتقدمة',
      body: `<p>تضم 10 استعلامات وعروض جاهزة ومطابقة لملف SQL: 3 استعلامات <span class="mono">JOIN</span> (تربط 4 إلى 6 جداول)، 3 استعلامات تجميعية مع <span class="mono">GROUP BY</span> و<span class="mono">HAVING</span>، استعلامان فرعيان، وعرضان (<span class="mono">VIEW</span>).</p>
      <div class="modal-qa"><strong>تفصيل هندسي مهم:</strong>في العرض المالي <span class="mono">vw_PatientBillingSummary</span> جمعنا جدول <span class="mono">payments</span> في استعلام فرعي أولاً قبل ربطه بالفواتير؛ لو ربطناه مباشرة لضُوعف مجموع الفاتورة التي سُدّدت على دفعتين (تأمين + نقد)!</div>`
    },
    'indexes-info': {
      ref: 'INDEXES',
      title: 'معايير اختيار الفهرس الصحيح',
      body: `<p>لا نضيف فهرساً على كل عمود لأن الفهارس تبطّئ عمليات <span class="mono">INSERT/UPDATE</span> وتستهلك مساحة إضافية. الفهرس يُضاف فقط على الأعمدة عالية الاستخدام في شروط <span class="mono">WHERE</span> و<span class="mono">JOIN</span> و<span class="mono">ORDER BY</span> مثل هاتف المريض وتاريخ ووقت موعد الطبيب.</p>`
    },
    'stage-5': {
      ref: 'STAGE 05',
      title: 'البرمجة الداخلية، الأمن، والمعاملات',
      body: `<p>تنقل هذه المرحلة قواعد العمل إلى قلب محرك قاعدة البيانات نفسه عبر الإجراءات المخزنة والمحفزات، ثم توضّح حماية البيانات بصلاحيات المستخدمين والمعاملات الذرية.</p>`
    },
    'sp-book': {
      ref: 'PROCEDURE',
      title: 'آلية عمل sp_BookAppointment',
      body: `<p>يتحقق الإجراء من ثلاث شروط بالترتيب: وجود المريض، كون الطبيب نشطاً، وخلو الوقت المطلوب من أي موعد غير ملغي. إذا تحقق أي تعارض يطلق <span class="mono">SIGNAL SQLSTATE '45000'</span> لمنع الحجز المزدوج. لاحظ أننا تركنا إعادة حجز موعد مُلغى (Cancelled) مسموحة واقعياً.</p>`
    },
    'trg-stock': {
      ref: 'TRIGGER 01',
      title: 'محفز التحقق وخصم المخزون وتحديث الفاتورة',
      body: `<p>يعمل محفزان متتاليان عند إدراج أي وصفة في <span class="mono">prescriptions</span>: الأول (<span class="mono">BEFORE INSERT</span>) يرفض العملية إن لم يكفِ المخزون، والثاني (<span class="mono">AFTER INSERT</span>) يخصم الكمية من <span class="mono">medications</span> ويضيف سعر الدواء إلى الفاتورة ويعيد حساب حالتها تلقائياً.</p>`
    },
    'trg-invoice': {
      ref: 'TRIGGER 02',
      title: 'محفز تحديث حالة الفاتورة عند الدفع',
      body: `<p>بعد أي عملية إدخال في <span class="mono">payments</span> يجمع المحفز إجمالي المدفوع لتلك الفاتورة ويقارنه مع <span class="mono">total_amount</span> لتتحول الحالة تلقائياً من <span class="mono">Unpaid</span> إلى <span class="mono">Partially Paid</span> أو <span class="mono">Paid</span>.</p>`
    },
    'security-grants': {
      ref: 'SECURITY',
      title: 'مبدأ أقل صلاحية (Least Privilege)',
      body: `<p>تم إنشاء ثلاثة مستخدمين فعليين: موظف الاستقبال (إضافة وقراءة المواعيد وممنوع من حذف أو تعديل الفواتير عبر <span class="mono">REVOKE</span>)، الصيدلي (صرف الوصفات والمخزون فقط)، والمدقق (قراءة التقارير عبر الـ Views فقط دون وصول مباشر للجداول الخام).</p>`
    },
    'tx-atomicity': {
      ref: 'TRANSACTION',
      title: 'خاصية الذرية (Atomicity) في ACID',
      body: `<p>عند حجز موعد وإصدار فاتورته معاً، إما أن تُحفظ العمليتان معاً (<span class="mono">COMMIT</span>) أو تُلغى الاثنتان (<span class="mono">ROLLBACK</span>) حتى لا نجد موعداً بلا فاتورة أو فاتورة بلا موعد عند انقطاع الاتصال أو حدوث خطأ.</p>`
    },
    'deliverables-info': {
      ref: 'STAGE 06',
      title: 'هيكل التسليم النهائي المطلوب (ZIP)',
      body: `<p>وفق الصورة (8)، يضم الملف المضغوط ZIP عنصرين أساسيين فقط:</p>
      <ul>
        <li>ملف التقرير <strong>PDF</strong>: صفحة غلاف، وصف المشروع، قواعد العمل، ERD، Relational Schema، خطوات التطبيع، والاستعلامات مع لقطات النتائج.</li>
        <li>ملف سكريبت SQL (<strong><span class="mono">clinic_db_mysql.sql</span></strong>): منظم ومعلّق وجاهز للتشغيل المباشر دون أخطاء.</li>
      </ul>`
    },
    'pdf-export': {
      ref: 'PDF ENGINE',
      title: 'كيف تحفظ التقرير PDF من الهاتف؟',
      body: `<p>املأ بيانات الغلاف، ثم اضغط «إنشاء / طباعة تقرير PDF الكامل». في شاشة طباعة أندرويد غيّر الطابعة إلى <strong>حفظ بتنسيق PDF (Save as PDF)</strong> واختر مقاس الورق <strong>A4</strong>. ستُنسّق جميع الصفحات والمخطط ونتائج الاستعلامات تلقائياً بالأبيض والأسود بدقة طباعة عالية.</p>`
    },
    'zip-checklist': {
      ref: 'CHECKLIST',
      title: 'مراجعة سريعة قبل رفع الملف',
      body: `<p>تأكد من فتح ملف SQL مرة واحدة في MySQL Workbench أو phpMyAdmin بعد تصدير التقرير، ثم ضع ملف PDF وملف <span class="mono">clinic_db_mysql.sql</span> في مجلد واحد واضغطه بصيغة ZIP.</p>`
    }
  }
};

// ربط معلومات (i) لكل قاعدة عمل تلقائياً
window.CLINIC_DATA.businessRules.forEach((r) => {
  window.CLINIC_DATA.infoEntries[r.infoKey] = {
    ref: `RULE ${String(r.id).padStart(2, '0')}`,
    title: `قاعدة العمل رقم ${r.id}`,
    body: `<p>${r.text}</p><p class="muted">هذه القاعدة مفروضة داخل ملف SQL عبر قيود الجداول أو الإجراءات المخزنة والمحفزات لضمان سلامة البيانات حتى لو جاء الإدخال من واجهة أخرى.</p>`
  };
});
