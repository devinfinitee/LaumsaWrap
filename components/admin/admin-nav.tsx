"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  FileText,
  Gauge,
  HeartHandshake,
  Images,
  LayoutGrid,
  Settings,
  ShieldCheck,
  Vote,
} from "lucide-react";
import type { AdminRole } from "@/types";
import { cn } from "@/lib/utils/text";

type Item = {
  href: string;
  label: string;
  icon: typeof Gauge;
  roles: AdminRole[];
  badge?: number;
};

const ITEMS: Item[] = [
  { href: "/admin", label: "Overview", icon: Gauge, roles: ["owner", "admin", "moderator"] },
  {
    href: "/admin/submissions",
    label: "Submissions",
    icon: FileText,
    roles: ["owner", "admin", "moderator"],
  },
  {
    href: "/admin/nominations",
    label: "Nominations",
    icon: LayoutGrid,
    roles: ["owner", "admin", "moderator"],
  },
  {
    href: "/admin/appreciations",
    label: "Appreciations",
    icon: HeartHandshake,
    roles: ["owner", "admin", "moderator"],
  },
  {
    href: "/admin/awards",
    label: "Awards",
    icon: ShieldCheck,
    roles: ["owner", "admin"],
  },
  {
    href: "/admin/wraps",
    label: "Wrapped cards",
    icon: Images,
    roles: ["owner", "admin", "wrap_publisher"],
  },
  { href: "/admin/voting", label: "Voting", icon: Vote, roles: ["owner", "admin"] },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, roles: ["owner", "admin"] },
  {
    href: "/admin/announcements",
    label: "Announcements",
    icon: CalendarDays,
    roles: ["owner", "admin"],
  },
  { href: "/admin/settings", label: "Settings", icon: Settings, roles: ["owner"] },
];

export function AdminNav({
  role,
  pendingAppreciations = 0,
  flaggedSubmissions = 0,
}: {
  role: AdminRole;
  pendingAppreciations?: number;
  flaggedSubmissions?: number;
}) {
  const pathname = usePathname();
  const items = ITEMS.filter((item) => item.roles.includes(role));

  return (
    <nav aria-label="Administration">
      <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
          const count =
            item.href === "/admin/appreciations"
              ? pendingAppreciations
              : item.href === "/admin/submissions"
                ? flaggedSubmissions
                : 0;

          return (
            <li key={item.href} className="shrink-0 lg:w-full">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2.5 text-[13px] transition-colors",
                  active
                    ? "bg-primary text-warm-cream"
                    : "text-warm-cream/65 hover:bg-white/5 hover:text-warm-cream",
                )}
              >
                <item.icon className="size-4 shrink-0" aria-hidden />
                <span className="whitespace-nowrap">{item.label}</span>
                {count > 0 ? (
                  <span
                    className={cn(
                      "ml-auto rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                      active
                        ? "bg-warm-cream/20 text-warm-cream"
                        : "bg-gold/25 text-[#4a3a12]",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
