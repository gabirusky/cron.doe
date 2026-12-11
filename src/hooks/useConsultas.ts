import { useCallback, useEffect, useRef, useState } from "react";
import { obterBanco } from "@/lib/db";
import type { Consulta } from "@/lib/contratos";
import { mensagemErro } from "@/components/formatadores";

export type PatchConsulta = Partial<
  Pick<Consulta, "termo" | "ativo" | "janelaDias" | "intervaloMin" | "notificar">
>;

export interface UseConsultas {
  consultas: Consulta[];
  contagens: Record<number, number>;
  carregando: boolean;
  erro: string | null;
  recarregar: () => Promise<void>;
  recarregarContagens: () => Promise<void>;
  adicionar: (termo: string, cpf?: string | null) => Promise<Consulta>;
  atualizar: (id: number, patch: PatchConsulta) => Promise<void>;
  excluir: (id: number) => Promise<void>;
}

/** Carrega e mantém a lista de pesquisas cadastradas. */
export function useConsultas(): UseConsultas {
  const [consultas, setConsultas] = useState<Consulta[]>([]);
  const [contagens, setContagens] = useState<Record<number, number>>({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const montado = useRef(true);

  const recarregar = useCallback(async () => {
    setCarregando(true);
    try {
      const banco = await obterBanco();
      const [lista, mapa] = await Promise.all([banco.listarConsultas(), banco.contarNovasTodas()]);
      if (!montado.current) return;
      setConsultas(lista);
      setContagens(mapa);
      setErro(null);
    } catch (e) {
      if (montado.current) setErro(mensagemErro(e));
    } finally {
      if (montado.current) setCarregando(false);
    }
  }, []);

  const recarregarContagens = useCallback(async () => {
    try {
      const banco = await obterBanco();
      const mapa = await banco.contarNovasTodas();
      if (montado.current) setContagens(mapa);
    } catch {
      // Contagens são um indicador secundário; falhas silenciosas não bloqueiam a interface.
    }
  }, []);

  const adicionar = useCallback(
    async (termo: string, cpf: string | null = null): Promise<Consulta> => {
      const banco = await obterBanco();
      const consulta = await banco.criarConsulta({ termo, cpf });
      await recarregar();
      return consulta;
    },
    [recarregar],
  );

  const atualizar = useCallback(
    async (id: number, patch: PatchConsulta) => {
      const banco = await obterBanco();
      await banco.atualizarConsulta(id, patch);
      await recarregar();
    },
    [recarregar],
  );

  const excluir = useCallback(
    async (id: number) => {
      const banco = await obterBanco();
      await banco.excluirConsulta(id);
      await recarregar();
    },
    [recarregar],
  );

  useEffect(() => {
    montado.current = true;
    void recarregar();
    return () => {
      montado.current = false;
    };
  }, [recarregar]);

  return {
    consultas,
    contagens,
    carregando,
    erro,
    recarregar,
    recarregarContagens,
    adicionar,
    atualizar,
    excluir,
  };
}
