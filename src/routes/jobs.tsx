import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Header } from "@/components/header";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Briefcase, MapPin, Users, Clock, ExternalLink, Search, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

function extractApplyUrl(description: string | null): string | null {
  if (!description) return null;
  const match = description.match(/Apply:\s*(https?:\/\/\S+)/);
  return match ? match[1] : null;
}

export const Route = createFileRoute("/jobs")({
  head: () => ({ meta: [{ title: "Browse jobs — Hireflow" }, { name: "description", content: "Find your next role." }] }),
  component: JobsPage,
});

function JobsPage() {
  const [search, setSearch] = useState("");
  const [workModel, setWorkModel] = useState("all");
  const [company, setCompany] = useState("all");

  const { data, isLoading } = useQuery({
    queryKey: ["jobs-open"],
    queryFn: async () => {
      const { data: jobs } = await supabase
        .from("jobs")
        .select("id, title, location, employment_type, posted_at, description, salary_range, company:companies(name, logo_url)")
        .eq("status", "open")
        .order("posted_at", { ascending: false });
      const { data: counts } = await supabase.from("job_applicant_counts").select("*");
      const countMap = new Map((counts ?? []).map((c) => [c.job_id, c.applicant_count]));
      return (jobs ?? []).map((j) => ({ ...j, applicants: countMap.get(j.id) ?? 0 }));
    },
  });

  const workModels = useMemo(() => {
    if (!data) return [];
    const set = new Set(data.map((j) => j.employment_type).filter(Boolean));
    return [...set].sort() as string[];
  }, [data]);

  const companies = useMemo(() => {
    if (!data) return [];
    const set = new Set(data.map((j) => (j.company as any)?.name).filter(Boolean));
    return [...set].sort() as string[];
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.toLowerCase().trim();
    return data.filter((job) => {
      const companyName = (job.company as any)?.name ?? "";
      if (q && !job.title.toLowerCase().includes(q) && !companyName.toLowerCase().includes(q) && !(job.location ?? "").toLowerCase().includes(q)) return false;
      if (workModel !== "all" && job.employment_type !== workModel) return false;
      if (company !== "all" && companyName !== company) return false;
      return true;
    });
  }, [data, search, workModel, company]);

  const hasFilters = search || workModel !== "all" || company !== "all";

  function clearFilters() {
    setSearch("");
    setWorkModel("all");
    setCompany("all");
  }

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-3xl font-bold">Open roles</h1>
        <p className="mt-1 text-muted-foreground">Apply with one click using your Hireflow profile.</p>

        {/* Search & filters */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by title, company or location…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={workModel} onValueChange={setWorkModel}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Work model" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All models</SelectItem>
              {workModels.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={company} onValueChange={setCompany}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="Company" />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              <SelectItem value="all">All companies</SelectItem>
              {companies.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-muted-foreground">
              <X className="h-4 w-4" /> Clear
            </Button>
          )}
        </div>

        <p className="mt-3 text-sm text-muted-foreground">
          {isLoading ? "Loading…" : `${filtered.length} job${filtered.length === 1 ? "" : "s"} found`}
        </p>

        <div className="mt-4 space-y-3">
          {!isLoading && filtered.length === 0 && (
            <div className="rounded-2xl border bg-card p-10 text-center text-muted-foreground">
              No jobs match your filters. <button onClick={clearFilters} className="text-accent hover:underline">Clear filters</button>
            </div>
          )}
          {filtered.map((job) => {
            const applyUrl = extractApplyUrl((job as any).description);
            return (
              <div
                key={job.id}
                className="rounded-2xl border bg-card p-5 transition hover:border-accent hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-muted-foreground">
                      {(job.company as any)?.name ?? "Company"}
                    </div>
                    <div className="mt-1 flex items-center gap-3 flex-wrap">
                      <h2 className="text-lg font-semibold">{job.title}</h2>
                      {applyUrl ? (
                        <a href={applyUrl} target="_blank" rel="noreferrer">
                          <Button size="sm" className="bg-accent text-accent-foreground hover:bg-accent/90 gap-1">
                            Apply <ExternalLink className="h-3 w-3" />
                          </Button>
                        </a>
                      ) : (
                        <Link to="/jobs/$jobId" params={{ jobId: job.id }}>
                          <Button size="sm" className="bg-accent text-accent-foreground hover:bg-accent/90">
                            Apply
                          </Button>
                        </Link>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                      {job.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{job.location}</span>}
                      {job.employment_type && <span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3" />{job.employment_type}</span>}
                      {(job as any).salary_range && <span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3" />{(job as any).salary_range}</span>}
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />Posted {formatDistanceToNow(new Date(job.posted_at), { addSuffix: true })}</span>
                      <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{job.applicants} applicant{job.applicants === 1 ? "" : "s"}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
