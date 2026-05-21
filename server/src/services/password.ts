import bcrypt from 'bcrypt'

const DEFAULT_COST = 12

function saltRounds(): number {
  const raw = process.env.BCRYPT_COST
  if (raw === undefined) return DEFAULT_COST
  const n = Number.parseInt(raw, 10)
  return Number.isFinite(n) && n >= 10 ? n : DEFAULT_COST
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, saltRounds())
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash)
}
