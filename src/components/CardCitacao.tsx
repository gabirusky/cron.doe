import { useMemo } from "react";
import { CalendarDays, ExternalLink, Landmark } from "lucide-react";
import type { ResultadoDoe } from "@/lib/contratos";
import { normalizarTexto, ehConectivoNome, tokensSignificativos } from "@/lib/texto";
import { abrirLinkExterno, formatarData } from "@/components/formatadores";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface TrechoDestacadoProps {
  trecho: string;
  termo: string;
  className?: string;
}

/**
 * Índices das partes do trecho que formam a primeira ocorrência da sequência
 * do nome (tokens na ordem, com conectivos no meio). Vazio quando não há
 * sequência completa.
 */
function indicesDaSequencia(trecho: string, termo: string): Set<number> {
  const alvo = tokensSignificativos(termo);
  if (alvo.length === 0) return new Set();

  const palavras: { indice: number; valor: string }[] = [];
  trecho.split(/(\s+)/).forEach((parte, indice) => {
    for (const pedaco of parte.split(/[^\p{L}\p{N}]+/u)) {
      const valor = normalizarTexto(pedaco);
      if (valor) palavras.push({ indice, valor });
    }
  });

  for (let inicio = 0; inicio < palavras.length; inicio += 1) {
    if (palavras[inicio].valor !== alvo[0]) continue;

    let posicaoAlvo = 1;
    let ultimoIndice = inicio;
    for (let atual = inicio + 1; atual < palavras.length && posicaoAlvo < alvo.length; atual += 1) {
      const valor = palavras[atual].valor;
      if (valor === alvo[posicaoAlvo]) {
        posicaoAlvo += 1;
        ultimoIndice = atual;
      } else if (!ehConectivoNome(valor)) {
        break;
      }
    }

    if (posicaoAlvo === alvo.length) {
      const marcados = new Set<number>();
      for (let posicao = inicio; posicao <= ultimoIndice; posicao += 1) {
        marcados.add(palavras[posicao].indice);
      }
      return marcados;
    }
  }

  return new Set();
}

/** Trecho da publicação com a sequência do nome pesquisado em destaque. */
export function TrechoDestacado({ trecho, termo, className }: TrechoDestacadoProps) {
  const destacados = useMemo(() => indicesDaSequencia(trecho, termo), [trecho, termo]);
  const partes = trecho.split(/(\s+)/);
  return (
    <p className={cn("text-sm leading-relaxed text-slate-600", className)}>
      {partes.map((parte, indice) => {
        if (destacados.has(indice)) {
          return (
            <mark
              key={indice}
              className="rounded-sm bg-amber-100 px-0.5 font-medium text-slate-900"
            >
              {parte}
            </mark>
          );
        }
        return <span key={indice}>{parte}</span>;
      })}
    </p>
  );
}

interface CardCitacaoProps {
  resultado: ResultadoDoe;
  termo: string;
  className?: string;
}

/** Cartão de uma citação encontrada no Diário Oficial. */
export function CardCitacao({ resultado, termo, className }: CardCitacaoProps) {
  const confirmado = resultado.status === "confirmado";
  return (
    <Card className={cn("transition-shadow hover:shadow-md", className)}>
      <CardHeader className="space-y-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>{formatarData(resultado.data)}</span>
          </div>
          <Badge variant={confirmado ? "sucesso" : "alerta"}>
            {confirmado ? "Confirmado" : "Revisar"}
          </Badge>
        </div>
        <h3 className="text-sm font-semibold leading-snug text-slate-900">{resultado.titulo}</h3>
      </CardHeader>
      <CardContent className="space-y-3">
        <TrechoDestacado trecho={resultado.trecho} termo={termo} />
        {resultado.hierarquia ? (
          <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="leading-snug">{resultado.hierarquia}</span>
          </div>
        ) : null}
        <div className="flex justify-end border-t pt-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void abrirLinkExterno(resultado.url).catch(() => undefined);
            }}
            disabled={!resultado.url}
          >
            <ExternalLink />
            Abrir publicação
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
