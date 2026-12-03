// Copies the three face models (about 12 MB, MIT, from @vladmandic/face-api) into public/face-models/, so the
// account serves them itself: finding faces never calls another service. Run by vite.config.ts on dev and build.
// The folder is not kept in git.
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const MODELS = ['ssd_mobilenetv1_model', 'face_landmark_68_model', 'face_recognition_model']

export function copyFaceModels() {
  const require = createRequire(import.meta.url)
  const from = join(dirname(require.resolve('@vladmandic/face-api/package.json')), 'model')
  const to = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'face-models')
  mkdirSync(to, { recursive: true })
  for (const model of MODELS)
    for (const file of [`${model}-weights_manifest.json`, `${model}.bin`]) {
      const target = join(to, file)
      if (!existsSync(target) || statSync(target).size !== statSync(join(from, file)).size)
        copyFileSync(join(from, file), target)
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) copyFaceModels()
