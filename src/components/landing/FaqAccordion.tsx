"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Do I need an account, profile, or database to use WIBLUCHAT?",
    answer:
      "No. WIBLUCHAT opens straight into instant peer connection with a temporary session name. There are no accounts, no profiles, and no external database setup required.",
  },
  {
    question: "Is any chat history saved?",
    answer:
      "Never. Messages exist strictly in active browser memory during your live session. Clicking Wipe Chat clears messages for both peers immediately, and closing or refreshing the tab erases everything.",
  },
  {
    question: "How do two users connect right away?",
    answer:
      "Open /chat on two devices or browser windows. Click Connect next to an active visible user, share a 6-character pairing code or QR code, or exchange manual WebRTC Offer/Answer tokens to open a direct peer-to-peer RTCDataChannel.",
  },
  {
    question: "How do Bluetooth and Wi-Fi Local Chat work?",
    answer:
      "Bluetooth uses the Web Bluetooth API for explicit GATT peripheral pairing where supported by your browser. Wi-Fi Local Chat supports direct WebRTC peer-to-peer connections on the same network as well as an optional local WebSocket LAN relay.",
  },
];

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div
            key={item.question}
            className="glass-card rounded-2xl transition-colors hover:border-blue-500/30"
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left"
              aria-expanded={isOpen}
            >
              <span className="text-sm font-semibold text-white sm:text-base">
                {item.question}
              </span>
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-cyan-400 transition-transform duration-200 ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isOpen && (
              <div className="border-t border-white/10 px-6 pb-5 pt-3 text-sm leading-relaxed text-slate-300">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
