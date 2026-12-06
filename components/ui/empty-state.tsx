import type { ReactNode } from "react";
import { cn } from "@/lib/utils/text";

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest px-6 py-14 text-center",
        className,
      )}
    >
      {icon ? (
        <div className="mb-4 text-primary/50" aria-hidden>
          {icon}
        </div>
      ) : null}
      <h3 className="font-display text-xl font-semibold text-deep-espresso">
        {title}
      </h3>
      {description ? (
        <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-on-surface-variant">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
