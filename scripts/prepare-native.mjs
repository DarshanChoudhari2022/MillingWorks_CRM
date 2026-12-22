import { copyFile } from 'node:fs/promises'

// Capacitor opens index.html from its bundled assets.
await copyFile('dist/crm.html', 'dist/index.html')
