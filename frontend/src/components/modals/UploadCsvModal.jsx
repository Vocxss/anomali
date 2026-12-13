"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Play, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { apiDownload, apiRequest } from "@/lib/api";

export function UploadCsvModal({ open, onClose, onUploaded, clusterName }) {
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  if (!open) return null;

  const handleSelectFile = (picked) => {
    if (!picked) return;
    if (!picked.name.toLowerCase().endsWith(".csv")) {
      toast.error("Berkas harus berformat .csv");
      return;
    }
    if (picked.size > 10 * 1024 * 1024) {
      toast.error("Ukuran berkas melebihi batas maksimal 10 MB");
      return;
    }
    setFile(picked);
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error("Pilih berkas CSV simulasi terlebih dahulu");
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("cluster_name", clusterName || "Lab-Net-UNHAS");
      const result = await apiRequest("/analytics/upload", {
        method: "POST",
        body: formData,
      });
      toast.success(result.message);
      setFile(null);
      onUploaded?.(result);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      await apiDownload("/analytics/template", "template_simulasi_netguard.csv");
      toast.success("Template CSV berhasil diunduh");
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl bg-[#12161E]/95 border border-white/10 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-cyan-400">
              Simulation Dataset
            </p>
            <h2 className="mt-1 text-xl font-semibold text-white">
              Upload Simulation CSV
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Unggah dataset trafik sintetis untuk analisis bandwidth dan deteksi anomali Z-Score otomatis.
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

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleSelectFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center transition-colors cursor-pointer ${
            dragging
              ? "border-blue-400 bg-blue-500/10"
              : "border-white/15 bg-[#0D1015]/80 hover:border-white/25"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => handleSelectFile(e.target.files?.[0])}
          />
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/25">
            {file ? <FileSpreadsheet className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
          </div>
          {file ? (
            <>
              <p className="mt-3 text-sm font-medium text-white">{file.name}</p>
              <p className="mt-1 text-xs text-emerald-400">
                {(file.size / 1024).toFixed(1)} KB · Siap diproses
              </p>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm text-slate-200">
                Seret file CSV ke sini atau <span className="text-blue-400 font-medium">pilih berkas</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">Format .csv · Maksimal 10 MB</p>
            </>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl bg-[#0D1015] border border-white/[0.06] px-4 py-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Expected CSV Columns
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-300">
              timestamp, device_ip, download_mbps, upload_mbps, latency_ms, packet_loss_pct
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="ml-3 shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1B212C] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" />
            Template
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-[#1B212C] px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!file || submitting}
            onClick={handleUpload}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#090B0E] shadow-lg transition hover:bg-slate-200 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {submitting ? "Memproses..." : "Upload & Run Detection"}
          </button>
        </div>
      </div>
    </div>
  );
}
