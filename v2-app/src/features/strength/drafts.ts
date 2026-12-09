import { purgeStrength, get, put, remove } from './storage'
const prefix = 'health-os-strength-draft/'
export const draftKey = (owner: string, session: string) => prefix + owner + '/' + session
export function clearForeignDrafts(owner?: string) {
  void purgeStrength(owner).catch(() => {})
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith(prefix) && (!owner || !key.startsWith(prefix + owner + '/')))
      sessionStorage.removeItem(key)
  }
}
export async function stash(form: HTMLFormElement, key: string) {
  const values = Object.fromEntries(new FormData(form))
  sessionStorage.setItem(key, JSON.stringify(values))
  await put(key.slice(prefix.length), values)
}
export async function restore(form: HTMLFormElement, key: string) {
  const raw = sessionStorage.getItem(key)
  const values = raw ? JSON.parse(raw) : await get<Record<string, string>>(key.slice(prefix.length))
  if (!values || !form.isConnected || (!raw && sessionStorage.getItem(key))) return
  for (const [name, value] of Object.entries(values)) {
    const input = form.elements.namedItem(name)
    if (
      (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) &&
      typeof value === 'string'
    )
      input.value = value
  }
}

export async function clearDraft(key: string) {
  sessionStorage.removeItem(key)
  await remove(key.slice(prefix.length))
}
