const HERO_INDICATORS = [
  { value: "+300", label: "Veículos atendidos" },
  { value: "5.0★", label: "Avaliação Google" },
  { value: "5 anos", label: "Garantia premium" },
] as const;

/**
 * Credibility row at the foot of the hero copy.
 *
 * Hairline dividers rather than glass cards: over moving footage, panels read as
 * clutter, while rules let the car stay the protagonist.
 */
export function HeroStats() {
  return (
    <dl className="grid grid-cols-3 border-t border-white/10 pt-6">
      {HERO_INDICATORS.map((indicator, index) => (
        <div
          key={indicator.label}
          className={index > 0 ? "border-l border-white/10 pl-4 sm:pl-6" : "pr-4"}
        >
          <dt className="font-display text-xl font-light tracking-tight text-foreground sm:text-2xl">
            {indicator.value}
          </dt>
          <dd className="mt-1.5 text-[0.6rem] leading-tight tracking-[0.16em] text-muted-foreground uppercase sm:text-[0.65rem] sm:tracking-[0.2em]">
            {indicator.label}
          </dd>
        </div>
      ))}
    </dl>
  );
}
