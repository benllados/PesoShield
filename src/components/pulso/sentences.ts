/** Short forms whose full stop does not end a sentence. Initials ("S.A.", "U.S.", "EE.UU.") are told by their shape. */
const SHORT = new Set('ee uu art arts aprox cap cia dr dra ed ej etc fig gral inc ing ltd max min mr mrs ms nro num núm pág págs prof sr sra sres st vs vol'.split(' '))
const INITIALS = /^(?:(?:\p{L}\.)+|(?:\p{Lu}{2}\.){2,})$/u

export function splitSentences(text: string): string[] {
  const sentences: string[] = []
  let start = 0
  // A stop, then a space, then something that can open a sentence. "1.000" and "exa.ai" never match.
  for (const match of text.matchAll(/([.!?…]+["'»”’)\]]*)\s+(?=["'«“‘(\[]*[\p{Lu}\d¿¡])/gu)) {
    const before = text.slice(start, match.index + match[1].length)
    const word = before.split(/\s/).at(-1)!.replace(/^[("'«“‘\[]+/, '')
    // "No. 5" is a number. "Dice que no. 5 bancos…" is rare enough.
    const numbered = /^no\.$/i.test(word) && /\d/.test(text[match.index + match[0].length])
    if (match[1] === '.' && (numbered || INITIALS.test(word) || SHORT.has(word.slice(0, -1).toLowerCase()))) continue
    sentences.push(before.trim())
    start = match.index + match[0].length
  }
  const rest = text.slice(start).trim()
  return rest ? [...sentences, rest] : sentences
}

/** Dense answers, two sentences at a time. With `lead`, the first one stands alone. */
export function paragraphs(text: string, lead = false): string[] {
  const sentences = splitSentences(text)
  const result = lead ? sentences.splice(0, 1) : []
  while (sentences.length) result.push(sentences.splice(0, 2).join(' '))
  return result
}
