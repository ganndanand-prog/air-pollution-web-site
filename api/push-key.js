function sanitizeEnv(raw) {
  return String(raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const publicKey = sanitizeEnv(process.env.VAPID_PUBLIC_KEY);
  if (!publicKey) {
    res.status(503).json({ error: 'VAPID_PUBLIC_KEY тохируулагдаагүй байна.' });
    return;
  }

  res.status(200).json({ publicKey });
}
