const crypto = require('crypto');
const secret = 'whsec_demo';
const sign = (t, body) => crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');

function verify(header, rawBody, toleranceSec = 300) {
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=')));
  const expected = sign(parts.t, rawBody);
  const ok = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
  const age = Math.floor(Date.now() / 1000) - Number(parts.t);
  if (!ok) return 'REJECT: bad signature';
  if (age > toleranceSec) return `REJECT: too old (${age}s)`;
  return 'ACCEPT';
}

const body = JSON.stringify({ id: 'evt_1', type: 'payment.captured', amount: 49900 });
const now = Math.floor(Date.now() / 1000);
const header = `t=${now},v1=${sign(now, body)}`;

console.log('1 real event      :', verify(header, body));
console.log('2 amount changed  :', verify(header, body.replace('49900', '100')));
console.log('3 re-serialised   :', verify(header, JSON.stringify(JSON.parse(body), null, 2)));
const old = now - 3600;
console.log('4 replayed 1h late:', verify(`t=${old},v1=${sign(old, body)}`, body));
