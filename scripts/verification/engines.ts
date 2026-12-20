/** The engines of every browser check. Chromium covers Chrome and Edge; WebKit stands in for Safari. */
export const browserEngines = ["chromium", "webkit"] as const;
export type BrowserEngine = (typeof browserEngines)[number];
