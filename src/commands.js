import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import {
  formatLeaderboard,
  formatStats,
  gameNames,
  gamesMessage,
  helpMessage,
  noLeaderboardMessage,
  noStatsMessage,
  playMessage,
  submitMessage,
} from './format.js';
import { GAMES, todaysPuzzles } from './games/registry.js';
import { PERIODS } from './leaderboard.js';
import { getLeaderboard, getStats, submitResult } from './service.js';

const replyPrivate = (interaction, content) => interaction.reply({ content, flags: MessageFlags.Ephemeral });
// Public messages name users without pinging them.
const replyPublic = (interaction, content) => interaction.reply({ content, allowedMentions: { parse: [] } });

// Who a command is about: the `user` option if given, otherwise whoever ran it.
// name is their display name in this server, if they have one.
function targetUser(interaction) {
  const user = interaction.options.getUser('user') ?? interaction.user;
  const self = user.id === interaction.user.id;
  const member = interaction.options.getMember('user') ?? (self ? interaction.member : null);
  return { user, self, name: member?.displayName ?? user.displayName };
}

// Display names for user IDs in this server. Fetching specific members doesn't need the Server Members intent.
// Anyone who has left the server falls back to a mention, which shows their name without pinging in an embed.
async function displayNames(guild, ids) {
  const members = await guild.members.fetch({ user: ids }).catch(() => new Map());
  return new Map(ids.map((id) => [id, members.get(id)?.displayName ?? `<@${id}>`]));
}

// "Play X" link buttons to each game's official site. Discord allows 5 buttons per row.
function playButtons(games) {
  const rows = [];
  for (let i = 0; i < games.length; i += 5) {
    const buttons = games
      .slice(i, i + 5)
      .map((game) => new ButtonBuilder().setLabel(`Play ${game.name}`).setStyle(ButtonStyle.Link).setURL(game.url));
    rows.push(new ActionRowBuilder().addComponents(buttons));
  }
  return rows;
}

const gameChoices = GAMES.map((game) => ({ name: game.name, value: game.id }));

// A link command for one game, e.g. /wordle. One per game in the registry.
function linkCommand(game) {
  return {
    data: new SlashCommandBuilder().setName(game.id).setDescription(`Get a link to today's ${game.name}`),
    async execute(interaction) {
      await interaction.reply({ content: playMessage(game), components: playButtons([game]) });
    },
  };
}

// Each command: `data` is what Discord registers, `execute` runs when it's used.
export const commands = [
  {
    data: new SlashCommandBuilder().setName('help').setDescription('List what Tallie can do'),
    async execute(interaction) {
      await replyPrivate(interaction, helpMessage(commands.map((c) => c.data))); // built from this list
    },
  },
  {
    data: new SlashCommandBuilder().setName('ping').setDescription('Check that Tallie is online'),
    async execute(interaction) {
      await interaction.reply('pong');
    },
  },
  {
    data: new SlashCommandBuilder().setName('games').setDescription("List today's puzzles with links to play them"),
    async execute(interaction) {
      await interaction.reply({ content: gamesMessage(todaysPuzzles()), components: playButtons(GAMES) });
    },
  },
  ...GAMES.map(linkCommand),
  {
    data: new SlashCommandBuilder()
      .setName('submit')
      .setDescription(`Record your ${gameNames()} result`)
      .setContexts(InteractionContextType.Guild)
      .addStringOption((option) =>
        option.setName('text').setDescription('Paste the share text from the game').setRequired(true),
      ),
    async execute(interaction) {
      const outcome = submitResult(interaction.options.getString('text', true), interaction.user.id, interaction.guildId);
      const content = submitMessage(outcome, `${interaction.user}`);
      const reply = outcome.status === 'recorded' ? replyPublic : replyPrivate; // only successes are public
      await reply(interaction, content);
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('stats')
      .setDescription('Show stats and streaks for a game')
      .setContexts(InteractionContextType.Guild)
      .addStringOption((option) =>
        option
          .setName('game')
          .setDescription('Which game (default: the one you submitted most recently)')
          .addChoices(...gameChoices),
      )
      .addUserOption((option) => option.setName('user').setDescription('Whose stats to show (default: you)')),
    async execute(interaction) {
      const { user, self, name } = targetUser(interaction);
      const { game, stats } = getStats(user.id, interaction.options.getString('game'));
      if (!stats) return replyPrivate(interaction, noStatsMessage(game, self ? null : name));

      const embed = new EmbedBuilder().setTitle(`${game.name} stats for ${name}`).setDescription(formatStats(game, stats));
      await interaction.reply({ embeds: [embed] });
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('leaderboard')
      .setDescription("Show this server's leaderboard")
      .setContexts(InteractionContextType.Guild)
      .addStringOption((option) =>
        option.setName('game').setDescription('Which game (default: all games combined)').addChoices(...gameChoices),
      )
      .addStringOption((option) =>
        option
          .setName('period')
          .setDescription('Which time span (default: this week)')
          .addChoices(...PERIODS.map((period) => ({ name: period.name, value: period.id }))),
      ),
    async execute(interaction) {
      const { options, guildId, user } = interaction;
      const board = getLeaderboard(guildId, user.id, options.getString('game'), options.getString('period'));
      if (!board.top.length) return replyPrivate(interaction, noLeaderboardMessage(board));

      const ids = [...board.top, board.me].filter(Boolean).map((entry) => entry.userId);
      const { title, description, footer } = formatLeaderboard(board, await displayNames(interaction.guild, ids));
      const embed = new EmbedBuilder().setTitle(title).setDescription(description);
      if (footer) embed.setFooter({ text: footer });
      await interaction.reply({ embeds: [embed] });
    },
  },
];
