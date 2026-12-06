import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/text";

type Variant = "primary" | "secondary" | "dark" | "ghost" | "gold" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background-color,border-color,color,transform] duration-[120ms] ease-out disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary:
    "bg-primary text-on-primary hover:bg-[#4f1c28] active:scale-[0.98]",
  secondary:
    "border border-outline-variant bg-paper text-deep-espresso hover:bg-surface-container-high active:scale-[0.98]",
  dark: "bg-deep-espresso text-warm-cream hover:bg-espresso-soft active:scale-[0.98]",
  ghost: "text-deep-espresso hover:bg-surface-container",
  gold: "bg-gold text-deep-espresso hover:bg-[#c9a75f] active:scale-[0.98]",
  danger: "bg-[#93000a] text-white hover:bg-[#7a0008]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-[13px]",
  md: "h-11 px-5 text-[14px]",
  lg: "h-12 px-6 text-[15px]",
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
} = {}): string {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      {...props}
    />
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: Variant;
  size?: Size;
};

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={buttonStyles({ variant, size, className })} {...props} />
  );
}
