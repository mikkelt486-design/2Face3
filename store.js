const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', 'data');
const configPath = path.join(dataDir, 'config.json');
const ticketsPath = path.join(dataDir, 'tickets.json');

function ensureFiles() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(configPath)) fs.writeFileSync(configPath, JSON.stringify(defaultConfig(), null, 2));
  if (!fs.existsSync(ticketsPath)) fs.writeFileSync(ticketsPath, '{}');
}

function defaultConfig() {
  return {
    staffRoleId: '',
    ticketCategoryId: '',
    logsChannelId: '',
    panelChannelId: '',
    panelTitle: 'Support Tickets',
    panelDescription: 'Click the button below to open a ticket.',
    ticketWelcomeMessage: 'Welcome {user}! Please explain what you need help with. Staff will reply soon.',
    ticketNamePrefix: 'ticket'
  };
}

function readJson(filePath, fallback) {
  ensureFiles();
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, value) {
  ensureFiles();
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2));
}

function getConfig() {
  return { ...defaultConfig(), ...readJson(configPath, defaultConfig()) };
}

function saveConfig(config) {
  writeJson(configPath, { ...defaultConfig(), ...config });
}

function getTickets() {
  return readJson(ticketsPath, {});
}

function saveTickets(tickets) {
  writeJson(ticketsPath, tickets);
}

module.exports = { getConfig, saveConfig, getTickets, saveTickets };
