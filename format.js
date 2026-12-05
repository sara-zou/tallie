// Turns results and stats into display text (Discord markdown). No discord.js or database code here.

const BAR_WIDTH = 12;
const DISTRIBUTION_KEYS = ['1', '2', '3', '4', '5', '6', 'X'];

/** "Wordle #1,993" */
export function formatPuzzle(puzzleNumber) {
  return `Wordle #${puzzleNumber.toLocaleString('en-US')}`;
}

/** "4/6", "X/6", or "3/6 (hard mode)" */
export function formatScore({ solved, score, details }) {
  return `${solved ? score : 'X'}/6${details?.hardMode ? ' (hard mode)' : ''}`;
}

/** Reply text for a submitResult outcome. `who` is how to name the user in the public "recorded" message. */
export function submitMessage({ status, result }, who) {
  if (status === 'unrecognized') {
    return "I couldn't find a Wordle result in that. Paste the full share text from the game.";
  }
  const puzzle = formatPuzzle(result.puzzleNumber);
  if (status === 'future') return `${puzzle} isn't out yet.`;
  if (status === 'duplicate') return `You've already recorded ${puzzle}.`;
  return `${who} recorded **${puzzle}**: ${formatScore(result)}`;
}

/** Reply when there are no results. `name` is null when the user asked about themselves. */
export function noStatsMessage(name) {
  return name
    ? `${name} hasn't recorded any Wordle results yet.`
    : 'No Wordle results yet. Play with /wordle, then /submit.';
}

/** The body of the /stats embed. */
export function formatStats(s) {
  const wins = (n) => `${n} ${n === 1 ? 'win' : 'wins'} in a row`;
  return [
    `**Played** ${s.played} · **Win rate** ${Math.round(s.winRate * 100)}%`,
    `**Current streak** ${s.currentStreak} (${wins(s.currentWinStreak)})`,
    `**Best streak** ${s.maxStreak} (${wins(s.maxWinStreak)})`,
    '',
    '**Guess distribution**',
    formatDistribution(s.distribution),
  ].join('\n');
}

/** Text bars scaled to the most common score, in a code block so they line up. */
export function formatDistribution(distribution) {
  const max = Math.max(...DISTRIBUTION_KEYS.map((key) => distribution[key]));
  const lines = DISTRIBUTION_KEYS.map((key) => {
    const n = distribution[key];
    const bar = n === 0 ? '▏' : '█'.repeat(Math.max(1, Math.round((n / max) * BAR_WIDTH)));
    return `${key} ${bar} ${n}`;
  });
  return '```\n' + lines.join('\n') + '\n```';
}
