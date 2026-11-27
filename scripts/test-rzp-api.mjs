import fs from 'node:fs';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const p = l.trim().split('=');
  if (p.length >= 2 && !p[0].startsWith('#')) {
    env[p[0].trim()] = p.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
  }
});

const keyId = env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
const keySecret = env.RAZORPAY_KEY_SECRET;

async function testRzp() {
  console.log('Testing Razorpay with Key:', keyId);
  const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  try {
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: 50000,
        currency: 'INR',
        receipt: 'rcpt_test_01'
      })
    });
    console.log('Razorpay response status:', res.status);
    const data = await res.json();
    console.log('Razorpay response body:', data);
  } catch (err) {
    console.error('Fetch error:', err);
  }
}

testRzp();
