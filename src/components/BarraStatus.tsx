import { Database, LoaderCircle, ShieldCheck } from "lucide-react";
import { formatarDataHora, plural } from "@/components/formatadores";

interface BarraStatusProps {
  totalPesquisas: number;
  totalNovidades: number;
  processando: number;
  ultimaVerificacao: string | null;
}

/** Rodapé com o estado geral do aplicativo. */
export function BarraStatus({
  totalPesquisas,
  totalNovidades,
  processando,
  ultimaVerificacao,
}: BarraStatusProps) {
  return (
    <footer className="flex h-8 shrink-0 items-center justify-between gap-3 border-t bg-muted/40 px-3 text-[11px] text-muted-foreground">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex items-center gap-1.5">
          <Database className="h-3 w-3" />
          Dados salvos localmente
        </span>
        <span className="hidden sm:inline">
          {totalPesquisas} {plural(totalPesquisas, "pesquisa", "pesquisas")}
        </span>
        {totalNovidades > 0 ? (
          <span className="font-medium text-primary">
            {totalNovidades} {plural(totalNovidades, "novidade", "novidades")}
          </span>
        ) : null}
      </div>
      <div className="flex min-w-0 items-center gap-3">
        {processando > 0 ? (
          <span className="flex items-center gap-1.5 text-primary">
            <LoaderCircle className="h-3 w-3 animate-spin" />
            Atualizando {processando} {plural(processando, "pesquisa", "pesquisas")}…
          </span>
        ) : (
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3 w-3" />
            Pronto
          </span>
        )}
        <span className="hidden md:inline">
          Última verificação: {ultimaVerificacao ? formatarDataHora(ultimaVerificacao) : "nunca"}
        </span>
      </div>
    </footer>
  );
}
