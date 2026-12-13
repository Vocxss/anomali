"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { PerformanceBarChart } from "@/components/charts/PerformanceBarChart";
import {
  DeviceStatusBadge,
  SkeletonBlock,
} from "@/components/common/StatusBadges";
import { useWorkspace } from "@/components/layout/AppShell";
import { apiDownload, apiRequest } from "@/lib/api";
import { DEVICE_TYPE_LABELS, formatDateTime, formatMbps } from "@/lib/format";

export default function ReportsPage() {
  const { refreshKey } = useWorkspace();

  const [report, setReport] = useState(null);
  const [reportType, setReportType] = useState("FULL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams({ report_type: reportType });
    if (startDate) params.set("start_date", new Date(startDate).toISOString());
    if (endDate) params.set("end_date", new Date(endDate).toISOString());
    return params.toString();
  }, [reportType, startDate, endDate]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/reports/preview?${buildQueryString()}`);
      setReport(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    loadReport();
  }, [loadReport, refreshKey]);

  const handleExport = async (format) => {
    try {
      await apiDownload(
        `/reports/export/${format}?${buildQueryString()}`,
        `netguard_report.${format}`
      );
      toast.success(`Laporan ${format.toUpperCase()} berhasil diunduh`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const stats = report?.stats;
  const rows = report?.device_rows || [];
  const resolutionPct =
    stats && stats.total_incidents > 0
      ? Math.round((stats.resolved_incidents / stats.total_incidents) * 100)
      : 100;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Performance reports
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Turn network performance and anomaly telemetry into clear, actionable operational reports.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleExport("csv")}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#12161E] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport("pdf")}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#090B0E] shadow-lg transition hover:bg-slate-200"
          >
            <FileText className="h-3.5 w-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      <div className="glass-surface rounded-2xl p-4 flex flex-wrap items-end gap-4">
        <div className="min-w-[200px] flex-1">
          <label className="block text-[11px] font-medium text-slate-400">
            Report type
          </label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white focus:border-blue-500/50 focus:outline-none"
          >
            <option value="FULL">Laporan Lengkap Operasional</option>
            <option value="BANDWIDTH">Ringkasan Performa Bandwidth</option>
            <option value="ANOMALY_INCIDENT">Rekapitulasi Anomali & Gangguan</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-400">
            Start date
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1.5 rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white focus:border-blue-500/50 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-400">
            End date
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1.5 rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs text-white focus:border-blue-500/50 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={loadReport}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B212C] px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Apply filter
        </button>
      </div>

      {loading && !report ? (
        <div className="space-y-4">
          <SkeletonBlock className="h-44" />
          <SkeletonBlock className="h-72" />
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-[#12161E] border border-white/[0.06] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-medium text-white">
                  Performance report preview
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Generated: {formatDateTime(report?.generated_at)} · {rows.length} devices
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleExport("pdf")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300"
              >
                <Download className="h-3.5 w-3.5" />
                Download full PDF
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-white/[0.06] bg-[#0D1015] p-4">
                  <p className="text-[11px] text-slate-400">Avg Download</p>
                  <p className="mt-2 text-2xl font-semibold text-emerald-400 tabular-nums">
                    {formatMbps(stats?.avg_download_mbps)}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">Mbps · Network avg</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-[#0D1015] p-4">
                  <p className="text-[11px] text-slate-400">Avg Upload</p>
                  <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
                    {formatMbps(stats?.avg_upload_mbps)}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">Mbps · Network avg</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-[#0D1015] p-4">
                  <p className="text-[11px] text-slate-400">Peak Utilization</p>
                  <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
                    {(stats?.peak_utilization_pct ?? 0).toFixed(1)}%
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">Max observed load</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-[#0D1015] p-4">
                  <p className="text-[11px] text-slate-400">Total Anomalies</p>
                  <p className="mt-2 text-2xl font-semibold text-rose-400 tabular-nums">
                    {String(stats?.total_anomalies ?? 0).padStart(2, "0")}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">Flagged events</p>
                </div>
              </div>

              <div className="lg:col-span-4 rounded-xl border border-white/[0.06] bg-[#0D1015] p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-300">
                    Incident resolution
                  </p>
                  <span className="text-xs font-semibold text-emerald-400 tabular-nums">
                    {resolutionPct}%
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-semibold text-white tabular-nums">
                    {stats?.resolved_incidents ?? 0} / {stats?.total_incidents ?? 0}
                  </span>
                  <span className="text-xs text-slate-500">resolved</span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#1B212C]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                    style={{ width: `${resolutionPct}%` }}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Average resolution time (MTTR)</span>
                  <span className="font-mono font-semibold text-white">
                    {stats?.mttr_hours ?? 0} jam
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#12161E] border border-white/[0.06] p-5">
            <h2 className="text-base font-medium text-white">
              Perbandingan rata-rata bandwidth antarperangkat
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Rata-rata trafik download & upload (Mbps) berdasarkan dataset simulasi aktif.
            </p>
            <div className="mt-4">
              <PerformanceBarChart rows={rows} height={280} />
            </div>
          </div>

          <div className="rounded-2xl bg-[#12161E] border border-white/[0.06] overflow-hidden">
            <div className="border-b border-white/[0.06] px-5 py-4">
              <h2 className="text-base font-medium text-white">
                Ringkasan kinerja perangkat
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.05] text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Device</th>
                    <th className="px-5 py-3">IP address</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Avg DL</th>
                    <th className="px-5 py-3 text-right">Avg UL</th>
                    <th className="px-5 py-3 text-right">Peak Util</th>
                    <th className="px-5 py-3 text-right">Anomalies</th>
                    <th className="px-5 py-3 text-right">Incidents</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {rows.map((r) => (
                    <tr key={r.device_id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-white">{r.device_name}</p>
                        <p className="text-[11px] text-slate-500">
                          {DEVICE_TYPE_LABELS[r.device_type] || r.device_type} · {r.location}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                        {r.ip_address}
                      </td>
                      <td className="px-5 py-3.5">
                        <DeviceStatusBadge status={r.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-200 tabular-nums">
                        {formatMbps(r.avg_download_mbps)} Mbps
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums">
                        {formatMbps(r.avg_upload_mbps)} Mbps
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-200 tabular-nums">
                        {r.peak_utilization_pct.toFixed(1)}%
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-rose-400 tabular-nums">
                        {r.anomaly_count}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-amber-400 tabular-nums">
                        {r.incident_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
