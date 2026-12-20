import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import {
  dailyPostMessage,
  dailyPostOffMessage,
  dailyPostSavedMessage,
  formatHour,
  formatLeaderboard,
  formatStats,
  gameNames,
  gamesMessage,
  helpMessage,
  noLeaderboardMessage,
  noStatsMessage,
  invalidTimezoneMessage,
  playMessage,
  settingsMessage,
  submitMessage,
} from './format.js';
import { GAMES, todaysPuzzles } from './games/registry.js';
import { PERIODS } from './leaderboard.js';
import { matchTimezones } from './schedule.js';
import {
  getLeaderboard,
  getSettings,
  getStats,
  previewDailyPost,
  setDailyPost,
  submitResult,
  turnOffDailyPost,
} from './service.js';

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
// Also used by the daily post.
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

// Whether Tallie can post in a channel. Assumes yes if Discord didn't send enough to check.
function canPostIn(channel, client) {
  const permissions = channel.permissionsFor?.(client.user);
  return !permissions || permissions.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]);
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
  {
    data: new SlashCommandBuilder()
      .setName('settings')
      .setDescription("Set up Tallie for this server (needs Manage Server)")
      .setContexts(InteractionContextType.Guild)
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild) // server admins can change who sees it
      .addSubcommand((sub) =>
        sub
          .setName('daily')
          .setDescription("Post today's puzzles in a channel every day")
          .addChannelOption((option) =>
            option
              .setName('channel')
              .setDescription('Where to post')
              .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
              .setRequired(true),
          )
          .addIntegerOption((option) =>
            option
              .setName('hour')
              .setDescription('What time to post (default: 9:00, or the hour you set before)')
              .addChoices(...Array.from({ length: 24 }, (_, hour) => ({ name: formatHour(hour), value: hour }))),
          )
          .addStringOption((option) =>
            option
              .setName('timezone')
              .setDescription('Your timezone, e.g. America/New_York (default: UTC, or the one you set before)')
              .setAutocomplete(true),
          ),
      )
      .addSubcommand((sub) => sub.setName('daily-off').setDescription('Stop the daily post'))
      .addSubcommand((sub) => sub.setName('daily-preview').setDescription('See what the daily post looks like right now (only you see it)'))
      .addSubcommand((sub) => sub.setName('show').setDescription("Show this server's settings")),
    async execute(interaction) {
      const { options, guildId } = interaction;
      const subcommand = options.getSubcommand();
      if (subcommand === 'show') return replyPrivate(interaction, settingsMessage(getSettings(guildId)));
      if (subcommand === 'daily-preview') {
        const { date, puzzles } = previewDailyPost(guildId);
        return interaction.reply({
          content: dailyPostMessage(date, puzzles),
          components: playButtons(puzzles.map(({ game }) => game)),
          flags: MessageFlags.Ephemeral,
        });
      }
      if (subcommand === 'daily-off') {
        turnOffDailyPost(guildId);
        return replyPrivate(interaction, dailyPostOffMessage());
      }

      const channel = options.getChannel('channel', true);
      const outcome = setDailyPost(guildId, {
        channelId: channel.id,
        hour: options.getInteger('hour'),
        timezone: options.getString('timezone'),
      });
      if (outcome.status === 'invalid-timezone') return replyPrivate(interaction, invalidTimezoneMessage(outcome.timezone));
      await replyPrivate(interaction, dailyPostSavedMessage(outcome, canPostIn(channel, interaction.client)));
    },
    // Suggestions for the timezone option as the user types.
    async autocomplete(interaction) {
      const matches = matchTimezones(interaction.options.getFocused());
      await interaction.respond(matches.map((tz) => ({ name: tz, value: tz })));
    },
  },
];
