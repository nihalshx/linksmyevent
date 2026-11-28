/** The live countdown on the new designs: days, hours, minutes and seconds left, never below zero. */
export interface ClockParts {
  days: number
  hours: number
  mins: number
  secs: number
  /** The moment has come (or passed). */
  done: boolean
}

export function clockParts(target: number, now: number): ClockParts {
  const left = Math.max(0, Math.floor((target - now) / 1000))
  return {
    days: Math.floor(left / 86_400),
    hours: Math.floor((left % 86_400) / 3600),
    mins: Math.floor((left % 3600) / 60),
    secs: left % 60,
    done: left === 0,
  }
}
