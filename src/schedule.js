// Timezones and the daily post schedule, per server. No discord.js or database code here.

// Intl's list leaves out plain UTC, which is the default, so it goes first.
const TIMEZONES = ['UTC', ...Intl.supportedValuesOf('timeZone').filter((tz) => tz !== 'UTC')];

/** The canonical IANA name for a timezone ('america/new_york' -> 'America/New_York'), or null if it isn't one. */
export function normalizeTimezone(name) {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: name.trim() }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

/** Timezone names containing the query, for autocomplete. Spaces match underscores ("new york"). */
export function matchTimezones(query, limit = 25) {
  const q = query.trim().toLowerCase().replaceAll(' ', '_');
  return TIMEZONES.filter((tz) => tz.toLowerCase().includes(q)).slice(0, limit);
}

// The date and hour on a timezone's clock at `now`.
function localParts(now, timezone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23', // 0-23, never 24 at midnight
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type).value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

/** The date on the timezone's clock at `now`, as 'YYYY-MM-DD'. */
export function localDate(now, timezone) {
  return localParts(now, timezone).date;
}

/** The hour (0-23) on the timezone's clock at `now`. */
export function localHour(now, timezone) {
  return localParts(now, timezone).hour;
}

/**
 * The timezone's current date as a Date at noon UTC on that date. Games number puzzles by UTC date, so passing
 * this to currentPuzzleNumber gives the puzzle for the timezone's day.
 */
export function localDay(now, timezone) {
  return new Date(`${localDate(now, timezone)}T12:00:00Z`);
}

/**
 * Whether a server's daily post should go out now: it's on, the post hour has come on the server's clock,
 * and today (on that clock) hasn't been posted yet. Posting late after downtime still counts, the same day.
 * force: skip the hour and already-posted checks (DAILY_POST_TEST).
 */
export function isDailyPostDue({ dailyChannelId, dailyHour, timezone, lastPostedDate }, now, { force = false } = {}) {
  if (!dailyChannelId) return false;
  if (force) return true;
  const { date, hour } = localParts(now, timezone);
  return hour >= dailyHour && lastPostedDate !== date;
}
