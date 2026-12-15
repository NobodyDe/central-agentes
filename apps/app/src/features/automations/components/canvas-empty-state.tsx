// Fica por cima do canvas vazio sem bloquear o arrastar nem o zoom.
export function CanvasEmptyState() {
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center px-6">
      <div className="max-w-xs text-center">
        <p className="text-base font-semibold text-foreground">
          Seu canvas está vazio
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Use Adicionar nó, na barra abaixo, para colocar um agente e ligar ele
          a uma etapa.
        </p>
      </div>
    </div>
  );
}
