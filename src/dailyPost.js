// Sends each server's daily post when it's due. Discord wiring only: the service decides who's due and what to show.
import { displayNames, playButtons } from './discordParts.js';
import { dailyPostMessage, recapUserIds } from './format.js';
import { getDueDailyPosts, markDailyPosted } from './service.js';

const CHECK_EVERY_MS = 60 * 1000;

/**
 * Check for due posts now, then every minute.
 * With DAILY_POST_TEST=1, the first check posts to every server with the daily post on, ignoring the hour and
 * whether it already posted today. Later checks run normally.
 */
export function startDailyPosts(client) {
  const force = process.env.DAILY_POST_TEST === '1';
  if (force) console.log('DAILY_POST_TEST=1: posting to every server with the daily post on, now.');
  check(client, { force });
  setInterval(() => check(client), CHECK_EVERY_MS);
}

async function check(client, { force = false } = {}) {
  let due;
  try {
    due = getDueDailyPosts(new Date(), { force });
  } catch (error) {
    console.error('Daily post check failed:', error);
    return;
  }
  for (const { guildId, channelId, date, puzzles, recap } of due) {
    // Marked before sending: a failure isn't retried every minute, and a slow send can't be sent twice.
    markDailyPosted(guildId, date);
    try {
      const channel = await client.channels.fetch(channelId);
      const names = await displayNames(channel.guild, recapUserIds(recap)); // falls back to mentions on failure
      await channel.send({
        content: dailyPostMessage(date, puzzles, recap, names),
        components: playButtons(puzzles.map(({ game }) => game)),
        allowedMentions: { parse: [] },
      });
    } catch (error) {
      console.error(`Daily post to server ${guildId}, channel ${channelId} failed:`, error.message);
    }
  }
}
