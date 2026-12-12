import { chromium } from '@playwright/test'
// Pixel comparisons in existing functional chart tests stay in memory.
// Writing QA screenshots requires an explicit user request and opt-in.
if (process.env.HEALTH_OS_QA_SCREENSHOTS !== '1') {
  function protectPage(page) {
    for (const prototype of [
      Object.getPrototypeOf(page),
      Object.getPrototypeOf(page.locator('body')),
    ]) {
      if (Object.hasOwn(prototype, 'healthOsScreenshotPolicy')) continue
      const screenshot = prototype.screenshot
      if (typeof screenshot !== 'function') continue
      Object.defineProperty(prototype, 'healthOsScreenshotPolicy', { value: true })
      prototype.screenshot = function (options) {
        if (options?.path) return Promise.resolve(Buffer.alloc(0))
        return screenshot.call(this, options)
      }
    }
  }
  function protectContext(context) {
    context.pages().forEach(protectPage)
    context.on('page', protectPage)
    return context
  }
  const launch = chromium.launch.bind(chromium)
  chromium.launch = async (...args) => {
    const browser = await launch(...args),
      createContext = browser.newContext.bind(browser)
    browser.newContext = async (...contextArgs) =>
      protectContext(await createContext(...contextArgs))
    return browser
  }
  const persistent = chromium.launchPersistentContext.bind(chromium)
  chromium.launchPersistentContext = async (...args) => protectContext(await persistent(...args))
}
