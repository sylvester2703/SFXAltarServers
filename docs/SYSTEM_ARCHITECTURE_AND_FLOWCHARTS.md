# SFX ALTAR SERVERS — System Flowcharts, Working Diagrams & Role Responsibilities
**St. Francis Xavier's Church, Chinchwad, Pune · Diocese of Poona**

This document provides complete working diagrams, step-by-step flowcharts, and a detailed role-and-responsibility breakdown for every feature of the **SFX ALTAR SERVERS** platform.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    Visitor["Public Visitor / Parishioner"] --> PublicSite["Public Parish Website"]
    Member["Signed-In Member"] --> Auth["Authentication & Role Check"]
    Auth --> Portal["Role-Based Member Portal"]

    PublicSite --> PublicPages["Home, About, Animators, Priest, Calendar, Feasts, Novenas, Notices, Gallery, Register, Contact"]
    Portal --> StaffTools["Admin / Animator / Priest Modules"]
    Portal --> MemberTools["Altar Server / Parent Modules"]

    PublicPages --> DB["PostgreSQL / PGlite Database"]
    StaffTools --> DB
    MemberTools --> DB
    StaffTools --> Email["SMTP / Resend Email Service"]
    StaffTools --> Storage["File Storage + EXIF Stripper"]
```

---

## 2. Roles & Responsibilities Matrix

| Role | Primary Purpose | Key Permissions & Responsibilities | Restrictions / Privacy |
| :--- | :--- | :--- | :--- |
| **Super Admin** | Full technical & administrative oversight | • Manage all user accounts, passwords, and visibility of Altar Server & Parent login IDs/passwords<br>• Edit Altar Server personal details (name, DOB, parent info, etc.)<br>• Approve/reject registrations & unsubscribe requests<br>• Create/edit/delete Mass schedules & duty assignments<br>• Mark attendance, approve leave, view & delete Rally entries<br>• Upload/delete documents, manage Gallery CMS, export PDF/Excel reports | Full portal access; changes are logged |
| **Animators** *(Sylvester, Eshita, Ashton)* | Day-to-day formation, scheduling & coordination | • Review & approve/reject new Altar Server registrations<br>• Create/delete Mass services & assign confidential Altar Server duties<br>• Share Mass lists on WhatsApp & send parent/server email notices<br>• Mark & view attendance, review leave & availability<br>• View & delete Annual Rally entries<br>• Upload/delete documents, post notices, upload Gallery photos (with guardian consent) & approve email unsubscribe requests<br>• Change their own password after sign-in | Cannot alter Admin-only system credentials or edit core child identity fields reserved for Admin |
| **Parish Priest** *(Rev. Fr. Julian Misquitta)* | Spiritual oversight & parish leadership | • View Altar Servers directory & full server/parent details<br>• View Mass schedules & duty assignments<br>• View Leave & Availability submissions<br>• View Annual Rally attendance (`Coming`, `Not Coming`, `Not Responded`, `Standard`) and delete Rally entries if needed<br>• View & download Reports & Analytics and Documents<br>• View & delete uploaded documents if required | Read/oversight focused; does not manage technical Admin settings |
| **Altar Servers** | Serving at the Altar & tracking personal commitments | • View their own upcoming Mass schedules (times & reporting times)<br>• View their personal attendance history<br>• Submit **Leave Requests** & **Major Celebration Availability**<br>• Submit **Annual Rally RSVP** (`Yes/No` + compulsory `Standard / Class`)<br>• View Training & Meetings and download Liturgical Documents<br>• Receive in-app & email notifications | **Cannot** see assigned Mass duty roles publicly; **cannot** view other servers' personal/parent details; **cannot** delete others' records |
| **Parents / Guardians** | Supporting & overseeing their linked children | • View schedules & attendance for their linked Altar Server child(ren)<br>• Submit **Leave Requests** & **Availability** on behalf of their children<br>• Submit **Annual Rally RSVP** (`Yes/No` + compulsory `Standard / Class`) for each linked child<br>• Receive deduplicated approval & Mass schedule emails<br>• Request email unsubscribe (subject to Animator/Admin approval) | Can only view and act for their **own linked children** |

---

## 3. Feature-by-Feature Working Diagrams

### 3.1 Online Registration, Approval & Account Activation

```mermaid
flowchart TD
    Start["Parent Opens /register"] --> Fill["Fill All Compulsory Child & Parent Fields"]
    Fill --> EmailCheck{"At least 1 Email Entered?"}
    EmailCheck -- "No" --> Err["Show Validation Error"]
    EmailCheck -- "Yes" --> Multi{"Add Another Child?"}
    Multi -- "Yes" --> Fill
    Multi -- "No" --> Submit["POST /api/registrations"]
    Submit --> GenID["Generate Unique Application ID & name_surname@sfxaltarservers.com"]
    GenID --> ThankYou["Redirect to /register/thank-you"]
    ThankYou --> Review["Animator / Admin Reviews in /portal/registrations"]
    Review -- "Reject" --> Rejected["Mark Rejected + Audit Log"]
    Review -- "Approve" --> CreateAcc["Create Altar Server & Parent Accounts (Initial Password: SFX@1234)"]
    CreateAcc --> Dedupe{"Father Email == Mother Email?"}
    Dedupe -- "Same" --> SendOne["Send 1 Welcome Email"]
    Dedupe -- "Different" --> SendBoth["Send Email to Both Parents"]
```

---

### 3.2 Mass Scheduling, Duty Assignment & Notifications

```mermaid
flowchart TD
    Create["Animator / Admin Creates Mass Service"] --> Assign["Assign Altar Servers & Confidential Duties"]
    Assign --> Duties["Cross, Candle 1/2, Boat, Thurifer, Main 1/2, Staff, Miter, Sprinkler"]
    Duties --> Publish["Publish Mass Schedule"]
    Publish --> PublicView["Public Homepage: Shows Date & Clickable Mass -> Expands Server Names Only"]
    Publish --> StaffView["Animator / Admin / Priest Portal: Shows Full Duty Breakdown"]
    Publish --> Notify["Dispatch Notifications"]
    Notify --> WA["One-Click WhatsApp Group Share List"]
    Notify --> Mail["Deduplicated Email to Parents & Servers"]
```

> **Privacy Rule:** Specific duty roles (Cross Bearer, Candle Bearer, Thurifer, etc.) are hidden from the public website and Altar Server public lists; only Animators, Admin, and the Parish Priest see duty assignments.

---

### 3.3 Attendance, Leave & Availability

```mermaid
flowchart TD
    ServerParent["Altar Server / Parent Opens /portal/leave"] --> Action{"Choose Action"}
    Action -- "Submit Availability" --> Avail["Select Date & Available / Unavailable -> Save"]
    Action -- "Request Leave" --> Leave["Select Start/End Date & Reason -> Submit"]
    Avail --> Visible["Visible to Animators, Admin & Parish Priest"]
    Leave --> ReviewLeave["Animator / Admin Approves or Rejects Leave"]
    ReviewLeave --> Att["Animator / Admin Marks Mass Attendance in /portal/attendance"]
    Att --> Toast["Confirmation Notification Shown"]
    Att --> Reports["Aggregated in /portal/reports (PDF / Excel Export)"]
```

---

### 3.4 Annual Altar Servers Rally

```mermaid
flowchart TD
    UserRole{"Who Signs In?"} --> Member["Altar Server / Parent"]
    UserRole --> Staff["Animator / Admin / Parish Priest"]

    Member --> OpenRally["Open /portal/rally"]
    OpenRally --> Select["Choose Yes (Coming) or No (Not Coming)"]
    Select --> Std["Enter Compulsory Standard / Class"]
    Std --> SaveRally["POST /api/rally (Saved by Server & Year)"]

    Staff --> ViewDashboard["View Counts: Coming | Not Coming | Not Responded"]
    ViewDashboard --> FilterList["Filter Roster & View Each Server's Standard"]
    FilterList --> DeleteEntry["Optional: Delete Rally Entry (DELETE /api/rally)"]
```

---

### 3.5 Liturgical Calendar (CCBI 2027 Ordo), Feasts & Novenas

```mermaid
flowchart TD
    CalPage["Visitor Opens /calendar"] --> OrdoData["Merge DB Events + CCBI 2027 Ordo (29 Nov 2026 - 31 Dec 2027)"]
    OrdoData --> Views["Switch Views: Monthly Date Boxes | List | Weekly | Annual"]
    Views --> Details["Each Date Box Shows Celebration, Vestment Color & Daily Readings"]
    Views --> Nav["Navigate Months with < / > Arrows or Month Picker"]
    Views --> Downloads["Download Ordo 2027 (PDF) or Export ICS"]

    FeastsPage["/feasts"] --> MajorFeasts["Displays Easter Triduum, Marian Feasts, St. Anthony, St. Thomas, St. John the Baptist, St. Francis Xavier & More"]
    NovenasPage["/novenas/[slug]"] --> NovenaSched["Velankanni & St. Francis Xavier 9-Day Schedules & Prayers"]
```

---

### 3.6 Documents, Photo Gallery & Email Unsubscribe Governance

```mermaid
flowchart TD
    Docs["/portal/documents"] --> UploadDoc["Animator / Admin Uploads Training PDF"]
    UploadDoc --> Store["Saved in Database/Storage"]
    Store --> DownloadDoc["Members Download Safely; Staff Can Delete"]

    Gallery["/portal/admin/gallery"] --> Consent["Verify Guardian Photo Consent"]
    Consent --> StripEXIF["Strip EXIF / GPS Metadata Automatically"]
    StripEXIF --> PubGallery["Publish to Public /gallery"]

    EmailFooter["Parent Clicks Unsubscribe in Email"] --> UnsubReq["Creates Pending Request"]
    UnsubReq --> StaffApprove["Animator / Admin Approves in Portal"]
    StaffApprove --> BlockFuture["Future Emails Blocked for That Address"]
```

---

## 4. Operational & Safeguarding Contacts

- **Parish Office:** `020 2747 2862` (Mon 7:00–8:00 AM; Tue–Sat 9:00 AM–6:00 PM)
- **Animators (Discrepancies & Enquiries):**
  - **Sylvester:** `9527561595`
  - **Eshita:** `9518386013`
  - **Ashton:** `9119461367`
- **Church Location:** [St. Francis Xavier Church, Chinchwad (Google Maps)](https://maps.app.goo.gl/8imm1z5ZvYDC4LP99)
