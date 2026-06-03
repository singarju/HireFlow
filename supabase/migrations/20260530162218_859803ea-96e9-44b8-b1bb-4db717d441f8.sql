
-- Fix view to use security invoker
drop view if exists public.job_applicant_counts;
create view public.job_applicant_counts
with (security_invoker = true) as
select job_id, count(*)::int as applicant_count
from public.applications
group by job_id;
grant select on public.job_applicant_counts to anon, authenticated, service_role;

-- Restrict storage SELECT policy so users can only list their own folder.
-- (Public bucket means resume files are still downloadable by direct URL for recruiters.)
drop policy if exists "resumes_read_public" on storage.objects;
create policy "resumes_list_own" on storage.objects for select to authenticated
  using (bucket_id = 'resumes' and auth.uid()::text = (storage.foldername(name))[1]);

-- handle_new_user is only called by the auth trigger; revoke broad EXECUTE.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
