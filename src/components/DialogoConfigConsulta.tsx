import { useEffect, useState } from "react";
import type { Consulta } from "@/lib/contratos";
import type { PatchConsulta } from "@/hooks/useConsultas";
import { mensagemErro } from "@/components/formatadores";
import { Badge } from "@/components/ui/badge";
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
import { Switch } from "@/components/ui/switch";

export interface DialogoConfigConsultaProps {
  consulta: Consulta | null;
  aberto: boolean;
  aoMudarAberto: (aberto: boolean) => void;
  aoSalvar: (id: number, patch: PatchConsulta) => Promise<void>;
}

/** Configurações individuais de uma pesquisa. */
export function DialogoConfigConsulta({
  consulta,
  aberto,
  aoMudarAberto,
  aoSalvar,
}: DialogoConfigConsultaProps) {
  const [janela, setJanela] = useState("30");
  const [intervalo, setIntervalo] = useState("60");
  const [notificar, setNotificar] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto || !consulta) return;
    setJanela(String(consulta.janelaDias));
    setIntervalo(String(consulta.intervaloMin));
    setNotificar(consulta.notificar);
    setErro(null);
    setSalvando(false);
  }, [aberto, consulta]);

  const salvar = async () => {
    if (!consulta) return;
    const janelaNum = Number(janela);
    const intervaloNum = Number(intervalo);
    const problemas: string[] = [];
    if (!Number.isInteger(janelaNum) || janelaNum < 1 || janelaNum > 3650) {
      problemas.push("A janela de dias deve estar entre 1 e 3650.");
    }
    if (!Number.isInteger(intervaloNum) || intervaloNum < 5) {
      problemas.push("O intervalo mínimo entre verificações é de 5 minutos.");
    }
    if (problemas.length > 0) {
      setErro(problemas.join(" "));
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await aoSalvar(consulta.id, {
        janelaDias: janelaNum,
        intervaloMin: intervaloNum,
        notificar,
      });
      aoMudarAberto(false);
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={aoMudarAberto}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Configurações da pesquisa</DialogTitle>
          <DialogDescription>
            Ajuste como o nome é monitorado no Diário Oficial.
          </DialogDescription>
        </DialogHeader>

        {consulta ? (
          <div className="space-y-4">
            <div className="rounded-md border bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-900">{consulta.termo}</span>
                <Badge variant={consulta.ativo ? "sucesso" : "secondary"}>
                  {consulta.ativo ? "Ativa" : "Inativa"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {consulta.cpfMascarado ? `CPF ${consulta.cpfMascarado}` : "Sem CPF informado"}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="janela-dias">Janela de dias</Label>
                <Input
                  id="janela-dias"
                  type="number"
                  min={1}
                  max={3650}
                  value={janela}
                  onChange={(evento) => setJanela(evento.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Período consultado a cada verificação.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="intervalo-min">Intervalo (minutos)</Label>
                <Input
                  id="intervalo-min"
                  type="number"
                  min={5}
                  value={intervalo}
                  onChange={(evento) => setIntervalo(evento.target.value)}
                />
                <p className="text-xs text-muted-foreground">Mínimo de 5 minutos entre consultas.</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-md border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="notificar-consulta">Notificações deste nome</Label>
                <p className="text-xs text-muted-foreground">
                  Avisar quando novas citações forem encontradas.
                </p>
              </div>
              <Switch id="notificar-consulta" checked={notificar} onCheckedChange={setNotificar} />
            </div>

            {erro ? <p className="text-sm text-destructive">{erro}</p> : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => aoMudarAberto(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={salvando || !consulta}>
            {salvando ? "Salvando…" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
