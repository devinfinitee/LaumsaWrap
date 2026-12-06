import type { AwardCategory } from "@/types";

export function CategoryMarquee({ categories }: { categories: AwardCategory[] }) {
  if (categories.length === 0) return null;
  const names = categories.map((category) => category.name);

  return (
    <section
      aria-label="Award categories"
      className="overflow-hidden border-y border-cream/10 bg-espresso py-3"
    >
      <div className="flex w-max animate-marquee items-center motion-reduce:animate-none">
        <Row names={names} />
        <Row names={names} ariaHidden />
      </div>
    </section>
  );
}

function Row({ names, ariaHidden }: { names: string[]; ariaHidden?: boolean }) {
  return (
    <div
      aria-hidden={ariaHidden || undefined}
      className="flex shrink-0 items-center gap-7 pr-7"
    >
      {names.map((name) => (
        <span key={name} className="flex items-center gap-7">
          <span className="eyebrow whitespace-nowrap text-[10px] text-cream/55">
            {name}
          </span>
          <span aria-hidden className="text-xs text-gold/70">
            ✳
          </span>
        </span>
      ))}
    </div>
  );
}
