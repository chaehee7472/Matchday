import { LIMITS } from '../constants/limits'
import type { Rating, RecordTemplate, WatchType } from '../types'

export const RECORD_FORM_DRAFT_KEY = 'matchday:draftForm'

export interface RecordFormValues {
  watchType: WatchType | ''
  title: string
  rating: Rating | 0
  content: string
  keywords: string[]
  keywordInput: string
  template: RecordTemplate | null
  photoIds: string[]
  /** 단관·펍일 때 고른 가게 id (선택) */
  venueId?: string
}

export interface RecordFormDraft {
  matchKey: string
  values: RecordFormValues
  savedAt: string
}

type PersistedRecordFormValues = Omit<RecordFormValues, 'photoIds'> & {
  photoIds?: string[]
}

function isRecordTemplate(value: unknown): value is RecordTemplate {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const template = value as Record<string, unknown>
  return (
    (template.oneLiner === undefined ||
      typeof template.oneLiner === 'string') &&
    (template.bestPlayer === undefined ||
      typeof template.bestPlayer === 'string') &&
    (template.worstPlayer === undefined ||
      typeof template.worstPlayer === 'string')
  )
}

function isRecordFormValues(
  value: unknown,
): value is PersistedRecordFormValues {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const values = value as Record<string, unknown>
  const rating = values.rating
  return (
    (values.watchType === '' ||
      values.watchType === 'home' ||
      values.watchType === 'venue') &&
    typeof values.title === 'string' &&
    (rating === 0 ||
      rating === 1 ||
      rating === 2 ||
      rating === 3 ||
      rating === 4 ||
      rating === 5) &&
    typeof values.content === 'string' &&
    Array.isArray(values.keywords) &&
    values.keywords.length <= LIMITS.keywords &&
    values.keywords.every(
      (keyword) =>
        typeof keyword === 'string' &&
        Array.from(keyword).length <= LIMITS.keywordCharacters,
    ) &&
    typeof values.keywordInput === 'string' &&
    (values.venueId === undefined || typeof values.venueId === 'string') &&
    (values.template === null || isRecordTemplate(values.template)) &&
    (values.photoIds === undefined ||
      (Array.isArray(values.photoIds) &&
        values.photoIds.length <= LIMITS.photos &&
        values.photoIds.every((photoId) => typeof photoId === 'string')))
  )
}

export function loadRecordFormDraft(matchKey: string): RecordFormDraft | null {
  try {
    const raw = localStorage.getItem(RECORD_FORM_DRAFT_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return null
    }

    const draft = parsed as Record<string, unknown>
    if (
      draft.matchKey !== matchKey ||
      typeof draft.savedAt !== 'string' ||
      Number.isNaN(Date.parse(draft.savedAt)) ||
      !isRecordFormValues(draft.values)
    ) {
      return null
    }
    return {
      matchKey,
      savedAt: draft.savedAt,
      values: {
        ...draft.values,
        photoIds: draft.values.photoIds ?? [],
      },
    }
  } catch (error) {
    console.error('Failed to load the Matchday form draft.', error)
    return null
  }
}

export function getRecordFormDraftPhotoIds(): string[] {
  try {
    const raw = localStorage.getItem(RECORD_FORM_DRAFT_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return []
    }
    const values = (parsed as Record<string, unknown>).values
    if (!isRecordFormValues(values)) return []
    return values.photoIds ?? []
  } catch (error) {
    console.error('Failed to read Matchday draft photo references.', error)
    return []
  }
}

export function saveRecordFormDraft(
  matchKey: string,
  values: RecordFormValues,
): boolean {
  try {
    const draft: RecordFormDraft = {
      matchKey,
      values,
      savedAt: new Date().toISOString(),
    }
    localStorage.setItem(RECORD_FORM_DRAFT_KEY, JSON.stringify(draft))
    return true
  } catch (error) {
    console.error('Failed to save the Matchday form draft.', error)
    return false
  }
}

export function clearRecordFormDraft(matchKey?: string): boolean {
  try {
    if (matchKey) {
      const raw = localStorage.getItem(RECORD_FORM_DRAFT_KEY)
      if (raw) {
        const draft: unknown = JSON.parse(raw)
        if (
          typeof draft === 'object' &&
          draft !== null &&
          !Array.isArray(draft) &&
          (draft as Record<string, unknown>).matchKey !== matchKey
        ) {
          return true
        }
      }
    }
    localStorage.removeItem(RECORD_FORM_DRAFT_KEY)
    return true
  } catch (error) {
    console.error('Failed to clear the Matchday form draft.', error)
    return false
  }
}
