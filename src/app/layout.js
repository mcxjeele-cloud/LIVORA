"use client";

import "./globals.css";
import React from "react";
import { usePathname } from "next/navigation";
import { ThemeProvider, useTheme } from "@/context/ThemeContext";
import Sidebar from "@/components/Sidebar";

function LayoutBody({ children }) {
  const pathname = usePathname();
  const { isNight } = useTheme();
  const isLoginPage = pathname === "/login";

  if (isLoginPage) {
    return (
      <main
        className={`min-h-screen px-4 py-8 transition-colors ${
          isNight
            ? "bg-[#070D19] text-slate-100"
            : "bg-[#F5F7F8] text-[#17212B]"
        }`}
      >
        {children}
      </main>
    );
  }

  return (
    <div
      className={`flex min-h-screen transition-colors ${
        isNight
          ? "bg-[#070D19] text-slate-100"
          : "bg-[#F5F7F8] text-[#17212B]"
      }`}
    >
      <Sidebar />
      <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
    </div>
  );
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ThemeProvider>
          <LayoutBody>{children}</LayoutBody>
        </ThemeProvider>
      </body>
    </html>
  );
}
