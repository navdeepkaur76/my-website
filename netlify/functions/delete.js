// Permanent gallery delete for JJ Autolavaggio.
// Required Netlify environment variables (Site settings > Environment variables):
//   CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
// No password: anyone may delete a gallery item (site owner's choice).
// The secret stays on Netlify's server and is never sent to the browser.
const crypto = require('crypto');

const CLOUD_NAME = 'brommnhe';

exports.handler = async (event) => {
  const json = (statusCode, body) => ({
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'Method not allowed' });

  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!apiKey || !apiSecret) {
    return json(503, { ok: false, error: 'Delete is not configured yet (missing Netlify environment variables).' });
  }

  let data;
  try { data = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false, error: 'Invalid request' }); }

  const { public_id, resource_type } = data;
  if (!public_id || !['image', 'video'].includes(resource_type)) {
    return json(400, { ok: false, error: 'Missing public_id or resource_type' });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto
    .createHash('sha1')
    .update(`invalidate=true&public_id=${public_id}&timestamp=${timestamp}${apiSecret}`)
    .digest('hex');

  const form = new URLSearchParams({
    public_id,
    timestamp: String(timestamp),
    api_key: apiKey,
    signature,
    invalidate: 'true',
  });

  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resource_type}/destroy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    const result = await res.json().catch(() => ({}));
    if (res.ok && (result.result === 'ok' || result.result === 'not found')) {
      return json(200, { ok: true, result: result.result });
    }
    return json(502, { ok: false, error: 'Cloudinary delete failed', detail: result.result || res.status });
  } catch (e) {
    return json(502, { ok: false, error: 'Could not reach Cloudinary' });
  }
};
