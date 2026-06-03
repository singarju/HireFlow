import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Header } from "@/components/header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { statusClass } from "@/lib/status";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/recruiter/jobs/$jobId")({
  head: () => ({ meta: [{ title: "Applicants — Hireflow" }] }),
  component: ApplicantsPage,
});

const STATUSES = ["submitted","review","interview","offer","rejected","withdrawn"] as const;

function ApplicantsPage() {
  const { jobId } = Route.useParams();
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  useEffect(() => { if (!loading && !user) nav({ to: "/login" }); }, [loading, user, nav]);

  const { data: job } = useQuery({
    queryKey: ["recruiter-job", jobId],
    queryFn: async () => (await supabase.from("jobs").select("title").eq("id", jobId).maybeSingle()).data,
  });

  const { data: apps } = useQuery({
    queryKey: ["job-apps", jobId],
    queryFn: async () => {
      const { data } = await supabase
        .from("applications")
        .select("id, status, submitted_at, applicant:profiles!applications_applicant_id_fkey(full_name, email, headline, phone, linkedin_url)")
        .eq("job_id", jobId)
        .order("submitted_at", { ascending: false });
      return data ?? [];
    },
  });

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("applications").update({ status: status as any, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Status updated"); qc.invalidateQueries({ queryKey: ["job-apps"] }); }
  }

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-10 space-y-4">
        <h1 className="text-2xl font-bold">Applicants — {job?.title}</h1>
        {apps?.length === 0 && <p className="text-sm text-muted-foreground">No applications yet.</p>}
        {apps?.map((a) => {
          const p = a.applicant as any;
          return (
            <div key={a.id} className="rounded-xl border bg-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium">{p?.full_name || "Unnamed"}</div>
                <div className="text-xs text-muted-foreground">{p?.email} {p?.phone && `· ${p.phone}`}</div>
                {p?.linkedin_url && <a className="text-xs text-accent" href={p.linkedin_url} target="_blank" rel="noreferrer">LinkedIn</a>}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={`capitalize ${statusClass(a.status)}`}>{a.status}</Badge>
                <Select value={a.status} onValueChange={(v) => setStatus(a.id, v)}>
                  <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          );
        })}
      </main>
    </div>
  );
}
