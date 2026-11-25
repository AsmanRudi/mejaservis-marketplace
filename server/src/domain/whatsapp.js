import { createHmac, timingSafeEqual } from 'node:crypto';

const clean = (value) => String(value || '').trim();

export function whatsappConfig() {
  const config = {
    token: clean(process.env.WHATSAPP_ACCESS_TOKEN),
    phoneNumberId: clean(process.env.WHATSAPP_PHONE_NUMBER_ID),
    templateName: clean(process.env.WHATSAPP_TEMPLATE_NAME) || 'mejaservis_notification',
    language: clean(process.env.WHATSAPP_TEMPLATE_LANGUAGE) || 'id',
    graphVersion: clean(process.env.WHATSAPP_GRAPH_API_VERSION) || 'v27.0',
  };
  return { ...config, enabled: Boolean(config.token && config.phoneNumberId) };
}

export function normalizeWhatsAppNumber(value) {
  let number = clean(value).replace(/[^\d+]/g, '');
  if (number.startsWith('+')) number = number.slice(1);
  if (number.startsWith('0')) number = `62${number.slice(1)}`;
  return /^\d{10,15}$/.test(number) ? number : null;
}

export async function sendWhatsAppNotification({ account, text }) {
  const config = whatsappConfig();
  if (!config.enabled) return { whatsappStatus: 'not_configured' };
  if (account?.whatsappNotifications !== true) return { whatsappStatus: 'not_opted_in' };
  const to = normalizeWhatsAppNumber(account.phone);
  if (!to) return { whatsappStatus: 'invalid_phone' };

  try {
    const response = await fetch(
      `https://graph.facebook.com/${config.graphVersion}/${config.phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'template',
          template: {
            name: config.templateName,
            language: { code: config.language },
            components: [
              { type: 'body', parameters: [{ type: 'text', text: clean(text).slice(0, 700) }] },
            ],
          },
        }),
        signal: AbortSignal.timeout(10000),
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const code = Number(payload?.error?.code) || response.status;
      console.warn(`[whatsapp] Provider rejected notification (code ${code}).`);
      return { whatsappStatus: 'failed', whatsappErrorCode: code };
    }
    return { whatsappStatus: 'accepted', whatsappMessageId: payload?.messages?.[0]?.id || null };
  } catch (error) {
    console.warn(`[whatsapp] Provider request failed (${error.name || 'Error'}).`);
    return {
      whatsappStatus: 'failed',
      whatsappErrorCode: error.name === 'TimeoutError' ? 'timeout' : 'network_error',
    };
  }
}

function safeEquals(left, right) {
  const a = Buffer.from(String(left || ''));
  const b = Buffer.from(String(right || ''));
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export function registerWhatsAppRoutes(app) {
  app.get('/api/whatsapp/status', (req, res) => {
    const config = whatsappConfig();
    res.json({ configured: config.enabled });
  });

  app.get('/api/webhooks/whatsapp', (req, res) => {
    const verifyToken = clean(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN);
    if (
      req.query['hub.mode'] === 'subscribe' &&
      safeEquals(req.query['hub.verify_token'], verifyToken)
    )
      return res.status(200).send(req.query['hub.challenge']);
    return res.sendStatus(403);
  });

  app.post('/api/webhooks/whatsapp', async (req, res) => {
    const appSecret = clean(process.env.WHATSAPP_APP_SECRET);
    const signature = clean(req.get('x-hub-signature-256'));
    if (!appSecret || !signature.startsWith('sha256=') || !req.rawBody) return res.sendStatus(401);
    const expected = `sha256=${createHmac('sha256', appSecret).update(req.rawBody).digest('hex')}`;
    if (!safeEquals(signature, expected)) return res.sendStatus(401);

    const { Notification } = await import('../models.js');
    const statuses = (req.body?.entry || [])
      .flatMap((entry) => entry.changes || [])
      .flatMap((change) => change.value?.statuses || []);
    for (const status of statuses) {
      if (!status.id || !['sent', 'delivered', 'read', 'failed'].includes(status.status)) continue;
      await Notification.updateOne(
        { whatsappMessageId: status.id },
        {
          $set: {
            whatsappStatus: status.status,
            whatsappStatusAt: status.timestamp
              ? new Date(Number(status.timestamp) * 1000)
              : new Date(),
            ...(status.status === 'failed'
              ? { whatsappErrorCode: Number(status.errors?.[0]?.code) || 'delivery_failed' }
              : {}),
          },
        }
      );
    }
    return res.sendStatus(200);
  });
}
