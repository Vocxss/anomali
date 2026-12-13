"use client";

import { useEffect, useState } from "react";
import { Check, Plus, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";

const INITIAL_FORM = {
  name: "",
  device_type: "ROUTER",
  ip_address: "",
  max_bandwidth_mbps: "1000",
  location: "",
  cluster_name: "Lab-Net-UNHAS",
  status: "AKTIF",
};

export function DeviceDrawer({ open, device, onClose, onSaved }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(device);

  useEffect(() => {
    if (device) {
      setForm({
        name: device.name || "",
        device_type: device.device_type || "ROUTER",
        ip_address: device.ip_address || "",
        max_bandwidth_mbps: String(device.max_bandwidth_mbps ?? 1000),
        location: device.location || "",
        cluster_name: device.cluster_name || "Lab-Net-UNHAS",
        status: device.status || "AKTIF",
      });
    } else {
      setForm(INITIAL_FORM);
    }
  }, [device, open]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        device_type: form.device_type,
        ip_address: form.ip_address.trim(),
        max_bandwidth_mbps: Number(form.max_bandwidth_mbps),
        location: form.location.trim(),
        cluster_name: form.cluster_name.trim() || "Lab-Net-UNHAS",
        status: form.status,
      };
      if (isEdit) {
        await apiRequest(`/devices/${device.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success(`Perangkat ${payload.name} berhasil diperbarui`);
      } else {
        await apiRequest("/devices", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Perangkat ${payload.name} berhasil didaftarkan`);
      }
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs">
      <div className="flex-1" onClick={onClose} />
      <div className="flex h-full w-full max-w-[460px] flex-col border-l border-white/10 bg-[#0D1117]/95 backdrop-blur-xl shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/[0.06] px-6 py-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-400">
              Device Management
            </p>
            <h2 className="mt-1 text-xl font-semibold text-white">
              {isEdit ? "Edit device" : "Register device"}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {isEdit
                ? `Update ${device.name} in the workspace.`
                : "Add a network device to the monitoring workspace."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col justify-between overflow-y-auto px-6 py-5"
        >
          <div className="space-y-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Device Details
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Device name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Core-Router-03"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#12161E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Device type *
                </label>
                <select
                  value={form.device_type}
                  onChange={(e) =>
                    setForm({ ...form, device_type: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#12161E] px-3 py-2.5 text-sm text-white focus:border-blue-500/60 focus:outline-none"
                >
                  <option value="ROUTER">Router</option>
                  <option value="SWITCH">Switch</option>
                  <option value="SERVER">Server</option>
                  <option value="ACCESS_POINT">Access Point</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Status *
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#12161E] px-3 py-2.5 text-sm text-white focus:border-blue-500/60 focus:outline-none"
                >
                  <option value="AKTIF">Online (AKTIF)</option>
                  <option value="PERINGATAN">Warning (PERINGATAN)</option>
                  <option value="TERPUTUS">Offline (TERPUTUS)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                IP address *
              </label>
              <input
                type="text"
                required
                value={form.ip_address}
                onChange={(e) =>
                  setForm({ ...form, ip_address: e.target.value })
                }
                placeholder="e.g. 10.10.1.3"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#12161E] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-600 focus:border-blue-500/60 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Use a unique synthetic IPv4 or IPv6 address in this workspace.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Max bandwidth (Mbps) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={form.max_bandwidth_mbps}
                  onChange={(e) =>
                    setForm({ ...form, max_bandwidth_mbps: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#12161E] px-3.5 py-2.5 font-mono text-sm text-white focus:border-blue-500/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Cluster
                </label>
                <input
                  type="text"
                  value={form.cluster_name}
                  onChange={(e) =>
                    setForm({ ...form, cluster_name: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#12161E] px-3.5 py-2.5 text-sm text-white focus:border-blue-500/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Location *
              </label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Data center · Rack A3"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#12161E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/60 focus:outline-none"
              />
            </div>

            <div className="rounded-2xl border border-teal-500/20 bg-teal-500/[0.06] p-3.5 flex items-start gap-3">
              <ShieldCheck className="h-4 w-4 shrink-0 text-teal-400 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-teal-200">
                  {isEdit
                    ? "Your monitoring history stays intact"
                    : "Ready for continuous monitoring"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {isEdit
                    ? "Changes apply to this device configuration only."
                    : "Health and simulated traffic metrics update automatically."}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-white/[0.06] pt-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-white/10 bg-[#1B212C] py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-[1.5] inline-flex items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-sm font-semibold text-[#090B0E] shadow-lg transition hover:bg-slate-200 disabled:opacity-50"
              >
                {isEdit ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {submitting
                  ? "Menyimpan..."
                  : isEdit
                    ? "Save changes"
                    : "Register device"}
              </button>
            </div>
            <p className="mt-2.5 text-[11px] text-slate-500">
              Required fields are marked with *
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
