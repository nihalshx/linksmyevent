# Library

`songs/`: the instrumental songs couples can choose for "Play our song" (owner, 29 Dec 2026). Each was made for
Linksmyevent with the owner's ElevenLabs account; `songs.json` lists the file, the name couples see and its length.
The Deploy workflow adds any that staging's library lacks (`packages/template-kit/src/staging-sync.ts`). On production
they are added in admin → Media.
