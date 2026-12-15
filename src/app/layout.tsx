import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "WIBLUCHAT — Connect Nearby. Chat Freely.",
    template: "%s | WIBLUCHAT",
  },
  description:
    "Discover nearby connections and start private conversations through Bluetooth, Wi-Fi local pairing, WebRTC peer-to-peer, and real-time online messaging.",
  keywords: [
    "WIBLUCHAT",
    "nearby chat",
    "bluetooth chat",
    "wifi local chat",
    "webrtc messaging",
    "peer to peer chat",
    "private messaging",
  ],
};

export const viewport: Viewport = {
  themeColor: "#040816",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#040816] text-slate-100 selection:bg-blue-500/30 selection:text-cyan-200">
        {children}
      </body>
    </html>
  );
}
