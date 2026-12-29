/**
 * Scroll-led and path-led movement for a design that needs it (Kingfisher Courtyard: the bird that draws a trail as
 * the guest scrolls). A separate file, so the pages of every other design never download it. It adds GSAP's own
 * ScrollTrigger and MotionPathPlugin to the one engine the presets already run on.
 */
import { gsap } from './index'
import { MotionPathPlugin } from 'gsap/MotionPathPlugin'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin)

export { gsap, MotionPathPlugin, ScrollTrigger }
