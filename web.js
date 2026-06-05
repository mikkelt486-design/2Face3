const express = require('express');
const { getConfig, saveConfig, getTickets } = require('./store');

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function auth(req, res, next) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return next();
  const provided = req.headers.authorization?.replace('Bearer ', '') || req.query.password;
  if (provided === password) return next();
  res.status(401).send(`
    <h1>Login</h1>
    <form method="get">
      <input name="password" type="password" placeholder="Admin password" autofocus />
      <button>Open dashboard</button>
    </form>
    <p>Tip: set ADMIN_PASSWORD in your host environment variables.</p>
  `);
}

function page(config, tickets, saved = false) {
  const openTickets = Object.values(tickets).filter((ticket) => ticket.status === 'open').length;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Easy Ticket WebBot</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 900px; margin: 40px auto; padding: 0 18px; background: #111827; color: #f9fafb; }
    .card { background: #1f2937; border: 1px solid #374151; border-radius: 14px; padding: 20px; margin: 16px 0; }
    label { display: block; margin: 14px 0 6px; font-weight: 700; }
    input, textarea { width: 100%; box-sizing: border-box; padding: 10px; border-radius: 8px; border: 1px solid #4b5563; background: #111827; color: #f9fafb; }
    textarea { min-height: 90px; }
    button { margin-top: 18px; padding: 12px 18px; border: 0; border-radius: 10px; font-weight: 700; cursor: pointer; }
    code { background: #111827; padding: 2px 6px; border-radius: 6px; }
    .ok { color: #86efac; font-weight: 700; }
    .muted { color: #d1d5db; }
  </style>
</head>
<body>
  <h1>Easy Ticket WebBot</h1>
  <p class="muted">Configure your Discord ticket bot here. Put IDs only, not names.</p>
  ${saved ? '<p class="ok">Saved config.</p>' : ''}
  <div class="card">
    <h2>Status</h2>
    <p>Open tickets tracked: <strong>${openTickets}</strong></p>
    <p>Use <code>/panel</code> in Discord to send the ticket panel after saving.</p>
  </div>
  <form class="card" method="post" action="/save${''}">
    <h2>Discord IDs</h2>
    <label>Staff Role ID</label>
    <input name="staffRoleId" value="${escapeHtml(config.staffRoleId)}" placeholder="123456789012345678" />
    <label>Ticket Category ID</label>
    <input name="ticketCategoryId" value="${escapeHtml(config.ticketCategoryId)}" placeholder="123456789012345678" />
    <label>Logs Channel ID</label>
    <input name="logsChannelId" value="${escapeHtml(config.logsChannelId)}" placeholder="optional" />
    <label>Panel Channel ID</label>
    <input name="panelChannelId" value="${escapeHtml(config.panelChannelId)}" placeholder="optional / for notes" />

    <h2>Panel text</h2>
    <label>Panel Title</label>
    <input name="panelTitle" value="${escapeHtml(config.panelTitle)}" />
    <label>Panel Description</label>
    <textarea name="panelDescription">${escapeHtml(config.panelDescription)}</textarea>
    <label>Ticket Welcome Message</label>
    <textarea name="ticketWelcomeMessage">${escapeHtml(config.ticketWelcomeMessage)}</textarea>
    <p class="muted">Use <code>{user}</code> where you want to mention the user.</p>
    <label>Ticket Channel Prefix</label>
    <input name="ticketNamePrefix" value="${escapeHtml(config.ticketNamePrefix)}" />
    <button type="submit">Save config</button>
  </form>
  <div class="card">
    <h2>How to get IDs</h2>
    <p>Discord → User Settings → Advanced → enable Developer Mode. Then right-click a role, category, or channel and choose Copy ID.</p>
  </div>
</body>
</html>`;
}

function startWebServer() {
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.get('/health', (req, res) => res.send('ok'));
  app.get('/', auth, (req, res) => res.send(page(getConfig(), getTickets(), req.query.saved === '1')));
  app.post('/save', auth, (req, res) => {
    saveConfig({
      staffRoleId: req.body.staffRoleId?.trim() || '',
      ticketCategoryId: req.body.ticketCategoryId?.trim() || '',
      logsChannelId: req.body.logsChannelId?.trim() || '',
      panelChannelId: req.body.panelChannelId?.trim() || '',
      panelTitle: req.body.panelTitle?.trim() || 'Support Tickets',
      panelDescription: req.body.panelDescription?.trim() || 'Click the button below to open a ticket.',
      ticketWelcomeMessage: req.body.ticketWelcomeMessage?.trim() || 'Welcome {user}! Please explain what you need help with. Staff will reply soon.',
      ticketNamePrefix: req.body.ticketNamePrefix?.trim() || 'ticket'
    });
    const password = encodeURIComponent(req.query.password || '');
    res.redirect(password ? `/?saved=1&password=${password}` : '/?saved=1');
  });

  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Web dashboard running on port ${port}.`));
}

module.exports = { startWebServer };
