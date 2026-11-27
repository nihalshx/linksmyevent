// Minimal local stand-in for the canvas runtime, only to look at the boards in a browser.
;(function () {
  class DCLogic {
    constructor() {
      this.state = {}
    }
    setState(p) {
      Object.assign(this.state, typeof p === 'function' ? p(this.state) : p)
      if (window.__dcRender) window.__dcRender()
    }
  }
  window.DCLogic = DCLogic
  const get = (scope, path) => {
    if (path === 'true') return true
    if (path === 'false') return false
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope)
  }
  const interp = (s, scope) =>
    s.replace(/\{\{([^}]*)\}\}/g, (_, p) => {
      const v = get(scope, p.trim())
      return v == null || v === false ? '' : String(v)
    })
  function expand(node, scope, out) {
    if (node.nodeType === 3) {
      out.push(document.createTextNode(interp(node.nodeValue, scope)))
      return
    }
    if (node.nodeType !== 1) return
    const tag = node.tagName.toLowerCase()
    if (tag === 'sc-for') {
      const list = get(scope, node.getAttribute('list').replace(/[{}]/g, '').trim()) || []
      const as = node.getAttribute('as')
      list.forEach((item, i) => {
        const s = Object.assign(Object.create(scope), { [as]: item, $index: i })
        node.childNodes.forEach((c) => expand(c, s, out))
      })
      return
    }
    if (tag === 'sc-if') {
      const v = get(scope, node.getAttribute('value').replace(/[{}]/g, '').trim())
      if (v) node.childNodes.forEach((c) => expand(c, scope, out))
      return
    }
    const el = document.createElementNS(node.namespaceURI, node.localName)
    for (const a of node.attributes) {
      const m = a.value.match(/^\{\{([^}]*)\}\}$/)
      if (/^on[a-z]/i.test(a.name) && m) {
        const fn = get(scope, m[1].trim())
        let ev = a.name.slice(2).toLowerCase()
        if (ev === 'change' && /input|textarea/i.test(node.tagName) && node.type !== 'checkbox') ev = 'input'
        if (typeof fn === 'function') el.addEventListener(ev, (e) => fn(e))
        continue
      }
      if (m && (a.name === 'checked' || a.name === 'disabled' || a.name === 'selected')) {
        if (get(scope, m[1].trim())) el.setAttribute(a.name, '')
        continue
      }
      el.setAttribute(a.name, interp(a.value, scope))
    }
    const kids = []
    ;(node.content || node).childNodes.forEach((c) => expand(c, scope, kids))
    kids.forEach((k) => el.appendChild(k))
    out.push(el)
  }
  document.addEventListener('DOMContentLoaded', () => {
    const host = document.querySelector('x-dc')
    const helmet = host.querySelector('helmet')
    if (helmet) {
      ;[...helmet.children].forEach((c) => document.head.appendChild(c))
      helmet.remove()
    }
    const tpl = document.createElement('div')
    tpl.innerHTML = host.innerHTML
    const script = document.querySelector('script[type="text/x-dc"]')
    const Component = new Function('DCLogic', script.textContent + '\n;return Component')(DCLogic)
    const c = new Component()
    c.state = c.state || {}
    window.__dcRender = () => {
      const vals = c.renderVals ? c.renderVals() : {}
      const scope = Object.assign({}, vals)
      const out = []
      tpl.childNodes.forEach((n) => expand(n, scope, out))
      const y = scrollY
      host.replaceChildren(...out)
      scrollTo(0, y)
    }
    window.__dcRender()
    if (c.componentDidMount) c.componentDidMount()
  })
})()
