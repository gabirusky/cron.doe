import { beforeEach, describe, expect, it } from "vitest";
import type { NovoResultado } from "@/lib/contratos";
import { BancoMemoria } from "./emMemoria";

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function resultado(publicationId: string, data = "2026-01-01T00:00:00.000Z"): NovoResultado {
  return {
    publicationId,
    data,
    titulo: `Título ${publicationId}`,
    trecho: "Trecho",
    hierarquia: "Seção > Subseção",
    url: `https://doe.exemplo/${publicationId}`,
    status: "confirmado",
  };
}

let banco: BancoMemoria;

beforeEach(() => {
  banco = new BancoMemoria();
});

describe("consultas", () => {
  it("cria com trim, normalização e valores padrão", async () => {
    const consulta = await banco.criarConsulta({ termo: "  João da Silva  " });

    expect(consulta).toMatchObject({
      termo: "João da Silva",
      termoNormalizado: "JOAO DA SILVA",
      cpfHash: null,
      cpfMascarado: null,
      ativo: true,
      janelaDias: 30,
      intervaloMin: 30,
      notificar: true,
    });
    expect(consulta.criadoEm).toMatch(ISO);
    expect(consulta.atualizadoEm).toBe(consulta.criadoEm);
  });

  it("guarda hash e máscara do CPF sem o número em texto puro", async () => {
    const comMascara = await banco.criarConsulta({ termo: "Maria", cpf: "123.456.789-01" });
    const semMascara = await banco.criarConsulta({ termo: "Outra", cpf: "12345678901" });

    // A formatação não muda o hash.
    expect(comMascara.cpfHash).toBe(semMascara.cpfHash);
    expect(comMascara.cpfHash).toMatch(/^[0-9a-f]{64}$/);
    expect(comMascara.cpfMascarado).toBe("***.456.789-**");
  });

  it("lista em ordem de id e obtém por id", async () => {
    const a = await banco.criarConsulta({ termo: "Alpha" });
    const b = await banco.criarConsulta({ termo: "Beta" });

    expect((await banco.listarConsultas()).map((c) => c.id)).toEqual([a.id, b.id]);
    expect(await banco.obterConsulta(a.id)).toEqual(a);
    expect(await banco.obterConsulta(999)).toBeNull();
  });

  it("devolve cópias, sem expor o estado interno", async () => {
    const consulta = await banco.criarConsulta({ termo: "Cópia" });
    consulta.termo = "ALTERADO";

    expect((await banco.obterConsulta(consulta.id))?.termo).toBe("Cópia");
  });

  it("atualiza campos e recalcula a normalização do termo", async () => {
    const consulta = await banco.criarConsulta({ termo: "Antigo Nome" });

    await banco.atualizarConsulta(consulta.id, {
      termo: "  Novo Nome ",
      ativo: false,
      janelaDias: 7,
      intervaloMin: 15,
      notificar: false,
    });

    const atualizada = await banco.obterConsulta(consulta.id);
    expect(atualizada).toMatchObject({
      termo: "Novo Nome",
      termoNormalizado: "NOVO NOME",
      ativo: false,
      janelaDias: 7,
      intervaloMin: 15,
      notificar: false,
    });
    expect(atualizada!.atualizadoEm >= consulta.criadoEm).toBe(true);
  });

  it("atualizar ou excluir consulta inexistente não lança", async () => {
    await expect(banco.atualizarConsulta(123, { ativo: false })).resolves.toBeUndefined();
    await expect(banco.excluirConsulta(123)).resolves.toBeUndefined();
  });

  it("impede duplicidade de termo normalizado + CPF", async () => {
    await banco.criarConsulta({ termo: "José", cpf: "111.444.777-35" });

    await expect(banco.criarConsulta({ termo: "JOSE", cpf: "11144477735" })).rejects.toThrow();
    await expect(
      banco.criarConsulta({ termo: "José", cpf: "222.333.444-05" }),
    ).resolves.toBeDefined();
  });

  it("como no SQLite, CPF nulo não conflita no UNIQUE", async () => {
    await banco.criarConsulta({ termo: "Sem Cpf" });
    await expect(banco.criarConsulta({ termo: "Sem Cpf" })).resolves.toBeDefined();
  });

  it("exclui a consulta e seus dados dependentes", async () => {
    const consulta = await banco.criarConsulta({ termo: "Com dados" });
    await banco.salvarResultados(consulta.id, [resultado("p1")]);
    await banco.salvarEstado({
      consultaId: consulta.id,
      ultimaVerificacao: "2026-01-01T00:00:00.000Z",
      ultimoTotal: 1,
      ultimoErro: null,
    });

    await banco.excluirConsulta(consulta.id);

    expect(await banco.obterConsulta(consulta.id)).toBeNull();
    expect(await banco.listarResultados(consulta.id)).toEqual([]);
    expect(await banco.obterEstado(consulta.id)).toBeNull();
  });
});

describe("resultados", () => {
  it("salva e devolve quantos entraram de fato", async () => {
    const consulta = await banco.criarConsulta({ termo: "Salvar" });

    expect(await banco.salvarResultados(consulta.id, [resultado("p1"), resultado("p2")])).toBe(2);

    const lista = await banco.listarResultados(consulta.id);
    expect(lista).toHaveLength(2);
    expect(lista[0]).toMatchObject({
      consultaId: consulta.id,
      visto: false,
      notificado: false,
      status: "confirmado",
    });
    expect(lista[0].coletadoEm).toMatch(ISO);
  });

  it("deduplica por consulta + publication_id", async () => {
    const consulta = await banco.criarConsulta({ termo: "Dedupe" });
    const outra = await banco.criarConsulta({ termo: "Outro termo" });

    expect(await banco.salvarResultados(consulta.id, [resultado("p1")])).toBe(1);
    expect(await banco.salvarResultados(consulta.id, [resultado("p1")])).toBe(0);
    expect(await banco.salvarResultados(consulta.id, [resultado("p1"), resultado("p2")])).toBe(1);
    // A mesma publicação pode existir em outra consulta.
    expect(await banco.salvarResultados(outra.id, [resultado("p1")])).toBe(1);
  });

  it("lista por data DESC e id DESC", async () => {
    const consulta = await banco.criarConsulta({ termo: "Ordem" });
    await banco.salvarResultados(consulta.id, [
      resultado("antigo", "2026-01-01T00:00:00.000Z"),
      resultado("novo", "2026-02-01T00:00:00.000Z"),
      resultado("empate", "2026-02-01T00:00:00.000Z"),
    ]);

    expect((await banco.listarResultados(consulta.id)).map((r) => r.publicationId)).toEqual([
      "empate",
      "novo",
      "antigo",
    ]);
  });

  it("conta novas por consulta e agrupadas", async () => {
    const a = await banco.criarConsulta({ termo: "A" });
    const b = await banco.criarConsulta({ termo: "B" });
    await banco.salvarResultados(a.id, [resultado("a1"), resultado("a2")]);
    await banco.salvarResultados(b.id, [resultado("b1")]);

    expect(await banco.contarNovas(a.id)).toBe(2);
    expect(await banco.contarNovasTodas()).toEqual({ [a.id]: 2, [b.id]: 1 });

    const alvo = (await banco.listarResultados(a.id))[0];
    await banco.marcarVistos(a.id, [alvo.id]);

    expect(await banco.contarNovas(a.id)).toBe(1);
    expect(await banco.contarNovasTodas()).toEqual({ [a.id]: 1, [b.id]: 1 });
  });

  it("marca todos como vistos quando ids é omitido", async () => {
    const consulta = await banco.criarConsulta({ termo: "Todos" });
    await banco.salvarResultados(consulta.id, [resultado("p1"), resultado("p2")]);

    await banco.marcarVistos(consulta.id);

    expect(await banco.contarNovas(consulta.id)).toBe(0);
  });

  it("marca notificados e lista os pendentes completos", async () => {
    const consulta = await banco.criarConsulta({ termo: "Notificar" });
    await banco.salvarResultados(consulta.id, [resultado("p1"), resultado("p2")]);

    const p1 = (await banco.listarResultados(consulta.id)).find((r) => r.publicationId === "p1")!;
    await banco.marcarNotificados([p1.id]);

    const pendentes = await banco.listarNaoNotificados();
    expect(pendentes.map((r) => r.publicationId)).toEqual(["p2"]);
    expect(pendentes[0]).toMatchObject({
      consultaId: consulta.id,
      titulo: "Título p2",
      trecho: "Trecho",
      hierarquia: "Seção > Subseção",
      url: "https://doe.exemplo/p2",
      status: "confirmado",
      visto: false,
      notificado: false,
    });
  });

  it("ignora ids inexistentes ao marcar notificados", async () => {
    await expect(banco.marcarNotificados([999])).resolves.toBeUndefined();
    expect(await banco.listarNaoNotificados()).toEqual([]);
  });
});

describe("estado de sincronização", () => {
  it("obtém nulo, salva, sobrescreve e remove em cascata", async () => {
    const consulta = await banco.criarConsulta({ termo: "Sync" });
    expect(await banco.obterEstado(consulta.id)).toBeNull();

    await banco.salvarEstado({
      consultaId: consulta.id,
      ultimaVerificacao: "2026-01-01T00:00:00.000Z",
      ultimoTotal: 3,
      ultimoErro: null,
    });
    expect(await banco.obterEstado(consulta.id)).toEqual({
      consultaId: consulta.id,
      ultimaVerificacao: "2026-01-01T00:00:00.000Z",
      ultimoTotal: 3,
      ultimoErro: null,
    });

    await banco.salvarEstado({
      consultaId: consulta.id,
      ultimaVerificacao: "2026-01-02T00:00:00.000Z",
      ultimoTotal: 5,
      ultimoErro: "falha",
    });
    expect((await banco.obterEstado(consulta.id))?.ultimoErro).toBe("falha");

    await banco.excluirConsulta(consulta.id);
    expect(await banco.obterEstado(consulta.id)).toBeNull();
  });
});

describe("configurações", () => {
  it("retorna nulo, salva e sobrescreve valores", async () => {
    expect(await banco.obterConfig("tema")).toBeNull();

    await banco.salvarConfig("tema", "escuro");
    expect(await banco.obterConfig("tema")).toBe("escuro");

    await banco.salvarConfig("tema", "claro");
    expect(await banco.obterConfig("tema")).toBe("claro");
  });
});

describe("exportarJson", () => {
  it("serializa consultas, resultados, estadoSync e config", async () => {
    const consulta = await banco.criarConsulta({ termo: "Exportar", cpf: "123.456.789-01" });
    await banco.salvarResultados(consulta.id, [resultado("p1")]);
    await banco.salvarEstado({
      consultaId: consulta.id,
      ultimaVerificacao: "2026-01-01T00:00:00.000Z",
      ultimoTotal: 1,
      ultimoErro: null,
    });
    await banco.salvarConfig("chave", "valor");

    const json = JSON.parse(await banco.exportarJson()) as {
      consultas: unknown[];
      resultados: unknown[];
      estadoSync: unknown[];
      config: Record<string, string>;
    };

    expect(json.consultas).toHaveLength(1);
    expect(json.resultados).toHaveLength(1);
    expect(json.estadoSync).toHaveLength(1);
    expect(json.config).toMatchObject({ chave: "valor" });
  });
});

describe("limparTudo", () => {
  it("apaga as linhas e mantém o banco utilizável", async () => {
    const consulta = await banco.criarConsulta({ termo: "Apagar" });
    await banco.salvarResultados(consulta.id, [resultado("p1")]);
    await banco.salvarEstado({
      consultaId: consulta.id,
      ultimaVerificacao: null,
      ultimoTotal: null,
      ultimoErro: null,
    });
    await banco.salvarConfig("chave", "valor");

    await banco.limparTudo();

    expect(await banco.listarConsultas()).toEqual([]);
    expect(await banco.listarResultados(consulta.id)).toEqual([]);
    expect(await banco.listarNaoNotificados()).toEqual([]);
    expect(await banco.obterEstado(consulta.id)).toBeNull();
    expect(await banco.obterConfig("chave")).toBeNull();

    // Como no AUTOINCREMENT do SQLite, os ids não reiniciam.
    const nova = await banco.criarConsulta({ termo: "Depois" });
    expect(nova.id).toBeGreaterThan(consulta.id);
  });
});
