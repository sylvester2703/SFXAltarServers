# Guide for the System Administrator
**St. Francis Xavier's Church, Chinchwad — Altar Servers Ministry**

This guide is written in plain language for the Ministry System Administrator (`admin@sfxchinchwad.org`). It explains how to oversee user accounts, monitor activity, and update website settings without touching any code.

---

## 1. Signing In & Keeping the Admin Account Safe
1. Go to `/login` and sign in with `admin@sfxchinchwad.org` and your administrator password.
2. You can change your password anytime under **Change Password** in the left menu.
3. Because the Admin account can view all records and user accounts, **never share the Admin password** with anyone else. Each Animator and the Parish Priest has their own separate login.

---

## 2. Managing User Accounts (Settings & Users)
Click **Settings & Users** in the left menu, then scroll to **User Accounts & Access Control**:
- **Suspend / Restore**: If an animator or member takes a break or should temporarily not log in, click **Suspend** next to their name. Click **Restore** to allow them back in.
- **Delete Access**: If someone has left the ministry permanently or an account was created by mistake, click **Delete** next to their name and confirm. They will immediately lose login access. *(For safety, you cannot delete your own currently signed-in Admin account.)*

---

## 3. Viewing Everything That Happens (Audit Logs)
Click **Audit Logs** in the left menu (only the System Administrator can see this page):
- Every important action on the platform is automatically recorded here with the **date/time (IST)**, **who did it**, and **what changed**, including:
  - User sign-ins and password changes
  - New registrations approved or rejected
  - Altar servers added, updated, or deleted
  - Attendance submitted or corrected (with the reason)
  - Mass schedules created or published
  - Leave requests approved or rejected
  - Announcements, novena updates, and settings changes
- Audit logs cannot be erased by ordinary users, giving full transparency and accountability.

---

## 4. Updating Church Details, WhatsApp Group Link & Rules
Under **Settings & Users** → **Parish Identity, Attendance Rules & Optional Modules**:
- **Parish Name, Address, Phone, Email**: Update these anytime if parish office details change; the public website updates automatically.
- **Altar Server WhatsApp Group Link**: Paste your official WhatsApp group invite link (`https://chat.whatsapp.com/...`). Whenever an animator clicks **Share to Altar Server Group**, it routes straight to this group.
- **Attendance Rules**:
  - *Late counts as Present in %*: Choose whether arriving late still counts toward a server's attendance percentage.
  - *Exclude Approved Leave from Denominator*: Recommended to keep ticked so approved leave does not unfairly lower a server's percentage.
- **Cassock & Equipment Inventory**: Tick **Enable Cassock & Equipment Inventory** if you want to track cassock sizes and stock on the same page.
- Always click **Save Settings** after making changes.

---

## 5. Child Safeguarding & Privacy Rules Built Into the System
- **Public website**: Only shows general parish info, public notices, animators, novenas, and which altar servers are serving on which day (never their duties, phone numbers, addresses, birth dates, or attendance).
- **Parents**: Can only see their own linked children.
- **Gallery photos**: Location/camera metadata (GPS) is automatically stripped before saving.
- **Automatic year**: The website's copyright year and upcoming feast/event filters automatically follow Indian Standard Time (`Asia/Kolkata`).
