// Registers slash commands with Discord.
//   npm run deploy-commands            -> test server only (GUILD_ID), updates instantly
//   npm run deploy-commands -- --global -> every server the bot is in
import { REST, Routes } from 'discord.js';
import { commands } from './commands.js';

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
const global = process.argv.includes('--global');

if (!DISCORD_TOKEN || !CLIENT_ID || (!global && !GUILD_ID)) {
  console.error('Missing DISCORD_TOKEN, CLIENT_ID, or GUILD_ID in .env');
  process.exit(1);
}

const rest = new REST().setToken(DISCORD_TOKEN);
const body = commands.map((c) => c.data.toJSON());
const route = global
  ? Routes.applicationCommands(CLIENT_ID)
  : Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID);

const result = await rest.put(route, { body });
console.log(`Registered ${result.length} command(s) ${global ? 'globally' : `to guild ${GUILD_ID}`}.`);
