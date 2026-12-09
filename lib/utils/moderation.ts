/**
 * A deliberately small, conservative filter for personal notes. It masks
 * strong profanity and redacts anything that looks like an email address or a
 * phone number, because notes are private data about other people.
 *
 * It is not a moderation system: a human can still flag or remove a note.
 */

const PROFANITY = [
  "fuck",
  "fucking",
  "motherfucker",
  "shit",
  "bullshit",
  "bitch",
  "bastard",
  "asshole",
  "dick",
  "cunt",
  "whore",
  "slut",
  "nigga",
  "faggot",
];

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/g;

function maskWord(word: string): string {
  return word[0] + "*".repeat(Math.max(1, word.length - 1));
}

export function cleanNote(raw: string): { text: string; flagged: boolean } {
  let text = raw.trim();
  let flagged = false;

  for (const word of PROFANITY) {
    const pattern = new RegExp(`\\b${word}\\b`, "gi");
    if (text.match(pattern)) {
      flagged = true;
      text = text.replace(pattern, (match) => maskWord(match));
    }
  }

  if (text.match(EMAIL)) {
    flagged = true;
    text = text.replace(EMAIL, "[email removed]");
  }
  if (text.match(PHONE)) {
    flagged = true;
    text = text.replace(PHONE, "[number removed]");
  }

  return { text, flagged };
}
