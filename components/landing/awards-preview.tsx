import Link from "next/link";
import {
  ArrowRight,
  Award,
  Clock,
  Coffee,
  Flame,
  GraduationCap,
  Heart,
  MessageCircleHeart,
  Sparkles,
  Star,
  Stethoscope,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AwardCategory } from "@/types";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";

const FEATURED = [
  "friend-of-the-year",
  "academic-lifeline",
  "unexpected-connection",
  "human-meme",
];

const ICONS: Record<string, LucideIcon> = {
  "friend-of-the-year": Trophy,
  "academic-lifeline": GraduationCap,
  "unexpected-connection": Sparkles,
  "human-meme": Flame,
  "human-safe-space": Heart,
  "unsung-hero": Star,
  "posting-companion": Stethoscope,
  "late-replies": Clock,
  "study-call": Coffee,
  "best-listener": MessageCircleHeart,
  "class-clown": Users,
};

export function AwardsPreview({ categories }: { categories: AwardCategory[] }) {
  const featured = FEATURED.map((slug) =>
    categories.find((category) => category.slug === slug),
  ).filter((category): category is AwardCategory => Boolean(category));

  const list = featured.length >= 3 ? featured : categories.slice(0, 4);
  if (list.length === 0) return null;

  return (
    <section
      id="awards"
      className="border-y border-outline-variant bg-warm-cream py-12 sm:py-16"
    >
      <Container className="flex flex-col gap-7">
        <div className="flex items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="eyebrow text-primary">The awards</p>
            <h2 className="mt-3 font-display text-[clamp(1.75rem,4vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-deep-espresso">
              Featured Friendship Awards
            </h2>
            <p className="mt-3 text-[14px] leading-relaxed text-on-surface-variant">
              Explore the {categories.length} categories celebrating campus life,
              from ward rounds to late-night study calls.
            </p>
          </div>
          <span
            role="status"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-primary font-mono text-[13px] tabular-nums text-on-primary"
            aria-label={`${categories.length} award categories`}
          >
            {categories.length}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((category) => {
            const Icon = ICONS[category.slug] ?? Award;
            return (
              <Link
                key={category.id}
                href={`/awards/${category.slug}`}
                className="group flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 transition-colors duration-150 hover:bg-surface-container-low"
              >
                <header className="flex items-center justify-between gap-3">
                  <h3 className="text-[15px] font-semibold leading-snug text-on-surface">
                    {category.name}
                  </h3>
                  <Icon
                    className="size-5 shrink-0 text-primary"
                    aria-hidden
                  />
                </header>
                <p className="text-[13px] leading-relaxed text-on-surface-variant">
                  {category.meaning}
                </p>
              </Link>
            );
          })}
        </div>

        <div>
          <ButtonLink
            href="/awards"
            variant="secondary"
            className="w-full sm:w-auto"
          >
            View all {categories.length} award categories
            <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
