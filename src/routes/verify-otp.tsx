import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { z } from "zod";

export const Route = createFileRoute("/verify-otp")({
  validateSearch: (s: Record<string, unknown>) => ({ email: (s.email as string) || "" }),
  head: () => ({ meta: [{ title: "Verify email — Hireflow" }, { name: "description", content: "Verify your email with the code we sent." }] }),
  component: VerifyOtp,
});

function VerifyOtp() {
  const { email } = Route.useSearch();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!z.string().length(8).safeParse(code).success) {
      toast.error("Enter the 8-digit code");
      return;
    }
    setLoading(true);
    const { error, data } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Email verified");
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user!.id);
    const isRecruiter = (roles ?? []).some((r) => r.role === "recruiter");
    navigate({ to: isRecruiter ? "/recruiter/dashboard" : "/profile" });
  }

  async function resend() {
    const { error } = await supabase.auth.resend({ type: "signup", email });
    if (error) toast.error(error.message);
    else toast.success("Code re-sent");
  }

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border bg-card p-8 shadow-sm">
          <h1 className="text-2xl font-bold">Check your email</h1>
          <p className="mt-1 text-sm text-muted-foreground">We sent an 8-digit code to <span className="font-medium text-foreground">{email}</span>.</p>
          <form onSubmit={onSubmit} className="mt-6 space-y-6">
            <InputOTP maxLength={8} value={code} onChange={setCode}>
              <InputOTPGroup>
                {[0,1,2,3,4,5,6,7].map(i => <InputOTPSlot key={i} index={i} />)}
              </InputOTPGroup>
            </InputOTP>
            <Button type="submit" disabled={loading} className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
              {loading ? "Verifying…" : "Verify"}
            </Button>
          </form>
          <button onClick={resend} className="mt-4 w-full text-center text-sm text-accent hover:underline">
            Resend code
          </button>
        </div>
      </main>
    </div>
  );
}
