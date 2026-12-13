"use client";

import { useMemo } from "react";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export function PerformanceBarChart({ rows = [], height = 280 }) {
  const data = useMemo(
    () => ({
      labels: rows.map((r) => r.device_name),
      datasets: [
        {
          label: "Avg Download (Mbps)",
          data: rows.map((r) => r.avg_download_mbps),
          backgroundColor: "rgba(59, 130, 246, 0.8)",
          borderRadius: 6,
          barPercentage: 0.7,
        },
        {
          label: "Avg Upload (Mbps)",
          data: rows.map((r) => r.avg_upload_mbps),
          backgroundColor: "rgba(6, 182, 212, 0.75)",
          borderRadius: 6,
          barPercentage: 0.7,
        },
      ],
    }),
    [rows]
  );

  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "top",
          align: "end",
          labels: {
            color: "#94A3B8",
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            pointStyle: "circle",
            font: { size: 11 },
          },
        },
        tooltip: {
          backgroundColor: "rgba(15, 19, 26, 0.96)",
          borderColor: "rgba(255, 255, 255, 0.12)",
          borderWidth: 1,
          padding: 10,
          cornerRadius: 10,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { color: "#94A3B8", font: { size: 11 } },
        },
        y: {
          beginAtZero: true,
          grid: { color: "rgba(255, 255, 255, 0.05)" },
          border: { display: false },
          ticks: { color: "#64748B", font: { size: 11 } },
        },
      },
    }),
    []
  );

  return (
    <div style={{ height }} className="w-full">
      <Bar data={data} options={options} />
    </div>
  );
}
