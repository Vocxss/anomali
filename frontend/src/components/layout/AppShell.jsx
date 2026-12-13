"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCheck,
  ChevronDown,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Server,
  Shield,
  Sliders,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { UploadCsvModal } from "@/components/modals/UploadCsvModal";
import { apiRequest } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";

const WorkspaceContext = createContext(null);

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside AppShell");
  }
  return ctx;
}

const ROUTE_TITLES = {
  "/dashboard": "Overview",
  "/devices": "Devices",
  "/analytics": "Simulations & Anomalies",
  "/incidents": "Incidents",
  "/reports": "Reports",
  "/settings": "Settings",
};

export function AppShell({ children }) {
  const { user, loading, isAdmin, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [cluster, setCluster] = useState("");
  const [clusters, setClusters] = useState(["Lab-Net-UNHAS", "Core-Campus-Sim"]);
  const [activeDataset, setActiveDataset] = useState(null);
  const [deviceCount, setDeviceCount] = useState(0);
  const [openIncidentsCount, setOpenIncidentsCount] = useState(0);
  const [anomaliesCount, setAnomaliesCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  const fetchShellMeta = useCallback(async () => {
    if (!user) return;
    try {
      const [summary, notifRes] = await Promise.all([
        apiRequest("/dashboard/summary"),
        apiRequest("/notifications?limit=8"),
      ]);
      setActiveDataset(summary.active_dataset);
      setDeviceCount(summary.kpi.total_devices);
      setOpenIncidentsCount(summary.kpi.open_incidents);
      setAnomaliesCount(summary.kpi.anomalies_24h);
      if (summary.clusters?.length) {
        setClusters(summary.clusters);
      }
      setNotifications(notifRes.items || []);
      setUnreadCount(notifRes.unread_count || 0);
    } catch {}
  }, [user]);

  useEffect(() => {
    fetchShellMeta();
  }, [fetchShellMeta, refreshKey]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(res);
        setSearchOpen(true);
      } catch {}
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await apiRequest("/notifications/read-all", { method: "PATCH" });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast.success("Semua notifikasi ditandai dibaca");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleMarkOneRead = async (id) => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: "PATCH" });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {}
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090B0E]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-blue-500/30 border-t-blue-500" />
          <p className="text-xs text-slate-400">Memuat NetGuard Monitor...</p>
        </div>
      </div>
    );
  }

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/devices", label: "Devices", icon: Server },
    {
      href: "/analytics",
      label: "Simulations & Anomalies",
      icon: Activity,
      badge: anomaliesCount > 0 ? anomaliesCount : null,
      badgeTone: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    },
    {
      href: "/incidents",
      label: "Incidents",
      icon: AlertTriangle,
      badge: openIncidentsCount > 0 ? openIncidentsCount : null,
      badgeTone: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    },
    { href: "/reports", label: "Reports", icon: FileBarChart2 },
  ];

  const pageLabel = ROUTE_TITLES[pathname] || "Overview";

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0D1015] border-r border-white/[0.06]">
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/[0.06]">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400/20 to-blue-500/20 border border-teal-400/30 text-teal-300 shadow-[0_0_18px_rgba(20,184,166,0.28)]">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold leading-none tracking-tight text-white">
              NetGuard
            </p>
            <p className="mt-0.5 text-[10px] font-medium tracking-[0.18em] text-slate-500">
              MONITOR
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 pt-4">
        <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500">
          Workspace
        </p>
        <div className="relative mt-2">
          <select
            value={cluster}
            onChange={(e) => setCluster(e.target.value)}
            className="w-full appearance-none rounded-xl border border-white/[0.08] bg-[#12161E] px-3 py-2.5 pr-8 text-xs font-medium text-slate-200 focus:border-blue-500/50 focus:outline-none"
          >
            <option value="">All Clusters</option>
            {clusters.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        </div>
      </div>

      <div className="mt-5 flex-1 overflow-y-auto px-3">
        <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500">
          Monitor
        </p>
        <nav className="mt-2 flex flex-col gap-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`relative flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${
                  active
                    ? "bg-[#161C26] text-white border border-blue-500/25 shadow-sm"
                    : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200 border border-transparent"
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r bg-blue-500" />
                )}
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${active ? "text-blue-400" : "text-slate-500"}`}
                  />
                  {item.label}
                </span>
                {item.badge !== null && item.badge !== undefined && (
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${item.badgeTone}`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-3 space-y-3">
        <div className="glass-surface rounded-2xl p-3.5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 glow-dot-green" />
            <p className="text-xs font-medium text-slate-200">
              All collectors connected
            </p>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {deviceCount} devices · 5s refresh rate
          </p>
          <div className="my-2.5 h-px bg-white/[0.06]" />
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Active Dataset
          </p>
          <p className="mt-1 truncate font-mono text-[11px] text-slate-200">
            {activeDataset ? activeDataset.filename : "Belum ada dataset"}
          </p>
          {activeDataset && (
            <p className="mt-0.5 text-[11px] text-emerald-400 tabular-nums">
              {activeDataset.row_count.toLocaleString("en-US")} rows processed
            </p>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-xs font-semibold text-[#090B0E] transition hover:bg-slate-200"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload CSV
            </button>
          )}
        </div>

        <Link
          href="/settings"
          onClick={() => setMobileMenuOpen(false)}
          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
            pathname === "/settings"
              ? "bg-[#161C26] text-white border border-blue-500/25"
              : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
          }`}
        >
          <Sliders className="h-4 w-4 text-slate-500" />
          Settings
        </Link>

        <div className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#12161E] px-3 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-xs font-semibold text-white">
                {user.full_name}
              </p>
              <span className="rounded bg-blue-500/15 border border-blue-500/30 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-blue-400">
                {user.role}
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-500">
              @{user.username}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Keluar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <WorkspaceContext.Provider
      value={{
        cluster,
        setCluster,
        clusters,
        activeDataset,
        refreshKey,
        triggerRefresh,
        openUploadModal: () => setUploadModalOpen(true),
      }}
    >
      <div className="flex min-h-screen bg-[#090B0E] text-[#F8FAFC]">
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[252px]">
          {sidebarContent}
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-[260px] max-w-[85vw]">{sidebarContent}</div>
            <div
              className="flex-1 bg-black/60 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
          </div>
        )}

        <div className="flex flex-1 flex-col lg:pl-[252px] min-w-0">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-white/[0.06] bg-[#090B0E]/85 px-4 sm:px-6 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-xl border border-white/10 bg-[#12161E] p-2 text-slate-300"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
                <span className="font-medium text-slate-300">
                  {cluster || "Campus network"}
                </span>
                <span className="text-slate-600">/</span>
                <span className="text-white font-medium">{pageLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative hidden md:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onFocus={() => searchResults && setSearchOpen(true)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search devices, IPs, incidents..."
                  className="w-[260px] rounded-full border border-white/[0.08] bg-[#12161E] py-1.5 pl-9 pr-12 text-xs text-slate-200 placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-white/10 bg-[#1B212C] px-1.5 py-0.5 text-[10px] text-slate-400">
                  Ctrl K
                </span>

                {searchOpen && searchResults && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#12161E]/95 border border-white/10 p-3 shadow-2xl backdrop-blur-xl">
                    <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Search Results
                      </span>
                      <button
                        type="button"
                        onClick={() => setSearchOpen(false)}
                        className="text-xs text-slate-500 hover:text-white"
                      >
                        Close
                      </button>
                    </div>
                    {searchResults.devices.length === 0 &&
                    searchResults.incidents.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">
                        Tidak ditemukan hasil untuk &ldquo;{searchQuery}&rdquo;
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2 max-h-72 overflow-y-auto">
                        {searchResults.devices.map((d) => (
                          <button
                            key={`d-${d.id}`}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              setSearchQuery("");
                              router.push(`/devices?q=${encodeURIComponent(d.name)}`);
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-white/[0.05]"
                          >
                            <div>
                              <p className="text-xs font-medium text-white">{d.name}</p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {d.ip_address}
                              </p>
                            </div>
                            <span className="text-[10px] text-slate-400">Device</span>
                          </button>
                        ))}
                        {searchResults.incidents.map((i) => (
                          <button
                            key={`i-${i.id}`}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              setSearchQuery("");
                              router.push("/incidents");
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-white/[0.05]"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="truncate text-xs font-medium text-white">
                                {i.ticket_code} · {i.title}
                              </p>
                              <p className="text-[11px] text-slate-500">{i.status}</p>
                            </div>
                            <span className="text-[10px] text-amber-400">Incident</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#12161E] text-slate-300 hover:border-white/15 hover:text-white"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white glow-dot-anomaly">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-[#12161E]/95 border border-white/10 p-4 shadow-2xl backdrop-blur-xl z-40">
                    <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">
                          Notifications
                        </h3>
                        {unreadCount > 0 && (
                          <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-semibold text-rose-400">
                            {unreadCount} NEW
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-400 hover:text-blue-300"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Tandai Dibaca
                        </button>
                      )}
                    </div>

                    <div className="mt-2 max-h-80 space-y-1.5 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-500">
                          Belum ada notifikasi gangguan
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => !n.is_read && handleMarkOneRead(n.id)}
                            className={`rounded-xl border p-3 transition cursor-pointer ${
                              n.is_read
                                ? "border-white/[0.04] bg-white/[0.01] opacity-70"
                                : "border-blue-500/20 bg-blue-500/[0.06]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-white">
                                {n.title}
                              </p>
                              <span className="shrink-0 text-[10px] text-slate-500">
                                {formatRelativeTime(n.created_at)}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                              {n.message}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(true)}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(59,130,246,0.35)] transition hover:bg-blue-500"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Simulasi CSV
                </button>
              )}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6">{children}</main>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] px-6 py-3 text-[11px] text-slate-500">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>Monitoring engine online</span>
              <span>·</span>
              <span className="font-mono">NetGuard Monitor v1.0</span>
            </div>
            <span>Kelompok 8 · Sistem Monitoring & Anomali Jaringan</span>
          </footer>
        </div>
      </div>

      <UploadCsvModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        clusterName={cluster || "Lab-Net-UNHAS"}
        onUploaded={() => triggerRefresh()}
      />
    </WorkspaceContext.Provider>
  );
}
