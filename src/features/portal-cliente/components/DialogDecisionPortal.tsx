import { useState } from "react"
import { ConfirmDialog } from "@/components/ui/ConfirmDialog"
import { inputFormClass, textareaFormClass } from "@/components/ui/campoEstilos"
import { mensajeError } from "@/lib/errores"
import {
  MENSAJE_DECISION_MAX,
  OPCIONES_CAMBIOS,
  OPCIONES_RECHAZO,
  RECOMENDACION_CAMBIOS,
  RECOMENDACION_RECHAZO,
  esMotivoCambios,
  esMotivoRechazo,
  mensajeDecisionValido,
} from "../lib/decisionPortal"

export type TipoDecisionPortal = "cambios" | "rechazar"

interface Props {
  open: boolean
  tipo: TipoDecisionPortal
  cargando: boolean
  error: unknown
  onCancel: () => void
  onConfirm: (mensaje: string) => void
}

const TEXTO = {
  cambios: {
    title: "¿Pedir cambios?",
    description: "El equipo armará una nueva propuesta con tu recomendación.",
    etiquetaMotivo: "Qué quieres ajustar",
    etiquetaMensaje: "Recomendación",
    confirmLabel: "Enviar recomendación",
    loadingLabel: "Enviando...",
  },
  rechazar: {
    title: "¿No aceptar esta cotización?",
    description: "Le avisaremos al equipo. Puedes indicar el motivo.",
    etiquetaMotivo: "Por qué no aceptas",
    etiquetaMensaje: "Motivo",
    confirmLabel: "Sí, no acepto",
    loadingLabel: "Enviando...",
  },
} as const

/** Pedir cambios o no aceptar: elige un motivo y edita la recomendación sugerida. */
export function DialogDecisionPortal({ open, tipo, cargando, error, onCancel, onConfirm }: Props) {
  const opciones = tipo === "cambios" ? OPCIONES_CAMBIOS : OPCIONES_RECHAZO
  const [motivo, setMotivo] = useState(opciones[0].codigo)
  const [mensaje, setMensaje] = useState(
    tipo === "cambios" ? RECOMENDACION_CAMBIOS.PRECIO : RECOMENDACION_RECHAZO.PRECIO,
  )
  const [editado, setEditado] = useState(false)
  const valido = mensajeDecisionValido(mensaje)
  const largo = mensaje.trim().length
  const texto = TEXTO[tipo]
  const errorMensaje = editado && !valido
    ? largo > MENSAJE_DECISION_MAX
      ? `El mensaje no puede pasar de ${MENSAJE_DECISION_MAX} caracteres.`
      : "Escribe al menos 10 caracteres."
    : null

  function cambiarMotivo(valor: string) {
    if (tipo === "cambios") {
      if (!esMotivoCambios(valor) || !esMotivoCambios(motivo)) return
      const anterior = RECOMENDACION_CAMBIOS[motivo]
      setMotivo(valor)
      if (!editado || mensaje.trim() === anterior.trim()) {
        setMensaje(RECOMENDACION_CAMBIOS[valor])
        setEditado(false)
      }
      return
    }
    if (!esMotivoRechazo(valor) || !esMotivoRechazo(motivo)) return
    const anterior = RECOMENDACION_RECHAZO[motivo]
    setMotivo(valor)
    if (!editado || mensaje.trim() === anterior.trim()) {
      setMensaje(RECOMENDACION_RECHAZO[valor])
      setEditado(false)
    }
  }

  return (
    <ConfirmDialog
      key={`${tipo}-${open ? "abierto" : "cerrado"}`}
      open={open}
      title={texto.title}
      description={texto.description}
      confirmLabel={texto.confirmLabel}
      loadingLabel={texto.loadingLabel}
      variant={tipo === "rechazar" ? "destructive" : "default"}
      wide
      isLoading={cargando}
      confirmDisabled={!valido}
      onCancel={onCancel}
      onConfirm={() => {
        if (!valido || cargando) return
        onConfirm(mensaje.trim())
      }}
    >
      <div className="flex flex-col gap-3">
        <div>
          <label htmlFor="motivo-decision-portal" className="mb-1 block text-sm font-medium text-foreground">
            {texto.etiquetaMotivo}
          </label>
          <select
            id="motivo-decision-portal"
            data-autofocus
            className={inputFormClass}
            value={motivo}
            disabled={cargando}
            onChange={(e) => cambiarMotivo(e.target.value)}
          >
            {opciones.map((opcion) => (
              <option key={opcion.codigo} value={opcion.codigo}>{opcion.etiqueta}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="mensaje-decision-portal" className="mb-1 block text-sm font-medium text-foreground">
            {texto.etiquetaMensaje}
          </label>
          <textarea
            id="mensaje-decision-portal"
            className={textareaFormClass}
            value={mensaje}
            disabled={cargando}
            maxLength={MENSAJE_DECISION_MAX}
            aria-invalid={errorMensaje ? true : undefined}
            onChange={(e) => {
              setMensaje(e.target.value)
              setEditado(true)
            }}
          />
          <div className="mt-1 flex items-start justify-between gap-2 text-xs text-muted-foreground">
            <p>GENLOGS verá este texto para responderte.</p>
            <p className="shrink-0 tabular-nums">{largo}/{MENSAJE_DECISION_MAX}</p>
          </div>
          {errorMensaje && <p className="mt-1 text-xs text-destructive">{errorMensaje}</p>}
        </div>
        {error != null && (
          <p role="alert" className="text-sm text-destructive">
            {mensajeError(error, "No se pudo registrar tu decisión.")}
          </p>
        )}
      </div>
    </ConfirmDialog>
  )
}
