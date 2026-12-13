"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Server,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  DeviceStatusBadge,
  DeviceTypeIcon,
  SkeletonBlock,
} from "@/components/common/StatusBadges";
import { useWorkspace } from "@/components/layout/AppShell";
import { DeviceDrawer } from "@/components/modals/DeviceDrawer";
import { useAuth } from "@/components/providers/AuthProvider";
import { apiRequest } from "@/lib/api";
import { DEVICE_TYPE_LABELS } from "@/lib/format";

export default function DevicesPage() {
  const { cluster, refreshKey, triggerRefresh } = useWorkspace();
  const { isAdmin } = useAuth();

  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [deviceType, setDeviceType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadDevices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (deviceType) params.set("device_type", deviceType);
      if (statusFilter) params.set("status", statusFilter);
      if (cluster) params.set("cluster_name", cluster);
      const res = await apiRequest(`/devices?${params.toString()}`);
      setData(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, deviceType, statusFilter, cluster]);

  useEffect(() => {
    loadDevices();
  }, [loadDevices, refreshKey]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiRequest(`/devices/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success(res.message);
      setDeleteTarget(null);
      triggerRefresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setDeviceType("");
    setStatusFilter("");
  };

  const items = data?.items || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Network devices
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Register, manage, and monitor every device in your network.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setEditingDevice(null);
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-[#090B0E] shadow-lg transition hover:bg-slate-200"
          >
            <Plus className="h-4 w-4" />
            Register Device
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-surface rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
            Total devices
          </div>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold text-white tabular-nums">
              {String((data?.aktif_count ?? 0) + (data?.peringatan_count ?? 0) + (data?.terputus_count ?? 0)).padStart(2, "0")}
            </span>
            <span className="text-[11px] text-slate-500">In this workspace</span>
          </div>
        </div>
        <div className="glass-surface rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Online
          </div>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold text-white tabular-nums">
              {String(data?.aktif_count ?? 0).padStart(2, "0")}
            </span>
            <span className="text-[11px] text-slate-500">Reporting normally</span>
          </div>
        </div>
        <div className="glass-surface rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            Warning
          </div>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold text-white tabular-nums">
              {String(data?.peringatan_count ?? 0).padStart(2, "0")}
            </span>
            <span className="text-[11px] text-slate-500">Require attention</span>
          </div>
        </div>
        <div className="glass-surface rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
            Offline
          </div>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold text-white tabular-nums">
              {String(data?.terputus_count ?? 0).padStart(2, "0")}
            </span>
            <span className="text-[11px] text-slate-500">No recent heartbeat</span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-[#12161E] border border-white/[0.06] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] p-4">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by device name or IP address..."
                className="w-full rounded-xl border border-white/[0.08] bg-[#0D1015] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none"
              />
            </div>
            <select
              value={deviceType}
              onChange={(e) => setDeviceType(e.target.value)}
              className="rounded-xl border border-white/[0.08] bg-[#0D1015] px-3 py-2 text-xs text-slate-300 focus:border-blue-500/50 focus:outline-none"
            >
              <option value="">All types</option>
              <option value="ROUTER">Router</option>
              <option value="SWITCH">Switch</option>
              <option value="SERVER">Server</option>
              <option value="ACCESS_POINT">Access Point</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-white/[0.08] bg-[#0D1015] px-3 py-2 text-xs text-slate-300 focus:border-blue-500/50 focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="AKTIF">Online</option>
              <option value="PERINGATAN">Warning</option>
              <option value="TERPUTUS">Offline</option>
            </select>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 tabular-nums">
              {items.length} devices
            </span>
            <button
              type="button"
              onClick={loadDevices}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0D1015] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="p-5 space-y-3">
            <SkeletonBlock className="h-14" />
            <SkeletonBlock className="h-14" />
            <SkeletonBlock className="h-14" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1B212C] text-slate-500">
              <Server className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-white">
              Tidak ada perangkat yang cocok
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh inventaris.
            </p>
            {(search || deviceType || statusFilter) && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-xl border border-white/10 bg-[#1B212C] px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.05] text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Device name</th>
                  <th className="px-5 py-3">Device type</th>
                  <th className="px-5 py-3">IP address</th>
                  <th className="px-5 py-3">Max bandwidth</th>
                  <th className="px-5 py-3">Utilization</th>
                  <th className="px-5 py-3">Current status</th>
                  <th className="px-5 py-3">Latency / Loss</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {items.map((dev) => (
                  <tr key={dev.id} className="transition hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B212C] border border-white/[0.06] text-slate-300">
                          <DeviceTypeIcon type={dev.device_type} />
                        </div>
                        <div>
                          <p className="font-medium text-white">{dev.name}</p>
                          <p className="text-[11px] text-slate-500">{dev.location}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400">
                      {DEVICE_TYPE_LABELS[dev.device_type] || dev.device_type}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                      {dev.ip_address}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-200 tabular-nums">
                      {dev.max_bandwidth_mbps.toLocaleString("en-US")} Mbps
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="w-28">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-slate-300">
                            {dev.current_utilization_pct.toFixed(1)}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#1B212C]">
                          <div
                            className={`h-full rounded-full ${
                              dev.current_utilization_pct >= 85
                                ? "bg-rose-500"
                                : dev.current_utilization_pct >= 65
                                  ? "bg-amber-400"
                                  : "bg-emerald-400"
                            }`}
                            style={{
                              width: `${Math.min(dev.current_utilization_pct, 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <DeviceStatusBadge status={dev.status} />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                      <p className="text-slate-200">{dev.latency_ms.toFixed(1)} ms</p>
                      <p
                        className={`text-[11px] ${
                          dev.packet_loss_pct >= 5
                            ? "text-rose-400"
                            : dev.packet_loss_pct > 0.5
                              ? "text-amber-400"
                              : "text-slate-500"
                        }`}
                      >
                        {dev.packet_loss_pct.toFixed(1)}% loss
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/analytics?device_id=${dev.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 mr-1"
                        >
                          View metrics
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDevice(dev);
                                setDrawerOpen(true);
                              }}
                              className="rounded-lg border border-white/[0.08] bg-[#1B212C] p-1.5 text-slate-300 hover:border-white/20 hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(dev)}
                              className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DeviceDrawer
        open={drawerOpen}
        device={editingDevice}
        onClose={() => setDrawerOpen(false)}
        onSaved={() => triggerRefresh()}
      />

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#12161E] border border-white/10 p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-white">Hapus Perangkat?</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Menghapus <span className="font-semibold text-white">{deleteTarget.name}</span> (
              <span className="font-mono">{deleteTarget.ip_address}</span>) juga akan
              menghapus seluruh riwayat metrik trafik dan anomali terkait.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-white/10 bg-[#1B212C] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/10"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {deleting ? "Menghapus..." : "Hapus Perangkat"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
