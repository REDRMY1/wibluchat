import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { EphemeralChatApp } from "@/components/chat/EphemeralChatApp";

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#040816] text-slate-300">
          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
        </div>
      }
    >
      <EphemeralChatApp />
    </Suspense>
  );
}
