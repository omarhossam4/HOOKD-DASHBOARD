"use client";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  value: number | "";
  onChange: (v: number | "") => void;
  step?: number;
  min?: number;
  max?: number;
  className?: string;
  ariaLabel?: string;
  placeholder?: string;
}

/** Number input with − / + buttons (works well on phones). */
export function Stepper({ value, onChange, step = 1, min = 0, max, className, ariaLabel, placeholder = "0" }: Props) {
  const bump = (dir: 1 | -1) => {
    const base = value === "" ? 0 : value;
    let next = Math.round((base + dir * step) * 100) / 100;
    if (next < min) next = min;
    if (max !== undefined && next > max) next = max;
    onChange(next);
  };
  const btn =
    "flex h-full w-10 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-primary active:text-primary";
  return (
    <div className={cn("flex h-11 items-stretch overflow-hidden rounded-xl border border-line bg-background transition-colors focus-within:border-primary", className)}>
      <button type="button" aria-label="Decrease" className={btn} onClick={() => bump(-1)}>
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="number"
        inputMode="decimal"
        aria-label={ariaLabel}
        placeholder={placeholder}
        min={min}
        max={max}
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
        className="w-full min-w-0 bg-transparent text-center text-sm outline-none placeholder:text-muted-foreground/70"
      />
      <button type="button" aria-label="Increase" className={btn} onClick={() => bump(1)}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
