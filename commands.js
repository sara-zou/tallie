import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import { formatStats, noStatsMessage, submitMessage } from './format.js';
import { getGame } from './games/registry.js';
import { getStats, submitResult } from './service.js';
import { WORDLE_URL } from './games/wordle.js';

// Each command: `data` is what Discord registers, `execute` runs when it's used.
export const commands = [
  {
    data: new SlashCommandBuilder().setName('help').setDescription('List what Tallie can do'),
    async execute(interaction) {
      // Built from this list, so new commands show up here automatically.
      const lines = commands.map((c) => `**/${c.data.name}**: ${c.data.description}`);
      await interaction.reply({
        content: `Tallie tracks your daily puzzle results.\n\n${lines.join('\n')}`,
        flags: MessageFlags.Ephemeral,
      });
    },
  },
  {
    data: new SlashCommandBuilder().setName('ping').setDescription('Check that Tallie is online'),
    async execute(interaction) {
      await interaction.reply('pong');
    },
  },
  {
    data: new SlashCommandBuilder().setName('wordle').setDescription("Get a link to today's Wordle"),
    async execute(interaction) {
      const button = new ButtonBuilder().setLabel('Play Wordle').setStyle(ButtonStyle.Link).setURL(WORDLE_URL);
      await interaction.reply({
        content:
          "Here's today's Wordle. When you're done, paste your result with /submit.\n" +
          '-# Tallie is not affiliated with The New York Times.',
        components: [new ActionRowBuilder().addComponents(button)],
      });
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('submit')
      .setDescription('Record your Wordle result')
      .setContexts(InteractionContextType.Guild)
      .addStringOption((option) =>
        option.setName('text').setDescription('Paste the share text from the game').setRequired(true),
      ),
    async execute(interaction) {
      const outcome = submitResult(interaction.options.getString('text', true), interaction.user.id, interaction.guildId);
      const content = submitMessage(outcome, `${interaction.user}`);

      if (outcome.status === 'recorded') {
        await interaction.reply({ content, allowedMentions: { parse: [] } }); // public, shows the name without pinging
      } else {
        await interaction.reply({ content, flags: MessageFlags.Ephemeral });
      }
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('stats')
      .setDescription('Show Wordle stats and streaks')
      .setContexts(InteractionContextType.Guild)
      .addUserOption((option) => option.setName('user').setDescription('Whose stats to show (default: you)')),
    async execute(interaction) {
      const user = interaction.options.getUser('user') ?? interaction.user;
      const member = interaction.options.getMember('user') ?? (user === interaction.user ? interaction.member : null);
      const name = member?.displayName ?? user.displayName;

      const game = getGame('wordle');

      const stats = getStats(user.id, game.id);
      if (!stats) {
        const self = user.id === interaction.user.id;
        return interaction.reply({ content: noStatsMessage(game, self ? null : name), flags: MessageFlags.Ephemeral });
      }

      const embed = new EmbedBuilder().setTitle(`${game.name} stats for ${name}`).setDescription(formatStats(game, stats));
      await interaction.reply({ embeds: [embed] });
    },
  },
];
