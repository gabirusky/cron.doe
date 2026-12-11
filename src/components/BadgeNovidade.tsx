import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { cn } from "@/lib/utils";

interface BadgeNovidadeProps {
  quantidade: number;
  className?: string;
}

/** Selo com a quantidade de citações novas, com pulso suave em GSAP. */
export function BadgeNovidade({ quantidade, className }: BadgeNovidadeProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      if (quantidade <= 0 || !ref.current) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ref.current,
          { scale: 0.6, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.35, ease: "back.out(2)" },
        );
        gsap.fromTo(
          ref.current,
          { boxShadow: "0 0 0 0 rgba(39, 79, 174, 0.35)" },
          {
            boxShadow: "0 0 0 6px rgba(39, 79, 174, 0)",
            repeat: -1,
            duration: 1.8,
            ease: "sine.out",
          },
        );
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [quantidade] },
  );

  if (quantidade <= 0) return null;

  return (
    <span
      ref={ref}
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-none text-primary-foreground shadow-sm",
        className,
      )}
      aria-label={`${quantidade} ${quantidade === 1 ? "nova citação" : "novas citações"}`}
    >
      {quantidade > 99 ? "99+" : quantidade}
    </span>
  );
}
