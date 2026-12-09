/**
 * "Add to Home Screen". Browsers that support installing fire `beforeinstallprompt` early, so this module
 * listens from the moment the app starts and keeps the prompt until someone asks for it. iPhones and iPads
 * have no prompt: there the user does it from the Share menu, and we can only say how.
 */
let deferred: any = null;
const waiting = new Set<() => void>();
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; waiting.forEach(f => f()); });
addEventListener('appinstalled', () => { deferred = null; waiting.forEach(f => f()); });

/** Already running as an installed app. */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
/** iPhone or iPad (including iPads that say they are Macs). */
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** The browser has offered to install the app and nobody has taken it up yet. */
export const canInstall = () => !!deferred && !isInstalled();
/** Show the browser's own install prompt. Resolves true if the user accepted. */
export async function promptInstall() {
  if (!deferred) return false;
  const d = deferred; deferred = null;
  d.prompt();
  const choice = await d.userChoice.catch(() => null);
  waiting.forEach(f => f());
  return choice?.outcome === 'accepted';
}
/** Run `f` whenever installing becomes possible or stops being possible. */
export const onInstallChange = (f: () => void) => { waiting.add(f); return () => waiting.delete(f); };

/** Share a link with the phone's share sheet. False if the device has none (offer Copy instead). */
export const canShare = () => typeof navigator.share === 'function';
export async function shareLink(title: string, text: string, url: string) {
  try { await navigator.share({ title, text, url }); return true; } catch { return false; }
}
