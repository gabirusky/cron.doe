import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Consulta, PreferenciasApp, ResultadoDoe } from "@/lib/contratos";
import { useConsultas } from "@/hooks/useConsultas";
import { useResultados } from "@/hooks/useResultados";
import { useAtualizacao } from "@/hooks/useAtualizacao";
import { useNovidades } from "@/hooks/useNovidades";
import { BarraStatus } from "@/components/BarraStatus";
import { DialogoAdicionarNomes } from "@/components/DialogoAdicionarNomes";
import { DialogoConfigConsulta } from "@/components/DialogoConfigConsulta";
import { DialogoNovidades } from "@/components/DialogoNovidades";
import { Sidebar } from "@/components/Sidebar";
import { Resultados } from "@/pages/Resultados";
import { mensagemErro } from "@/components/formatadores";
import { cn } from "@/lib/utils";

export interface MinhasPesquisasProps {
  preferencias: PreferenciasApp;
  aoNotificar: (consulta: Consulta, resultado: ResultadoDoe) => void;
  versaoDados?: number;
}

/** Tela principal: lista de nomes à esquerda e resultados à direita. */
export function MinhasPesquisas({ preferencias, aoNotificar, versaoDados }: MinhasPesquisasProps) {
  const consultasApi = useConsultas();
  const [selecionadaId, setSelecionadaId] = useState<number | null>(null);
  const [vistaMobile, setVistaMobile] = useState<"lista" | "resultados">("lista");
  const [adicionarAberto, setAdicionarAberto] = useState(false);
  const [configAlvo, setConfigAlvo] = useState<Consulta | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const resultadosApi = useResultados(selecionadaId);
  const marcarVistos = async (ids?: number[]) => {
    await resultadosApi.marcarVistos(ids);
    await consultasApi.recarregarContagens();
  };
  const novidadesApi = useNovidades(resultadosApi.resultados, {
    chave: selecionadaId,
    carregando: resultadosApi.carregando,
    autoAbrir: true,
    aoMarcarVistos: marcarVistos,
  });
  const atualizacaoApi = useAtualizacao(consultasApi.consultas, {
    intervaloMinimoMin: preferencias.intervaloGlobalMin,
    aoNovosResultados: (consulta, novos) => {
      novos.forEach((resultado) => {
        if (consulta.notificar) aoNotificar(consulta, resultado);
      });
      void consultasApi.recarregarContagens();
      if (consulta.id === selecionadaId) void resultadosApi.recarregar();
    },
  });

  const selecionada = consultasApi.consultas.find((consulta) => consulta.id === selecionadaId) ?? null;

  useEffect(() => {
    if (consultasApi.consultas.length === 0) {
      if (selecionadaId !== null) setSelecionadaId(null);
      return;
    }
    const existe = consultasApi.consultas.some((consulta) => consulta.id === selecionadaId);
    if (selecionadaId === null || !existe) {
      setSelecionadaId(consultasApi.consultas[0].id);
    }
  }, [consultasApi.consultas, selecionadaId]);

  // Após exportar/limpar dados nas configurações, recarrega as listas.
  const versaoRef = useRef(0);
  const { recarregar: recarregarConsultas } = consultasApi;
  const { recarregar: recarregarResultados } = resultadosApi;
  useEffect(() => {
    const atual = versaoDados ?? 0;
    if (atual === versaoRef.current) return;
    versaoRef.current = atual;
    void recarregarConsultas();
    void recarregarResultados();
  }, [versaoDados, recarregarConsultas, recarregarResultados]);

  const totalNovidades = useMemo(
    () => Object.values(consultasApi.contagens).reduce((soma, valor) => soma + valor, 0),
    [consultasApi.contagens],
  );

  const pendentesNovidades = useMemo(
    () => resultadosApi.resultados.filter((resultado) => !resultado.visto),
    [resultadosApi.resultados],
  );

  const ultimaVerificacao = useMemo(() => {
    const datas = Object.values(atualizacaoApi.estados)
      .map((estado) => estado.ultimaVerificacao)
      .filter((data): data is string => Boolean(data))
      .sort();
    return datas[datas.length - 1] ?? resultadosApi.estado?.ultimaVerificacao ?? null;
  }, [atualizacaoApi.estados, resultadosApi.estado]);

  const selecionar = (id: number) => {
    setSelecionadaId(id);
    setVistaMobile("resultados");
  };

  const alternarAtivo = (consulta: Consulta) => {
    void consultasApi
      .atualizar(consulta.id, { ativo: !consulta.ativo })
      .catch((e) => setErroAcao(mensagemErro(e)));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {erroAcao ? (
        <div className="flex items-center justify-between gap-2 border-b border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive">
          <span>{erroAcao}</span>
          <button
            type="button"
            onClick={() => setErroAcao(null)}
            aria-label="Fechar aviso"
            className="rounded-sm p-0.5 hover:bg-destructive/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          consultas={consultasApi.consultas}
          contagens={consultasApi.contagens}
          selecionadaId={selecionadaId}
          carregando={consultasApi.carregando}
          erro={consultasApi.erro}
          aoSelecionar={selecionar}
          aoAbrirAdicionar={() => setAdicionarAberto(true)}
          aoAbrirConfigConsulta={setConfigAlvo}
          aoAlternarAtivo={alternarAtivo}
          aoExcluir={consultasApi.excluir}
          aoRecarregar={() => void consultasApi.recarregar()}
          className={cn(vistaMobile === "resultados" && "hidden md:flex")}
        />
        <Resultados
          consulta={selecionada}
          resultados={resultadosApi}
          estadoAtualizacao={selecionadaId !== null ? atualizacaoApi.estados[selecionadaId] : undefined}
          aoAtualizar={() => {
            if (selecionadaId !== null) atualizacaoApi.atualizar(selecionadaId, true);
          }}
          aoVoltar={() => setVistaMobile("lista")}
          mostrarVoltar
          novidadesPendentes={pendentesNovidades.length}
          aoAbrirNovidades={() => novidadesApi.abrir(pendentesNovidades)}
          className={cn(vistaMobile === "lista" && "hidden md:flex")}
        />
      </div>

      <BarraStatus
        totalPesquisas={consultasApi.consultas.length}
        totalNovidades={totalNovidades}
        processando={atualizacaoApi.processando}
        ultimaVerificacao={ultimaVerificacao}
      />

      <DialogoAdicionarNomes
        aberto={adicionarAberto}
        aoMudarAberto={setAdicionarAberto}
        aoAdicionar={async (nome, cpf) => {
          const consulta = await consultasApi.adicionar(nome, cpf);
          if (
            consulta.janelaDias !== preferencias.janelaDias ||
            consulta.intervaloMin !== Math.max(5, preferencias.intervaloGlobalMin)
          ) {
            await consultasApi.atualizar(consulta.id, {
              janelaDias: preferencias.janelaDias,
              intervaloMin: Math.max(5, preferencias.intervaloGlobalMin),
            });
          }
          setSelecionadaId(consulta.id);
          setVistaMobile("resultados");
        }}
      />

      <DialogoConfigConsulta
        consulta={configAlvo}
        aberto={configAlvo !== null}
        aoMudarAberto={(aberto) => {
          if (!aberto) setConfigAlvo(null);
        }}
        aoSalvar={consultasApi.atualizar}
      />

      <DialogoNovidades novidades={novidadesApi} termo={selecionada?.termo ?? ""} />
    </div>
  );
}
