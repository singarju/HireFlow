import { Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Briefcase, LogOut, User, LayoutDashboard } from "lucide-react";

export function Header() {
  const { user, roles, loading } = useAuth();
  const isRecruiter = roles.includes("recruiter");

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Briefcase className="h-4 w-4" />
          </span>
          Hireflow
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link to="/jobs" className="rounded-md px-3 py-2 hover:bg-muted">Browse jobs</Link>
          {!loading && user && (
            <>
              {isRecruiter ? (
                <Link to="/recruiter/dashboard" className="rounded-md px-3 py-2 hover:bg-muted">
                  <span className="inline-flex items-center gap-1.5"><LayoutDashboard className="h-3.5 w-3.5" />Recruiter</span>
                </Link>
              ) : (
                <>
                  <Link to="/applications" className="rounded-md px-3 py-2 hover:bg-muted">My applications</Link>
                  <Link to="/profile" className="rounded-md px-3 py-2 hover:bg-muted">
                    <span className="inline-flex items-center gap-1.5"><User className="h-3.5 w-3.5" />Profile</span>
                  </Link>
                </>
              )}
              <Button
                variant="ghost" size="sm"
                onClick={() => supabase.auth.signOut()}
                className="ml-1"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          )}
          {!loading && !user && (
            <>
              <Link to="/login" className="rounded-md px-3 py-2 hover:bg-muted">Log in</Link>
              <Link to="/signup">
                <Button size="sm" className="bg-accent text-accent-foreground hover:bg-accent/90">Sign up</Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
