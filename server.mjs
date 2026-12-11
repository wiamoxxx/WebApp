import http from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3001);
const password = process.env.EDC_PASSWORD || '123456';
const sessions = new Map();
const sessionTTL = 8 * 60 * 60 * 1000;
const failures = [];
const files = new Map();
for (const name of ['login.html', 'lab.html', 'style.css', 'field.js']) {
  files.set(name, await readFile(new URL('./public/' + name, import.meta.url)));
}
function digest(value) {
  return createHash('sha256').update(value).digest();
}
const expected = digest(password);
function redirect(res, path) {
  res.writeHead(303, { Location: path });
  res.end();
}
function render(res, name, type, status = 200) {
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8' });
  res.end(files.get(name));
}
async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const token = /(?:^|;\s*)edc_session=([\da-f]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  const signedIn = sessions.get(token) > Date.now();
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  if (req.method === 'POST') {
    if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) {
      res.writeHead(403).end(); return;
    }
    const secure = process.env.COOKIE_SECURE === 'true' || req.headers['x-forwarded-proto'] === 'https';
    const flags = '; Path=/; HttpOnly; SameSite=Lax' + (secure ? '; Secure' : '');
    if (url.pathname === '/logout') {
      sessions.delete(token);
      res.setHeader('Set-Cookie', 'edc_session=; Max-Age=0' + flags);
      return redirect(res, '/');
    }
    if (url.pathname === '/login') {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) { res.writeHead(413).end(); return; }
      }
      const fields = new URLSearchParams(body);
      while (failures.length && failures[0] < Date.now() - 60000) failures.shift();
      if (failures.length >= 10) {
        res.setHeader('Retry-After', '60');
        res.writeHead(429, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(files.get('login.html').toString().replace('role="alert" hidden></p>', 'role="alert">Too many attempts. Try again in one minute.</p>'));
      }
      if (!timingSafeEqual(expected, digest(fields.get('password') || '')) || fields.get('username') !== 'wiam') {
        failures.push(Date.now());
        return redirect(res, '/?error=login');
      }
      const id = randomBytes(32).toString('hex');
      sessions.delete(token);
      sessions.set(id, Date.now() + sessionTTL);
      res.setHeader('Set-Cookie', 'edc_session=' + id + '; Max-Age=28800' + flags);
      return redirect(res, '/playground');
    }
  }
  if (req.method === 'GET') {
    if (url.pathname === '/') return signedIn ? redirect(res, '/playground') : render(res, 'login.html', 'text/html');
    if (url.pathname === '/playground') return signedIn ? render(res, 'lab.html', 'text/html') : redirect(res, '/');
    if (url.pathname === '/style.css') return render(res, 'style.css', 'text/css');
    if (url.pathname === '/field.js') return render(res, 'field.js', 'text/javascript');
  }
  res.writeHead(404).end();
}
setInterval(() => {
  for (const [id, expires] of sessions) if (expires <= Date.now()) sessions.delete(id);
}, 60000).unref();
http.createServer((req, res) => handle(req, res).catch(() => res.writeHead(400).end()))
  .listen(port, host, () => console.log('DataCollection listening on http://' + host + ':' + port));
