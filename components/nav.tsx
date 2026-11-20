"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/new-deal", label: "New Deal" },
  { href: "/deals", label: "Deals" },
  { href: "/dashboards", label: "Dashboards" },
];

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-background/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center gap-1 px-4 py-3 sm:gap-4 sm:px-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/HookdLogo.webp" alt="HOOKD" className="-my-4 -ml-6 mr-0 h-14 w-auto object-contain sm:-ml-10 sm:mr-2 sm:h-[4.5rem]" />
        <div className="flex items-center gap-1 overflow-x-auto sm:gap-6">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "whitespace-nowrap rounded-full px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors sm:px-0",
                pathname.startsWith(l.href) ? "text-primary" : "text-foreground/70 hover:text-foreground",
              )}
            >
              {l.label}
            </Link>
          ))}
        </div>
        <button
          onClick={logout}
          aria-label="Logout"
          className="ml-auto flex items-center gap-2 whitespace-nowrap rounded-full border border-foreground/30 px-3 py-2 text-[11px] font-bold uppercase tracking-wide transition-colors hover:border-primary hover:text-primary sm:px-5"
        >
          <LogOut className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Logout</span>
        </button>
      </nav>
    </header>
  );
}
