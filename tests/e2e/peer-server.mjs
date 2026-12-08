// A local PeerJS broker for tests and offline LAN play: node tests/e2e/peer-server.mjs [port] [host]
import { PeerServer } from 'peer';
const port = +(process.argv[2] || 9000), host = process.argv[3] || '0.0.0.0';
PeerServer({ port, host, path: '/ll', allow_discovery: false });
console.log(`PeerJS broker on http://${host}:${port}/ll`);
