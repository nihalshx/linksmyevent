import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { EventContentSchema, type EventContent } from '@linksmyevent/content'
import { TemplateManifestSchema, type RenderRuntime, type TemplateBundle } from '../src'

/** The small test design, a runtime and the content samples, shared by the renderer tests. */
export const sample = (name: string): EventContent =>
  EventContentSchema.parse(
    JSON.parse(readFileSync(join(import.meta.dirname, '../../content/samples', name), 'utf8')),
  )

const section = (type: string, body: string) => [
  `sections/${type}.liquid`,
  `<section id="${type}">${body}</section>`,
]

export const bundle: TemplateBundle = {
  manifest: TemplateManifestSchema.parse({
    id: 'test',
    name: 'Test',
    version: '1.0.0',
    occasions: ['wedding'],
    tier: 'free',
    palettes: [
      { id: 'light', name: 'Light', vars: { '--bg': '#ffffff', '--ink': '#111111', '--accent': '#0e7a55' } },
      {
        id: 'maroon',
        name: 'Maroon',
        vars: { '--bg': '#5a1830', '--ink': '#fbf1e4', '--accent': '#e2c07a' },
      },
    ],
    fonts: ['Cormorant Garamond'],
    introAnimations: ['curtain-reveal', 'none'],
  }),
  files: Object.fromEntries([
    [
      'layout.liquid',
      '<!doctype html><html {{ page.html_attrs | raw }}><head>{{ page.head | raw }}</head><body {{ page.body_attrs | raw }}>{{ page.sections | raw }}{{ page.scripts | raw }}</body></html>',
    ],
    ['styles.css', 'body{background:var(--bg)}'],
    section(
      'cover',
      '<h1>{{ content.people.primary }}</h1><p class="date">{{ content.mainDate | date_local }}</p><img src="{{ content.cover.photo | img: 800 }}">',
    ),
    section('countdown', '<p class="cd">{{ content.mainDate | countdown_label }}</p>'),
    section('story', '<p class="story">{{ content.story.text }}</p>'),
    section(
      'functions',
      '{% for fn in content.functions %}<article><b>{{ fn.name }}</b> {{ fn.startsAt | time_local }} <a class="dir" href="{{ fn | maps_directions }}">Directions</a> <a class="ics" href="{{ fn | ics_url }}">Calendar</a></article>{% endfor %}',
    ),
    section('rsvp', '<form action="{{ runtime.rsvpUrl }}"></form>'),
    section('album', '{% for p in content.album.photos %}<img src="{{ p | img: 400 }}">{% endfor %}'),
    section('livestream', '<a href="{{ content.livestream.url }}">Live</a>'),
    section('links', '{% for l in content.links %}<a href="{{ l.url }}">{{ l.label }}</a>{% endfor %}'),
    section(
      'faq',
      '{% for f in content.faq %}<details><summary>{{ f.q }}</summary>{{ f.a }}</details>{% endfor %}',
    ),
    section(
      'footer',
      '{% if runtime.showBadge %}<a class="badge" href="https://linksmyevent.com">Made with Linksmyevent</a>{% endif %}<a href="{{ "Come!" | wa_share }}">Share</a>',
    ),
  ]),
  assets: {},
}

export const runtime = (over: Partial<RenderRuntime> = {}): RenderRuntime => ({
  eventId: 'evt_test',
  pageUrl: 'https://priya-rahul.linksmyevent.com/',
  rsvpUrl: '/_rsvp',
  showBadge: true,
  now: new Date('2026-11-26T06:00:00Z'),
  assetBase: '/_t/test@1.0.0',
  runtimeBase: '/_lme',
  icsBase: '/_ics/evt_test',
  reportUrl: 'https://linksmyevent.com/report?e=evt_test',
  mediaUrl: (ref, w) => `/_m/evt_test/${ref.id}/${w}.webp`,
  ...over,
})
