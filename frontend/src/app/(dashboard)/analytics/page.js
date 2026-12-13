"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Play,
  Plus,
  RotateCcw,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { BandwidthAreaChart } from "@/components/charts/BandwidthAreaChart";
import { SkeletonBlock } from "@/components/common/StatusBadges";
import { useWorkspace } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { apiDownload, apiRequest } from "@/lib/api";
import {
  ANOMALY_TYPE_LABELS,
  formatBytes,
  formatDateTime,
  formatTimeShort,
} from "@/lib/format";

export default function AnalyticsPage() {
  const { cluster, refreshKey, triggerRefresh } = useWorkspace();
  const { isAdmin } = useAuth();

  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [timeRange, setTimeRange] = useState("ALL");
  const [series, setSeries] = useState(null);
  const [anomalies, setAnomalies] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showDownload, setShowDownload] = useState(true);
  const [showUpload, setShowUpload] = useState(true);
  const [showThreshold, setShowThreshold] = useState(true);
  const [showAnomalies, setShowAnomalies] = useState(true);

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [zScoreInput, setZScoreInput] = useState(2.5);
  const [detecting, setDetecting] = useState(false);
  const fileInputRef = useRef(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const bwParams = new URLSearchParams({ range: timeRange });
      const anmParams = new URLSearchParams();
      if (selectedDeviceId) {
        bwParams.set("device_id", selectedDeviceId);
        anmParams.set("device_id", selectedDeviceId);
      }

      const [devRes, bwRes, anmRes] = await Promise.all([
        apiRequest("/devices"),
        apiRequest(`/analytics/bandwidth?${bwParams.toString()}`),
        apiRequest(`/analytics/anomalies?${anmParams.toString()}`),
      ]);
      setDevices(devRes.items || []);
      setSeries(bwRes);
      setZScoreInput(bwRes.z_score_threshold || 2.5);
      setAnomalies(anmRes || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedDeviceId, timeRange]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics, refreshKey]);

  const handleDownloadTemplate = async () => {
    try {
      await apiDownload("/analytics/template", "template_simulasi_netguard.csv");
      toast.success("Template CSV berhasil diunduh");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error("Pilih file CSV terlebih dahulu");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("cluster_name", cluster || "Lab-Net-UNHAS");
      const res = await apiRequest("/analytics/upload", {
        method: "POST",
        body: formData,
      });
      toast.success(res.message);
      setFile(null);
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleRerunDetect = async () => {
    setDetecting(true);
    try {
      const res = await apiRequest("/analytics/detect", {
        method: "POST",
        body: JSON.stringify({
          z_score_threshold: Number(zScoreInput),
          device_id: selectedDeviceId ? Number(selectedDeviceId) : null,
          save_threshold: true,
        }),
      });
      toast.success(res.message);
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDetecting(false);
    }
  };

  const handleCreateIncident = async (anomalyId) => {
    try {
      const ticket = await apiRequest(
        `/analytics/anomalies/${anomalyId}/create-incident`,
        { method: "POST" }
      );
      toast.success(`Tiket gangguan ${ticket.ticket_code} berhasil dibuat`);
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const dataset = series?.dataset;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Simulations & anomalies
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Turn simulated traffic into actionable network insights.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#12161E] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
        >
          <Download className="h-3.5 w-3.5" />
          Download CSV template
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-surface rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Upload simulation dataset
              </h2>
              <span className="rounded-lg border border-blue-500/30 bg-blue-500/12 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-blue-400">
                .CSV
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                onClick={() => isAdmin && fileInputRef.current?.click()}
                className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#0D1015]/80 p-5 text-center transition ${
                  isAdmin ? "cursor-pointer hover:border-blue-500/40" : "opacity-60"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
                  {file ? (
                    <FileSpreadsheet className="h-5 w-5" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                </div>
                {file ? (
                  <>
                    <p className="mt-2.5 text-xs font-medium text-white truncate max-w-full">
                      {file.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-emerald-400">
                      {formatBytes(file.size)} · Ready to upload
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-2.5 text-xs text-slate-300">
                      Drop CSV here or{" "}
                      <span className="text-blue-400 font-medium">browse files</span>
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">Max 10 MB</p>
                  </>
                )}
              </div>

              <div className="flex flex-col justify-between space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400">
                    Filter target device
                  </label>
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => setSelectedDeviceId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2.5 text-xs text-white focus:border-blue-500/50 focus:outline-none"
                  >
                    <option value="">All Registered Devices</option>
                    {devices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.ip_address})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Expected CSV Columns
                  </p>
                  <p className="mt-1 font-mono text-[11px] leading-relaxed text-slate-400">
                    timestamp, device_ip, download_mbps, upload_mbps, latency_ms, packet_loss_pct
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
            <span className="text-[11px] text-slate-500">
              {isAdmin
                ? "Z-score anomaly engine berjalan otomatis setelah unggah."
                : "Hanya ADMIN yang dapat mengunggah dataset simulasi."}
            </span>
            {isAdmin && (
              <button
                type="button"
                disabled={!file || uploading}
                onClick={handleUpload}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2 text-xs font-semibold text-[#090B0E] shadow-lg transition hover:bg-slate-200 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {uploading ? "Memproses..." : "Upload & Run Detection"}
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 glass-surface rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Latest simulation run
              </h2>
              {dataset && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  Completed
                </span>
              )}
            </div>
            <p className="mt-1.5 font-mono text-xs text-slate-400 truncate">
              {dataset ? dataset.filename : "Belum ada dataset simulasi aktif"}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <p className="text-[11px] text-slate-500">Records processed</p>
                <p className="mt-1 text-2xl font-semibold text-white tabular-nums">
                  {dataset ? dataset.row_count.toLocaleString("en-US") : "0"}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Anomalies flagged</p>
                <p className="mt-1 text-2xl font-semibold text-rose-400 tabular-nums">
                  {String(anomalies.length).padStart(2, "0")}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#0D1015] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Detection threshold</span>
                <span className="font-mono text-xs font-semibold text-blue-400">
                  Z-score &gt; {Number(zScoreInput).toFixed(1)}
                </span>
              </div>
              {isAdmin && (
                <div className="mt-2.5 flex items-center gap-3">
                  <input
                    type="range"
                    min="1.5"
                    max="4.0"
                    step="0.1"
                    value={zScoreInput}
                    onChange={(e) => setZScoreInput(Number(e.target.value))}
                    className="flex-1 accent-blue-500 cursor-pointer"
                  />
                  <button
                    type="button"
                    disabled={detecting || !dataset}
                    onClick={handleRerunDetect}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {detecting ? "..." : "Re-run"}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px] text-slate-500">
            <span>{dataset ? formatDateTime(dataset.uploaded_at) : "-"}</span>
            <span className="font-mono">
              Mean: {series?.mean_mbps ?? 0} Mbps
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-[#12161E] border border-white/[0.06] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-medium text-white">
              Bandwidth & anomaly analysis
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Ambang normal (Mean + {series?.z_score_threshold ?? 2.5}σ):{" "}
              <span className="font-mono text-amber-400">
                {series?.normal_threshold_mbps ?? 0} Mbps
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showDownload}
                  onChange={(e) => setShowDownload(e.target.checked)}
                  className="accent-blue-500"
                />
                Download
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showUpload}
                  onChange={(e) => setShowUpload(e.target.checked)}
                  className="accent-cyan-500"
                />
                Upload
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showThreshold}
                  onChange={(e) => setShowThreshold(e.target.checked)}
                  className="accent-amber-500"
                />
                Threshold
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAnomalies}
                  onChange={(e) => setShowAnomalies(e.target.checked)}
                  className="accent-rose-500"
                />
                Anomalies
              </label>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-[#0D1015] p-1 border border-white/[0.06]">
              {["1H", "24H", "7D", "ALL"].map((rng) => (
                <button
                  key={rng}
                  type="button"
                  onClick={() => setTimeRange(rng)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    timeRange === rng
                      ? "bg-[#1B212C] text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {rng}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5">
          {loading && !series ? (
            <SkeletonBlock className="h-[340px]" />
          ) : series?.points?.length > 0 ? (
            <BandwidthAreaChart
              points={series.points}
              threshold={series.normal_threshold_mbps}
              showDownload={showDownload}
              showUpload={showUpload}
              showThreshold={showThreshold}
              showAnomalies={showAnomalies}
              height={340}
            />
          ) : (
            <div className="flex h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0D1015]/60">
              <Activity className="h-7 w-7 text-slate-600" />
              <p className="mt-2 text-sm text-slate-400">
                Belum ada data trafik simulasi
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-[#12161E] border border-white/[0.06] overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-medium text-white">
              Detected anomalies
            </h2>
            <span className="rounded-md border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-400 tabular-nums">
              {String(anomalies.length).padStart(2, "0")}
            </span>
          </div>
        </div>

        {anomalies.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Tidak ada anomali yang terdeteksi pada filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.05] text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">ID / Timestamp</th>
                  <th className="px-5 py-3">Device</th>
                  <th className="px-5 py-3">Anomaly type</th>
                  <th className="px-5 py-3">Z-Score</th>
                  <th className="px-5 py-3">Observed / Threshold</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {anomalies.map((item) => (
                  <tr key={item.id} className="transition hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-semibold text-slate-200">
                        {item.code}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {formatTimeShort(item.detected_at)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-white">{item.device_name}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {item.device_ip}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                        {ANOMALY_TYPE_LABELS[item.anomaly_type] || item.anomaly_type}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-md border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-400 tabular-nums">
                        {item.z_score.toFixed(2)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                      <span className="text-white">{item.observed_value}</span>
                      <span className="text-slate-500"> / {item.threshold_value}</span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {item.is_converted_to_incident ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Ticket Created
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCreateIncident(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-300 transition hover:bg-blue-500/25"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Create Incident Ticket
                        </button>
                      )}
                    </td>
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
