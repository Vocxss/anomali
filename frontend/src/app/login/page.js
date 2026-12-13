"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, Shield, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      toast.success("Berhasil masuk ke NetGuard Monitor");
      router.replace("/dashboard");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoUser, demoPass) => {
    setUsername(demoUser);
    setPassword(demoPass);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090B0E] px-4 py-12">
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[620px] -translate-x-1/2 rounded-full bg-blue-600/15 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-32 left-1/2 h-[320px] w-[500px] -translate-x-1/2 rounded-full bg-teal-500/15 blur-[120px]" />

      <div className="relative w-full max-w-[420px] glass-glow-card rounded-3xl p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400/20 to-blue-500/25 border border-teal-400/35 text-teal-300 shadow-[0_0_24px_rgba(20,184,166,0.35)]">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">
            NetGuard Monitor
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Infrastructure Anomaly & Telemetry System
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300">
              Username
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin_noc"
                className="w-full rounded-xl border border-white/10 bg-[#0D1015]/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/60 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/10 bg-[#0D1015]/90 py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-sm font-semibold text-[#090B0E] shadow-lg transition hover:bg-slate-200 disabled:opacity-50"
          >
            {submitting ? "Memverifikasi..." : "Masuk ke Dashboard"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#0D1015]/80 p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Akun Demo Sintetis (Klik untuk isi otomatis)
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo("admin_noc", "admin123")}
              className="rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-left transition hover:bg-blue-500/20"
            >
              <p className="text-[11px] font-semibold text-blue-300">ADMIN</p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                admin_noc / admin123
              </p>
            </button>
            <button
              type="button"
              onClick={() => fillDemo("operator_noc", "operator123")}
              className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left transition hover:bg-white/[0.08]"
            >
              <p className="text-[11px] font-semibold text-slate-200">OPERATOR</p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                operator_noc / operator123
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
