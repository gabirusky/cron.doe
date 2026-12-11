// Classificação de uma publicação do DOE em relação ao nome (e CPF) buscados.
// Só aceita o nome em sequência: os tokens precisam aparecer na mesma ordem e
// adjacentes (conectivos são permitidos entre eles). Nunca casa sobrenome de
// uma pessoa com o nome de outra. "confirmado" = correspondência; null = não é.

import type { DoePublicacao, StatusCorrespondencia } from "@/lib/contratos";
import { somenteDigitos, validarCpf } from "./cpf";
import { contemSequenciaNormalizada, normalizarTexto, tokensSignificativos } from "./normalizar";

/** Verifica se os dígitos do CPF aparecem no texto, ignorando pontuação. */
function cpfApareceNoTexto(textoNormalizado: string, cpf: string): boolean {
  const digitos = somenteDigitos(cpf);
  if (!digitos) return false;
  return textoNormalizado.replace(/\D/g, "").includes(digitos);
}

/**
 * Classifica uma publicação em relação ao nome e ao CPF informados.
 * Um CPF válido presente no texto confirma a correspondência; caso contrário
 * o nome precisa aparecer inteiro, em ordem e de forma contígua (ignorando
 * acentos e conectivos).
 */
export function classificarPublicacao(
  pub: DoePublicacao,
  nome: string,
  cpf?: string,
): StatusCorrespondencia | null {
  const texto = normalizarTexto(`${pub.titulo} ${pub.trecho}`);

  if (cpf && validarCpf(cpf) && cpfApareceNoTexto(texto, cpf)) {
    return "confirmado";
  }

  if (tokensSignificativos(nome).length === 0) return null;

  return contemSequenciaNormalizada(texto, nome) ? "confirmado" : null;
}
