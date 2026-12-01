import { TAMANIO_MAXIMO_BYTES } from "@/lib/constants/uploads"
import { validarArchivo } from "@/lib/validators/archivo.schema"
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
  onNumero: (valor: string) => void
  onArchivo: (archivo: File | null, error: string | null) => void
}

/** N.º y PDF de la OC del cliente RUC, al aprobar o después de aceptar. */
export function OcClientePortalCampos({ numero, archivo, errorArchivo, disabled, onNumero, onArchivo }: Props) {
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

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white px-4 py-4 dark:border-white/10 dark:bg-[#0F213D]">
      <p className="text-sm font-semibold text-[#183153] dark:text-slate-100">Tu orden de compra</p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Si tu empresa emite OC, puedes registrar el número y adjuntar el PDF ahora. Si aún no la tienes, aprueba igual y cárgala después.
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
      <label htmlFor="oc-cliente-pdf" className="block text-sm font-medium">
        PDF de tu OC
        <input
          id="oc-cliente-pdf"
          type="file"
          accept="application/pdf,.pdf"
          className="mt-1 block w-full text-sm"
          disabled={disabled}
          onChange={(e) => {
            elegir(e.target.files?.[0])
            e.target.value = ""
          }}
        />
      </label>
      {archivo && <p className="text-xs text-muted-foreground">Archivo: {archivo.name}</p>}
      {errorArchivo && <p role="alert" className="text-sm text-destructive">{errorArchivo}</p>}
    </div>
  )
}
