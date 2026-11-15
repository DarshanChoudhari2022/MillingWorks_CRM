import { expect, test } from '@playwright/test'

test('implant closing section and footer fit a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/dental-implants')

  const closing = page.locator('.service-closing')
  const heading = closing.getByRole('heading')
  const cta = closing.getByRole('link', { name: 'Discuss an implant case' })
  const footer = page.locator('.site-footer')
  const credit = footer.locator('small')
  const whatsapp = page.getByRole('link', { name: 'Chat with Milling Works on WhatsApp' })

  await expect(closing).toHaveCSS('padding-top', '48px')
  await expect(cta).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)

  await credit.scrollIntoViewIfNeeded()
  const [headingBox, ctaBox, footerBox, creditBox, whatsappBox] = await Promise.all(
    [heading, cta, footer, credit, whatsapp].map((locator) => locator.boundingBox()),
  )

  expect(ctaBox!.y - (headingBox!.y + headingBox!.height)).toBeGreaterThanOrEqual(16)
  expect(footerBox!.y - (ctaBox!.y + ctaBox!.height)).toBeGreaterThanOrEqual(48)
  expect(creditBox!.x + creditBox!.width).toBeLessThan(whatsappBox!.x)
  expect(creditBox!.x + creditBox!.width / 2).toBeCloseTo(160, 0)
})
