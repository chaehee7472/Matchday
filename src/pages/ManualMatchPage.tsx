import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LIMITS } from '../constants/limits'
import { CURRENT_SEASON, LEAGUES } from '../constants/leagues'
import { TEAMS_BY_COMPETITION, toKoreanTeamName } from '../constants/teams'
import { ROUTES } from '../constants/routes'
import type { CompetitionId, ManualMatchDraft } from '../types'
import { toKstDayjs } from '../utils/date'
import { loadDraftMatch, saveDraftMatch } from '../utils/draftMatch'
import './ManualMatchPage.css'

interface ManualFormValues {
  competition: CompetitionId
  matchDateKst: string
  kickoffTimeKst: string
  roundValue: string
  otherRoundStage: string
  homeTeam: string
  awayTeam: string
  homeScore: string
  awayScore: string
}

interface ManualFormErrors {
  competition?: string
  matchDateKst?: string
  homeTeam?: string
  awayTeam?: string
  sameTeams?: string
  homeScore?: string
  awayScore?: string
  scores?: string
}

type ManualField = keyof ManualFormValues

const CUP_ROUND_STAGES = ['16강', '8강', '4강', '결승', '기타']

function getTodayKst(): string {
  return toKstDayjs(new Date().toISOString()).format('YYYY-MM-DD')
}

function isCompetitionId(value: string | null): value is CompetitionId {
  return LEAGUES.some((league) => league.id === value)
}

function getInitialValues(searchParams: URLSearchParams): ManualFormValues {
  const savedDraft = loadDraftMatch()
  const manualDraft =
    savedDraft?.source === 'manual' ? savedDraft : undefined
  const queryCompetition = searchParams.get('competition')
  const competition = manualDraft?.competition ??
    (isCompetitionId(queryCompetition) ? queryCompetition : 'EPL')
  const league = LEAGUES.find((item) => item.id === competition)
  const queryRound = Number(searchParams.get('round'))
  const savedStage = manualDraft?.roundStage
  const standardStage =
    savedStage && CUP_ROUND_STAGES.includes(savedStage)
      ? savedStage
      : undefined

  return {
    competition,
    matchDateKst: manualDraft?.matchDateKst ?? getTodayKst(),
    kickoffTimeKst: manualDraft?.kickoffTimeKst ?? '',
    roundValue:
      manualDraft?.round !== undefined
        ? String(manualDraft.round)
        : manualDraft?.roundStage
          ? standardStage ?? '기타'
          : league?.totalRounds !== undefined &&
              Number.isInteger(queryRound) &&
              queryRound >= 1 &&
              queryRound <= league.totalRounds
            ? String(queryRound)
            : '',
    otherRoundStage:
      savedStage && !standardStage ? savedStage : '',
    homeTeam: manualDraft?.homeTeam ?? '',
    awayTeam: manualDraft?.awayTeam ?? '',
    homeScore:
      manualDraft?.homeScore !== undefined
        ? String(manualDraft.homeScore)
        : '',
    awayScore:
      manualDraft?.awayScore !== undefined
        ? String(manualDraft.awayScore)
        : '',
  }
}

function validateValues(values: ManualFormValues): ManualFormErrors {
  const errors: ManualFormErrors = {}
  const homeTeam = values.homeTeam.trim()
  const awayTeam = values.awayTeam.trim()
  const normalizeTeam = (team: string) =>
    team.replace(/\s+/g, '').toLowerCase()

  if (!values.competition) errors.competition = '대회를 선택해 주세요.'
  if (!values.matchDateKst) errors.matchDateKst = '경기 날짜를 입력해 주세요.'
  if (!homeTeam) {
    errors.homeTeam = '홈팀을 입력해 주세요.'
  } else if (homeTeam.length > LIMITS.playerNameCharacters) {
    errors.homeTeam = `팀 이름은 ${LIMITS.playerNameCharacters}자 이하여야 해요.`
  }
  if (!awayTeam) {
    errors.awayTeam = '원정팀을 입력해 주세요.'
  } else if (awayTeam.length > LIMITS.playerNameCharacters) {
    errors.awayTeam = `팀 이름은 ${LIMITS.playerNameCharacters}자 이하여야 해요.`
  }
  if (
    homeTeam &&
    awayTeam &&
    normalizeTeam(homeTeam) === normalizeTeam(awayTeam)
  ) {
    errors.sameTeams = '홈팀과 원정팀이 같아요.'
  }

  const hasHomeScore = values.homeScore !== ''
  const hasAwayScore = values.awayScore !== ''
  if (hasHomeScore !== hasAwayScore) {
    errors.scores = '두 팀 스코어를 모두 넣거나 모두 비워 주세요.'
  }
  if (
    hasHomeScore &&
    (!/^\d+$/.test(values.homeScore) ||
      !Number.isSafeInteger(Number(values.homeScore)))
  ) {
    errors.homeScore = '0 이상의 정수를 입력해 주세요.'
  }
  if (
    hasAwayScore &&
    (!/^\d+$/.test(values.awayScore) ||
      !Number.isSafeInteger(Number(values.awayScore)))
  ) {
    errors.awayScore = '0 이상의 정수를 입력해 주세요.'
  }

  return errors
}

function ManualMatchPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [values, setValues] = useState(() => getInitialValues(searchParams))
  const [touched, setTouched] = useState<Partial<Record<ManualField, boolean>>>(
    {},
  )
  const [submitted, setSubmitted] = useState(false)
  const [draftError, setDraftError] = useState('')

  const selectedLeague = LEAGUES.find(
    (league) => league.id === values.competition,
  )
  const teamOptions = TEAMS_BY_COMPETITION[values.competition]
  const teamSuggestions = useMemo(
    () =>
      Array.from(
        new Set(
          teamOptions.flatMap((team) => [
            team,
            toKoreanTeamName(team),
          ]),
        ),
      ),
    [teamOptions],
  )
  const errors = validateValues(values)
  const isFutureMatch =
    Boolean(values.matchDateKst) && values.matchDateKst > getTodayKst()

  function updateValue<K extends ManualField>(
    field: K,
    value: ManualFormValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }))
    setDraftError('')
  }

  function markTouched(field: ManualField) {
    setTouched((current) => ({ ...current, [field]: true }))
  }

  function updateScore(field: 'homeScore' | 'awayScore', value: string) {
    if (/^\d*$/.test(value)) updateValue(field, value)
  }

  function shouldShowError(field: ManualField): boolean {
    return submitted || Boolean(touched[field])
  }

  function showFieldError(field: ManualField): string | undefined {
    return shouldShowError(field) ? errors[field as keyof ManualFormErrors] : ''
  }

  function selectCompetition(competition: CompetitionId) {
    setValues((current) => ({
      ...current,
      competition,
      roundValue: '',
      otherRoundStage: '',
    }))
    setDraftError('')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length > 0) return

    const round =
      selectedLeague?.totalRounds !== undefined && values.roundValue
        ? Number(values.roundValue)
        : undefined
    const roundStage =
      selectedLeague?.totalRounds === undefined
        ? values.roundValue === '기타'
          ? values.otherRoundStage.trim() || '기타'
          : values.roundValue || undefined
        : undefined

    const draft: ManualMatchDraft = {
      source: 'manual',
      competition: values.competition,
      season: CURRENT_SEASON,
      ...(round !== undefined ? { round } : {}),
      ...(roundStage ? { roundStage } : {}),
      matchDateKst: values.matchDateKst,
      ...(values.kickoffTimeKst
        ? { kickoffTimeKst: values.kickoffTimeKst }
        : {}),
      homeTeam: values.homeTeam.trim(),
      awayTeam: values.awayTeam.trim(),
      ...(values.homeScore !== ''
        ? { homeScore: Number(values.homeScore) }
        : {}),
      ...(values.awayScore !== ''
        ? { awayScore: Number(values.awayScore) }
        : {}),
    }

    if (!saveDraftMatch(draft)) {
      setDraftError('경기 정보를 저장하지 못했어요. 다시 시도해 주세요.')
      return
    }

    navigate(`${ROUTES.newRecord}?source=manual`)
  }

  return (
    <section className="manual-match-page">
      <h1 className="manual-match-heading">경기 직접 입력</h1>
      <form className="manual-match-form" onSubmit={handleSubmit} noValidate>
        <fieldset className="manual-match-section">
          <legend>대회</legend>
          <div className="manual-competition-chips">
            {LEAGUES.map((league) => (
              <button
                aria-pressed={values.competition === league.id}
                className={`manual-competition-chip${values.competition === league.id ? ' manual-competition-chip--selected' : ''}`}
                key={league.id}
                onClick={() => selectCompetition(league.id)}
                type="button"
              >
                {league.name}
              </button>
            ))}
          </div>
          {submitted && errors.competition && (
            <p className="manual-field-error">{errors.competition}</p>
          )}
        </fieldset>

        <div className="manual-match-section manual-match-date-row">
          <label className="manual-match-field">
            <span>날짜 <strong>*</strong></span>
            <input
              aria-invalid={Boolean(shouldShowError('matchDateKst') && errors.matchDateKst)}
              onBlur={() => markTouched('matchDateKst')}
              onChange={(event) =>
                updateValue('matchDateKst', event.currentTarget.value)
              }
              type="date"
              value={values.matchDateKst}
            />
            {showFieldError('matchDateKst') && (
              <span className="manual-field-error">
                {showFieldError('matchDateKst')}
              </span>
            )}
          </label>
          <label className="manual-match-field">
            <span>시간 <small>선택</small></span>
            <input
              onChange={(event) =>
                updateValue('kickoffTimeKst', event.currentTarget.value)
              }
              type="time"
              value={values.kickoffTimeKst}
            />
          </label>
        </div>

        <label className="manual-match-field manual-match-section">
          <span>
            {selectedLeague?.totalRounds !== undefined ? '라운드' : '대회 단계'}{' '}
            <small>선택</small>
          </span>
          {selectedLeague?.totalRounds !== undefined ? (
            <select
              onChange={(event) =>
                updateValue('roundValue', event.currentTarget.value)
              }
              value={values.roundValue}
            >
              <option value="">라운드 선택</option>
              {Array.from(
                { length: selectedLeague.totalRounds },
                (_, index) => index + 1,
              ).map((round) => (
                <option key={round} value={round}>
                  R{round}
                </option>
              ))}
            </select>
          ) : (
            <>
              <select
                onChange={(event) =>
                  updateValue('roundValue', event.currentTarget.value)
                }
                value={values.roundValue}
              >
                <option value="">단계 선택</option>
                {CUP_ROUND_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
              {values.roundValue === '기타' && (
                <input
                  aria-label="기타 대회 단계"
                  onChange={(event) =>
                    updateValue('otherRoundStage', event.currentTarget.value)
                  }
                  placeholder="단계를 입력해 주세요"
                  value={values.otherRoundStage}
                />
              )}
            </>
          )}
        </label>

        <datalist id={`manual-teams-${values.competition}`}>
          {teamSuggestions.map((team) => (
            <option key={team} value={team} />
          ))}
        </datalist>

        <div className="manual-match-team-fields">
          <label className="manual-match-field">
            <span>홈팀 <strong>*</strong></span>
            <input
              aria-invalid={Boolean(shouldShowError('homeTeam') && errors.homeTeam)}
              autoComplete="off"
              list={`manual-teams-${values.competition}`}
              onBlur={() => {
                markTouched('homeTeam')
                setValues((current) => ({
                  ...current,
                  homeTeam: current.homeTeam.trim(),
                }))
              }}
              onChange={(event) =>
                updateValue('homeTeam', event.currentTarget.value)
              }
              placeholder="홈팀 이름"
              type="text"
              value={values.homeTeam}
            />
            {showFieldError('homeTeam') && (
              <span className="manual-field-error">
                {showFieldError('homeTeam')}
              </span>
            )}
          </label>
          <label className="manual-match-field">
            <span>원정팀 <strong>*</strong></span>
            <input
              aria-invalid={Boolean(shouldShowError('awayTeam') && errors.awayTeam)}
              autoComplete="off"
              list={`manual-teams-${values.competition}`}
              onBlur={() => {
                markTouched('awayTeam')
                setValues((current) => ({
                  ...current,
                  awayTeam: current.awayTeam.trim(),
                }))
              }}
              onChange={(event) =>
                updateValue('awayTeam', event.currentTarget.value)
              }
              placeholder="원정팀 이름"
              type="text"
              value={values.awayTeam}
            />
            {showFieldError('awayTeam') && (
              <span className="manual-field-error">
                {showFieldError('awayTeam')}
              </span>
            )}
          </label>
          {(submitted ||
            touched.homeTeam ||
            touched.awayTeam) &&
            errors.sameTeams && (
              <p className="manual-field-error">{errors.sameTeams}</p>
            )}
        </div>

        <fieldset className="manual-match-section">
          <legend>스코어 <small>선택</small></legend>
          <div className="manual-match-score-fields">
            <label className="manual-match-field">
              <span>홈팀</span>
              <input
                aria-invalid={Boolean(shouldShowError('homeScore') && errors.homeScore)}
                inputMode="numeric"
                onBlur={() => markTouched('homeScore')}
                onChange={(event) =>
                  updateScore('homeScore', event.currentTarget.value)
                }
                placeholder="–"
                type="text"
                value={values.homeScore}
              />
              {showFieldError('homeScore') && (
                <span className="manual-field-error">
                  {showFieldError('homeScore')}
                </span>
              )}
            </label>
            <span aria-hidden="true" className="manual-score-divider">
              –
            </span>
            <label className="manual-match-field">
              <span>원정팀</span>
              <input
                aria-invalid={Boolean(shouldShowError('awayScore') && errors.awayScore)}
                inputMode="numeric"
                onBlur={() => markTouched('awayScore')}
                onChange={(event) =>
                  updateScore('awayScore', event.currentTarget.value)
                }
                placeholder="–"
                type="text"
                value={values.awayScore}
              />
              {showFieldError('awayScore') && (
                <span className="manual-field-error">
                  {showFieldError('awayScore')}
                </span>
              )}
            </label>
          </div>
          {shouldShowError('homeScore') || shouldShowError('awayScore')
            ? errors.scores && (
                <p className="manual-field-error">{errors.scores}</p>
              )
            : null}
          <p className="manual-score-hint">비워 두면 스코어 없이 저장해요.</p>
        </fieldset>

        {isFutureMatch && (
          <p className="manual-future-warning" role="status">
            아직 열리지 않은 경기예요. 그래도 기록할까요?
          </p>
        )}
        {draftError && (
          <p className="manual-field-error" role="alert">
            {draftError}
          </p>
        )}

        <button className="manual-match-submit" type="submit">
          이 경기로 기록하기
        </button>
      </form>
    </section>
  )
}

export default ManualMatchPage
