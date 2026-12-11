// Utilitários de CPF: validação pelos dígitos verificadores, variantes de
// busca, máscara para exibição e hash para armazenamento sem guardar o número.

/** Mantém apenas os dígitos do valor informado. */
export function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

/**
 * Valida um CPF pelo algoritmo oficial dos dois dígitos verificadores.
 * Rejeita sequências de 11 dígitos repetidos (000..., 111..., ...), que
 * passam no cálculo mas não são CPFs válidos.
 */
export function validarCpf(cpf: string): boolean {
  const digitos = somenteDigitos(cpf);
  if (digitos.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digitos)) return false;

  const calcularDigito = (quantidade: number, pesoInicial: number): number => {
    let soma = 0;
    for (let i = 0; i < quantidade; i += 1) {
      soma += Number(digitos[i]) * (pesoInicial - i);
    }
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  if (calcularDigito(9, 10) !== Number(digitos[9])) return false;
  return calcularDigito(10, 11) === Number(digitos[10]);
}

/** Formata um CPF como "000.000.000-00" quando houver 11 dígitos. */
export function formatarCpf(cpf: string): string {
  const digitos = somenteDigitos(cpf);
  if (digitos.length !== 11) return digitos;
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
}

/** Variantes usadas na busca: formatada e apenas dígitos (sem repetições). */
export function variantesCpf(cpf: string): string[] {
  return [...new Set([formatarCpf(cpf), somenteDigitos(cpf)].filter(Boolean))];
}

/** Mascara o CPF para exibição, expondo apenas o miolo: "***.982.247-**". */
export function mascararCpf(cpf: string): string {
  const digitos = somenteDigitos(cpf);
  const meio1 = digitos.slice(3, 6).padEnd(3, "*");
  const meio2 = digitos.slice(6, 9).padEnd(3, "*");
  return `***.${meio1}.${meio2}-**`;
}

/** Gera o SHA-256 em hexadecimal dos 11 dígitos do CPF. */
export async function hashCpf(cpf: string): Promise<string> {
  const digitos = somenteDigitos(cpf);
  const dados = new TextEncoder().encode(digitos);
  const resumo = await crypto.subtle.digest("SHA-256", dados);
  return Array.from(new Uint8Array(resumo))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
