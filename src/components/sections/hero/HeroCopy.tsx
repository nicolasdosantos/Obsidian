import { GlowButton } from "@/components/common/GlowButton";

import { HeroStats } from "./HeroStats";

/**
 * Left-hand copy column.
 *
 * Capped at 34rem (~545px) so the right two thirds of the frame stay clear and
 * the car remains the subject. Elements are tagged with `data-hero-fade` (fade
 * and rise) or wrapped in a `data-hero-line` mask (headline lines wipe up from
 * behind an edge); the intro timeline in `use-hero-scroll-scrub` picks both up by
 * scoped selector, so this file stays purely presentational.
 */
export function HeroCopy() {
  return (
    <div className="max-w-[34rem]">
      <div
        data-hero-fade
        className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-[0.7rem] tracking-[0.25em] text-muted-foreground uppercase"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--electric)] animate-pulse-glow" />
        Concours-level detailing · São Paulo
      </div>

      <h1 className="mt-7 font-display text-[clamp(2.4rem,4.6vw,4rem)] leading-[1.02] font-light tracking-[-0.04em]">
        {/* Each line is its own overflow mask so the wipe reads line by line. */}
        <span className="block overflow-hidden pb-[0.08em]">
          <span data-hero-line className="block">
            Seu carro merece
          </span>
        </span>
        <span className="block overflow-hidden pb-[0.08em]">
          <span data-hero-line className="block font-extralight italic text-silver">
            um acabamento
          </span>
        </span>
        <span className="block overflow-hidden pb-[0.08em]">
          <span data-hero-line className="block">
            de outro nível.
          </span>
        </span>
      </h1>

      <p
        data-hero-fade
        className="mt-7 max-w-[30rem] text-[0.95rem] leading-relaxed text-muted-foreground md:text-base"
      >
        Um santuário para máquinas raras. Vitrificação, PPF e correção de pintura executados com
        precisão obsessiva por especialistas certificados.
      </p>

      <div data-hero-fade className="mt-9 flex flex-wrap items-center gap-3.5">
        <GlowButton href="#contato">Agendar agora</GlowButton>
        <GlowButton href="#servicos" variant="ghost">
          Conhecer serviços
        </GlowButton>
      </div>

      <p data-hero-fade className="mt-5 text-xs tracking-wide text-muted-foreground">
        Resposta em até 2h úteis · sem compromisso
      </p>

      <div data-hero-fade className="mt-10">
        <HeroStats />
      </div>
    </div>
  );
}
