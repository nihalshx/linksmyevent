/**
 * Look checks for the couple app and admin (Phase B, spec 2026-11-27-new-look-design). Each returns a list
 * of problems, each starting with `where`, so a flow can report them all and keep going.
 */

/** Wait for fades and colour transitions to end, so a check never measures a screen halfway. */
async function settle(page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect && a.effect.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  )
}

/** New-look basics: Inter Tight, orange pill primary buttons, no sideways scroll, 44 px touch targets,
 * no "beta" wording. */
export async function checkLook(page, where) {
  await settle(page)
  const problems = await page.evaluate(() => {
    const out = []
    const shown = (el) => {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none'
    }
    const name = (el) =>
      `<${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? ` class="${el.className}"` : ''}> "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`

    const font = getComputedStyle(document.body).fontFamily
    if (!/^"?Inter Tight/.test(font)) out.push(`body font is not Inter Tight (${font})`)
    for (const el of document.querySelectorAll('body *')) {
      if (/Jakarta/i.test(getComputedStyle(el).fontFamily)) {
        out.push(`old font on ${name(el)}`)
        break
      }
    }

    for (const b of document.querySelectorAll('.btn-primary')) {
      if (!shown(b)) continue
      const cs = getComputedStyle(b)
      if (!['rgb(194, 65, 12)', 'rgb(169, 58, 10)'].includes(cs.backgroundColor))
        out.push(`primary button is ${cs.backgroundColor}: ${name(b)}`)
      if (parseFloat(cs.borderTopLeftRadius) < 22) out.push(`primary button is not a pill: ${name(b)}`)
    }

    if (document.documentElement.scrollWidth > innerWidth)
      out.push(`sideways scroll (${document.documentElement.scrollWidth} > ${innerWidth})`)

    const targets = document.querySelectorAll(
      'button, a.btn, [role=tab], [role=switch], input:not([type=hidden]), select, textarea',
    )
    for (const el of targets) {
      if (el.closest('p, [aria-hidden=true], [inert]')) continue // inline text buttons, hidden copies
      const box = el.matches('input[type=checkbox], input[type=radio]') ? el.closest('label') || el : el
      if (!shown(box)) continue
      if (box.getBoundingClientRect().height < 43.5) out.push(`touch target under 44 px: ${name(box)}`)
    }

    if (/\bbeta\b/i.test(document.body.innerText)) out.push('says "beta"')
    return [...new Set(out)]
  })
  return problems.map((p) => `${where}: ${p}`)
}

/** Text contrast 4.5:1 (3:1 for large text) against the background actually behind it. Template previews
 * (role=img, aria-hidden, iframes) are the couple's design and are skipped; so are disabled controls. */
export async function checkContrast(page, where) {
  await settle(page)
  const problems = await page.evaluate(() => {
    const parse = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/)
      if (!m) return null
      const [r, g, b, a = 1] = m[1]
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number)
      return { r, g, b, a }
    }
    const mix = (top, under, a) => ({
      r: top.r * a + under.r * (1 - a),
      g: top.g * a + under.g * (1 - a),
      b: top.b * a + under.b * (1 - a),
    })
    const lum = ({ r, g, b }) => {
      const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    /** Background colour behind `el`, blending translucent layers; null over an image or gradient. */
    const backdrop = (el) => {
      const layers = []
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e)
        if (cs.backgroundImage !== 'none') return null
        const c = parse(cs.backgroundColor)
        if (c && c.a > 0) {
          layers.push(c)
          if (c.a >= 1) break
        }
      }
      return layers.reverse().reduce((under, c) => mix(c, under, c.a), { r: 255, g: 255, b: 255 })
    }
    const opacity = (el) => {
      let o = 1
      for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
      return o
    }

    const out = new Map()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.nodeValue.trim()
      const el = n.parentElement
      if (
        !text ||
        !el ||
        el.closest('[aria-hidden=true], [role=img], [inert], .sr-only, :disabled, script, style')
      )
        continue
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden') continue
      const bg = backdrop(el)
      const fg = parse(cs.color)
      if (!bg || !fg) continue
      const ink = mix(mix(fg, bg, fg.a), bg, opacity(el))
      const [hi, lo] = [lum(ink), lum(bg)].sort((a, b) => b - a)
      const ratio = (hi + 0.05) / (lo + 0.05)
      const size = parseFloat(cs.fontSize)
      const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700)
      if (ratio < (large ? 3 : 4.5) - 0.01) out.set(text.slice(0, 40), ratio.toFixed(2))
    }
    return [...out].map(([t, r]) => `contrast ${r}:1 for "${t}"`)
  })
  return problems.map((p) => `${where}: ${p}`)
}

/** With reduced motion asked for, nothing keeps moving a second after the screen loads. */
export async function checkStill(page, where) {
  await page.waitForTimeout(1000)
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running')
      .map((a) => {
        const t = a.effect && a.effect.target
        return `${a.animationName || a.transitionProperty || 'animation'} on ${t ? t.tagName.toLowerCase() + (t.className && typeof t.className === 'string' ? '.' + t.className.split(' ')[0] : '') : '?'}`
      }),
  )
  return running.map((r) => `${where}: still moving with reduced motion: ${r}`)
}
