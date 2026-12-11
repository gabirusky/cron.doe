import { useMemo, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  ArrowLeft,
  BellRing,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  CircleX,
  Clock,
  Inbox,
  LoaderCircle,
  RefreshCw,
  Search,
} from "lucide-react";
import type { Consulta } from "@/lib/contratos";
import type { UseResultados } from "@/hooks/useResultados";
import type { EstadoAtualizacao } from "@/hooks/useAtualizacao";
import { formatarData, formatarDataHora, plural } from "@/components/formatadores";
import { CardCitacao } from "@/components/CardCitacao";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export interface ResultadosProps {
  consulta: Consulta | null;
  resultados: UseResultados;
  estadoAtualizacao: EstadoAtualizacao | undefined;
  aoAtualizar: () => void;
  aoVoltar?: () => void;
  mostrarVoltar?: boolean;
  novidadesPendentes?: number;
  aoAbrirNovidades?: () => void;
  className?: string;
}

function Estatistica({
  rotulo,
  valor,
  icone,
}: {
  rotulo: string;
  valor: ReactNode;
  icone: ReactNode;
}) {
  return (
    <div className="rounded-md border bg-white px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
        {icone}
        {rotulo}
      </div>
      <div className="mt-1 truncate text-sm font-medium text-slate-900">{valor}</div>
    </div>
  );
}

/** Área de resultados da pesquisa selecionada. */
export function Resultados({
  consulta,
  resultados,
  estadoAtualizacao,
  aoAtualizar,
  aoVoltar,
  mostrarVoltar,
  novidadesPendentes = 0,
  aoAbrirNovidades,
  className,
}: ResultadosProps) {
  const [revisarAberto, setRevisarAberto] = useState(false);
  const listaRef = useRef<HTMLDivElement>(null);

  const ordenados = useMemo(
    () =>
      [...resultados.resultados].sort((a, b) =>
        (b.data ?? "").localeCompare(a.data ?? "") || b.id - a.id,
      ),
    [resultados.resultados],
  );
  const confirmados = useMemo(
    () => ordenados.filter((resultado) => resultado.status === "confirmado"),
    [ordenados],
  );
  const revisar = useMemo(
    () => ordenados.filter((resultado) => resultado.status !== "confirmado"),
    [ordenados],
  );
  const maisRecente = ordenados[0]?.data ?? null;

  const status = estadoAtualizacao?.status ?? "ocioso";
  const atualizando = status === "atualizando" || status === "naFila";
  const erro = estadoAtualizacao ? estadoAtualizacao.erro : (resultados.estado?.ultimoErro ?? null);
  const ultimaVerificacao =
    estadoAtualizacao?.ultimaVerificacao ?? resultados.estado?.ultimaVerificacao ?? null;

  const assinatura = ordenados.map((resultado) => resultado.id).join(",");

  useGSAP(
    () => {
      const container = listaRef.current;
      if (!container) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const cards = gsap.utils.toArray<HTMLElement>("[data-card-citacao]", container);
        if (cards.length === 0) return;
        // Anima só os primeiros cards visíveis: listas longas não devem parecer lentas.
        gsap.fromTo(
          cards.slice(0, 8),
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.35, stagger: 0.06, ease: "power2.out" },
        );
      });
      return () => mm.revert();
    },
    { scope: listaRef, dependencies: [assinatura] },
  );

  return (
    <section className={cn("flex min-h-0 flex-1 flex-col bg-slate-50/60", className)}>
      <header className="shrink-0 space-y-3 border-b bg-white p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            {mostrarVoltar ? (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 md:hidden"
                onClick={aoVoltar}
                aria-label="Voltar para a lista"
              >
                <ArrowLeft />
              </Button>
            ) : null}
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold text-slate-900">
                {consulta ? consulta.termo : "Resultados"}
              </h1>
              {consulta ? (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant={consulta.ativo ? "sucesso" : "secondary"}>
                    {consulta.ativo ? "Ativa" : "Inativa"}
                  </Badge>
                  {consulta.cpfMascarado ? (
                    <Badge variant="outline">CPF {consulta.cpfMascarado}</Badge>
                  ) : null}
                  <span className="text-xs text-muted-foreground">
                    Janela de {consulta.janelaDias} {plural(consulta.janelaDias, "dia", "dias")}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {novidadesPendentes > 0 && aoAbrirNovidades ? (
              <Button variant="secondary" size="sm" onClick={aoAbrirNovidades}>
                <BellRing />
                {novidadesPendentes} {plural(novidadesPendentes, "nova", "novas")}
              </Button>
            ) : null}
            <Button size="sm" onClick={aoAtualizar} disabled={!consulta || atualizando}>
              <RefreshCw className={cn(atualizando && "animate-spin")} />
              Atualizar agora
            </Button>
          </div>
        </div>

        {consulta ? (
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Estatistica
              rotulo="Total"
              valor={`${ordenados.length} ${plural(ordenados.length, "citação", "citações")}`}
              icone={<Search className="h-3 w-3" />}
            />
            <Estatistica
              rotulo="Citação mais recente"
              valor={maisRecente ? formatarData(maisRecente) : "—"}
              icone={<CalendarDays className="h-3 w-3" />}
            />
            <Estatistica
              rotulo="Última verificação"
              valor={ultimaVerificacao ? formatarDataHora(ultimaVerificacao) : "Nunca"}
              icone={<Clock className="h-3 w-3" />}
            />
            <div className="rounded-md border bg-white px-3 py-2">
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</div>
              <div className="mt-1">
                {atualizando ? (
                  <span className="flex items-center gap-1.5 text-sm font-medium text-primary">
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                    Atualizando…
                  </span>
                ) : erro ? (
                  <span
                    className="flex items-center gap-1.5 text-sm font-medium text-destructive"
                    title={erro}
                  >
                    <CircleX className="h-3.5 w-3.5" />
                    Erro na verificação
                  </span>
                ) : !ultimaVerificacao && status === "ocioso" ? (
                  <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    Aguardando
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                    <CircleCheck className="h-3.5 w-3.5" />
                    Em dia
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </header>

      <ScrollArea className="min-h-0 flex-1 p-4 md:p-5">
        {!consulta ? (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Inbox className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium">Selecione uma pesquisa</p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Escolha um nome na lista ao lado ou cadastre um novo nome para começar a monitorar
                citações no Diário Oficial.
              </p>
            </div>
          </div>
        ) : resultados.erro ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-sm font-medium text-destructive">Não foi possível carregar os resultados.</p>
            <p className="mt-1 text-xs text-destructive/80">{resultados.erro}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void resultados.recarregar()}
            >
              Tentar novamente
            </Button>
          </div>
        ) : resultados.carregando && ordenados.length === 0 ? (
          <div className="space-y-3">
            {[0, 1, 2].map((indice) => (
              <div key={indice} className="h-32 animate-pulse rounded-lg bg-slate-200/70" />
            ))}
          </div>
        ) : ordenados.length === 0 ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Search className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium">Nenhuma citação encontrada</p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Nada nos últimos {consulta.janelaDias} dias. As verificações acontecem
                automaticamente; use “Atualizar agora” para consultar o DOE neste momento.
              </p>
            </div>
          </div>
        ) : (
          <div ref={listaRef} className="space-y-4">
            {confirmados.length > 0 ? (
              <div className="space-y-3">
                {confirmados.map((resultado) => (
                  <div key={resultado.id} data-card-citacao>
                    <CardCitacao resultado={resultado} termo={consulta.termo} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed bg-white p-4 text-center text-xs text-muted-foreground">
                Nenhuma correspondência confirmada. Veja a seção “Revisar” abaixo.
              </p>
            )}

            {revisar.length > 0 ? (
              <section className="space-y-2">
                <button
                  type="button"
                  onClick={() => setRevisarAberto((aberto) => !aberto)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border bg-white px-3 py-2 text-left"
                  aria-expanded={revisarAberto}
                >
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <ChevronRight
                      className={cn(
                        "h-4 w-4 text-muted-foreground transition-transform",
                        revisarAberto && "rotate-90",
                      )}
                    />
                    Revisar
                    <Badge variant="alerta">{revisar.length}</Badge>
                  </span>
                  <span className="hidden text-xs text-muted-foreground sm:inline">
                    Correspondências que precisam de atenção
                  </span>
                </button>
                {revisarAberto ? (
                  <div className="space-y-3">
                    {revisar.map((resultado) => (
                      <div key={resultado.id} data-card-citacao>
                        <CardCitacao resultado={resultado} termo={consulta.termo} />
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>
        )}
      </ScrollArea>
    </section>
  );
}
