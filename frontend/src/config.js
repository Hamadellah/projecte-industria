// Single source of truth for the backend origin. Override with VITE_API_URL / VITE_STORAGE_URL.
export const DEFAULT_API_URL = 'https://projecte-industria.ethiodeploy.xyz/api'

// The old *.ethiodeploy.app domain is dead: ignore env values still pointing at it.
const usable = (value) => (value && !/^https?:\/\/[^/]*ethiodeploy\.app(?=[:/]|$)/i.test(value.trim()) ? value.trim() : '')

export const API_BASE = (usable(import.meta.env.VITE_API_URL) || DEFAULT_API_URL).replace(/\/+$/, '')

// Origin serving /storage files (defaults to the API origin).
export const STORAGE_ORIGIN = (usable(import.meta.env.VITE_STORAGE_URL) || API_BASE)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '')
