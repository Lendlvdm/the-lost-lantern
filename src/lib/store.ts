/** Device storage: everything the app keeps lives in this browser's localStorage, namespaced. */
const P = 'll:';
export const store = {
  get<T>(k: string, d: T): T {
    try { const v = localStorage.getItem(P + k); return v === null ? d : (JSON.parse(v) as T); } catch { return d; }
  },
  set(k: string, v: unknown) { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k: string) { try { localStorage.removeItem(P + k); } catch { /* ignore */ } },
  keys(prefix = '') { const out: string[] = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith(P + prefix)) out.push(k.slice(P.length)); } } catch { /* ignore */ } return out; }
};
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const rand = (n: number) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
export const uid = (len = 10) => Array.from({ length: len }, () => ALPHA[rand(ALPHA.length)]).join('').toLowerCase();
export const roomCode = () => Array.from({ length: 6 }, () => ALPHA[rand(ALPHA.length)]).join('');
export const fmtCode = (c: string) => c.length === 6 ? c.slice(0, 3) + '-' + c.slice(3) : c;
export const cleanCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[O]/g, '0').replace(/[IL]/g, '1').slice(0, 6);
/** This device's stable id, so a player who reloads gets their hero back. */
export const deviceId = () => { let id = store.get<string>('device', ''); if (!id) { id = uid(12); store.set('device', id); } return id; };
