import { isTauri } from "@tauri-apps/api/core";
import type { BancoDoe } from "@/lib/contratos";
import { BancoMemoria, type PersistenciaMemoria } from "./emMemoria";

const CHAVE_NAVEGADOR = "auto-search-doe:banco";

let bancoPromise: Promise<BancoDoe> | null = null;

/** Persiste o banco no localStorage quando o app roda no navegador. */
function criarPersistenciaNavegador(): PersistenciaMemoria | undefined {
  try {
    if (typeof localStorage === "undefined") return undefined;
    return {
      carregar: () => localStorage.getItem(CHAVE_NAVEGADOR),
      salvar: (json) => localStorage.setItem(CHAVE_NAVEGADOR, json),
      remover: () => localStorage.removeItem(CHAVE_NAVEGADOR),
    };
  } catch {
    return undefined;
  }
}

async function criarBanco(): Promise<BancoDoe> {
  if (isTauri()) {
    // Import dinâmico: o plugin SQL só é carregado quando há Tauri.
    const { BancoSql } = await import("./bancoSql");
    return BancoSql.abrir();
  }

  console.warn(
    "[db] Ambiente sem Tauri: usando banco em memória com persistência no navegador.",
  );
  return new BancoMemoria(criarPersistenciaNavegador());
}

/**
 * Retorna o banco local (singleton).
 * Em Tauri: SQLite via plugin; no navegador: implementação em memória.
 */
export function obterBanco(): Promise<BancoDoe> {
  if (!bancoPromise) {
    bancoPromise = criarBanco().catch((erro: unknown) => {
      // Permite tentar novamente depois de uma falha de inicialização.
      bancoPromise = null;
      throw erro;
    });
  }
  return bancoPromise;
}

/** Limpa o singleton; usado apenas em testes. */
export function resetarBancoParaTestes(): void {
  bancoPromise = null;
}
