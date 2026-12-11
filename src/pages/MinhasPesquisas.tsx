import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import type { Consulta, PreferenciasApp, ResultadoDoe } from "@/lib/contratos";
import { useConsultas } from "@/hooks/useConsultas";
import { usePrimeiroAcesso } from "@/hooks/usePrimeiroAcesso";
import { useResultados } from "@/hooks/useResultados";
import { useAtualizacao } from "@/hooks/useAtualizacao";
import { useNovidades } from "@/hooks/useNovidades";
import { BarraStatus } from "@/components/BarraStatus";
import { CardPesquisaNome } from "@/components/CardPesquisaNome";
import { DialogoAdicionarNomes } from "@/components/DialogoAdicionarNomes";
import { DialogoConfigConsulta } from "@/components/DialogoConfigConsulta";
import { DialogoNovidades } from "@/components/DialogoNovidades";
import { PrimeiroAcesso } from "@/components/PrimeiroAcesso";
import { Sidebar } from "@/components/Sidebar";
import { Resultados } from "@/pages/Resultados";
import { mensagemErro } from "@/components/formatadores";
import { normalizarNome, validarNome } from "@/lib/validacaoNome";
import { cn } from "@/lib/utils";

gsap.registerPlugin(Flip);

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

  const primeiroAcesso = usePrimeiroAcesso();
  const [onboardingVisivel, setOnboardingVisivel] = useState(false);
  const [faseOnboarding, setFaseOnboarding] = useState<"central" | "transicao" | "concluido">(
    "central",
  );
  const [nomePrimeiroAcesso, setNomePrimeiroAcesso] = useState("");
  const [adicionandoPrimeiro, setAdicionandoPrimeiro] = useState(false);
  const [erroPrimeiro, setErroPrimeiro] = useState<string | null>(null);
  const [nomeRapido, setNomeRapido] = useState("");
  const [adicionandoRapido, setAdicionandoRapido] = useState(false);
  const [erroRapido, setErroRapido] = useState<string | null>(null);
  const raizRef = useRef<HTMLDivElement>(null);
  const cardPrimeiroAcessoRef = useRef<HTMLFormElement>(null);
  const flipStateRef = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const transicaoFinalizadaRef = useRef(false);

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

  const adicionarNome = useCallback(
    async (nome: string, cpf: string | null = null) => {
      const consulta = await consultasApi.adicionar(nome, cpf);
      if (
        consulta.janelaDias !== preferencias.janelaDias ||
        consulta.intervaloMin !== Math.max(5, preferencias.intervaloGlobalMin)
      ) {
        try {
          await consultasApi.atualizar(consulta.id, {
            janelaDias: preferencias.janelaDias,
            intervaloMin: Math.max(5, preferencias.intervaloGlobalMin),
          });
        } catch {
          // Preferências são secundárias: o nome já foi salvo e não deve ser duplicado.
        }
      }
      setSelecionadaId(consulta.id);
      return consulta;
    },
    [consultasApi, preferencias.janelaDias, preferencias.intervaloGlobalMin],
  );

  const enviarPrimeiroAcesso = async () => {
    if (adicionandoPrimeiro) return;
    const nome = normalizarNome(nomePrimeiroAcesso);
    const problema = validarNome(nome);
    if (problema) {
      setErroPrimeiro(problema);
      return;
    }
    const card = cardPrimeiroAcessoRef.current;
    const estado = card ? Flip.getState(card) : null;
    setAdicionandoPrimeiro(true);
    setErroPrimeiro(null);
    try {
      await adicionarNome(nome);
      flipStateRef.current = estado;
      transicaoFinalizadaRef.current = false;
      setFaseOnboarding("transicao");
    } catch (e) {
      setErroPrimeiro(mensagemErro(e));
    } finally {
      setAdicionandoPrimeiro(false);
    }
  };

  const enviarNomeRapido = async () => {
    if (adicionandoRapido) return;
    const nome = normalizarNome(nomeRapido);
    const problema = validarNome(nome);
    if (problema) {
      setErroRapido(problema);
      return;
    }
    setAdicionandoRapido(true);
    setErroRapido(null);
    try {
      await adicionarNome(nome);
      setNomeRapido("");
    } catch (e) {
      setErroRapido(mensagemErro(e));
    } finally {
      setAdicionandoRapido(false);
    }
  };

  const fecharPrimeiroAcesso = async () => {
    try {
      await primeiroAcesso.dispensar();
      setOnboardingVisivel(false);
    } catch (e) {
      setErroPrimeiro(mensagemErro(e));
    }
  };

  // Mostra o onboarding apenas para quem ainda não tem nomes e não concluiu/dispensou.
  useEffect(() => {
    if (onboardingVisivel) return;
    if (primeiroAcesso.carregando || primeiroAcesso.erro) return;
    if (primeiroAcesso.status !== "pending") return;
    if (consultasApi.carregando || consultasApi.erro) return;
    if (consultasApi.consultas.length > 0) return;
    transicaoFinalizadaRef.current = false;
    setFaseOnboarding("central");
    setOnboardingVisivel(true);
  }, [
    onboardingVisivel,
    primeiroAcesso.carregando,
    primeiroAcesso.erro,
    primeiroAcesso.status,
    consultasApi.carregando,
    consultasApi.erro,
    consultasApi.consultas.length,
  ]);

  // Usuários que já têm nomes nunca devem ver o onboarding, nem retroativamente.
  useEffect(() => {
    if (onboardingVisivel) return;
    if (primeiroAcesso.carregando || primeiroAcesso.status !== "pending") return;
    if (consultasApi.carregando) return;
    if (consultasApi.consultas.length === 0) return;
    void primeiroAcesso.concluir().catch(() => {
      // Falha ao persistir não bloqueia o aplicativo; na próxima carga tenta de novo.
    });
  }, [
    onboardingVisivel,
    primeiroAcesso.carregando,
    primeiroAcesso.status,
    primeiroAcesso.concluir,
    consultasApi.carregando,
    consultasApi.consultas.length,
  ]);

  // Entrada do card central e do backdrop.
  useLayoutEffect(() => {
    if (!onboardingVisivel || faseOnboarding !== "central") return;
    const contexto = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          "[data-onboarding-backdrop]",
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: 0.25, ease: "power1.out" },
        );
        gsap.fromTo(
          '[data-flip-id="first-name-search"]',
          { autoAlpha: 0, y: 18, scale: 0.97 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.45,
            ease: "power3.out",
            delay: 0.05,
          },
        );
      });
      return () => mm.revert();
    }, raizRef);
    return () => contexto.revert();
  }, [onboardingVisivel, faseOnboarding]);

  // Transição principal: card central -> card compacto da sidebar.
  useLayoutEffect(() => {
    if (faseOnboarding !== "transicao") return;
    const estado = flipStateRef.current;
    const finalizar = () => {
      if (transicaoFinalizadaRef.current) return;
      transicaoFinalizadaRef.current = true;
      flipStateRef.current = null;
      setOnboardingVisivel(false);
      setFaseOnboarding("concluido");
      void primeiroAcesso.concluir().catch((e) => setErroPrimeiro(mensagemErro(e)));
    };
    if (!estado) {
      finalizar();
      return;
    }
    const contexto = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const linha = gsap.timeline({ onComplete: finalizar });
        linha.add(
          Flip.from(estado, {
            targets: '[data-flip-id="first-name-search"]',
            duration: 0.8,
            ease: "power3.inOut",
            absolute: true,
            nested: true,
            scale: true,
          }),
        );
        linha.to(
          "[data-onboarding-backdrop]",
          { autoAlpha: 0, duration: 0.3, ease: "power1.out" },
          "-=0.15",
        );
        return () => linha.kill();
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        finalizar();
      });
      return () => mm.revert();
    }, raizRef);
    return () => contexto.revert();
    // `finalizar`/`primeiroAcesso` são estáveis o bastante para esta transição única.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faseOnboarding]);

  const decidindoOnboarding = primeiroAcesso.carregando || consultasApi.carregando;
  const mostrarPesquisaRapida =
    !decidindoOnboarding && (!onboardingVisivel || faseOnboarding === "transicao");

  return (
    <div ref={raizRef} className="flex min-h-0 flex-1 flex-col">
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
          pesquisaRapida={
            mostrarPesquisaRapida ? (
              <CardPesquisaNome
                variante="sidebar"
                valor={nomeRapido}
                aoMudarValor={setNomeRapido}
                aoEnviar={() => void enviarNomeRapido()}
                carregando={adicionandoRapido}
                erro={erroRapido}
              />
            ) : undefined
          }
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
          await adicionarNome(nome, cpf);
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

      <PrimeiroAcesso
        aberto={onboardingVisivel}
        cardVisivel={faseOnboarding === "central"}
        nome={nomePrimeiroAcesso}
        aoMudarNome={setNomePrimeiroAcesso}
        aoEnviar={() => void enviarPrimeiroAcesso()}
        aoFechar={() => void fecharPrimeiroAcesso()}
        carregando={adicionandoPrimeiro}
        erro={erroPrimeiro}
        formRef={cardPrimeiroAcessoRef}
      />
    </div>
  );
}
