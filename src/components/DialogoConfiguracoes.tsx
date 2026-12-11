import { useEffect, useRef, useState } from "react";
import { Download, Trash } from "lucide-react";
import { obterBanco } from "@/lib/db";
import type { PreferenciasApp } from "@/lib/contratos";
import type { EstadoPermissao } from "@/hooks/useNotificacoes";
import type { UsePreferencias } from "@/hooks/usePreferencias";
import { isoDia, mensagemErro } from "@/components/formatadores";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";

export interface DialogoConfiguracoesProps {
  aberto: boolean;
  aoMudarAberto: (aberto: boolean) => void;
  preferencias: UsePreferencias;
  permissao: EstadoPermissao;
  pedirPermissao: () => Promise<void>;
  aoLimparDados: () => void;
}

/** Preferências gerais do aplicativo. */
export function DialogoConfiguracoes({
  aberto,
  aoMudarAberto,
  preferencias,
  permissao,
  pedirPermissao,
  aoLimparDados,
}: DialogoConfiguracoesProps) {
  const { preferencias: valores, salvar } = preferencias;
  const [intervalo, setIntervalo] = useState(String(valores.intervaloGlobalMin));
  const [janela, setJanela] = useState(String(valores.janelaDias));
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const [confirmarLimpeza, setConfirmarLimpeza] = useState(false);
  const [limpando, setLimpando] = useState(false);
  const abertoAnterior = useRef(false);

  useEffect(() => {
    if (aberto && !abertoAnterior.current) {
      setIntervalo(String(valores.intervaloGlobalMin));
      setJanela(String(valores.janelaDias));
      setMensagem(null);
      setConfirmarLimpeza(false);
    }
    abertoAnterior.current = aberto;
  }, [aberto, valores.intervaloGlobalMin, valores.janelaDias]);

  const alterar = (patch: Partial<PreferenciasApp>) => {
    void salvar(patch).catch((e) => setMensagem(mensagemErro(e)));
  };

  const salvarNumeros = async () => {
    const intervaloNum = Number(intervalo);
    const janelaNum = Number(janela);
    if (!Number.isInteger(intervaloNum) || intervaloNum < 5) {
      setMensagem("O intervalo global mínimo é de 5 minutos.");
      return;
    }
    if (!Number.isInteger(janelaNum) || janelaNum < 1 || janelaNum > 3650) {
      setMensagem("A janela padrão deve estar entre 1 e 3650 dias.");
      return;
    }
    try {
      await salvar({ intervaloGlobalMin: intervaloNum, janelaDias: janelaNum });
      setMensagem("Preferências salvas.");
    } catch (e) {
      setMensagem(mensagemErro(e));
    }
  };

  const exportar = async () => {
    setExportando(true);
    setMensagem(null);
    try {
      const banco = await obterBanco();
      const json = await banco.exportarJson();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `auto-search-doe-${isoDia()}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setMensagem("Exportação concluída.");
    } catch (e) {
      setMensagem(mensagemErro(e));
    } finally {
      setExportando(false);
    }
  };

  const limpar = async () => {
    setLimpando(true);
    setMensagem(null);
    try {
      const banco = await obterBanco();
      await banco.limparTudo();
      setConfirmarLimpeza(false);
      setMensagem("Todos os dados locais foram removidos.");
      aoLimparDados();
    } catch (e) {
      setMensagem(mensagemErro(e));
    } finally {
      setLimpando(false);
    }
  };

  return (
    <>
      <Dialog open={aberto} onOpenChange={aoMudarAberto}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configurações</DialogTitle>
          <DialogDescription>
            Preferências gerais do auto-search-doe. Tudo fica salvo apenas neste computador.
          </DialogDescription>
        </DialogHeader>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Inicialização</h3>
          <div className="flex items-center justify-between gap-4 rounded-md border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="autostart">Iniciar com o Windows</Label>
              <p className="text-xs text-muted-foreground">
                Abre o aplicativo automaticamente ao entrar no sistema.
              </p>
            </div>
            <Switch
              id="autostart"
              checked={valores.autostart}
              onCheckedChange={(valor) => alterar({ autostart: valor })}
            />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-md border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="bandeja">Fechar para a bandeja</Label>
              <p className="text-xs text-muted-foreground">
                Mantém as verificações em segundo plano ao fechar a janela.
              </p>
            </div>
            <Switch
              id="bandeja"
              checked={valores.fecharParaBandeja}
              onCheckedChange={(valor) => alterar({ fecharParaBandeja: valor })}
            />
          </div>
        </section>

        <Separator />

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Notificações</h3>
          <div className="flex items-center justify-between gap-4 rounded-md border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="notificacoes">Avisar sobre novas citações</Label>
              <p className="text-xs text-muted-foreground">
                Um aviso por citação nova encontrada.
              </p>
            </div>
            <Switch
              id="notificacoes"
              checked={valores.notificacoes}
              onCheckedChange={(valor) => alterar({ notificacoes: valor })}
            />
          </div>
          {permissao !== "concedida" && permissao !== "indisponivel" ? (
            <div className="flex items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs text-amber-900">
                {permissao === "negada"
                  ? "As notificações do sistema estão bloqueadas. Libere nas configurações do Windows."
                  : "Permita as notificações do sistema para receber avisos fora do aplicativo."}
              </p>
              {permissao === "padrao" ? (
                <Button size="sm" variant="outline" onClick={() => void pedirPermissao()}>
                  Permitir
                </Button>
              ) : null}
            </div>
          ) : null}
        </section>

        <Separator />

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Atualização automática</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="intervalo-global">Intervalo global (minutos)</Label>
              <Input
                id="intervalo-global"
                type="number"
                min={5}
                value={intervalo}
                onChange={(evento) => setIntervalo(evento.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="janela-padrao">Janela padrão (dias)</Label>
              <Input
                id="janela-padrao"
                type="number"
                min={1}
                value={janela}
                onChange={(evento) => setJanela(evento.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            O intervalo global é um piso: cada nome também respeita o próprio intervalo, com mínimo
            de 5 minutos.
          </p>
          <Button size="sm" variant="secondary" onClick={() => void salvarNumeros()}>
            Salvar preferências de atualização
          </Button>
        </section>

        <Separator />

        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Dados locais</h3>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Exporte uma cópia em JSON ou apague tudo o que foi salvo neste computador.
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => void exportar()} disabled={exportando}>
                <Download />
                {exportando ? "Exportando…" : "Exportar JSON"}
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setConfirmarLimpeza(true)}
                disabled={limpando}
              >
                <Trash />
                Limpar dados
              </Button>
            </div>
          </div>
        </section>

        {mensagem ? <p className="text-sm text-muted-foreground">{mensagem}</p> : null}
        {preferencias.erro ? (
          <p className="text-sm text-destructive">{preferencias.erro}</p>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => aoMudarAberto(false)}>
            Fechar
          </Button>
        </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmarLimpeza} onOpenChange={setConfirmarLimpeza}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Limpar todos os dados</DialogTitle>
            <DialogDescription>
              Isso remove nomes cadastrados, citações salvas, contagens e preferências deste
              computador. Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmarLimpeza(false)}
              disabled={limpando}
            >
              Cancelar
            </Button>
            <Button variant="destructive" onClick={() => void limpar()} disabled={limpando}>
              {limpando ? "Limpando…" : "Apagar tudo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
