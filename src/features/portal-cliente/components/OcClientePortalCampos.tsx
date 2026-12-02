import { useRef, useState } from "react"
import type { DragEvent } from "react"
import { FileText, Upload, X } from "lucide-react"
import { TAMANIO_MAXIMO_BYTES } from "@/lib/constants/uploads"
import { formatearTamanio, validarArchivo } from "@/lib/validators/archivo.schema"
import { inputFormClass } from "@/components/ui/campoEstilos"

const REGLAS_PDF = {
  tipo: "documento" as const,
  mimesPermitidos: ["application/pdf"],
  tamanioMaximoBytes: TAMANIO_MAXIMO_BYTES.documento,
}

interface Props {
  numero: string
  archivo: File | null
  errorArchivo: string | null
  disabled?: boolean
  /** Texto bajo el título: al aprobar o al completar la OC después. */
  ayuda?: string
  onNumero: (valor: string) => void
  onArchivo: (archivo: File | null, error: string | null) => void
}

/** N.º y PDF de la OC del cliente RUC, al aceptar o después de aceptar. */
export function OcClientePortalCampos({
  numero, archivo, errorArchivo, disabled, ayuda, onNumero, onArchivo,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [arrastrando, setArrastrando] = useState(false)

  function elegir(file?: File) {
    if (!file) {
      onArchivo(null, null)
      return
    }
    const validacion = validarArchivo(file, REGLAS_PDF)
    if (!validacion.valido) {
      onArchivo(null, validacion.error ?? "El archivo no es válido.")
      return
    }
    onArchivo(file, null)
  }

  function onDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    if (!disabled) setArrastrando(true)
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setArrastrando(false)
    if (!disabled) elegir(e.dataTransfer.files?.[0])
  }

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white px-4 py-4 dark:border-white/10 dark:bg-[#0F213D]">
      <p className="text-sm font-semibold text-[#183153] dark:text-slate-100">Tu orden de compra</p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {ayuda ?? "Si tu empresa emite OC, registra el número y el PDF. Luego pulsa Sí, acepto la cotización."}
      </p>
      <label htmlFor="oc-cliente-numero" className="block text-sm font-medium">
        N.º de tu orden de compra
        <input
          id="oc-cliente-numero"
          className={`${inputFormClass} mt-1`}
          value={numero}
          disabled={disabled}
          autoComplete="off"
          onChange={(e) => onNumero(e.target.value)}
        />
      </label>
      <div>
        <label htmlFor="oc-cliente-pdf" className="text-sm font-medium">PDF de tu OC</label>
        <input
          ref={inputRef}
          id="oc-cliente-pdf"
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            elegir(e.target.files?.[0])
            e.target.value = ""
          }}
        />
        {archivo ? (
          <div className="mt-2 flex items-center gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.04]">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#2E6BA8]/10 text-[#2E6BA8]">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[#183153] dark:text-slate-100">{archivo.name}</p>
              <p className="text-xs text-muted-foreground">{formatearTamanio(archivo.size)}</p>
            </div>
            <button
              type="button"
              className="rounded-md px-2 py-1 text-xs font-semibold text-[#2E6BA8] hover:bg-[#EEF3F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 dark:text-[#93C5FD] dark:hover:bg-white/5"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              Cambiar
            </button>
            <button
              type="button"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 dark:hover:bg-white/10"
              disabled={disabled}
              aria-label="Quitar PDF"
              onClick={() => onArchivo(null, null)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div
            role="button"
            tabIndex={disabled ? -1 : 0}
            aria-label="Elige el PDF"
            aria-disabled={disabled || undefined}
            onClick={() => { if (!disabled) inputRef.current?.click() }}
            onKeyDown={(e) => {
              if (disabled) return
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                inputRef.current?.click()
              }
            }}
            onDragOver={onDragOver}
            onDragEnter={onDragOver}
            onDragLeave={() => setArrastrando(false)}
            onDrop={onDrop}
            className={`mt-2 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              arrastrando ? "border-[#2E6BA8] bg-[#2E6BA8]/5" : "border-slate-300 hover:border-[#2E6BA8]/60 hover:bg-[#EEF3F8] dark:border-white/20 dark:hover:bg-white/[0.04]"
            } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
          >
            <Upload className="h-6 w-6 text-[#2E6BA8] dark:text-[#93C5FD]" aria-hidden="true" />
            <p className="text-sm">
              <span className="font-semibold text-[#2E6BA8] dark:text-[#93C5FD]">Elige el PDF</span>
              {" "}o arrástralo aquí
            </p>
            <p className="text-xs text-muted-foreground">PDF · máximo {formatearTamanio(TAMANIO_MAXIMO_BYTES.documento)}</p>
          </div>
        )}
      </div>
      {errorArchivo && <p role="alert" className="text-sm text-destructive">{errorArchivo}</p>}
    </div>
  )
}
