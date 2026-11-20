"use client";
import { ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { api } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
      router.push("/new-deal");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="bg-hero-glow flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/HookdLogo.webp" alt="HOOKD" className="mx-auto -mb-4 h-32 w-auto max-w-full object-contain sm:-mb-6 sm:h-44" />
        <div className="rounded-3xl border border-line bg-card/60 p-6 backdrop-blur-sm sm:p-10">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.35em] text-primary">Admin</p>
          <h1 className="mb-2 text-4xl font-black uppercase leading-[0.95] tracking-tight">
            Deals <span className="glow-lime text-primary">Manager</span>
          </h1>
          <p className="mb-8 text-sm text-muted-foreground">Sign in with your admin username and password.</p>
          <form onSubmit={submit} className="space-y-5">
            <div>
              <Label htmlFor="user">Username</Label>
              <Input id="user" autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" />
            </div>
            <div>
              <Label htmlFor="pw">Password</Label>
              <Input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy || !username || !password}>
              {busy ? "Signing in…" : "Sign in"} <ArrowUpRight className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
