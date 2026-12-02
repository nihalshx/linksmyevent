/**
 * A 404 for pages rendered on request (an unknown design or article). The 404 page is built ahead of time, so
 * it isn't in the server bundle and `Astro.rewrite('/404')` fails with a 500: read the built page from the
 * static files instead and answer with a real 404 status.
 */
interface Assets {
  fetch(input: URL | string): Promise<Response>
}

export async function notFoundResponse(assets: Assets | undefined, url: URL): Promise<Response> {
  let html =
    '<!doctype html><title>Page not found | Linksmyevent</title><h1>Page not found</h1><a href="/">Go home</a>'
  try {
    const page = assets ? await assets.fetch(new URL('/404', url.origin)) : null
    if (page?.ok) html = await page.text()
  } catch {
    // The plain page above is enough.
  }
  return new Response(html, {
    status: 404,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
  })
}
