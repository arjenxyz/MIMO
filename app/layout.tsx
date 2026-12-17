import type { Metadata, Viewport } from "next";
import "./globals.css";
import { appFont } from "./fonts";
import { AppShell } from "./ui/AppShell";
import { AppGate } from "./ui/AppGate";
import { LoginModalProvider } from "./ui/LoginModalProvider";
import { LearnerProvider } from "@/lib/store/LearnerProvider";
import { themeScript } from "@/lib/theme";

export const metadata: Metadata = {
  applicationName: "MIMO",
  title: { default: "MIMO · Oxford 3000 kelimeleri", template: "%s · MIMO" },
  description: "Oxford 3000 kelimelerini Türkçe anlamları ve örnek cümleleriyle öğren. Bildiklerini atla, bilmediklerini tekrar et.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1220" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${appFont.variable} font-sans antialiased`}>
        <LearnerProvider>
          <LoginModalProvider>
            <AppGate>
              <AppShell>{children}</AppShell>
            </AppGate>
          </LoginModalProvider>
        </LearnerProvider>
      </body>
    </html>
  );
}
