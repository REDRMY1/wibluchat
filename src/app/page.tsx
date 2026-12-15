import React from "react";
import Link from "next/link";
import {
  Bluetooth,
  Wifi,
  Globe,
  ArrowRight,
  ShieldCheck,
  QrCode,
  Eraser,
  Radio,
  CheckCircle2,
  Lock,
  Smartphone,
  EyeOff,
  Zap,
} from "lucide-react";
import { LandingNav } from "@/components/landing/LandingNav";
import { FaqAccordion } from "@/components/landing/FaqAccordion";
import { WibluLogo } from "@/components/brand/WibluLogo";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#040816] text-slate-100">
      <LandingNav />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section
          id="home"
          className="relative overflow-hidden border-b border-white/5 pb-20 pt-16 sm:pb-28 sm:pt-24"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[760px] -translate-x-1/2 rounded-full bg-blue-600/15 blur-[130px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-24 right-0 h-[320px] w-[360px] rounded-full bg-cyan-500/10 blur-[120px]"
          />

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-medium tracking-wide text-cyan-300">
                <Radio className="h-3.5 w-3.5" />
                <span>ZERO HISTORY • INSTANT PEER CHAT</span>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Connect with people around you.
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Discover nearby connections and start ephemeral conversations
                through Bluetooth, Wi-Fi and direct peer-to-peer chat—with no
                accounts, no profiles, and zero saved history.
              </p>

              <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
                <Link
                  href="/chat"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition-all hover:bg-blue-500 sm:w-auto"
                >
                  Start Connecting
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10 sm:w-auto"
                >
                  Explore Features
                </a>
              </div>
            </div>

            {/* THREE CONNECTION MODE CARDS */}
            <div className="mt-16 grid gap-6 md:grid-cols-3">
              <div className="glass-card rounded-2xl p-6 transition-all duration-200 hover:border-blue-400/35 hover:bg-slate-900/75">
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/15 text-blue-400">
                    <Bluetooth className="h-6 w-6" />
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                    Web Bluetooth API
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-white">
                  Bluetooth Chat
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Connect compatible nearby devices where browser support allows.
                </p>
                <div className="mt-5 flex items-center gap-2 text-xs text-cyan-300/90">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Explicit user permission &amp; GATT approval</span>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-6 transition-all duration-200 hover:border-cyan-400/35 hover:bg-slate-900/75">
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/15 text-cyan-300">
                    <Wifi className="h-6 w-6" />
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                    QR + WebRTC P2P
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-white">
                  Wi-Fi Local Chat
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Communicate with compatible devices on the same local network.
                </p>
                <div className="mt-5 flex items-center gap-2 text-xs text-cyan-300/90">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>QR pairing &amp; direct peer data channels</span>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-6 transition-all duration-200 hover:border-blue-400/35 hover:bg-slate-900/75">
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-400/30 bg-blue-600/20 text-blue-300">
                    <Globe className="h-6 w-6" />
                  </div>
                  <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                    Instant &amp; Ephemeral
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-white">
                  Direct P2P Chat
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Connect to active users instantly and wipe chats anytime with
                  zero history.
                </p>
                <div className="mt-5 flex items-center gap-2 text-xs text-cyan-300/90">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>One-click mutual wipe &amp; RAM-only session</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HOW WIBLUCHAT WORKS */}
        <section
          id="how-it-works"
          className="border-b border-white/5 bg-[#060c1f]/70 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-widest text-cyan-400 uppercase">
                How It Works
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Connect, chat, and wipe clean
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                No sign-ups, no profiles, and no stored message database.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Open /chat immediately",
                  desc: "Pick any temporary display name for your current browser session—no email, phone number, or profile required.",
                },
                {
                  step: "02",
                  title: "Pair with a peer",
                  desc: "Connect directly to an active user, scan a 6-character pairing QR, exchange offline WebRTC tokens, or link a BLE GATT device.",
                },
                {
                  step: "03",
                  title: "Chat & wipe anytime",
                  desc: "Exchange real-time peer-to-peer messages in RAM. Hit Wipe Chat or close the tab to erase all traces instantly.",
                },
              ].map((item) => (
                <div key={item.step} className="glass-card rounded-2xl p-6">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600/20 font-mono text-sm font-bold text-cyan-300">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* MAIN FEATURES */}
        <section id="features" className="border-b border-white/5 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-widest text-cyan-400 uppercase">
                Platform Capabilities
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Built for ephemeral communication
              </h2>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Zap,
                  title: "Zero Setup Instant Connect",
                  desc: "Jump straight into live peer pairing with zero external databases or account creation.",
                },
                {
                  icon: Eraser,
                  title: "Mutual Wipe & Zero History",
                  desc: "Messages live only in memory. Click Wipe Chat to clear both your screen and your peer's screen simultaneously.",
                },
                {
                  icon: QrCode,
                  title: "QR & WebRTC DataChannels",
                  desc: "Direct encrypted peer-to-peer RTCDataChannels paired via 6-character codes, QR links, or manual SDP tokens.",
                },
                {
                  icon: Bluetooth,
                  title: "Web Bluetooth Diagnostics",
                  desc: "Checks secure context & browser availability and pairs with compatible BLE GATT messaging devices on user consent.",
                },
                {
                  icon: Wifi,
                  title: "Optional Local LAN Relay",
                  desc: "Connect to a self-hosted local WebSocket relay on your Wi-Fi router without touching cloud servers.",
                },
                {
                  icon: Smartphone,
                  title: "Responsive Mobile & Desktop UI",
                  desc: "Clean glassmorphism workspace designed for phones, tablets, and desktop browsers.",
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="glass-card rounded-2xl p-6 transition-colors hover:border-blue-500/30"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600/15 text-blue-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-white">
                      {feat.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* PRIVACY AND SECURITY */}
        <section
          id="privacy"
          className="border-b border-white/5 bg-[#060c1f]/70 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <p className="text-xs font-semibold tracking-widest text-cyan-400 uppercase">
                  Privacy &amp; Security
                </p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Nothing stored. Nothing left behind.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                  WIBLUCHAT removes persistent user profiles and message logs so
                  conversations stay strictly ephemeral.
                </p>

                <div className="mt-8 space-y-4">
                  {[
                    {
                      icon: Lock,
                      title: "Encrypted WebRTC Transport",
                      text: "Direct peer messages travel over DTLS-encrypted RTCDataChannels.",
                    },
                    {
                      icon: EyeOff,
                      title: "No Accounts, Profiles, or History",
                      text: "Zero database tables, zero localStorage logs, and opt-in session visibility.",
                    },
                    {
                      icon: ShieldCheck,
                      title: "Consent Before Every Connection",
                      text: "Incoming peers always trigger an explicit Accept/Reject prompt.",
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="flex gap-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-500/10 text-cyan-300">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-white">
                            {item.title}
                          </h3>
                          <p className="mt-1 text-sm text-slate-300">
                            {item.text}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-4">
                <h3 className="text-base font-semibold text-white">
                  Instant Ephemeral Session Guarantee
                </h3>
                <p className="text-xs leading-relaxed text-slate-300">
                  Every chat thread in WIBLUCHAT lives purely in volatile
                  memory. Click <strong>Wipe Chat</strong> or{" "}
                  <strong>End &amp; Wipe</strong> at any moment to clear the
                  conversation across connected peers.
                </p>
                <Link
                  href="/chat"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500"
                >
                  Launch Ephemeral Chat
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-b border-white/5 py-20 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 text-center">
              <p className="text-xs font-semibold tracking-widest text-cyan-400 uppercase">
                FAQ
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
                Frequently asked questions
              </h2>
            </div>
            <FaqAccordion />
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-[#030612] py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <WibluLogo size="sm" showTagline />
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <a href="#features" className="hover:text-cyan-300">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-cyan-300">
              How It Works
            </a>
            <a href="#privacy" className="hover:text-cyan-300">
              Privacy
            </a>
            <Link href="/chat" className="hover:text-cyan-300">
              Open Chat
            </Link>
          </div>
          <p className="text-xs text-slate-500">
            &copy; 2026 WIBLUCHAT. Connect Nearby. Chat Freely.
          </p>
        </div>
      </footer>
    </div>
  );
}
