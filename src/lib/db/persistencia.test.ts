import { describe, expect, it } from "vitest";
import { BancoMemoria, type PersistenciaMemoria } from "./emMemoria";

function criarPersistenciaFake(limiteBytes = Infinity) {
  let conteudo: string | null = null;

  const persistencia: PersistenciaMemoria = {
    carregar: () => conteudo,
    salvar: (json) => {
      if (json.length > limiteBytes) {
        throw new Error("QuotaExceededError");
      }
      conteudo = json;
    },
    remover: () => {
      conteudo = null;
    },
  };

  return { persistencia, ler: () => conteudo };
}

function novoResultado(publicationId: string, trecho = "trecho") {
  return {
    publicationId,
    data: "2026-12-10T10:00:00.000Z",
    titulo: `Publicação ${publicationId}`,
    trecho,
    hierarquia: "Executivo > Secretaria da Educação",
    url: `https://doe.sp.gov.br/publicacao/${publicationId}`,
    status: "confirmado" as const,
  };
}

describe("persistência do banco em memória", () => {
  it("restaura consultas, resultados e marcações ao reabrir", async () => {
    const fake = criarPersistenciaFake();
    const primeiro = new BancoMemoria(fake.persistencia);

    const consulta = await primeiro.criarConsulta({ termo: "Maria Silva" });
    await primeiro.salvarResultados(consulta.id, [novoResultado("p1")]);
    await primeiro.marcarVistos(consulta.id);

    const segundo = new BancoMemoria(fake.persistencia);
    const consultas = await segundo.listarConsultas();
    expect(consultas).toHaveLength(1);
    expect(consultas[0].termo).toBe("Maria Silva");

    const resultados = await segundo.listarResultados(consulta.id);
    expect(resultados).toHaveLength(1);
    expect(resultados[0].visto).toBe(true);
    expect(await segundo.contarNovas(consulta.id)).toBe(0);
  });

  it("continua a numeração de ids depois de restaurar", async () => {
    const fake = criarPersistenciaFake();
    const primeiro = new BancoMemoria(fake.persistencia);
    const a = await primeiro.criarConsulta({ termo: "Ana" });
    const b = await primeiro.criarConsulta({ termo: "Beto" });
    await primeiro.salvarResultados(a.id, [novoResultado("p1")]);

    const segundo = new BancoMemoria(fake.persistencia);
    const c = await segundo.criarConsulta({ termo: "Carla" });
    expect(c.id).toBeGreaterThan(b.id);

    const novos = await segundo.salvarResultados(a.id, [novoResultado("p2")]);
    expect(novos).toBe(1);
  });

  it("ignora conteúdo inválido no armazenamento", async () => {
    const persistencia: PersistenciaMemoria = {
      carregar: () => "{ isso não é json",
      salvar: () => undefined,
    };

    const banco = new BancoMemoria(persistencia);
    expect(await banco.listarConsultas()).toEqual([]);
  });

  it("poda resultados antigos quando o armazenamento estoura", async () => {
    const fake = criarPersistenciaFake(6000);
    const banco = new BancoMemoria(fake.persistencia);
    const consulta = await banco.criarConsulta({ termo: "José Pereira" });

    const muitos = Array.from({ length: 40 }, (_, indice) =>
      novoResultado(`p${indice}`, "x".repeat(200)),
    );
    await banco.salvarResultados(consulta.id, muitos);

    const conteudo = fake.ler();
    expect(conteudo).not.toBeNull();
    const dados = JSON.parse(conteudo!);
    expect(dados.resultados.length).toBeLessThan(40);
    expect(dados.resultados.length).toBeGreaterThan(0);
  });
});
