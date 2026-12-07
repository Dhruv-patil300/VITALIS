#!/usr/bin/env node
// Runs the FastAPI server and Vite together, so `npm run dev:all` is all a
// fresh checkout needs. Pass --lan to expose Vite on your local network for a
// phone on the same Wi-Fi.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const isWindows = process.platform === 'win32'
const python = isWindows
  ? join('backend', '.venv', 'Scripts', 'python.exe')
  : join('backend', '.venv', 'bin', 'python')
const lan = process.argv.includes('--lan')
const host = lan ? '0.0.0.0' : '127.0.0.1'

if (!existsSync(python)) {
  console.error('\n  The API environment is missing. Create it once:\n')
  console.error(isWindows
    ? '    py -3 -m venv backend/.venv\n    backend/.venv/Scripts/python -m pip install -r backend/requirements.txt\n'
    : '    python3 -m venv backend/.venv\n    backend/.venv/bin/python -m pip install -r backend/requirements.txt\n')
  console.error('  The web app still runs with `npm run dev`; entries stay in the browser.\n')
}

const children = []
function start(label, command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: 'inherit', shell: false })
  child.on('exit', (code) => {
    if (code && code !== 0) console.error(`[${label}] exited with code ${code}`)
  })
  children.push(child)
  return child
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill()
  }
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

if (existsSync(python)) {
  start('api', python, ['-m', 'uvicorn', 'app.main:app', '--reload', '--host', '127.0.0.1', '--port', '8000'], 'backend')
} else {
  console.warn('[api] skipped — using browser-local storage only')
}

start('web', process.execPath, ['node_modules/vite/bin/vite.js', '--host', host], '.')

if (lan) {
  console.log(`\n  Phone access: open http://<this-laptop-ip>:5173 on a phone on the same Wi-Fi.`)
  console.log('  If it does not load, allow Node.js through Windows Firewall for private networks.\n')
}
