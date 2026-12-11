import { useCallback, useEffect, useState } from "react";
import { obterBanco } from "@/lib/db";
import { mensagemErro } from "@/components/formatadores";

/** Chave usada na tabela `config` para persistir o onboarding. */
export const CHAVE_PRIMEIRO_ACESSO = "onboarding.status";

export type StatusPrimeiroAcesso = "pending" | "completed" | "dismissed";

/** Converte o valor persistido em um status conhecido (desconhecido = pendente). */
export function interpretarStatusPrimeiroAcesso(valor: string | null): StatusPrimeiroAcesso {
  return valor === "completed" || valor === "dismissed" ? valor : "pending";
}

export interface UsePrimeiroAcesso {
  status: StatusPrimeiroAcesso;
  carregando: boolean;
  erro: string | null;
  definirStatus: (status: StatusPrimeiroAcesso) => Promise<void>;
  concluir: () => Promise<void>;
  dispensar: () => Promise<void>;
}

/**
 * Lê e grava o estado do onboarding de primeiro acesso.
 * Funciona no navegador/PWA (localStorage via BancoMemoria) e no Tauri (SQLite).
 */
export function usePrimeiroAcesso(): UsePrimeiroAcesso {
  const [status, setStatus] = useState<StatusPrimeiroAcesso>("pending");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      try {
        const banco = await obterBanco();
        const valor = await banco.obterConfig(CHAVE_PRIMEIRO_ACESSO);
        if (ativo) setStatus(interpretarStatusPrimeiroAcesso(valor));
      } catch (e) {
        if (ativo) setErro(mensagemErro(e));
      } finally {
        if (ativo) setCarregando(false);
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  const definirStatus = useCallback(async (novo: StatusPrimeiroAcesso) => {
    const banco = await obterBanco();
    await banco.salvarConfig(CHAVE_PRIMEIRO_ACESSO, novo);
    setStatus(novo);
  }, []);

  const concluir = useCallback(() => definirStatus("completed"), [definirStatus]);
  const dispensar = useCallback(() => definirStatus("dismissed"), [definirStatus]);

  return { status, carregando, erro, definirStatus, concluir, dispensar };
}
