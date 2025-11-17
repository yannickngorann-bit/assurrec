const http = require('http');

const token = process.argv[2];
if (!token) {
  console.error('Usage: node http-alertes.js <JWT_TOKEN>');
  process.exit(1);
}

function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const opts = {
      hostname: 'localhost',
      port: 5000,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    };
    if (data) opts.headers['Content-Length'] = Buffer.byteLength(data);
    const req = http.request(opts, (res) => {
      let chunks = '';
      res.on('data', c => chunks += c);
      res.on('end', () => {
        resolve({ status: res.statusCode, body: chunks });
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

(async () => {
  try {
    const gen = await request('POST', '/api/alertes_impayes/generate');
    console.log('Generate:', gen.status, gen.body);
    const list = await request('GET', '/api/alertes_impayes?statut=OPEN');
    console.log('List OPEN:', list.status);
    console.log(list.body);
  } catch (e) {
    console.error('HTTP error:', e.message);
  }
})();
