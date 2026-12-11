import { useEffect, useRef, type RefObject } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardPesquisaNome } from "@/components/CardPesquisaNome";

export interface PrimeiroAcessoProps {
  /** Mantém o backdrop montado (inclusive durante o Flip). */
  aberto: boolean;
  /** Mostra o card central; some quando o Flip para a sidebar começa. */
  cardVisivel: boolean;
  nome: string;
  aoMudarNome: (nome: string) => void;
  aoEnviar: () => void;
  aoFechar: () => void;
  carregando?: boolean;
  erro?: string | null;
  formRef?: RefObject<HTMLFormElement | null>;
}

/**
 * Overlay do primeiro acesso. Usa um overlay próprio (sem portal do Radix)
 * porque o GSAP Flip precisa do mesmo elemento entre o card central e a sidebar.
 */
export function PrimeiroAcesso({
  aberto,
  cardVisivel,
  nome,
  aoMudarNome,
  aoEnviar,
  aoFechar,
  carregando = false,
  erro,
  formRef,
}: PrimeiroAcessoProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    return () => {
      anterior?.focus?.();
    };
  }, [aberto]);

  useEffect(() => {
    if (!aberto || !cardVisivel) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        aoFechar();
        return;
      }
      if (evento.key !== "Tab") return;
      const container = containerRef.current;
      if (!container) return;
      const focaveis = [
        ...container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [href], select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ];
      if (focaveis.length === 0) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primeiro.focus();
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto, cardVisivel, aoFechar]);

  useEffect(() => {
    if (!aberto || !cardVisivel) return;
    const campo = formRef?.current?.querySelector<HTMLInputElement>("input");
    campo?.focus();
  }, [aberto, cardVisivel, formRef]);

  if (!aberto) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role={cardVisivel ? "dialog" : undefined}
      aria-modal={cardVisivel ? true : undefined}
      aria-labelledby={cardVisivel ? "titulo-primeiro-acesso" : undefined}
    >
      <div
        data-onboarding-backdrop
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      {cardVisivel ? (
        <div ref={containerRef} className="relative z-10 w-full max-w-md">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={aoFechar}
            aria-label="Fechar primeiro acesso"
            className="absolute -right-2 -top-2 z-20 h-8 w-8 rounded-full border bg-background/95 shadow-sm"
          >
            <X />
          </Button>
          <CardPesquisaNome
            variante="onboarding"
            valor={nome}
            aoMudarValor={aoMudarNome}
            aoEnviar={aoEnviar}
            carregando={carregando}
            erro={erro}
            formRef={formRef}
          />
        </div>
      ) : null}
    </div>
  );
}
