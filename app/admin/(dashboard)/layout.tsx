import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, LogOut } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { Badge } from "@/components/ui/badge";
import { signOutAdmin } from "@/lib/actions/auth";
import { requireAdminPage } from "@/lib/auth";
import { SITE_CONFIG } from "@/lib/site-config";
import { getDb } from "@/lib/db/mongo";
import {
  COLLECTIONS,
  type AppreciationDoc,
  type SubmissionDoc,
} from "@/lib/db/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Campaign desk", template: "%s · Campaign desk" },
  robots: { index: false, follow: false, nocache: true },
};

async function getBadgeCounts() {
  const db = await getDb();
  if (!db) return { pending: 0, flagged: 0 };

  const [pending, flagged] = await Promise.all([
    db
      .collection<AppreciationDoc>(COLLECTIONS.appreciations)
      .countDocuments({ moderation_status: "pending" }),
    db
      .collection<SubmissionDoc>(COLLECTIONS.submissions)
      .countDocuments({ status: "flagged" }),
  ]);

  return { pending, flagged };
}

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await requireAdminPage();
  const counts = await getBadgeCounts();

  return (
    <div className="min-h-svh bg-surface">
      <div className="lg:flex">
        <aside className="w-full shrink-0 bg-deep-espresso text-warm-cream lg:sticky lg:top-0 lg:flex lg:h-svh lg:w-64 lg:flex-col">
          <div className="flex items-center gap-3 px-5 pt-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={SITE_CONFIG.brand.logo}
              alt=""
              aria-hidden
              width={36}
              height={36}
              className="size-9 shrink-0 rounded-full object-cover ring-1 ring-white/15"
            />
            <div className="leading-tight">
              <p className="font-display text-[15px] font-semibold text-warm-cream">
                Friendship Wrapped
              </p>
              <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-gold">
                Admin console
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-2 px-5">
            <div className="min-w-0">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-warm-cream/40">
                Signed in
              </p>
              <p className="truncate text-[12px] text-warm-cream">
                {admin.display_name ?? admin.email}
              </p>
            </div>
            <Badge
              tone="outline"
              className="shrink-0 border-warm-cream/25 capitalize text-warm-cream/70"
            >
              {admin.role}
            </Badge>
          </div>

          <div className="mt-4 px-3 pb-3 lg:flex-1 lg:overflow-y-auto">
            <AdminNav
              role={admin.role}
              pendingAppreciations={counts.pending}
              flaggedSubmissions={counts.flagged}
            />
          </div>

          <div className="hidden border-t border-white/10 px-5 py-4 lg:block">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[12px] text-warm-cream/60 hover:text-warm-cream"
            >
              View site
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
            <form action={signOutAdmin}>
              <button
                type="submit"
                className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-warm-cream/60 hover:text-warm-cream"
              >
                <LogOut className="size-3.5" aria-hidden />
                Sign out
              </button>
            </form>
            <p className="mt-4 font-mono text-[9.5px] uppercase tracking-[0.12em] text-warm-cream/35">
              Built by {SITE_CONFIG.credit.name} · {SITE_CONFIG.credit.label}
            </p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex items-center justify-between gap-3 border-b border-outline-variant bg-surface px-5 py-3 lg:hidden">
            <span className="font-display text-[15px] font-semibold">
              Campaign desk
            </span>
            <div className="flex items-center gap-1">
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[12px] text-on-surface-variant hover:bg-surface-container"
              >
                View site
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
              <form action={signOutAdmin}>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] text-on-surface-variant hover:bg-surface-container"
                >
                  <LogOut className="size-3.5" aria-hidden />
                  Sign out
                </button>
              </form>
            </div>
          </header>

          <main className="px-5 py-6 sm:px-8 sm:py-8">{children}</main>
          <footer className="border-t border-outline-variant px-5 py-4 font-mono text-[9.5px] uppercase tracking-[0.12em] text-on-surface-variant lg:hidden">
            Built by {SITE_CONFIG.credit.name} · {SITE_CONFIG.credit.label}
          </footer>
        </div>
      </div>
    </div>
  );
}
