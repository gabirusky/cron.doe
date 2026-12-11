import type { FormEvent, Ref } from "react";
import { LoaderCircle, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface CardPesquisaNomeProps {
  /** `onboarding`: card central do primeiro acesso. `sidebar`: versão compacta. */
  variante: "onboarding" | "sidebar";
  valor: string;
  aoMudarValor: (valor: string) => void;
  aoEnviar: () => void;
  carregando?: boolean;
  erro?: string | null;
  /** Mesmo ref usado para capturar o estado do GSAP Flip entre as variantes. */
  formRef?: Ref<HTMLFormElement>;
  className?: string;
}

/**
 * Campo de pesquisa e cadastro de um nome.
 * As duas variantes compartilham `data-flip-id` para a transição do onboarding
 * até o encaixe na barra lateral.
 */
export function CardPesquisaNome({
  variante,
  valor,
  aoMudarValor,
  aoEnviar,
  carregando = false,
  erro,
  formRef,
  className,
}: CardPesquisaNomeProps) {
  const idCampo = variante === "onboarding" ? "nome-primeiro-acesso" : "nome-pesquisa-rapida";
  const idErro = `${idCampo}-erro`;
  const desabilitado = carregando || valor.trim().length === 0;

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (!desabilitado) aoEnviar();
  };

  if (variante === "sidebar") {
    return (
      <form
        ref={formRef}
        data-flip-id="first-name-search"
        onSubmit={enviar}
        className={cn("rounded-md border bg-white p-2 shadow-sm", className)}
      >
        <Label
          htmlFor={idCampo}
          className="text-[11px] uppercase tracking-wide text-muted-foreground"
        >
          Nome completo
        </Label>
        <Input
          id={idCampo}
          value={valor}
          onChange={(evento) => aoMudarValor(evento.target.value)}
          placeholder="Nome completo…"
          autoComplete="off"
          className="mt-1 h-8"
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? idErro : undefined}
        />
        <Button
          type="submit"
          size="sm"
          className="mt-1.5 w-full"
          disabled={desabilitado}
          aria-label="Pesquisar e adicionar nome"
        >
          {carregando ? (
            <>
              <LoaderCircle className="animate-spin" />
              Adicionando…
            </>
          ) : (
            <>
              <Plus />
              Adicionar nome
            </>
          )}
        </Button>
        {erro ? (
          <p id={idErro} role="alert" className="mt-1.5 text-xs text-destructive">
            {erro}
          </p>
        ) : null}
      </form>
    );
  }

  return (
    <form
      ref={formRef}
      data-flip-id="first-name-search"
      onSubmit={enviar}
      className={cn(
        "relative w-full max-w-md rounded-xl border bg-background p-6 shadow-2xl",
        className,
      )}
      aria-labelledby="titulo-primeiro-acesso"
    >
      <div className="flex items-center gap-2">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-xs font-black tracking-tight text-primary-foreground"
          aria-hidden="true"
        >
          DOE
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-none">auto-search-doe</p>
          <p className="mt-1 truncate text-[11px] text-muted-foreground">
            Diário Oficial · São Paulo
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-1.5">
        <p className="text-[11px] font-medium uppercase tracking-wide text-primary">
          Primeiro acesso
        </p>
        <h2 id="titulo-primeiro-acesso" className="text-xl font-semibold tracking-tight">
          Vamos começar?
        </h2>
        <p className="text-sm text-muted-foreground">
          Adicione a primeira pessoa que deseja acompanhar no Diário Oficial.
        </p>
      </div>

      <div className="mt-5 space-y-2">
        <Label htmlFor={idCampo} className="text-[11px] uppercase tracking-wide">
          Nome completo
        </Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={idCampo}
            value={valor}
            onChange={(evento) => aoMudarValor(evento.target.value)}
            placeholder="Digite o nome para pesquisar…"
            autoComplete="off"
            autoFocus
            className="pl-8"
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? idErro : undefined}
          />
        </div>
        {erro ? (
          <p id={idErro} role="alert" className="text-xs text-destructive">
            {erro}
          </p>
        ) : null}
      </div>

      <Button type="submit" className="mt-4 w-full" disabled={desabilitado}>
        {carregando ? (
          <>
            <LoaderCircle className="animate-spin" />
            Pesquisando…
          </>
        ) : (
          "Pesquisar e adicionar"
        )}
      </Button>

      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        Você poderá acompanhar outros nomes depois.
      </p>
    </form>
  );
}
