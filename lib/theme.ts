/**
 * Light and dark theme for the student portal.
 *
 * The choice lives in localStorage ("light" or "dark"); with nothing stored the
 * portal follows the device. The admin console and door check-in follow it
 * too. The kiosk, the other auth screens and profile setup have not been
 * restyled yet, so they always render light. The sign-in page has been
 * restyled and follows the theme like the portal.
 */
export const THEME_KEY = "sesc-theme";

export const LIGHT_ONLY_PREFIXES = ["/kiosk", "/auth", "/complete-profile"];

/** Restyled pages inside a light-only prefix. */
export const THEMED_PATHS = ["/auth/login"];

export function isLightOnly(pathname: string) {
  if (THEMED_PATHS.includes(pathname)) return false;
  return LIGHT_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Runs in <head> before the first paint, so a dark page never flashes light. */
export const themeScript = `(function(){try{var p=location.pathname,l=${JSON.stringify(
  LIGHT_ONLY_PREFIXES,
)},k=${JSON.stringify(THEMED_PATHS)},f=k.indexOf(p)<0&&l.some(function(x){return p===x||p.indexOf(x+"/")===0}),t=localStorage.getItem("${THEME_KEY}"),d=!f&&(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches));document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

/** Client-side version of the script above, for navigations and the toggle. */
export function applyTheme(pathname: string) {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(THEME_KEY);
  } catch {
    // storage blocked: follow the device
  }
  const dark =
    !isLightOnly(pathname) &&
    (stored === "dark" ||
      (stored !== "light" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches));
  document.documentElement.classList.toggle("dark", dark);
}
