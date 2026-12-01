"use client";

import { Suspense, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Header, type HeaderProps } from "./header";
import { Sidebar } from "./sidebar";

const STORAGE_KEY = "finflow:sidebar-collapsed";

export function AppShell({ children, ...headerProps }: Omit<HeaderProps, "onOpenMobile"> & { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      /* storage indisponível — mantém expandido */
    }
  }, []);

  const toggle = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });

  return (
    <div className="min-h-dvh">
      <Sidebar collapsed={collapsed} onToggleCollapsed={toggle} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200 ease-out", collapsed ? "lg:pl-[68px]" : "lg:pl-60")}>
        {/* useSearchParams no Header exige um Suspense boundary */}
        <Suspense fallback={<div className="h-14 border-b" />}>
          <Header {...headerProps} onOpenMobile={() => setMobileOpen(true)} />
        </Suspense>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
