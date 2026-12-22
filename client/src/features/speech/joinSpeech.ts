/**
 * One text out of everything recognised so far, finished phrases and the one being spoken.
 * Chrome on Android sends each phrase again with more words as a new result instead of updating the
 * last one ("buy", "buy milk"); with `cumulative` such a repeat replaces the shorter version.
 */
export function joinSpeech(parts: string[], cumulative: boolean): string {
  const phrases: string[] = [];
  for (const part of parts) {
    const phrase = part.replace(/\s+/g, ' ').trim();
    if (!phrase) continue;
    const last = phrases.at(-1);
    if (cumulative && last && phrase.toLowerCase().startsWith(last.toLowerCase())) phrases.pop();
    phrases.push(phrase);
  }
  return phrases.join(' ');
}
