import { useCallback, useEffect, useRef, useState } from "react";
import { obterBanco } from "@/lib/db";
import { buscarPorVariantes, classificarPublicacao } from "@/lib/doe";
import type { Consulta, DoePublicacao, NovoResultado, ResultadoDoe, StatusCorrespondencia } from "@/lib/contratos";
import { diaLimite, mensagemErro, minutosDesde } from "@/components/formatadores";

export type StatusAtualizacao = "ocioso" | "naFila" | "atualizando" | "ok" | "erro";

export interface EstadoAtualizacao {
  status: StatusAtualizacao;
  ultimaVerificacao: string | null;
  novos: number;
  erro: string | null;
}

export interface OpcoesAtualizacao {
  /** Intervalo mínimo global entre verificações do mesmo nome, em minutos. */
  intervaloMinimoMin?: number;
  /** Chamado depois de salvar novas citações ainda não notificadas. */
  aoNovosResultados?: (consulta: Consulta, resultados: ResultadoDoe[]) => void;
}

export interface UseAtualizacao {
  estados: Record<number, EstadoAtualizacao>;
  atualizar: (consultaId: number, forcar?: boolean) => void;
  atualizarTodas: () => void;
  processando: number;
}

const CONCORRENCIA = 2;
const INTERVALO_MINIMO_PADRAO = 5;

/**
 * Fila de sincronização com concorrência limitada.
 * Cada nome respeita um intervalo mínimo entre consultas ao DOe.
 */
export function useAtualizacao(consultas: Consulta[], opcoes: OpcoesAtualizacao = {}): UseAtualizacao {
  const [estados, setEstados] = useState<Record<number, EstadoAtualizacao>>({});
  const [processando, setProcessando] = useState(0);

  const filaRef = useRef<{ id: number; forcar: boolean }[]>([]);
  const naFilaRef = useRef<Set<number>>(new Set());
  const executandoRef = useRef<Set<number>>(new Set());
  const consultasRef = useRef(consultas);
  const opcoesRef = useRef(opcoes);
  const canceladosRef = useRef<Map<number, AbortController>>(new Map());
  const montadoRef = useRef(true);
  const agendadosRef = useRef<Set<number>>(new Set());
  const geracaoRef = useRef(0);

  useEffect(() => {
    consultasRef.current = consultas;
  }, [consultas]);

  useEffect(() => {
    opcoesRef.current = opcoes;
  }, [opcoes]);

  const definirEstado = useCallback((id: number, patch: Partial<EstadoAtualizacao>) => {
    if (!montadoRef.current) return;
    setEstados((anteriores) => {
      const base: EstadoAtualizacao = anteriores[id] ?? {
        status: "ocioso",
        ultimaVerificacao: null,
        novos: 0,
        erro: null,
      };
      return { ...anteriores, [id]: { ...base, ...patch } };
    });
  }, []);

  const executar = useCallback(
    async (id: number, forcar: boolean) => {
      const geracao = geracaoRef.current;
      const consulta = consultasRef.current.find((item) => item.id === id);
      if (!consulta || !consulta.ativo) {
        definirEstado(id, { status: "ocioso" });
        return;
      }

      const banco = await obterBanco();
      const estadoAnterior = await banco.obterEstado(id);
      const intervalo = Math.max(
        INTERVALO_MINIMO_PADRAO,
        opcoesRef.current.intervaloMinimoMin ?? INTERVALO_MINIMO_PADRAO,
        consulta.intervaloMin || 0,
      );
      const minutos = minutosDesde(estadoAnterior?.ultimaVerificacao);
      if (!forcar && minutos !== null && minutos < intervalo) {
        definirEstado(id, {
          status: "ok",
          ultimaVerificacao: estadoAnterior?.ultimaVerificacao ?? null,
          erro: null,
        });
        return;
      }

      const controlador = new AbortController();
      canceladosRef.current.set(id, controlador);
      definirEstado(id, { status: "atualizando", erro: null });

      try {
        const de = diaLimite(consulta.janelaDias);
        const ate = diaLimite(0);
        const resposta: unknown = await buscarPorVariantes(
          consulta.termo,
          de,
          ate,
          controlador.signal,
        );
        const publicacoes = extrairPublicacoes(resposta);

        const novos: NovoResultado[] = [];
        for (const publicacao of publicacoes) {
          const status = normalizarStatus(classificarPublicacao(publicacao, consulta.termo));
          if (!status) continue;
          novos.push({
            publicationId: publicacao.id,
            data: publicacao.data,
            titulo: publicacao.titulo,
            trecho: publicacao.trecho,
            hierarquia: publicacao.hierarquia,
            url: publicacao.url,
            // O banco guarda apenas hash/máscara do CPF; a classificação usa o nome.
            status,
          });
        }

        const salvos = await banco.salvarResultados(id, novos);
        const agora = new Date().toISOString();
        await banco.salvarEstado({
          consultaId: id,
          ultimaVerificacao: agora,
          ultimoTotal: publicacoes.length,
          ultimoErro: null,
        });
        definirEstado(id, { status: "ok", ultimaVerificacao: agora, novos: salvos, erro: null });

        if (salvos > 0) {
          const pendentes = (await banco.listarNaoNotificados()).filter(
            (resultado) => resultado.consultaId === id,
          );
          if (pendentes.length > 0) {
            opcoesRef.current.aoNovosResultados?.(consulta, pendentes);
            await banco.marcarNotificados(pendentes.map((resultado) => resultado.id));
          }
        }
      } catch (e) {
        if (controlador.signal.aborted) {
          definirEstado(id, { status: "ocioso" });
          return;
        }
        const mensagem = mensagemErro(e);
        try {
          await banco.salvarEstado({
            consultaId: id,
            ultimaVerificacao: estadoAnterior?.ultimaVerificacao ?? null,
            ultimoTotal: estadoAnterior?.ultimoTotal ?? null,
            ultimoErro: mensagem,
          });
        } catch {
          // Se nem o estado puder ser salvo, ainda assim mostramos o erro na interface.
        }
        definirEstado(id, {
          status: "erro",
          erro: mensagem,
          ultimaVerificacao: estadoAnterior?.ultimaVerificacao ?? null,
        });
      } finally {
        if (geracao === geracaoRef.current) canceladosRef.current.delete(id);
      }
    },
    [definirEstado],
  );

  const bombear = useCallback(() => {
    while (executandoRef.current.size < CONCORRENCIA && filaRef.current.length > 0) {
      const proximo = filaRef.current.shift();
      if (!proximo) break;
      naFilaRef.current.delete(proximo.id);
      executandoRef.current.add(proximo.id);
      if (montadoRef.current) setProcessando(executandoRef.current.size);
      const geracao = geracaoRef.current;
      void executar(proximo.id, proximo.forcar).finally(() => {
        if (geracao !== geracaoRef.current) return;
        executandoRef.current.delete(proximo.id);
        if (montadoRef.current) setProcessando(executandoRef.current.size);
        bombear();
      });
    }
  }, [executar]);

  const atualizar = useCallback(
    (consultaId: number, forcar = false) => {
      if (naFilaRef.current.has(consultaId)) {
        if (forcar) {
          const item = filaRef.current.find((entrada) => entrada.id === consultaId);
          if (item) item.forcar = true;
        }
        return;
      }
      if (executandoRef.current.has(consultaId)) return;
      filaRef.current.push({ id: consultaId, forcar });
      naFilaRef.current.add(consultaId);
      definirEstado(consultaId, { status: "naFila" });
      bombear();
    },
    [bombear, definirEstado],
  );

  const atualizarTodas = useCallback(() => {
    consultas
      .filter((consulta) => consulta.ativo)
      .forEach((consulta) => atualizar(consulta.id));
  }, [atualizar, consultas]);

  // Agenda uma verificação para cada nome ativo ainda não visto nesta sessão.
  useEffect(() => {
    for (const consulta of consultas) {
      if (!consulta.ativo || agendadosRef.current.has(consulta.id)) continue;
      agendadosRef.current.add(consulta.id);
      atualizar(consulta.id);
    }
  }, [atualizar, consultas]);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      geracaoRef.current += 1;
      canceladosRef.current.forEach((controlador) => controlador.abort());
      canceladosRef.current.clear();
      filaRef.current = [];
      naFilaRef.current.clear();
      executandoRef.current.clear();
      agendadosRef.current.clear();
    };
  }, []);

  return { estados, atualizar, atualizarTodas, processando };
}

/** Aceita tanto um array de publicações quanto uma resposta paginada. */
function extrairPublicacoes(resposta: unknown): DoePublicacao[] {
  if (Array.isArray(resposta)) return resposta as DoePublicacao[];
  if (
    resposta &&
    typeof resposta === "object" &&
    "items" in resposta &&
    Array.isArray((resposta as { items: unknown }).items)
  ) {
    return (resposta as { items: DoePublicacao[] }).items;
  }
  return [];
}

/** Normaliza o retorno da classificação para o status usado pelo banco. */
function normalizarStatus(bruto: unknown): StatusCorrespondencia | null {
  if (bruto === "confirmado" || bruto === "revisar") return bruto;
  if (bruto && typeof bruto === "object" && "status" in bruto) {
    const valor = (bruto as { status?: unknown }).status;
    if (valor === "confirmado" || valor === "revisar") return valor;
  }
  return null;
}
