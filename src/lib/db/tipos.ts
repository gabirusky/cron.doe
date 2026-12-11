import type { Consulta, EstadoSync, ResultadoDoe } from "@/lib/contratos";

/** Estrutura serializada por BancoDoe.exportarJson(). */
export interface ExportacaoBanco {
  consultas: Consulta[];
  resultados: ResultadoDoe[];
  estadoSync: EstadoSync[];
  config: Record<string, string>;
}
