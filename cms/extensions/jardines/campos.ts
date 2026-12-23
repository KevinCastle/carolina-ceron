/** Lee un número de un campo; si viene vacío o raro deja el valor anterior. Devuelve si cambió algo. */
export function setNum(target: object, key: string, e: Event, opts: { min?: number; nullable?: boolean; borrable?: boolean; por?: number } = {}): boolean {
  const obj = target as Record<string, unknown>
  const input = e.target as HTMLInputElement
  const raw = input.value.trim()
  const v = parseFloat(raw.replace(',', '.'))
  if (!raw && opts.borrable) delete obj[key]
  else if (!raw && opts.nullable) obj[key] = null
  else if (!isNaN(v)) obj[key] = Math.max(opts.min ?? 0, v) / (opts.por ?? 1)
  else {
    input.value = obj[key] == null ? '' : String((obj[key] as number) * (opts.por ?? 1))
    return false
  }
  return true
}
