// Timezones for per-server settings. No discord.js or database code here.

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
