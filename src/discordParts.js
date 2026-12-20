// Discord pieces shared by the slash commands and the daily post. Discord wiring only, like commands.js.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

// Display names for user IDs in this server. Fetching specific members doesn't need the Server Members intent.
// Anyone who has left the server falls back to a mention, which shows their name without pinging in an embed.
export async function displayNames(guild, ids) {
  if (!ids.length) return new Map(); // fetching no IDs would ask for every member
  const members = await guild.members.fetch({ user: ids }).catch(() => new Map());
  return new Map(ids.map((id) => [id, members.get(id)?.displayName ?? `<@${id}>`]));
}

// "Play X" link buttons to each game's official site. Discord allows 5 buttons per row.
export function playButtons(games) {
  const rows = [];
  for (let i = 0; i < games.length; i += 5) {
    const buttons = games
      .slice(i, i + 5)
      .map((game) => new ButtonBuilder().setLabel(`Play ${game.name}`).setStyle(ButtonStyle.Link).setURL(game.url));
    rows.push(new ActionRowBuilder().addComponents(buttons));
  }
  return rows;
}
