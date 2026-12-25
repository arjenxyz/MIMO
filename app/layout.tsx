import { NoCopy } from "./ui/NoCopy";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { appFont, handFont, showFont, showFontExt } from "./fonts";
import { AppShell } from "./ui/AppShell";
import { AppGate } from "./ui/AppGate";
import { LoginModalProvider } from "./ui/LoginModalProvider";
import { LearnerProvider } from "@/lib/store/LearnerProvider";
import { SHARED } from "@/lib/metadata";
import { startScript } from "@/lib/startScript";
import { themeScript } from "@/lib/theme";

export const metadata: Metadata = {
  metadataBase: new URL("https://mimo.arjenofficial.com"),
  applicationName: "MIMO",
  title: "MIMO",
  appleWebApp: { capable: true, title: "MIMO", statusBarStyle: "default" },
  description: "Learn the Oxford 3000 words with Turkish meanings and example sentences. Skip what you know, review what you don't.",
  manifest: "/manifest.webmanifest",
  openGraph: SHARED,
  twitter: { card: "summary_large_image" },
  // The app teaches English, so the browser must not translate its pages (it turned "brave" into "cesur").
  other: { google: "notranslate" },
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
  themeColor: "#ffffff",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" translate="no" className="notranslate" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: startScript }} />
      </head>
      <body className={`${appFont.variable} ${handFont.variable} ${showFont.variable} ${showFontExt.variable} font-sans antialiased`}>
        <NoCopy />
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
