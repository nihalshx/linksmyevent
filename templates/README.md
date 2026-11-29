# Designs

Built-in guest-page designs, one folder each (`templates/<id>/`: `template.json`, `layout.liquid`, `sections/`,
`styles.css`). The seed publishes every design here, plus the built-in Simple design
(`packages/template-kit/template`), which couples get when no other design fits.

The owner's new designs are added here as they arrive (see `docs/status.md`). Each must pass the checker:
`CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check templates/<id>`. Free or premium is chosen in admin.
