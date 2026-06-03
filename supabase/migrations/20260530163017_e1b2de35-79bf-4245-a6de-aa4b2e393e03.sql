CREATE OR REPLACE VIEW public.job_applicant_counts
WITH (security_invoker = true) AS
SELECT j.id AS job_id, COUNT(a.id)::int AS applicant_count
FROM public.jobs j
LEFT JOIN public.applications a ON a.job_id = j.id
GROUP BY j.id;

GRANT SELECT ON public.job_applicant_counts TO anon, authenticated;