import { renderSVG } from 'uqr';
/** A QR code as an SVG string, dark on light for reliable scanning. */
export const qrSvg = (text: string) => renderSVG(text, { border: 2, whiteColor: '#fff8e6', blackColor: '#0e1d1a' });
export const joinUrl = (room: string, kind: 'join' | 'tv' = 'join', campaign = '') => `${location.origin}${location.pathname}#/${kind}/${room}${campaign ? '/' + campaign : ''}`;
