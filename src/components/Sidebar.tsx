import { useMemo, useState, type ReactNode } from "react";
import {
  EllipsisVertical,
  FolderSearch,
  Pencil,
  Power,
  Search,
  Trash,
  X,
} from "lucide-react";
import type { Consulta } from "@/lib/contratos";
import { normalizarTexto } from "@/lib/texto";
import { mensagemErro, plural } from "@/components/formatadores";
import { BadgeNovidade } from "@/components/BadgeNovidade";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export interface SidebarProps {
  consultas: Consulta[];
  contagens: Record<number, number>;
  selecionadaId: number | null;
  carregando: boolean;
  erro: string | null;
  aoSelecionar: (id: number) => void;
  aoAbrirConfigConsulta: (consulta: Consulta) => void;
  aoAlternarAtivo: (consulta: Consulta) => void;
  aoExcluir: (id: number) => Promise<void>;
  aoRecarregar: () => void;
  /** Card compacto de pesquisa rápida (alvo do Flip do primeiro acesso). */
  pesquisaRapida?: ReactNode;
  className?: string;
}

/** Barra lateral com a lista de nomes monitorados. */
export function Sidebar({
  consultas,
  contagens,
  selecionadaId,
  carregando,
  erro,
  aoSelecionar,
  aoAbrirConfigConsulta,
  aoAlternarAtivo,
  aoExcluir,
  aoRecarregar,
  pesquisaRapida,
  className,
}: SidebarProps) {
  const [filtro, setFiltro] = useState("");
  const [excluirAlvo, setExcluirAlvo] = useState<Consulta | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);

  const filtroNormalizado = normalizarTexto(filtro);
  const filtradas = useMemo(() => {
    if (!filtroNormalizado) return consultas;
    return consultas.filter((consulta) =>
      normalizarTexto(consulta.termo).includes(filtroNormalizado),
    );
  }, [consultas, filtroNormalizado]);

  const confirmarExclusao = async () => {
    if (!excluirAlvo) return;
    setExcluindo(true);
    setErroExclusao(null);
    try {
      await aoExcluir(excluirAlvo.id);
      setExcluirAlvo(null);
    } catch (e) {
      setErroExclusao(mensagemErro(e));
    } finally {
      setExcluindo(false);
    }
  };

  return (
    <aside
      className={cn(
        "flex min-h-0 w-full flex-col border-r bg-muted/20 md:w-[340px] md:shrink-0",
        className,
      )}
    >
      <div className="space-y-3 border-b bg-white/70 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Minhas pesquisas</h2>
          <span className="text-xs text-muted-foreground">
            {consultas.length} {plural(consultas.length, "nome", "nomes")}
          </span>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filtro}
            onChange={(evento) => setFiltro(evento.target.value)}
            placeholder="Filtrar nomes…"
            className="bg-white pl-8"
            aria-label="Filtrar nomes"
          />
        </div>
        {pesquisaRapida ? <div className="pt-1">{pesquisaRapida}</div> : null}
      </div>

      <ScrollArea className="min-h-0 flex-1 p-2">
        {carregando && consultas.length === 0 ? (
          <div className="space-y-2 p-1">
            {[0, 1, 2].map((indice) => (
              <div key={indice} className="h-14 animate-pulse rounded-md bg-slate-200/70" />
            ))}
          </div>
        ) : erro ? (
          <div className="space-y-2 p-3 text-center">
            <p className="text-xs text-destructive">{erro}</p>
            <Button size="sm" variant="outline" onClick={aoRecarregar}>
              Tentar novamente
            </Button>
          </div>
        ) : consultas.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <FolderSearch className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium">Nenhum nome cadastrado</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use o campo de pesquisa acima para adicionar uma pessoa e monitorar citações no
                Diário Oficial do Estado de São Paulo.
              </p>
            </div>
          </div>
        ) : filtradas.length === 0 ? (
          <p className="p-4 text-center text-xs text-muted-foreground">
            Nenhum nome corresponde ao filtro.
          </p>
        ) : (
          <ul className="space-y-1">
            {filtradas.map((consulta) => {
              const selecionada = consulta.id === selecionadaId;
              return (
                <li
                  key={consulta.id}
                  className={cn(
                    "group relative rounded-md transition-colors",
                    selecionada ? "bg-white shadow-sm ring-1 ring-border" : "hover:bg-white/70",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => aoSelecionar(consulta.id)}
                    className="flex w-full items-start gap-2 rounded-md px-3 py-2.5 pr-16 text-left"
                    aria-current={selecionada ? "true" : undefined}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">
                          {consulta.termo}
                        </span>
                        <BadgeNovidade quantidade={contagens[consulta.id] ?? 0} />
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            consulta.ativo ? "bg-emerald-500" : "bg-slate-300",
                          )}
                        />
                        <span>{consulta.ativo ? "Ativa" : "Inativa"}</span>
                        {consulta.cpfMascarado ? <span>· CPF {consulta.cpfMascarado}</span> : null}
                      </span>
                    </span>
                  </button>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setErroExclusao(null);
                      setExcluirAlvo(consulta);
                    }}
                    aria-label={`Excluir pesquisa ${consulta.termo}`}
                    title="Excluir pesquisa"
                    className="absolute right-8 top-1.5 h-7 w-7 text-muted-foreground opacity-0 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <X />
                  </Button>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-1 top-1.5 h-7 w-7 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
                      >
                        <EllipsisVertical />
                        <span className="sr-only">Ações de {consulta.termo}</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Pesquisa</DropdownMenuLabel>
                      <DropdownMenuItem onSelect={() => aoAlternarAtivo(consulta)}>
                        <Power />
                        {consulta.ativo ? "Desativar" : "Ativar"}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => aoAbrirConfigConsulta(consulta)}>
                        <Pencil />
                        Configurações
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onSelect={() => {
                          setErroExclusao(null);
                          setExcluirAlvo(consulta);
                        }}
                      >
                        <Trash />
                        Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        )}
      </ScrollArea>

      <Dialog
        open={excluirAlvo !== null}
        onOpenChange={(aberto) => {
          if (!aberto) {
            setExcluirAlvo(null);
            setErroExclusao(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir pesquisa</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir “{excluirAlvo?.termo}”? As citações salvas dessa
              pesquisa também serão removidas. Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          {erroExclusao ? <p className="text-sm text-destructive">{erroExclusao}</p> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setExcluirAlvo(null)} disabled={excluindo}>
              <X />
              Cancelar
            </Button>
            <Button variant="destructive" onClick={confirmarExclusao} disabled={excluindo}>
              {excluindo ? "Excluindo…" : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
