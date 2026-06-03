# Hireflow

A full-stack job tracking and application platform built with React, TanStack Router, Supabase, and Tailwind CSS.

## Features

- **Browse Jobs** — Search and filter 800+ job listings imported from Airtable, with live search by title, company, and location
- **Apply** — One-click apply via external links (Airtable jobs) or an in-app application form (internal jobs)
- **Application Tracker** — Track all your applications with color-coded statuses (Submitted, Review, Interview, Offer, Rejected)
- **Profile** — Build a profile with experience, education, projects, and skills that auto-fills application forms
- **Recruiter Dashboard** — Post jobs, manage applicants, and update application statuses
- **Auth** — Email + password signup with 8-digit OTP email verification via Supabase

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TanStack Router, TanStack Query |
| Styling | Tailwind CSS v4, shadcn/ui, Radix UI |
| Backend | Supabase (Postgres + Auth + Storage) |
| Build | Vite 7, TypeScript |
| Forms | React Hook Form, Zod |

## Getting Started

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project

### 1. Clone and install

```bash
git clone <your-repo-url>
cd hireflow
npm install
```

### 2. Set up environment variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-key>
SUPABASE_URL=https://<your-project-id>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<your-anon-key>
VITE_SUPABASE_PROJECT_ID=<your-project-id>
```

### 3. Run database migrations

In your Supabase dashboard, go to **SQL Editor** and run the migration files in order:

```
supabase/migrations/20260530162147_*.sql
supabase/migrations/20260530162218_*.sql
supabase/migrations/20260530163017_*.sql
```

### 4. Configure email OTP

In your Supabase dashboard go to **Authentication → Email Templates → Confirm signup** and replace the body with:

```html
<h2>Confirm your signup</h2>
<p>Enter this 8-digit code to verify your email:</p>
<h1 style="font-size:36px;letter-spacing:8px;font-weight:bold;">{{ .Token }}</h1>
<p>This code expires in 1 hour.</p>
```

### 5. Start the dev server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Project Structure

```
src/
├── components/        # Shared UI components
│   ├── ui/            # shadcn/ui primitives
│   └── header.tsx     # Global navigation header
├── hooks/
│   └── use-auth.ts    # Auth state hook
├── integrations/
│   └── supabase/      # Supabase client & auth middleware
├── lib/
│   └── status.ts      # Application status color helpers
├── routes/
│   ├── index.tsx              # Landing page
│   ├── jobs.tsx               # Browse jobs (search + filter)
│   ├── jobs.$jobId.tsx        # Job detail + application form
│   ├── applications.tsx       # My applications tracker
│   ├── profile.tsx            # User profile editor
│   ├── signup.tsx             # Sign up
│   ├── login.tsx              # Log in
│   ├── verify-otp.tsx         # Email OTP verification
│   ├── recruiter.dashboard.tsx        # Recruiter job management
│   └── recruiter.jobs.$jobId.tsx      # Applicant management per job
└── scripts/
    └── import-airtable.mjs    # One-time CSV import utility
```

## Importing Jobs from CSV

To bulk-import jobs from an Airtable CSV export:

```bash
node scripts/import-airtable.mjs <supabase-service-role-key>
```

The script expects a CSV at `C:/Users/singh/Downloads/Grid view.csv` with columns:
`Position Title, Date, Apply, Work Model, Location, Company, Salary, Company Size, Company Industry, Qualifications`

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Run ESLint |
| `npm run format` | Format with Prettier |

## Application Status Colors

| Status | Color |
|---|---|
| Submitted | Blue |
| Review | Yellow |
| Interview | Purple |
| Offer | Green |
| Rejected | Red |
| Withdrawn | Gray |
