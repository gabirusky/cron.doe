import { describe, expect, it } from "vitest";
import { aplicarMigracoes, MIGRACOES, SCHEMA_VERSION } from "./migracoes";
import type { ExecutorSql } from "./migracoes";

class ExecutorFalso implements ExecutorSql {
  execucoes: { sql: string; valores?: unknown[] }[] = [];

  async execute(sql: string, valores?: unknown[]): Promise<unknown> {
    this.execucoes.push({ sql, valores });
    return { rowsAffected: 0 };
  }

  async select<T>(): Promise<T> {
    return [] as unknown as T;
  }
}

describe("migrações", () => {
  it("cria as quatro tabelas e os três índices", () => {
    const tabelas = ["consultas", "resultados", "estado_sync", "config"];
    const indices = [
      "idx_resultados_consulta_publicacao",
      "idx_resultados_consulta_data",
      "idx_consultas_termo_normalizado",
    ];

    for (const tabela of tabelas) {
      expect(MIGRACOES.some((sql) => sql.includes(`CREATE TABLE IF NOT EXISTS ${tabela}`))).toBe(true);
    }
    for (const indice of indices) {
      expect(MIGRACOES.some((sql) => sql.includes(`CREATE INDEX IF NOT EXISTS ${indice}`))).toBe(true);
    }
  });

  it("é idempotente: todas as instruções usam IF NOT EXISTS", () => {
    for (const sql of MIGRACOES) {
      expect(sql).toContain("IF NOT EXISTS");
    }
  });

  it("registra a versão do esquema em config", async () => {
    const executor = new ExecutorFalso();

    await aplicarMigracoes(executor);

    expect(executor.execucoes).toHaveLength(MIGRACOES.length + 1);
    const ultima = executor.execucoes.at(-1)!;
    expect(ultima.sql).toContain("schema_version");
    expect(ultima.valores).toEqual([String(SCHEMA_VERSION)]);
  });

  it("pode ser aplicada mais de uma vez", async () => {
    const executor = new ExecutorFalso();

    await aplicarMigracoes(executor);
    await aplicarMigracoes(executor);

    expect(executor.execucoes).toHaveLength((MIGRACOES.length + 1) * 2);
  });
});
