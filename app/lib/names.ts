const SMALL = new Set(['bin', 'binti', 'van', 'von', 'der', 'den', 'de'])

const lift = (word: string) => {
  let out = ''
  for (const letter of word.toLowerCase()) {
    // After a dash or a dot a new part begins: Al-Farisi, M.Rizky. An apostrophe is part of the
    // word, as in Nur'aini and A'yun, except in O'Neil and D'Angelo.
    const starts = !out || /[-.(/]$/.test(out) || /(^|[-.(/])[OD]['’]$/.test(out)
    out += starts ? letter.toUpperCase() : letter
  }
  return out
}

/**
 * A person's name with tidy spaces and capitals. Only words that are clearly typed in a hurry
 * change: "fauzy" and "SALMAN" do, "McDonald", "AqilaF" and the initials in "DPT" don't.
 * The database does the same (private.tidy_name), and a test holds the two together.
 */
export function tidyName(name: string) {
  const words = name.trim().split(/\s+/)
  // Next to a word in ordinary letters, a short one in capitals was meant that way: AA Gym.
  const shouted = name === name.toUpperCase()
  return words
    .map((word, i) => {
      const low = word.toLowerCase()
      const isLow = word === low
      const isHigh = word === word.toUpperCase()
      if (i && SMALL.has(low) && (isLow || isHigh)) return low
      if (/^(ii|iii|iv)$/.test(low) && i && (isLow || isHigh)) return low.toUpperCase()
      if (isLow) return lift(word)
      if (isHigh) return word.length <= 3 && (!shouted || !/[AEIOUY]/.test(word)) ? word : lift(word)
      // Caps lock was on: fAUZY.
      return /^\p{Ll}\p{Lu}{2,}$/u.test(word) ? lift(word) : word
    })
    .join(' ')
}

const bare = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
/** Whether two names only differ in capitals, spaces or signs. The database asks the same (private.same_name). */
export const sameName = (a: string, b: string) => bare(a) === bare(b)
