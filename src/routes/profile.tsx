import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Header } from "@/components/header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "My profile — Hireflow" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  useEffect(() => { if (!loading && !user) nav({ to: "/login" }); }, [loading, user, nav]);

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id], enabled: !!user,
    queryFn: async () => (await supabase.from("profiles").select("*").eq("id", user!.id).single()).data,
  });
  const { data: projects } = useQuery({
    queryKey: ["projects", user?.id], enabled: !!user,
    queryFn: async () => (await supabase.from("profile_projects").select("*").eq("user_id", user!.id).order("created_at", { ascending: false })).data ?? [],
  });
  const { data: experiences } = useQuery({
    queryKey: ["experiences", user?.id], enabled: !!user,
    queryFn: async () => (await supabase.from("profile_experiences").select("*").eq("user_id", user!.id).order("created_at", { ascending: false })).data ?? [],
  });

  const [form, setForm] = useState({ full_name: "", headline: "", phone: "", location: "", linkedin_url: "", website: "", summary: "" });
  useEffect(() => {
    if (profile) setForm({
      full_name: profile.full_name ?? "", headline: profile.headline ?? "", phone: profile.phone ?? "",
      location: profile.location ?? "", linkedin_url: profile.linkedin_url ?? "", website: profile.website ?? "", summary: profile.summary ?? "",
    });
  }, [profile]);

  async function saveProfile() {
    const { error } = await supabase.from("profiles").update({ ...form, updated_at: new Date().toISOString() }).eq("id", user!.id);
    if (error) toast.error(error.message); else toast.success("Profile saved");
    qc.invalidateQueries({ queryKey: ["profile"] });
  }

  // Projects
  const [newProj, setNewProj] = useState({ title: "", description: "", url: "" });
  async function addProject() {
    if (!newProj.title) return;
    const { error } = await supabase.from("profile_projects").insert({ user_id: user!.id, ...newProj });
    if (error) toast.error(error.message);
    setNewProj({ title: "", description: "", url: "" });
    qc.invalidateQueries({ queryKey: ["projects"] });
  }
  async function delProject(id: string) {
    await supabase.from("profile_projects").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["projects"] });
  }

  // Experiences
  const [newExp, setNewExp] = useState({ title: "", company: "", description: "" });
  async function addExperience() {
    if (!newExp.title || !newExp.company) return;
    const { error } = await supabase.from("profile_experiences").insert({ user_id: user!.id, ...newExp });
    if (error) toast.error(error.message);
    setNewExp({ title: "", company: "", description: "" });
    qc.invalidateQueries({ queryKey: ["experiences"] });
  }
  async function delExperience(id: string) {
    await supabase.from("profile_experiences").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["experiences"] });
  }

  if (!user) return null;

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 space-y-6">
        <h1 className="text-3xl font-bold">Your profile</h1>

        <section className="rounded-2xl border bg-card p-6 space-y-3">
          <h2 className="font-semibold">Basics</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <div><Label>Full name</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
            <div><Label>Headline</Label><Input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} placeholder="Senior Frontend Engineer" /></div>
            <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div><Label>LinkedIn URL</Label><Input value={form.linkedin_url} onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })} /></div>
            <div><Label>Website</Label><Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
          </div>
          <div><Label>Summary</Label><Textarea rows={3} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></div>
          <Button onClick={saveProfile} className="bg-accent text-accent-foreground hover:bg-accent/90">Save</Button>
        </section>

        <section className="rounded-2xl border bg-card p-6 space-y-3">
          <h2 className="font-semibold">Experience</h2>
          {experiences?.map((e) => (
            <div key={e.id} className="flex items-start justify-between rounded border p-3">
              <div><div className="font-medium">{e.title} @ {e.company}</div>{e.description && <div className="text-sm text-muted-foreground">{e.description}</div>}</div>
              <Button variant="ghost" size="sm" onClick={() => delExperience(e.id)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <div className="grid gap-2 md:grid-cols-2">
            <Input placeholder="Title" value={newExp.title} onChange={(e) => setNewExp({ ...newExp, title: e.target.value })} />
            <Input placeholder="Company" value={newExp.company} onChange={(e) => setNewExp({ ...newExp, company: e.target.value })} />
            <Textarea placeholder="Description" className="md:col-span-2" value={newExp.description} onChange={(e) => setNewExp({ ...newExp, description: e.target.value })} />
          </div>
          <Button onClick={addExperience} variant="outline" size="sm"><Plus className="h-3.5 w-3.5 mr-1" />Add experience</Button>
        </section>

        <section className="rounded-2xl border bg-card p-6 space-y-3">
          <h2 className="font-semibold">Projects</h2>
          <p className="text-xs text-muted-foreground">These can be selected per-application.</p>
          {projects?.map((p) => (
            <div key={p.id} className="flex items-start justify-between rounded border p-3">
              <div><div className="font-medium">{p.title}</div>{p.description && <div className="text-sm text-muted-foreground">{p.description}</div>}{p.url && <a className="text-xs text-accent" href={p.url} target="_blank" rel="noreferrer">{p.url}</a>}</div>
              <Button variant="ghost" size="sm" onClick={() => delProject(p.id)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <div className="grid gap-2 md:grid-cols-2">
            <Input placeholder="Title" value={newProj.title} onChange={(e) => setNewProj({ ...newProj, title: e.target.value })} />
            <Input placeholder="URL" value={newProj.url} onChange={(e) => setNewProj({ ...newProj, url: e.target.value })} />
            <Textarea placeholder="Description" className="md:col-span-2" value={newProj.description} onChange={(e) => setNewProj({ ...newProj, description: e.target.value })} />
          </div>
          <Button onClick={addProject} variant="outline" size="sm"><Plus className="h-3.5 w-3.5 mr-1" />Add project</Button>
        </section>
      </main>
    </div>
  );
}
