import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Header } from "@/components/header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Trash2, Users } from "lucide-react";

export const Route = createFileRoute("/recruiter/dashboard")({
  head: () => ({ meta: [{ title: "Recruiter dashboard — Hireflow" }] }),
  component: RecruiterDashboard,
});

const QTYPES = [
  "short_text","long_text","select","multiselect","date","number","boolean",
  "project_picker","experience_picker","email","url","phone",
] as const;

function RecruiterDashboard() {
  const { user, roles, loading } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();

  useEffect(() => {
    if (!loading && !user) nav({ to: "/login" });
    if (!loading && user && !roles.includes("recruiter")) nav({ to: "/" });
  }, [loading, user, roles, nav]);

  const { data: company } = useQuery({
    queryKey: ["my-company", user?.id], enabled: !!user,
    queryFn: async () => (await supabase.from("companies").select("*").eq("owner_id", user!.id).maybeSingle()).data,
  });

  const { data: jobs } = useQuery({
    queryKey: ["my-jobs", company?.id], enabled: !!company,
    queryFn: async () => {
      const { data } = await supabase.from("jobs").select("*").eq("company_id", company!.id).order("created_at", { ascending: false });
      const { data: counts } = await supabase.from("job_applicant_counts").select("*");
      const m = new Map((counts ?? []).map((c) => [c.job_id, c.applicant_count]));
      return (data ?? []).map((j) => ({ ...j, applicants: m.get(j.id) ?? 0 }));
    },
  });

  if (!user) return null;

  if (!company) return <CompanySetup userId={user.id} onCreated={() => qc.invalidateQueries({ queryKey: ["my-company"] })} />;

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-10 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">{company.name}</h1>
            <p className="text-sm text-muted-foreground">Manage your jobs and applicants.</p>
          </div>
        </div>

        <NewJobBlock companyId={company.id} userId={user.id} onCreated={() => qc.invalidateQueries({ queryKey: ["my-jobs"] })} />

        <section className="space-y-2">
          <h2 className="font-semibold">Your jobs</h2>
          {jobs?.length === 0 && <p className="text-sm text-muted-foreground">No jobs yet.</p>}
          {jobs?.map((j) => (
            <div key={j.id} className="rounded-xl border bg-card p-4 flex items-center justify-between">
              <div>
                <div className="font-medium">{j.title}</div>
                <div className="text-xs text-muted-foreground">{j.location} · {j.employment_type}</div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="capitalize">{j.status}</Badge>
                <Link to="/recruiter/jobs/$jobId" params={{ jobId: j.id }}>
                  <Button size="sm" variant="outline"><Users className="h-3.5 w-3.5 mr-1" />{j.applicants} applicant{j.applicants === 1 ? "" : "s"}</Button>
                </Link>
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

function CompanySetup({ userId, onCreated }: { userId: string; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  async function create() {
    if (!name.trim()) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Math.random().toString(36).slice(2, 6);
    const { error } = await supabase.from("companies").insert({ owner_id: userId, name, slug, about });
    if (error) toast.error(error.message); else { toast.success("Company created"); onCreated(); }
  }
  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border bg-card p-8">
          <h1 className="text-2xl font-bold">Set up your company</h1>
          <div className="mt-4 space-y-3">
            <div><Label>Company name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label>About</Label><Textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={3} /></div>
            <Button onClick={create} className="w-full bg-accent text-accent-foreground hover:bg-accent/90">Create company</Button>
          </div>
        </div>
      </main>
    </div>
  );
}

function NewJobBlock({ companyId, userId, onCreated }: { companyId: string; userId: string; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [job, setJob] = useState({ title: "", description: "", location: "", employment_type: "Full-time" });
  type Q = { tmpId: string; label: string; q_type: typeof QTYPES[number]; is_required: boolean; options: string };
  type S = { tmpId: string; title: string; is_required: boolean; questions: Q[] };
  const [sections, setSections] = useState<S[]>([
    { tmpId: "s1", title: "About you", is_required: true, questions: [
      { tmpId: "q1", label: "Why are you interested in this role?", q_type: "long_text", is_required: true, options: "" },
    ] },
  ]);

  function addSection() {
    setSections([...sections, { tmpId: crypto.randomUUID(), title: "New section", is_required: false, questions: [] }]);
  }
  function addQuestion(sid: string) {
    setSections(sections.map((s) => s.tmpId === sid ? { ...s, questions: [...s.questions, { tmpId: crypto.randomUUID(), label: "New question", q_type: "short_text", is_required: false, options: "" }] } : s));
  }
  function delSection(sid: string) { setSections(sections.filter((s) => s.tmpId !== sid)); }
  function delQuestion(sid: string, qid: string) { setSections(sections.map((s) => s.tmpId === sid ? { ...s, questions: s.questions.filter((q) => q.tmpId !== qid) } : s)); }
  function updateSection(sid: string, patch: Partial<S>) { setSections(sections.map((s) => s.tmpId === sid ? { ...s, ...patch } : s)); }
  function updateQuestion(sid: string, qid: string, patch: Partial<Q>) {
    setSections(sections.map((s) => s.tmpId === sid ? { ...s, questions: s.questions.map((q) => q.tmpId === qid ? { ...q, ...patch } : q) } : s));
  }

  async function create() {
    if (!job.title.trim()) { toast.error("Title required"); return; }
    const { data: j, error } = await supabase.from("jobs").insert({ company_id: companyId, created_by: userId, ...job, status: "open" }).select("id").single();
    if (error) { toast.error(error.message); return; }
    for (let i = 0; i < sections.length; i++) {
      const s = sections[i];
      const { data: sec, error: se } = await supabase.from("job_form_sections").insert({ job_id: j.id, title: s.title, is_required: s.is_required, sort_order: i }).select("id").single();
      if (se) { toast.error(se.message); continue; }
      for (let qi = 0; qi < s.questions.length; qi++) {
        const q = s.questions[qi];
        const opts = (q.q_type === "select" || q.q_type === "multiselect") && q.options
          ? q.options.split(",").map((x) => x.trim()).filter(Boolean)
          : [];
        await supabase.from("job_form_questions").insert({
          section_id: sec.id, label: q.label, q_type: q.q_type, is_required: q.is_required, options: opts, sort_order: qi,
        });
      }
    }
    toast.success("Job posted");
    setOpen(false);
    setJob({ title: "", description: "", location: "", employment_type: "Full-time" });
    onCreated();
  }

  if (!open) return <Button onClick={() => setOpen(true)} className="bg-accent text-accent-foreground hover:bg-accent/90"><Plus className="h-4 w-4 mr-1" />Post a job</Button>;

  return (
    <div className="rounded-2xl border bg-card p-6 space-y-4">
      <h2 className="font-semibold">New job</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <div><Label>Title</Label><Input value={job.title} onChange={(e) => setJob({ ...job, title: e.target.value })} /></div>
        <div><Label>Location</Label><Input value={job.location} onChange={(e) => setJob({ ...job, location: e.target.value })} /></div>
        <div><Label>Employment type</Label><Input value={job.employment_type} onChange={(e) => setJob({ ...job, employment_type: e.target.value })} /></div>
      </div>
      <div><Label>Description</Label><Textarea rows={5} value={job.description} onChange={(e) => setJob({ ...job, description: e.target.value })} /></div>

      <div className="space-y-3">
        <h3 className="font-semibold">Application form</h3>
        {sections.map((s) => (
          <div key={s.tmpId} className="rounded-xl border p-3 space-y-2">
            <div className="flex items-center gap-2">
              <Input value={s.title} onChange={(e) => updateSection(s.tmpId, { title: e.target.value })} className="font-medium" />
              <Label className="flex items-center gap-1 text-xs"><Checkbox checked={s.is_required} onCheckedChange={(c) => updateSection(s.tmpId, { is_required: !!c })} />Required section</Label>
              <Button size="sm" variant="ghost" onClick={() => delSection(s.tmpId)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
            {s.questions.map((q) => (
              <div key={q.tmpId} className="grid gap-2 rounded-lg border p-2 md:grid-cols-12 items-end">
                <div className="md:col-span-5"><Label className="text-xs">Question</Label><Input value={q.label} onChange={(e) => updateQuestion(s.tmpId, q.tmpId, { label: e.target.value })} /></div>
                <div className="md:col-span-3"><Label className="text-xs">Type</Label>
                  <Select value={q.q_type} onValueChange={(v) => updateQuestion(s.tmpId, q.tmpId, { q_type: v as Q["q_type"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{QTYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-3">
                  {(q.q_type === "select" || q.q_type === "multiselect") && (
                    <><Label className="text-xs">Options (comma-sep)</Label><Input value={q.options} onChange={(e) => updateQuestion(s.tmpId, q.tmpId, { options: e.target.value })} /></>
                  )}
                </div>
                <div className="md:col-span-1 flex items-center gap-1">
                  <Label className="flex items-center gap-1 text-xs"><Checkbox checked={q.is_required} onCheckedChange={(c) => updateQuestion(s.tmpId, q.tmpId, { is_required: !!c })} />Req</Label>
                </div>
                <Button size="sm" variant="ghost" onClick={() => delQuestion(s.tmpId, q.tmpId)} className="md:col-span-12 justify-self-end"><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
            <Button onClick={() => addQuestion(s.tmpId)} size="sm" variant="outline"><Plus className="h-3.5 w-3.5 mr-1" />Add question</Button>
          </div>
        ))}
        <Button onClick={addSection} size="sm" variant="outline"><Plus className="h-3.5 w-3.5 mr-1" />Add section</Button>
      </div>

      <div className="flex gap-2">
        <Button onClick={create} className="bg-accent text-accent-foreground hover:bg-accent/90">Publish job</Button>
        <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}
