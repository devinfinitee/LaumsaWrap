import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { LoginForm } from "@/components/admin/login-form";
import { getCampaignSettings } from "@/lib/data/campaign";
import { getCurrentAdmin, isDevAdmin } from "@/lib/auth";
import { isMongoConfigured, isAuthConfigured } from "@/lib/env";
import { SITE_CONFIG } from "@/lib/site-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Administrator sign in",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  const admin = await getCurrentAdmin();
  if (admin) redirect("/admin");

  const connected = isMongoConfigured && isAuthConfigured;
  const devBypass = isDevAdmin();
  const settings = await getCampaignSettings();

  return (
    <div className="grain flex min-h-svh flex-col items-center justify-center bg-surface px-5 py-10 sm:py-14">
      <div className="w-full max-w-[420px]">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[12px] text-on-surface-variant hover:text-on-surface"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to the campaign
        </Link>

        <article className="mt-4 flex min-h-[640px] flex-col justify-between overflow-hidden rounded-xl border border-espresso-soft bg-deep-espresso text-warm-cream shadow-[0_24px_60px_-32px_rgba(41,29,28,0.55)]">
          <div className="relative h-20 w-full overflow-hidden" aria-hidden>
            <div className="absolute -left-6 -top-8 h-24 w-56 -rotate-12 bg-primary" />
            <div className="absolute -top-6 right-0 h-20 w-44 rotate-12 bg-rose" />
            <div className="absolute left-1/3 top-2 h-8 w-32 -rotate-6 bg-gold" />
            <div className="absolute inset-x-0 bottom-0 h-5 bg-deep-espresso" />
          </div>

          <div className="flex flex-1 flex-col justify-center gap-5 px-6 py-6">
            <header className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-gold">
                <LockKeyhole className="size-3" aria-hidden />
                Admin access · {settings.campaign_year}
              </span>
              <h1 className="font-display text-[26px] font-semibold leading-[1.1] text-warm-cream">
                Sign in to the desk.
              </h1>
              <p className="text-[12.5px] leading-relaxed text-dusty-rose">
                Administrator accounts are created by the owner, who sets the
                first password. There is no public sign-up.
              </p>
            </header>

            {!connected ? (
              <div className="rounded-lg border border-gold/40 bg-gold/10 px-4 py-3 text-[12.5px] leading-relaxed text-warm-cream">
                <p className="mb-1 font-semibold text-gold">
                  Database not connected
                </p>
                Add the MongoDB connection string and an AUTH_SECRET to enable
                sign in{devBypass ? ", or continue with the local preview bypass." : "."}
              </div>
            ) : null}

            {devBypass ? (
              <div className="rounded-lg border border-rose/35 bg-rose/10 px-4 py-3 text-[12.5px] leading-relaxed text-warm-cream">
                <p className="mb-1 font-semibold text-dusty-rose">
                  Local preview bypass is on
                </p>
                You can open{" "}
                <Link href="/admin" className="font-medium underline">
                  /admin
                </Link>{" "}
                directly. This only works in development and never in production.
              </div>
            ) : null}

            <div className="rounded-lg bg-warm-cream p-4 text-deep-espresso">
              <LoginForm />
            </div>
          </div>

          <div>
            <div className="flex h-3 w-full" aria-hidden>
              <div className="w-1/3 bg-primary" />
              <div className="w-1/3 bg-rose" />
              <div className="w-1/3 bg-gold" />
            </div>
            <footer className="flex items-center justify-between gap-3 bg-deep-espresso px-6 py-4">
              <span className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={SITE_CONFIG.brand.logo}
                  alt=""
                  aria-hidden
                  width={24}
                  height={24}
                  className="size-6 rounded-full object-cover"
                />
                <span className="text-[12px] font-medium text-warm-cream">
                  Campaign desk
                </span>
              </span>
              <span className="font-mono text-[12px] uppercase tracking-[0.08em] text-muted-gold">
                Wrapped {settings.campaign_year}
              </span>
            </footer>
          </div>
        </article>

        <p className="mt-4 px-1 text-center text-[11px] leading-relaxed text-on-surface-variant">
          Administrator actions are recorded in an audit log with your email and
          a timestamp. Only use an account assigned to you.
        </p>
        <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
          Built by {SITE_CONFIG.credit.name} · {SITE_CONFIG.credit.label}
        </p>
      </div>
    </div>
  );
}
