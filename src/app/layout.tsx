import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { Providers } from "./providers";
import "@astryxdesign/core/astryx.css";
import "./globals.css";
import "./login.css";
import "./operations.css";
import "./field.css";
import "./workspace.css";
import "./workflow-refinement.css";
import "./overview.css";
import "./product-refinement.css";
import "./station-workspace.css";
import "./dashboard-viz.css";
import "./overview-tanks.css";
import "./workspace-icon-alignment.css";
import "./record-preview.css";
import "./station-console.css";
import "./workspace-appearance.css";
import "./workspace-refinement.css";
import "./station-overview.css";
import "./flows.css";
import "./records.css";
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
export const metadata: Metadata = {
  title: {
    default: "PumpShield — Every litre, accounted for.",
    template: "%s · PumpShield",
  },
  description:
    "Independent fuel-station operations. Delivery verification, shift reconciliation, and digital credit in one secure workspace.",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "PumpShield",
    statusBarStyle: "default",
  },
  icons: { apple: "/brand/icon-192.png" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#101216" },
  ],
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${geist.variable} ${mono.variable}`}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Providers>
          {children}
          <Toaster position="bottom-right" richColors />
        </Providers>
      </body>
    </html>
  );
}
