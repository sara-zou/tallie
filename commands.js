import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import { addResult, getResults } from './db.js';
import { computeStats } from './stats.js';
import { currentPuzzleNumber, parseWordle } from './wordle.js';

const WORDLE_URL = 'https://www.nytimes.com/games/wordle/index.html';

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
      const privately = (content) => interaction.reply({ content, flags: MessageFlags.Ephemeral });

      const result = parseWordle(interaction.options.getString('text', true));
      if (!result) {
        return privately("I couldn't find a Wordle result in that. Paste the full share text from the game.");
      }

      const label = `Wordle #${result.puzzleNumber.toLocaleString('en-US')}`;
      if (result.puzzleNumber > currentPuzzleNumber() + 1) {
        return privately(`${label} isn't out yet.`);
      }

      if (addResult(result, interaction.user.id, interaction.guildId) === 'duplicate') {
        return privately(`You've already recorded ${label}.`);
      }

      const score = `${result.solved ? result.score : 'X'}/6${result.hardMode ? ' (hard mode)' : ''}`;
      await interaction.reply({
        content: `${interaction.user} recorded **${label}**: ${score}`,
        allowedMentions: { parse: [] }, // show the name without pinging
      });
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

      const results = getResults(user.id, 'wordle');
      if (results.length === 0) {
        const message =
          user.id === interaction.user.id
            ? 'No Wordle results yet. Play with /wordle, then /submit.'
            : `${name} hasn't recorded any Wordle results yet.`;
        return interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
      }

      const s = computeStats(results, currentPuzzleNumber());
      const wins = (n) => `${n} ${n === 1 ? 'win' : 'wins'} in a row`;
      const embed = new EmbedBuilder().setTitle(`Wordle stats for ${name}`).setDescription(
        [
          `**Played** ${s.played} · **Win rate** ${Math.round(s.winRate * 100)}%`,
          `**Current streak** ${s.currentStreak} (${wins(s.currentWinStreak)})`,
          `**Best streak** ${s.maxStreak} (${wins(s.maxWinStreak)})`,
          '',
          '**Guess distribution**',
          distributionBars(s.distribution),
        ].join('\n'),
      );
      await interaction.reply({ embeds: [embed] });
    },
  },
];

// Text bars scaled to the most common score, in a code block so they line up.
function distributionBars(distribution) {
  const BAR_WIDTH = 12;
  const max = Math.max(...Object.values(distribution));
  const lines = ['1', '2', '3', '4', '5', '6', 'X'].map((key) => {
    const n = distribution[key];
    const bar = n === 0 ? '▏' : '█'.repeat(Math.max(1, Math.round((n / max) * BAR_WIDTH)));
    return `${key} ${bar} ${n}`;
  });
  return '```\n' + lines.join('\n') + '\n```';
}
