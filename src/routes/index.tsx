import { createFileRoute, Link } from "@tanstack/react-router";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle2, FileText, Sparkles, Building2 } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Hireflow — One profile, every application" },
      { name: "description", content: "Build your profile once. Apply to any job in seconds. No more retyping the same information for every company." },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen">
      <Header />
      <main>
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-primary/30 via-primary/10 to-transparent" />
          <div className="mx-auto max-w-5xl px-4 py-24 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-background/60 px-3 py-1 text-xs font-medium">
              <Sparkles className="h-3 w-3" /> Built for humans, not HR software
            </span>
            <h1 className="mt-6 text-5xl font-extrabold tracking-tight md:text-6xl">
              One profile.<br />Every application.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              Sign up once, verify your email once, and apply to any job on Hireflow with a single click.
              No new accounts. No multi-page forms. No "what was my graduation year again?"
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/signup">
                <Button size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90">
                  Get started <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </Link>
              <Link to="/jobs">
                <Button size="lg" variant="outline">Browse jobs</Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-16">
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { icon: CheckCircle2, title: "Verify once", body: "Email OTP at signup. Never again — for any job." },
              { icon: FileText, title: "Single-page apply", body: "All fields on one page, autofilled from your profile." },
              { icon: Building2, title: "For recruiters too", body: "Post jobs and build fully custom application forms." },
            ].map(({ icon: I, title, body }) => (
              <div key={title} className="rounded-2xl border bg-card p-6 shadow-sm">
                <I className="h-6 w-6 text-accent" />
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-24">
          <div className="rounded-3xl border bg-gradient-to-br from-primary/20 to-accent/20 p-10 text-center">
            <h2 className="text-3xl font-bold">Hiring? Post a job in minutes.</h2>
            <p className="mx-auto mt-2 max-w-xl text-muted-foreground">
              Build a fully custom application form — your questions, your required fields, your shortlist.
            </p>
            <Link to="/signup" className="mt-6 inline-block">
              <Button className="bg-accent text-accent-foreground hover:bg-accent/90">For recruiters</Button>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
