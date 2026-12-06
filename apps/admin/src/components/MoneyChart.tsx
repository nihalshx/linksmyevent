import { rupees } from '@linksmyevent/content'
import { useState } from 'react'
import { barHeights, dayWords, wholeRupees } from '../lib/money'

/**
 * Money coming in, one bar a day for the last 30 days (owner, 6 Dec 2026). One colour: it is one
 * thing being counted. Point at or tap a bar to read that day; "See the numbers" is the same as a list.
 */
export function MoneyChart({ days }: { days: { day: string; paise: number }[] }) {
  const [at, setAt] = useState<number | null>(null)
  const heights = barHeights(
    days.map((d) => d.paise),
    100,
  )
  const total = days.reduce((sum, d) => sum + d.paise, 0)
  const best = Math.max(0, ...days.map((d) => d.paise))
  const picked = at === null ? null : days[at]
  const paidDays = days.filter((d) => d.paise > 0)
  const first = days[0]
  const mid = days[Math.floor(days.length / 2)]
  const last = days.at(-1)

  return (
    <div className="chart">
      <div className="panel-head">
        <h2 id="money-in">Money coming in</h2>
        <span className="muted small">Last 30 days</span>
      </div>
      <p className="chart-read" aria-live="polite">
        <strong>{picked ? rupees(picked.paise) : wholeRupees(total)}</strong>
        <span className="muted small">{picked ? dayWords(picked.day) : 'in the last 30 days'}</span>
      </p>
      {total === 0 ? (
        <p className="muted pad-b">
          No money has come in these 30 days. Each day with a sale gets a bar here.
        </p>
      ) : (
        <>
          <div className="chart-plot" aria-hidden="true" onPointerLeave={() => setAt(null)}>
            <span className="chart-top muted">Best day {wholeRupees(best)}</span>
            {days.map((d, i) => (
              <span
                key={d.day}
                className={`chart-col${at === i ? ' is-on' : ''}`}
                onPointerEnter={() => setAt(i)}
                onPointerDown={() => setAt(i)}
              >
                <span className="chart-bar" style={{ height: `${heights[i]}%` }} />
              </span>
            ))}
          </div>
          <div className="chart-axis muted" aria-hidden="true">
            <span>{first && dayWords(first.day)}</span>
            <span>{mid && dayWords(mid.day)}</span>
            <span>{last && dayWords(last.day)}</span>
          </div>
          <details className="chart-table">
            <summary>See the numbers</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col">Money in</th>
                </tr>
              </thead>
              <tbody>
                {paidDays.map((d) => (
                  <tr key={d.day}>
                    <td>{dayWords(d.day)}</td>
                    <td>{rupees(d.paise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
      <p className="chart-note muted small">
        This is money paid, after refunds. Razorpay’s fee and tax are not taken off yet, so it is not the
        final profit.
      </p>
    </div>
  )
}
