import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-line bg-card p-4 sm:p-6", className)} {...props} />;
}
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn("mb-4 text-[11px] font-semibold uppercase tracking-[0.25em] text-primary", className)} {...props} />
  );
}

/** Page heading in the HOOKD style: lime eyebrow + big black uppercase title. */
export function PageTitle({ eyebrow, children }: { eyebrow?: string; children: React.ReactNode }) {
  return (
    <div>
      {eyebrow && <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-primary">{eyebrow}</p>}
      <h1 className="text-3xl font-black uppercase leading-none tracking-tight sm:text-5xl">{children}</h1>
    </div>
  );
}
