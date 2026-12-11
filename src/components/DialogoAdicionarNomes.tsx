import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { validarCpf } from "@/lib/doe";
import { normalizarTexto } from "@/lib/texto";
import { mascararCpfParcial, mensagemErro, somenteDigitos } from "@/components/formatadores";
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
import { Textarea } from "@/components/ui/textarea";

interface ItemPendente {
  id: number;
  nome: string;
  cpf: string | null;
}

export interface DialogoAdicionarNomesProps {
  aberto: boolean;
  aoMudarAberto: (aberto: boolean) => void;
  aoAdicionar: (nome: string, cpf: string | null) => Promise<void>;
}

function validarNome(valor: string): string | null {
  const tokens = valor.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return "Informe nome e sobrenome (pelo menos duas palavras).";
  return null;
}

/** Cadastro de nomes em lote, com CPF opcional por nome. */
export function DialogoAdicionarNomes({
  aberto,
  aoMudarAberto,
  aoAdicionar,
}: DialogoAdicionarNomesProps) {
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [textoLote, setTextoLote] = useState("");
  const [itens, setItens] = useState<ItemPendente[]>([]);
  const [erros, setErros] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const contador = useRef(0);

  useEffect(() => {
    if (!aberto) return;
    setNome("");
    setCpf("");
    setTextoLote("");
    setItens([]);
    setErros([]);
    setSalvando(false);
  }, [aberto]);

  const adicionarPendente = () => {
    const nomeLimpo = nome.trim().replace(/\s+/g, " ");
    const problemas: string[] = [];
    const problemaNome = validarNome(nomeLimpo);
    if (problemaNome) problemas.push(problemaNome);
    const digitos = somenteDigitos(cpf);
    if (digitos && !validarCpf(digitos)) problemas.push("CPF inválido.");
    const chave = normalizarTexto(nomeLimpo);
    if (nomeLimpo && itens.some((item) => normalizarTexto(item.nome) === chave)) {
      problemas.push(`“${nomeLimpo}” já está na lista.`);
    }
    if (problemas.length > 0) {
      setErros(problemas);
      return;
    }
    contador.current += 1;
    setItens((anteriores) => [
      ...anteriores,
      { id: contador.current, nome: nomeLimpo, cpf: digitos || null },
    ]);
    setNome("");
    setCpf("");
    setErros([]);
  };

  const analisarLote = () => {
    const brutos = textoLote
      .split(/\r?\n|,/)
      .map((parte) => parte.trim())
      .filter(Boolean);
    if (brutos.length === 0) {
      setErros(["Cole ao menos um nome para analisar."]);
      return;
    }
    const problemas: string[] = [];
    const novos: ItemPendente[] = [];
    const chaves = new Set(itens.map((item) => normalizarTexto(item.nome)));
    for (const bruto of brutos) {
      const [nomeBruto, cpfBruto] = bruto.split("|").map((parte) => parte.trim());
      const nomeLimpo = (nomeBruto ?? "").replace(/\s+/g, " ");
      const problemaNome = validarNome(nomeLimpo);
      if (problemaNome) {
        problemas.push(`${bruto}: ${problemaNome}`);
        continue;
      }
      const digitos = somenteDigitos(cpfBruto ?? "");
      if (digitos && !validarCpf(digitos)) {
        problemas.push(`${bruto}: CPF inválido.`);
        continue;
      }
      const chave = normalizarTexto(nomeLimpo);
      if (chaves.has(chave)) {
        problemas.push(`${nomeLimpo}: já está na lista.`);
        continue;
      }
      chaves.add(chave);
      contador.current += 1;
      novos.push({ id: contador.current, nome: nomeLimpo, cpf: digitos || null });
    }
    if (novos.length > 0) {
      setItens((anteriores) => [...anteriores, ...novos]);
      setTextoLote("");
    }
    setErros(problemas);
  };

  const remover = (id: number) => {
    setItens((anteriores) => anteriores.filter((item) => item.id !== id));
  };

  const salvar = async () => {
    if (itens.length === 0) return;
    setSalvando(true);
    setErros([]);
    const falhas: string[] = [];
    const restantes: ItemPendente[] = [];
    for (const item of itens) {
      try {
        await aoAdicionar(item.nome, item.cpf);
      } catch (e) {
        falhas.push(`${item.nome}: ${mensagemErro(e)}`);
        restantes.push(item);
      }
    }
    setItens(restantes);
    setSalvando(false);
    if (falhas.length > 0) {
      setErros(falhas);
      return;
    }
    aoMudarAberto(false);
  };

  return (
    <Dialog open={aberto} onOpenChange={aoMudarAberto}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Adicionar nomes</DialogTitle>
          <DialogDescription>
            Cadastre um nome por vez ou cole uma lista. O CPF é opcional e ajuda a diferenciar
            homônimos.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="nome-unico">Nome completo</Label>
          <div className="grid gap-2 sm:grid-cols-[1fr_180px_auto]">
            <Input
              id="nome-unico"
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
              onKeyDown={(evento) => {
                if (evento.key === "Enter") {
                  evento.preventDefault();
                  adicionarPendente();
                }
              }}
              placeholder="Ex.: Maria da Silva"
            />
            <Input
              value={mascararCpfParcial(cpf)}
              onChange={(evento) => setCpf(evento.target.value)}
              inputMode="numeric"
              placeholder="CPF (opcional)"
              aria-label="CPF (opcional)"
            />
            <Button type="button" variant="secondary" onClick={adicionarPendente}>
              <Plus />
              Adicionar
            </Button>
          </div>
        </div>

        <div className="relative py-1 text-center">
          <span className="relative z-10 bg-background px-2 text-[11px] uppercase tracking-wide text-muted-foreground">
            ou cole uma lista
          </span>
          <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="lista-nomes">Vários nomes</Label>
          <Textarea
            id="lista-nomes"
            value={textoLote}
            onChange={(evento) => setTextoLote(evento.target.value)}
            placeholder={"Maria da Silva\nJoão Pereira | 123.456.789-00\nAna Souza, Carlos Lima"}
            className="min-h-[96px]"
          />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Um nome por linha ou separados por vírgula. Para CPF, use Nome | CPF.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={analisarLote}>
              Analisar lista
            </Button>
          </div>
        </div>

        {erros.length > 0 ? (
          <ul className="space-y-1 rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">
            {erros.map((erro, indice) => (
              <li key={indice}>{erro}</li>
            ))}
          </ul>
        ) : null}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Nomes a salvar</span>
            <span className="text-xs text-muted-foreground">
              {itens.length} {itens.length === 1 ? "nome" : "nomes"}
            </span>
          </div>
          {itens.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
              Nenhum nome adicionado ainda.
            </p>
          ) : (
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-md border p-2">
              {itens.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-1 text-xs text-secondary-foreground"
                >
                  <span className="max-w-[220px] truncate">{item.nome}</span>
                  {item.cpf ? (
                    <span className="text-muted-foreground">· {mascararCpfParcial(item.cpf)}</span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => remover(item.id)}
                    aria-label={`Remover ${item.nome}`}
                    className="rounded-full p-0.5 hover:bg-slate-200"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => aoMudarAberto(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={salvando || itens.length === 0}>
            {salvando
              ? "Salvando…"
              : `Salvar ${itens.length} ${itens.length === 1 ? "nome" : "nomes"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
