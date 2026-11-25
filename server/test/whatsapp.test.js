import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Account, Notification } from '../src/models.js';
import { registerAuthRoutes } from '../src/domain/auth.js';
import {
  normalizeWhatsAppNumber,
  registerWhatsAppRoutes,
  sendWhatsAppNotification,
} from '../src/domain/whatsapp.js';

test('normalizes Indonesian mobile numbers and rejects malformed numbers', () => {
  assert.equal(normalizeWhatsAppNumber('0812 3456 7890'), '6281234567890');
  assert.equal(normalizeWhatsAppNumber('+62 812-3456-7890'), '6281234567890');
  assert.equal(normalizeWhatsAppNumber('not-a-number'), null);
  assert.equal(normalizeWhatsAppNumber('0812'), null);
});

test('does not send without API configuration or explicit recipient opt-in', async () => {
  const keys = ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'];
  const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const restore = () =>
    keys.forEach((key) =>
      original[key] === undefined ? delete process.env[key] : (process.env[key] = original[key])
    );
  try {
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    assert.deepEqual(
      await sendWhatsAppNotification({
        account: { phone: '081234567890', whatsappNotifications: true },
        text: 'Status servis berubah.',
      }),
      { whatsappStatus: 'not_configured' }
    );
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = 'test-phone-id';
    assert.deepEqual(
      await sendWhatsAppNotification({
        account: { phone: '081234567890', whatsappNotifications: false },
        text: 'Status servis berubah.',
      }),
      { whatsappStatus: 'not_opted_in' }
    );
  } finally {
    restore();
  }
});

test('profile endpoint records consent and revokes it when the phone number changes', async () => {
  const originalFind = Account.findById;
  const user = {
    _id: 'account-test',
    name: 'Uji Akun',
    email: 'uji@example.test',
    roles: ['customer'],
    activeRole: 'customer',
    phone: '081234567890',
    whatsappNotifications: false,
    set(values) {
      Object.assign(this, values);
    },
    async save() {},
  };
  const routes = new Map();
  registerAuthRoutes(
    {
      get: (path, ...handlers) => routes.set(`GET ${path}`, handlers),
      post: (path, ...handlers) => routes.set(`POST ${path}`, handlers),
      patch: (path, ...handlers) => routes.set(`PATCH ${path}`, handlers),
    },
    {}
  );
  const handler = routes.get('PATCH /api/auth/profile').at(-1);
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  try {
    Account.findById = async () => user;
    await handler(
      {
        user: { id: 'account-test', roles: ['customer'] },
        body: { phone: user.phone, whatsappNotifications: true },
      },
      response
    );
    assert.equal(response.statusCode, 200);
    assert.equal(user.whatsappNotifications, true);
    assert.ok(user.whatsappOptInAt instanceof Date);
    await handler(
      { user: { id: 'account-test', roles: ['customer'] }, body: { phone: '081298765432' } },
      response
    );
    assert.equal(user.phone, '081298765432');
    assert.equal(user.whatsappNotifications, false);
    assert.equal(user.whatsappOptInAt, null);
    await handler(
      {
        user: { id: 'account-test', roles: ['customer'] },
        body: { phone: user.phone, whatsappNotifications: true },
      },
      response
    );
    assert.equal(user.whatsappNotifications, true);
    await handler(
      {
        user: { id: 'account-test', roles: ['customer'] },
        body: { phone: user.phone, whatsappNotifications: false },
      },
      response
    );
    assert.equal(user.whatsappNotifications, false);
    assert.equal(user.whatsappOptInAt, null);
  } finally {
    Account.findById = originalFind;
  }
});

test('sends an approved template via the configured Graph API and records the provider id', async () => {
  const keys = [
    'WHATSAPP_ACCESS_TOKEN',
    'WHATSAPP_PHONE_NUMBER_ID',
    'WHATSAPP_TEMPLATE_NAME',
    'WHATSAPP_TEMPLATE_LANGUAGE',
    'WHATSAPP_GRAPH_API_VERSION',
  ];
  const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  let request;
  try {
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = 'test-phone-id';
    process.env.WHATSAPP_TEMPLATE_NAME = 'mejaservis_notification';
    process.env.WHATSAPP_TEMPLATE_LANGUAGE = 'id';
    process.env.WHATSAPP_GRAPH_API_VERSION = 'v27.0';
    globalThis.fetch = async (url, options) => {
      request = { url, options, body: JSON.parse(options.body) };
      return Response.json({ messages: [{ id: 'wamid.mock-123' }] });
    };
    const result = await sendWhatsAppNotification({
      account: { phone: '081234567890', whatsappNotifications: true },
      text: 'Servis Anda dikonfirmasi.',
    });
    assert.equal(result.whatsappStatus, 'accepted');
    assert.equal(result.whatsappMessageId, 'wamid.mock-123');
    assert.equal(request.url, 'https://graph.facebook.com/v27.0/test-phone-id/messages');
    assert.equal(request.body.to, '6281234567890');
    assert.equal(request.body.template.name, 'mejaservis_notification');
    assert.equal(
      request.body.template.components[0].parameters[0].text,
      'Servis Anda dikonfirmasi.'
    );
    assert.equal(request.options.headers.Authorization, 'Bearer test-token');
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key) =>
      original[key] === undefined ? delete process.env[key] : (process.env[key] = original[key])
    );
  }
});

test('webhook verification requires the verify token and validates message status signatures', async () => {
  const routes = new Map();
  registerWhatsAppRoutes({
    get: (path, ...handlers) => routes.set(`GET ${path}`, handlers),
    post: (path, ...handlers) => routes.set(`POST ${path}`, handlers),
  });
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    sendStatus(code) {
      this.statusCode = code;
      return this;
    },
    send(value) {
      this.body = value;
      return this;
    },
  };
  const oldVerifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  const oldAppSecret = process.env.WHATSAPP_APP_SECRET;
  const originalUpdate = Notification.updateOne;
  const body = {
    entry: [
      {
        changes: [
          {
            value: {
              statuses: [{ id: 'wamid.mock-123', status: 'delivered', timestamp: '1795123200' }],
            },
          },
        ],
      },
    ],
  };
  const rawBody = Buffer.from(JSON.stringify(body));
  try {
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'verify-test-token';
    process.env.WHATSAPP_APP_SECRET = 'app-secret-test';
    const getHandler = routes.get('GET /api/webhooks/whatsapp')[0];
    getHandler(
      { query: { 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': '123' } },
      response
    );
    assert.equal(response.statusCode, 403);
    getHandler(
      {
        query: {
          'hub.mode': 'subscribe',
          'hub.verify_token': 'verify-test-token',
          'hub.challenge': '123',
        },
      },
      response
    );
    assert.equal(response.statusCode, 200);
    assert.equal(response.body, '123');

    const postHandler = routes.get('POST /api/webhooks/whatsapp')[0];
    const req = { rawBody, body, get: () => 'sha256=invalid' };
    await postHandler(req, response);
    assert.equal(response.statusCode, 401);

    let updated;
    Notification.updateOne = async (...args) => {
      updated = args;
    };
    req.get = () =>
      `sha256=${createHmac('sha256', process.env.WHATSAPP_APP_SECRET).update(rawBody).digest('hex')}`;
    await postHandler(req, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(updated[0], { whatsappMessageId: 'wamid.mock-123' });
    assert.equal(updated[1].$set.whatsappStatus, 'delivered');
  } finally {
    Notification.updateOne = originalUpdate;
    oldVerifyToken === undefined
      ? delete process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN
      : (process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = oldVerifyToken);
    oldAppSecret === undefined
      ? delete process.env.WHATSAPP_APP_SECRET
      : (process.env.WHATSAPP_APP_SECRET = oldAppSecret);
  }
});
