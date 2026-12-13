"use client";

import React from "react";
import { useTheme } from "@/context/ThemeContext";

export default function LivoraLogo({ showSubtitle = true, size = "md" }) {
  const { isNight } = useTheme();

  const iconSize = size === "sm" ? 32 : size === "lg" ? 44 : 38;
  const titleClass =
    size === "sm"
      ? "text-base"
      : size === "lg"
      ? "text-2xl"
      : "text-xl";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div className="relative flex items-center justify-center">
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0 drop-shadow-xs"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="livoraBadgeGrad"
              x1="4"
              y1="4"
              x2="44"
              y2="44"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#101B30" />
              <stop offset="100%" stopColor="#1E335A" />
            </linearGradient>
            <linearGradient
              id="livoraLimeAccent"
              x1="14"
              y1="10"
              x2="38"
              y2="38"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#A6F55A" />
              <stop offset="100%" stopColor="#20A66A" />
            </linearGradient>
          </defs>

          {/* Rounded Square Container */}
          <rect
            x="2"
            y="2"
            width="44"
            height="44"
            rx="14"
            fill="url(#livoraBadgeGrad)"
            stroke="#8BEA38"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />

          {/* Subtle Orbital Arc */}
          <path
            d="M34.5 14.5C31.8 11.7 28.1 10 24 10C16.3 10 10 16.3 10 24"
            stroke="#2583D8"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Stylized "L" + Upward Growth Stem */}
          <path
            d="M17 15V31H31"
            stroke="#FFFFFF"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Dynamic Accent Bar & Spark */}
          <path
            d="M24 23L32 15"
            stroke="url(#livoraLimeAccent)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="34.5" cy="12.5" r="2.6" fill="#8BEA38" />
        </svg>
      </div>

      <div className="leading-tight">
        <div className="flex items-center gap-1.5">
          <span
            className={`${titleClass} font-extrabold tracking-tight ${
              isNight ? "text-white" : "text-[#17212B]"
            }`}
          >
            LIVORA
          </span>
          <span className="h-2 w-2 rounded-full bg-[#8BEA38]" />
        </div>
        {showSubtitle && (
          <p
            className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
              isNight ? "text-slate-400" : "text-[#687785]"
            }`}
          >
            Life & Growth OS
          </p>
        )}
      </div>
    </div>
  );
}
