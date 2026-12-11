import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, ExternalLink, Landmark } from "lucide-react";
import type { UseNovidades } from "@/hooks/useNovidades";
import { abrirLinkExterno, formatarData } from "@/components/formatadores";
import { TrechoDestacado } from "@/components/CardCitacao";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";

export interface DialogoNovidadesProps {
  novidades: UseNovidades;
  termo: string;
}

/** Revisão passo a passo das novas citações de uma pesquisa. */
export function DialogoNovidades({ novidades, termo }: DialogoNovidadesProps) {
  const conteudoRef = useRef<HTMLDivElement>(null);
  const { aberto, atual, indice, total } = novidades;

  useGSAP(
    () => {
      if (!conteudoRef.current) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          conteudoRef.current,
          { opacity: 0, x: 20 },
          { opacity: 1, x: 0, duration: 0.28, ease: "power2.out" },
        );
      });
      return () => mm.revert();
    },
    { scope: conteudoRef, dependencies: [indice, atual?.id] },
  );

  const abrirAtual = async () => {
    if (!atual) return;
    await abrirLinkExterno(atual.url).catch(() => undefined);
    await novidades.marcarAtualComoVisto();
  };

  return (
    <Dialog open={aberto} onOpenChange={novidades.mudarAberto}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Novidades em {termo || "suas pesquisas"}</DialogTitle>
          <DialogDescription>
            {total > 0
              ? `${indice + 1} de ${total} ${total === 1 ? "citação nova" : "citações novas"}`
              : "Nenhuma novidade pendente."}
          </DialogDescription>
        </DialogHeader>

        {total > 0 ? <Progress value={((indice + 1) / total) * 100} /> : null}

        <div ref={conteudoRef} className="min-h-[200px]">
          {atual ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant={atual.status === "confirmado" ? "sucesso" : "alerta"}>
                  {atual.status === "confirmado" ? "Confirmado" : "Revisar"}
                </Badge>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {formatarData(atual.data)}
                </span>
              </div>
              <h3 className="text-sm font-semibold leading-snug text-slate-900">{atual.titulo}</h3>
              <TrechoDestacado trecho={atual.trecho} termo={termo} />
              {atual.hierarquia ? (
                <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{atual.hierarquia}</span>
                </p>
              ) : null}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Tudo visto por aqui. Novas citações aparecerão na próxima verificação.
            </p>
          )}
        </div>

        <DialogFooter className="flex-wrap items-center justify-between gap-2 sm:flex-row sm:justify-between">
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={novidades.anterior} disabled={indice <= 0}>
              <ChevronLeft />
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={novidades.proxima}
              disabled={total === 0 || indice >= total - 1}
            >
              Próxima
              <ChevronRight />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void novidades.marcarTudoComoVisto()}
              disabled={total === 0}
            >
              <Check />
              Marcar tudo como visto
            </Button>
            <Button size="sm" onClick={() => void abrirAtual()} disabled={!atual}>
              <ExternalLink />
              Abrir publicação
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
