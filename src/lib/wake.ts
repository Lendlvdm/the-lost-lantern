/** Keep the screen awake while a table is running (TV, DM, player phones). Silently does nothing if unsupported. */
let lock: any = null, want = false;
const get = async () => { try { lock = await (navigator as any).wakeLock?.request('screen'); } catch { lock = null; } };
document.addEventListener('visibilitychange', () => { if (want && document.visibilityState === 'visible') get(); });
export function wakeLock(on: boolean) { want = on; if (on) get(); else { lock?.release?.(); lock = null; } }
