-- ============================================================================
-- مشروع: نظام إدارة العيادات والمواعيد الطبية (Clinic Management System)
-- نظام إدارة قواعد البيانات: MySQL 8.0+ / MariaDB 10.6+
-- الترميز: utf8mb4 لدعم اللغة العربية بشكل سليم
-- ملاحظة: الملف منظّم حسب المراحل ويقبل التشغيل المباشر من البداية للنهاية دون أخطاء
-- ============================================================================

DROP DATABASE IF EXISTS clinic_db;
CREATE DATABASE clinic_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE clinic_db;
SET NAMES utf8mb4;

-- ============================================================================
-- المرحلة الثالثة (أولاً): إنشاء الجداول والقيود (DDL)
-- ============================================================================

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS invoices;
DROP TABLE IF EXISTS prescriptions;
DROP TABLE IF EXISTS medications;
DROP TABLE IF EXISTS medical_records;
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS patients;
DROP TABLE IF EXISTS doctor_schedules;
DROP TABLE IF EXISTS doctors;
DROP TABLE IF EXISTS specialties;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. جدول التخصصات الطبية
CREATE TABLE specialties (
    specialty_id INT AUTO_INCREMENT PRIMARY KEY,
    specialty_name VARCHAR(100) NOT NULL UNIQUE,
    department_floor TINYINT UNSIGNED NOT NULL,
    description VARCHAR(255) DEFAULT NULL,
    CONSTRAINT chk_specialty_floor CHECK (department_floor BETWEEN 1 AND 10)
) ENGINE=InnoDB;

-- 2. جدول الأطباء (كل طبيب يتبع تخصصاً واحداً فقط: 1:N)
CREATE TABLE doctors (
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
    CONSTRAINT chk_doctor_active CHECK (is_active IN (0, 1)),
    CONSTRAINT fk_doctors_specialty
        FOREIGN KEY (specialty_id) REFERENCES specialties(specialty_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 3. جدول دوام الأطباء الأسبوعي (1:N مع الأطباء)
CREATE TABLE doctor_schedules (
    schedule_id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    day_of_week ENUM('Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday') NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room_number VARCHAR(15) NOT NULL,
    CONSTRAINT chk_schedule_hours CHECK (end_time > start_time),
    CONSTRAINT uq_doctor_shift UNIQUE (doctor_id, day_of_week, start_time),
    CONSTRAINT fk_schedules_doctor
        FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. جدول المرضى
-- ملاحظة تصميمية: رقم الهوية فريد UNIQUE، أما رقم الهاتف فليس فريداً لأن
-- أفراد العائلة الواحدة (مثل الأطفال) يشتركون أحياناً برقم هاتف ولي الأمر.
CREATE TABLE patients (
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
) ENGINE=InnoDB;

-- 5. جدول المواعيد (يربط مريضاً واحداً بطبيب واحد)
-- ملاحظة: لا نضع UNIQUE على (doctor_id, appointment_date, appointment_time)
-- حتى يمكن إعادة حجز نفس الموعد بعد إلغاء الحجز السابق (Cancelled)،
-- وبدلاً من ذلك نتحقق من التعارض عبر الإجراء المخزن sp_BookAppointment.
CREATE TABLE appointments (
    appointment_id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    visit_reason VARCHAR(200) NOT NULL,
    status VARCHAR(15) NOT NULL DEFAULT 'Scheduled',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_appointment_status CHECK (status IN ('Scheduled', 'Completed', 'Cancelled')),
    CONSTRAINT fk_appointments_patient
        FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,
    CONSTRAINT fk_appointments_doctor
        FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 6. جدول الزيارات والسجلات الطبية (علاقة 1:1 مع الموعد عبر UNIQUE)
CREATE TABLE medical_records (
    record_id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL UNIQUE,
    diagnosis VARCHAR(200) NOT NULL,
    symptoms VARCHAR(255) NOT NULL,
    blood_pressure VARCHAR(15) DEFAULT NULL,
    temperature_c DECIMAL(4,1) DEFAULT NULL,
    doctor_notes TEXT DEFAULT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_record_temp CHECK (temperature_c IS NULL OR temperature_c BETWEEN 34.0 AND 43.0),
    CONSTRAINT fk_records_appointment
        FOREIGN KEY (appointment_id) REFERENCES appointments(appointment_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 7. جدول الأدوية والمخزون
CREATE TABLE medications (
    medication_id INT AUTO_INCREMENT PRIMARY KEY,
    med_name VARCHAR(100) NOT NULL UNIQUE,
    generic_name VARCHAR(120) NOT NULL,
    dosage_form VARCHAR(20) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    stock_qty INT NOT NULL DEFAULT 0,
    reorder_level INT NOT NULL DEFAULT 15,
    CONSTRAINT chk_med_form CHECK (dosage_form IN ('Tablet','Capsule','Syrup','Injection','Cream','Inhaler','Drops')),
    CONSTRAINT chk_med_price CHECK (unit_price > 0),
    CONSTRAINT chk_med_stock CHECK (stock_qty >= 0),
    CONSTRAINT chk_med_reorder CHECK (reorder_level >= 0)
) ENGINE=InnoDB;

-- 8. جدول الوصفات الطبية وصرف الأدوية (جدول وسيط يفك علاقة M:N بين السجلات والأدوية)
CREATE TABLE prescriptions (
    prescription_id INT AUTO_INCREMENT PRIMARY KEY,
    record_id INT NOT NULL,
    medication_id INT NOT NULL,
    dosage_instructions VARCHAR(200) NOT NULL,
    duration_days SMALLINT UNSIGNED NOT NULL,
    quantity_dispensed SMALLINT UNSIGNED NOT NULL,
    CONSTRAINT chk_rx_duration CHECK (duration_days > 0),
    CONSTRAINT chk_rx_qty CHECK (quantity_dispensed > 0),
    CONSTRAINT uq_record_medication UNIQUE (record_id, medication_id),
    CONSTRAINT fk_rx_record
        FOREIGN KEY (record_id) REFERENCES medical_records(record_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_rx_medication
        FOREIGN KEY (medication_id) REFERENCES medications(medication_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 9. جدول الفواتير (علاقة 1:1 مع الموعد عبر UNIQUE)
-- consultation_amount يمثل لقطة سعرية تاريخية وقت إصدار الفاتورة حتى لا تتغير
-- الفواتير القديمة إذا ارتفعت كشفية الطبيب مستقبلاً.
-- total_amount عمود محسوب ومخزن (GENERATED STORED) لمنع أي تعارض حسابي (3NF).
CREATE TABLE invoices (
    invoice_id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL UNIQUE,
    issue_date DATE NOT NULL,
    consultation_amount DECIMAL(10,2) NOT NULL,
    medication_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(10,2)
        GENERATED ALWAYS AS (consultation_amount + medication_amount - discount_amount) STORED,
    status VARCHAR(20) NOT NULL DEFAULT 'Unpaid',
    CONSTRAINT chk_inv_consult CHECK (consultation_amount > 0),
    CONSTRAINT chk_inv_med CHECK (medication_amount >= 0),
    CONSTRAINT chk_inv_discount CHECK (discount_amount >= 0),
    CONSTRAINT chk_inv_net_positive CHECK ((consultation_amount + medication_amount - discount_amount) > 0),
    CONSTRAINT chk_inv_status CHECK (status IN ('Unpaid', 'Partially Paid', 'Paid', 'Voided')),
    CONSTRAINT fk_invoices_appointment
        FOREIGN KEY (appointment_id) REFERENCES appointments(appointment_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 10. جدول المدفوعات (1:N مع الفواتير لدعم الدفع الجزئي أو التأمين + النقد)
CREATE TABLE payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id INT NOT NULL,
    payment_date DATE NOT NULL,
    amount_paid DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    reference_no VARCHAR(30) NOT NULL UNIQUE,
    CONSTRAINT chk_pay_amount CHECK (amount_paid > 0),
    CONSTRAINT chk_pay_method CHECK (payment_method IN ('Cash', 'Card', 'Bank Transfer', 'Insurance')),
    CONSTRAINT fk_payments_invoice
        FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- المرحلة الثالثة (ثانياً): إدخال البيانات التجريبية الواقعية (DML)
-- الجداول الرئيسية >= 10 سجلات، وجداول الحركة 16 - 20 سجلاً
-- ============================================================================

INSERT INTO specialties (specialty_id, specialty_name, department_floor, description) VALUES
(1, 'طب الباطنية', 2, 'تشخيص وعلاج أمراض الجهاز الهضمي والسكري والضغط'),
(2, 'طب الأطفال', 1, 'متابعة نمو الأطفال والأمراض الشائعة والتحصينات'),
(3, 'أمراض القلب والأوعية', 3, 'فحوصات تخطيط القلب وارتفاع الضغط والذبحة الصدرية'),
(4, 'جراحة العظام والمفاصل', 3, 'علاج الكسور وإصابات الملاعب والتهابات المفاصل'),
(5, 'الأنف والأذن والحنجرة', 2, 'التهابات الجيوب الأنفية واللوزتين وفحوصات السمع'),
(6, 'الأمراض الجلدية', 4, 'علاج الحساسية والأكزيما والأمراض الجلدية المزمنة'),
(7, 'طب العيون', 4, 'فحص النظر وعلاج التهابات العين وضغط العين'),
(8, 'الأعصاب والدماغ', 5, 'تشخيص الصداع المزمن والصرع والتهابات الأعصاب'),
(9, 'طب الأسنان', 1, 'علاج التسوس واللثة وتقويم وتركيب الأسنان'),
(10, 'الغدد الصماء والسكري', 5, 'متابعة الغدة الدرقية والاضطرابات الهرمونية والسكري');

INSERT INTO doctors (doctor_id, specialty_id, full_name, license_number, phone, email, consultation_fee, hire_date, is_active) VALUES
(1, 1, 'د. طارق الخطيب', 'MED-1041', '0599100101', 't.khatib@alshifa-clinic.ps', 120.00, '2019-03-10', 1),
(2, 2, 'د. ريم النجار', 'MED-1042', '0599100102', 'r.najjar@alshifa-clinic.ps', 100.00, '2020-01-15', 1),
(3, 3, 'د. سامر عوض', 'MED-1043', '0599100103', 's.awad@alshifa-clinic.ps', 200.00, '2018-07-01', 1),
(4, 4, 'د. باسل حامد', 'MED-1044', '0599100104', 'b.hamed@alshifa-clinic.ps', 180.00, '2021-02-20', 1),
(5, 5, 'د. ندى أبو عياش', 'MED-1045', '0599100105', 'n.ayyash@alshifa-clinic.ps', 130.00, '2020-09-05', 1),
(6, 6, 'د. لينا شحادة', 'MED-1046', '0599100106', 'l.shehadeh@alshifa-clinic.ps', 140.00, '2022-04-12', 1),
(7, 7, 'د. مهند الديك', 'MED-1047', '0599100107', 'm.deek@alshifa-clinic.ps', 150.00, '2019-11-18', 1),
(8, 8, 'د. هيثم برغوثي', 'MED-1048', '0599100108', 'h.barghouti@alshifa-clinic.ps', 220.00, '2017-06-25', 1),
(9, 9, 'د. دانا صالحة', 'MED-1049', '0599100109', 'd.salha@alshifa-clinic.ps', 110.00, '2023-05-01', 1),
(10, 10, 'د. عمر كعبي', 'MED-1050', '0599100110', 'o.kaabi@alshifa-clinic.ps', 190.00, '2025-11-01', 1);

INSERT INTO doctor_schedules (schedule_id, doctor_id, day_of_week, start_time, end_time, room_number) VALUES
(1, 1, 'Saturday', '08:30:00', '14:00:00', 'B-201'),
(2, 1, 'Monday', '08:30:00', '14:00:00', 'B-201'),
(3, 1, 'Wednesday', '12:00:00', '17:00:00', 'B-201'),
(4, 2, 'Sunday', '09:00:00', '15:00:00', 'A-102'),
(5, 2, 'Tuesday', '09:00:00', '15:00:00', 'A-102'),
(6, 3, 'Saturday', '10:00:00', '16:00:00', 'C-301'),
(7, 3, 'Tuesday', '10:00:00', '16:00:00', 'C-301'),
(8, 3, 'Thursday', '09:00:00', '13:30:00', 'C-301'),
(9, 4, 'Sunday', '10:00:00', '15:30:00', 'C-304'),
(10, 4, 'Wednesday', '09:30:00', '14:30:00', 'C-304'),
(11, 5, 'Monday', '09:00:00', '14:00:00', 'B-205'),
(12, 5, 'Thursday', '10:00:00', '15:00:00', 'B-205'),
(13, 6, 'Saturday', '11:00:00', '16:00:00', 'D-402'),
(14, 6, 'Wednesday', '11:00:00', '16:00:00', 'D-402'),
(15, 7, 'Sunday', '08:30:00', '13:30:00', 'D-405'),
(16, 7, 'Tuesday', '12:00:00', '17:00:00', 'D-405'),
(17, 8, 'Monday', '11:00:00', '16:30:00', 'E-501'),
(18, 9, 'Saturday', '09:00:00', '14:00:00', 'A-108'),
(19, 9, 'Wednesday', '10:00:00', '15:00:00', 'A-108'),
(20, 10, 'Thursday', '11:00:00', '16:00:00', 'E-504');

INSERT INTO patients (patient_id, national_id, full_name, gender, birth_date, phone, blood_type, city, created_at) VALUES
(1, '401283910', 'خليل محمود دار عاصي', 'M', '1986-04-12', '0598211001', 'O+', 'رام الله', '2025-10-02'),
(2, '402519822', 'ميساء عدنان طه', 'F', '1993-08-27', '0598211002', 'A+', 'نابلس', '2025-10-14'),
(3, '400984115', 'جمال فوزي أبو سنينة', 'M', '1972-01-19', '0598211003', 'B+', 'الخليل', '2025-11-01'),
(4, '403771204', 'شهد وائل الحسن', 'F', '2018-05-09', '0598211004', 'O-', 'البيرة', '2025-11-08'),
(5, '401650933', 'رامي سعيد الجعبري', 'M', '1989-12-03', '0598211005', 'AB+', 'بيت لحم', '2025-11-22'),
(6, '402904411', 'هالة نضال قاسم', 'F', '1995-03-14', '0598211006', 'A-', 'طولكرم', '2025-12-01'),
(7, '400312879', 'وليد عصام زكارنة', 'M', '1965-09-28', '0598211007', 'O+', 'جنين', '2025-12-05'),
(8, '403118540', 'تسنيم يونس مرقة', 'F', '2001-06-17', '0598211008', 'B-', 'قلقيلية', '2025-12-10'),
(9, '401842667', 'أنس إبراهيم ردايدة', 'M', '1991-10-22', '0598211009', 'A+', 'أريحا', '2025-12-18'),
(10, '402395708', 'رزان مصطفى عودة', 'F', '1988-02-05', '0598211010', 'O+', 'سلفيت', '2026-01-04'),
(11, '403440192', 'كريم فادي شقير', 'M', '2016-07-30', '0598211011', 'A+', 'رام الله', '2026-01-12'),
(12, '402778356', 'ديما غالب نصار', 'F', '1997-11-11', '0598211012', 'AB-', 'نابلس', '2026-01-19');

INSERT INTO medications (medication_id, med_name, generic_name, dosage_form, unit_price, stock_qty, reorder_level) VALUES
(1, 'Augmentin 1g', 'Amoxicillin/Clavulanate', 'Tablet', 42.00, 85, 20),
(2, 'Acamol 500mg', 'Paracetamol', 'Tablet', 15.00, 140, 30),
(3, 'Zithromax Syrup', 'Azithromycin', 'Syrup', 38.00, 48, 12),
(4, 'Concor 5mg', 'Bisoprolol', 'Tablet', 55.00, 62, 15),
(5, 'Lipitor 20mg', 'Atorvastatin', 'Tablet', 70.00, 50, 12),
(6, 'Voltaren Gel 1%', 'Diclofenac Diethylamine', 'Cream', 32.00, 74, 15),
(7, 'Ventolin Inhaler', 'Salbutamol', 'Inhaler', 45.00, 36, 10),
(8, 'Nexium 40mg', 'Esomeprazole', 'Capsule', 64.00, 58, 15),
(9, 'Tobrex Drops', 'Tobramycin', 'Drops', 29.00, 40, 10),
(10, 'Elocon Cream', 'Mometasone Furoate', 'Cream', 48.00, 33, 10),
(11, 'Glucophage 850mg', 'Metformin', 'Tablet', 26.00, 110, 25),
(12, 'Neurobion Forte', 'Vitamin B1/B6/B12', 'Tablet', 35.00, 90, 20);

-- 20 موعداً (د. طارق الخطيب لديه 6 مواعيد؛ د. عمر كعبي ليس لديه مواعيد لاختبار LEFT JOIN)
INSERT INTO appointments (appointment_id, patient_id, doctor_id, appointment_date, appointment_time, visit_reason, status, created_at) VALUES
(1, 1, 1, '2026-02-02', '09:00:00', 'ألم معدة متكرر وحموضة', 'Completed', '2026-01-30 10:15:00'),
(2, 2, 1, '2026-02-02', '10:00:00', 'فحص دوري وضغط مرتفع', 'Completed', '2026-01-31 11:00:00'),
(3, 3, 3, '2026-02-03', '10:30:00', 'خفقان في القلب ومراجعة تخطيط', 'Completed', '2026-01-31 14:20:00'),
(4, 4, 2, '2026-02-03', '09:30:00', 'ارتفاع حرارة وسعال حاد', 'Completed', '2026-02-01 09:05:00'),
(5, 5, 4, '2026-02-04', '10:00:00', 'التواء في الكاحل الأيمن', 'Completed', '2026-02-01 16:40:00'),
(6, 6, 6, '2026-02-04', '11:30:00', 'طفح جلدي وحكة مستمرة', 'Completed', '2026-02-02 08:50:00'),
(7, 7, 3, '2026-02-05', '10:00:00', 'مراجعة دهون وضغط الدم', 'Completed', '2026-02-02 12:10:00'),
(8, 8, 5, '2026-02-05', '11:00:00', 'انسداد جيوب أنفية وصداع', 'Completed', '2026-02-03 10:30:00'),
(9, 9, 7, '2026-02-08', '09:00:00', 'احمرار وحرقة في العين اليمنى', 'Completed', '2026-02-04 13:15:00'),
(10, 10, 8, '2026-02-09', '12:00:00', 'تنميل في الأطراف وصداع نصفي', 'Completed', '2026-02-05 15:00:00'),
(11, 11, 2, '2026-02-10', '10:00:00', 'التهاب حلق وألم عند البلع', 'Completed', '2026-02-07 09:45:00'),
(12, 1, 1, '2026-02-11', '12:30:00', 'متابعة علاج القرحة الهضمية', 'Completed', '2026-02-08 11:20:00'),
(13, 3, 1, '2026-02-14', '09:30:00', 'استشارة قراءات السكر التراكمي', 'Completed', '2026-02-10 14:00:00'),
(14, 12, 9, '2026-02-14', '11:00:00', 'ألم في الضرس الخلفي', 'Cancelled', '2026-02-11 08:30:00'),
(15, 5, 1, '2026-02-16', '09:00:00', 'إرهاق عام وفحص فيتامينات', 'Scheduled', '2026-02-12 10:10:00'),
(16, 7, 1, '2026-02-18', '13:00:00', 'مراجعة نتائج تحاليل الكبد', 'Scheduled', '2026-02-13 13:45:00'),
(17, 2, 3, '2026-02-19', '10:30:00', 'فحص جهد قلبي وقائي', 'Scheduled', '2026-02-14 09:20:00'),
(18, 12, 4, '2026-02-20', '10:00:00', 'آلام أسفل الظهر', 'Cancelled', '2026-02-14 15:30:00'),
(19, 9, 5, '2026-02-23', '10:30:00', 'متابعة الجيوب الأنفية', 'Scheduled', '2026-02-15 11:50:00'),
(20, 6, 9, '2026-02-25', '11:00:00', 'تنظيف لثة وفحص دوري', 'Cancelled', '2026-02-16 12:00:00');

INSERT INTO medical_records (record_id, appointment_id, diagnosis, symptoms, blood_pressure, temperature_c, doctor_notes, recorded_at) VALUES
(1, 1, 'التهاب معدة حاد وارتجاع مريئي', 'حموضة، ألم أعلى البطن بعد الأكل', '120/80', 36.8, 'تجنب المنبهات والأطعمة الحارة، مراجعة بعد أسبوعين', '2026-02-02 09:25:00'),
(2, 2, 'ارتفاع ضغط دم أولي بسيط', 'صداع خفيف صباحاً', '145/92', 36.7, 'مراقبة الضغط منزلياً وتقليل الصوديوم', '2026-02-02 10:30:00'),
(3, 3, 'اضطراب نبض أذيني حميد', 'خفقان متقطع عند الجهد', '138/88', 36.6, 'إجراء هولتر 24 ساعة والالتزام بالدواء', '2026-02-03 11:05:00'),
(4, 4, 'التهاب شعيبات هوائية حاد', 'حرارة 38.6، سعال جاف', '95/65', 38.6, 'إكثار من السوائل وراحة منزلية لمدة 4 أيام', '2026-02-03 09:55:00'),
(5, 5, 'التواء رباط الكاحل الدرجة الأولى', 'تورم وألم عند الضغط على المفصل', '122/78', 36.9, 'رباط ضاغط وكمادات باردة لمدة 48 ساعة', '2026-02-04 10:30:00'),
(6, 6, 'أكزيما تلامسية موضعية', 'حكة، احمرار وجفاف باليدين', '118/76', 36.7, 'تجنب المنظفات المباشرة واستخدام مرطب طبي', '2026-02-04 11:55:00'),
(7, 7, 'ارتفاع كوليسترول الدم', 'لا توجد أعراض واضحة', '136/86', 36.6, 'إعادة فحص الدهنيات بعد 3 أشهر', '2026-02-05 10:35:00'),
(8, 8, 'التهاب جيوب أنفية بكتيري', 'احتقان أنفي، صداع جبهي', '124/80', 37.8, 'استنشاق بخار وغسول ملحي يومياً', '2026-02-05 11:30:00'),
(9, 9, 'التهاب ملتحمة جرثومي بسيط', 'احمرار وإفرازات صباحية', '119/79', 36.7, 'عدم فرك العين واستخدام منشفة منفصلة', '2026-02-08 09:20:00'),
(10, 10, 'اعتلال أعصاب طرفية خفيف', 'وخز وتنميل بالأطراف مع إرهاق', '125/82', 36.8, 'طلب فحص فيتامين B12 وتنظيم النوم', '2026-02-09 12:40:00'),
(11, 11, 'التهاب لوزتين حاد', 'صعوبة بلع وحرارة متوسطة', '100/68', 38.2, 'سوائل دافئة وإكمال كورس المضاد بالكامل', '2026-02-10 10:25:00'),
(12, 12, 'تحسن ملحوظ في التهاب المعدة', 'تراجع الحموضة بنسبة 80%', '118/78', 36.6, 'الاستمرار على الجرعة أسبوعاً إضافياً ثم إيقافها', '2026-02-11 12:55:00'),
(13, 13, 'سكري النوع الثاني غير مضبوط بالكامل', 'عطش زائد وإرهاق', '140/90', 36.8, 'حمية منخفضة السكريات وممارسة المشي يومياً', '2026-02-14 10:00:00');

INSERT INTO prescriptions (prescription_id, record_id, medication_id, dosage_instructions, duration_days, quantity_dispensed) VALUES
(1, 1, 8, 'حبة واحدة قبل الإفطار بنصف ساعة', 14, 2),
(2, 1, 2, 'حبة عند اللزوم بحد أقصى 3 حبات يومياً', 5, 1),
(3, 2, 2, 'حبة عند الصداع كل 8 ساعات', 7, 1),
(4, 3, 4, 'حبة واحدة صباحاً بعد الأكل', 30, 3),
(5, 3, 5, 'حبة واحدة مساءً قبل النوم', 30, 2),
(6, 4, 3, '5 مل مرة واحدة يومياً', 5, 2),
(7, 4, 7, 'بختان عند ضيق التنفس أو السعال', 15, 1),
(8, 5, 6, 'دهن موضع الإصابة 3 مرات يومياً', 10, 2),
(9, 5, 2, 'حبة كل 6 ساعات للألم', 5, 1),
(10, 6, 10, 'طبقة رقيقة مساءً على المنطقة المصابة', 14, 2),
(11, 7, 5, 'حبة يومياً بعد العشاء', 60, 4),
(12, 7, 4, 'نصف حبة صباحاً بانتظام', 30, 2),
(13, 8, 1, 'حبة كل 12 ساعة بعد الأكل', 7, 3),
(14, 8, 2, 'حبة كل 8 ساعات لتخفيف الصداع', 5, 1),
(15, 9, 9, 'قطرتان في العين اليمنى 4 مرات يومياً', 7, 2),
(16, 10, 12, 'حبة واحدة يومياً بعد الغداء', 30, 3),
(17, 11, 3, '5 مل يومياً بعد الإفطار', 5, 1),
(18, 12, 8, 'حبة واحدة قبل الإفطار', 14, 2),
(19, 13, 11, 'حبة مرتين يومياً مع الوجبات', 30, 4),
(20, 13, 12, 'حبة صباحاً لدعم الأعصاب', 30, 2);

-- 17 فاتورة (للمواعيد المكتملة والمجدولة، وتُستثنى المواعيد الملغاة 14 و18 و20)
INSERT INTO invoices (invoice_id, appointment_id, issue_date, consultation_amount, medication_amount, discount_amount, status) VALUES
(1, 1, '2026-02-02', 120.00, 143.00, 0.00, 'Paid'),
(2, 2, '2026-02-02', 120.00, 15.00, 0.00, 'Paid'),
(3, 3, '2026-02-03', 200.00, 305.00, 20.00, 'Paid'),
(4, 4, '2026-02-03', 100.00, 121.00, 0.00, 'Paid'),
(5, 5, '2026-02-04', 180.00, 79.00, 0.00, 'Paid'),
(6, 6, '2026-02-04', 140.00, 96.00, 0.00, 'Paid'),
(7, 7, '2026-02-05', 200.00, 390.00, 15.00, 'Paid'),
(8, 8, '2026-02-05', 130.00, 141.00, 0.00, 'Paid'),
(9, 9, '2026-02-08', 150.00, 58.00, 0.00, 'Unpaid'),
(10, 10, '2026-02-09', 220.00, 105.00, 0.00, 'Unpaid'),
(11, 11, '2026-02-10', 100.00, 38.00, 0.00, 'Paid'),
(12, 12, '2026-02-11', 120.00, 128.00, 0.00, 'Paid'),
(13, 13, '2026-02-14', 120.00, 174.00, 10.00, 'Partially Paid'),
(14, 15, '2026-02-16', 120.00, 0.00, 0.00, 'Partially Paid'),
(15, 16, '2026-02-18', 120.00, 0.00, 0.00, 'Paid'),
(16, 17, '2026-02-19', 200.00, 0.00, 0.00, 'Unpaid'),
(17, 19, '2026-02-23', 130.00, 0.00, 0.00, 'Unpaid');

-- 16 دفعة (تشمل دفعات مقسّمة بين التأمين والنقد/البطاقة)
INSERT INTO payments (payment_id, invoice_id, payment_date, amount_paid, payment_method, reference_no) VALUES
(1, 1, '2026-02-02', 263.00, 'Cash', 'PAY-2026-001'),
(2, 2, '2026-02-02', 135.00, 'Card', 'PAY-2026-002'),
(3, 4, '2026-02-03', 221.00, 'Bank Transfer', 'PAY-2026-003'),
(4, 5, '2026-02-04', 259.00, 'Cash', 'PAY-2026-004'),
(5, 6, '2026-02-04', 236.00, 'Card', 'PAY-2026-005'),
(6, 8, '2026-02-05', 271.00, 'Bank Transfer', 'PAY-2026-006'),
(7, 12, '2026-02-11', 248.00, 'Bank Transfer', 'PAY-2026-007'),
(8, 3, '2026-02-03', 300.00, 'Insurance', 'PAY-2026-008'),
(9, 3, '2026-02-03', 185.00, 'Cash', 'PAY-2026-009'),
(10, 7, '2026-02-05', 350.00, 'Insurance', 'PAY-2026-010'),
(11, 7, '2026-02-05', 225.00, 'Card', 'PAY-2026-011'),
(12, 11, '2026-02-10', 80.00, 'Cash', 'PAY-2026-012'),
(13, 11, '2026-02-11', 58.00, 'Card', 'PAY-2026-013'),
(14, 13, '2026-02-14', 100.00, 'Cash', 'PAY-2026-014'),
(15, 14, '2026-02-12', 50.00, 'Bank Transfer', 'PAY-2026-015'),
(16, 15, '2026-02-13', 120.00, 'Insurance', 'PAY-2026-016');

-- ============================================================================
-- المرحلة الرابعة: الفهارس، العروض، الاستعلامات المتقدمة، الإجراءات، والمحفزات
-- ============================================================================

-- 1. الفهارس (Indexes) مع تبرير السبب
-- فهرس غير مكرر على هاتف المريض لتسريع البحث اليومي عند الاستقبال من O(N) إلى O(log N)
CREATE INDEX idx_patients_phone
    ON patients (phone);

-- فهرس مركّب لتسريع جدول الطبيب اليومي وفحص تعارض الحجز داخل الإجراء المخزن
CREATE INDEX idx_appointments_doc_datetime
    ON appointments (doctor_id, appointment_date, appointment_time, status);

-- 2. العروض (Views)
-- العرض الأول: جدول الأطباء اليومي/الأسبوعي مع عدد المواعيد الفعّالة لكل طبيب
CREATE OR REPLACE VIEW vw_DoctorSchedule AS
SELECT
    d.doctor_id,
    d.full_name AS doctor_name,
    s.specialty_name,
    ds.day_of_week,
    ds.start_time,
    ds.end_time,
    ds.room_number,
    d.consultation_fee,
    (
        SELECT COUNT(*)
        FROM appointments a
        WHERE a.doctor_id = d.doctor_id
          AND a.status IN ('Scheduled', 'Completed')
    ) AS active_appointments
FROM doctor_schedules ds
INNER JOIN doctors d ON d.doctor_id = ds.doctor_id
INNER JOIN specialties s ON s.specialty_id = d.specialty_id
WHERE d.is_active = 1;

-- العرض الثاني: الملخص المالي لكل مريض (مع تجميع المدفوعات أولاً لمنع تضاعف الفواتير)
CREATE OR REPLACE VIEW vw_PatientBillingSummary AS
SELECT
    p.patient_id,
    p.full_name AS patient_name,
    p.phone,
    p.city,
    COUNT(DISTINCT i.invoice_id) AS invoices_count,
    ROUND(COALESCE(SUM(i.total_amount), 0), 2) AS total_billed,
    ROUND(COALESCE(SUM(COALESCE(pay.paid_sum, 0)), 0), 2) AS total_paid,
    ROUND(COALESCE(SUM(i.total_amount - COALESCE(pay.paid_sum, 0)), 0), 2) AS balance_due
FROM patients p
LEFT JOIN appointments a ON a.patient_id = p.patient_id
LEFT JOIN invoices i ON i.appointment_id = a.appointment_id
LEFT JOIN (
    SELECT invoice_id, SUM(amount_paid) AS paid_sum
    FROM payments
    GROUP BY invoice_id
) pay ON pay.invoice_id = i.invoice_id
GROUP BY p.patient_id, p.full_name, p.phone, p.city;

-- 3. استعلامات الربط (Joins) - 3 استعلامات
-- Q1: عرض المرضى وأطبائهم وتخصصاتهم وتشخيصاتهم للمواعيد المكتملة (5 جداول - INNER JOIN)
SELECT
    a.appointment_id,
    p.full_name AS patient_name,
    d.full_name AS doctor_name,
    s.specialty_name,
    a.appointment_date,
    mr.diagnosis
FROM appointments a
INNER JOIN patients p ON a.patient_id = p.patient_id
INNER JOIN doctors d ON a.doctor_id = d.doctor_id
INNER JOIN specialties s ON d.specialty_id = s.specialty_id
INNER JOIN medical_records mr ON mr.appointment_id = a.appointment_id
WHERE a.status = 'Completed'
ORDER BY a.appointment_date, a.appointment_time;

-- Q2: جميع الأطباء وتخصصاتهم وعدد مواعيدهم الفعّالة وإجمالي الفواتير (4 جداول - LEFT JOIN)
SELECT
    d.doctor_id,
    d.full_name AS doctor_name,
    s.specialty_name,
    COUNT(a.appointment_id) AS active_appts,
    COALESCE(SUM(i.total_amount), 0.00) AS billed_total
FROM doctors d
INNER JOIN specialties s ON d.specialty_id = s.specialty_id
LEFT JOIN appointments a ON d.doctor_id = a.doctor_id AND a.status <> 'Cancelled'
LEFT JOIN invoices i ON i.appointment_id = a.appointment_id
GROUP BY d.doctor_id, d.full_name, s.specialty_name
ORDER BY billed_total DESC, d.doctor_id;

-- Q3: تفاصيل الوصفات الطبية والأدوية المصروفة لكل مريض وطبيب (6 جداول - INNER JOIN)
SELECT
    p.full_name AS patient_name,
    d.full_name AS doctor_name,
    a.appointment_date,
    m.med_name,
    pr.quantity_dispensed,
    m.unit_price,
    ROUND(pr.quantity_dispensed * m.unit_price, 2) AS line_total,
    pr.dosage_instructions
FROM prescriptions pr
INNER JOIN medical_records mr ON mr.record_id = pr.record_id
INNER JOIN appointments a ON a.appointment_id = mr.appointment_id
INNER JOIN patients p ON p.patient_id = a.patient_id
INNER JOIN doctors d ON d.doctor_id = a.doctor_id
INNER JOIN medications m ON m.medication_id = pr.medication_id
ORDER BY a.appointment_date, p.full_name;

-- 4. الدوال التجميعية (Aggregation & Grouping) - 3 استعلامات
-- Q4: إجمالي الإيرادات ومتوسط قيمة الفاتورة لكل تخصص طبي
SELECT
    s.specialty_name,
    COUNT(i.invoice_id) AS invoice_count,
    ROUND(SUM(i.total_amount), 2) AS total_revenue,
    ROUND(AVG(i.total_amount), 2) AS avg_invoice
FROM specialties s
INNER JOIN doctors d ON d.specialty_id = s.specialty_id
INNER JOIN appointments a ON a.doctor_id = d.doctor_id
INNER JOIN invoices i ON i.appointment_id = a.appointment_id
GROUP BY s.specialty_id, s.specialty_name
ORDER BY total_revenue DESC;

-- Q5: الأطباء الذين لديهم أكثر من 5 مواعيد
SELECT
    d.full_name AS doctor_name,
    s.specialty_name,
    COUNT(a.appointment_id) AS appointment_count
FROM doctors d
INNER JOIN specialties s ON d.specialty_id = s.specialty_id
INNER JOIN appointments a ON a.doctor_id = d.doctor_id
GROUP BY d.doctor_id, d.full_name, s.specialty_name
HAVING COUNT(a.appointment_id) > 5;

-- Q6: الأدوية التي تم صرف 4 وحدات منها على الأقل مع متوسط الكمية وإجمالي القيمة
SELECT
    m.med_name,
    COUNT(pr.prescription_id) AS times_prescribed,
    SUM(pr.quantity_dispensed) AS total_qty,
    ROUND(AVG(pr.quantity_dispensed), 2) AS avg_qty,
    ROUND(SUM(pr.quantity_dispensed * m.unit_price), 2) AS sales_value
FROM medications m
INNER JOIN prescriptions pr ON pr.medication_id = m.medication_id
GROUP BY m.medication_id, m.med_name
HAVING SUM(pr.quantity_dispensed) >= 4
ORDER BY total_qty DESC;

-- 5. الاستعلامات الفرعية (Subqueries) - استعلامان
-- Q7: المرضى الذين لم يدفعوا أي فاتورة على الإطلاق (باستخدام NOT EXISTS الآمن مع NULL)
SELECT
    p.patient_id,
    p.full_name,
    p.phone,
    p.city
FROM patients p
WHERE NOT EXISTS (
    SELECT 1
    FROM appointments a
    INNER JOIN invoices i ON i.appointment_id = a.appointment_id
    INNER JOIN payments py ON py.invoice_id = i.invoice_id
    WHERE a.patient_id = p.patient_id
)
ORDER BY p.patient_id;

-- Q8: الطبيب صاحب أعلى دخل محصّل فعلياً من المدفوعات
SELECT
    d.doctor_id,
    d.full_name AS doctor_name,
    s.specialty_name,
    ROUND(SUM(py.amount_paid), 2) AS collected_revenue
FROM doctors d
INNER JOIN specialties s ON s.specialty_id = d.specialty_id
INNER JOIN appointments a ON a.doctor_id = d.doctor_id
INNER JOIN invoices i ON i.appointment_id = a.appointment_id
INNER JOIN payments py ON py.invoice_id = i.invoice_id
GROUP BY d.doctor_id, d.full_name, s.specialty_name
HAVING SUM(py.amount_paid) = (
    SELECT MAX(doc_total)
    FROM (
        SELECT SUM(py2.amount_paid) AS doc_total
        FROM appointments a2
        INNER JOIN invoices i2 ON i2.appointment_id = a2.appointment_id
        INNER JOIN payments py2 ON py2.invoice_id = i2.invoice_id
        GROUP BY a2.doctor_id
    ) AS totals
);

-- 6. الإجراء المخزن (Stored Procedure): حجز موعد جديد مع فحص تعارض الوقت
DELIMITER $$

DROP PROCEDURE IF EXISTS sp_BookAppointment$$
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

    SELECT COUNT(*) INTO v_patient_exists
    FROM patients
    WHERE patient_id = p_patient_id;

    IF v_patient_exists = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Patient does not exist.';
    END IF;

    SELECT COUNT(*) INTO v_doctor_active
    FROM doctors
    WHERE doctor_id = p_doctor_id AND is_active = 1;

    IF v_doctor_active = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Doctor does not exist or is inactive.';
    END IF;

    SELECT COUNT(*) INTO v_conflict_count
    FROM appointments
    WHERE doctor_id = p_doctor_id
      AND appointment_date = p_appt_date
      AND appointment_time = p_appt_time
      AND status <> 'Cancelled';

    IF v_conflict_count > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Time conflict: doctor already has an active appointment at this slot.';
    END IF;

    INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, visit_reason, status)
    VALUES (p_patient_id, p_doctor_id, p_appt_date, p_appt_time, p_visit_reason, 'Scheduled');

    SET p_new_appointment_id = LAST_INSERT_ID();
END$$

-- 7. المحفزات (Triggers)
-- أ) منع صرف دواء إذا كانت الكمية غير كافية في المخزون
DROP TRIGGER IF EXISTS trg_BeforePrescriptionInsert_CheckStock$$
CREATE TRIGGER trg_BeforePrescriptionInsert_CheckStock
BEFORE INSERT ON prescriptions
FOR EACH ROW
BEGIN
    DECLARE v_stock INT DEFAULT 0;

    SELECT stock_qty INTO v_stock
    FROM medications
    WHERE medication_id = NEW.medication_id;

    IF v_stock < NEW.quantity_dispensed THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Insufficient medication stock for this prescription.';
    END IF;
END$$

-- ب) خصم الكمية من المخزون تلقائياً وتحديث قيمة الأدوية وحالة الفاتورة
DROP TRIGGER IF EXISTS trg_AfterPrescriptionInsert_ReduceStock$$
CREATE TRIGGER trg_AfterPrescriptionInsert_ReduceStock
AFTER INSERT ON prescriptions
FOR EACH ROW
BEGIN
    DECLARE v_unit_price DECIMAL(10,2) DEFAULT 0.00;
    DECLARE v_appointment_id INT DEFAULT NULL;
    DECLARE v_invoice_id INT DEFAULT NULL;
    DECLARE v_total DECIMAL(10,2) DEFAULT 0.00;
    DECLARE v_paid DECIMAL(10,2) DEFAULT 0.00;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_invoice_id = NULL;

    SELECT unit_price INTO v_unit_price
    FROM medications
    WHERE medication_id = NEW.medication_id;

    UPDATE medications
    SET stock_qty = stock_qty - NEW.quantity_dispensed
    WHERE medication_id = NEW.medication_id;

    SELECT appointment_id INTO v_appointment_id
    FROM medical_records
    WHERE record_id = NEW.record_id;

    SELECT invoice_id INTO v_invoice_id
    FROM invoices
    WHERE appointment_id = v_appointment_id
    LIMIT 1;

    IF v_invoice_id IS NOT NULL THEN
        UPDATE invoices
        SET medication_amount = medication_amount + (NEW.quantity_dispensed * v_unit_price)
        WHERE invoice_id = v_invoice_id;

        SELECT total_amount INTO v_total
        FROM invoices
        WHERE invoice_id = v_invoice_id;

        SELECT COALESCE(SUM(amount_paid), 0.00) INTO v_paid
        FROM payments
        WHERE invoice_id = v_invoice_id;

        UPDATE invoices
        SET status = CASE
            WHEN v_paid <= 0 THEN 'Unpaid'
            WHEN v_paid + 0.001 >= v_total THEN 'Paid'
            ELSE 'Partially Paid'
        END
        WHERE invoice_id = v_invoice_id;
    END IF;
END$$

-- ج) تحديث حالة الفاتورة تلقائياً فور تسجيل أي دفعة مالية
DROP TRIGGER IF EXISTS trg_AfterPaymentInsert_UpdateInvoice$$
CREATE TRIGGER trg_AfterPaymentInsert_UpdateInvoice
AFTER INSERT ON payments
FOR EACH ROW
BEGIN
    DECLARE v_total DECIMAL(10,2) DEFAULT 0.00;
    DECLARE v_paid DECIMAL(10,2) DEFAULT 0.00;

    SELECT total_amount INTO v_total
    FROM invoices
    WHERE invoice_id = NEW.invoice_id;

    SELECT COALESCE(SUM(amount_paid), 0.00) INTO v_paid
    FROM payments
    WHERE invoice_id = NEW.invoice_id;

    UPDATE invoices
    SET status = CASE
        WHEN v_paid <= 0 THEN 'Unpaid'
        WHEN v_paid + 0.001 >= v_total THEN 'Paid'
        ELSE 'Partially Paid'
    END
    WHERE invoice_id = NEW.invoice_id;
END$$

DELIMITER ;

-- ============================================================================
-- المرحلة الخامسة: إدارة المستخدمين والأمن والمعاملات (Security & Transactions)
-- ============================================================================

-- إنشاء مستخدم موظف الاستقبال بصلاحيات مقيدة (GRANT / REVOKE)
CREATE USER IF NOT EXISTS 'clinic_receptionist'@'localhost' IDENTIFIED BY 'Recp#2026Clinic!';
GRANT SELECT ON clinic_db.specialties TO 'clinic_receptionist'@'localhost';
GRANT SELECT ON clinic_db.doctors TO 'clinic_receptionist'@'localhost';
GRANT SELECT ON clinic_db.doctor_schedules TO 'clinic_receptionist'@'localhost';
GRANT SELECT, INSERT, UPDATE ON clinic_db.patients TO 'clinic_receptionist'@'localhost';
GRANT SELECT, INSERT, UPDATE ON clinic_db.appointments TO 'clinic_receptionist'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON clinic_db.invoices TO 'clinic_receptionist'@'localhost';
-- سحب صلاحيات التعديل والحذف على الفواتير لحماية السجلات المالية
REVOKE INSERT, UPDATE, DELETE ON clinic_db.invoices FROM 'clinic_receptionist'@'localhost';

-- إنشاء مستخدم الصيدلي
CREATE USER IF NOT EXISTS 'clinic_pharmacist'@'localhost' IDENTIFIED BY 'Pharm#2026Clinic!';
GRANT SELECT ON clinic_db.medical_records TO 'clinic_pharmacist'@'localhost';
GRANT SELECT, UPDATE ON clinic_db.medications TO 'clinic_pharmacist'@'localhost';
GRANT SELECT, INSERT ON clinic_db.prescriptions TO 'clinic_pharmacist'@'localhost';

-- إنشاء مستخدم مدقق التقارير (قراءة فقط على العروض)
CREATE USER IF NOT EXISTS 'clinic_auditor'@'localhost' IDENTIFIED BY 'Audit#2026Clinic!';
GRANT SELECT ON clinic_db.vw_DoctorSchedule TO 'clinic_auditor'@'localhost';
GRANT SELECT ON clinic_db.vw_PatientBillingSummary TO 'clinic_auditor'@'localhost';

FLUSH PRIVILEGES;

-- مثال معاملة ذرّية (Transaction): حجز موعد وإصدار فاتورته كوحدة واحدة
-- استُخدم ROLLBACK في ختام التجربة للحفاظ على عدد البيانات الأصلية بعد اختبار الملف،
-- وللحفظ الفعلي في بيئة العمل استبدل ROLLBACK بالأمر COMMIT.
START TRANSACTION;

INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, visit_reason, status)
VALUES (4, 6, '2026-03-01', '12:00:00', 'متابعة حساسية الجلد', 'Scheduled');

SET @new_appt_id = LAST_INSERT_ID();
SET @doc_fee = (SELECT consultation_fee FROM doctors WHERE doctor_id = 6);

INSERT INTO invoices (appointment_id, issue_date, consultation_amount, medication_amount, discount_amount, status)
VALUES (@new_appt_id, '2026-03-01', @doc_fee, 0.00, 0.00, 'Unpaid');

-- في حالة نجاح العمليتين معاً: COMMIT;
-- في حالة حدوث أي خطأ أو رغبة في الإلغاء:
ROLLBACK;

-- فحص سريع للعروض بعد التنفيذ
SELECT * FROM vw_DoctorSchedule LIMIT 10;
SELECT * FROM vw_PatientBillingSummary;
