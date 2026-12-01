import { describe, expect, it } from 'vitest'
import { esFuenteVisible } from './fuentesVisibles'

describe('fuentes visibles', () => {
  it('oculta AliExpress y Alibaba', () => {
    expect(esFuenteVisible('ALIEXPRESS')).toBe(false)
    expect(esFuenteVisible('alibaba')).toBe(false)
  })

  it('muestra Mercado Libre, eBay y Amazon', () => {
    for (const codigo of ['MERCADO_LIBRE', 'EBAY', 'AMAZON']) {
      expect(esFuenteVisible(codigo)).toBe(true)
    }
  })
})