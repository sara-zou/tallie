import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, SlashCommandBuilder } from 'discord.js';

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
        content: "Here's today's Wordle.\n-# Tallie is not affiliated with The New York Times.",
        components: [new ActionRowBuilder().addComponents(button)],
      });
    },
  },
];
