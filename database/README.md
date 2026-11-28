# MediChannel - Database Architecture & Setup Guide (தரவுத்தள வடிவமைப்பு வழிகாட்டி)

This document provides complete documentation for the PostgreSQL database of the **MediChannel: Hospital Channelling and Appointment System**.

---

## 1. Database Overview & Entity-Relationship Model

The database comprises 13 core tables designed with strict referential integrity, constraints, indexes, and cryptographic protection at rest.

```mermaid
erDiagram
    users ||--o| patients : "has profile"
    users ||--o| doctors : "has profile"
    users ||--o{ notifications : "receives"
    users ||--o{ notices : "publishes"
    users ||--o{ audit_logs : "triggers"
    users ||--o{ chat_messages : "sends"
    
    specialisations ||--o{ doctors : "categorises"
    rooms ||--o{ sessions : "hosts (physical)"
    
    doctors ||--o{ sessions : "conducts"
    doctors ||--o{ consultations : "examines"
    doctors ||--o{ feedback : "evaluated in"
    
    sessions ||--o{ appointments : "contains"
    patients ||--o{ appointments : "books"
    patients ||--o{ consultations : "attends"
    patients ||--o{ feedback : "submits"
    
    appointments ||--o| consultations : "initiates"
    appointments ||--o| feedback : "receives"
    consultations ||--o{ chat_messages : "contains"
```

---

## 2. Table Summary

| Table | Purpose | Security & Constraints |
| :--- | :--- | :--- |
| `users` | User credentials, roles, lockout tracking | Role check, Bcrypt hash, email HMAC & AES encrypted |
| `patients` | Patient PII (Name, NIC, DOB, Phone, Address) | All fields encrypted with AES-256-GCM; `nic_hash` indexed |
| `specialisations`| Medical specialisations (15 specialties) | Unique name |
| `doctors` | Doctor profiles, SLMC reg, bio, fee | Unique SLMC registration, fee >= 0 |
| `rooms` | Hospital physical consultation rooms | Unique room number, active status |
| `sessions` | Channelling sessions (Physical / Online) | BR-01 (1-60 patients, 5-30 mins), room check |
| `appointments` | Booked patient appointments | BR-03 (unique number per session), BR-04 (one active per session) |
| `consultations` | Online/physical consultation notes & Rx | Medical notes encrypted with AES-256-GCM |
| `chat_messages` | Real-time consultation chat messages | Encrypted with AES-256-GCM (RT-03) |
| `notifications` | User notifications (Queue, cancellations) | Filtered by user (RT-04) |
| `feedback` | Post-visit patient reviews and ratings | 1–5 stars, 1 feedback per appointment |
| `notices` | Hospital announcements & operational updates | Manager/Admin published |
| `audit_logs` | Immutable audit trail for security & compliance| No medical data, timestamps, actions, IP addresses |

---

## 3. Cryptographic Design (AES-256-GCM & HMAC-SHA256)

1. **At-Rest Encryption (`AES-256-GCM`)**:
   - Every sensitive medical & PII column is stored as `Base64(12-byte IV + Ciphertext + 16-byte Tag)`.
   - Each field value uses a cryptographically secure random IV generated at encryption time.
   - Decrypted transparently by the Spring Boot JPA `AttributeConverter`.

2. **Searchable Hashes (`HMAC-SHA256`)**:
   - `email_hash` in `users` and `nic_hash` in `patients` store a 64-character hex hash generated using a server-side HMAC secret key.
   - Allows fast $O(1)$ lookups, login verification, and enforces `UNIQUE` constraints without decrypting the entire database.

---

## 4. How to Run `schema.sql`

### Option A: Local PostgreSQL (using `psql`)
```bash
# Create database
createdb -U postgres medichannel

# Execute schema and seed data
psql -U postgres -d medichannel -f database/schema.sql
```

### Option B: Cloud Database (Neon / Supabase)
1. Log in to [Neon.tech](https://neon.tech) or [Supabase.com](https://supabase.com).
2. Create a new PostgreSQL database instance.
3. Open the **SQL Editor** in the dashboard.
4. Copy the entire contents of `database/schema.sql` and paste it into the SQL Editor.
5. Click **Run** to execute and initialize the schema and mock seed data.

---

## 5. Mock Seed Data & Test Accounts

All accounts use the standard test password: `Password123!` (contains uppercase, lowercase, number, symbol):

| Role | Email | Password | Description |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@medichannel.lk` | `Password123!` | System IT Administrator |
| **MANAGER** | `manager@medichannel.lk` | `Password123!` | Channelling Centre Manager |
| **DOCTOR** | `dr.perera@medichannel.lk` | `Password123!` | Senior Consultant Cardiologist |
| **DOCTOR** | `dr.silva@medichannel.lk` | `Password123!` | Consultant Dermatologist |
| **DOCTOR** | `dr.fernando@medichannel.lk` | `Password123!` | Consultant Neurologist |
| **CUSTOMER** | `patient.kamal@gmail.com` | `Password123!` | Patient with COMPLETED appointment & feedback |
| **CUSTOMER** | `patient.nimal@gmail.com` | `Password123!` | Patient with IN_CONSULTATION online appointment & active chat |
| **CUSTOMER** | `patient.sunethra@gmail.com` | `Password123!` | Patient with ARRIVED status (at reception) |
| **CUSTOMER** | `patient.dilani@gmail.com` | `Password123!` | Patient with BOOKED status (upcoming) |
| **CUSTOMER** | `patient.anura@gmail.com` | `Password123!` | Patient with NO_SHOW status |
| **CUSTOMER** | `patient.priyantha@gmail.com` | `Password123!` | Patient with CANCELLED status |

