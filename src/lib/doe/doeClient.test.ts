import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buscarPorVariantes,
  buscarPublicacoes,
  buscarTodasAsPublicacoes,
  ErroDoe,
  TIMEOUT_REQUISICAO_MS,
} from "./doeClient";

function respostaJson(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function itemBruto(id: string, data: string) {
  return {
    id,
    date: data,
    title: `Título ${id}`,
    slug: `slug-${id}`,
    excerpt: `Trecho ${id}`,
    hierarchy: "Secretaria > Departamento",
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("buscarPublicacoes", () => {
  it("mapeia os campos da API e monta a URL com os parâmetros", async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      respostaJson({
        items: [
          {
            id: 123,
            date: "2026-02-03",
            title: "Portaria",
            slug: "abc",
            excerpt: "Trecho",
            hierarchy: "Secretaria > Sub",
          },
        ],
        currentPage: 1,
        totalPages: 1,
        totalItems: 1,
        pageSize: 100,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const resposta = await buscarPublicacoes({
      termo: "Plínio",
      de: "2026-01-01",
      ate: "2026-01-31",
      pagina: 2,
      tamanho: 50,
    });

    expect(resposta.items).toEqual([
      {
        id: "123",
        data: "2026-02-03",
        titulo: "Portaria",
        slug: "abc",
        trecho: "Trecho",
        hierarquia: "Secretaria > Sub",
        url: "https://doe.sp.gov.br/abc",
      },
    ]);
    expect(resposta).toMatchObject({
      currentPage: 1,
      totalPages: 1,
      totalItems: 1,
      pageSize: 100,
    });

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain("FromDate=2026-01-01");
    expect(url).toContain("ToDate=2026-01-31");
    expect(url).toContain("Page=2");
    expect(url).toContain("PageSize=50");
    expect(url).toContain(`Terms=${encodeURIComponent("Plínio")}`);
  });

  it("usa a página por id quando não há slug", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        respostaJson({
          items: [{ id: "xyz", date: "2026-02-03", title: "T", slug: null, excerpt: "", hierarchy: null }],
          currentPage: 1,
          totalPages: 1,
          totalItems: 1,
          pageSize: 100,
        }),
      ),
    );

    const resposta = await buscarPublicacoes({ termo: "x", de: "2026-01-01", ate: "2026-01-31" });
    expect(resposta.items[0].url).toBe("https://doe.sp.gov.br/publicacao/xyz");
  });

  it("lança ErroDoe em resposta HTTP de erro", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => respostaJson({ erro: "falha" }, 500)));
    await expect(
      buscarPublicacoes({ termo: "x", de: "2026-01-01", ate: "2026-01-31" }),
    ).rejects.toBeInstanceOf(ErroDoe);
  });

  it("lança ErroDoe quando a rede falha", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    await expect(
      buscarPublicacoes({ termo: "x", de: "2026-01-01", ate: "2026-01-31" }),
    ).rejects.toBeInstanceOf(ErroDoe);
  });

  it("não chama fetch quando o sinal já está abortado", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const controlador = new AbortController();
    controlador.abort();

    await expect(
      buscarPublicacoes({
        termo: "x",
        de: "2026-01-01",
        ate: "2026-01-31",
        sinal: controlador.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("interrompe a consulta quando o sinal do chamador é abortado", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((_resolver, rejeitar) => {
            init?.signal?.addEventListener("abort", () =>
              rejeitar(new DOMException("Abortado", "AbortError")),
            );
          }),
      ),
    );

    const controlador = new AbortController();
    const promessa = buscarPublicacoes({
      termo: "x",
      de: "2026-01-01",
      ate: "2026-01-31",
      sinal: controlador.signal,
    });
    controlador.abort();

    await expect(promessa).rejects.toMatchObject({ name: "AbortError" });
  });

  it("lança ErroDoe quando a requisição estoura o tempo limite", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((_resolver, rejeitar) => {
            init?.signal?.addEventListener("abort", () =>
              rejeitar(new DOMException("Abortado", "AbortError")),
            );
          }),
      ),
    );

    const promessa = buscarPublicacoes({ termo: "x", de: "2026-01-01", ate: "2026-01-31" });
    const verificacao = expect(promessa).rejects.toBeInstanceOf(ErroDoe);
    await vi.advanceTimersByTimeAsync(TIMEOUT_REQUISICAO_MS);
    await verificacao;
  });
});

describe("buscarTodasAsPublicacoes", () => {
  it("percorre todas as páginas com PageSize 1000", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const params = new URL(String(url)).searchParams;
      const pagina = Number(params.get("Page"));
      expect(params.get("PageSize")).toBe("1000");
      const items =
        pagina === 1
          ? [itemBruto("1", "2026-01-02"), itemBruto("2", "2026-01-01")]
          : [itemBruto("3", "2026-01-03")];
      return respostaJson({
        items,
        currentPage: pagina,
        totalPages: 2,
        totalItems: 3,
        pageSize: 1000,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const todas = await buscarTodasAsPublicacoes({
      termo: "Silva",
      de: "2026-01-01",
      ate: "2026-01-31",
    });

    expect(todas.map((publicacao) => publicacao.id)).toEqual(["1", "2", "3"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("buscarPorVariantes", () => {
  it("une e deduplica os resultados por id, ordenando por data decrescente", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const termo = new URL(String(url)).searchParams.get("Terms") ?? "";
      const acentuado = termo.includes("í");
      const items = acentuado
        ? [itemBruto("2", "2026-01-05"), itemBruto("1", "2026-01-01")]
        : [itemBruto("2", "2026-01-05"), itemBruto("3", "2026-01-09")];
      return respostaJson({
        items,
        currentPage: 1,
        totalPages: 1,
        totalItems: items.length,
        pageSize: 1000,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const resultado = await buscarPorVariantes("Plínio", "2026-01-01", "2026-01-31");

    expect(resultado.map((publicacao) => publicacao.id)).toEqual(["3", "2", "1"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("faz fallback por prefixos progressivos quando as variantes vêm vazias", async () => {
    const termosConsultados: string[] = [];
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const termo = new URL(String(url)).searchParams.get("Terms") ?? "";
      termosConsultados.push(termo);
      const items =
        termo === "JOSE MARIA" ? [itemBruto("9", "2026-01-10")] : [];
      return respostaJson({
        items,
        currentPage: 1,
        totalPages: 1,
        totalItems: items.length,
        pageSize: 1000,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const resultado = await buscarPorVariantes("José Maria da Silva", "2026-01-01", "2026-01-31");

    expect(resultado.map((publicacao) => publicacao.id)).toEqual(["9"]);
    // Quatro variantes + fallback "JOSE MARIA" (primeiro prefixo útil).
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(termosConsultados.at(-1)).toBe("JOSE MARIA");
  });

  it("encontra o nome consultando prefixos mesmo com acento no meio", async () => {
    const termosConsultados: string[] = [];
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const termo = new URL(String(url)).searchParams.get("Terms") ?? "";
      termosConsultados.push(termo);
      const items =
        termo === "ALEXANDRE GUEDES" ? [itemBruto("7", "2026-01-08")] : [];
      return respostaJson({
        items,
        currentPage: 1,
        totalPages: 1,
        totalItems: items.length,
        pageSize: 1000,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const resultado = await buscarPorVariantes(
      "Alexandre Guedes do Rosario Nogueira",
      "2026-01-01",
      "2026-01-31",
    );

    expect(resultado.map((publicacao) => publicacao.id)).toEqual(["7"]);
    expect(termosConsultados).toContain("ALEXANDRE GUEDES ROSARIO");
    expect(termosConsultados.at(-1)).toBe("ALEXANDRE GUEDES");
  });

  it("não repete a consulta quando o termo de fallback já é uma variante", async () => {
    const fetchMock = vi.fn(async () =>
      respostaJson({
        items: [],
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        pageSize: 1000,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await buscarPorVariantes("Plínio", "2026-01-01", "2026-01-31");

    // "Plinio" e "Plínio"; o fallback de 1 token seria "PLINIO", já consultado.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("não repete o fallback quando alguma variante já retornou resultados", async () => {
    const fetchMock = vi.fn(async () =>
      respostaJson({
        items: [itemBruto("1", "2026-01-02")],
        currentPage: 1,
        totalPages: 1,
        totalItems: 1,
        pageSize: 1000,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const resultado = await buscarPorVariantes("Plínio", "2026-01-01", "2026-01-31");

    expect(resultado.map((publicacao) => publicacao.id)).toEqual(["1"]);
    // Duas variantes de "Plínio", sem consulta extra.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("tolera a falha de uma variante e segue com as demais", async () => {
    let chamadas = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        chamadas += 1;
        if (chamadas === 1) throw new Error("falha temporária");
        return respostaJson({
          items: [itemBruto("1", "2026-01-02")],
          currentPage: 1,
          totalPages: 1,
          totalItems: 1,
          pageSize: 1000,
        });
      }),
    );

    const resultado = await buscarPorVariantes("Plínio", "2026-01-01", "2026-01-31");
    expect(resultado.map((publicacao) => publicacao.id)).toEqual(["1"]);
  });

  it("lança ErroDoe quando todas as variantes falham", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );

    await expect(
      buscarPorVariantes("Plínio", "2026-01-01", "2026-01-31"),
    ).rejects.toBeInstanceOf(ErroDoe);
  });
});
