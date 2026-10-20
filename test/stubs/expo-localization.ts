export function getLocales() {
  return [{ languageCode: 'en', regionCode: 'US', languageTag: 'en-US' }];
}

export function getCalendars() {
  return [{ calendar: 'gregory', uses24hourClock: false, firstWeekday: 1, timeZone: 'UTC' }];
}
