import type Database from "@tauri-apps/plugin-sql";
import type {
  BancoDoe,
  Consulta,
  EstadoSync,
  NovaConsulta,
  NovoResultado,
  ResultadoDoe,
  StatusCorrespondencia,
} from "@/lib/contratos";
import { normalizarTexto } from "@/lib/texto";
import { hashCpf, mascararCpf } from "@/lib/doe";
import { aplicarMigracoes } from "./migracoes";
import type { ExportacaoBanco } from "./tipos";

// Linhas cruas do SQLite (snake_case, booleanos como 0/1).
interface LinhaConsulta {
  id: number;
  termo: string;
  termo_normalizado: string;
  cpf_hash: string | null;
  cpf_mascarado: string | null;
  ativo: number;
  janela_dias: number;
  intervalo_min: number;
  notificar: number;
  criado_em: string;
  atualizado_em: string;
}

interface LinhaResultado {
  id: number;
  consulta_id: number;
  publication_id: string;
  data: string | null;
  titulo: string | null;
  trecho: string | null;
  hierarquia: string | null;
  url: string | null;
  status: string;
  visto: number;
  notificado: number;
  coletado_em: string;
}

interface LinhaEstado {
  consulta_id: number;
  ultima_verificacao: string | null;
  ultimo_total: number | null;
  ultimo_erro: string | null;
}

function mapearConsulta(linha: LinhaConsulta): Consulta {
  return {
    id: linha.id,
    termo: linha.termo,
    termoNormalizado: linha.termo_normalizado,
    cpfHash: linha.cpf_hash,
    cpfMascarado: linha.cpf_mascarado,
    ativo: linha.ativo === 1,
    janelaDias: linha.janela_dias,
    intervaloMin: linha.intervalo_min,
    notificar: linha.notificar === 1,
    criadoEm: linha.criado_em,
    atualizadoEm: linha.atualizado_em,
  };
}

// Colunas opcionais NULL viram string vazia para respeitar o contrato.
function mapearResultado(linha: LinhaResultado): ResultadoDoe {
  return {
    id: linha.id,
    consultaId: linha.consulta_id,
    publicationId: linha.publication_id,
    data: linha.data ?? "",
    titulo: linha.titulo ?? "",
    trecho: linha.trecho ?? "",
    hierarquia: linha.hierarquia ?? "",
    url: linha.url ?? "",
    status: linha.status as StatusCorrespondencia,
    visto: linha.visto === 1,
    notificado: linha.notificado === 1,
    coletadoEm: linha.coletado_em,
  };
}

function mapearEstado(linha: LinhaEstado): EstadoSync {
  return {
    consultaId: linha.consulta_id,
    ultimaVerificacao: linha.ultima_verificacao,
    ultimoTotal: linha.ultimo_total,
    ultimoErro: linha.ultimo_erro,
  };
}

/** Implementação de BancoDoe sobre o SQLite do plugin Tauri. */
export class BancoSql implements BancoDoe {
  private readonly db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  /** Carrega o arquivo SQLite do app e aplica as migrações. */
  static async abrir(caminho = "sqlite:doe.db"): Promise<BancoSql> {
    // Import dinâmico: o módulo do plugin só existe em ambiente Tauri.
    const { default: DatabasePlugin } = await import("@tauri-apps/plugin-sql");
    const db = await DatabasePlugin.load(caminho);
    await aplicarMigracoes(db);
    return new BancoSql(db);
  }

  async listarConsultas(): Promise<Consulta[]> {
    const linhas = await this.db.select<LinhaConsulta[]>("SELECT * FROM consultas ORDER BY id ASC");
    return linhas.map(mapearConsulta);
  }

  async obterConsulta(id: number): Promise<Consulta | null> {
    const linhas = await this.db.select<LinhaConsulta[]>("SELECT * FROM consultas WHERE id = $1", [id]);
    return linhas.length > 0 ? mapearConsulta(linhas[0]) : null;
  }

  async criarConsulta(input: NovaConsulta): Promise<Consulta> {
    const termo = input.termo.trim();
    const termoNormalizado = normalizarTexto(termo);
    const cpf = input.cpf?.trim() ? input.cpf.trim() : null;
    const agora = new Date().toISOString();

    const resultado = await this.db.execute(
      `INSERT INTO consultas
        (termo, termo_normalizado, cpf_hash, cpf_mascarado, ativo, janela_dias, intervalo_min, notificar, criado_em, atualizado_em)
       VALUES ($1, $2, $3, $4, 1, 30, 30, 1, $5, $5)`,
      [termo, termoNormalizado, cpf ? await hashCpf(cpf) : null, cpf ? mascararCpf(cpf) : null, agora],
    );

    if (resultado.lastInsertId == null) {
      throw new Error("Não foi possível obter o id da consulta inserida.");
    }

    const consulta = await this.obterConsulta(Number(resultado.lastInsertId));
    if (!consulta) {
      throw new Error("Consulta inserida não encontrada.");
    }
    return consulta;
  }

  async atualizarConsulta(
    id: number,
    patch: Partial<Pick<Consulta, "termo" | "ativo" | "janelaDias" | "intervaloMin" | "notificar">>,
  ): Promise<void> {
    // COALESCE mantém o valor atual quando o parâmetro é NULL.
    const termo = patch.termo !== undefined ? patch.termo.trim() : null;
    const termoNormalizado = termo !== null ? normalizarTexto(termo) : null;
    const ativo = patch.ativo === undefined ? null : patch.ativo ? 1 : 0;
    const janelaDias = patch.janelaDias ?? null;
    const intervaloMin = patch.intervaloMin ?? null;
    const notificar = patch.notificar === undefined ? null : patch.notificar ? 1 : 0;

    await this.db.execute(
      `UPDATE consultas SET
        termo = COALESCE($1, termo),
        termo_normalizado = COALESCE($2, termo_normalizado),
        ativo = COALESCE($3, ativo),
        janela_dias = COALESCE($4, janela_dias),
        intervalo_min = COALESCE($5, intervalo_min),
        notificar = COALESCE($6, notificar),
        atualizado_em = $7
       WHERE id = $8`,
      [termo, termoNormalizado, ativo, janelaDias, intervaloMin, notificar, new Date().toISOString(), id],
    );
  }

  async excluirConsulta(id: number): Promise<void> {
    // Exclusão explícita em cascata (não depende de PRAGMA foreign_keys).
    await this.db.execute("DELETE FROM resultados WHERE consulta_id = $1", [id]);
    await this.db.execute("DELETE FROM estado_sync WHERE consulta_id = $1", [id]);
    await this.db.execute("DELETE FROM consultas WHERE id = $1", [id]);
  }

  async salvarResultados(consultaId: number, novos: NovoResultado[]): Promise<number> {
    const coletadoEm = new Date().toISOString();
    let inseridos = 0;

    for (const novo of novos) {
      const resultado = await this.db.execute(
        `INSERT OR IGNORE INTO resultados
          (consulta_id, publication_id, data, titulo, trecho, hierarquia, url, status, visto, notificado, coletado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, 0, $9)`,
        [
          consultaId,
          novo.publicationId,
          novo.data,
          novo.titulo,
          novo.trecho,
          novo.hierarquia,
          novo.url,
          novo.status,
          coletadoEm,
        ],
      );
      inseridos += resultado.rowsAffected;
    }

    return inseridos;
  }

  async listarResultados(consultaId: number): Promise<ResultadoDoe[]> {
    const linhas = await this.db.select<LinhaResultado[]>(
      "SELECT * FROM resultados WHERE consulta_id = $1 ORDER BY data DESC, id DESC",
      [consultaId],
    );
    return linhas.map(mapearResultado);
  }

  async contarNovas(consultaId: number): Promise<number> {
    const linhas = await this.db.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM resultados WHERE consulta_id = $1 AND visto = 0",
      [consultaId],
    );
    return Number(linhas[0]?.total ?? 0);
  }

  async contarNovasTodas(): Promise<Record<number, number>> {
    const linhas = await this.db.select<{ consulta_id: number; total: number }[]>(
      "SELECT consulta_id, COUNT(*) AS total FROM resultados WHERE visto = 0 GROUP BY consulta_id",
    );

    const contagem: Record<number, number> = {};
    for (const linha of linhas) {
      contagem[linha.consulta_id] = Number(linha.total);
    }
    return contagem;
  }

  async marcarVistos(consultaId: number, ids?: number[]): Promise<void> {
    if (ids) {
      if (ids.length === 0) return;
      // Placeholders são gerados; os valores continuam parametrizados.
      const marcadores = ids.map((_, indice) => `$${indice + 2}`).join(", ");
      await this.db.execute(
        `UPDATE resultados SET visto = 1 WHERE consulta_id = $1 AND id IN (${marcadores})`,
        [consultaId, ...ids],
      );
      return;
    }

    await this.db.execute("UPDATE resultados SET visto = 1 WHERE consulta_id = $1", [consultaId]);
  }

  async marcarNotificados(ids: number[]): Promise<void> {
    if (ids.length === 0) return;
    const marcadores = ids.map((_, indice) => `$${indice + 1}`).join(", ");
    await this.db.execute(`UPDATE resultados SET notificado = 1 WHERE id IN (${marcadores})`, ids);
  }

  async listarNaoNotificados(): Promise<ResultadoDoe[]> {
    const linhas = await this.db.select<LinhaResultado[]>(
      "SELECT * FROM resultados WHERE notificado = 0 ORDER BY data DESC, id DESC",
    );
    return linhas.map(mapearResultado);
  }

  async obterEstado(consultaId: number): Promise<EstadoSync | null> {
    const linhas = await this.db.select<LinhaEstado[]>(
      "SELECT * FROM estado_sync WHERE consulta_id = $1",
      [consultaId],
    );
    return linhas.length > 0 ? mapearEstado(linhas[0]) : null;
  }

  async salvarEstado(estado: EstadoSync): Promise<void> {
    await this.db.execute(
      `INSERT INTO estado_sync (consulta_id, ultima_verificacao, ultimo_total, ultimo_erro)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT(consulta_id) DO UPDATE SET
         ultima_verificacao = excluded.ultima_verificacao,
         ultimo_total = excluded.ultimo_total,
         ultimo_erro = excluded.ultimo_erro`,
      [estado.consultaId, estado.ultimaVerificacao, estado.ultimoTotal, estado.ultimoErro],
    );
  }

  async obterConfig(chave: string): Promise<string | null> {
    const linhas = await this.db.select<{ valor: string | null }[]>(
      "SELECT valor FROM config WHERE chave = $1",
      [chave],
    );
    return linhas.length > 0 ? (linhas[0].valor ?? "") : null;
  }

  async salvarConfig(chave: string, valor: string): Promise<void> {
    await this.db.execute(
      `INSERT INTO config (chave, valor) VALUES ($1, $2)
       ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`,
      [chave, valor],
    );
  }

  async exportarJson(): Promise<string> {
    const consultas = await this.db.select<LinhaConsulta[]>("SELECT * FROM consultas ORDER BY id ASC");
    const resultados = await this.db.select<LinhaResultado[]>("SELECT * FROM resultados ORDER BY id ASC");
    const estados = await this.db.select<LinhaEstado[]>("SELECT * FROM estado_sync ORDER BY consulta_id ASC");
    const configs = await this.db.select<{ chave: string; valor: string | null }[]>(
      "SELECT chave, valor FROM config ORDER BY chave ASC",
    );

    const exportacao: ExportacaoBanco = {
      consultas: consultas.map(mapearConsulta),
      resultados: resultados.map(mapearResultado),
      estadoSync: estados.map(mapearEstado),
      config: Object.fromEntries(configs.map((c) => [c.chave, c.valor ?? ""])),
    };

    return JSON.stringify(exportacao, null, 2);
  }

  async limparTudo(): Promise<void> {
    await this.db.execute("DELETE FROM resultados");
    await this.db.execute("DELETE FROM estado_sync");
    await this.db.execute("DELETE FROM consultas");
    await this.db.execute("DELETE FROM config");
  }
}
