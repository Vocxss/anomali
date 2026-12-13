"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Columns3,
  Download,
  Plus,
  Search,
  Table as TableIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  IncidentStatusBadge,
  SeverityBadge,
  SkeletonBlock,
} from "@/components/common/StatusBadges";
import { useWorkspace } from "@/components/layout/AppShell";
import { apiDownload, apiRequest } from "@/lib/api";
import { formatDateTime, INCIDENT_STATUS_LABELS } from "@/lib/format";

export default function IncidentsPage() {
  const { refreshKey, triggerRefresh } = useWorkspace();

  const [data, setData] = useState(null);
  const [devices, setDevices] = useState([]);
  const [statusTab, setStatusTab] = useState("");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    device_id: "",
    title: "",
    description: "",
    severity: "SEDANG",
  });
  const [creating, setCreating] = useState(false);

  const [detailIncident, setDetailIncident] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [nextStatus, setNextStatus] = useState("TERBUKA");
  const [updatingDetail, setUpdatingDetail] = useState(false);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusTab) params.set("status", statusTab);
      if (search.trim()) params.set("search", search.trim());
      const [incRes, devRes] = await Promise.all([
        apiRequest(`/incidents?${params.toString()}`),
        apiRequest("/devices"),
      ]);
      setData(incRes);
      setDevices(devRes.items || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusTab, search]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents, refreshKey]);

  const openIncidentDetail = async (id) => {
    try {
      const detail = await apiRequest(`/incidents/${id}`);
      setDetailIncident(detail);
      setResolutionNotes(detail.resolution_notes || "");
      setNextStatus(detail.status);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleQuickStatus = async (incidentId, targetStatus) => {
    try {
      await apiRequest(`/incidents/${incidentId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: targetStatus }),
      });
      toast.success(`Status tiket diubah ke ${INCIDENT_STATUS_LABELS[targetStatus]}`);
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.device_id) {
      toast.error("Pilih perangkat terdampak");
      return;
    }
    setCreating(true);
    try {
      const created = await apiRequest("/incidents", {
        method: "POST",
        body: JSON.stringify({
          ...createForm,
          device_id: Number(createForm.device_id),
        }),
      });
      toast.success(`Tiket ${created.ticket_code} berhasil dicatat`);
      setCreateOpen(false);
      setCreateForm({
        device_id: "",
        title: "",
        description: "",
        severity: "SEDANG",
      });
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleSaveDetail = async (e) => {
    e.preventDefault();
    if (!detailIncident) return;
    setUpdatingDetail(true);
    try {
      await apiRequest(`/incidents/${detailIncident.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          resolution_notes: resolutionNotes,
        }),
      });
      toast.success(`Tiket ${detailIncident.ticket_code} berhasil diperbarui`);
      setDetailIncident(null);
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingDetail(false);
    }
  };

  const handleExport = async (type) => {
    try {
      await apiDownload(
        `/reports/export/${type}`,
        `netguard_incidents_report.${type}`
      );
      toast.success(`Laporan ${type.toUpperCase()} berhasil diunduh`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const items = data?.items || [];
  const counts = data?.counts || {
    terbuka: 0,
    dalam_penanganan: 0,
    selesai_bulan_ini: 0,
  };
  const activeCount = counts.terbuka + counts.dalam_penanganan;

  const kanbanColumns = [
    {
      key: "TERBUKA",
      title: "Terbuka",
      accent: "border-rose-500/30 text-rose-400",
    },
    {
      key: "DALAM_PENANGANAN",
      title: "Dalam Penanganan",
      accent: "border-amber-500/30 text-amber-400",
    },
    {
      key: "SELESAI",
      title: "Selesai",
      accent: "border-emerald-500/30 text-emerald-400",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Incidents & fault management
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Coordinate your response and track network fault resolution.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-400 tabular-nums">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          {activeCount} active incidents
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#12161E] border border-white/[0.06] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "", label: "All", count: items.length },
            { key: "TERBUKA", label: "Open", count: counts.terbuka },
            {
              key: "DALAM_PENANGANAN",
              label: "In Progress",
              count: counts.dalam_penanganan,
            },
            {
              key: "SELESAI",
              label: "Resolved",
              count: counts.selesai_bulan_ini,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                statusTab === tab.key
                  ? "bg-[#1B212C] text-white border border-white/10"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {tab.label}
              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] tabular-nums">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl bg-[#0D1015] p-1 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
                viewMode === "table"
                  ? "bg-[#1B212C] text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
                viewMode === "kanban"
                  ? "bg-[#1B212C] text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Kanban
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleExport("csv")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport("pdf")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#090B0E] shadow-lg transition hover:bg-slate-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Incident
          </button>
        </div>
      </div>

      {viewMode === "table" ? (
        <div className="rounded-2xl bg-[#12161E] border border-white/[0.06] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
            <h2 className="text-base font-medium text-white">Incident queue</h2>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search incident ID or issue..."
                className="w-full rounded-xl border border-white/[0.08] bg-[#0D1015] py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none"
              />
            </div>
          </div>

          {loading && !data ? (
            <div className="p-5 space-y-3">
              <SkeletonBlock className="h-14" />
              <SkeletonBlock className="h-14" />
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500">
              Belum ada tiket gangguan untuk filter ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.05] text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Incident ID</th>
                    <th className="px-5 py-3">Device / Issue</th>
                    <th className="px-5 py-3">Severity</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Reported by</th>
                    <th className="px-5 py-3">Updated</th>
                    <th className="px-5 py-3 text-right">Quick update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {items.map((inc) => (
                    <tr key={inc.id} className="transition hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-300">
                        {inc.ticket_code}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-white">{inc.device_name}</p>
                        <p className="text-xs text-slate-400">{inc.title}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td className="px-5 py-3.5">
                        <IncidentStatusBadge status={inc.status} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-400">
                        {inc.reported_by_name || "-"}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500">
                        {formatDateTime(inc.updated_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {inc.status === "TERBUKA" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickStatus(inc.id, "DALAM_PENANGANAN")
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/25"
                            >
                              Mark In Progress
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                          {inc.status === "DALAM_PENANGANAN" && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(inc.id, "SELESAI")}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Resolve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openIncidentDetail(inc.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1B212C] px-2.5 py-1.5 text-xs text-slate-300 hover:text-white"
                          >
                            Details
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {kanbanColumns.map((col) => {
            const colItems = items.filter((item) => item.status === col.key);
            return (
              <div
                key={col.key}
                className="rounded-2xl bg-[#12161E] border border-white/[0.06] p-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                  <span className={`text-xs font-semibold uppercase tracking-wider ${col.accent}`}>
                    {col.title}
                  </span>
                  <span className="rounded-md bg-[#1B212C] px-2 py-0.5 text-[11px] font-semibold text-slate-300 tabular-nums">
                    {colItems.length}
                  </span>
                </div>
                <div className="mt-3 space-y-3">
                  {colItems.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-600">
                      Tidak ada tiket
                    </p>
                  ) : (
                    colItems.map((inc) => (
                      <div
                        key={inc.id}
                        onClick={() => openIncidentDetail(inc.id)}
                        className="glass-surface rounded-xl p-3.5 cursor-pointer transition hover:border-white/20"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-slate-400">
                            {inc.ticket_code}
                          </span>
                          <SeverityBadge severity={inc.severity} />
                        </div>
                        <p className="mt-2 text-xs font-semibold text-white">
                          {inc.title}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">
                          {inc.description}
                        </p>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                          <span>{inc.device_name}</span>
                          <span>{inc.reported_by_name || "-"}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#12161E] border border-white/10 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-400">
                  Incident Management
                </p>
                <h3 className="mt-1 text-lg font-semibold text-white">
                  Catat Gangguan Baru
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Perangkat Terdampak *
                  </label>
                  <select
                    required
                    value={createForm.device_id}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, device_id: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2.5 text-xs text-white focus:border-blue-500/60 focus:outline-none"
                  >
                    <option value="">Pilih perangkat</option>
                    {devices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.ip_address})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Tingkat Keparahan *
                  </label>
                  <select
                    value={createForm.severity}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, severity: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3 py-2.5 text-xs text-white focus:border-blue-500/60 focus:outline-none"
                  >
                    <option value="KRITIS">Kritis</option>
                    <option value="SEDANG">Sedang</option>
                    <option value="RENDAH">Rendah</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Judul Gangguan *
                </label>
                <input
                  type="text"
                  required
                  value={createForm.title}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, title: e.target.value })
                  }
                  placeholder="Contoh: Lonjakan trafik pada Core-Router-01"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Deskripsi Gejala *
                </label>
                <textarea
                  rows={4}
                  required
                  value={createForm.description}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, description: e.target.value })
                  }
                  placeholder="Jelaskan gejala gangguan, waktu mulai, dan dampak yang teramati..."
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0D1015] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/60 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-white/10 bg-[#1B212C] px-4 py-2 text-xs font-medium text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-white px-5 py-2 text-xs font-semibold text-[#090B0E] hover:bg-slate-200 disabled:opacity-50"
                >
                  {creating ? "Menyimpan..." : "Simpan Tiket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailIncident && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs">
          <div className="flex-1" onClick={() => setDetailIncident(null)} />
          <div className="flex h-full w-full max-w-[460px] flex-col border-l border-white/10 bg-[#0D1117]/95 backdrop-blur-xl shadow-2xl">
            <div className="flex items-start justify-between border-b border-white/[0.06] px-6 py-5">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-400">
                  {detailIncident.ticket_code}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-white">
                  {detailIncident.title}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {detailIncident.device_name} ·{" "}
                  <span className="font-mono">{detailIncident.device_ip}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailIncident(null)}
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveDetail}
              className="flex flex-1 flex-col justify-between overflow-y-auto px-6 py-5"
            >
              <div className="space-y-5">
                <div className="flex items-center gap-2">
                  <SeverityBadge severity={detailIncident.severity} />
                  <IncidentStatusBadge status={detailIncident.status} />
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-[#12161E] p-4 text-xs leading-relaxed text-slate-300">
                  {detailIncident.description}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Ubah Status Penanganan
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#12161E] px-3.5 py-2.5 text-sm text-white focus:border-blue-500/60 focus:outline-none"
                  >
                    <option value="TERBUKA">Terbuka (Open)</option>
                    <option value="DALAM_PENANGANAN">
                      Dalam Penanganan (In Progress)
                    </option>
                    <option value="SELESAI">Selesai (Resolved)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Catatan Tindakan Perbaikan (Resolution Notes)
                  </label>
                  <textarea
                    rows={3}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Tuliskan langkah mitigasi atau akar masalah..."
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#12161E] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-600 focus:border-blue-500/60 focus:outline-none"
                  />
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Riwayat Perubahan Status
                  </p>
                  <div className="mt-2.5 space-y-2.5">
                    {detailIncident.histories?.map((h) => (
                      <div
                        key={h.id}
                        className="rounded-xl border border-white/[0.05] bg-[#12161E]/70 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-white">
                            {h.from_status
                              ? `${INCIDENT_STATUS_LABELS[h.from_status]} → ${INCIDENT_STATUS_LABELS[h.to_status]}`
                              : INCIDENT_STATUS_LABELS[h.to_status]}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {formatDateTime(h.changed_at)}
                          </span>
                        </div>
                        {h.note && (
                          <p className="mt-1 text-[11px] text-slate-400">{h.note}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3 border-t border-white/[0.06] pt-4">
                <button
                  type="button"
                  onClick={() => setDetailIncident(null)}
                  className="flex-1 rounded-xl border border-white/10 bg-[#1B212C] py-2.5 text-xs font-medium text-slate-300"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={updatingDetail}
                  className="flex-[1.5] rounded-xl bg-white py-2.5 text-xs font-semibold text-[#090B0E] hover:bg-slate-200 disabled:opacity-50"
                >
                  {updatingDetail ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
