// Geração de variantes de consulta para contornar a sensibilidade a acentos
// da API do DOE ("Plínio" != "Plinio"). As variantes preservam SEMPRE a ordem
// original das palavras do nome: nunca buscamos sobrenome antes do nome.

import { removerAcento, tokensOriginais } from "./normalizar";

const MAX_VARIANTES = 6;

/** Grafias possíveis de um token: a original e, se diferente, a sem acento. */
function grafias(token: string): string[] {
  const semAcento = removerAcento(token);
  return semAcento && semAcento !== token ? [token, semAcento] : [token];
}

/** Nome completo com espaços normalizados, preservando a grafia original. */
function nomeCompleto(nome: string): string {
  return nome.trim().replace(/\s+/g, " ");
}

/**
 * Gera até 6 variantes de consulta para um nome, cobrindo grafias com e sem
 * acento e mantendo a ordem original das palavras.
 */
export function gerarVariantesConsulta(nome: string): string[] {
  const tokens = tokensOriginais(nome);
  if (tokens.length === 0) return [];

  const variantes: string[] = [];

  const completo = nomeCompleto(nome);
  if (completo) {
    variantes.push(completo);
    const semAcento = removerAcento(completo);
    if (semAcento !== completo) variantes.push(semAcento);
  }

  // Produto cartesiano das grafias de cada token, na ordem do nome.
  let combinacoes: string[][] = [[]];
  for (const token of tokens) {
    const opcoes = grafias(token);
    const proximas: string[][] = [];
    for (const combinacao of combinacoes) {
      for (const opcao of opcoes) proximas.push([...combinacao, opcao]);
    }
    combinacoes = proximas;
  }
  for (const combinacao of combinacoes) variantes.push(combinacao.join(" "));

  // Deduplica preservando a ordem, descarta vazios e limita o total.
  return [...new Set(variantes.map((variante) => variante.trim()).filter(Boolean))].slice(
    0,
    MAX_VARIANTES,
  );
}
