export type Theme = 'dark' | 'light'

export const THEME_KEY = 'tem-theme'

// why: runs inline in <head> before first paint, so a light-theme user never sees a dark flash. A saved choice wins,
// otherwise the OS preference decides. Static string, no user input, so the CSP's 'unsafe-inline' already covers it.
export const themeScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}})()`

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // private mode: the choice just lasts until the page closes
  }
}
