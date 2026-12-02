import { afterEach, describe, expect, it, vi } from "vitest"
import { axiosClient } from "./axiosClient"
import { vitrinaApi } from "./vitrinaApi"

describe("vitrinaApi.verificarImagen", () => {
  afterEach(() => vi.restoreAllMocks())

  it("verifica la foto que ya tiene el producto, con su fuente y sin volver a subirla", async () => {
    const post = vi.spyOn(axiosClient, "post").mockResolvedValueOnce({ data: { idProducto: 9 } })
    await vitrinaApi.verificarImagen(9, 5, "RECEPCION")
    expect(post).toHaveBeenCalledWith("/vitrina/productos/9/imagenes/5/verificar", { fuente: "RECEPCION" })
  })
})
