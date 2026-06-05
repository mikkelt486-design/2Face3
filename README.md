# Easy Ticket WebBot

A simple Discord ticket bot with a small web dashboard. No Python needed.

## What it does

- Runs with Node.js on a website host like Render, Railway, Replit, or Glitch.
- Has a web dashboard for easy config.
- Sends a Discord ticket panel with `/panel`.
- Users click **Open Ticket**.
- Staff can **Claim** and **Close** tickets.
- Ticket opens in a private category.
- Optional log channel support.

## Important security note

Never put your Discord bot token in `config.json` or inside public code. Use environment variables only.

The uploaded original project had a token inside `config.json`; regenerate that token in the Discord Developer Portal before using any bot.

## Setup

1. Upload this project to a Node.js host.
2. Set these environment variables:

```env
DISCORD_TOKEN=your_bot_token
CLIENT_ID=your_application_client_id
GUILD_ID=your_server_id
ADMIN_PASSWORD=a_password_for_the_web_dashboard
PORT=3000
```

3. Start command:

```bash
npm install
npm start
```

4. Open the website dashboard.
5. Enter your Discord IDs:
   - Staff Role ID
   - Ticket Category ID
   - Logs Channel ID, optional
6. In Discord, run:

```text
/panel
```

## Bot permissions

Invite the bot with these permissions:

- Manage Channels
- Manage Roles, only if your host/setup needs role handling later
- Send Messages
- View Channels
- Read Message History
- Use Slash Commands

The bot role must be higher than roles/channels it needs to manage.

## How to copy Discord IDs

Discord → User Settings → Advanced → enable Developer Mode.
Then right-click a role, category, or channel and choose **Copy ID**.

## File structure

```text
src/index.js       starts web server and Discord bot
src/discordBot.js  Discord commands/buttons/ticket logic
src/web.js         web dashboard
src/store.js       JSON config/ticket storage
data/config.json   editable bot config
data/tickets.json  ticket database
```
