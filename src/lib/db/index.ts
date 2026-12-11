// Camada de banco local do auto-search-doe.
export { obterBanco, resetarBancoParaTestes } from "./database";
export { BancoMemoria } from "./emMemoria";
export { BancoSql } from "./bancoSql";
export { MIGRACOES, SCHEMA_VERSION, aplicarMigracoes } from "./migracoes";
export type { ExecutorSql } from "./migracoes";
export { hashCpf, mascararCpf } from "@/lib/doe";
export { somenteDigitos as somenteDigitosCpf } from "@/lib/doe";
export type { ExportacaoBanco } from "./tipos";
