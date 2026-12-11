import { useCallback, useEffect, useRef, useState } from "react";
import type { ResultadoDoe } from "@/lib/contratos";

export interface OpcoesNovidades {
  /** Identificador do contexto (por exemplo, a pesquisa selecionada). Reinicia a fila ao mudar. */
  chave?: number | null;
  /** Indica que o primeiro lote do contexto ainda está carregando. */
  carregando?: boolean;
  autoAbrir?: boolean;
  aoMarcarVistos?: (ids: number[]) => Promise<void> | void;
}

export interface UseNovidades {
  aberto: boolean;
  fila: ResultadoDoe[];
  indice: number;
  atual: ResultadoDoe | null;
  total: number;
  abrir: (itens?: ResultadoDoe[]) => void;
  fechar: () => void;
  mudarAberto: (aberto: boolean) => void;
  proxima: () => void;
  anterior: () => void;
  marcarAtualComoVisto: () => Promise<void>;
  marcarTudoComoVisto: () => Promise<void>;
}

/**
 * Detecta novas citações comparando os publicationId já conhecidos
 * e mantém a fila exibida no diálogo passo a passo.
 */
export function useNovidades(resultados: ResultadoDoe[], opcoes: OpcoesNovidades = {}): UseNovidades {
  const { chave = null, autoAbrir = true, carregando = false } = opcoes;
  const [aberto, setAberto] = useState(false);
  const [fila, setFila] = useState<ResultadoDoe[]>([]);
  const [indice, setIndice] = useState(0);
  const conhecidosRef = useRef<Set<string> | null>(null);
  const opcoesRef = useRef(opcoes);

  useEffect(() => {
    opcoesRef.current = opcoes;
  }, [opcoes]);

  // Troca de pesquisa: zera a fila para não misturar novidades de nomes diferentes.
  useEffect(() => {
    conhecidosRef.current = null;
    setFila([]);
    setIndice(0);
    setAberto(false);
  }, [chave]);

  useEffect(() => {
    const todos = new Set(resultados.map((resultado) => resultado.publicationId));
    if (conhecidosRef.current === null) {
      // Aguarda o primeiro lote terminar de carregar para não tratar o histórico como novidade.
      if (carregando) return;
      conhecidosRef.current = todos;
      return;
    }
    const conhecidos = conhecidosRef.current;
    const novos = resultados.filter(
      (resultado) => !resultado.visto && !conhecidos.has(resultado.publicationId),
    );
    conhecidosRef.current = new Set([...conhecidos, ...todos]);
    if (novos.length === 0) return;
    setFila((anteriores) => {
      const existentes = new Set(anteriores.map((resultado) => resultado.publicationId));
      return [...anteriores, ...novos.filter((resultado) => !existentes.has(resultado.publicationId))];
    });
    if (autoAbrir) setAberto(true);
  }, [resultados, autoAbrir, carregando]);

  const abrir = useCallback((itens?: ResultadoDoe[]) => {
    if (itens) setFila(itens);
    setIndice(0);
    setAberto(true);
  }, []);

  const fechar = useCallback(() => setAberto(false), []);

  const mudarAberto = useCallback((valor: boolean) => setAberto(valor), []);

  const proxima = useCallback(() => {
    setIndice((atual) => Math.min(atual + 1, Math.max(0, fila.length - 1)));
  }, [fila.length]);

  const anterior = useCallback(() => {
    setIndice((atual) => Math.max(0, atual - 1));
  }, []);

  const marcarAtualComoVisto = useCallback(async () => {
    const alvo = fila[indice];
    if (!alvo) return;
    await opcoesRef.current.aoMarcarVistos?.([alvo.id]);
    const restantes = fila.filter((resultado) => resultado.id !== alvo.id);
    setFila(restantes);
    setIndice(Math.min(indice, Math.max(0, restantes.length - 1)));
    if (restantes.length === 0) setAberto(false);
  }, [fila, indice]);

  const marcarTudoComoVisto = useCallback(async () => {
    const ids = fila.map((resultado) => resultado.id);
    if (ids.length > 0) await opcoesRef.current.aoMarcarVistos?.(ids);
    setFila([]);
    setIndice(0);
    setAberto(false);
  }, [fila]);

  return {
    aberto,
    fila,
    indice,
    atual: fila[indice] ?? null,
    total: fila.length,
    abrir,
    fechar,
    mudarAberto,
    proxima,
    anterior,
    marcarAtualComoVisto,
    marcarTudoComoVisto,
  };
}
