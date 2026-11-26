# Phase 4 · Scale — when the business is earning

Two big features. Both are high risk; start each with a written design doc and a small prototype.

## 4.1 Visual editor, step 2 (full Framer-style editor for the design team)

- Layers panel with nesting; select, move, resize; free positioning and auto layout (flex/grid) per container.
- Add any element: text, image, SVG ornament, shape, button, divider, map, countdown, RSVP block (blocks still read the shared content fields).
- Breakpoints: phone, tablet, desktop overrides.
- Bind any text/image to a content field and mark it couple-editable.
- Animations still only from `packages/motion` presets (no free timeline).
- Output: a template package in the same format as code templates (Liquid + CSS), so the renderer, checker and review stay the same.

Suggested approach: prototype on top of an existing open-source page-builder engine (evaluate GrapesJS, Craft.js or Puck) instead of writing the canvas from zero; export to our Liquid format.

**Done when:** a designer builds a full new template visually that passes the checker and looks as good as a code template.

## 4.2 Pages in more languages

- Couples add a second (and third) language for their page: Hindi, Malayalam, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, Urdu (right-to-left).
- Content schema: translatable text fields become `{ en: '…', ml: '…' }` (schema version 2 with a migration).
- Guests switch language with one tap; default from the browser.
- Fonts: Noto families for each script; templates must pass the checker with every script.
- App UI translation for couples (optional, later).

**Done when:** a Malayalam + English wedding page works end to end, and Urdu displays right-to-left correctly.
