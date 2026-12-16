/** Checks a question before anything is stored or sent. Pure, so the form can use it too. */
import { QUESTION_MAX, QUESTION_MIN, type ResearchRequest } from './contract.ts'

/** One clean line: same characters however they were typed, nothing invisible. */
export function cleanQuestion(text: unknown): string {
  if (typeof text !== 'string') return ''
  return text
    // A huge paste is refused for its length anyway, so don't work through all of it.
    .slice(0, 4000)
    .normalize('NFKC')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/[\p{Cf}\p{Co}\p{Cs}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/
/** 20-12345678-9, 20-12.345.678-9 and the same with spaces. */
const CUIT = /(?<!\d)(?:20|23|24|25|26|27|30|33|34)[-\s.](?:\d{8}|\d{2}\.\d{3}\.\d{3})[-\s.]\d(?!\d)/
/** The other countries' personal numbers: CPF (Brazil), RUT (Chile), CURP (Mexico). */
const OTHER_IDS = [
  /(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/,
  /(?<!\d)\d{1,2}\.\d{3}\.\d{3}-[\dk](?![\da-z])/i,
  /\b[a-z]{4}\d{6}[hm][a-z]{5}[a-z0-9]\d\b/i,
  // RUT without dots, and a person's RFC (Mexico)
  /(?<![\d.,/-])\d{7,8}-[\dk](?![\da-z-])/i,
  /\b[a-zñ&]{4}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?=[a-z\d]*[a-z])[a-z\d]{3}\b/i,
]
/** Numbers that only mean a person once they are named. */
const LABELLED = /\b(?:dni|documento|cuit|cuil|c[eé]dula|cpf|rut|curp|cbu|cvu)\b\D{0,12}\d[\d.\s-]{5,}\d/i
const LABELLED_PHONE = /\b(?:tel[eé]fono|tel|cel|celular|m[oó]vil|whats?app|wsp|phone|mobile|call)\b\D{0,12}\d[\d.\s()-]{5,}\d/i
/** "2024-2025" next to a label is a period, not somebody's number. */
const YEARS = /(?<![\d.,-])(?:19|20)\d{2}(?:\s?[-/]\s?(?:19|20)?\d{2})?(?![\d.,-])/g
/** +54 9 11 5555-4444, (011) 4555-4444, 11 5555-4444, 2317 42-1234. */
const PHONES = [
  /\+\d{1,3}[\s-]?\(?\d{1,4}\)?(?:[\s-]?\d{2,5}){2,4}(?!\d)/,
  /(?<![\d.,/-])(?:\(0?\d{2,4}\)|0\d{2,4}|\d{2,3})[\s-]?\d{3,5}[\s-](\d{4})(?![\d.,/-])/,
  /(?<![\d.,/-])[23]\d{3}[\s-]\d{2}-(\d{4})(?![\d.,/-])/,
]
const YEAR = /^(?:19|20)\d{2}$/

/** 20-12345678-9 written without dashes: the last digit must add up, so plain amounts pass. */
function isCuit(digits: string): boolean {
  if (!/^(?:20|23|24|25|26|27|30|33|34)\d{9}$/.test(digits)) return false
  const sum = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((total, weight, at) => total + weight * Number(digits[at]), 0)
  return (11 - (sum % 11)) % 11 === Number(digits[10])
}

/** Long digit runs: a card (13 to 19), a CBU or CVU (22), or a phone or CUIT without separators. */
function hasLongNumber(text: string): boolean {
  for (const [run] of text.matchAll(/(?<![\d.,])\d(?:[ -]?\d)+(?![\d]|[.,]\d)/g)) {
    const groups = run.split(/[ -]/)
    const digits = groups.join('')
    // "2024 2025 2026 2027" and "1 000 000 000 000" are not cards.
    if (groups.length > 1 && groups.every((group) => YEAR.test(group))) continue
    if (groups.length > 1 && /^\d{1,3}$/.test(groups[0]) && groups.slice(1).every((group) => group.length === 3)) continue
    if (digits.length >= 13 && digits.length <= 22 && !/0{6}$/.test(digits)) return true
    if (groups.length === 1 && (isCuit(digits) || (/^\d{10,12}$/.test(digits) && !/000$/.test(digits)))) return true
  }
  return false
}

function looksPersonal(text: string): boolean {
  if ([EMAIL, CUIT, ...OTHER_IDS].some((pattern) => pattern.test(text))) return true
  const undated = text.replace(YEARS, ' ')
  if (LABELLED.test(undated) || LABELLED_PHONE.test(undated)) return true
  if (hasLongNumber(text)) return true
  return PHONES.some((pattern) => {
    const match = pattern.exec(text)
    // A number that ends in a year is a law or a date, not a phone.
    return match !== null && !(match[1] && YEAR.test(match[1]))
  })
}

/** Null when the question can be sent. Expects the text `cleanQuestion` returned. */
export function questionProblem(question: string): 'invalid' | 'personal' | null {
  if (question.length < QUESTION_MIN || question.length > QUESTION_MAX) return 'invalid'
  if ((question.match(/\p{L}/gu)?.length ?? 0) < 6) return 'invalid'
  return looksPersonal(question) ? 'personal' : null
}

/** The same question with other capitals, accents or punctuation shares one answer. */
export function normalizeQuestion(question: string): string {
  return cleanQuestion(question)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}%$]+/gu, ' ')
    .trim()
}

/** Everything that makes two answers different. Hashed on the server; never says who asked. */
export function cacheKeyParts(request: ResearchRequest, mode: string, version: string): string {
  return JSON.stringify([version, mode, request.lang, request.depth, request.country, normalizeQuestion(request.question)])
}
