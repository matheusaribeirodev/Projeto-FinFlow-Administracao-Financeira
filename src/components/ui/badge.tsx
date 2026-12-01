import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 [&_svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-transparent bg-secondary text-secondary-foreground",
        outline: "text-foreground",
        success: "border-[hsl(var(--income)/0.25)] bg-[hsl(var(--income)/0.08)] text-income",
        warning: "border-[hsl(var(--warning)/0.3)] bg-[hsl(var(--warning)/0.1)] text-warning",
        danger: "border-[hsl(var(--expense)/0.25)] bg-[hsl(var(--expense)/0.08)] text-expense",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
