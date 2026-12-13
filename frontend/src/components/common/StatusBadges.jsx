"use client";

import {
  HardDrive,
  Network,
  Router,
  Server,
  Wifi,
} from "lucide-react";

export function DeviceTypeIcon({ type, className = "h-4 w-4" }) {
  switch (type) {
    case "ROUTER":
      return <Router className={className} />;
    case "SWITCH":
      return <Network className={className} />;
    case "SERVER":
      return <Server className={className} />;
    case "ACCESS_POINT":
      return <Wifi className={className} />;
    default:
      return <HardDrive className={className} />;
  }
}

export function DeviceStatusBadge({ status }) {
  const config = {
    AKTIF: {
      label: "Online",
      bg: "bg-emerald-500/12 border-emerald-500/25 text-emerald-400",
      dot: "bg-emerald-400",
    },
    PERINGATAN: {
      label: "Warning",
      bg: "bg-amber-500/12 border-amber-500/25 text-amber-400",
      dot: "bg-amber-400",
    },
    TERPUTUS: {
      label: "Offline",
      bg: "bg-rose-500/12 border-rose-500/25 text-rose-400",
      dot: "bg-rose-400",
    },
  };
  const style = config[status] || config.AKTIF;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${style.bg}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const config = {
    KRITIS: {
      label: "Critical",
      bg: "bg-rose-500/12 border-rose-500/25 text-rose-400",
      dot: "bg-rose-400",
    },
    SEDANG: {
      label: "Medium",
      bg: "bg-amber-500/12 border-amber-500/25 text-amber-400",
      dot: "bg-amber-400",
    },
    RENDAH: {
      label: "Low",
      bg: "bg-blue-500/12 border-blue-500/25 text-blue-400",
      dot: "bg-blue-400",
    },
  };
  const style = config[severity] || config.SEDANG;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.bg}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function IncidentStatusBadge({ status }) {
  const config = {
    TERBUKA: {
      label: "Open",
      bg: "bg-rose-500/12 border-rose-500/25 text-rose-400",
      dot: "bg-rose-400",
    },
    DALAM_PENANGANAN: {
      label: "In Progress",
      bg: "bg-amber-500/12 border-amber-500/25 text-amber-400",
      dot: "bg-amber-400",
    },
    SELESAI: {
      label: "Resolved",
      bg: "bg-emerald-500/12 border-emerald-500/25 text-emerald-400",
      dot: "bg-emerald-400",
    },
  };
  const style = config[status] || config.TERBUKA;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.bg}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function SkeletonBlock({ className = "h-24 w-full" }) {
  return (
    <div
      className={`animate-pulse rounded-2xl bg-[#1B212C]/70 border border-white/[0.04] ${className}`}
    />
  );
}
