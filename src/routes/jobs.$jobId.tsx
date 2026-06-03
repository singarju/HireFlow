import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Header } from "@/components/header";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Briefcase, Users, Clock, Building2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/jobs/$jobId")({
  head: () => ({ meta: [{ title: "Job — Hireflow" }] }),
  component: JobDetail,
});

function JobDetail() {
  const { jobId } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: job } = useQuery({
    queryKey: ["job", jobId],
    queryFn: async () => {
      const { data } = await supabase
        .from("jobs")
        .select("*, company:companies(id, name, logo_url, about)")
        .eq("id", jobId)
        .maybeSingle();
      return data;
    },
  });

  const { data: form } = useQuery({
    queryKey: ["job-form", jobId],
    queryFn: async () => {
      const { data: sections } = await supabase
        .from("job_form_sections").select("*").eq("job_id", jobId).order("sort_order");
      const ids = (sections ?? []).map((s) => s.id);
      const { data: qs } = ids.length
        ? await supabase.from("job_form_questions").select("*").in("section_id", ids).order("sort_order")
        : { data: [] as any[] };
      return (sections ?? []).map((s) => ({ ...s, questions: (qs ?? []).filter((q) => q.section_id === s.id) }));
    },
  });

  const { data: count } = useQuery({
    queryKey: ["job-count", jobId],
    queryFn: async () => {
      const { data } = await supabase.from("job_applicant_counts").select("applicant_count").eq("job_id", jobId).maybeSingle();
      return data?.applicant_count ?? 0;
    },
  });

  const { data: profile } = useQuery({
    queryKey: ["profile-autofill", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [{ data: p }, { data: projects }, { data: experiences }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle(),
        supabase.from("profile_projects").select("*").eq("user_id", user!.id),
        supabase.from("profile_experiences").select("*").eq("user_id", user!.id),
      ]);
      return { profile: p, projects: projects ?? [], experiences: experiences ?? [] };
    },
  });

  const { data: existing } = useQuery({
    queryKey: ["my-application", jobId, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("applications").select("id").eq("job_id", jobId).eq("applicant_id", user!.id).maybeSingle();
      return data;
    },
  });

  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [standard, setStandard] = useState({ full_name: "", email: "", phone: "", linkedin_url: "" });

  useEffect(() => {
    if (profile?.profile) {
      setStandard({
        full_name: profile.profile.full_name ?? "",
        email: profile.profile.email ?? "",
        phone: profile.profile.phone ?? "",
        linkedin_url: profile.profile.linkedin_url ?? "",
      });
    }
  }, [profile?.profile]);

  const headerInfo = useMemo(() => {
    if (!job) return null;
    return (
      <div className="rounded-2xl border bg-card p-6">
        <div className="flex items-start gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-xl bg-primary/20">
            <Building2 className="h-6 w-6 text-accent" />
          </div>
          <div className="flex-1">
            <div className="text-sm text-muted-foreground">{(job.company as any)?.name}</div>
            <h1 className="text-2xl font-bold">{job.title}</h1>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
              {job.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{job.location}</span>}
              {job.employment_type && <span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3" />{job.employment_type}</span>}
              <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />Posted {formatDistanceToNow(new Date(job.posted_at), { addSuffix: true })}</span>
              <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{count ?? 0} applicant{count === 1 ? "" : "s"}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }, [job, count]);

  async function submit() {
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    // Validate required
    for (const sec of form ?? []) {
      for (const q of sec.questions) {
        if (q.is_required && (answers[q.id] === undefined || answers[q.id] === "" || (Array.isArray(answers[q.id]) && answers[q.id].length === 0))) {
          toast.error(`"${q.label}" is required`);
          return;
        }
      }
    }
    const { data: app, error } = await supabase.from("applications").insert({ job_id: jobId, applicant_id: user.id }).select("id").single();
    if (error) { toast.error(error.message); return; }
    const rows = Object.entries(answers).map(([qid, val]) => ({
      application_id: app.id,
      question_id: qid,
      value: val as any,
    }));
    if (rows.length) await supabase.from("application_answers").insert(rows);
    toast.success("Application submitted!");
    navigate({ to: "/applications" });
  }

  if (!job) return <div className="min-h-screen"><Header /><div className="p-10 text-center text-muted-foreground">Loading…</div></div>;

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        {headerInfo}
        <Tabs defaultValue="description">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="description">Job description</TabsTrigger>
            <TabsTrigger value="application">Application</TabsTrigger>
          </TabsList>
          <TabsContent value="description" className="mt-4">
            <div className="rounded-2xl border bg-card p-6">
              <div className="whitespace-pre-wrap text-sm leading-7">{job.description || "No description yet."}</div>
            </div>
          </TabsContent>
          <TabsContent value="application" className="mt-4 space-y-4">
            {existing ? (
              <div className="rounded-2xl border bg-card p-6 text-center">
                <p className="font-medium">You've already applied to this role.</p>
                <Link to="/applications"><Button variant="link">View your applications</Button></Link>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border bg-card p-6 space-y-4">
                  <h3 className="font-semibold">About you</h3>
                  <p className="text-xs text-muted-foreground">Autofilled from your profile.</p>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div><Label>Full name</Label><Input value={standard.full_name} onChange={(e) => setStandard({ ...standard, full_name: e.target.value })} /></div>
                    <div><Label>Email</Label><Input value={standard.email} disabled /></div>
                    <div><Label>Phone</Label><Input value={standard.phone} onChange={(e) => setStandard({ ...standard, phone: e.target.value })} /></div>
                    <div><Label>LinkedIn</Label><Input value={standard.linkedin_url} onChange={(e) => setStandard({ ...standard, linkedin_url: e.target.value })} /></div>
                  </div>
                </div>
                {(form ?? []).map((sec) => (
                  <div key={sec.id} className="rounded-2xl border bg-card p-6 space-y-4">
                    <div>
                      <h3 className="font-semibold">{sec.title}{sec.is_required && <span className="text-destructive"> *</span>}</h3>
                      {sec.description && <p className="text-xs text-muted-foreground">{sec.description}</p>}
                    </div>
                    {sec.questions.map((q: any) => (
                      <QuestionField
                        key={q.id}
                        q={q}
                        value={answers[q.id]}
                        onChange={(v: any) => setAnswers({ ...answers, [q.id]: v })}
                        projects={profile?.projects ?? []}
                        experiences={profile?.experiences ?? []}
                      />
                    ))}
                  </div>
                ))}
                <Button onClick={submit} size="lg" className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
                  Submit application
                </Button>
                {!user && <p className="text-center text-xs text-muted-foreground">You'll be asked to log in or sign up to submit.</p>}
              </>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function QuestionField({ q, value, onChange, projects, experiences }: any) {
  const req = q.is_required ? <span className="text-destructive"> *</span> : null;
  switch (q.q_type) {
    case "long_text":
      return <div className="space-y-1.5"><Label>{q.label}{req}</Label><Textarea value={value ?? ""} onChange={(e) => onChange(e.target.value)} rows={4} /></div>;
    case "number":
      return <div className="space-y-1.5"><Label>{q.label}{req}</Label><Input type="number" value={value ?? ""} onChange={(e) => onChange(e.target.value)} /></div>;
    case "date":
      return <div className="space-y-1.5"><Label>{q.label}{req}</Label><Input type="date" value={value ?? ""} onChange={(e) => onChange(e.target.value)} /></div>;
    case "email":
      return <div className="space-y-1.5"><Label>{q.label}{req}</Label><Input type="email" value={value ?? ""} onChange={(e) => onChange(e.target.value)} /></div>;
    case "url":
      return <div className="space-y-1.5"><Label>{q.label}{req}</Label><Input type="url" value={value ?? ""} onChange={(e) => onChange(e.target.value)} /></div>;
    case "phone":
      return <div className="space-y-1.5"><Label>{q.label}{req}</Label><Input type="tel" value={value ?? ""} onChange={(e) => onChange(e.target.value)} /></div>;
    case "boolean":
      return <Label className="flex items-center gap-2"><Checkbox checked={!!value} onCheckedChange={onChange} />{q.label}{req}</Label>;
    case "select":
      return (
        <div className="space-y-1.5"><Label>{q.label}{req}</Label>
          <Select value={value ?? ""} onValueChange={onChange}>
            <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
            <SelectContent>
              {(q.options as string[]).map((opt) => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      );
    case "multiselect":
      return (
        <div className="space-y-2"><Label>{q.label}{req}</Label>
          <div className="space-y-1.5">
            {(q.options as string[]).map((opt) => {
              const arr: string[] = value ?? [];
              const checked = arr.includes(opt);
              return (
                <Label key={opt} className="flex items-center gap-2">
                  <Checkbox checked={checked} onCheckedChange={(c) => onChange(c ? [...arr, opt] : arr.filter((x) => x !== opt))} />
                  {opt}
                </Label>
              );
            })}
          </div>
        </div>
      );
    case "project_picker":
      return (
        <div className="space-y-2"><Label>{q.label}{req}</Label>
          {projects.length === 0 && <p className="text-xs text-muted-foreground">No projects in your profile yet.</p>}
          {projects.map((p: any) => {
            const arr: string[] = value ?? [];
            const checked = arr.includes(p.id);
            return (
              <Label key={p.id} className="flex items-start gap-2 rounded border p-2">
                <Checkbox checked={checked} onCheckedChange={(c) => onChange(c ? [...arr, p.id] : arr.filter((x) => x !== p.id))} />
                <div><div className="font-medium">{p.title}</div>{p.description && <div className="text-xs text-muted-foreground">{p.description}</div>}</div>
              </Label>
            );
          })}
        </div>
      );
    case "experience_picker":
      return (
        <div className="space-y-2"><Label>{q.label}{req}</Label>
          {experiences.length === 0 && <p className="text-xs text-muted-foreground">No experiences in your profile yet.</p>}
          {experiences.map((p: any) => {
            const arr: string[] = value ?? [];
            const checked = arr.includes(p.id);
            return (
              <Label key={p.id} className="flex items-start gap-2 rounded border p-2">
                <Checkbox checked={checked} onCheckedChange={(c) => onChange(c ? [...arr, p.id] : arr.filter((x) => x !== p.id))} />
                <div><div className="font-medium">{p.title} @ {p.company}</div></div>
              </Label>
            );
          })}
        </div>
      );
    default:
      return <div className="space-y-1.5"><Label>{q.label}{req}</Label><Input value={value ?? ""} onChange={(e) => onChange(e.target.value)} /></div>;
  }
}
