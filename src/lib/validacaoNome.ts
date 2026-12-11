// Validação e normalização de nomes digitados pelo usuário.
// Centraliza a regra usada no diálogo de cadastro e no onboarding de primeiro acesso.

/** Remove espaços excedentes das pontas e entre as palavras, preservando a grafia. */
export function normalizarNome(valor: string): string {
  return valor.trim().replace(/\s+/g, " ");
}

/**
 * Valida um nome completo. Exige ao menos duas palavras para reduzir
 * correspondências falsas no Diário Oficial.
 */
export function validarNome(valor: string): string | null {
  const tokens = normalizarNome(valor).split(" ").filter(Boolean);
  if (tokens.length < 2) return "Informe nome e sobrenome (pelo menos duas palavras).";
  return null;
}
