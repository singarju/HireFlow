
-- ============= ENUMS =============
create type public.app_role as enum ('applicant', 'recruiter');
create type public.application_status as enum ('submitted','review','interview','offer','rejected','withdrawn');
create type public.job_status as enum ('draft','open','closed');
create type public.question_type as enum ('short_text','long_text','select','multiselect','file','date','number','boolean','project_picker','experience_picker','email','url','phone');

-- ============= PROFILES =============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  headline text,
  email text,
  phone text,
  location text,
  linkedin_url text,
  website text,
  summary text,
  resume_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant select on public.profiles to anon;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles_select_all" on public.profiles for select to authenticated using (true);
create policy "profiles_select_anon" on public.profiles for select to anon using (true);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using (auth.uid() = id);

-- ============= USER ROLES =============
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique(user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "user_roles_select_own" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- ============= AUTO-CREATE PROFILE & DEFAULT ROLE ON SIGNUP =============
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  _role public.app_role;
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  );

  _role := coalesce((new.raw_user_meta_data->>'role')::public.app_role, 'applicant'::public.app_role);
  insert into public.user_roles (user_id, role) values (new.id, _role);

  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============= PROFILE SUB-TABLES =============
create table public.profile_experiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company text not null,
  title text not null,
  location text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  description text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profile_experiences to authenticated;
grant all on public.profile_experiences to service_role;
alter table public.profile_experiences enable row level security;
create policy "exp_select_own" on public.profile_experiences for select to authenticated using (auth.uid() = user_id);
create policy "exp_modify_own" on public.profile_experiences for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.profile_education (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  school text not null,
  degree text,
  field text,
  start_date date,
  end_date date,
  description text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profile_education to authenticated;
grant all on public.profile_education to service_role;
alter table public.profile_education enable row level security;
create policy "edu_select_own" on public.profile_education for select to authenticated using (auth.uid() = user_id);
create policy "edu_modify_own" on public.profile_education for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.profile_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  url text,
  tech_stack text[] not null default '{}',
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profile_projects to authenticated;
grant all on public.profile_projects to service_role;
alter table public.profile_projects enable row level security;
create policy "proj_select_own" on public.profile_projects for select to authenticated using (auth.uid() = user_id);
create policy "proj_modify_own" on public.profile_projects for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.profile_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill text not null,
  level text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profile_skills to authenticated;
grant all on public.profile_skills to service_role;
alter table public.profile_skills enable row level security;
create policy "skill_select_own" on public.profile_skills for select to authenticated using (auth.uid() = user_id);
create policy "skill_modify_own" on public.profile_skills for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============= COMPANIES =============
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  logo_url text,
  website text,
  about text,
  created_at timestamptz not null default now()
);
grant select on public.companies to anon, authenticated;
grant insert, update, delete on public.companies to authenticated;
grant all on public.companies to service_role;
alter table public.companies enable row level security;
create policy "companies_select_all" on public.companies for select using (true);
create policy "companies_insert_recruiter" on public.companies for insert to authenticated with check (auth.uid() = owner_id and public.has_role(auth.uid(),'recruiter'));
create policy "companies_update_owner" on public.companies for update to authenticated using (auth.uid() = owner_id);
create policy "companies_delete_owner" on public.companies for delete to authenticated using (auth.uid() = owner_id);

-- ============= JOBS =============
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  location text,
  employment_type text,
  salary_range text,
  status public.job_status not null default 'open',
  posted_at timestamptz not null default now(),
  closes_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_jobs_company on public.jobs(company_id);
create index idx_jobs_status on public.jobs(status);
grant select on public.jobs to anon, authenticated;
grant insert, update, delete on public.jobs to authenticated;
grant all on public.jobs to service_role;
alter table public.jobs enable row level security;
create policy "jobs_select_open_public" on public.jobs for select using (status = 'open' or auth.uid() = created_by);
create policy "jobs_insert_owner" on public.jobs for insert to authenticated with check (auth.uid() = created_by and exists (select 1 from public.companies c where c.id = company_id and c.owner_id = auth.uid()));
create policy "jobs_update_owner" on public.jobs for update to authenticated using (exists (select 1 from public.companies c where c.id = company_id and c.owner_id = auth.uid()));
create policy "jobs_delete_owner" on public.jobs for delete to authenticated using (exists (select 1 from public.companies c where c.id = company_id and c.owner_id = auth.uid()));

-- ============= JOB FORM =============
create table public.job_form_sections (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  title text not null,
  description text,
  is_required boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.job_form_sections to anon, authenticated;
grant insert, update, delete on public.job_form_sections to authenticated;
grant all on public.job_form_sections to service_role;
alter table public.job_form_sections enable row level security;
create policy "sections_select_all" on public.job_form_sections for select using (true);
create policy "sections_modify_owner" on public.job_form_sections for all to authenticated
  using (exists (select 1 from public.jobs j join public.companies c on c.id = j.company_id where j.id = job_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.jobs j join public.companies c on c.id = j.company_id where j.id = job_id and c.owner_id = auth.uid()));

create table public.job_form_questions (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.job_form_sections(id) on delete cascade,
  label text not null,
  help_text text,
  q_type public.question_type not null,
  options jsonb not null default '[]'::jsonb,
  is_required boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.job_form_questions to anon, authenticated;
grant insert, update, delete on public.job_form_questions to authenticated;
grant all on public.job_form_questions to service_role;
alter table public.job_form_questions enable row level security;
create policy "questions_select_all" on public.job_form_questions for select using (true);
create policy "questions_modify_owner" on public.job_form_questions for all to authenticated
  using (exists (select 1 from public.job_form_sections s join public.jobs j on j.id = s.job_id join public.companies c on c.id = j.company_id where s.id = section_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.job_form_sections s join public.jobs j on j.id = s.job_id join public.companies c on c.id = j.company_id where s.id = section_id and c.owner_id = auth.uid()));

-- ============= APPLICATIONS =============
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  status public.application_status not null default 'submitted',
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(job_id, applicant_id)
);
create index idx_applications_applicant on public.applications(applicant_id);
create index idx_applications_job on public.applications(job_id);
grant select, insert, update on public.applications to authenticated;
grant all on public.applications to service_role;
alter table public.applications enable row level security;
create policy "apps_select_own_or_recruiter" on public.applications for select to authenticated using (
  auth.uid() = applicant_id
  or exists (select 1 from public.jobs j join public.companies c on c.id = j.company_id where j.id = job_id and c.owner_id = auth.uid())
);
create policy "apps_insert_own" on public.applications for insert to authenticated with check (auth.uid() = applicant_id);
create policy "apps_update_applicant_or_recruiter" on public.applications for update to authenticated using (
  auth.uid() = applicant_id
  or exists (select 1 from public.jobs j join public.companies c on c.id = j.company_id where j.id = job_id and c.owner_id = auth.uid())
);

create table public.application_answers (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  question_id uuid references public.job_form_questions(id) on delete set null,
  value jsonb,
  file_url text,
  created_at timestamptz not null default now()
);
create index idx_answers_app on public.application_answers(application_id);
grant select, insert on public.application_answers to authenticated;
grant all on public.application_answers to service_role;
alter table public.application_answers enable row level security;
create policy "answers_select_own_or_recruiter" on public.application_answers for select to authenticated using (
  exists (
    select 1 from public.applications a
    left join public.jobs j on j.id = a.job_id
    left join public.companies c on c.id = j.company_id
    where a.id = application_id and (a.applicant_id = auth.uid() or c.owner_id = auth.uid())
  )
);
create policy "answers_insert_own" on public.application_answers for insert to authenticated with check (
  exists (select 1 from public.applications a where a.id = application_id and a.applicant_id = auth.uid())
);

-- ============= APPLICANT COUNT VIEW =============
create or replace view public.job_applicant_counts as
select job_id, count(*)::int as applicant_count
from public.applications
group by job_id;
grant select on public.job_applicant_counts to anon, authenticated, service_role;

-- ============= STORAGE BUCKET FOR RESUMES =============
insert into storage.buckets (id, name, public) values ('resumes','resumes', true)
on conflict (id) do nothing;

create policy "resumes_read_public" on storage.objects for select using (bucket_id = 'resumes');
create policy "resumes_upload_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'resumes' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "resumes_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'resumes' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "resumes_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'resumes' and auth.uid()::text = (storage.foldername(name))[1]);
