"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  FileDown,
  Play,
  Server,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { BandwidthAreaChart } from "@/components/charts/BandwidthAreaChart";
import {
  DeviceStatusBadge,
  DeviceTypeIcon,
  SkeletonBlock,
} from "@/components/common/StatusBadges";
import { useWorkspace } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { apiDownload, apiRequest } from "@/lib/api";
import {
  ANOMALY_TYPE_LABELS,
  DEVICE_TYPE_LABELS,
  formatMbps,
  formatRelativeTime,
  formatTimeShort,
} from "@/lib/format";

export default function DashboardPage() {
  const { cluster, refreshKey, triggerRefresh } = useWorkspace();
  const { isAdmin } = useAuth();

  const [summary, setSummary] = useState(null);
  const [anomalies, setAnomalies] = useState([]);
  const [devices, setDevices] = useState([]);
  const [timeRange, setTimeRange] = useState("24H");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [zScoreSlider, setZScoreSlider] = useState(2.5);
  const [runningDetect, setRunningDetect] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const clusterParam = cluster ? `&cluster_name=${encodeURIComponent(cluster)}` : "";
      const [sumData, anmData, devData] = await Promise.all([
        apiRequest(`/dashboard/summary?range=${timeRange}${clusterParam}`),
        apiRequest("/analytics/anomalies"),
        apiRequest(
          `/devices?${new URLSearchParams({
            ...(cluster ? { cluster_name: cluster } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
          }).toString()}`
        ),
      ]);
      setSummary(sumData);
      setZScoreSlider(sumData.kpi.z_score_threshold || 2.5);
      setAnomalies(anmData.slice(0, 5));
      setDevices(devData.items || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [cluster, timeRange, statusFilter]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshKey]);

  const handleExportPdf = async () => {
    try {
      await apiDownload("/reports/export/pdf", "netguard_report.pdf");
      toast.success("Laporan PDF berhasil diunduh");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateIncidentFromAnomaly = async (anomalyId) => {
    try {
      const ticket = await apiRequest(
        `/analytics/anomalies/${anomalyId}/create-incident`,
        { method: "POST" }
      );
      toast.success(`Tiket ${ticket.ticket_code} berhasil dibuat`);
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleQuickDetect = async () => {
    setRunningDetect(true);
    try {
      const res = await apiRequest("/analytics/detect", {
        method: "POST",
        body: JSON.stringify({
          z_score_threshold: Number(zScoreSlider),
          save_threshold: true,
        }),
      });
      toast.success(res.message);
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRunningDetect(false);
    }
  };

  if (loading && !summary) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <SkeletonBlock className="lg:col-span-8 h-96" />
          <SkeletonBlock className="lg:col-span-4 h-96" />
        </div>
      </div>
    );
  }

  const kpi = summary?.kpi;
  const peakUtil = devices.length
    ? Math.max(...devices.map((d) => d.current_utilization_pct || 0))
    : 0;
  const thresholdEstimate =
    summary?.throughput_series?.length > 0
      ? Math.max(...summary.throughput_series.map((p) => p.download_mbps)) * 0.78
      : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Network overview
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Your infrastructure at a glance. Stay ahead of what&apos;s next.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400 glow-dot-green" />
            Live data
          </span>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#090B0E] shadow-lg transition hover:bg-slate-200"
          >
            <FileDown className="h-3.5 w-3.5" />
            Export report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-surface rounded-2xl p-5 transition-all duration-200 hover:border-white/[0.14]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400">
              Total monitored devices
            </p>
            <Server className="h-4 w-4 text-blue-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-white tabular-nums">
              {String(kpi?.total_devices ?? 0).padStart(2, "0")}
            </span>
            <span className="text-xs text-slate-500">devices</span>
          </div>
          <p className="mt-3 text-[11px] text-slate-400 tabular-nums">
            {kpi?.aktif_devices ?? 0} online · {kpi?.peringatan_devices ?? 0} warning ·{" "}
            {kpi?.terputus_devices ?? 0} offline
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5 transition-all duration-200 hover:border-white/[0.14]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400">
              Active anomalies detected
            </p>
            <Activity className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-white tabular-nums">
              {String(kpi?.anomalies_24h ?? 0).padStart(2, "0")}
            </span>
            <span className="text-xs text-slate-500">anomalies</span>
          </div>
          <p className="mt-3 text-[11px] text-rose-400 tabular-nums">
            Threshold Z-Score &gt; {kpi?.z_score_threshold ?? 2.5}
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5 transition-all duration-200 hover:border-white/[0.14]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400">
              Peak bandwidth utilization
            </p>
            <TrendingUp className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold tracking-tight text-white tabular-nums">
              {peakUtil.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">%</span>
          </div>
          <p className="mt-3 text-[11px] text-emerald-400 tabular-nums">
            Uptime {summary?.uptime_pct ?? 100}% across cluster
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5 transition-all duration-200 hover:border-white/[0.14]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400">
              Open incident tickets
            </p>
            <AlertTriangle className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-white tabular-nums">
              {String(kpi?.open_incidents ?? 0).padStart(2, "0")}
            </span>
            <span className="text-xs text-slate-500">tickets</span>
          </div>
          <p className="mt-3 text-[11px] text-slate-400 tabular-nums">
            {kpi?.critical_incidents ?? 0} critical · {kpi?.medium_incidents ?? 0} medium
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl bg-[#12161E] border border-white/[0.06] p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-medium text-white">
                  Bandwidth overview
                </h2>
                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {formatMbps(kpi?.aggregate_bandwidth_mbps)}
                  </span>
                  <span className="text-xs text-slate-400">Mbps</span>
                  <span
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                      (kpi?.bandwidth_change_pct ?? 0) >= 0
                        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
                        : "border-rose-500/25 bg-rose-500/10 text-rose-400"
                    }`}
                  >
                    {(kpi?.bandwidth_change_pct ?? 0) >= 0 ? "+" : ""}
                    {kpi?.bandwidth_change_pct ?? 0}% vs avg
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 rounded-xl bg-[#0D1015] p-1 border border-white/[0.06]">
                {["1H", "24H", "7D"].map((rng) => (
                  <button
                    key={rng}
                    type="button"
                    onClick={() => setTimeRange(rng)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                      timeRange === rng
                        ? "bg-[#1B212C] text-white shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {rng}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-end gap-4 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                Download
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                Upload
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Anomaly
              </span>
            </div>

            <div className="mt-4">
              {summary?.throughput_series?.length > 0 ? (
                <BandwidthAreaChart
                  points={summary.throughput_series}
                  threshold={thresholdEstimate}
                  height={250}
                />
              ) : (
                <div className="flex h-[250px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0D1015]/60 text-center">
                  <Activity className="h-6 w-6 text-slate-600" />
                  <p className="mt-2 text-xs text-slate-400">
                    Belum ada data simulasi trafik untuk ditampilkan
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-slate-500">
            <span>
              Dataset:{" "}
              <span className="font-mono text-slate-300">
                {summary?.active_dataset?.filename || "-"}
              </span>
            </span>
            <span className="font-mono">
              Anomaly threshold: Z-score &gt; {kpi?.z_score_threshold ?? 2.5}
            </span>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#12161E] border border-white/[0.06] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium text-white">
                Live anomaly feed
              </h2>
              <span className="rounded-lg border border-rose-500/30 bg-rose-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-rose-400 tabular-nums">
                {kpi?.anomalies_24h ?? 0} active
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {anomalies.length === 0 ? (
                <div className="rounded-xl border border-white/[0.06] bg-[#0D1015]/60 p-6 text-center">
                  <p className="text-xs text-slate-400">
                    Tidak ada anomali terdeteksi pada ambang batas saat ini.
                  </p>
                </div>
              ) : (
                anomalies.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-white/[0.06] bg-[#0D1015]/75 p-3.5 transition hover:border-white/15"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            item.z_score >= 3 ? "bg-rose-500" : "bg-amber-400"
                          }`}
                        />
                        <p className="truncate text-xs font-semibold text-white">
                          {item.device_name}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-slate-500">
                        {formatTimeShort(item.detected_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {ANOMALY_TYPE_LABELS[item.anomaly_type] || item.anomaly_type} ·{" "}
                      <span className="font-mono text-slate-300">
                        Z {item.z_score.toFixed(2)}
                      </span>
                    </p>
                    <div className="mt-2.5 flex items-center justify-between">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          item.z_score >= 3
                            ? "border-rose-500/25 bg-rose-500/10 text-rose-400"
                            : "border-amber-500/25 bg-amber-500/10 text-amber-400"
                        }`}
                      >
                        {item.z_score >= 3 ? "Critical" : "Warning"}
                      </span>
                      {item.is_converted_to_incident ? (
                        <Link
                          href="/incidents"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:underline"
                        >
                          Ticket created
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCreateIncidentFromAnomaly(item.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-400 hover:text-blue-300"
                        >
                          Create incident
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <Link
            href="/analytics"
            className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs font-medium text-slate-300 hover:text-white"
          >
            <span>View all anomalies</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {isAdmin && (
        <div className="glass-glow-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-md">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-teal-300">
              Quick Anomaly Threshold Simulator
            </p>
            <h3 className="mt-1 text-sm font-semibold text-white">
              Uji Sensitivitas Ambang Z-Score Secara Langsung
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Geser ambang batas Z-Score (1.5 – 4.0) untuk menjalankan ulang deteksi anomali pada dataset aktif.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="1.5"
                max="4.0"
                step="0.1"
                value={zScoreSlider}
                onChange={(e) => setZScoreSlider(Number(e.target.value))}
                className="w-40 accent-blue-500 cursor-pointer"
              />
              <span className="rounded-lg border border-blue-500/30 bg-blue-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-blue-300 tabular-nums">
                Z &gt; {Number(zScoreSlider).toFixed(1)}
              </span>
            </div>
            <button
              type="button"
              disabled={runningDetect}
              onClick={handleQuickDetect}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#090B0E] shadow-lg transition hover:bg-slate-200 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {runningDetect ? "Menjalankan..." : "Jalankan Ulang Deteksi"}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-[#12161E] border border-white/[0.06] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-medium text-white">Device health</h2>
            <span className="rounded-md bg-[#1B212C] px-2 py-0.5 text-[11px] font-semibold text-slate-300 tabular-nums">
              {devices.length}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-white/[0.08] bg-[#0D1015] px-3 py-1.5 text-xs text-slate-300 focus:border-blue-500/50 focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="AKTIF">Online</option>
              <option value="PERINGATAN">Warning</option>
              <option value="TERPUTUS">Offline</option>
            </select>
            <Link
              href="/devices"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              View devices
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.05] text-[11px] font-medium uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Device name</th>
                <th className="px-5 py-3">IP address</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Throughput</th>
                <th className="px-5 py-3">Packet loss</th>
                <th className="px-5 py-3 text-right">Last seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {devices.slice(0, 6).map((dev) => (
                <tr
                  key={dev.id}
                  className="transition hover:bg-white/[0.02]"
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1B212C] border border-white/[0.06] text-slate-300">
                        <DeviceTypeIcon type={dev.device_type} />
                      </div>
                      <div>
                        <p className="font-medium text-white">{dev.name}</p>
                        <p className="text-[11px] text-slate-500">{dev.location}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                    {dev.ip_address}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-400">
                    {DEVICE_TYPE_LABELS[dev.device_type] || dev.device_type}
                  </td>
                  <td className="px-5 py-3.5">
                    <DeviceStatusBadge status={dev.status} />
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-200 tabular-nums">
                    {formatMbps(dev.current_bandwidth_mbps)} Mbps
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                    <span
                      className={
                        dev.packet_loss_pct >= 5
                          ? "text-rose-400"
                          : dev.packet_loss_pct > 0.5
                            ? "text-amber-400"
                            : "text-slate-400"
                      }
                    >
                      {dev.packet_loss_pct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right text-xs text-slate-500">
                    {formatRelativeTime(dev.last_updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
