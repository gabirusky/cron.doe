// Migrações do banco local (SQLite via plugin @tauri-apps/plugin-sql).
// Todas as instruções são idempotentes (IF NOT EXISTS), então podem ser
// executadas a cada inicialização sem risco de perda de dados.

/**
 * Executor SQL mínimo aceito pelas migrações.
 * O `Database` do plugin satisfaz esta interface estruturalmente,
 * o que permite testar as migrações com um executor falso.
 */
export interface ExecutorSql {
  execute(sql: string, valores?: unknown[]): Promise<unknown>;
  select<T>(sql: string, valores?: unknown[]): Promise<T>;
}

/** Versão atual do esquema, gravada em config('schema_version'). */
export const SCHEMA_VERSION = 1;

/**
 * Instruções de criação do esquema, na ordem de execução.
 * Mantenha cada instrução isolada: o plugin executa uma por vez.
 */
export const MIGRACOES: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS consultas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    termo TEXT NOT NULL,
    termo_normalizado TEXT NOT NULL,
    cpf_hash TEXT,
    cpf_mascarado TEXT,
    ativo INTEGER NOT NULL DEFAULT 1,
    janela_dias INTEGER NOT NULL DEFAULT 30,
    intervalo_min INTEGER NOT NULL DEFAULT 30,
    notificar INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT NOT NULL,
    atualizado_em TEXT NOT NULL,
    UNIQUE(termo_normalizado, cpf_hash)
  )`,

  `CREATE TABLE IF NOT EXISTS resultados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    consulta_id INTEGER NOT NULL REFERENCES consultas(id) ON DELETE CASCADE,
    publication_id TEXT NOT NULL,
    data TEXT,
    titulo TEXT,
    trecho TEXT,
    hierarquia TEXT,
    url TEXT,
    status TEXT NOT NULL,
    visto INTEGER NOT NULL DEFAULT 0,
    notificado INTEGER NOT NULL DEFAULT 0,
    coletado_em TEXT NOT NULL,
    UNIQUE(consulta_id, publication_id)
  )`,

  `CREATE TABLE IF NOT EXISTS estado_sync (
    consulta_id INTEGER PRIMARY KEY REFERENCES consultas(id) ON DELETE CASCADE,
    ultima_verificacao TEXT,
    ultimo_total INTEGER,
    ultimo_erro TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS config (
    chave TEXT PRIMARY KEY,
    valor TEXT
  )`,

  `CREATE INDEX IF NOT EXISTS idx_resultados_consulta_publicacao
    ON resultados(consulta_id, publication_id)`,

  `CREATE INDEX IF NOT EXISTS idx_resultados_consulta_data
    ON resultados(consulta_id, data DESC)`,

  `CREATE INDEX IF NOT EXISTS idx_consultas_termo_normalizado
    ON consultas(termo_normalizado)`,
];

/**
 * Aplica o esquema e registra a versão em config('schema_version').
 * É seguro chamar várias vezes.
 */
export async function aplicarMigracoes(db: ExecutorSql): Promise<void> {
  for (const sql of MIGRACOES) {
    await db.execute(sql);
  }

  await db.execute(
    `INSERT INTO config (chave, valor) VALUES ('schema_version', $1)
     ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`,
    [String(SCHEMA_VERSION)],
  );
}
