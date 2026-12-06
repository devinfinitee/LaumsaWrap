import { Container } from "@/components/ui/layout";

export function PreviewBanner() {
  return (
    <div className="border-b border-gold/40 bg-warm-cream">
      <Container className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#5f4a1c]">
        <span aria-hidden className="size-1.5 rounded-full bg-gold-deep" />
        Preview mode. No database is connected, so forms cannot submit yet.
      </Container>
    </div>
  );
}
