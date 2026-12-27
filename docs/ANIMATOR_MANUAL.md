# Animator User Manual

**St. Francis Xavier Church, Chinchwad — Altar Servers Ministry**

## 1. Signing In

1. Go to `/login` and sign in with your animator email and password.
2. You will be directed to `/portal`, which shows today's operational overview (active servers, pending leave requests, pending registrations, and draft attendance).

## 2. Managing Altar Servers (`/portal/servers`)

- **Add Individual Server**: Click **Add Server** to register a server directly; duplicate name/DOB combinations are flagged automatically.
- **Bulk CSV Import**: Click **Bulk CSV** and paste `Full Name, YYYY-MM-DD, Emergency Contact, Phone` lines.
- **Archive / Restore**: Use the status dropdown on any row to mark a server `Temporarily Inactive`, `Former`, or `Archived` without losing historical attendance.

## 3. Marking Attendance (`/portal/attendance`)

- Designed for quick smartphone use during Mass or practices.
- Click **New Attendance Session**, choose the type (`Mass`, `Practice`, `Meeting`, `Novena`, `Feast`), and optionally enable an **expiring QR check-in code** (45 minutes).
- Tap **Mark Expected Present**, adjust individual statuses (`Present`, `Late`, `Absent`, `Excused`, `Approved Leave`), and click **Save Draft** or **Submit Attendance**.
- Modifying already-submitted attendance requires entering a **Correction Reason**, which is permanently recorded in the audit log.

## 4. Mass Duty Scheduling (`/portal/schedules`)

- Click **Create Mass Service** to add a Sunday, weekday, novena, or feast Mass.
- Assign servers to configurable liturgical roles (`Cross Bearer`, `Candle Bearer`, `Thurifer`, etc.).
- Click **Suggest** to view **Fair Opportunity Recommendations** ranked by recent duty count, attendance, availability, and seniority. You retain full control over every final assignment.
- Review any **Conflict Warnings** (double-booked, overlapping Mass, approved leave, or seniority) before clicking **Publish Roster**.

## 5. Reviewing New Registrations (`/portal/registrations`)

- New parent applications appear under **Pending**.
- Select the target batch/group and click **Approve** to automatically generate the Altar Server ID (`SFX-AS-XXX`), create/link the Parent Portal account, and set initial status to `Under Training`.

## 6. Novenas, Announcements & CMS (`/portal/admin/cms`)

- Update the **Velankanni Novena** and **St. Francis Xavier Novena** 9-day + Feast Day timetables every year without touching source code.
- Publish pinned or audience-targeted announcements (`Public`, `Altar Servers`, `Parents`, `Animators`).
- Update **About Us** sections and the **Parish Priest's Spiritual Message**.

## 7. Reports (`/portal/reports`)

- Filter by date range and export formatted **PDF**, **Excel (.xlsx)**, **CSV**, or printable reports showing attendance rates, consecutive absences, and duty distribution.
