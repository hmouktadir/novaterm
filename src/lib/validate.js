// NovaTerm — validation des données reçues de l'interface (sans dépendance à Electron → testables)

const isStr = (v, max = 256) => typeof v === 'string' && v.length <= max;
const CTRL = /[\u0000-\u001f\u007f]/;
const HOST_RE = /^[A-Za-z0-9._\-:\[\]%]+$/; // nom DNS, IPv4, IPv6

function cleanText(v, max, def = '') { return isStr(v, max) && !CTRL.test(v) ? v.trim() : def; }
function validHost(h) { return isStr(h, 255) && h.length > 0 && HOST_RE.test(h); }
function validUser(u) { return isStr(u, 128) && u.length > 0 && !CTRL.test(u) && !/[\s@]/.test(u); }
function validPort(p) { const n = Number(p); return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : null; }
function clampInt(v, def) { const n = Number(v); return Number.isInteger(n) && n > 0 && n < 2000 ? n : def; }
const AUTHS = ['password', 'key', 'agent'];

module.exports = { isStr, cleanText, validHost, validUser, validPort, clampInt, AUTHS };
