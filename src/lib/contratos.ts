// Contratos compartilhados entre os módulos do aplicativo.
// Os módulos importam daqui para trabalharem em paralelo sem depender da implementação uns dos outros.

export type StatusCorrespondencia = "confirmado" | "revisar";

export interface Consulta {
  id: number;
  termo: string;
  termoNormalizado: string;
  cpfHash: string | null;
  cpfMascarado: string | null;
  ativo: boolean;
  janelaDias: number;
  intervaloMin: number;
  notificar: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface NovaConsulta {
  termo: string;
  cpf?: string | null;
}

export interface ResultadoDoe {
  id: number;
  consultaId: number;
  publicationId: string;
  data: string;
  titulo: string;
  trecho: string;
  hierarquia: string;
  url: string;
  status: StatusCorrespondencia;
  visto: boolean;
  notificado: boolean;
  coletadoEm: string;
}

export interface NovoResultado {
  publicationId: string;
  data: string;
  titulo: string;
  trecho: string;
  hierarquia: string;
  url: string;
  status: StatusCorrespondencia;
}

export interface EstadoSync {
  consultaId: number;
  ultimaVerificacao: string | null;
  ultimoTotal: number | null;
  ultimoErro: string | null;
}

export interface DoePublicacao {
  id: string;
  data: string;
  titulo: string;
  slug: string;
  trecho: string;
  hierarquia: string;
  url: string;
}

export interface DoeResposta {
  items: DoePublicacao[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
}

export interface ParametrosBuscaDoe {
  termo: string;
  de: string; // AAAA-MM-DD
  ate: string; // AAAA-MM-DD
  pagina?: number;
  tamanho?: number;
  sinal?: AbortSignal;
}

/**
 * Contrato do banco local usado pela interface.
 * A implementação real fica em src/lib/db.
 */
export interface BancoDoe {
  listarConsultas(): Promise<Consulta[]>;
  obterConsulta(id: number): Promise<Consulta | null>;
  criarConsulta(input: NovaConsulta): Promise<Consulta>;
  atualizarConsulta(
    id: number,
    patch: Partial<Pick<Consulta, "termo" | "ativo" | "janelaDias" | "intervaloMin" | "notificar">>,
  ): Promise<void>;
  excluirConsulta(id: number): Promise<void>;

  salvarResultados(consultaId: number, resultados: NovoResultado[]): Promise<number>;
  listarResultados(consultaId: number): Promise<ResultadoDoe[]>;
  contarNovas(consultaId: number): Promise<number>;
  contarNovasTodas(): Promise<Record<number, number>>;
  marcarVistos(consultaId: number, ids?: number[]): Promise<void>;
  marcarNotificados(ids: number[]): Promise<void>;
  listarNaoNotificados(): Promise<ResultadoDoe[]>;

  obterEstado(consultaId: number): Promise<EstadoSync | null>;
  salvarEstado(estado: EstadoSync): Promise<void>;

  obterConfig(chave: string): Promise<string | null>;
  salvarConfig(chave: string, valor: string): Promise<void>;

  exportarJson(): Promise<string>;
  limparTudo(): Promise<void>;
}

export interface PreferenciasApp {
  autostart: boolean;
  fecharParaBandeja: boolean;
  notificacoes: boolean;
  intervaloGlobalMin: number;
  janelaDias: number;
}
