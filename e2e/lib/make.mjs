/** The make steps after Details: Extras and Publish are optional, so a journey walks through them. */
export async function toPublish(page) {
  for (const title of ['Make it yours', 'Review and publish']) {
    await page.locator('.make-nav').getByRole('button', { name: /^Next/ }).click()
    await page.getByRole('heading', { name: title, level: 1 }).waitFor()
  }
}

/**
 * After sign-in the page is made. It goes straight to "Ready to go live" when it got the link shown on the
 * Publish step; when that name was taken meanwhile, "Choose your link" comes first.
 */
export async function pastLink(page) {
  await page.waitForURL(/\/make\/(link|go-live)/)
  if (/\/make\/link/.test(page.url())) {
    await page.getByRole('button', { name: 'Use this link' }).click()
    await page.waitForURL(/\/make\/go-live/)
  }
}
