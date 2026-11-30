import { useEffect, useRef } from "react"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BotonCargando } from "@/features/portal-cliente/components/BotonCargando"

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  /** "destructive" (rojo, para eliminar/desactivar) o "default" (acento). */
  variant?: "destructive" | "default"
  isLoading?: boolean
  /** Deshabilita Confirmar aunque no esté cargando (formulario incompleto). */
  confirmDisabled?: boolean
  /** Panel más ancho para formularios (motivo + mensaje). */
  wide?: boolean
  /** Etiqueta del botón mientras espera la respuesta (gerundio): «Aprobando...». Por defecto «Procesando…». */
  loadingLabel?: string
  /** Contenido extra bajo la descripción (p. ej. un campo de motivo). */
  children?: React.ReactNode
  onConfirm: () => void
  onCancel: () => void
}

/** Modal de confirmación propio, con el mismo lenguaje visual del resto del
 *  sistema — reemplaza el `window.confirm()` nativo del navegador, que se ve
 *  genérico y no puede explicar la consecuencia de la acción ni mostrar un
 *  estado "guardando…" mientras se procesa. Pensado para acciones
 *  destructivas o irreversibles (eliminar contacto, desactivar servicio). */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  variant = "destructive",
  isLoading = false,
  confirmDisabled = false,
  wide = false,
  loadingLabel = "Procesando…",
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const id = window.requestAnimationFrame(() => {
      const preferido = panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")
      ;(preferido ?? cancelRef.current)?.focus()
    })

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isLoading) onCancel()
    }
    document.addEventListener("keydown", handleKeyDown)
    document.body.style.overflow = "hidden"
    return () => {
      window.cancelAnimationFrame(id)
      document.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = ""
    }
  }, [open, onCancel, isLoading])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40 animate-in fade-in-0 duration-200 motion-reduce:animate-none"
        onClick={() => { if (!isLoading) onCancel() }}
        aria-hidden="true"
      />

      {/* Entrada: opacidad + scale(0.95→1) centrada (los modales no salen de
          un disparador), 200ms ease-out; sin movimiento con reduced-motion. */}
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        className={`relative w-full rounded-xl border border-border bg-card p-6 shadow-xl animate-in fade-in-0 zoom-in-95 duration-200 ease-out motion-reduce:animate-none ${wide ? "max-w-lg" : "max-w-sm"}`}
      >
        <div className="flex items-start gap-3">
          <div
            className={
              variant === "destructive"
                ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive"
                : "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent"
            }
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 id="confirm-dialog-title" className="text-base font-semibold text-foreground">
              {title}
            </h2>
            <p id="confirm-dialog-description" className="mt-1 text-sm text-muted-foreground">
              {description}
            </p>
          </div>
        </div>

        {children && <div className="mt-4">{children}</div>}

        <div className="mt-6 flex justify-end gap-2">
          <Button ref={cancelRef} type="button" variant="outline" onClick={onCancel} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <BotonCargando
            type="button"
            variant={variant === "destructive" ? "destructive" : "default"}
            cargando={isLoading}
            textoCargando={loadingLabel}
            disabled={confirmDisabled}
            onClick={onConfirm}
          >
            {confirmLabel}
          </BotonCargando>
        </div>
      </div>
    </div>
  )
}
