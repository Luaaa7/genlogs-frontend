import { describe, expect, it } from "vitest"
import { puedeAdjuntarOcTrasAceptar, puedeSubirOcEnPortal } from "./ocClientePortal"

describe("puedeSubirOcEnPortal", () => {
  it("con RUC o sin tipo deja subir la OC", () => {
    expect(puedeSubirOcEnPortal({ tipoDocumento: "RUC" })).toBe(true)
    expect(puedeSubirOcEnPortal({ tipoDocumento: "ruc" })).toBe(true)
    expect(puedeSubirOcEnPortal({})).toBe(true)
    expect(puedeSubirOcEnPortal(undefined)).toBe(true)
  })

  it("con DNI u otro documento de persona natural no pide OC", () => {
    expect(puedeSubirOcEnPortal({ tipoDocumento: "DNI" })).toBe(false)
    expect(puedeSubirOcEnPortal({ tipoDocumento: "CE" })).toBe(false)
    expect(puedeSubirOcEnPortal({ tipoDocumento: "PAS" })).toBe(false)
  })
})

describe("puedeAdjuntarOcTrasAceptar", () => {
  it("en aceptada sin OC de un RUC sí", () => {
    expect(puedeAdjuntarOcTrasAceptar({ codigoEstado: "ACEPTADA_CLIENTE" }, { tipoDocumento: "RUC" })).toBe(true)
  })

  it("si ya hay N.º de OC o es DNI, no", () => {
    expect(puedeAdjuntarOcTrasAceptar(
      { codigoEstado: "ACEPTADA_CLIENTE", numeroOcCliente: "OC-1" },
      { tipoDocumento: "RUC" },
    )).toBe(false)
    expect(puedeAdjuntarOcTrasAceptar({ codigoEstado: "ACEPTADA_CLIENTE" }, { tipoDocumento: "DNI" })).toBe(false)
    expect(puedeAdjuntarOcTrasAceptar({ codigoEstado: "ENVIADA" }, { tipoDocumento: "RUC" })).toBe(false)
  })
})
