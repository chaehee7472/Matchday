import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type SetStateAction,
} from 'react'
import {
  matchPath,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { VENUES, VENUE_REGIONS } from '../data'
import { getRoundFixturesCached } from '../api/cache'
import { getErrorMessage } from '../api/client'
import MatchSummaryCard from './MatchSummaryCard'
import PagePlaceholder from './PagePlaceholder'
import {
  ConfirmDialog,
  ErrorState,
  LoadingState,
} from './common'
import { LIMITS } from '../constants/limits'
import { CURRENT_SEASON } from '../constants/leagues'
import { ROUTES } from '../constants/routes'
import type {
  CompetitionId,
  Fixture,
  ManualMatchDraft,
  MatchRecord,
  Rating,
  WatchType,
} from '../types'
import {
  clearDraftMatch,
  loadDraftMatch,
  saveDraftMatch,
  toDraftFixture,
} from '../utils/draftMatch'
import { toKstDayjs } from '../utils/date'
import {
  clearRecordFormDraft,
  loadRecordFormDraft,
  saveRecordFormDraft,
  type RecordFormValues,
} from '../utils/recordFormDraft'
import { useRecords } from '../hooks/useRecords'
import { usePhotoUrls } from '../hooks/usePhotoUrls'
import {
  deletePhotos,
  resizeImage,
  savePhoto,
} from '../utils/photoStore'
import { getAutoTags, type NewMatchRecord } from '../utils/records'
import '../pages/NewRecordPage.css'

const COMPETITION_IDS: CompetitionId[] = [
  'EPL',
  'LALIGA',
  'BUNDESLIGA',
  'SERIEA',
  'UCL',
  'UEL',
  'FACUP',
  'EFLCUP',
]
const RATINGS: Rating[] = [1, 2, 3, 4, 5]
const MAX_ORIGINAL_PHOTO_BYTES = 20 * 1024 * 1024
const EMPTY_VALUES: RecordFormValues = {
  watchType: '',
  title: '',
  rating: 0,
  content: '',
  keywords: [],
  keywordInput: '',
  template: null,
  photoIds: [],
}

type FormErrors = Partial<
  Record<'watchType' | 'title' | 'rating', string>
>

type FixtureLoadState =
  | { requestKey: string; status: 'success'; fixture: Fixture }
  | { requestKey: string; status: 'error'; message: string }

interface FormSession {
  matchKey: string
  values: RecordFormValues
  restoredDraft: boolean
}

interface PendingPhoto {
  id: string
  previewUrl: string
}

type ConfirmDialogState =
  | {
      type: 'duplicate'
      record: MatchRecord
      pendingRecord: NewMatchRecord
    }
  | { type: 'template' }
  | {
      type: 'leave'
      destination: { type: 'back' } | { type: 'route'; path: string }
    }

function countCharacters(value: string): number {
  return Array.from(value).length
}

function limitCharacters(value: string, limit: number): string {
  return Array.from(value).slice(0, limit).join('')
}

function normalizeTeamName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

function getMatchKey(fixture: Fixture, source: 'api' | 'manual'): string {
  if (source === 'api') return `event:${fixture.eventId}`
  return [
    'manual',
    fixture.matchDateKst,
    normalizeTeamName(fixture.homeTeam),
    normalizeTeamName(fixture.awayTeam),
  ].join(':')
}

function hasFormContent(values: RecordFormValues): boolean {
  return Boolean(
    values.watchType ||
      values.title.trim() ||
      values.rating ||
      values.content.trim() ||
      values.keywords.length ||
      values.keywordInput.trim() ||
      values.template?.oneLiner?.trim() ||
      values.template?.bestPlayer?.trim() ||
      values.template?.worstPlayer?.trim() ||
      values.photoIds.length,
  )
}

function makeRecord(
  fixture: Fixture,
  source: 'api' | 'manual',
  values: RecordFormValues & { watchType: WatchType; rating: Rating },
  manualRound: number | undefined,
): NewMatchRecord {
  const template = values.template
    ? {
        ...(values.template.oneLiner?.trim()
          ? { oneLiner: values.template.oneLiner.trim() }
          : {}),
        ...(values.template.bestPlayer?.trim()
          ? { bestPlayer: values.template.bestPlayer.trim() }
          : {}),
        ...(values.template.worstPlayer?.trim()
          ? { worstPlayer: values.template.worstPlayer.trim() }
          : {}),
      }
    : undefined

  return {
    competition: fixture.competition,
    source,
    ...(source === 'api' ? { externalEventId: fixture.eventId } : {}),
    season: fixture.season,
    ...(source === 'manual'
      ? manualRound !== undefined
        ? { round: manualRound }
        : {}
      : { round: fixture.round }),
    matchDate: fixture.matchDateKst,
    ...(fixture.kickoffUtc ? { kickoff: fixture.kickoffUtc } : {}),
    homeTeam: fixture.homeTeam.trim(),
    awayTeam: fixture.awayTeam.trim(),
    ...(fixture.homeBadge ? { homeBadge: fixture.homeBadge } : {}),
    ...(fixture.awayBadge ? { awayBadge: fixture.awayBadge } : {}),
    ...(fixture.homeScore !== null ? { homeScore: fixture.homeScore } : {}),
    ...(fixture.awayScore !== null ? { awayScore: fixture.awayScore } : {}),
    watchType: values.watchType,
    title: values.title.trim(),
    rating: values.rating,
    ...(values.content.trim() ? { content: values.content.trim() } : {}),
    keywords: values.keywords.map((keyword) => keyword.trim()).filter(Boolean),
    photoIds: values.photoIds,
    ...(values.watchType === 'venue' && values.venueId
      ? { venueId: values.venueId }
      : {}),
    ...(template && Object.keys(template).length > 0 ? { template } : {}),
  }
}

function validateForm(values: RecordFormValues): FormErrors {
  const errors: FormErrors = {}
  if (!values.watchType) errors.watchType = '관람 유형을 선택해 주세요.'
  if (!values.title.trim()) errors.title = '제목을 입력해 주세요.'
  if (!values.rating) errors.rating = '별점을 선택해 주세요.'
  return errors
}

function recordToFixture(record: MatchRecord): Fixture {
  const todayKst = toKstDayjs(new Date().toISOString()).format('YYYY-MM-DD')
  const hasScore =
    record.homeScore !== undefined && record.awayScore !== undefined
  return {
    eventId: record.externalEventId ?? `record-${record.id}`,
    competition: record.competition,
    season: record.season,
    round: record.round ?? 0,
    homeTeam: record.homeTeam,
    awayTeam: record.awayTeam,
    ...(record.homeBadge ? { homeBadge: record.homeBadge } : {}),
    ...(record.awayBadge ? { awayBadge: record.awayBadge } : {}),
    homeScore: record.homeScore ?? null,
    awayScore: record.awayScore ?? null,
    matchDateKst: record.matchDate,
    ...(record.kickoff ? { kickoffUtc: record.kickoff } : {}),
    ...(record.kickoff
      ? { kickoffTimeKst: toKstDayjs(record.kickoff).format('HH:mm') }
      : {}),
    status:
      record.matchDate > todayKst
        ? 'scheduled'
        : hasScore
          ? 'finished'
          : 'unknown',
  }
}

function recordToFormValues(record: MatchRecord): RecordFormValues {
  return {
    watchType: record.watchType,
    title: record.title,
    rating: record.rating,
    content: record.content ?? '',
    keywords: [...record.keywords],
    keywordInput: '',
    template: record.template ? { ...record.template } : null,
    photoIds: [...record.photoIds],
    ...(record.venueId ? { venueId: record.venueId } : {}),
  }
}

function RecordForm() {
  const [searchParams] = useSearchParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { id = '' } = useParams()
  const { records, addRecord, updateRecord } = useRecords()
  const isEditing = Boolean(
    matchPath({ path: ROUTES.recordEdit, end: true }, pathname),
  )
  const editRecord = isEditing
    ? records.find((record) => record.id === id)
    : undefined
  const [loadState, setLoadState] = useState<FixtureLoadState | null>(null)
  const [retryToken, setRetryToken] = useState(0)
  const [manualDraft] = useState<ManualMatchDraft | null>(() => {
    const draft = loadDraftMatch()
    return draft?.source === 'manual' ? draft : null
  })
  const [formSession, setFormSession] = useState<FormSession | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [draftSaveError, setDraftSaveError] = useState(false)
  const [keywordError, setKeywordError] = useState('')
  const [photoMessage, setPhotoMessage] = useState('')
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([])
  const [confirmDialog, setConfirmDialog] =
    useState<ConfirmDialogState | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const pendingPhotoCountRef = useRef(0)
  const photoLifecycleRef = useRef({
    isMounted: true,
    previewUrls: new Set<string>(),
  })
  const newlyUploadedPhotoIdsRef = useRef(new Set<string>())
  const watchTypeRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const ratingRef = useRef<HTMLButtonElement>(null)
  const savedSuccessfullyRef = useRef(false)

  const isManual = isEditing
    ? editRecord?.source === 'manual'
    : searchParams.get('source') === 'manual'
  const competitionValue = searchParams.get('competition')
  const competition =
    editRecord?.competition ??
    COMPETITION_IDS.find((competitionId) => competitionId === competitionValue)
  const season = editRecord?.season ?? searchParams.get('season') ?? CURRENT_SEASON
  const roundValue = searchParams.get('round')
  const round = isEditing
    ? editRecord?.round ?? Number.NaN
    : roundValue
      ? Number(roundValue)
      : Number.NaN
  const eventId = editRecord?.externalEventId ?? searchParams.get('eventId')
  const requestKey = [
    competition ?? '',
    season,
    String(round),
    eventId ?? '',
  ].join('|')

  useEffect(() => {
    let active = true

    if (
      pathname !== ROUTES.newRecord ||
      isManual ||
      !competition ||
      !eventId ||
      !season ||
      !Number.isInteger(round) ||
      round < 1
    ) {
      return () => {
        active = false
      }
    }

    getRoundFixturesCached(competition, round, season)
      .then(({ fixtures }) => {
        if (!active) return
        const selectedFixture = fixtures.find(
          (item) => item.eventId === eventId,
        )
        if (!selectedFixture) {
          setLoadState({
            requestKey,
            status: 'error',
            message:
              '선택한 경기를 찾을 수 없어요. 경기 목록에서 다시 선택해 주세요.',
          })
          return
        }

        if (!saveDraftMatch({ source: 'api', fixture: selectedFixture })) {
          setLoadState({
            requestKey,
            status: 'error',
            message: '작성 중인 경기 정보를 저장하지 못했어요.',
          })
          return
        }
        setLoadState({
          requestKey,
          status: 'success',
          fixture: selectedFixture,
        })
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadState({
            requestKey,
            status: 'error',
            message: getErrorMessage(error),
          })
        }
      })

    return () => {
      active = false
    }
  }, [
    competition,
    eventId,
    isManual,
    pathname,
    requestKey,
    retryToken,
    round,
    season,
  ])

  const currentLoadState =
    loadState?.requestKey === requestKey ? loadState : null
  const fixture = editRecord
    ? recordToFixture(editRecord)
    : isManual
      ? manualDraft
        ? toDraftFixture(manualDraft)
        : null
      : currentLoadState?.status === 'success'
        ? currentLoadState.fixture
        : null
  const source: 'api' | 'manual' =
    editRecord?.source ?? (isManual ? 'manual' : 'api')
  const matchKey = fixture
    ? isEditing && editRecord
      ? `edit:${editRecord.id}`
      : getMatchKey(fixture, source)
    : ''
  const savedFormDraft = useMemo(
    () =>
      !isEditing && matchKey ? loadRecordFormDraft(matchKey) : null,
    [isEditing, matchKey],
  )
  const initialValues = useMemo(
    () =>
      editRecord
        ? recordToFormValues(editRecord)
        : savedFormDraft?.values ?? EMPTY_VALUES,
    [editRecord, savedFormDraft],
  )
  const currentFormSession =
    formSession?.matchKey === matchKey ? formSession : null
  const values = currentFormSession?.values ?? initialValues
  const photoUrls = usePhotoUrls(values.photoIds)
  const restoredDraft = isEditing
    ? false
    : currentFormSession
      ? currentFormSession.restoredDraft
      : Boolean(savedFormDraft && hasFormContent(savedFormDraft.values))
  const templateOpen = Boolean(values.template)
  const valuesRef = useRef(values)
  useLayoutEffect(() => {
    valuesRef.current = values
  }, [values])
  const autoTags = useMemo(
    () =>
      fixture
        ? getAutoTags({
            round: source === 'manual'
              ? isEditing
                ? editRecord?.round
                : manualDraft?.round
              : fixture.round,
            homeTeam: fixture.homeTeam,
            awayTeam: fixture.awayTeam,
            kickoff: fixture.kickoffUtc,
            watchType: values.watchType || undefined,
          })
        : [],
    [
      editRecord?.round,
      fixture,
      isEditing,
      manualDraft?.round,
      source,
      values.watchType,
    ],
  )
  const errors = validateForm(values)
  const missingFields = [
    errors.watchType ? '관람 유형' : '',
    errors.title ? '제목' : '',
    errors.rating ? '별점' : '',
  ].filter(Boolean)

  useEffect(() => {
    const lifecycle = photoLifecycleRef.current
    lifecycle.isMounted = true
    return () => {
      lifecycle.isMounted = false
      lifecycle.previewUrls.forEach((url) => URL.revokeObjectURL(url))
      lifecycle.previewUrls.clear()
    }
  }, [])

  function setValues(action: SetStateAction<RecordFormValues>) {
    setFormSession((current) => {
      const activeSession =
        current?.matchKey === matchKey ? current : undefined
      const currentValues =
        activeSession?.values ?? initialValues
      const nextValues =
        typeof action === 'function' ? action(currentValues) : action
      return {
        matchKey,
        values: nextValues,
        restoredDraft:
          activeSession?.restoredDraft ??
          Boolean(savedFormDraft && hasFormContent(savedFormDraft.values)),
      }
    })
  }

  useEffect(() => {
    if (!matchKey || isEditing) return
    const timer = window.setTimeout(() => {
      if (!hasFormContent(values)) {
        clearRecordFormDraft(matchKey)
        setDraftSaveError(false)
        return
      }
      setDraftSaveError(!saveRecordFormDraft(matchKey, values))
    }, 500)
    return () => window.clearTimeout(timer)
  }, [isEditing, matchKey, values])

  useEffect(() => {
    if (!matchKey || isEditing) return
    return () => {
      const currentValues = valuesRef.current
      if (!savedSuccessfullyRef.current && hasFormContent(currentValues)) {
        saveRecordFormDraft(matchKey, currentValues)
      }
    }
  }, [isEditing, matchKey])

  useEffect(() => {
    if (!isEditing || !id) return
    const newPhotoIds = newlyUploadedPhotoIdsRef.current
    return () => {
      if (savedSuccessfullyRef.current) return
      void deletePhotos([...newPhotoIds]).catch((error: unknown) => {
        console.error('Failed to remove photos from an abandoned record edit.', error)
      })
    }
  }, [id, isEditing, matchKey])

  useEffect(() => {
    function handleBackNavigation(event: Event) {
      const hasUnsavedChanges = isEditing
        ? pendingPhotoCountRef.current > 0 ||
          JSON.stringify(valuesRef.current) !== JSON.stringify(initialValues)
        : hasFormContent(valuesRef.current)
      if (isEditing && editRecord) {
        event.preventDefault()
        if (hasUnsavedChanges) {
          setConfirmDialog({
            type: 'leave',
            destination: { type: 'back' },
          })
        } else {
          navigate(
            ROUTES.recordDetail.replace(':id', editRecord.id),
            { replace: true },
          )
        }
      } else if (hasUnsavedChanges) {
        event.preventDefault()
        setConfirmDialog({
          type: 'leave',
          destination: { type: 'back' },
        })
      }
    }
    window.addEventListener('matchday:back-navigation', handleBackNavigation)
    return () =>
      window.removeEventListener(
        'matchday:back-navigation',
        handleBackNavigation,
      )
  }, [editRecord, initialValues, isEditing, navigate])

  function retry() {
    setLoadState(null)
    setRetryToken((token) => token + 1)
  }

  function navigateWithDraftNotice(path: string) {
    if (hasFormContent(valuesRef.current)) {
      setConfirmDialog({
        type: 'leave',
        destination: { type: 'route', path },
      })
      return
    }
    navigate(path)
  }

  function pickAnotherMatch() {
    navigateWithDraftNotice(ROUTES.matches)
  }

  function editManualMatch() {
    if (!manualDraft) return
    const query = new URLSearchParams({
      competition: manualDraft.competition,
    })
    if (manualDraft.round !== undefined) {
      query.set('round', String(manualDraft.round))
    }
    navigateWithDraftNotice(`${ROUTES.manualMatch}?${query.toString()}`)
  }

  function updateValue<K extends keyof RecordFormValues>(
    key: K,
    value: RecordFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }))
    setSaveError(false)
  }

  async function handlePhotoFiles(files: File[]) {
    if (files.length === 0) return
    const remaining = Math.max(
      0,
      LIMITS.photos - values.photoIds.length - pendingPhotoCountRef.current,
    )
    const selectedFiles = files.slice(0, remaining)
    const exceededLimit = files.length > remaining
    const validFiles: File[] = []
    let unreadableCount = 0

    for (const file of selectedFiles) {
      if (!file.type.startsWith('image/') || file.size > MAX_ORIGINAL_PHOTO_BYTES) {
        unreadableCount += 1
      } else {
        validFiles.push(file)
      }
    }

    setPhotoMessage('')
    if (validFiles.length === 0) {
      setPhotoMessage(
        [
          exceededLimit ? `사진은 ${LIMITS.photos}장까지 넣을 수 있어요` : '',
          unreadableCount > 0
            ? `${unreadableCount}장은 열 수 없어서 빠졌어요. JPG나 PNG로 올려 주세요`
            : '',
        ]
          .filter(Boolean)
          .join(' '),
      )
      return
    }

    const pending = validFiles.map((file) => {
      const previewUrl = URL.createObjectURL(file)
      photoLifecycleRef.current.previewUrls.add(previewUrl)
      return { id: crypto.randomUUID(), previewUrl }
    })
    const pendingIds = new Set<string>(pending.map((item) => item.id))
    pendingPhotoCountRef.current += validFiles.length
    setPendingPhotos((current) => [...current, ...pending])

    const results = await Promise.all(
      validFiles.map(async (file) => {
        let resizedPhoto: Blob
        try {
          resizedPhoto = await resizeImage(file)
        } catch {
          return { status: 'unreadable' as const }
        }
        try {
          const photoId = await savePhoto(resizedPhoto)
          return { status: 'saved' as const, photoId }
        } catch {
          return { status: 'storage-error' as const }
        }
      }),
    )

    pending.forEach(({ previewUrl }) => {
      URL.revokeObjectURL(previewUrl)
      photoLifecycleRef.current.previewUrls.delete(previewUrl)
    })
    pendingPhotoCountRef.current = Math.max(
      0,
      pendingPhotoCountRef.current - validFiles.length,
    )
    const savedPhotoIds = results.flatMap((result) =>
      result.status === 'saved' ? [result.photoId] : [],
    )
    if (!photoLifecycleRef.current.isMounted) {
      try {
        await deletePhotos(savedPhotoIds)
      } catch (error) {
        console.error('Failed to remove photos uploaded after leaving the form.', error)
      }
      return
    }

    setPendingPhotos((current) =>
      current.filter((item) => !pendingIds.has(item.id)),
    )
    const unreadableTotal =
      unreadableCount +
      results.filter((result) => result.status === 'unreadable').length
    const storageErrorCount = results.filter(
      (result) => result.status === 'storage-error',
    ).length
    const messages = [
      exceededLimit ? `사진은 ${LIMITS.photos}장까지 넣을 수 있어요` : '',
      unreadableTotal > 0
        ? `${unreadableTotal}장은 열 수 없어서 빠졌어요. JPG나 PNG로 올려 주세요`
        : '',
      storageErrorCount > 0 ? '사진을 저장하지 못했어요' : '',
    ].filter(Boolean)

    if (savedPhotoIds.length > 0) {
      if (isEditing) {
        savedPhotoIds.forEach((photoId) =>
          newlyUploadedPhotoIdsRef.current.add(photoId),
        )
      }
      const availableSlots = Math.max(
        0,
        LIMITS.photos - valuesRef.current.photoIds.length,
      )
      const acceptedPhotoIds = savedPhotoIds.slice(0, availableSlots)
      const overflowPhotoIds = savedPhotoIds.slice(availableSlots)
      if (overflowPhotoIds.length > 0) {
        try {
          await deletePhotos(overflowPhotoIds)
        } catch (error) {
          console.error('Failed to remove excess uploaded photos.', error)
        }
        messages.push(`사진은 ${LIMITS.photos}장까지 넣을 수 있어요`)
      }
      setValues((current) => ({
        ...current,
        photoIds: [...current.photoIds, ...acceptedPhotoIds],
      }))
    }

    setPhotoMessage(messages.join(' '))
  }

  async function removePhoto(photoId: string) {
    if (isEditing) {
      setValues((current) => ({
        ...current,
        photoIds: current.photoIds.filter(
          (currentId) => currentId !== photoId,
        ),
      }))
      return
    }

    try {
      await deletePhotos([photoId])
      setValues((current) => ({
        ...current,
        photoIds: current.photoIds.filter(
          (currentId) => currentId !== photoId,
        ),
      }))
      setPhotoMessage('')
    } catch (error) {
      console.error(`Failed to delete Matchday photo ${photoId}.`, error)
      setPhotoMessage('사진을 삭제하지 못했어요.')
    }
  }

  function makeCoverPhoto(photoId: string) {
    setValues((current) => ({
      ...current,
      photoIds: [
        photoId,
        ...current.photoIds.filter((currentId) => currentId !== photoId),
      ],
    }))
  }

  function setTemplateValue(
    key: 'oneLiner' | 'bestPlayer' | 'worstPlayer',
    value: string,
    limit: number,
  ) {
    setValues((current) => ({
      ...current,
      template: {
        ...(current.template ?? {}),
        [key]: limitCharacters(value, limit),
      },
    }))
  }

  function handleTemplateToggle() {
    if (!templateOpen) {
      setValues((current) => ({ ...current, template: current.template ?? {} }))
      return
    }
    const hasTemplateContent = Boolean(
      values.template?.oneLiner?.trim() ||
        values.template?.bestPlayer?.trim() ||
        values.template?.worstPlayer?.trim(),
    )
    if (hasTemplateContent) {
      setConfirmDialog({ type: 'template' })
      return
    }
    setValues((current) => ({ ...current, template: null }))
  }

  function addKeywordTokens(tokens: string[]) {
    const cleanedTokens = tokens.map((token) => token.trim()).filter(Boolean)
    if (cleanedTokens.length === 0) return
    const next = [...values.keywords]
    let message = ''
    for (const token of cleanedTokens) {
      if (countCharacters(token) > LIMITS.keywordCharacters) {
        message = `키워드는 ${LIMITS.keywordCharacters}자 이하로 입력해 주세요.`
        continue
      }
      if (
        next.some(
          (keyword) =>
            keyword.toLocaleLowerCase() === token.toLocaleLowerCase(),
        )
      ) {
        message = '이미 추가한 키워드예요.'
        continue
      }
      if (next.length >= LIMITS.keywords) {
        message = `키워드는 최대 ${LIMITS.keywords}개까지 추가할 수 있어요.`
        continue
      }
      next.push(token)
    }
    setKeywordError(message)
    setValues({ ...values, keywords: next })
  }

  function handleKeywordInput(value: string) {
    if (value.includes(',')) {
      const parts = value.split(',')
      addKeywordTokens(parts.slice(0, -1))
      const remainder = limitCharacters(
        parts[parts.length - 1] ?? '',
        LIMITS.keywordCharacters,
      )
      setValues((current) => ({ ...current, keywordInput: remainder }))
      if (
        countCharacters(parts[parts.length - 1] ?? '') >
        LIMITS.keywordCharacters
      ) {
        setKeywordError(
          `키워드는 ${LIMITS.keywordCharacters}자 이하로 입력해 주세요.`,
        )
      }
      return
    }

    const limited = limitCharacters(value, LIMITS.keywordCharacters)
    setValues((current) => ({ ...current, keywordInput: limited }))
    setKeywordError(
      limited === value
        ? ''
        : `키워드는 ${LIMITS.keywordCharacters}자 이하로 입력해 주세요.`,
    )
  }

  function handleKeywordKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' && event.key !== ',') return
    event.preventDefault()
    addKeywordTokens([values.keywordInput])
    setValues((current) => ({ ...current, keywordInput: '' }))
  }

  function clearDraftAndStartOver() {
    clearRecordFormDraft(matchKey)
    if (values.photoIds.length > 0) {
      void deletePhotos(values.photoIds).catch((error: unknown) => {
        console.error('Failed to remove photos from the discarded form draft.', error)
      })
    }
    setFormSession({
      matchKey,
      values: EMPTY_VALUES,
      restoredDraft: false,
    })
    setSubmitted(false)
    setSaveError(false)
    setKeywordError('')
    setPhotoMessage('')
  }

  function focusFirstError(formErrors: FormErrors) {
    const target = formErrors.watchType
      ? watchTypeRef.current
      : formErrors.title
        ? titleRef.current
        : ratingRef.current
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    target?.focus({ preventScroll: true })
  }

  function saveCurrentRecord(record: NewMatchRecord) {
    if (!matchKey) return
    const savedRecord = addRecord(record)
    if (!savedRecord) {
      setSaveError(true)
      return
    }
    savedSuccessfullyRef.current = true
    clearRecordFormDraft(matchKey)
    clearDraftMatch()
    navigate(`${ROUTES.recordDetail.replace(':id', savedRecord.id)}`, {
      state: { toast: '기록했어요' },
    })
  }

  function saveUpdatedRecord(record: NewMatchRecord) {
    if (!editRecord) return
    const updatedRecord = updateRecord(editRecord.id, {
      watchType: record.watchType,
      title: record.title,
      rating: record.rating,
      content: record.content,
      keywords: record.keywords,
      photoIds: record.photoIds,
      template: record.template,
      venueId: record.venueId,
    })
    if (!updatedRecord) {
      setSaveError(true)
      return
    }

    savedSuccessfullyRef.current = true
    const removedPhotoIds = editRecord.photoIds.filter(
      (photoId) => !record.photoIds.includes(photoId),
    )
    const unusedNewPhotoIds = [...newlyUploadedPhotoIdsRef.current].filter(
      (photoId) => !record.photoIds.includes(photoId),
    )
    void deletePhotos([...new Set([...removedPhotoIds, ...unusedNewPhotoIds])]).catch((error: unknown) => {
      console.error('Failed to remove photos deleted from the saved edit.', error)
    })
    navigate(ROUTES.recordDetail.replace(':id', editRecord.id), {
      replace: true,
      state: { toast: '수정했어요' },
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setSaveError(false)
    if (pendingPhotoCountRef.current > 0) {
      setPhotoMessage('사진을 처리하고 있어요. 잠시만 기다려 주세요.')
      return
    }
    if (!fixture || !matchKey) return
    if (Object.keys(errors).length > 0) {
      focusFirstError(errors)
      return
    }
    if (!values.watchType || values.rating === 0) return

    const record = makeRecord(
      fixture,
      source,
      {
        ...values,
        watchType: values.watchType,
        rating: values.rating,
      },
      isEditing ? editRecord?.round : manualDraft?.round,
    )
    if (isEditing) {
      saveUpdatedRecord(record)
      return
    }
    const normalizedHome = normalizeTeamName(record.homeTeam)
    const normalizedAway = normalizeTeamName(record.awayTeam)
    const duplicate = records.find((existing) =>
      record.source === 'api'
        ? existing.externalEventId === record.externalEventId
        : existing.matchDate === record.matchDate &&
          normalizeTeamName(existing.homeTeam) === normalizedHome &&
          normalizeTeamName(existing.awayTeam) === normalizedAway,
    )
    if (duplicate) {
      setConfirmDialog({
        type: 'duplicate',
        record: duplicate,
        pendingRecord: record,
      })
      return
    }
    saveCurrentRecord(record)
  }

  if (!isEditing && pathname !== ROUTES.newRecord) {
    return <PagePlaceholder />
  }

  if (isEditing && !editRecord) {
    return (
      <ErrorState
        description="기록이 삭제되었거나 찾을 수 없어요."
        secondaryAction={{
          label: '기록으로 돌아가기',
          onClick: () => navigate(ROUTES.records),
        }}
        title="기록을 찾을 수 없어요"
      />
    )
  }

  if (!isEditing && isManual && !manualDraft) {
    return (
      <ErrorState
        description="직접 입력한 경기 정보를 찾지 못했어요. 경기 정보를 다시 입력해 주세요."
        secondaryAction={{
          label: '경기 다시 입력하기',
          onClick: () => navigate(ROUTES.manualMatch),
        }}
        title="직접 입력한 경기를 찾을 수 없어요"
      />
    )
  }

  const hasValidSelection =
    Boolean(competition) &&
    Boolean(eventId) &&
    Boolean(season) &&
    Number.isInteger(round) &&
    round >= 1

  if (!isEditing && !isManual && !hasValidSelection) {
    return (
      <ErrorState
        description="선택한 경기 정보가 없어요. 경기 목록에서 다시 선택해 주세요."
        secondaryAction={{
          label: '경기 다시 고르기',
          onClick: pickAnotherMatch,
        }}
        title="선택한 경기를 찾을 수 없어요"
      />
    )
  }

  return (
    <section className="new-record-page">
      {isManual && (
        <span className="new-record-source-badge">직접 입력한 경기</span>
      )}
      {!isEditing && !isManual && !currentLoadState && (
        <LoadingState message="선택한 경기를 불러오는 중이에요" />
      )}
      {!isEditing && !isManual && currentLoadState?.status === 'error' && (
        <ErrorState
          description={currentLoadState.message}
          onRetry={retry}
          secondaryAction={{
            label: '경기 다시 고르기',
            onClick: pickAnotherMatch,
          }}
          title="선택한 경기를 찾을 수 없어요"
        />
      )}
      {fixture && (
        <>
          <h1 className="new-record-page-heading">
            {isEditing ? '기록 수정' : '기록 작성'}
          </h1>
          <MatchSummaryCard fixture={fixture} />
          <section
            aria-labelledby="record-photo-heading"
            className="record-photo-section"
          >
            <h2 className="record-form-label" id="record-photo-heading">
              사진
            </h2>
            <div className="record-photo-strip">
              {values.photoIds.map((photoId, index) => (
                <div className="record-photo-thumb" key={photoId}>
                  <button
                    aria-label={
                      index === 0
                        ? '대표 사진'
                        : '이 사진을 대표 사진으로 지정'
                    }
                    aria-pressed={index === 0}
                    className="record-photo-select"
                    onClick={() => makeCoverPhoto(photoId)}
                    type="button"
                  >
                    {photoUrls[photoId] ? (
                      <img alt="" src={photoUrls[photoId]} />
                    ) : photoUrls[photoId] === null ? (
                      <span className="record-photo-unavailable">
                        사진을 불러오지 못했어요
                      </span>
                    ) : (
                      <span
                        aria-label="사진 불러오는 중"
                        className="record-photo-loading"
                      />
                    )}
                    {index === 0 && (
                      <span className="record-photo-cover-badge">대표</span>
                    )}
                  </button>
                  <button
                    aria-label={`사진 ${index + 1} 삭제`}
                    className="record-photo-remove"
                    onClick={() => void removePhoto(photoId)}
                    type="button"
                  >
                    ×
                  </button>
                </div>
              ))}
              {pendingPhotos.map((photo) => (
                <div
                  className="record-photo-thumb record-photo-thumb--pending"
                  key={photo.id}
                >
                  <img alt="" src={photo.previewUrl} />
                  <span
                    aria-label="사진 처리 중"
                    className="record-photo-loading"
                  />
                </div>
              ))}
              <button
                className="record-photo-add"
                disabled={
                  values.photoIds.length + pendingPhotos.length >=
                  LIMITS.photos
                }
                onClick={() => fileInputRef.current?.click()}
                type="button"
              >
                <span>+ 사진</span>
                <small>
                  {values.photoIds.length + pendingPhotos.length}/{LIMITS.photos}
                </small>
              </button>
              <input
                accept="image/*"
                aria-hidden="true"
                className="record-photo-input"
                multiple
                onChange={(event) => {
                  const input = event.currentTarget
                  const files = Array.from(input.files ?? [])
                  input.value = ''
                  void handlePhotoFiles(files)
                }}
                ref={fileInputRef}
                tabIndex={-1}
                type="file"
              />
            </div>
            {photoMessage && (
              <p className="record-photo-message" role="status">
                {photoMessage}
              </p>
            )}
          </section>
          {!isEditing && (
            <button
              className="new-record-pick-again"
              onClick={isManual ? editManualMatch : pickAnotherMatch}
              type="button"
            >
              {isManual ? '경기 수정' : '경기 다시 고르기'}
            </button>
          )}
          <form
              className="record-form"
              onSubmit={handleSubmit}
              noValidate
            >
              {restoredDraft && (
                <div className="record-draft-notice" role="status">
                  <span>작성 중이던 내용을 불러왔어요</span>
                  <button
                    disabled={pendingPhotos.length > 0}
                    onClick={clearDraftAndStartOver}
                    type="button"
                  >
                    새로 쓰기
                  </button>
                </div>
              )}
              {draftSaveError && (
                <p className="record-form-draft-error" role="alert">
                  작성 중인 내용을 임시 저장하지 못했어요.
                </p>
              )}
              {saveError && (
                <div className="record-form-save-error" role="alert">
                  저장하지 못했어요. 저장 공간이 부족할 수 있어요. 잠시 후 다시
                  시도해 주세요.
                </div>
              )}
              {submitted && missingFields.length > 0 && (
                <div className="record-form-validation-summary" role="alert">
                  필수 항목 {missingFields.length}개를 채워 주세요:{' '}
                  {missingFields.join(', ')}
                </div>
              )}

              <fieldset className="record-form-section">
                <legend>
                  관람 유형 <strong>*</strong>
                </legend>
                <div
                  aria-label="관람 유형"
                  aria-invalid={Boolean(submitted && errors.watchType)}
                  className="record-watch-toggle"
                  role="group"
                >
                  <button
                    aria-pressed={values.watchType === 'home'}
                    className={
                      values.watchType === 'home'
                        ? 'record-watch-option record-watch-option--selected'
                        : 'record-watch-option'
                    }
                    onClick={() => updateValue('watchType', 'home')}
                    ref={watchTypeRef}
                    type="button"
                  >
                    집관
                  </button>
                  <button
                    aria-pressed={values.watchType === 'venue'}
                    className={
                      values.watchType === 'venue'
                        ? 'record-watch-option record-watch-option--selected'
                        : 'record-watch-option'
                    }
                    onClick={() => updateValue('watchType', 'venue')}
                    type="button"
                  >
                    단관·펍
                  </button>
                </div>
                {submitted && errors.watchType && (
                  <p className="record-form-error">{errors.watchType}</p>
                )}
                {values.watchType === 'venue' && (
                  <label className="record-form-venue">
                    <span>어디서 봤나요? (선택)</span>
                    <select
                      onChange={(event) =>
                        updateValue(
                          'venueId',
                          event.currentTarget.value || undefined,
                        )
                      }
                      value={values.venueId ?? ''}
                    >
                      <option value="">목록에 없는 곳 / 선택 안 함</option>
                      {VENUE_REGIONS.map((region) => (
                        <optgroup key={region} label={region}>
                          {VENUES.filter(
                            (venue) => venue.region === region,
                          ).map((venue) => (
                            <option key={venue.id} value={venue.id}>
                              {venue.name} · {venue.area}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                )}
              </fieldset>

              <label className="record-form-field">
                <span className="record-form-label">
                  제목 <strong>*</strong>
                </span>
                <input
                  aria-invalid={Boolean(submitted && errors.title)}
                  onChange={(event) =>
                    updateValue(
                      'title',
                      limitCharacters(
                        event.currentTarget.value,
                        LIMITS.titleCharacters,
                      ),
                    )
                  }
                  placeholder="오늘 경기를 한마디로 남겨 보세요"
                  ref={titleRef}
                  type="text"
                  value={values.title}
                />
                <span className="record-form-counter">
                  {countCharacters(values.title)}/{LIMITS.titleCharacters}
                </span>
                {submitted && errors.title && (
                  <span className="record-form-error">{errors.title}</span>
                )}
              </label>

              <fieldset className="record-form-section">
                <legend>
                  별점 <strong>*</strong>
                </legend>
                <div
                  aria-label="별점"
                  aria-invalid={Boolean(submitted && errors.rating)}
                  className="record-rating"
                  role="radiogroup"
                >
                  {RATINGS.map((rating, index) => (
                    <button
                      aria-checked={values.rating === rating}
                      aria-label={`별점 ${rating}점`}
                      className={
                        values.rating >= rating
                          ? 'record-rating-star record-rating-star--selected'
                          : 'record-rating-star'
                      }
                      key={rating}
                      onClick={() => updateValue('rating', rating)}
                      onKeyDown={(event) => {
                        if (
                          event.key !== 'ArrowLeft' &&
                          event.key !== 'ArrowRight'
                        ) {
                          return
                        }
                        event.preventDefault()
                        const nextIndex =
                          event.key === 'ArrowRight'
                            ? Math.min(RATINGS.length - 1, index + 1)
                            : Math.max(0, index - 1)
                        const nextRating = RATINGS[nextIndex]
                        updateValue('rating', nextRating)
                        event.currentTarget.parentElement
                          ?.querySelectorAll<HTMLButtonElement>(
                            '.record-rating-star',
                          )
                          .item(nextIndex)
                          ?.focus()
                      }}
                      ref={index === 0 ? ratingRef : undefined}
                      role="radio"
                      tabIndex={
                        values.rating === rating ||
                        (values.rating === 0 && index === 0)
                          ? 0
                          : -1
                      }
                      type="button"
                    >
                      ★
                    </button>
                  ))}
                </div>
                {submitted && errors.rating && (
                  <p className="record-form-error">{errors.rating}</p>
                )}
              </fieldset>

              <label className="record-form-field">
                <span className="record-form-label">내용</span>
                <textarea
                  onChange={(event) =>
                    updateValue(
                      'content',
                      limitCharacters(
                        event.currentTarget.value,
                        LIMITS.contentCharacters,
                      ),
                    )
                  }
                  placeholder="경기의 순간과 오늘의 기분을 기록해 보세요"
                  rows={5}
                  value={values.content}
                />
                <span className="record-form-counter">
                  {countCharacters(values.content)}/{LIMITS.contentCharacters}
                </span>
              </label>

              <section className="record-form-field">
                <h2 className="record-form-label">키워드</h2>
                <div className="record-keyword-list">
                  {autoTags.map((tag) => (
                    <span
                      className="record-keyword-chip record-keyword-chip--auto"
                      key={`auto-${tag}`}
                    >
                      {tag}
                    </span>
                  ))}
                  {values.keywords.map((keyword) => (
                    <span className="record-keyword-chip" key={keyword}>
                      {keyword}
                      <button
                        aria-label={`${keyword} 키워드 삭제`}
                        onClick={() => {
                          updateValue(
                            'keywords',
                            values.keywords.filter(
                              (item) => item !== keyword,
                            ),
                          )
                          setKeywordError('')
                        }}
                        type="button"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <input
                  aria-label="키워드 입력"
                  onChange={(event) =>
                    handleKeywordInput(event.currentTarget.value)
                  }
                  onKeyDown={handleKeywordKeyDown}
                  placeholder="키워드를 입력하고 Enter"
                  type="text"
                  value={values.keywordInput}
                />
                <span className="record-form-hint">
                  최대 {LIMITS.keywords}개, 키워드마다 {LIMITS.keywordCharacters}
                  자까지 입력할 수 있어요.
                </span>
                {keywordError && (
                  <span className="record-form-error" role="status">
                    {keywordError}
                  </span>
                )}
              </section>

              <section className="record-form-section record-template-section">
                <button
                  aria-expanded={templateOpen}
                  className="record-template-toggle"
                  onClick={handleTemplateToggle}
                  type="button"
                >
                  {templateOpen
                    ? '템플릿 닫기'
                    : '+ 경기 템플릿 쓰기'}
                </button>
                {templateOpen && (
                  <div className="record-template-fields">
                    <label className="record-form-field">
                      <span className="record-form-label">한 줄평</span>
                      <input
                        onChange={(event) =>
                          setTemplateValue(
                            'oneLiner',
                            event.currentTarget.value,
                            LIMITS.oneLinerCharacters,
                          )
                        }
                        placeholder="오늘 경기를 한 줄로"
                        type="text"
                        value={values.template?.oneLiner ?? ''}
                      />
                      <span className="record-form-counter">
                        {countCharacters(values.template?.oneLiner ?? '')}/
                        {LIMITS.oneLinerCharacters}
                      </span>
                    </label>
                    <label className="record-form-field">
                      <span className="record-form-label">베스트 선수</span>
                      <input
                        onChange={(event) =>
                          setTemplateValue(
                            'bestPlayer',
                            event.currentTarget.value,
                            LIMITS.playerNameCharacters,
                          )
                        }
                        placeholder="이름"
                        type="text"
                        value={values.template?.bestPlayer ?? ''}
                      />
                      <span className="record-form-counter">
                        {countCharacters(values.template?.bestPlayer ?? '')}/
                        {LIMITS.playerNameCharacters}
                      </span>
                    </label>
                    <label className="record-form-field">
                      <span className="record-form-label">워스트 선수</span>
                      <input
                        onChange={(event) =>
                          setTemplateValue(
                            'worstPlayer',
                            event.currentTarget.value,
                            LIMITS.playerNameCharacters,
                          )
                        }
                        placeholder="이름"
                        type="text"
                        value={values.template?.worstPlayer ?? ''}
                      />
                      <span className="record-form-counter">
                        {countCharacters(values.template?.worstPlayer ?? '')}/
                        {LIMITS.playerNameCharacters}
                      </span>
                    </label>
                  </div>
                )}
              </section>

              <div aria-hidden="true" className="record-form-bottom-spacer" />
              <div className="record-form-submit-bar">
                <button
                  className="record-form-submit"
                  disabled={pendingPhotos.length > 0}
                  type="submit"
                >
                  {pendingPhotos.length > 0
                    ? '사진 처리 중...'
                    : saveError
                      ? '다시 저장'
                      : isEditing
                        ? '수정 저장'
                        : '기록 저장'}
                </button>
              </div>
            </form>
        </>
      )}
      <ConfirmDialog
        cancelLabel={
          confirmDialog?.type === 'duplicate'
            ? '기존 기록 보기'
            : confirmDialog?.type === 'leave'
              ? isEditing
                ? '계속 수정'
                : '계속 작성'
              : '취소'
        }
        confirmLabel={
          confirmDialog?.type === 'duplicate'
            ? '새로 하나 더 기록'
            : confirmDialog?.type === 'leave'
              ? isEditing
                ? '나가기'
                : '이동하기'
              : '지우기'
        }
        description={
          confirmDialog?.type === 'duplicate'
            ? `"${confirmDialog.record.title}" · ${toKstDayjs(
                confirmDialog.record.createdAt,
              ).format('MM/DD')}에 기록`
            : confirmDialog?.type === 'template'
              ? '입력한 템플릿 내용을 삭제하고 닫을까요?'
              : isEditing
                ? '수정한 내용은 저장되지 않아요.'
                : '작성 중인 내용은 임시 저장돼요.'
        }
        onCancel={() => {
          if (confirmDialog?.type === 'duplicate') {
            navigate(
              ROUTES.recordDetail.replace(
                ':id',
                confirmDialog.record.id,
              ),
            )
          }
          setConfirmDialog(null)
        }}
        onClose={() => setConfirmDialog(null)}
        onConfirm={() => {
          if (confirmDialog?.type === 'duplicate') {
            const pendingRecord = confirmDialog.pendingRecord
            setConfirmDialog(null)
            saveCurrentRecord(pendingRecord)
            return
          }
          if (confirmDialog?.type === 'template') {
            setValues((current) => ({ ...current, template: null }))
          } else if (confirmDialog?.type === 'leave') {
            if (isEditing && editRecord) {
              navigate(
                ROUTES.recordDetail.replace(':id', editRecord.id),
                { replace: true },
              )
            } else if (confirmDialog.destination.type === 'back') {
              const historyIndex = (
                window.history.state as { idx?: number } | null
              )?.idx
              if (historyIndex && historyIndex > 0) {
                navigate(-1)
              } else {
                navigate(ROUTES.matches)
              }
            } else {
              navigate(confirmDialog.destination.path)
            }
          }
          setConfirmDialog(null)
        }}
        open={confirmDialog !== null}
        title={
          confirmDialog?.type === 'duplicate'
            ? '⚠ 이미 기록한 경기예요'
            : confirmDialog?.type === 'template'
              ? '템플릿 내용을 지울까요?'
              : isEditing
                ? '수정한 내용을 저장하지 않고 나갈까요?'
                : '작성 중인 내용이 있어요'
        }
      />
    </section>
  )
}

export default RecordForm
