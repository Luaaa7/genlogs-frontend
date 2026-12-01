import { describe, expect, it } from "vitest"
import {
  RECOMENDACION_CAMBIOS,
  RECOMENDACION_RECHAZO,
  esMotivoCambios,
  esMotivoRechazo,
  mensajeDecisionValido,
} from "./decisionPortal"

describe("decisionPortal", () => {
  it("la recomendación de cambios y de rechazo tiene al menos 10 caracteres", () => {
    expect(Object.values(RECOMENDACION_CAMBIOS).every((t) => mensajeDecisionValido(t))).toBe(true)
    expect(Object.values(RECOMENDACION_RECHAZO).every((t) => mensajeDecisionValido(t))).toBe(true)
  })

  it("el mensaje corto no vale", () => {
    expect(mensajeDecisionValido("corto")).toBe(false)
    expect(mensajeDecisionValido("  ")).toBe(false)
  })

  it("reconoce los códigos de motivo", () => {
    expect(esMotivoCambios("PRECIO")).toBe(true)
    expect(esMotivoCambios("RECHAZO")).toBe(false)
    expect(esMotivoRechazo("YA_NO_NECESITO")).toBe(true)
    expect(esMotivoRechazo("PLAZO")).toBe(false)
  })
})
