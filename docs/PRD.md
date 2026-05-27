# Product Requirement Document (PRD)

## Aegis — Smart Healthcare Scheduler
Doctor Appointment Scheduling System — Phase 1

### 1. Project Overview
**Project Name:** Aegis — Smart Healthcare Scheduler
**Meaning Behind the Name:** The name "Aegis" is inspired by the concept of protection and reliability. The platform acts as a dependable system protecting the flow of healthcare scheduling operations through efficient appointment and queue management.
**Project Type:** Healthcare Appointment Scheduling Single Page Application (SPA)
**Platform Support:**
- Web Application
- Mobile Responsive Web App
- Desktop Application (via Electron - planned for future)

### 2. Objective
The objective of Aegis is to develop a lightweight, scalable, and mobile-compatible doctor appointment scheduling system for clinics and hospitals operating in a multi-user environment.
The system streamlines:
- Patient registration and portal access
- Doctor scheduling
- Appointment booking
- Queue/token management
- Staff operations

The platform must support administrators, clinic staff, and patients through secure role-based access while maintaining appointment consistency and preventing scheduling conflicts.

### 3. Problem Statement
Many clinics still rely on manual appointment books, phone-based scheduling, non-centralized systems, overcrowded queues, and inefficient token management. This causes long waiting times, double bookings, poor patient experience, and difficult schedule management.
Aegis aims to solve these operational inefficiencies using a centralized digital scheduling system.

### 4. Goals
**Primary Goals**
- Simplify appointment scheduling.
- Reduce patient waiting time and prevent overbooking.
- Improve doctor schedule visibility.
- Provide a robust patient portal for self-service booking.
- Enable mobile-friendly appointment management.
- Provide a professional UI that transitions seamlessly across web, mobile, and desktop.

**Secondary Goals**
- Support future scalability.
- Enable desktop deployment (Electron).
- Maintain secure user access.
- Create modular architecture for future expansion.

### 5. Scope
**Included in Phase 1**
- **User Management:** Role-based authentication, user creation/management, Google login support.
- **Patient Portal:** Patient account creation, demographics profile, booking available slots, and viewing appointment history.
- **Appointment Management:** Doctor schedule creation, appointment booking, token allocation, cancellation.
- **Queue Management:** Token-based scheduling, slot interval configuration, full-slot detection.
- **Dashboard UI & Navigation:** Role-specific side panels and customizable settings (e.g., Theme, General).
- **Mobile Responsiveness:** Responsive UI for phones and tablets.

### 6. User Roles & UI Navigation

#### 6.1 Administrator
Manages the entire system with full privileges.
**Side Panel Navigation:**
- Dashboard
- Book Appointments
- Patient List
- Users (Manage staff & doctors)
- Privilege (Role & access management)
- Audit Log (Track system changes)
- Settings (Tabs: General, Theme Settings, etc.)

#### 6.2 Staff
Handles clinic operations and patient reception.
**Side Panel Navigation:**
- Dashboard
- Book Appointments
- Patient List
- Settings (Tabs: General, Theme Settings)

#### 6.3 Patient
Patients access their own portal to manage their health appointments.
**Side Panel Navigation:**
- Dashboard
- Profile (Patient Demographics / Data)
- Book Appointments (View available doctors and book if slots are available)
- My Appointments (Currently booked and previous history)
- Settings (Tabs: General, Theme Settings)

### 7. Functional Requirements

#### 7.1 Authentication & Authorization
- Secure login system with JWT-based authentication.
- Role-based authorization.
- Google OAuth integration.
- Password encryption.
- **Login Methods:** Email & Password, Google Sign-In.

#### 7.2 User Management
- **Admin Features:** Create/Edit/Delete staff and doctors, activate/deactivate accounts.
- **Patient Management:** Self-registration, contact information storage, appointment history tracking.

#### 7.3 Doctor Management
- **Doctor Profile Details:** Name, Specialty, Availability schedule, Consultation interval, Maximum token count.
- **Schedule Features:** Daily/Weekly recurring schedules, holiday blocking, break time configuration.

#### 7.4 Appointment Scheduling
- **Workflow (Patient):** Patient logs in -> Selects available doctor -> Selects date & time slot -> Confirms booking -> Token generated.
- **Workflow (Staff/Admin):** Selects doctor -> Selects date & time slot -> Assigns patient -> Confirms booking -> Token generated.

#### 7.5 Token-Based Queue System
- Configurable slot intervals and sequential token generation.
- **Movie-Ticket Style Booking**: Available slots are presented as a grid of selectable tokens. Booked tokens are visually disabled (greyed out).
- Token availability monitoring and queue overflow prevention.
- Booking stops once limit is reached; "Slots Full" alert appears and alternative slots are suggested.
- **Booking Constraints**: Configurable `MAX_ADVANCE_BOOKING_DAYS` setting restricts how far into the future users can schedule appointments.

#### 7.6 User Interface & Experience (UI/UX)
- **Mobile Responsiveness:** The system must support Android devices, iPhones, tablets, and desktop browsers with responsive layouts, touch-friendly controls, and fast-loading screens.
- **Professional Aesthetics:** The application design must look professional, consistent, and premium across Web, Mobile, and Desktop platforms.
- **Settings Customization:** Settings page must include tabs to arrange different configurations like General Settings, Theme Settings (Light/Dark mode), etc.

#### 7.7 Electron Desktop Support
The application should support packaging through Electron to create Windows executables (.exe) for offline-compatible desktop deployment.

### 8. Non-Functional Requirements
- **Performance:** API response under 3 seconds, fast appointment booking.
- **Security:** HTTPS communication, encrypted passwords, role-based API protection.
- **Reliability:** No duplicate token allocation, transaction-safe appointment booking.
- **Scalability:** Architecture must support multiple clinics, increased users, and additional modules.
- **Usability:** Easy navigation, minimal learning curve, mobile-first usability.

### 9. Technology Stack
- **Frontend:** Angular (Single Page Application)
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL
- **Desktop Packaging:** Electron
- **Authentication:** JWT, Google OAuth

### 10. Database Design (High-Level)
- **Users:** user_id, name, email, password, role, status
- **Doctors:** doctor_id, doctor_name, specialization, availability
- **Patients:** patient_id, patient_name, mobile_number, gender, age, dob, blood_group, address, email, emergency_contact, marital_status, occupation, nationality, user_id (FK to Users)
- **Appointments:** appointment_id, patient_id, doctor_id, appointment_date, token_number, status
- **Schedules:** schedule_id, doctor_id, start_time, end_time, interval_minutes, token_limit
- **System Settings:** setting_key, setting_value (e.g. MAX_ADVANCE_BOOKING_DAYS)
- **Audit Logs:** log_id, action, user_id, timestamp, details (For Admin view)

### 11. API Requirements
- **Authentication APIs:** `POST /login`, `POST /register`, `POST /google-login`
- **Doctor APIs:** `GET /doctors`, `POST /doctors`, `PUT /doctors/:id`, `GET /doctors/:doctorId/slots`
- **Patient APIs:** `GET /patients`, `POST /patients`, `GET /patients/me`
- **Appointment APIs:** `GET /appointments`, `POST /appointments`, `PUT /appointments/:id/cancel`
- **Schedule APIs:** `GET /schedules`, `POST /schedules`
- **Settings APIs:** `GET /settings`, `PUT /settings`

### 12. Suggested Architecture
- **Frontend Layer:** Angular Application (Admin Panel, Staff Dashboard, Patient Portal)
- **Backend Layer:** Node.js REST APIs (Authentication, Appointment, Scheduling, User Management Services)
- **Database Layer:** PostgreSQL (Transaction-safe relational storage)
- **Desktop Layer:** Electron Wrapper (Windows desktop executable)

### 13. Future Enhancements
- SMS notifications and Email reminders
- Online payment integration
- Video consultation
- Prescription management
- Analytics dashboard
- Multi-clinic management
- Real-time queue display

### 14. Success Criteria
- Users can securely authenticate and patients can self-register.
- Staff and Admins can efficiently manage appointments and users.
- UI is highly professional, responsive, and mobile-friendly with thematic settings.
- Token scheduling prevents overbooking and handles full slots gracefully.
- Desktop deployment functions correctly.
- No appointment conflicts occur.
