import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
export function launch() {
  const executablePath =
    process.env.CHROME_PATH ||
    [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      '/usr/bin/chromium',
      '/usr/bin/google-chrome',
    ].find((p) => existsSync(p))
  return chromium.launch({ executablePath, headless: true })
}
