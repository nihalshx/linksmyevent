import { gsap } from 'gsap'
import type { Ease, MotionEngine, MotionValues } from '../engine'

const EASES: Record<Ease, string> = {
  out: 'power3.out',
  inOut: 'power2.inOut',
  in: 'power2.in',
  linear: 'none',
  back: 'back.out(1.6)',
}

function toGsap(v: MotionValues): gsap.TweenVars {
  const { rotate, rotateX, ...rest } = v
  const out: gsap.TweenVars = { ...rest }
  if (rotate !== undefined) out.rotation = rotate
  if (rotateX !== undefined) out.rotationX = rotateX
  return out
}

export const gsapEngine: MotionEngine = {
  name: 'gsap',
  fromTo(targets, from, to, o) {
    const tween = gsap.fromTo(targets, toGsap(from), {
      ...toGsap(to),
      duration: o.duration,
      delay: o.delay ?? 0,
      ease: EASES[o.ease ?? 'out'],
      stagger: o.stagger ?? 0,
      repeat: o.repeat ?? 0,
      yoyo: o.yoyo ?? false,
      onComplete: o.onComplete,
      force3D: true,
    })
    return { stop: () => tween.kill() }
  },
  set(targets, values) {
    gsap.set(targets, toGsap(values))
  },
}
