import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { AuthProvider } from "@/components/providers/AuthProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "NetGuard Monitor — Network Anomaly & Telemetry NOC",
  description:
    "Sistem Monitoring dan Pelaporan Anomali Infrastruktur Jaringan Komputer Berbasis Web",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full`}
    >
      <body className="min-h-full bg-[#090B0E] text-[#F8FAFC] font-sans antialiased">
        <AuthProvider>
          {children}
          <Toaster
            theme="dark"
            position="bottom-right"
            toastOptions={{
              style: {
                background: "#12161E",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "#F8FAFC",
              },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
