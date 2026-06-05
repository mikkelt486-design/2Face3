require('dotenv').config();
const { makeClient, registerCommands, setupDiscordEvents } = require('./discordBot');
const { startWebServer } = require('./web');

async function main() {
  startWebServer();

  if (!process.env.DISCORD_TOKEN) {
    console.warn('DISCORD_TOKEN is missing. Web dashboard is running, but Discord bot is offline.');
    return;
  }

  await registerCommands().catch((error) => console.error('Failed to register commands:', error));
  const client = makeClient();
  setupDiscordEvents(client);
  await client.login(process.env.DISCORD_TOKEN);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
