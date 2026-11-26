/**
 * The interface the end-to-end scenario uses, implemented once per browser (chrome.mjs,
 * firefox.mjs), so the scenario itself never mentions a browser.
 *
 * @typedef {object} BrowserDriver
 * @property {string} name
 * @property {string[]} errors  Errors logged by pages while the driver ran.
 * @property {(path: string) => Promise<{ baseUrl: string }>} installExtension  An unpacked folder.
 * @property {(url: string) => Promise<BrowserPage>} openPage  A new tab, loaded.
 * @property {() => Promise<void>} close
 *
 * @typedef {object} BrowserPage
 * @property {(url: string) => Promise<void>} goto  Resolves once the page has loaded.
 * @property {(expression: string) => Promise<any>} evaluate  Awaits promises; values pass through JSON.
 * @property {(size: { width: number, height: number, scale?: number }) => Promise<Buffer>} screenshot  PNG.
 * @property {() => Promise<void>} close
 */

export {};
