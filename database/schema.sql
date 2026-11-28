-- ====================================================================
-- MediChannel Hospital Channelling and Appointment System
-- Complete PostgreSQL Schema Definition & Seed Data
-- ====================================================================
-- Timezone requirement: Asia/Colombo
-- Currency requirement: NUMERIC for money
-- Encryption requirement: AES-256-GCM for PII & Medical Data at rest
-- Search requirement: HMAC-SHA256 for searchable encrypted fields (email, NIC)
-- Security: Passwords stored as Bcrypt hashes ('Password123!' for all mock users)
-- ====================================================================

SET timezone = 'Asia/Colombo';

-- Drop existing tables in reverse dependency order
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS notices CASCADE;
DROP TABLE IF EXISTS feedback CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS chat_messages CASCADE;
DROP TABLE IF EXISTS consultations CASCADE;
DROP TABLE IF EXISTS appointments CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS rooms CASCADE;
DROP TABLE IF EXISTS doctors CASCADE;
DROP TABLE IF EXISTS specialisations CASCADE;
DROP TABLE IF EXISTS patients CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- --------------------------------------------------------------------
-- 1. USERS TABLE
-- --------------------------------------------------------------------
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    email_hash CHAR(64) UNIQUE NOT NULL,
    email_encrypted TEXT NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('CUSTOMER', 'DOCTOR', 'MANAGER', 'ADMIN')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'LOCKED')),
    failed_login_attempts INT NOT NULL DEFAULT 0,
    lock_until TIMESTAMPTZ,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email_hash ON users(email_hash);
CREATE INDEX idx_users_role ON users(role);

-- --------------------------------------------------------------------
-- 2. PATIENTS TABLE
-- --------------------------------------------------------------------
CREATE TABLE patients (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT UNIQUE NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    nic_hash CHAR(64) UNIQUE NOT NULL,
    full_name_encrypted TEXT NOT NULL,
    nic_encrypted TEXT NOT NULL,
    date_of_birth_encrypted TEXT NOT NULL,
    gender_encrypted TEXT NOT NULL,
    phone_encrypted TEXT NOT NULL,
    address_encrypted TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_patients_nic_hash ON patients(nic_hash);
CREATE INDEX idx_patients_user_id ON patients(user_id);

-- --------------------------------------------------------------------
-- 3. SPECIALISATIONS TABLE
-- --------------------------------------------------------------------
CREATE TABLE specialisations (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- --------------------------------------------------------------------
-- 4. DOCTORS TABLE
-- --------------------------------------------------------------------
CREATE TABLE doctors (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT UNIQUE NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    specialisation_id BIGINT NOT NULL REFERENCES specialisations(id) ON DELETE RESTRICT,
    slmc_reg_number VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    qualifications TEXT NOT NULL,
    fee NUMERIC(10, 2) NOT NULL CHECK (fee >= 0),
    bio TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_doctors_specialisation ON doctors(specialisation_id);
CREATE INDEX idx_doctors_user_id ON doctors(user_id);

-- --------------------------------------------------------------------
-- 5. ROOMS TABLE
-- --------------------------------------------------------------------
CREATE TABLE rooms (
    id BIGSERIAL PRIMARY KEY,
    room_number VARCHAR(50) UNIQUE NOT NULL,
    building_or_floor VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- --------------------------------------------------------------------
-- 6. SESSIONS TABLE (BR-01, BR-02)
-- --------------------------------------------------------------------
CREATE TABLE sessions (
    id BIGSERIAL PRIMARY KEY,
    doctor_id BIGINT NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    room_id BIGINT REFERENCES rooms(id) ON DELETE RESTRICT,
    session_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    session_type VARCHAR(20) NOT NULL CHECK (session_type IN ('PHYSICAL', 'ONLINE')),
    max_patients INT NOT NULL CHECK (max_patients >= 1 AND max_patients <= 60),
    minutes_per_patient INT NOT NULL CHECK (minutes_per_patient >= 5 AND minutes_per_patient <= 30),
    fee NUMERIC(10, 2) NOT NULL CHECK (fee >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    delay_minutes INT NOT NULL DEFAULT 0 CHECK (delay_minutes >= 0),
    current_serving_number INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    -- BR-01: Time validity and room check
    CONSTRAINT chk_session_times CHECK (start_time < end_time),
    CONSTRAINT chk_session_room CHECK (
        (session_type = 'PHYSICAL' AND room_id IS NOT NULL) OR
        (session_type = 'ONLINE' AND room_id IS NULL)
    )
);

CREATE INDEX idx_sessions_doctor_date ON sessions(doctor_id, session_date);
CREATE INDEX idx_sessions_date_status ON sessions(session_date, status);
CREATE INDEX idx_sessions_room_date ON sessions(room_id, session_date);

-- --------------------------------------------------------------------
-- 7. APPOINTMENTS TABLE (BR-03, BR-04, BR-06, BR-07, BR-08, BR-11)
-- --------------------------------------------------------------------
CREATE TABLE appointments (
    id BIGSERIAL PRIMARY KEY,
    booking_reference VARCHAR(50) UNIQUE NOT NULL,
    session_id BIGINT NOT NULL REFERENCES sessions(id) ON DELETE RESTRICT,
    patient_id BIGINT NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    appointment_number INT NOT NULL CHECK (appointment_number >= 1),
    estimated_time TIMESTAMPTZ NOT NULL,
    reason_for_visit_encrypted TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED', 'ARRIVED', 'IN_CONSULTATION', 'COMPLETED', 'NO_SHOW', 'CANCELLED')),
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID')),
    payment_method VARCHAR(20) CHECK (payment_method IN ('CASH', 'CARD')),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    -- BR-03: Unique appointment numbers per session
    CONSTRAINT uq_session_appointment_number UNIQUE (session_id, appointment_number)
);

-- BR-04: Only one ACTIVE appointment per patient in a session (Partial Unique Index)
CREATE UNIQUE INDEX idx_uq_active_patient_session ON appointments (session_id, patient_id) WHERE status != 'CANCELLED';

CREATE INDEX idx_appointments_session ON appointments(session_id);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_appointments_status ON appointments(status);

-- --------------------------------------------------------------------
-- 8. CONSULTATIONS TABLE (BR-08, BR-09)
-- --------------------------------------------------------------------
CREATE TABLE consultations (
    id BIGSERIAL PRIMARY KEY,
    appointment_id BIGINT UNIQUE NOT NULL REFERENCES appointments(id) ON DELETE RESTRICT,
    doctor_id BIGINT NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    patient_id BIGINT NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMPTZ,
    diagnosis_encrypted TEXT,
    advice_encrypted TEXT,
    prescription_encrypted TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'COMPLETED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_consultations_patient ON consultations(patient_id);
CREATE INDEX idx_consultations_doctor ON consultations(doctor_id);

-- --------------------------------------------------------------------
-- 9. CHAT MESSAGES TABLE (RT-03)
-- --------------------------------------------------------------------
CREATE TABLE chat_messages (
    id BIGSERIAL PRIMARY KEY,
    consultation_id BIGINT NOT NULL REFERENCES consultations(id) ON DELETE RESTRICT,
    sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    message_encrypted TEXT NOT NULL,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMPTZ
);

CREATE INDEX idx_chat_messages_consultation ON chat_messages(consultation_id, sent_at);

-- --------------------------------------------------------------------
-- 10. NOTIFICATIONS TABLE (RT-04)
-- --------------------------------------------------------------------
CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('CALL_NEXT', 'THREE_AWAY', 'DELAYED', 'CANCELLED', 'CONSULTATION_STARTED')),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    related_appointment_id BIGINT REFERENCES appointments(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read);

-- --------------------------------------------------------------------
-- 11. FEEDBACK TABLE
-- --------------------------------------------------------------------
CREATE TABLE feedback (
    id BIGSERIAL PRIMARY KEY,
    appointment_id BIGINT UNIQUE NOT NULL REFERENCES appointments(id) ON DELETE RESTRICT,
    patient_id BIGINT NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    doctor_id BIGINT NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('PENDING', 'APPROVED', 'HIDDEN')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_feedback_doctor ON feedback(doctor_id);

-- --------------------------------------------------------------------
-- 12. NOTICES TABLE
-- --------------------------------------------------------------------
CREATE TABLE notices (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    published_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- --------------------------------------------------------------------
-- 13. AUDIT LOGS TABLE
-- --------------------------------------------------------------------
CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    user_role VARCHAR(50),
    action VARCHAR(100) NOT NULL,
    details TEXT,
    ip_address VARCHAR(45) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);

-- ====================================================================
-- SEED DATA (Fictional Records for Every Role & Appointment Status)
-- ====================================================================

-- Insert Users
INSERT INTO users (id, email_hash, email_encrypted, password_hash, role, status, failed_login_attempts, must_change_password) VALUES
  (1, 'abbc86b9def2a5506a912fffe8210e8c0e527634212fafe2a0970e99ad750e5a', 'bC1E1+wobNfKM/4uUMrLm9S7xnVSD6bi6zIs+EyM89z96MoINyxOeWl5/uwlezmC', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'ADMIN', 'ACTIVE', 0, false),
  (2, '06a97a27fc5e513ab63d3b1187dd196e73e28f0a5cac0111e32265b827ddb8dd', 'GQ2rAaoAzq1VnqGSRWY3tiiMYS8f5GPH1wiHnSfzHe89spvYRmOPzV0FW4nxv622VtI=', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'MANAGER', 'ACTIVE', 0, false),
  (3, '9b4fb35f00fb8c9f3dc6c46b349514f8710ac0f1015fb0d810774495d540738d', 'CeFxJJwXIKZal2NGEVpJlRdNUBZORgYUEtj+kWDFsAofphK9JeT8QMQAm24+riHEdjL3sA==', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'DOCTOR', 'ACTIVE', 0, false),
  (4, 'fd0439343034c6411fa686fc18ae38bc92507ff4ce1453d084dccd7337a88f24', 'lmP/zTGpXzvcCWsCKRk89W8VveU75IUs3hrNU3m02NPLGUVKPoqEF/YPmMNUdepxdh3e', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'DOCTOR', 'ACTIVE', 0, false),
  (5, 'c905f63bfd7480827f56c4f534a181e93f134579db7c1d8826cc14d3b1a05821', 'HiFfXLkiY8fIi8KvQZZHJ++J7rA4sXjtE3cI9Xarii2ic5UBooxnCdRm4AWPEVMF510v11lF', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'DOCTOR', 'ACTIVE', 0, false),
  (6, 'b1a03042c337a6fe10b247d93412c106cbb9675e29c5d5e3836b3b66825c3bf4', '07VwygxpczwwIpXcBKagI1mLPaEqQcbUI3Ju/UEzUI5LMkz7txf5vR8iXwkYdNgolo1f', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'CUSTOMER', 'ACTIVE', 0, false),
  (7, '3efb1869325b26d3870b389f00556af54e10163996b509aa825a7d069e1537c4', '2JJOfSexLKoMRgrzOgvJJ6A7XZCqAysyoEWZhgZbY5gwZ8o19zGy6HfQnWiSrn9/kNkx', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'CUSTOMER', 'ACTIVE', 0, false),
  (8, 'b17add65e059ad52845135bea2216718e42c8660dca6e76ec4135c1527f84ce3', 'ho9gewcwgbuIY24+mhSX3BMSSrlluL0FKVYiDDpRtrwqeFnUdeRk/IedE8fC/B0mkhLyuiPl', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'CUSTOMER', 'ACTIVE', 0, false),
  (9, '1b59acaa4844d0826e21913363366984fe8ec5851f19bb221bfa24b42be7a39c', 'jn9YE8C4WlGLryfzw8PddTnczr14IcLOoH/HIePmmmNZl1OtgErvEx9h8WyRysybeMOd7Q==', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'CUSTOMER', 'ACTIVE', 0, false),
  (10, 'e23084363cd28941a43a8c9325dee5d3158cc3ec9cc2178e119d1042ca5ea53e', '1XxkV5gw8FbDJVMNAMb7UCuTrqS/rwG1MFdRura26ifcvMBCGf+Jkg/md/SuVCf1o8oQ', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'CUSTOMER', 'ACTIVE', 0, false),
  (11, 'fca8d4fd47b67fbcb3bf757c3a5dca291d9f2bf870f5e446b3edd1a1b5eba6dd', 'ZTayKPtbzOGDVytStgJv+r1SPxg7W8uqTVUfukTweP464obmzw0iE71e2wDZcljOFxlDJaK2Gg==', '$2a$10$.xL4HL1YEj//1UkXZawkzeOIG7M0CqW2./Ai2FyO226E1WQY5pEg6', 'CUSTOMER', 'ACTIVE', 0, false);
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));

-- Insert Patients
INSERT INTO patients (id, user_id, nic_hash, full_name_encrypted, nic_encrypted, date_of_birth_encrypted, gender_encrypted, phone_encrypted, address_encrypted) VALUES
  (1, 6, 'a45e9a7f85a14770b432fe3390832461ef544beae7461423abe1f40c6ac68809', 'UouMk4MRFs3AastGCHOr5T05gWiD78uouDQlCVRUDO+3vmD1W7DhPg==', 'TfrRlE4loEF8GLB6K5/tzLoPimGYN2WLnoiIduLhCPVdVxPWgcdEDg==', 'b7mCc1HlqVZf5f8TgQUn61D3Hvre5enQGTF2aHSbV+Qudu/XS9M=', 'm0Gi8q5978PeHJCOG/do6a0btr0csMEI+dh0t766mXM=', 'l13pXik8JyvcoSgPCXGHXYEns3anG0N1m1jaA3JGJT+hK7h+jHY=', 'MMBqL0Y8Ce5U/+TeLV5LZzSQE9jEYxY+Ix+/5G1mg7379yxkN9G4Tago/Dgx0hWD6j153ZGA1acdgA=='),
  (2, 7, '8d84e1c69d10b433ad91113b4dc9e0c99a0c851f671de4cbeea2278309f5bedf', 'I1vUCklyrzGEqYU1iuU2r3u9jfILGFvNLnBJNiSzzVpzilO+YFtdWLb/', 'ClhWSs/FAfmtPKWFShn4IQgIy+foCa1HQemNXAIH922KuqgmAFEHGA==', 'v/qnkQ7pCOp2EetoOu3fbFgV2aiGS6/dXlWMWOYkyyrzVVRM9Yw=', 'bFBcsJ9xa8Y+Cj/l8RKiZFdDM4YJDEaMtGIZS1hjETs=', 'ty+V/etAfjdrgv9yRh8Kuz07cvHpjNAjPerLTZkJxe6jSBsOUd4=', 'bgdh7Lv52kR0rpOp5LCiFAXfk5O+Bw3l9HylCjb6Y/K6H6m+/x4NjnT7hrqdss+KSfPwCA6RUA=='),
  (3, 8, 'd9081f3ef398476d3f0924c4c4976b909cf7dc0b9b162aa43eeee8e5a4c40507', 'Sd7AUywKm+4UfdoDv0UkFxwJItEfHHan5LdEV87sZOz6pvdqwX+PAsUgkaz/VCLzTALG', 'Ke6gC8jv3PYYk29z7+cm1jp56/PYrnJ0sKns63fU3Y5dToRyATA=', 'CZne0HXQ9skjtQ9TjHL1Sg6GZTGY7ab8v0kEn7Ac7Wzs5l1aNTs=', 'zEcYc9PWCW5jvc+MMVC4CcbG6KC+4KtXV9PiqWWZ6a0m3w==', 'NWzDaHlAnEs7EVQLLY+KvB6DZURq7tZNRhIA3x8YJVGDxBh+2co=', 'MIV2Y/N5+uEBqlX8tl387VAW5SQAN1EWlgNtG4jgXNh4jAKaAQ3gJJE6Yz2KUASYKg/srPy73fDTj7o='),
  (4, 9, '859cd603862527391e9329feae4216277111cb7f48bdfa35c7d3abcfc5bd467a', '7MlEypXnqTO7Rt4pW8Hx1JaAZPDzJm31msj2i03oGOmG7p9f1FZcmA==', 'vj7FspWY4E2BVYVgfSyvW5aCcvbh2aUMhL/YFhf53GAeOM3x7X26dw==', 'TlvSqsGyK496e95Q1neggmoJybmZ80a1YneyxLJvMi5cL4V4Ctc=', '4UxZfxX9jgyyjY7iYQCcOkg1eIKYsabl22LiLqIp4fb2Nw==', 'G7PamLqTEO9zJEXVc03XUz5SQTKsUOeEI/NmRlFytQaw3Q8Kw3U=', 'oZeSyBXDEaFy/GerYP3k1Ydpuu1D74uTLa4zS1wYpwpw7KdWMFtcAkHNwT1X06IZCVXiwR6ode0bf00='),
  (5, 10, 'e6efe71b7116d5268421dde584e316c6aed8a6e387aee983dc3a20617d9b0e8a', 'dFI0DF8wu1YUNpKCnUunynyukWoquZkx96Yu4Nh2JipBMb2D/0QlW3JF80c=', 'P9YwK8W7mK7DUd66fYjZ0sldrZoxa+SA+SiG+ACfv1LBxu4Eyi7k2Q==', 'qqqUYJmrloRg2ni/ae1JrHuklWAOGSY6LTmOMhDZKsQuWqT6yGk=', '+Ced4zmrmtlell8b9APjU/uJwLxvKe0dla4R7hdl3bE=', 'SXPFPTHDP2zwFJPYK37XIYBANznmoF6U322VUw7dE38K93+CR/0=', 'eQ2e3X2vRcrcvfdv40LOXhyBtHx3SRWaVOqZaXtIA5vLv47BQzWsBzEz9zDfl3NXEvGKAb8k2IFn'),
  (6, 11, '2edbf747f698a7a6060784197707467f74b8c3b3ddb5e497f6cf7a7d5d7640e3', 'UTtEzSxTt9HuFvZJCuR6ZcX6st+OdPsFdLAq28RQQlc0aJU26+Rz6MEGHjA=', 'ip/eSQPobW8IuLBgeL3br5SE1vJE9FtFQMifwToJCl7Pi7NUsoaWsA==', '6ZlltHKj0wWVtbtFm7aZadxlSWDbb5irBht4UZWBaR3uSNoODMg=', '0QipebDDkXNrDKy+vb4Y4RjjZvcG+6VVhj9IsHtCCCE=', 'qGlyyJSV+MsbtsgRrfNwXUsBXxhAL51sa57HDTtt4580gXSP7gM=', '1lq8QZctEzV4geyF/ZteXCCI+xy+1hnJO6rdDqY+WqOIKFCEtabczhXlCvCagWnIX4fpQnYrVQgl');
SELECT setval('patients_id_seq', (SELECT MAX(id) FROM patients));

-- Insert Specialisations
INSERT INTO specialisations (id, name, description) VALUES
  (1, 'Cardiology', 'Specialist medical care in Cardiology'),
  (2, 'Dermatology', 'Specialist medical care in Dermatology'),
  (3, 'Neurology', 'Specialist medical care in Neurology'),
  (4, 'Pediatrics', 'Specialist medical care in Pediatrics'),
  (5, 'Orthopedics', 'Specialist medical care in Orthopedics'),
  (6, 'General Medicine', 'Specialist medical care in General Medicine'),
  (7, 'ENT', 'Specialist medical care in ENT'),
  (8, 'Gynecology & Obstetrics', 'Specialist medical care in Gynecology & Obstetrics'),
  (9, 'Psychiatry', 'Specialist medical care in Psychiatry'),
  (10, 'Ophthalmology', 'Specialist medical care in Ophthalmology'),
  (11, 'Gastroenterology', 'Specialist medical care in Gastroenterology'),
  (12, 'Endocrinology', 'Specialist medical care in Endocrinology'),
  (13, 'Pulmonology', 'Specialist medical care in Pulmonology'),
  (14, 'Oncology', 'Specialist medical care in Oncology'),
  (15, 'Nephrology', 'Specialist medical care in Nephrology');
SELECT setval('specialisations_id_seq', (SELECT MAX(id) FROM specialisations));

-- Insert Doctors
INSERT INTO doctors (id, user_id, specialisation_id, slmc_reg_number, full_name, qualifications, fee, bio) VALUES
  (1, 3, 1, 'SLMC-12450', 'Dr. Aruna Perera', 'MBBS (Colombo), MD (Cardiology), MRCP (UK)', 3500.00, 'Senior Consultant Cardiologist with 18 years clinical experience at National Hospital.'),
  (2, 4, 2, 'SLMC-15890', 'Dr. Shirani Silva', 'MBBS (Peradeniya), MD (Dermatology)', 3000.00, 'Consultant Dermatologist specialising in cosmetic dermatology and pediatric skin disorders.'),
  (3, 5, 3, 'SLMC-18720', 'Dr. Sanjeewa Fernando', 'MBBS (Kelaniya), MD (Neurology), FRCP (Lon)', 4000.00, 'Consultant Neurologist expert in stroke rehabilitation, headaches and neuro-degenerative care.');
SELECT setval('doctors_id_seq', (SELECT MAX(id) FROM doctors));

-- Insert Rooms
INSERT INTO rooms (id, room_number, building_or_floor, is_active) VALUES
  (1, 'Room 101', 'Ground Floor - Main Wing', true),
  (2, 'Room 102', 'Ground Floor - Main Wing', true),
  (3, 'Room 201', 'First Floor - Consultation Suites', true),
  (4, 'Room 202', 'First Floor - Consultation Suites', true);
SELECT setval('rooms_id_seq', (SELECT MAX(id) FROM rooms));

-- Insert Sessions
INSERT INTO sessions (id, doctor_id, room_id, session_date, start_time, end_time, session_type, max_patients, minutes_per_patient, fee, status, delay_minutes, current_serving_number) VALUES
  (1, 1, 1, CURRENT_DATE, '09:00:00', '12:00:00', 'PHYSICAL', 20, 10, 3500.00, 'IN_PROGRESS', 15, 2),
  (2, 2, NULL, CURRENT_DATE, '14:00:00', '17:00:00', 'ONLINE', 15, 12, 3000.00, 'OPEN', 0, 0),
  (3, 3, 2, CURRENT_DATE + INTERVAL '1 day', '10:00:00', '13:00:00', 'PHYSICAL', 25, 10, 4000.00, 'SCHEDULED', 0, 0),
  (4, 1, 1, CURRENT_DATE - INTERVAL '1 day', '09:00:00', '12:00:00', 'PHYSICAL', 15, 10, 3500.00, 'COMPLETED', 0, 3),
  (5, 2, 3, CURRENT_DATE + INTERVAL '2 day', '15:00:00', '18:00:00', 'PHYSICAL', 20, 10, 3000.00, 'CANCELLED', 0, 0);
SELECT setval('sessions_id_seq', (SELECT MAX(id) FROM sessions));

-- Insert Appointments covering all statuses: BOOKED, ARRIVED, IN_CONSULTATION, COMPLETED, NO_SHOW, CANCELLED
INSERT INTO appointments (id, booking_reference, session_id, patient_id, appointment_number, estimated_time, reason_for_visit_encrypted, status, payment_status, payment_method, paid_at) VALUES
  (1, 'MC-20261109-001', 1, 1, 1, CURRENT_DATE + TIME '09:15:00', 'pUH0mOojwAu1PCMue37A3qdZHeYZGQG5czxu0qas/RrivJUghCu0Pq2h4VLNiUVydydP3kYR0WlRqNM/br4QmguCEHNtMbWn5DpzpO/xIn5T3Mn6AEE/mzyLTQwKTwgGlWKM', 'COMPLETED', 'PAID', 'CASH', CURRENT_TIMESTAMP - INTERVAL '2 hours'),
  (2, 'MC-20261109-002', 1, 2, 2, CURRENT_DATE + TIME '09:25:00', 'UOlM8C9o6YfYsA2I/Eaq6Zn+/lnX07qb2chVqBU8r9oPAUcimfZAikMhtjwz9vF7Jepcvy2p7tD4pNgutn1bvINWgYJRvQq8aukM9u8=', 'IN_CONSULTATION', 'PAID', 'CARD', CURRENT_TIMESTAMP - INTERVAL '1 hour'),
  (3, 'MC-20261109-003', 1, 3, 3, CURRENT_DATE + TIME '09:35:00', 'Dn6PYFooScyhS9ULk9kreNvcEWTt2QKScUxKKk5ZMQEq9KDI5CddGf5vxs1AHSq70VC2scWK5ZqRkfy8SSbr+vbgZhuH1aktmQuYU4ipJpRtfi6KWkY=', 'ARRIVED', 'PAID', 'CASH', CURRENT_TIMESTAMP - INTERVAL '30 minutes'),
  (4, 'MC-20261109-004', 1, 4, 4, CURRENT_DATE + TIME '09:45:00', 'V18KnRLLzQlDmAF5TXhmA+z4ULFYSHk5xFVwQ84kMHghqtWbF+bPGTChPx7QDUEO4Ph7JnDKk6m7f6XfBS+f0g==', 'BOOKED', 'PENDING', NULL, NULL),
  (5, 'MC-20261109-005', 1, 5, 5, CURRENT_DATE + TIME '09:55:00', 'BR0gQJ2cfFnp1IfePt75jV7Q13ncIE1mjPNDAJ3aBn5nLfX+zQwEGTHZqL7DeMMicb0werD9+0LdEzZucVtHv2dsAe7dbiFZDA==', 'NO_SHOW', 'PAID', 'CARD', CURRENT_TIMESTAMP - INTERVAL '3 hours'),
  (6, 'MC-20261109-006', 1, 6, 6, CURRENT_DATE + TIME '10:05:00', 'fB+VwxnAtAPdrErWKBixwIjGgCTDJI1yJDS0xzFPaoAb+3q6qqlW40A8D3jeYQQGaCfXfAtrgnjRLdp9ccT3iTB54f4zrts=', 'CANCELLED', 'PENDING', NULL, NULL),
  (7, 'MC-20261109-007', 2, 1, 1, CURRENT_DATE + TIME '14:00:00', 'UOlM8C9o6YfYsA2I/Eaq6Zn+/lnX07qb2chVqBU8r9oPAUcimfZAikMhtjwz9vF7Jepcvy2p7tD4pNgutn1bvINWgYJRvQq8aukM9u8=', 'BOOKED', 'PAID', 'CARD', CURRENT_TIMESTAMP - INTERVAL '10 minutes');
SELECT setval('appointments_id_seq', (SELECT MAX(id) FROM appointments));

-- Insert Consultations (Online & Physical)
INSERT INTO consultations (id, appointment_id, doctor_id, patient_id, started_at, ended_at, diagnosis_encrypted, advice_encrypted, prescription_encrypted, status) VALUES
  (1, 1, 1, 1, CURRENT_TIMESTAMP - INTERVAL '90 minutes', CURRENT_TIMESTAMP - INTERVAL '70 minutes', '7+Oq/cc3omNx6XKViaTz1uF9J5xEWKl6zlJru02CEaziWe6nKkQvIJsdWwh34uw/4e5Zo8AFGQRWQ6isW8IAToj8552hVZJBP7F7V0+yND+24j5TpzpZ', 'IVXtA5SBx4vJ0j25gLZvH+ZBket8zb+O0z0MzVHBY/lVHy7zwelKFQ89YgC9ca90AkC4jM7g6e/J5gK5gurf1ZuKjgpUpG58mOqc/DI+TzJcDDlcMfV55DzbHm/QabY=', 'p3uE8m7irB9+mDUKdSsNZb2QF9A1rbsLYaLAL/kS/V3HBluXRfEscOfwm6ETuxWQNMlBlO4SCTRgSQ7n6zzppk5nafAf8kglqP67tFxzgOjMGyNBo01xH2HRhFQm0NETRv/fSlTuHw==', 'COMPLETED'),
  (2, 2, 1, 2, CURRENT_TIMESTAMP - INTERVAL '15 minutes', NULL, 'wuHKh9m0suJcjx3beZD/GCbLAz0q7i56FTMLOi1AAgpnBDVNgSHS7BHanqHbQC1M6dUKPM0MFzrrb7TeGwk=', 'pe1gQzEnPOW/QByE1xxaOWwgKawbU4PgHU/0/z+PDuHUstapoJkhg3cVFJWi/C0TQ2DDSraHfOB1rLB1sTn2Ck4DP5ML6FHJZK3vaMbTz4jwXmBmiXeVk4D7', 'vtrDLkfhs9wnnTfwfpdINzlt8VIEXKnPkojBU5CM7KEBOOC3QZKzKWWzsTgmYPwGXVkUED81Msm/p+geZTBPWXORuw0NkzvCVslQsFp0gE4yYae/ss2WvD+ehD+zdJYHfeLAaVxQZhbLJD6zBs9ksSSe1w==', 'IN_PROGRESS');
SELECT setval('consultations_id_seq', (SELECT MAX(id) FROM consultations));

-- Insert Real-time Consultation Chat Messages
INSERT INTO chat_messages (id, consultation_id, sender_id, message_encrypted, sent_at) VALUES
  (1, 2, 7, 'rlJUvDzhQ3ujQLaox3H5gxUPZhr0fU9I/7dBRsMyv2JOKE968n7r6GBpx6AMg7FBll8e8wezhPWI0FDN/Chx/qmNkOna7VzmfGcBghuyy8/qx9TnHDxO7RLG4jsVSqH4', CURRENT_TIMESTAMP - INTERVAL '12 minutes'),
  (2, 2, 3, 'IueMk88gDibWv5MCmTgqAC5zpdG/yIhUxERh+jwap/B+DIK4Eusc5fwmCBFfNQJitqmY0L3Z53EI0mk9Sl272vd1Ip3SX3q2bCnLb7+9Z4N4hOSEYhwCHxmh/czFegDGRJ34muQ=', CURRENT_TIMESTAMP - INTERVAL '10 minutes'),
  (3, 2, 7, 'NnByD1qax0zjFgqeowsGUNo0+Nngenh6pGMgMF329RIv+mp4P/gcjuUJDy9SYUJPvHdSK32y4k3P+tV97Ly7J7jxU0oPrV4hBTZ9j8IkaJefYSzAGI8AsVeTtQgv5GSxsCalGEppkaB3QWA=', CURRENT_TIMESTAMP - INTERVAL '8 minutes');
SELECT setval('chat_messages_id_seq', (SELECT MAX(id) FROM chat_messages));

-- Insert Notifications
INSERT INTO notifications (id, user_id, title, message, type, is_read, related_appointment_id) VALUES
  (1, 7, 'Consultation Started', 'Dr. Aruna Perera has called your appointment #2.', 'CALL_NEXT', false, 2),
  (2, 8, '3 Numbers Away', 'Your appointment #3 is upcoming shortly. Please stay nearby.', 'THREE_AWAY', false, 3),
  (3, 9, 'Session Delay Notice', 'Session with Dr. Aruna Perera is delayed by 15 minutes.', 'DELAYED', true, 4);
SELECT setval('notifications_id_seq', (SELECT MAX(id) FROM notifications));

-- Insert Feedback
INSERT INTO feedback (id, appointment_id, patient_id, doctor_id, rating, comment, status) VALUES
  (1, 1, 1, 1, 5, 'Dr. Aruna Perera was very thorough and attentive. Explained medication clearly.', 'APPROVED');
SELECT setval('feedback_id_seq', (SELECT MAX(id) FROM feedback));

-- Insert Hospital Notices
INSERT INTO notices (id, title, content, published_by, is_active) VALUES
  (1, 'Holiday Channelling Hours - Poya Day', 'All outpatient channelling services will operate from 8:00 AM to 1:00 PM on upcoming Full Moon Poya Day.', 2, true),
  (2, 'Cardiology Wing Expansion', 'A new echocardiogram unit has opened on the 2nd floor for rapid cardiac evaluations.', 2, true);
SELECT setval('notices_id_seq', (SELECT MAX(id) FROM notices));

-- Insert Audit Logs (Zero Medical Data or Passwords)
INSERT INTO audit_logs (id, user_id, user_role, action, details, ip_address, timestamp) VALUES
  (1, 1, 'ADMIN', 'SYSTEM_INIT', 'Initial database schema and bootstrap completed', '127.0.0.1', CURRENT_TIMESTAMP - INTERVAL '1 day'),
  (2, 2, 'MANAGER', 'SESSION_CREATED', 'Created physical session ID 1 for Doctor ID 1', '192.168.1.10', CURRENT_TIMESTAMP - INTERVAL '5 hours'),
  (3, 6, 'CUSTOMER', 'LOGIN_SUCCESS', 'Successful authentication via email', '192.168.1.50', CURRENT_TIMESTAMP - INTERVAL '3 hours'),
  (4, 3, 'DOCTOR', 'CONSULTATION_ACCESSED', 'Accessed consultation record for appointment ID 1', '192.168.1.102', CURRENT_TIMESTAMP - INTERVAL '90 minutes');
SELECT setval('audit_logs_id_seq', (SELECT MAX(id) FROM audit_logs));

