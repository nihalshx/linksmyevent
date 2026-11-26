# Template starter kit

For the design team. Read `template/CLAUDE.md` for the rules.

```bash
# preview a template at phone size with every sample file (hot reload)
pnpm --filter @linksmyevent/template-kit dev ../../templates/royal
# run the checker (task 1.8)
pnpm --filter @linksmyevent/template-kit check ../../templates/royal
```

- `template/`: the plain base template to copy when starting a new design.
- Sample data lives in `packages/content/samples/`; sample photos in `sample-photos/`
  (abstract images, regenerate with `pnpm --filter @linksmyevent/template-kit photos`).
- The preview uses the same renderer as live pages, so what you see is what guests get.
