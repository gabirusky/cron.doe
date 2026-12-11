import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { BellRing, Settings, X } from "lucide-react";
import type { ToastNotificacao } from "@/hooks/useNotificacoes";
import { useNotificacoes } from "@/hooks/useNotificacoes";
import { usePreferencias } from "@/hooks/usePreferencias";
import { DialogoConfiguracoes } from "@/components/DialogoConfiguracoes";
import { Button } from "@/components/ui/button";
import { MinhasPesquisas } from "@/pages/MinhasPesquisas";

gsap.registerPlugin(useGSAP);

function ToastsNotificacao({
  toasts,
  aoDispensar,
}: {
  toasts: ToastNotificacao[];
  aoDispensar: (id: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itensRef = useRef(new Map<number, HTMLDivElement>());
  const idsAnterioresRef = useRef(new Set<number>());
  const assinaturaIds = toasts.map((toast) => toast.id).join(",");

  useGSAP(
    () => {
      const idsAnteriores = idsAnterioresRef.current;
      const idsAtuais = toasts.map((toast) => toast.id);
      const novos = idsAtuais.filter((id) => !idsAnteriores.has(id));
      idsAnterioresRef.current = new Set(idsAtuais);

      // Remove referências de toasts que já saíram da lista.
      for (const id of itensRef.current.keys()) {
        if (!idsAtuais.includes(id)) itensRef.current.delete(id);
      }

      if (novos.length === 0) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const elementos = novos
          .map((id) => itensRef.current.get(id))
          .filter((el): el is HTMLDivElement => Boolean(el));
        if (elementos.length === 0) return;

        gsap.fromTo(
          elementos,
          { opacity: 0, x: 24 },
          { opacity: 1, x: 0, duration: 0.25, ease: "power2.out", stagger: 0.06 },
        );
      });

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [assinaturaIds] },
  );

  if (toasts.length === 0) return null;
  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed bottom-12 right-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          ref={(el) => {
            if (el) itensRef.current.set(toast.id, el);
            else itensRef.current.delete(toast.id);
          }}
          role="status"
          className="pointer-events-auto flex items-start gap-3 rounded-lg border bg-white p-3 shadow-lg"
        >
          <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium leading-snug">{toast.titulo}</p>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{toast.descricao}</p>
          </div>
          <button
            type="button"
            onClick={() => aoDispensar(toast.id)}
            aria-label="Fechar notificação"
            className="rounded-sm p-0.5 text-muted-foreground hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const preferenciasApi = usePreferencias();
  const notificacoesApi = useNotificacoes({
    habilitado: preferenciasApi.preferencias.notificacoes,
  });
  const [configAberto, setConfigAberto] = useState(false);
  const [versaoDados, setVersaoDados] = useState(0);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-white px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-black tracking-tight text-primary-foreground"
            aria-hidden="true"
          >
            DOE
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold leading-none tracking-tight">
              auto-search-doe
            </h1>
            <p className="mt-1 hidden truncate text-xs text-muted-foreground sm:block">
              Citações no Diário Oficial do Estado de São Paulo
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => setConfigAberto(true)}>
          <Settings />
          <span className="hidden sm:inline">Configurações</span>
        </Button>
      </header>

      <MinhasPesquisas
        preferencias={preferenciasApi.preferencias}
        aoNotificar={notificacoesApi.notificar}
        versaoDados={versaoDados}
      />

      <DialogoConfiguracoes
        aberto={configAberto}
        aoMudarAberto={setConfigAberto}
        preferencias={preferenciasApi}
        permissao={notificacoesApi.permissao}
        pedirPermissao={notificacoesApi.pedirPermissao}
        aoLimparDados={() => setVersaoDados((versao) => versao + 1)}
      />

      <ToastsNotificacao toasts={notificacoesApi.toasts} aoDispensar={notificacoesApi.dispensar} />
    </div>
  );
}
