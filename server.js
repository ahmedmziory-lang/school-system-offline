// نظام إدارة مدرسة — خادم محلي بدون أي مكتبات خارجية
// التشغيل: node server.js   (المنفذ الافتراضي 8080، يمكن تغييره: PORT=9000 node server.js)
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = parseInt(process.env.PORT || '8080', 10);
const DIR = __dirname;
const DATA_FILE = path.join(DIR, 'data.json');
const INDEX_FILE = path.join(DIR, 'index.html');
const MAX_BODY = 20 * 1024 * 1024; // 20MB

function send(res, code, type, body) {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}
function sendJson(res, code, obj) { send(res, code, 'application/json; charset=utf-8', JSON.stringify(obj)); }

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && (url === '/' || url === '/index.html')) {
    fs.readFile(INDEX_FILE, (err, buf) => {
      if (err) return send(res, 500, 'text/plain; charset=utf-8', 'ملف index.html غير موجود بجانب server.js');
      send(res, 200, 'text/html; charset=utf-8', buf);
    });
    return;
  }

  if (req.method === 'GET' && url === '/api/health') {
    return sendJson(res, 200, { ok: true, app: 'school-system-offline' });
  }

  if (req.method === 'GET' && url === '/api/data') {
    fs.readFile(DATA_FILE, 'utf8', (err, text) => {
      if (err) return sendJson(res, 200, null); // لا توجد بيانات بعد — الواجهة تبدأ بالافتراضي
      try { JSON.parse(text); } catch (e) { return sendJson(res, 500, { error: 'data.json تالف' }); }
      send(res, 200, 'application/json; charset=utf-8', text);
    });
    return;
  }

  if (req.method === 'POST' && url === '/api/data') {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) { req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      let obj;
      try { obj = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
      catch (e) { return sendJson(res, 400, { error: 'JSON غير صالح' }); }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return sendJson(res, 400, { error: 'بيانات غير صالحة' });
      // نسخة احتياطية من السابق ثم كتابة ذرّية
      try { if (fs.existsSync(DATA_FILE)) fs.copyFileSync(DATA_FILE, DATA_FILE + '.bak'); } catch (e) {}
      const tmp = DATA_FILE + '.tmp';
      fs.writeFile(tmp, JSON.stringify(obj), 'utf8', err => {
        if (err) return sendJson(res, 500, { error: 'تعذّرت الكتابة' });
        fs.rename(tmp, DATA_FILE, err2 => {
          if (err2) return sendJson(res, 500, { error: 'تعذّر الحفظ' });
          sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
        });
      });
    });
    return;
  }

  send(res, 404, 'text/plain; charset=utf-8', 'غير موجود');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('==============================================');
  console.log('  نظام إدارة مدرسة — يعمل الآن بدون إنترنت');
  console.log('==============================================');
  console.log('  على هذا الجهاز:   http://localhost:' + PORT);
  const nets = os.networkInterfaces();
  Object.keys(nets).forEach(name => {
    (nets[name] || []).forEach(n => {
      if (n.family === 'IPv4' && !n.internal) {
        console.log('  على شبكة المدرسة: http://' + n.address + ':' + PORT + '   (' + name + ')');
      }
    });
  });
  console.log('  البيانات تُحفظ في data.json بجانب هذا الملف.');
  console.log('  للإيقاف اضغط Ctrl+C. لا تغلق هذه النافذة أثناء الدوام.');
});
