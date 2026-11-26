import { describe, expect, it } from 'vitest'
import { directionsUrl, embedQuery, isGoogleMapsUrl, isShortMapsUrl, parseMapsUrl } from '../src'

describe('isGoogleMapsUrl', () => {
  it.each([
    'https://maps.app.goo.gl/AbCdEf123',
    'https://goo.gl/maps/xyz',
    'https://www.google.com/maps/place/Lulu+Mall/@10.02,76.30,17z',
    'https://www.google.co.in/maps/place/Temple/@9.9,76.3,17z',
    'https://maps.google.com/?q=12.9,77.6',
  ])('accepts %s', (url) => expect(isGoogleMapsUrl(url)).toBe(true))

  it.each([
    'https://example.com/maps',
    'https://goo.gl/other',
    'https://www.google.com/search?q=x',
    'not a url',
    'javascript:alert(1)',
  ])('rejects %s', (url) => expect(isGoogleMapsUrl(url)).toBe(false))
})

describe('parseMapsUrl', () => {
  it('prefers the exact pin over the map centre', () => {
    expect(
      parseMapsUrl(
        'https://www.google.com/maps/place/Grand+Hyatt+Kochi+Bolgatty/@9.9832,76.2651,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d9.9831!4d76.2672',
      ),
    ).toEqual({ label: 'Grand Hyatt Kochi Bolgatty', lat: 9.9831, lng: 76.2672 })
  })
  it('reads q=lat,lng', () => {
    expect(parseMapsUrl('https://maps.google.com/?q=12.9975,77.6966')).toEqual({ lat: 12.9975, lng: 77.6966 })
  })
  it('reads q=text as a label', () => {
    expect(parseMapsUrl('https://www.google.com/maps/search/?api=1&query=Lulu+Mall+Kochi')).toEqual({
      label: 'Lulu Mall Kochi',
    })
  })
  it('returns null for short links (the API follows them first)', () => {
    expect(isShortMapsUrl('https://maps.app.goo.gl/AbC')).toBe(true)
    expect(parseMapsUrl('https://maps.app.goo.gl/AbC')).toBeNull()
  })
})

describe('directions and embed', () => {
  it('uses coordinates when known', () => {
    const fn = { venueName: 'Hall', mapPlace: { lat: 9.9, lng: 76.3 } }
    expect(directionsUrl(fn)).toBe('https://www.google.com/maps/dir/?api=1&destination=9.9,76.3')
    expect(embedQuery(fn)).toBe('9.9,76.3')
  })
  it('falls back to the pasted link, then to the venue text', () => {
    expect(directionsUrl({ venueName: 'Hall', mapsUrl: 'https://maps.app.goo.gl/x' })).toBe(
      'https://maps.app.goo.gl/x',
    )
    expect(directionsUrl({ venueName: 'Menon House', address: 'Kochi' })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Menon%20House%2C%20Kochi',
    )
    expect(embedQuery({ venueName: 'Hall' })).toBeNull()
  })
})
