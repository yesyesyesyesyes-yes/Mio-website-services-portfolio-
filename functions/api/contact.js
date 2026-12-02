// Cloudflare Pages Function: receives the contact form payload and sends an
// email through Resend. Configure RESEND_API_KEY and CONTACT_TO in the Pages
// project's environment variables (Settings > Environment variables).

const LIMITS = { name: 80, handle: 120, message: 1200 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function clean(value, max) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let payload;
  try {
    payload = await request.json();
  } catch (_) {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  const name = clean(payload.name, LIMITS.name);
  const handle = clean(payload.handle, LIMITS.handle);
  const project = clean(payload.project, 60);
  const message = String(payload.message ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, LIMITS.message);

  if (name.length < 2) return json({ ok: false, error: 'name' }, 400);
  if (message.length < 20) return json({ ok: false, error: 'message' }, 400);
  if (handle && !EMAIL_RE.test(handle) && handle.length > 0 && !/^[A-Za-z0-9_.-]{1,120}$/.test(handle)) {
    // handle may be a GitHub username OR an email; accept either
  }

  const to = env.CONTACT_TO;
  const apiKey = env.RESEND_API_KEY;
  if (!to || !apiKey) {
    return json({ ok: false, error: 'not_configured' }, 503);
  }

  const subject = `Project enquiry — ${name}`.slice(0, 120);
  const body = [
    message,
    '',
    '---',
    `From: ${name}`,
    project ? `Looking for: ${project}` : '',
    handle ? `Reach me at: ${handle}` : '',
  ].filter(Boolean).join('\n');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: env.CONTACT_FROM || 'Portfolio <onboarding@resend.dev>',
      to: [to],
      reply_to: EMAIL_RE.test(handle) ? handle : undefined,
      subject,
      text: body,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error('Resend failed:', res.status, detail);
    return json({ ok: false, error: 'send_failed' }, 502);
  }

  return json({ ok: true });
}