// Utilitários de texto compartilhados por todo o aplicativo.

export const CONECTIVOS = new Set([
  "DE",
  "DA",
  "DO",
  "DAS",
  "DOS",
  "E",
  "EM",
  "NA",
  "NO",
  "NAS",
  "NOS",
]);

/**
 * Conectivos que podem aparecer no meio de um nome completo.
 * "E" e preposições de lugar ficam de fora para não unir nomes de pessoas
 * diferentes ("Silva e Santos").
 */
export const CONECTIVOS_NOME = new Set(["DE", "DA", "DO", "DAS", "DOS"]);

/** Remove acentos mantendo o restante do texto. */
export function removerAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Maiúsculas, sem acento, sem pontuação e com espaços normalizados. */
export function normalizarTexto(texto: string): string {
  return removerAcento(texto)
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Tokens com 1+ caracteres (iniciais incluídas), sem conectivos (DE, DA, DO, ...). */
export function tokensSignificativos(nome: string): string[] {
  return normalizarTexto(nome)
    .split(" ")
    .filter((token) => token.length >= 1 && !CONECTIVOS.has(token));
}

export function ehConectivo(token: string): boolean {
  return CONECTIVOS.has(normalizarTexto(token));
}

/** Conectivo que pode aparecer dentro de um nome (DE, DA, DO, DAS, DOS). */
export function ehConectivoNome(token: string): boolean {
  return CONECTIVOS_NOME.has(normalizarTexto(token));
}
