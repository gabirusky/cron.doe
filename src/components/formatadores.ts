import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";

/** Converte um texto ISO em Date tratando datas sem hora como horário local. */
export function paraData(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const somenteData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (somenteData) {
    const [, ano, mes, dia] = somenteData;
    return new Date(Number(ano), Number(mes) - 1, Number(dia));
  }
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? null : data;
}

/** Formata como dd/mm/aaaa. */
export function formatarData(iso: string | null | undefined): string {
  const data = paraData(iso);
  if (!data) return "—";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(data);
}

/** Formata como dd/mm/aaaa às HH:mm. */
export function formatarDataHora(iso: string | null | undefined): string {
  const data = paraData(iso);
  if (!data) return "—";
  const dia = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(data);
  const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(data);
  return `${dia} às ${hora}`;
}

/** Data local no formato AAAA-MM-DD. */
export function isoDia(data: Date = new Date()): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/** Data limite (hoje menos N dias) no formato AAAA-MM-DD. */
export function diaLimite(dias: number, base: Date = new Date()): string {
  const alvo = new Date(base.getFullYear(), base.getMonth(), base.getDate() - Math.max(0, dias));
  return isoDia(alvo);
}

/** Minutos decorridos desde um instante ISO. */
export function minutosDesde(iso: string | null | undefined): number | null {
  const data = paraData(iso);
  if (!data) return null;
  return (Date.now() - data.getTime()) / 60_000;
}

export function formatarNumero(valor: number): string {
  return new Intl.NumberFormat("pt-BR").format(valor);
}

export function plural(quantidade: number, singular: string, pluralForma: string): string {
  return quantidade === 1 ? singular : pluralForma;
}

/** Mensagem legível a partir de um erro desconhecido. */
export function mensagemErro(erro: unknown): string {
  if (erro instanceof Error) return erro.message;
  if (typeof erro === "string") return erro;
  if (erro && typeof erro === "object" && "message" in erro) {
    const mensagem = (erro as { message?: unknown }).message;
    if (typeof mensagem === "string") return mensagem;
  }
  return "Ocorreu um erro inesperado.";
}

export function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

/** Máscara progressiva de CPF: 000.000.000-00. */
export function mascararCpfParcial(valor: string): string {
  const digitos = somenteDigitos(valor).slice(0, 11);
  if (digitos.length <= 3) return digitos;
  if (digitos.length <= 6) return `${digitos.slice(0, 3)}.${digitos.slice(3)}`;
  if (digitos.length <= 9) return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`;
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
}

/** Abre um link no navegador do sistema (Tauri) ou em uma nova aba. */
export async function abrirLinkExterno(url: string): Promise<void> {
  if (!url) return;
  if (isTauri()) {
    await openUrl(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
