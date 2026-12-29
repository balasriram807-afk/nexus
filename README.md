# Nexus (WEBSITE 01)

**Bring Your Team Into Focus.** · *Work Connected. Progress Visible.*

Nexus is a full-stack Project Management and Team Collaboration SaaS web application built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Motion for React**, **TanStack Query**, **Recharts**, and **Supabase** (PostgreSQL, Auth, Row Level Security, Storage, Realtime, and Edge Functions).

---

## 1. Product Overview

Nexus brings projects, tasks, Kanban boards, team collaboration, document storage, calendar deadlines, and transparent productivity analytics (**Nexus Pulse**) into a single connected workspace designed for developers, student teams, freelancers, and growing organizations.

> **Important honesty note:** Nexus contains **no fake authentication, no hardcoded mock user records, and no fabricated dashboard metrics**. When Supabase environment variables are not configured, the app displays a clear setup banner and blocks protected access until connected.

---

## 2. Features

- **Public Marketing Landing Page**: Responsive hero with animated interactive UI layout preview, 6-card capability showcase, 3-step workflow, security overview, CTA band, dark/light theme toggle, and configurable footer links.
- **Authentication (Supabase Auth)**: Email/password sign-up with password strength meter, login, persistent sessions, logout, password reset flow, email verification resend handling, and protected routes.
- **4-Step Guided Onboarding**: Profile setup with avatar upload, workspace creation (atomic RPC assigning caller as `owner`), optional initial project, and team invitations with persisted progress.
- **Application Dashboard**: Greeting header, 6 live stat cards with animated counters, 7-day task activity area chart, status distribution donut chart, project completion bars, upcoming deadlines, recent activity feed, and quick actions.
- **Project Management**: Grid & list views, search, status filtering, sorting, favorites, archiving, delete confirmation, and 6-tab Project Detail view (`Overview`, `Board`, `Tasks`, `Members`, `Activity`, `Files`).
- **Interactive Kanban Board**: Drag-and-drop across `To Do`, `In Progress`, `Review`, and `Done` using `@dnd-kit/core` and spring transitions via Motion, optimistic DB persistence with automatic rollback on failure, search filter, and inline column task creation.
- **Task Management & Comments**: Full task CRUD, priority badges (`Low`, `Medium`, `High`, `Urgent`), assignees, due dates, `My Tasks` view with multi-filtering/sorting, and real comment threads (add, edit own, delete own, admin moderation).
- **Team & Workspace Management**: Multi-workspace switcher, Owner/Admin/Member roles enforced via PostgreSQL RLS, member role changes, member removal, SHA-256 hashed invitation links, expiry/cancellation, and invitation acceptance flow (`/invite/:token`).
- **Nexus Pulse Analytics**: Transparent, rule-based project health (`Healthy`, `At Risk`, `Delayed`, `Completed`) with documented criteria, progress rings, weekly completion line chart, workflow distribution, and team workload balance indicator.
- **Calendar**: Monthly and weekly calendar views combining project deadlines and task due dates with quick task creation on any date.
- **Documents & Files**: Private team-scoped Supabase Storage uploads (`project-files` bucket), progress bar, file type icons, signed download URLs, and delete confirmation.
- **Real-Time Notifications & Global Search**: Supabase Realtime subscription for live notifications, unread count badge, mark read / mark all read, and `Ctrl/⌘ + K` debounced global search across accessible projects, tasks, and workspaces.
- **Settings**: Profile & avatar, Account, Appearance (persisted Dark/Light theme & Reduced Motion toggle), Workspace management & Owner deletion, Notification preferences, and Security info.
- **Accessibility & Responsive Design**: Mobile drawer navigation, responsive tables/grids/Kanban, Escape-to-close dialogs, keyboard navigation, semantic HTML, focus states, and `prefers-reduced-motion` support.

---

## 3. Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend Framework | React 19, Vite 8, TypeScript 6 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`), CSS Custom Properties (Dark & Light Themes) |
| Animations | Motion for React (`motion/react`), CSS keyframes |
| Icons | Lucide React |
| Routing | React Router DOM |
| Server State | TanStack Query v5 |
| Forms & Validation | React Hook Form + Zod (`@hookform/resolvers`) |
| Drag & Drop | `@dnd-kit/core`, `@dnd-kit/utilities` |
| Charts | Recharts |
| Dates | `date-fns` |
| Backend & DB | Supabase (PostgreSQL, Auth, RLS, Storage, Realtime, Edge Functions) |

---

## 4. Project Structure

```text
Nexus (WEBSITE 01)/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── projects/
│   │   │   └── ProjectFormModal.tsx
│   │   ├── tasks/
│   │   │   ├── KanbanBoard.tsx
│   │   │   ├── TaskDetailModal.tsx
│   │   │   └── TaskFormModal.tsx
│   │   └── ui/
│   │       ├── Button.tsx
│   │       ├── Display.tsx
│   │       ├── Feedback.tsx
│   │       ├── FormFields.tsx
│   │       ├── Modal.tsx
│   │       └── NexusLogo.tsx
│   ├── contexts/
│   │   ├── AuthContext.tsx
│   │   ├── ThemeContext.tsx
│   │   ├── ToastContext.tsx
│   │   └── WorkspaceContext.tsx
│   ├── layouts/
│   │   ├── AppLayout.tsx
│   │   └── AuthLayout.tsx
│   ├── lib/
│   │   ├── supabase.ts
│   │   ├── utils.ts
│   │   └── validation.ts
│   ├── pages/
│   │   ├── app/
│   │   │   ├── CalendarPage.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── DocumentsPage.tsx
│   │   │   ├── HelpPage.tsx
│   │   │   ├── MyTasksPage.tsx
│   │   │   ├── NexusPulsePage.tsx
│   │   │   ├── ProjectDetailPage.tsx
│   │   │   ├── ProjectsPage.tsx
│   │   │   ├── SettingsPage.tsx
│   │   │   └── TeamsPage.tsx
│   │   ├── auth/
│   │   │   ├── AcceptInvitePage.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   ├── PasswordPages.tsx
│   │   │   └── RegisterPage.tsx
│   │   ├── onboarding/
│   │   │   └── OnboardingPage.tsx
│   │   ├── InfoPages.tsx
│   │   └── LandingPage.tsx
│   ├── services/
│   │   ├── authService.ts
│   │   ├── projectService.ts
│   │   ├── taskService.ts
│   │   ├── teamService.ts
│   │   └── workspaceExtrasService.ts
│   ├── styles/
│   │   └── index.css
│   ├── types/
│   │   └── database.ts
│   ├── App.tsx
│   └── main.tsx
├── supabase/
│   ├── functions/
│   │   └── send-invitation/
│   │       └── index.ts
│   └── migrations/
│       ├── 001_verify_core_schema.sql
│       ├── 002_rls_security_and_helpers.sql
│       └── 003_nexus_extensions.sql
├── .env.example
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.app.json
├── tsconfig.json
└── vite.config.ts
```

---

## 5. Installation

Requires **Node.js 20+** and **npm 10+**.

```bash
cd "Nexus (WEBSITE 01)"
npm install
```

---

## 6. Environment Setup

Copy `.env.example` to `.env` and fill in your **public** Supabase credentials:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://dlbmrqocwzavbviifwdn.supabase.co
VITE_SUPABASE_ANON_KEY=your_public_anon_key
VITE_APP_URL=http://localhost:5173
VITE_GITHUB_URL=
VITE_SUPPORT_EMAIL=
```

> **Security:** Never put `SUPABASE_SERVICE_ROLE_KEY`, database passwords, or private API keys in `VITE_*` variables. Those are bundled into client-side JavaScript.

---

## 7. Supabase Configuration & Database Migrations

Target Supabase project reference: **`dlbmrqocwzavbviifwdn`** (Region: South Asia / Mumbai).

### Step A — Inspect your existing schema first

Because your Supabase project already contains `profiles`, `teams`, `team_members`, `projects`, `tasks`, `task_comments`, `activity_logs`, and `team_invitations`, run this read-only query in the **Supabase SQL Editor** before applying migrations to confirm column names and enum values match:

```sql
select table_name, column_name, data_type, udt_name, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'profiles', 'teams', 'team_members', 'projects',
    'tasks', 'task_comments', 'activity_logs', 'team_invitations'
  )
order by table_name, ordinal_position;
```

Check enum values:

```sql
select t.typname, e.enumlabel
from pg_type t
join pg_enum e on t.oid = e.enumtypid
where t.typname in ('team_role', 'project_status', 'task_status', 'task_priority')
order by t.typname, e.enumsortorder;
```

Expected enum labels used by the frontend:
- `team_role`: `'owner'`, `'admin'`, `'member'`
- `project_status`: `'planning'`, `'active'`, `'on_hold'`, `'completed'`, `'archived'`
- `task_status`: `'todo'`, `'in_progress'`, `'review'`, `'done'`
- `task_priority`: `'low'`, `'medium'`, `'high'`, `'urgent'`

### Step B — Apply migrations in order

All three migrations are **non-destructive** (they never drop existing tables or delete records). Run them in the **Supabase SQL Editor** or via the Supabase CLI (`supabase db push`):

1. `supabase/migrations/001_verify_core_schema.sql` — Ensures core tables/enums/indexes exist idempotently and adds optional `profiles.job_title`, `onboarding_completed`, and `onboarding_step` columns.
2. `supabase/migrations/002_rls_security_and_helpers.sql` — Installs non-recursive `SECURITY DEFINER` RBAC helpers, `handle_new_user()` trigger, strict RLS policies, `create_team_with_owner()`, `create_team_invitation()`, `get_invitation_preview()`, `accept_team_invitation()`, and the `team_invitations_safe` view (excluding `token_hash`).
3. `supabase/migrations/003_nexus_extensions.sql` — Adds `project_documents`, `notifications`, `project_favorites`, `user_preferences`, notification triggers, storage buckets (`avatars`, `project-files`) with team-scoped policies, and Supabase Realtime publication membership.

---

## 8. Authentication & Email Invitation Setup

### Auth Redirect URLs
In **Supabase Dashboard → Authentication → URL Configuration**, add:
- Site URL: your deployed URL (or `http://localhost:5173` locally)
- Redirect URLs:
  - `http://localhost:5173/onboarding`
  - `http://localhost:5173/reset-password`
  - `https://your-production-domain.com/onboarding`
  - `https://your-production-domain.com/reset-password`

### Optional Email Delivery for Invitations
Team invitations work immediately via copyable SHA-256 hashed invite links (`/invite/<token>`). To also send invitation emails automatically via Resend:

```bash
supabase functions deploy send-invitation --project-ref dlbmrqocwzavbviifwdn
supabase secrets set RESEND_API_KEY=re_your_key INVITE_FROM_EMAIL="Nexus <invites@yourdomain.com>" APP_URL=https://your-deployed-app.example.com
```

Set `APP_URL` to the exact public origin of your deployed app (for local testing, `http://localhost:5173`). The function verifies the invitation against the database, checks the sender is a team owner/admin, requires the invite email to match the invitation record, validates the URL origin and route, and escapes HTML fields before sending. Without the Resend secrets, it reports `EMAIL_PROVIDER_NOT_CONFIGURED`, and the UI instructs you to copy and share the invite link manually.

---

## 9. Storage Configuration

`003_nexus_extensions.sql` creates:
- **`avatars`** (public read, user-scoped write inside `<user_id>/`, 5 MB limit, image MIME types)
- **`project-files`** (private, read/write/delete strictly scoped by team membership inside `<team_id>/<project_id>/`, 50 MB bucket limit; 25 MB enforced client-side)

Verify both buckets appear in **Supabase Dashboard → Storage** after running migration `003`.

---

## 10. Running Locally

```bash
npm run dev
```

Visit the local Vite URL printed in your terminal (typically `http://localhost:5173`).

---

## 11. Building for Production

```bash
npm run build
npm run preview
```

Run ESLint checks anytime:

```bash
npm run lint
```

---

## 12. Deployment

Nexus is a static SPA that deploys cleanly to **Vercel**, **Netlify**, **Cloudflare Pages**, or **Firebase Hosting**:

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variables:** Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_APP_URL` in your hosting dashboard.
- **SPA Fallback:** Configure rewrites so all routes (e.g. `/app/projects/:id`, `/invite/:token`) serve `index.html`.

---

## 13. Testing & Verification Notes

Run the unit test suite anytime:

```bash
npm test
```

- **Verified locally in build environment:**
  - `npm test` (`tests/nexus.test.ts` — 8/8 passing: initials, file sizes, password strength, overdue detection, transparent Nexus Pulse health rules, due date formatting, activity descriptions, and Zod validation schemas).
  - `npm run build` (`tsc -b && vite build` clean with zero errors or warnings).
  - `npm run lint` (`eslint .` — 0 errors, 0 warnings).
  - Browser visual & functional QA on desktop (`1280×712`) and mobile (`390×844`): dark-default theme, light-mode toggle & CTA/header contrast, interactive hero preview tabs (`Overview`, `Kanban Board`, `Nexus Pulse`), clean footer, mobile navigation drawer with no horizontal overflow, `/login` password visibility toggle, `/register` 5-segment password strength indicator, and `/app` protected route setup banner with zero console/page errors.
- **Requires your live Supabase credentials to test end-to-end:** Live signup/login, email verification, password reset email delivery, RLS isolation across two user accounts, Kanban drag-and-drop persistence, Realtime notification delivery, and Supabase Storage uploads/downloads could not be executed against `dlbmrqocwzavbviifwdn` because no Supabase API keys or database credentials were provided in the development environment.

---

## 14. Troubleshooting

- **"Supabase environment variables required"**: Ensure `.env` exists in the project root with both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then restart `npm run dev`.
- **"A required database function/table is missing"**: Run migrations `001`, `002`, and `003` in order inside the Supabase SQL Editor.
- **Column mismatch errors on existing tables**: Compare your live table columns using the inspection query in Section 7 and adjust any mismatched column names in `src/services/` or via a targeted `ALTER TABLE` migration.
- **Bucket not found on file upload**: Confirm migration `003_nexus_extensions.sql` ran cleanly and created `avatars` and `project-files`.
- **Invitations show "Email provider is not configured"**: Either copy the generated link manually or deploy `send-invitation` with Resend secrets (Section 8).

---

## 15. Security Considerations

- Only public Supabase configuration (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) is used on the frontend.
- All team membership and role checks run through `SECURITY DEFINER` PostgreSQL helpers with `search_path = public` to prevent recursive RLS errors.
- Members cannot self-promote to `admin` or `owner`, and cannot view or mutate unrelated workspaces.
- `team_invitations.token_hash` has column-level `SELECT` revoked from `anon` and `authenticated`; clients read only `team_invitations_safe`.
- Client-side errors are mapped through `getFriendlyErrorMessage()` so raw SQL errors and secrets are not leaked to end users.

---

## 16. Ownership

© 2026 [balasriram807-afk](https://github.com/balasriram807-afk). All rights reserved.

This is the original Nexus repository. The code may not be copied, redistributed, or submitted as someone else's work without written permission. See [LICENSE](LICENSE).

Original site: <https://nexus-gold-nu.vercel.app>
