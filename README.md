# EB CRM: Employee Benefits CRM

A private CRM for an employee benefits insurance consultancy in Malaysia.
It manages companies, HR contacts, group policies (GHS, GTL and more), quotations,
the sales pipeline, follow-ups and renewal reminders.

> **Status:** Phase 0 (setup) and Phase 1 (login, roles, companies, contacts) are built.
> See [Build phases](#build-phases) for what comes next.

---

## How the pieces fit together

| Piece | What it does | Where it lives |
|---|---|---|
| **Next.js app** (this folder) | The screens you click on | Vercel (hosting) |
| **Supabase** | Database, logins, file storage, backups | Supabase, Singapore region |
| **GitHub** | Safe copy of the code, with full history | github.com |

Every time new code is saved to GitHub, Vercel updates the live website automatically.

---

## One-time setup (about 30–45 minutes)

You only do this once. Follow the steps in order.

### Step 1: Create the accounts (all free to start)

1. **GitHub**: https://github.com/signup
2. **Supabase**: https://supabase.com, then click **Start your project** and sign in with GitHub.
3. **Vercel**: https://vercel.com/signup, then choose **Continue with GitHub**.

Use one email you control long-term (your business email). Turn on two-step login
(2FA) in all three accounts. They hold your clients' data.

### Step 2: Create the Supabase project (your database)

1. In Supabase, click **New project**.
2. **Name:** `eb-crm`.
3. **Database password:** click **Generate a password** and save it in a password manager.
4. **Region:** **Southeast Asia (Singapore)**. This is closest to Malaysia, so it's fastest.
5. Click **Create new project** and wait about 2 minutes.

### Step 3: Create the database tables and security rules

1. In your Supabase project, open **SQL Editor** in the left menu, then **New query**.
2. Open the file [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql),
   copy **everything**, and paste it into the editor.
3. Click **Run**. You should see "Success. No rows returned".

### Step 4: Lock down logins

In Supabase, go to **Authentication**:

1. **Sign In / Providers**:
   - Turn **off** "Allow new users to sign up". Only people you invite can get in.
   - Under **Email**, keep "Confirm email" **on**.
2. **Policies → Password**: minimum length **10** and requirements **"Letters and digits"**.
3. **URL Configuration**:
   - **Site URL:** your live address from Step 6 (for now `http://localhost:3000`).
   - **Redirect URLs:** add `http://localhost:3000/**`, and later `https://YOUR-SITE.vercel.app/**`.
4. **Emails → Templates**: paste our templates so the email links work securely.
   - **Invite user:** copy the HTML from [`supabase/templates/invite.html`](supabase/templates/invite.html).
   - **Reset password:** copy the HTML from [`supabase/templates/recovery.html`](supabase/templates/recovery.html).

### Step 5: Create your own admin login

1. In Supabase, go to **Authentication → Users → Add user → Create new user**.
2. Enter your email and a strong password, and tick **Auto Confirm User**.
3. The **first** user created automatically becomes the **Admin**.

### Step 6: Put the app online (Vercel)

1. Put this code in a **private** GitHub repository. Claude will help with this.
2. In Vercel, click **Add New → Project**, pick the repository and click **Import**.
3. Under **Environment Variables**, add these two values from Supabase
   (**Project Settings → API Keys**, and **Project Settings → Data API** for the URL):

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxxxxxx.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the **publishable** key (starts with `sb_publishable_`) |

   Never copy the **secret** key (`sb_secret_…`) or the legacy `service_role` key into Vercel
   for this phase. They bypass all security rules.
4. Click **Deploy**. After about 2 minutes you get a link like `https://eb-crm-xxxx.vercel.app`.
5. Go back to Supabase Step 4.3 and put this link in **Site URL** and **Redirect URLs**.

### Step 7: Invite your team (optional)

1. In Supabase, go to **Authentication → Users → Add user → Send invitation**.
2. They click the email link and set a password, then show up as **Pending** in the CRM.
3. In the CRM, open **Team & settings**, choose their role and click **Save**.

| Role | Can do |
|---|---|
| **Admin** | Everything: all companies, delete records, manage users and settings |
| **Agent** | Add companies and work on the ones assigned to them |
| **Viewer** | Read-only |
| **Pending** | Nothing until an admin approves them |

---

## Security built in

- **Row Level Security:** the database itself checks every request, so even a bug in the
  screens can't show one agent another agent's clients.
- **No public sign-ups:** invitation only. New users have no access until an admin approves them.
- **Audit log:** every create, change and delete is recorded with who did it and when.
- **HTTPS everywhere**, security headers, and the site is hidden from search engines.
- **Malaysian data hosting nearby:** Singapore region, with daily backups on the Supabase Pro plan.
- **Data minimisation (PDPA):** store company-level information only. Don't store employees'
  NRIC numbers or medical claim details in the CRM.

---

## Build phases

| Phase | Scope | Status |
|---|---|---|
| 0 | Project setup, database design, security rules | ✅ Done |
| 1 | Secure login, roles, team approval, companies and contacts | ✅ Done (2-step login to add once Supabase is live) |
| 2 | Policies (GHS, GTL, GPA…), plan categories, renewals list | ⏳ Next |
| 3 | Sales pipeline board and quotation tracking | |
| 4 | Activities, follow-ups, 90/60/30-day renewal reminder emails | |
| 5 | Dashboard charts, reports, Excel export, import from Excel | |
| 6 | Security review, 2-step login, audit log screen, go-live | |

---

## For developers

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

- `supabase/migrations/`: database schema (run in order)
- `npm run test:db`: 33 automatic database security tests on a throwaway local PostgreSQL
- `tests/local-stack/up.sh` + `tests/e2e/e2e.js`: full browser test (36 checks) against a local Supabase stand-in
- `src/app/(auth)`: login and password pages
- `src/app/(app)`: the logged-in CRM screens
- `src/actions/`: server-side save, update and delete logic, with input validation
- `src/lib/constants.ts`: dropdown lists (states, industries, lead sources) you can edit
