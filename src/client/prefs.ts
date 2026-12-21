export interface ViewPrefs {
  workspaceId?: string
  sourceFilter?: string
  statusFilter?: 'all' | 'enabled' | 'disabled'
  accessFilter?: 'all' | 'writable' | 'readonly'
  collapsed?: string[]
}

const KEY = 'dsh-locale-skill-center:view-prefs:v1'

export function readPrefs(): ViewPrefs {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (raw === null) return {}
    const value = JSON.parse(raw) as ViewPrefs
    return value !== null && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

export function writePrefs(prefs: ViewPrefs): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    // Private browsing or disabled storage: view preferences are optional.
  }
}
