// Normalização de texto usada na consulta ao Diário Oficial do Estado de São Paulo.
// Reaproveita os utilitários globais de "@/lib/texto" para manter a mesma regra
// de acentos, pontuação e conectivos em todo o aplicativo.

import {
  CONECTIVOS_NOME,
  ehConectivo,
  normalizarTexto,
  removerAcento,
  tokensSignificativos,
} from "@/lib/texto";

export { normalizarTexto, removerAcento, tokensSignificativos };

/**
 * Tokens significativos preservando a grafia original (acentos e caixa).
 * O critério de filtragem é o mesmo de `tokensSignificativos`: 2+ caracteres
 * e sem conectivos (DE, DA, DO, ...).
 */
export function tokensOriginais(nome: string): string[] {
  const tokens: string[] = [];
  for (const bruto of nome.trim().split(/\s+/)) {
    // Mantém letras, números e acentos; descarta pontuação e símbolos.
    const limpo = bruto.replace(/[^\p{L}\p{N}]+/gu, "");
    if (!limpo) continue;
    const normalizado = normalizarTexto(limpo);
    if (normalizado.length < 2 || ehConectivo(normalizado)) continue;
    tokens.push(limpo);
  }
  return tokens;
}

/** Escapa os caracteres especiais de expressão regular. */
export function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Verifica se `termoNormalizado` aparece em `textoNormalizado` respeitando
 * limites de palavra. A fronteira é qualquer caractere que não seja letra
 * maiúscula ou dígito, coerente com o texto produzido por `normalizarTexto`.
 */
export function contemTermoComLimite(textoNormalizado: string, termoNormalizado: string): boolean {
  if (!termoNormalizado) return false;
  const padrao = new RegExp(`(^|[^A-Z0-9])${escaparRegex(termoNormalizado)}(?![A-Z0-9])`);
  return padrao.test(textoNormalizado);
}

/**
 * Verifica se a frase aparece inteira e em ordem dentro do texto.
 * A comparação ignora acentos, caixa e pontuação e respeita limites de palavra.
 */
export function contemFraseNormalizada(texto: string, frase: string): boolean {
  return contemTermoComLimite(normalizarTexto(texto), normalizarTexto(frase));
}

/**
 * Verifica se os tokens significativos do nome aparecem na mesma ordem e
 * adjacentes no texto, permitindo apenas conectivos (DE, DA, DOS, ...) entre
 * eles. Evita casar o sobrenome de uma pessoa com o nome de outra.
 */
export function contemSequenciaNormalizada(texto: string, nome: string): boolean {
  const tokens = tokensSignificativos(nome);
  if (tokens.length === 0) return false;

  const conectivos = [...CONECTIVOS_NOME].sort((a, b) => b.length - a.length).join("|");
  const separador = `(?:\\s+(?:${conectivos}))*\\s+`;
  const padrao = new RegExp(
    `(^|[^A-Z0-9])${tokens.map(escaparRegex).join(separador)}(?![A-Z0-9])`,
  );
  return padrao.test(normalizarTexto(texto));
}
