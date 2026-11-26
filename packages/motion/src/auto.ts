/** Side-effect entry for templates: `<script type="module" src="motion.js">` runs every data-anim. */
import { scan } from './index'

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => scan(), { once: true })
} else {
  scan()
}
