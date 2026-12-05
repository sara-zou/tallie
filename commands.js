import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import { formatStats, helpMessage, noStatsMessage, playMessage, submitMessage } from './format.js';
import { GAMES } from './games/registry.js';
import { getStats, submitResult } from './service.js';

const gameNames = GAMES.map((game) => game.name).join(' or ');

// A link command for one game, e.g. /wordle. One per game in the registry.
function linkCommand(game) {
  return {
    data: new SlashCommandBuilder().setName(game.id).setDescription(`Get a link to today's ${game.name}`),
    async execute(interaction) {
      const button = new ButtonBuilder().setLabel(`Play ${game.name}`).setStyle(ButtonStyle.Link).setURL(game.url);
      await interaction.reply({
        content: playMessage(game),
        components: [new ActionRowBuilder().addComponents(button)],
      });
    },
  };
}

// Each command: `data` is what Discord registers, `execute` runs when it's used.
export const commands = [
  {
    data: new SlashCommandBuilder().setName('help').setDescription('List what Tallie can do'),
    async execute(interaction) {
      // Built from this list, so new commands show up here automatically.
      await interaction.reply({
        content: helpMessage(commands.map((c) => c.data)),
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
  ...GAMES.map(linkCommand),
  {
    data: new SlashCommandBuilder()
      .setName('submit')
      .setDescription(`Record your ${gameNames} result`)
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
      .setDescription('Show stats and streaks for a game')
      .setContexts(InteractionContextType.Guild)
      .addStringOption((option) =>
        option
          .setName('game')
          .setDescription('Which game (default: the one you submitted most recently)')
          .addChoices(...GAMES.map((game) => ({ name: game.name, value: game.id }))),
      )
      .addUserOption((option) => option.setName('user').setDescription('Whose stats to show (default: you)')),
    async execute(interaction) {
      const user = interaction.options.getUser('user') ?? interaction.user;
      const member = interaction.options.getMember('user') ?? (user === interaction.user ? interaction.member : null);
      const name = member?.displayName ?? user.displayName;

      const { game, stats } = getStats(user.id, interaction.options.getString('game'));
      if (!stats) {
        const self = user.id === interaction.user.id;
        return interaction.reply({ content: noStatsMessage(game, self ? null : name), flags: MessageFlags.Ephemeral });
      }

      const embed = new EmbedBuilder().setTitle(`${game.name} stats for ${name}`).setDescription(formatStats(game, stats));
      await interaction.reply({ embeds: [embed] });
    },
  },
];
