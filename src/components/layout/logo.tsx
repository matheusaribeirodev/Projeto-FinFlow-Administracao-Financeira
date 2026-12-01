import { cn } from "@/lib/utils";

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
          <path d="M4 16c3 0 4-8 8-8s5 8 8 8" />
        </svg>
      </div>
      <span className={cn("text-[15px] font-semibold tracking-tight text-foreground", compact && "lg:hidden")}>FinFlow</span>
    </div>
  );
}
