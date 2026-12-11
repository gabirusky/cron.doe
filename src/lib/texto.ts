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

/** Tokens com 2+ caracteres, sem conectivos (DE, DA, DO, ...). */
export function tokensSignificativos(nome: string): string[] {
  return normalizarTexto(nome)
    .split(" ")
    .filter((token) => token.length >= 2 && !CONECTIVOS.has(token));
}

export function ehConectivo(token: string): boolean {
  return CONECTIVOS.has(normalizarTexto(token));
}
