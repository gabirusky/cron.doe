// Cliente da API pública de busca do Diário Oficial do Estado de São Paulo.
// Documentação validada:
//   GET https://do-api-web-search.doe.sp.gov.br/v2/advanced-search/publications
//       ?FromDate=AAAA-MM-DD&ToDate=AAAA-MM-DD&Page=1&PageSize=100&Terms=...
// A API é insensível a maiúsculas, mas sensível a acento.

import type { DoePublicacao, DoeResposta, ParametrosBuscaDoe } from "@/lib/contratos";
import { tokensSignificativos } from "./normalizar";
import { gerarVariantesConsulta } from "./variantes";
import { normalizarTexto } from "./normalizar";

export const BASE_URL_DOE =
  "https://do-api-web-search.doe.sp.gov.br/v2/advanced-search/publications";

/** Tempo máximo de espera por requisição (30 segundos). */
export const TIMEOUT_REQUISICAO_MS = 30_000;

/** Tamanho de página usado ao buscar todas as publicações. */
const TAMANHO_PAGINA_COMPLETA = 1000;

/** Limite de segurança para não varrer um número absurdo de páginas. */
const MAX_PAGINAS = 50;

/** Erro amigável em português para falhas na consulta ao DOE. */
export class ErroDoe extends Error {
  readonly causa?: unknown;

  constructor(mensagem: string, causa?: unknown) {
    super(mensagem);
    this.name = "ErroDoe";
    this.causa = causa;
  }
}

interface ItemBrutoDoe {
  id?: string | number | null;
  date?: string | null;
  title?: string | null;
  slug?: string | null;
  excerpt?: string | null;
  hierarchy?: unknown;
}

interface RespostaBrutaDoe {
  items?: ItemBrutoDoe[] | null;
  currentPage?: number | null;
  totalPages?: number | null;
  totalItems?: number | null;
  pageSize?: number | null;
}

/** Converte valores desconhecidos da API em texto legível. */
function comoTexto(valor: unknown): string {
  if (typeof valor === "string") return valor;
  if (typeof valor === "number") return String(valor);
  if (Array.isArray(valor)) return valor.map(comoTexto).filter(Boolean).join(" > ");
  return "";
}

/** Cria o erro usado quando o chamador cancela a consulta. */
function criarErroAborto(): Error {
  const erro = new Error("Consulta ao Diário Oficial cancelada.");
  erro.name = "AbortError";
  return erro;
}

/** Monta a URL de busca com os parâmetros da API. */
function montarUrl(params: ParametrosBuscaDoe): string {
  const busca = new URLSearchParams();
  busca.set("FromDate", params.de);
  busca.set("ToDate", params.ate);
  busca.set("Page", String(params.pagina ?? 1));
  busca.set("PageSize", String(params.tamanho ?? 100));
  const termo = params.termo.trim();
  if (termo) busca.set("Terms", termo);
  return `${BASE_URL_DOE}?${busca.toString()}`;
}

/** Mapeia um item bruto da API para o contrato interno. */
function mapearPublicacao(item: ItemBrutoDoe): DoePublicacao {
  const id = item.id == null ? "" : String(item.id);
  const slug = typeof item.slug === "string" ? item.slug : "";
  return {
    id,
    data: typeof item.date === "string" ? item.date : "",
    titulo: typeof item.title === "string" ? item.title : "",
    slug,
    trecho: typeof item.excerpt === "string" ? item.excerpt : "",
    hierarquia: comoTexto(item.hierarchy),
    // Prefere a URL humana pelo slug; sem slug, usa a página por id.
    url: slug ? `https://doe.sp.gov.br/${slug}` : `https://doe.sp.gov.br/publicacao/${id}`,
  };
}

/**
 * Executa a requisição HTTP combinando o timeout de 30 s com o sinal do
 * chamador. O listener e o temporizador são sempre removidos ao final.
 */
async function requisitar(url: string, sinal?: AbortSignal): Promise<RespostaBrutaDoe> {
  if (sinal?.aborted) throw criarErroAborto();

  const controlador = new AbortController();
  const aoAbortar = () => controlador.abort();
  let estourouTempo = false;

  sinal?.addEventListener("abort", aoAbortar, { once: true });
  const temporizador = setTimeout(() => {
    estourouTempo = true;
    controlador.abort();
  }, TIMEOUT_REQUISICAO_MS);

  try {
    const resposta = await fetch(url, {
      signal: controlador.signal,
      headers: { Accept: "application/json" },
    });
    if (!resposta.ok) {
      throw new ErroDoe(
        `A busca no Diário Oficial falhou (HTTP ${resposta.status}). Tente novamente em instantes.`,
      );
    }
    return (await resposta.json()) as RespostaBrutaDoe;
  } catch (erro) {
    if (estourouTempo) {
      throw new ErroDoe(
        "O Diário Oficial demorou mais de 30 segundos para responder. Tente novamente.",
        erro,
      );
    }
    if (sinal?.aborted) throw criarErroAborto();
    if (erro instanceof ErroDoe) throw erro;
    throw new ErroDoe(
      "Não foi possível consultar o Diário Oficial. Verifique sua conexão e tente novamente.",
      erro,
    );
  } finally {
    clearTimeout(temporizador);
    sinal?.removeEventListener("abort", aoAbortar);
  }
}

/** Busca uma página de publicações no DOE. */
export async function buscarPublicacoes(params: ParametrosBuscaDoe): Promise<DoeResposta> {
  const bruto = await requisitar(montarUrl(params), params.sinal);
  const items = (bruto.items ?? []).map(mapearPublicacao);
  return {
    items,
    currentPage: bruto.currentPage ?? params.pagina ?? 1,
    totalPages: bruto.totalPages ?? 1,
    totalItems: bruto.totalItems ?? items.length,
    pageSize: bruto.pageSize ?? params.tamanho ?? 100,
  };
}

/**
 * Busca todas as páginas de resultados (PageSize 1000), respeitando
 * `totalPages`, o sinal de cancelamento e o limite de segurança de 50 páginas.
 */
export async function buscarTodasAsPublicacoes(
  params: Omit<ParametrosBuscaDoe, "pagina" | "tamanho">,
): Promise<DoePublicacao[]> {
  const todas: DoePublicacao[] = [];
  let pagina = 1;
  let totalPaginas = 1;

  while (pagina <= totalPaginas && pagina <= MAX_PAGINAS) {
    const resposta = await buscarPublicacoes({
      ...params,
      pagina,
      tamanho: TAMANHO_PAGINA_COMPLETA,
    });
    todas.push(...resposta.items);
    totalPaginas = resposta.totalPages || 1;
    // Página vazia indica fim dos resultados, mesmo que totalPages minta.
    if (resposta.items.length === 0) break;
    pagina += 1;
  }

  return todas;
}

/**
 * Termos de fallback progressivos para quando nenhuma variante retornou nada.
 * Parte do prefixo mais longo (nome sem o último token) até "primeiro segundo",
 * descartando termos já consultados. Ex.: "Alexandre Guedes do Rosario Nogueira"
 * gera "ALEXANDRE GUEDES ROSARIO", "ALEXANDRE GUEDES", ...
 */
export function gerarTermosFallback(
  nome: string,
  variantesConsultadas: readonly string[] = [],
): string[] {
  const tokens = tokensSignificativos(nome);
  const termos: string[] = [];
  if (tokens.length === 1) termos.push(tokens[0]);
  for (let quantidade = tokens.length - 1; quantidade >= 2; quantidade -= 1) {
    termos.push(tokens.slice(0, quantidade).join(" "));
  }
  const jaConsultados = new Set(variantesConsultadas.map(normalizarTexto));
  return termos.filter((termo) => !jaConsultados.has(normalizarTexto(termo)));
}

/**
 * Consulta cada variante de grafia do nome e une os resultados por id,
 * ordenando por data decrescente. Tolera a falha de uma variante, mas lança
 * ErroDoe se todas falharem. O cancelamento do chamador interrompe a busca.
 */
export async function buscarPorVariantes(
  nome: string,
  de: string,
  ate: string,
  sinal?: AbortSignal,
): Promise<DoePublicacao[]> {
  const variantes = gerarVariantesConsulta(nome);
  if (variantes.length === 0) return [];

  const porId = new Map<string, DoePublicacao>();
  let sucessos = 0;
  let ultimoErro: unknown;

  for (const variante of variantes) {
    try {
      const publicacoes = await buscarTodasAsPublicacoes({ termo: variante, de, ate, sinal });
      sucessos += 1;
      for (const publicacao of publicacoes) {
        if (!porId.has(publicacao.id)) porId.set(publicacao.id, publicacao);
      }
    } catch (erro) {
      // Cancelamento do chamador não é tolerado: interrompe tudo.
      if (sinal?.aborted) throw erro;
      ultimoErro = erro;
    }
  }

  if (sucessos === 0) {
    throw ultimoErro instanceof ErroDoe
      ? ultimoErro
      : new ErroDoe(
          "Não foi possível consultar o Diário Oficial para nenhuma grafia do nome.",
          ultimoErro,
        );
  }

  // Nenhuma variante retornou resultados: tenta prefixos progressivos do nome.
  // A classificação local por nome fica a cargo de classificarPublicacao.
  if (porId.size === 0) {
    const termosFallback = gerarTermosFallback(nome, variantes).slice(0, 4);
    for (const termo of termosFallback) {
      try {
        const publicacoes = await buscarTodasAsPublicacoes({ termo, de, ate, sinal });
        for (const publicacao of publicacoes) {
          if (!porId.has(publicacao.id)) porId.set(publicacao.id, publicacao);
        }
        // O prefixo mais longo já retornou algo: evita consultas mais amplas.
        if (publicacoes.length > 0) break;
      } catch (erro) {
        // Cancelamento do chamador continua interrompendo tudo.
        if (sinal?.aborted) throw erro;
        // Fallback é best-effort: em caso de falha tenta o próximo prefixo.
      }
    }
  }

  return [...porId.values()].sort((a, b) => b.data.localeCompare(a.data));
}
