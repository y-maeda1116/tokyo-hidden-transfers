import { defineConfig, devices } from '@playwright/test'

const PORT = 4182

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // WebGL はソフトウェア描画（SwiftShader）で CPU を使うので、並列にしない
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}/tokyo-hidden-transfers/`,
    locale: 'ja-JP',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile/ },
    // スマホ幅（640px 以下でコンパクト表示）とタッチ操作
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile/ },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/tokyo-hidden-transfers/`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
