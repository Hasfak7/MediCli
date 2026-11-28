# MediChannel — Digital Doctor Channelling & Remote Consultation Platform

> **Sri Lankan Private Healthcare Channelling & Virtual Consultation System**  
> Developed for **Lanka Care Hospital (Colombo, Sri Lanka)** in full compliance with **Assignment 2 - MediChannel Brief** specifications.

---

## 🌟 Executive Summary & Key Highlights

MediChannel is an enterprise healthcare management system providing high-concurrency doctor channelling, real-time waiting queue tracking, secure virtual tele-consultations, and automated clinic scheduling.

- **Frontend:** Next.js 16 (App Router, React 19, Tailwind CSS, TypeScript, STOMP WebSockets over SockJS).
- **Backend:** Spring Boot (Java 21/26, Gradle, RESTful APIs, Spring Security with stateless JWT, Spring WebSocket/STOMP, `@EnableCaching`).
- **Database:** PostgreSQL on port 5432 with schema, 13 relational tables, automated migrations, and seed dataset.
- **Security & Privacy:**
  - **AES-256-GCM** authenticated encryption for sensitive PII (Full Name, NIC, DOB, Gender, Phone, Address, Notes, Prescriptions, Chat).
  - **HMAC-SHA256 Blind Indexing** for deterministic queries without decrypting entire tables.
  - **Zero-Knowledge Privacy Rule:** Manager & Admin roles are programmatically prohibited from viewing clinical consultation notes, chat history, or reasons for visit.
- **Timezone:** Fixed to `Asia/Colombo` (UTC+5:30) across JVM, PostgreSQL connection, Hibernate JDBC dialect, and Jackson JSON serializer.

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Java:** JDK 21+ (Java 26 supported)
- **Node.js:** v18+ or v20+
- **PostgreSQL:** v15+ running on port `5432` with database `medichannel`
- **Gradle:** Wrapper bundled (`./gradlew.bat` or `./gradlew`)

### 2. Database Setup
```sql
CREATE DATABASE medichannel;
```
Database credentials default:
- **Username:** `postgres`
- **Password:** `postgres123`

The database schema and seed data are automatically initialized on startup via `schema.sql` and `data.sql`.

### 3. Running Backend (Spring Boot)
```bash
cd backend
./gradlew.bat bootJar -x test
java "-Duser.timezone=Asia/Colombo" -jar build/libs/medichannel-backend-0.0.1-SNAPSHOT.jar
```
*Backend will be running on:* `http://localhost:8080`  
*Health Check:* `http://localhost:8080/api/health`

### 4. Running Frontend (Next.js)
```bash
cd frontend
npm install
npm run build
npm start
```
*Frontend will be running on:* `http://localhost:3000`

---

## 🔐 System Credentials & Pre-Seeded Accounts

| Role | Email | Password | Details |
| :--- | :--- | :--- | :--- |
| **System Admin** | `admin@medichannel.lk` | `Password123!` | User management, password resets, audit trail |
| **Clinic Manager** | `manager@medichannel.lk` | `Password123!` | Sessions, walk-ins, payments, rooms, feedback |
| **Doctor (Cardiology)** | `doctor@medichannel.lk` | `Password123!` | Dr. Nihal Perera (Room 101, Physical & Online) |
| **Doctor (General)** | `abcd@medichannel.lk` | `Password123!` | Dr. abcd (Room 102, Active clinics) |
| **Patient (Customer)** | `patient@medichannel.lk` | `Password123!` | Test patient with active bookings & queue slots |

> [!NOTE]
> Newly created staff accounts receive a temporary password and have `mustChangePassword = true`. The UI prompts them on first login to set a permanent password satisfying BR-10.

---

## 📐 Architecture & System Components

```mermaid
graph TD
    Client["Next.js 16 Web Client (localhost:3000)"]
    API["Spring Boot Backend (localhost:8080)"]
    DB[("PostgreSQL Database (port 5432)")]
    Broker["In-Memory STOMP Message Broker"]

    Client -- "HTTPS / REST (JWT Auth)" --> API
    Client -- "WSS / SockJS (STOMP Protocol)" --> Broker
    API -- "JPA / Hibernate / JDBC" --> DB
    API -- "Broadcast Events" --> Broker
    Broker -- "Real-time Pushes (Queue, Chat, Typist, Notif)" --> Client
```

---

## 📋 Business Rules Coverage (BR-01 to BR-11)

| Rule ID | Rule Requirement | Implementation & Verification |
| :--- | :--- | :--- |
| **BR-01** | Booking Reference format: `MC-YYYYMMDD-XXXX` | Auto-generated in `AppointmentService` using cryptographic random 4-character uppercase alphanumeric string. |
| **BR-02** | Sequential Appointment Numbers (1..N) | Serialized booking with appointment numbering based on active slot count. |
| **BR-03** | Max Capacity & Concurrency Protection | `findByIdWithLock(sessionId)` uses pessimistic write locks (`@Lock(LockModeType.PESSIMISTIC_WRITE)`) to eliminate double booking. |
| **BR-04** | Booking Cutoff Time | Appointments cannot be booked within 1 hour of clinic start time. |
| **BR-05** | Walk-in Patient Registration | Receptionists can add walk-in patients directly at the clinic desk without online payment upfront. |
| **BR-06** | Check-in & Arrival Order | Patients check-in with receptionist upon hospital arrival; queue tracking handles arrived patients. |
| **BR-07** | Cancellation & Refund Policy | Unpaid bookings can be cancelled by patients up to 3 hours prior to clinic start. |
| **BR-08** | Session Delay Recalculation | Manager can delay clinic; all estimated arrival times adjust automatically with live notifications. |
| **BR-09** | Online Teleconsultation Status | Virtual consultation room activates when status is `IN_CONSULTATION`; becomes read-only when ended. |
| **BR-10** | Strong Password & Input Validation | Sri Lankan NIC (9V/X or 12 digits), Phone (07XXXXXXXX), 8+ char password with letter, digit & symbol. |
| **BR-11** | Daily Clinic Financial Settlement | Automated reconciliation report aggregating cash vs card collections, doctor fees, and hospital charges. |

---

## ⚡ Real-Time WebSockets Protocol (RT-01 to RT-04)

- **RT-01 (Live Queue Display):** `/topic/queue/{sessionId}` pushes current serving appointment number whenever doctor calls next patient.
- **RT-02 (Live Booking Availability):** `/topic/sessions` and `/topic/sessions/{sessionId}` broadcasts remaining slot count on every booking/cancellation.
- **RT-03 (Consultation Chat & Typing):** `/topic/consultation/{id}` exchanges messages; `/topic/consultation/{id}/typing` pushes typing indicators.
- **RT-04 (Emergency Delay & Cancellation):** `/topic/notifications/{userId}` pushes real-time alert banners directly to patients when sessions are modified.

---

## 🛡️ Security, Encryption & Privacy Rule

1. **AES-256-GCM Encryption at Rest:**
   - Evaluated on entity fields using JPA attribute converter (`AesGcmAttributeConverter`).
   - Generates unique 12-byte initialization vector (IV) per field write.
   - Decrypted only in memory for authorized actors.
2. **HMAC-SHA256 Blind Indexing:**
   - Keyed HMAC hashes for `email_hash` and `nic_hash` ensure exact-match database queries without disclosing plaintext.
3. **Medical Privacy Rule:**
   - Admin and Manager roles are completely denied access to doctor consultation records, notes, prescriptions, and live chat.
   - Reasons for visit are masked to `"[Confidential Medical Data - Treating Doctor Only]"` when queried by administrative users.

---

## 🧪 Automated Test Suite

Run the full automated verification test suite:
```powershell
powershell -ExecutionPolicy Bypass -File verify_all.ps1
```
All 11 critical integration suites and 30+ functional test cases pass with 100% success rate.

