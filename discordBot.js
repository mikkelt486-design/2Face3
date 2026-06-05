const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder
} = require('discord.js');
const { getConfig, getTickets, saveTickets } = require('./store');

function makeClient() {
  return new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages]
  });
}

async function registerCommands() {
  const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
  if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
    console.warn('Slash commands were not registered because DISCORD_TOKEN, CLIENT_ID, or GUILD_ID is missing.');
    return;
  }

  const commands = [
    new SlashCommandBuilder()
      .setName('panel')
      .setDescription('Send the ticket panel to this channel')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    new SlashCommandBuilder()
      .setName('config')
      .setDescription('Show the web config link')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  ].map((command) => command.toJSON());

  const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
  console.log('Slash commands registered.');
}

function ticketPanel(config) {
  const embed = new EmbedBuilder()
    .setTitle(config.panelTitle || 'Support Tickets')
    .setDescription(config.panelDescription || 'Click the button below to open a ticket.');

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_open')
      .setLabel('Open Ticket')
      .setStyle(ButtonStyle.Primary)
  );

  return { embeds: [embed], components: [row] };
}

async function sendLog(guild, content) {
  const config = getConfig();
  if (!config.logsChannelId) return;
  const channel = await guild.channels.fetch(config.logsChannelId).catch(() => null);
  if (channel) await channel.send(content).catch(() => null);
}

async function openTicket(interaction) {
  const config = getConfig();

  if (!config.staffRoleId || !config.ticketCategoryId) {
    await interaction.reply({ content: 'Ticket bot is not configured yet. Set staff role and ticket category in the web dashboard.', ephemeral: true });
    return;
  }

  const tickets = getTickets();
  const existing = Object.values(tickets).find((ticket) => ticket.userId === interaction.user.id && ticket.status === 'open');
  if (existing) {
    await interaction.reply({ content: `You already have an open ticket: <#${existing.channelId}>`, ephemeral: true });
    return;
  }

  const safeName = interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 16) || 'user';
  const channel = await interaction.guild.channels.create({
    name: `${config.ticketNamePrefix || 'ticket'}-${safeName}`,
    type: ChannelType.GuildText,
    parent: config.ticketCategoryId,
    topic: `Ticket for ${interaction.user.tag} (${interaction.user.id})`,
    permissionOverwrites: [
      { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
      { id: config.staffRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages] }
    ]
  });

  tickets[channel.id] = {
    channelId: channel.id,
    userId: interaction.user.id,
    status: 'open',
    claimedBy: null,
    createdAt: new Date().toISOString()
  };
  saveTickets(tickets);

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket_claim').setLabel('Claim').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('ticket_close').setLabel('Close').setStyle(ButtonStyle.Danger)
  );

  const welcome = (config.ticketWelcomeMessage || 'Welcome {user}!').replaceAll('{user}', `<@${interaction.user.id}>`);
  await channel.send({ content: welcome, components: [row] });
  await interaction.reply({ content: `Your ticket was opened: ${channel}`, ephemeral: true });
  await sendLog(interaction.guild, `Opened ticket ${channel} for <@${interaction.user.id}>.`);
}

async function claimTicket(interaction) {
  const config = getConfig();
  if (!interaction.member.roles.cache.has(config.staffRoleId)) {
    await interaction.reply({ content: 'Only staff can claim tickets.', ephemeral: true });
    return;
  }

  const tickets = getTickets();
  const ticket = tickets[interaction.channel.id];
  if (!ticket || ticket.status !== 'open') {
    await interaction.reply({ content: 'This is not an open ticket.', ephemeral: true });
    return;
  }

  ticket.claimedBy = interaction.user.id;
  saveTickets(tickets);
  await interaction.reply({ content: `Ticket claimed by ${interaction.user}.` });
  await sendLog(interaction.guild, `Ticket <#${interaction.channel.id}> claimed by <@${interaction.user.id}>.`);
}

async function closeTicket(interaction) {
  const config = getConfig();
  const tickets = getTickets();
  const ticket = tickets[interaction.channel.id];
  if (!ticket || ticket.status !== 'open') {
    await interaction.reply({ content: 'This is not an open ticket.', ephemeral: true });
    return;
  }

  const isOwner = ticket.userId === interaction.user.id;
  const isStaff = config.staffRoleId && interaction.member.roles.cache.has(config.staffRoleId);
  if (!isOwner && !isStaff) {
    await interaction.reply({ content: 'Only the ticket owner or staff can close this ticket.', ephemeral: true });
    return;
  }

  ticket.status = 'closed';
  ticket.closedBy = interaction.user.id;
  ticket.closedAt = new Date().toISOString();
  saveTickets(tickets);

  await interaction.reply({ content: 'Closing ticket in 5 seconds...' });
  await sendLog(interaction.guild, `Closed ticket #${interaction.channel.name} by <@${interaction.user.id}>. Owner: <@${ticket.userId}>.`);
  setTimeout(() => interaction.channel.delete().catch(() => null), 5000);
}

function setupDiscordEvents(client) {
  client.once('ready', () => {
    console.log(`Logged in as ${client.user.tag}.`);
  });

  client.on('interactionCreate', async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        if (interaction.commandName === 'panel') {
          await interaction.channel.send(ticketPanel(getConfig()));
          await interaction.reply({ content: 'Ticket panel sent.', ephemeral: true });
        }
        if (interaction.commandName === 'config') {
          await interaction.reply({ content: 'Open your web dashboard and edit `data/config.json` values there. Keep your token in environment variables only.', ephemeral: true });
        }
      }

      if (interaction.isButton()) {
        if (interaction.customId === 'ticket_open') await openTicket(interaction);
        if (interaction.customId === 'ticket_claim') await claimTicket(interaction);
        if (interaction.customId === 'ticket_close') await closeTicket(interaction);
      }
    } catch (error) {
      console.error(error);
      const message = { content: 'Something went wrong. Check the website/server logs.', ephemeral: true };
      if (interaction.replied || interaction.deferred) await interaction.followUp(message).catch(() => null);
      else await interaction.reply(message).catch(() => null);
    }
  });
}

module.exports = { makeClient, registerCommands, setupDiscordEvents };
