"use client";

import { useMemo } from "react";
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

export function BandwidthAreaChart({
  points = [],
  threshold = null,
  showDownload = true,
  showUpload = true,
  showThreshold = true,
  showAnomalies = true,
  height = 280,
}) {
  const labels = useMemo(
    () =>
      points.map((p) =>
        new Date(p.recorded_at).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        })
      ),
    [points]
  );

  const data = useMemo(() => {
    const datasets = [];

    if (showDownload) {
      datasets.push({
        label: "Download (Mbps)",
        data: points.map((p) => p.download_mbps ?? p.total_mbps ?? 0),
        borderColor: "#3B82F6",
        borderWidth: 2,
        tension: 0.42,
        fill: true,
        backgroundColor: (ctx) => {
          const chart = ctx.chart;
          const { ctx: canvasCtx, chartArea } = chart;
          if (!chartArea) return "rgba(59, 130, 246, 0.18)";
          const gradient = canvasCtx.createLinearGradient(
            0,
            chartArea.top,
            0,
            chartArea.bottom
          );
          gradient.addColorStop(0, "rgba(59, 130, 246, 0.28)");
          gradient.addColorStop(1, "rgba(59, 130, 246, 0.0)");
          return gradient;
        },
        pointRadius: points.map((p, idx) => {
          if (showAnomalies && p.is_anomaly) return 5;
          if (idx === points.length - 1) return 4;
          return 0;
        }),
        pointHoverRadius: 6,
        pointBackgroundColor: points.map((p) =>
          showAnomalies && p.is_anomaly ? "#F43F5E" : "#3B82F6"
        ),
        pointBorderColor: "#FFFFFF",
        pointBorderWidth: 2,
      });
    }

    if (showUpload) {
      datasets.push({
        label: "Upload (Mbps)",
        data: points.map((p) => p.upload_mbps ?? 0),
        borderColor: "#06B6D4",
        borderWidth: 1.8,
        tension: 0.42,
        fill: true,
        backgroundColor: (ctx) => {
          const chart = ctx.chart;
          const { ctx: canvasCtx, chartArea } = chart;
          if (!chartArea) return "rgba(6, 182, 212, 0.08)";
          const gradient = canvasCtx.createLinearGradient(
            0,
            chartArea.top,
            0,
            chartArea.bottom
          );
          gradient.addColorStop(0, "rgba(6, 182, 212, 0.14)");
          gradient.addColorStop(1, "rgba(6, 182, 212, 0.0)");
          return gradient;
        },
        pointRadius: 0,
        pointHoverRadius: 4,
      });
    }

    if (showThreshold && threshold && threshold > 0 && points.length > 0) {
      datasets.push({
        label: "Detection threshold",
        data: points.map(() => threshold),
        borderColor: "rgba(245, 158, 11, 0.7)",
        borderWidth: 1.5,
        borderDash: [5, 5],
        pointRadius: 0,
        pointHoverRadius: 0,
        fill: false,
      });
    }

    return { labels, datasets };
  }, [points, labels, threshold, showDownload, showUpload, showThreshold, showAnomalies]);

  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: "rgba(15, 19, 26, 0.96)",
          titleColor: "#F8FAFC",
          bodyColor: "#CBD5E1",
          borderColor: "rgba(255, 255, 255, 0.12)",
          borderWidth: 1,
          padding: 12,
          cornerRadius: 12,
          displayColors: true,
          callbacks: {
            afterBody: (items) => {
              const idx = items[0]?.dataIndex;
              const point = idx !== undefined ? points[idx] : null;
              if (!point) return [];
              const extra = [];
              if (point.z_score !== undefined && point.z_score !== null) {
                extra.push(`Z-Score: ${Number(point.z_score).toFixed(2)}`);
              }
              if (point.packet_loss_pct !== undefined) {
                extra.push(`Packet Loss: ${point.packet_loss_pct}%`);
              }
              if (point.is_anomaly) {
                extra.push("Status: ANOMALI TERDETEKSI");
              }
              return extra;
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            color: "rgba(255, 255, 255, 0.04)",
            tickLength: 0,
          },
          border: { display: false },
          ticks: {
            color: "#64748B",
            font: { size: 11 },
            maxTicksLimit: 8,
          },
        },
        y: {
          beginAtZero: true,
          grid: {
            display: false,
          },
          border: { display: false },
          ticks: {
            color: "#64748B",
            font: { size: 11 },
            maxTicksLimit: 5,
          },
        },
      },
    }),
    [points]
  );

  return (
    <div style={{ height }} className="w-full">
      <Line data={data} options={options} />
    </div>
  );
}
