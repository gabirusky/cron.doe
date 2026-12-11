import type {
  BancoDoe,
  Consulta,
  EstadoSync,
  NovaConsulta,
  NovoResultado,
  ResultadoDoe,
} from "@/lib/contratos";
import { normalizarTexto } from "@/lib/texto";
import { hashCpf, mascararCpf } from "@/lib/doe";
import type { ExportacaoBanco } from "./tipos";

/** Chave lógica que espelha o UNIQUE(consulta_id, publication_id) do SQL. */
function chaveResultado(consultaId: number, publicationId: string): string {
  return `${consultaId}\u0000${publicationId}`;
}

/** Armazenamento opcional usado para persistir o banco em memória (ex.: localStorage). */
export interface PersistenciaMemoria {
  carregar(): string | null;
  salvar(json: string): void;
  remover?(): void;
}


/** Mesma ordenação do SQL: ORDER BY data DESC, id DESC. */
function compararResultados(a: ResultadoDoe, b: ResultadoDoe): number {
  if (a.data !== b.data) return a.data < b.data ? 1 : -1;
  return b.id - a.id;
}

/**
 * Implementação de BancoDoe em memória, usada no modo navegador (sem Tauri)
 * e nos testes. Mantém o mesmo comportamento observável da versão SQLite.
 */
export class BancoMemoria implements BancoDoe {
  private consultas = new Map<number, Consulta>();
  private resultados = new Map<number, ResultadoDoe>();
  private chavesResultados = new Set<string>();
  private estados = new Map<number, EstadoSync>();
  private configs = new Map<string, string>();
  private proximaConsultaId = 1;
  private proximoResultadoId = 1;

  constructor(private persistencia?: PersistenciaMemoria) {
    if (persistencia) {
      this.restaurar(persistencia.carregar());
    }
  }

  private agora(): string {
    return new Date().toISOString();
  }

  /** Como no SQLite, cpf_hash NULL não conflita em UNIQUE (NULL é distinto). */
  private conflitaTermoCpf(termoNormalizado: string, cpfHash: string | null, ignorarId?: number): boolean {
    if (cpfHash === null) return false;
    for (const consulta of this.consultas.values()) {
      if (consulta.id === ignorarId) continue;
      if (consulta.termoNormalizado === termoNormalizado && consulta.cpfHash === cpfHash) {
        return true;
      }
    }
    return false;
  }

  async listarConsultas(): Promise<Consulta[]> {
    return [...this.consultas.values()].sort((a, b) => a.id - b.id).map((c) => ({ ...c }));
  }

  async obterConsulta(id: number): Promise<Consulta | null> {
    const consulta = this.consultas.get(id);
    return consulta ? { ...consulta } : null;
  }

  async criarConsulta(input: NovaConsulta): Promise<Consulta> {
    const termo = input.termo.trim();
    const termoNormalizado = normalizarTexto(termo);
    const cpf = input.cpf?.trim() ? input.cpf.trim() : null;
    const cpfHash = cpf ? await hashCpf(cpf) : null;

    if (this.conflitaTermoCpf(termoNormalizado, cpfHash)) {
      throw new Error("Já existe uma consulta com este termo e CPF.");
    }

    const agora = this.agora();
    const consulta: Consulta = {
      id: this.proximaConsultaId++,
      termo,
      termoNormalizado,
      cpfHash,
      cpfMascarado: cpf ? mascararCpf(cpf) : null,
      ativo: true,
      janelaDias: 30,
      intervaloMin: 30,
      notificar: true,
      criadoEm: agora,
      atualizadoEm: agora,
    };

    this.consultas.set(consulta.id, consulta);
    this.persistir();
    return { ...consulta };
  }

  async atualizarConsulta(
    id: number,
    patch: Partial<Pick<Consulta, "termo" | "ativo" | "janelaDias" | "intervaloMin" | "notificar">>,
  ): Promise<void> {
    const atual = this.consultas.get(id);
    if (!atual) return;

    let termo = atual.termo;
    let termoNormalizado = atual.termoNormalizado;

    if (patch.termo !== undefined) {
      termo = patch.termo.trim();
      termoNormalizado = normalizarTexto(termo);
      if (this.conflitaTermoCpf(termoNormalizado, atual.cpfHash, id)) {
        throw new Error("Já existe uma consulta com este termo e CPF.");
      }
    }

    this.consultas.set(id, {
      ...atual,
      termo,
      termoNormalizado,
      ativo: patch.ativo ?? atual.ativo,
      janelaDias: patch.janelaDias ?? atual.janelaDias,
      intervaloMin: patch.intervaloMin ?? atual.intervaloMin,
      notificar: patch.notificar ?? atual.notificar,
      atualizadoEm: this.agora(),
    });
    this.persistir();
  }

  async excluirConsulta(id: number): Promise<void> {
    this.consultas.delete(id);
    this.estados.delete(id);

    for (const [resultadoId, resultado] of this.resultados) {
      if (resultado.consultaId !== id) continue;
      this.resultados.delete(resultadoId);
      this.chavesResultados.delete(chaveResultado(id, resultado.publicationId));
    }
    this.persistir();
  }

  async salvarResultados(consultaId: number, novos: NovoResultado[]): Promise<number> {
    const coletadoEm = this.agora();
    let inseridos = 0;

    for (const novo of novos) {
      const chave = chaveResultado(consultaId, novo.publicationId);
      // Equivale ao INSERT OR IGNORE.
      if (this.chavesResultados.has(chave)) continue;

      const resultado: ResultadoDoe = {
        id: this.proximoResultadoId++,
        consultaId,
        ...novo,
        visto: false,
        notificado: false,
        coletadoEm,
      };

      this.resultados.set(resultado.id, resultado);
      this.chavesResultados.add(chave);
      inseridos++;
    }

    if (inseridos > 0) this.persistir();
    return inseridos;
  }

  async listarResultados(consultaId: number): Promise<ResultadoDoe[]> {
    return [...this.resultados.values()]
      .filter((r) => r.consultaId === consultaId)
      .sort(compararResultados)
      .map((r) => ({ ...r }));
  }

  async contarNovas(consultaId: number): Promise<number> {
    let total = 0;
    for (const resultado of this.resultados.values()) {
      if (resultado.consultaId === consultaId && !resultado.visto) total++;
    }
    return total;
  }

  async contarNovasTodas(): Promise<Record<number, number>> {
    const contagem: Record<number, number> = {};
    for (const resultado of this.resultados.values()) {
      if (resultado.visto) continue;
      contagem[resultado.consultaId] = (contagem[resultado.consultaId] ?? 0) + 1;
    }
    return contagem;
  }

  async marcarVistos(consultaId: number, ids?: number[]): Promise<void> {
    const alvo = ids ? new Set(ids) : null;

    for (const resultado of this.resultados.values()) {
      if (resultado.consultaId !== consultaId) continue;
      if (alvo && !alvo.has(resultado.id)) continue;
      if (!resultado.visto) {
        this.resultados.set(resultado.id, { ...resultado, visto: true });
      }
    }
    this.persistir();
  }

  async marcarNotificados(ids: number[]): Promise<void> {
    for (const id of new Set(ids)) {
      const resultado = this.resultados.get(id);
      if (resultado && !resultado.notificado) {
        this.resultados.set(id, { ...resultado, notificado: true });
      }
    }
    this.persistir();
  }

  async listarNaoNotificados(): Promise<ResultadoDoe[]> {
    return [...this.resultados.values()]
      .filter((r) => !r.notificado)
      .sort(compararResultados)
      .map((r) => ({ ...r }));
  }

  async obterEstado(consultaId: number): Promise<EstadoSync | null> {
    const estado = this.estados.get(consultaId);
    return estado ? { ...estado } : null;
  }

  async salvarEstado(estado: EstadoSync): Promise<void> {
    this.estados.set(estado.consultaId, { ...estado });
    this.persistir();
  }

  async obterConfig(chave: string): Promise<string | null> {
    return this.configs.get(chave) ?? null;
  }

  async salvarConfig(chave: string, valor: string): Promise<void> {
    this.configs.set(chave, valor);
    this.persistir();
  }

  private serializar(): ExportacaoBanco {
    return {
      consultas: [...this.consultas.values()].sort((a, b) => a.id - b.id).map((c) => ({ ...c })),
      resultados: [...this.resultados.values()].sort((a, b) => a.id - b.id).map((r) => ({ ...r })),
      estadoSync: [...this.estados.values()]
        .sort((a, b) => a.consultaId - b.consultaId)
        .map((e) => ({ ...e })),
      config: Object.fromEntries([...this.configs.entries()].sort(([a], [b]) => a.localeCompare(b))),
    };
  }

  async exportarJson(): Promise<string> {
    return JSON.stringify(this.serializar(), null, 2);
  }

  /** Recarrega o estado a partir de um JSON exportado. */
  private restaurar(json: string | null): void {
    if (!json) return;

    try {
      const dados = JSON.parse(json) as Partial<ExportacaoBanco>;

      for (const consulta of dados.consultas ?? []) {
        this.consultas.set(consulta.id, consulta);
      }
      for (const resultado of dados.resultados ?? []) {
        this.resultados.set(resultado.id, resultado);
        this.chavesResultados.add(chaveResultado(resultado.consultaId, resultado.publicationId));
      }
      for (const estado of dados.estadoSync ?? []) {
        this.estados.set(estado.consultaId, estado);
      }
      for (const [chave, valor] of Object.entries(dados.config ?? {})) {
        this.configs.set(chave, valor);
      }

      const maiorConsulta = Math.max(0, ...this.consultas.keys());
      const maiorResultado = Math.max(0, ...this.resultados.keys());
      this.proximaConsultaId = maiorConsulta + 1;
      this.proximoResultadoId = maiorResultado + 1;
    } catch (erro) {
      console.warn("[db] Não foi possível restaurar os dados salvos:", erro);
    }
  }

  /** Grava o estado atual; se estourar a cota, descarta os resultados mais antigos. */
  private persistir(): void {
    if (!this.persistencia) return;

    let avisou = false;
    for (;;) {
      try {
        this.persistencia.salvar(JSON.stringify(this.serializar()));
        return;
      } catch (erro) {
        if (!this.podarResultadosAntigos()) {
          console.warn("[db] Falha ao persistir os dados:", erro);
          return;
        }
        if (!avisou) {
          console.warn("[db] Cota de armazenamento atingida: resultados mais antigos serão descartados.");
          avisou = true;
        }
      }
    }
  }

  /** Remove ~20% dos resultados mais antigos para liberar espaço. */
  private podarResultadosAntigos(): boolean {
    if (this.resultados.size === 0) return false;

    const ordenados = [...this.resultados.values()].sort((a, b) =>
      a.data === b.data ? a.id - b.id : a.data < b.data ? -1 : 1,
    );
    const quantidade = Math.max(1, Math.ceil(ordenados.length * 0.2));

    for (const resultado of ordenados.slice(0, quantidade)) {
      this.resultados.delete(resultado.id);
      this.chavesResultados.delete(chaveResultado(resultado.consultaId, resultado.publicationId));
    }
    return true;
  }

  /**
   * Apaga todas as linhas mantendo o "esquema" (os Map continuam existindo).
   * Os contadores de id NÃO reiniciam, como no AUTOINCREMENT do SQLite.
   */
  async limparTudo(): Promise<void> {
    this.consultas.clear();
    this.resultados.clear();
    this.chavesResultados.clear();
    this.estados.clear();
    this.configs.clear();
    this.persistir();
  }
}
