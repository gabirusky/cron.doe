import { useCallback, useEffect, useRef, useState } from "react";
import { obterBanco } from "@/lib/db";
import type { EstadoSync, ResultadoDoe } from "@/lib/contratos";
import { mensagemErro } from "@/components/formatadores";

export interface UseResultados {
  resultados: ResultadoDoe[];
  estado: EstadoSync | null;
  carregando: boolean;
  erro: string | null;
  recarregar: () => Promise<void>;
  marcarVistos: (ids?: number[]) => Promise<void>;
}

/** Carrega os resultados de uma pesquisa e o estado da última sincronização. */
export function useResultados(consultaId: number | null): UseResultados {
  const [resultados, setResultados] = useState<ResultadoDoe[]>([]);
  const [estado, setEstado] = useState<EstadoSync | null>(null);
  const [carregando, setCarregando] = useState(consultaId !== null);
  const [erro, setErro] = useState<string | null>(null);
  const [idCarregado, setIdCarregado] = useState<number | null>(consultaId);
  const pedidoAtual = useRef(0);

  // Ao trocar de pesquisa, descarta imediatamente os dados do nome anterior.
  if (idCarregado !== consultaId) {
    setIdCarregado(consultaId);
    setResultados([]);
    setEstado(null);
    setErro(null);
    setCarregando(consultaId !== null);
  }

  const recarregar = useCallback(async () => {
    if (consultaId === null) {
      pedidoAtual.current += 1;
      setResultados([]);
      setEstado(null);
      setErro(null);
      setCarregando(false);
      return;
    }
    const pedido = ++pedidoAtual.current;
    setCarregando(true);
    try {
      const banco = await obterBanco();
      const [lista, estadoSync] = await Promise.all([
        banco.listarResultados(consultaId),
        banco.obterEstado(consultaId),
      ]);
      if (pedido !== pedidoAtual.current) return;
      setResultados(lista);
      setEstado(estadoSync);
      setErro(null);
    } catch (e) {
      if (pedido === pedidoAtual.current) setErro(mensagemErro(e));
    } finally {
      if (pedido === pedidoAtual.current) setCarregando(false);
    }
  }, [consultaId]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const marcarVistos = useCallback(
    async (ids?: number[]) => {
      if (consultaId === null) return;
      const banco = await obterBanco();
      await banco.marcarVistos(consultaId, ids);
      setResultados((anteriores) =>
        anteriores.map((resultado) => {
          if (ids && !ids.includes(resultado.id)) return resultado;
          return { ...resultado, visto: true };
        }),
      );
    },
    [consultaId],
  );

  return { resultados, estado, carregando, erro, recarregar, marcarVistos };
}
