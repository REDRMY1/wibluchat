import React from "react";

interface WibluLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  showTagline?: boolean;
  className?: string;
}

export function WibluLogo({
  size = "md",
  showText = true,
  showTagline = false,
  className = "",
}: WibluLogoProps) {
  const iconDimensions =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-9 w-9";
  const textSize =
    size === "sm"
      ? "text-base"
      : size === "lg"
        ? "text-2xl"
        : "text-lg";

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`relative flex items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-blue-500 to-cyan-400 p-[1.5px] shadow-sm shadow-blue-500/20 ${iconDimensions}`}
      >
        <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-[#060d24]">
          <svg
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-5/6 w-5/6"
            aria-hidden="true"
          >
            {/* Outer wireless signal arc */}
            <path
              d="M9.5 11.2C14.2 6.8 21.8 6.8 26.5 11.2"
              stroke="url(#wibluArcOuter)"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {/* Inner wireless signal arc */}
            <path
              d="M12.6 14.3C15.6 11.5 20.4 11.5 23.4 14.3"
              stroke="#22D3EE"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {/* Messaging speech bubble + Bluetooth-inspired geometric node */}
            <path
              d="M10.5 17.5C10.5 15.8431 11.8431 14.5 13.5 14.5H22.5C24.1569 14.5 25.5 15.8431 25.5 17.5V23.2C25.5 24.8569 24.1569 26.2 22.5 26.2H16.2L12.1 29.2C11.65 29.53 11 29.21 11 28.65V25.9C10.68 25.55 10.5 25.09 10.5 24.6V17.5Z"
              fill="url(#wibluBubble)"
              fillOpacity="0.18"
              stroke="#3B82F6"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* Central connected pulse dots */}
            <circle cx="14.7" cy="20.4" r="1.35" fill="#60A5FA" />
            <circle cx="18.0" cy="20.4" r="1.45" fill="#22D3EE" />
            <circle cx="21.3" cy="20.4" r="1.35" fill="#60A5FA" />
            <defs>
              <linearGradient
                id="wibluArcOuter"
                x1="9.5"
                y1="11.2"
                x2="26.5"
                y2="11.2"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#2563EB" />
                <stop offset="1" stopColor="#22D3EE" />
              </linearGradient>
              <linearGradient
                id="wibluBubble"
                x1="10.5"
                y1="14.5"
                x2="25.5"
                y2="29.2"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#3B82F6" />
                <stop offset="1" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      {showText && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-bold tracking-wider text-white ${textSize}`}
          >
            WIBLU<span className="text-cyan-400">CHAT</span>
          </span>
          {showTagline && (
            <span className="mt-0.5 text-[10px] font-medium tracking-widest text-slate-400 uppercase">
              Connect Nearby. Chat Freely.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
