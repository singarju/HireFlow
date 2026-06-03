import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { statusClass } from "@/lib/status";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/applications")({
  head: () => ({ meta: [{ title: "My applications — Hireflow" }] }),
  component: AppsPage,
});

function AppsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => { if (!loading && !user) navigate({ to: "/login" }); }, [loading, user, navigate]);

  const { data } = useQuery({
    queryKey: ["my-apps", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("applications")
        .select("id, status, submitted_at, job:jobs(id, title, posted_at, company:companies(name))")
        .eq("applicant_id", user!.id)
        .order("submitted_at", { ascending: false });
      return data ?? [];
    },
  });

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="text-3xl font-bold">My applications</h1>
        <div className="mt-6 space-y-2">
          {data?.length === 0 && (
            <div className="rounded-2xl border bg-card p-10 text-center text-muted-foreground">
              You haven't applied to anything yet. <Link to="/jobs" className="text-accent">Browse jobs</Link>
            </div>
          )}
          {data?.map((a) => {
            const j = a.job as any;
            return (
              <Link key={a.id} to="/jobs/$jobId" params={{ jobId: j.id }} className="block rounded-xl border bg-card p-4 hover:border-accent">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-muted-foreground">{j.company?.name}</div>
                    <div className="font-semibold">{j.title}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Applied {formatDistanceToNow(new Date(a.submitted_at), { addSuffix: true })}
                    </div>
                  </div>
                  <Badge variant="outline" className={`capitalize ${statusClass(a.status)}`}>{a.status}</Badge>
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
