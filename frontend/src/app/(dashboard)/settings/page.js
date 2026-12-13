"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  KeyRound,
  Save,
  Sliders,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { SkeletonBlock } from "@/components/common/StatusBadges";
import { useWorkspace } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { apiRequest } from "@/lib/api";
import { formatBytes, formatDateTime } from "@/lib/format";

export default function SettingsPage() {
  const { user, isAdmin } = useAuth();
  const { refreshKey, triggerRefresh } = useWorkspace();

  const [loading, setLoading] = useState(true);
  const [thresholds, setThresholds] = useState({
    z_score_threshold: 2.5,
    utilization_warning_pct: 85.0,
    packet_loss_critical_pct: 5.0,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [datasets, setDatasets] = useState([]);
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, dsRes] = await Promise.all([
        apiRequest("/settings"),
        apiRequest("/analytics/datasets"),
      ]);
      setThresholds({
        z_score_threshold: settingsRes.z_score_threshold,
        utilization_warning_pct: settingsRes.utilization_warning_pct,
        packet_loss_critical_pct: settingsRes.packet_loss_critical_pct,
      });
      setDatasets(dsRes || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const handleSaveThresholds = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiRequest("/settings", {
        method: "PUT",
        body: JSON.stringify({
          z_score_threshold: Number(thresholds.z_score_threshold),
          utilization_warning_pct: Number(thresholds.utilization_warning_pct),
          packet_loss_critical_pct: Number(thresholds.packet_loss_critical_pct),
        }),
      });
      toast.success("Parameter deteksi anomali berhasil disimpan");
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleActivateDataset = async (id) => {
    try {
      await apiRequest(`/analytics/datasets/${id}/activate`, { method: "POST" });
      toast.success("Dataset aktif berhasil diperbarui");
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteDataset = async (id) => {
    try {
      const res = await apiRequest(`/analytics/datasets/${id}`, {
        method: "DELETE",
      });
      toast.success(res.message);
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await apiRequest("/auth/change-password", {
        method: "PUT",
        body: JSON.stringify(passwordForm),
      });
      toast.success(res.message);
      setPasswordForm({ current_password: "", new_password: "" });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-56" />
        <SkeletonBlock className="h-56" />
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Settings & system configuration
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Atur ambang batas deteksi anomali statistik, kelola dataset simulasi, dan profil akun.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSaveThresholds}
          className="lg:col-span-7 glass-surface rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Parameter Deteksi Anomali
              </h2>
              <p className="text-xs text-slate-400">
                Ambang batas default untuk analisis Z-Score dan peringatan perangkat.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-300">
                  Z-Score Threshold
                </label>
                <span className="font-mono font-semibold text-blue-400">
                  {Number(thresholds.z_score_threshold).toFixed(1)}σ
                </span>
              </div>
              <input
                type="range"
                min="1.5"
                max="4.0"
                step="0.1"
                disabled={!isAdmin}
                value={thresholds.z_score_threshold}
                onChange={(e) =>
                  setThresholds({
                    ...thresholds,
                    z_score_threshold: Number(e.target.value),
                  })
                }
                className="mt-2 w-full accent-blue-500 disabled:opacity-50"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Batas Utilisasi Peringatan (%)
                </label>
                <input
                  type="number"
                  min="10"
                  max="100"
                  step="0.5"
                  disabled={!isAdmin}
                  value={thresholds.utilization_warning_pct}
                  onChange={(e) =>
                    setThresholds({
                      ...thresholds,
                      utilization_warning_pct: Number(e.target.value),
                    })
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white disabled:opacity-60 focus:border-blue-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Batas Packet Loss Kritis (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  disabled={!isAdmin}
                  value={thresholds.packet_loss_critical_pct}
                  onChange={(e) =>
                    setThresholds({
                      ...thresholds,
                      packet_loss_critical_pct: Number(e.target.value),
                    })
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 font-mono text-sm text-white disabled:opacity-60 focus:border-blue-500/60 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.06] pt-4">
            <span className="text-[11px] text-slate-500">
              {isAdmin
                ? "Perubahan akan digunakan pada deteksi anomali berikutnya."
                : "Mode Read-Only untuk peran OPERATOR."}
            </span>
            {isAdmin && (
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#090B0E] hover:bg-slate-200 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
              </button>
            )}
          </div>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="lg:col-span-5 glass-surface rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/15 text-teal-400">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Profil & Keamanan</h2>
              <p className="text-xs text-slate-400">
                @{user?.username} · {user?.role}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Kata Sandi Saat Ini
            </label>
            <input
              type="password"
              required
              value={passwordForm.current_password}
              onChange={(e) =>
                setPasswordForm({
                  ...passwordForm,
                  current_password: e.target.value,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-blue-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Kata Sandi Baru
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={passwordForm.new_password}
              onChange={(e) =>
                setPasswordForm({
                  ...passwordForm,
                  new_password: e.target.value,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white focus:border-blue-500/60 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="w-full rounded-xl border border-white/10 bg-[#1B212C] py-2.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
          >
            {savingPassword ? "Memperbarui..." : "Ubah Kata Sandi"}
          </button>
        </form>
      </div>

      <div className="rounded-2xl bg-[#12161E] border border-white/[0.06] overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-white/[0.06] px-5 py-4">
          <Database className="h-4 w-4 text-slate-400" />
          <h2 className="text-base font-medium text-white">
            Manajemen Dataset Simulasi CSV
          </h2>
        </div>

        {datasets.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Belum ada berkas dataset simulasi tersimpan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.05] text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Filename</th>
                  <th className="px-5 py-3">Cluster</th>
                  <th className="px-5 py-3">Rows / Size</th>
                  <th className="px-5 py-3">Uploaded at</th>
                  <th className="px-5 py-3">Status</th>
                  {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {datasets.map((ds) => (
                  <tr key={ds.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5 font-mono text-xs text-white">
                      {ds.filename}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400">
                      {ds.cluster_name}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-300 tabular-nums">
                      {ds.row_count.toLocaleString("en-US")} rows ·{" "}
                      {formatBytes(ds.file_size_bytes)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500">
                      {formatDateTime(ds.uploaded_at)}
                    </td>
                    <td className="px-5 py-3.5">
                      {ds.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          Active
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Archived</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!ds.is_active && (
                            <button
                              type="button"
                              onClick={() => handleActivateDataset(ds.id)}
                              className="rounded-lg border border-blue-500/30 bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-300 hover:bg-blue-500/25"
                            >
                              Activate
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteDataset(ds.id)}
                            className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
