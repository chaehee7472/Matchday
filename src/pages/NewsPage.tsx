import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../constants/routes'
import { EmptyState, ErrorState } from '../components/common'
import {
  DEFAULT_JOURNALISTS,
  NEWS_LEAGUES,
  findLeagueOfTeam,
  JOURNALISTS_PREVIEW_COUNT,
  journalistKey,
  TOP_JOURNALIST_HANDLES,
  xProfileUrl,
  type Journalist,
  type NewsLeagueId,
  type NewsScope,
} from '../constants/news'
import {
  TranslateError,
  checkTranslateEnabled,
  fetchNews,
  formatNewsTime,
  getCachedNews,
  getTranslationCache,
  loadNewsPrefs,
  parseXHandle,
  saveNewsPrefs,
  translateErrorMessage,
  translateTexts,
  type NewsPrefs,
  type NewsResult,
  type TranslateEngine,
  type TranslateStatus,
} from '../utils/news'
import { useSettings } from '../utils/settings'
import './NewsPage.css'

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; data: NewsResult }
  | { status: 'error' }

function sameScope(a: NewsScope, b: NewsScope): boolean {
  if (a.kind !== b.kind || a.league !== b.league) return false
  return a.kind === 'league' || (b.kind === 'team' && a.team === b.team)
}

function initialScope(favoriteTeam: string | undefined, prefs: NewsPrefs): NewsScope {
  if (prefs.lastScope) return prefs.lastScope
  const league = favoriteTeam ? findLeagueOfTeam(favoriteTeam) : undefined
  if (favoriteTeam && league) return { kind: 'team', league: league.id, team: favoriteTeam }
  return { kind: 'league', league: 'pl' }
}

function NewsPage() {
  const { settings } = useSettings()
  const favoriteTeam = settings.favoriteTeam
  const favoriteLeague = favoriteTeam ? findLeagueOfTeam(favoriteTeam) : undefined
  const [prefs, setPrefs] = useState<NewsPrefs>(loadNewsPrefs)
  const [scope, setScope] = useState<NewsScope>(() => initialScope(favoriteTeam, prefs))
  const [load, setLoad] = useState<LoadState>(() => {
    const cached = getCachedNews(scope)
    return cached ? { status: 'ready', data: cached } : { status: 'loading' }
  })
  const [reloadKey, setReloadKey] = useState(0)
  const [translateStatus, setTranslateStatus] = useState<TranslateStatus>('unknown')
  const [translateEngine, setTranslateEngine] = useState<TranslateEngine>('google')
  const [translated, setTranslated] = useState(prefs.translated === true)
  const [translations, setTranslations] = useState<Record<string, string>>({})
  const [translateNotice, setTranslateNotice] = useState<string | null>(null)
  const [editingJournalists, setEditingJournalists] = useState(false)
  const [journalistsExpanded, setJournalistsExpanded] = useState(false)

  const updatePrefs = useCallback((change: (current: NewsPrefs) => NewsPrefs) => {
    setPrefs((current) => {
      const next = change(current)
      saveNewsPrefs(next)
      return next
    })
  }, [])

  const reload = () => {
    setLoad({ status: 'loading' })
    setReloadKey((value) => value + 1)
  }

  const selectScope = (next: NewsScope) => {
    if (sameScope(next, scope)) return
    setScope(next)
    setEditingJournalists(false)
    setJournalistsExpanded(false)
    const cached = getCachedNews(next)
    setLoad(cached ? { status: 'ready', data: cached } : { status: 'loading' })
    updatePrefs((current) => ({ ...current, lastScope: next }))
  }

  useEffect(() => {
    let active = true
    const force = reloadKey > 0
    if (!force && getCachedNews(scope)) return
    fetchNews(scope, force)
      .then((data) => {
        if (active) setLoad({ status: 'ready', data })
      })
      .catch(() => {
        if (active) setLoad({ status: 'error' })
      })
    return () => {
      active = false
    }
  }, [scope, reloadKey])

  useEffect(() => {
    let active = true
    void checkTranslateEnabled().then((result) => {
      if (active) {
        setTranslateStatus(result.status)
        setTranslateEngine(result.engine)
      }
    })
    return () => {
      active = false
    }
  }, [])

  const items = useMemo(() => (load.status === 'ready' ? load.data.items : []), [load])

  // 기기에 저장해 둔 번역 + 이번에 받은 번역
  const knownTranslations = useMemo(
    () => ({ ...getTranslationCache(), ...translations }),
    [translations],
  )
  const missingTexts = useMemo(
    () =>
      items
        .flatMap((item) => [item.title, item.summary])
        .filter((text) => text && !knownTranslations[text]),
    [items, knownTranslations],
  )
  const wantsTranslation = translated && translateStatus === 'enabled'
  const translating = wantsTranslation && missingTexts.length > 0 && !translateNotice

  // 한글로 보기가 켜져 있으면 새로 보이는 기사도 이어서 번역해요.
  useEffect(() => {
    if (!wantsTranslation || missingTexts.length === 0) return
    let active = true
    translateTexts(missingTexts)
      .then((result) => {
        if (active) {
          setTranslations((current) => ({ ...current, ...result }))
          setTranslateNotice(null)
        }
      })
      .catch((error: unknown) => {
        if (!active) return
        setTranslateNotice(
          translateErrorMessage(error instanceof TranslateError ? error.reason : 'network'),
        )
        setTranslated(false)
      })
    return () => {
      active = false
    }
  }, [missingTexts, wantsTranslation])

  const toggleTranslate = () => {
    if (translateStatus === 'disabled') {
      setTranslateNotice(translateErrorMessage('no-key'))
      return
    }
    const next = !wantsTranslation
    setTranslated(next)
    setTranslateNotice(null)
    updatePrefs((current) => ({ ...current, translated: next }))
  }

  const currentLeague = NEWS_LEAGUES.find((league) => league.id === scope.league) ?? NEWS_LEAGUES[0]
  const orderedTeams = useMemo(() => {
    const teams = [...currentLeague.teams]
    if (favoriteTeam && teams.includes(favoriteTeam)) {
      return [favoriteTeam, ...teams.filter((team) => team !== favoriteTeam)]
    }
    return teams
  }, [currentLeague, favoriteTeam])

  const scopeTitle = scope.kind === 'team' ? scope.team : currentLeague.label
  const key = journalistKey(scope)
  const hidden = new Set(prefs.hiddenJournalists[key] ?? [])
  const journalists: Array<Journalist & { custom: boolean }> = [
    ...(DEFAULT_JOURNALISTS[key] ?? [])
      .filter((journalist) => !hidden.has(journalist.handle))
      .map((journalist) => ({ ...journalist, custom: false })),
    ...(prefs.customJournalists[key] ?? []).map((journalist) => ({ ...journalist, custom: true })),
  ]
    // 같은 계정이 기본·내가 추가에 둘 다 있으면 하나만
    .filter(
      (journalist, index, list) =>
        list.findIndex((item) => item.handle.toLowerCase() === journalist.handle.toLowerCase()) ===
        index,
    )
    .map((journalist, index) => ({ journalist, index }))
    .sort((a, b) => {
      const rank = (handle: string) => {
        const found = TOP_JOURNALIST_HANDLES.indexOf(handle.toLowerCase())
        return found === -1 ? TOP_JOURNALIST_HANDLES.length : found
      }
      return rank(a.journalist.handle) - rank(b.journalist.handle) || a.index - b.index
    })
    .map(({ journalist }) => journalist)
  const showAllJournalists = journalistsExpanded || editingJournalists
  const visibleJournalists = showAllJournalists
    ? journalists
    : journalists.slice(0, JOURNALISTS_PREVIEW_COUNT)
  const hiddenJournalistCount = journalists.length - JOURNALISTS_PREVIEW_COUNT

  const removeJournalist = (journalist: Journalist & { custom: boolean }) => {
    updatePrefs((current) =>
      journalist.custom
        ? {
            ...current,
            customJournalists: {
              ...current.customJournalists,
              [key]: (current.customJournalists[key] ?? []).filter(
                (item) => item.handle !== journalist.handle,
              ),
            },
          }
        : {
            ...current,
            hiddenJournalists: {
              ...current.hiddenJournalists,
              [key]: [...(current.hiddenJournalists[key] ?? []), journalist.handle],
            },
          },
    )
  }

  const resetJournalists = () => {
    updatePrefs((current) => {
      const hiddenJournalists = { ...current.hiddenJournalists }
      delete hiddenJournalists[key]
      return { ...current, hiddenJournalists }
    })
  }

  const isFavoriteScope = Boolean(
    favoriteTeam && scope.kind === 'team' && scope.team === favoriteTeam,
  )

  return (
    <section className="page news-page">
      <div className="news-intro">
        <p className="news-intro-title">📰 현지 뉴스</p>
        <p className="news-intro-text">
          BBC·가디언과 팀 전문 매체 기사를 리그별·팀별로 모아 봐요. 기사를 누르면 앱 안에서 본문을 읽어요.
        </p>
      </div>

      <div className="news-filters">
        <div aria-label="리그" className="news-chips" role="group">
          {favoriteTeam && favoriteLeague && (
            <button
              aria-pressed={isFavoriteScope}
              className="news-chip news-chip--favorite"
              onClick={() =>
                selectScope({ kind: 'team', league: favoriteLeague.id, team: favoriteTeam })
              }
              type="button"
            >
              ⭐ {favoriteTeam}
            </button>
          )}
          {NEWS_LEAGUES.map((league) => (
            <button
              aria-pressed={scope.league === league.id && !isFavoriteScope}
              className="news-chip"
              key={league.id}
              onClick={() => selectScope({ kind: 'league', league: league.id as NewsLeagueId })}
              type="button"
            >
              {league.label}
            </button>
          ))}
        </div>
        {orderedTeams.length > 0 && (
          <div aria-label={`${currentLeague.label} 팀`} className="news-chips" role="group">
            <button
              aria-pressed={scope.kind === 'league'}
              className="news-chip news-chip--small"
              onClick={() => selectScope({ kind: 'league', league: currentLeague.id })}
              type="button"
            >
              리그 전체
            </button>
            {orderedTeams.map((team) => (
              <button
                aria-pressed={scope.kind === 'team' && scope.team === team}
                className="news-chip news-chip--small"
                key={team}
                onClick={() => selectScope({ kind: 'team', league: currentLeague.id, team })}
                type="button"
              >
                {team === favoriteTeam ? `⭐ ${team}` : team}
              </button>
            ))}
          </div>
        )}
      </div>

      <section aria-labelledby="news-journalists-title" className="news-journalists">
        <div className="news-journalists-head">
          <h2 id="news-journalists-title">
            <span aria-hidden="true">𝕏</span> {scopeTitle} 기자 X
          </h2>
          <button
            aria-pressed={editingJournalists}
            className="news-text-button"
            onClick={() => setEditingJournalists((value) => !value)}
            type="button"
          >
            {editingJournalists ? '완료' : '편집'}
          </button>
        </div>
        {journalists.length > 0 ? (
          <ul className="news-journalist-list" id="news-journalist-list">
            {visibleJournalists.map((journalist) => (
              <li key={`${journalist.handle}-${journalist.custom}`}>
                <a
                  className="news-journalist"
                  href={xProfileUrl(journalist.handle)}
                  rel="noreferrer"
                  target="_blank"
                >
                  <span className="news-journalist-name">{journalist.name}</span>
                  <span className="news-journalist-note">
                    @{journalist.handle}
                    {journalist.note && journalist.note !== '내가 추가' ? ` · ${journalist.note}` : ''}
                  </span>
                </a>
                {editingJournalists && (
                  <button
                    aria-label={`${journalist.name} 빼기`}
                    className="news-journalist-remove"
                    onClick={() => removeJournalist(journalist)}
                    type="button"
                  >
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="news-muted">
            아직 모아 둔 기자가 없어요. 편집을 눌러 자주 보는 기자를 더해 보세요.
          </p>
        )}
        {!editingJournalists && hiddenJournalistCount > 0 && (
          <button
            aria-controls="news-journalist-list"
            aria-expanded={journalistsExpanded}
            className="news-journalist-more"
            onClick={() => setJournalistsExpanded((value) => !value)}
            type="button"
          >
            {journalistsExpanded ? '접기' : `더보기 · ${hiddenJournalistCount}명`}
            <svg
              aria-hidden="true"
              className="news-journalist-more-arrow"
              fill="none"
              height="14"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
              width="14"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        )}
        {editingJournalists && (
          <JournalistForm
            onAdd={(journalist) =>
              updatePrefs((current) => ({
                ...current,
                customJournalists: {
                  ...current.customJournalists,
                  [key]: [
                    ...(current.customJournalists[key] ?? []).filter(
                      (item) => item.handle.toLowerCase() !== journalist.handle.toLowerCase(),
                    ),
                    journalist,
                  ],
                },
              }))
            }
            onReset={hidden.size > 0 ? resetJournalists : undefined}
          />
        )}
        <p className="news-muted news-journalists-tip">
          X 글은 앱으로 가져올 수 없어서(유료) 누르면 X에서 바로 열려요.
        </p>
      </section>

      <div className="news-toolbar">
        <p className="news-count">
          {load.status === 'ready' ? `${scopeTitle} 기사 ${items.length}개` : `${scopeTitle} 기사`}
        </p>
        <div className="news-toolbar-actions">
          <button
            aria-pressed={wantsTranslation}
            className="news-translate-toggle"
            disabled={translating}
            onClick={toggleTranslate}
            type="button"
          >
            {translating ? '번역 중…' : wantsTranslation ? '원문으로' : '한글로 보기'}
          </button>
          <button
            aria-label="새로고침"
            className="news-refresh"
            disabled={load.status === 'loading'}
            onClick={reload}
            type="button"
          >
            ↻
          </button>
        </div>
      </div>
      {translateNotice && (
        <p className="news-notice" role="status">
          {translateNotice}
        </p>
      )}

      {load.status === 'loading' && <NewsSkeleton />}
      {load.status === 'error' && (
        <ErrorState
          description="현지 매체에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요."
          onRetry={reload}
          title="기사를 불러오지 못했어요"
        />
      )}
      {load.status === 'ready' && items.length === 0 && (
        <EmptyState
          description="지금은 이 팀 기사가 없어요. 리그 전체를 눌러 보세요."
          title="새 기사가 없어요"
          variant="note"
        />
      )}
      {load.status === 'ready' && items.length > 0 && (
        <ul className="news-list">
          {items.map((item) => {
            const title = wantsTranslation ? (knownTranslations[item.title] ?? item.title) : item.title
            const summary = wantsTranslation
              ? (knownTranslations[item.summary] ?? item.summary)
              : item.summary
            return (
              <li className="news-card" key={item.link}>
                <Link
                  className="news-card-main"
                  state={item}
                  to={`${ROUTES.newsReader}?u=${encodeURIComponent(item.link)}`}
                >
                  <span className="news-card-text">
                    <span className="news-card-title">{title}</span>
                    {summary && <span className="news-card-summary">{summary}</span>}
                  </span>
                  {item.image && (
                    <img
                      alt=""
                      className="news-card-image"
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.style.display = 'none'
                      }}
                      referrerPolicy="no-referrer"
                      src={item.image}
                    />
                  )}
                </Link>
                <div className="news-card-meta">
                  <span className="news-card-source">{item.source}</span>
                  {item.publishedAt && <span>{formatNewsTime(item.publishedAt)}</span>}
                  <a
                    className="news-card-translate"
                    href={item.link}
                    rel="noreferrer"
                    target="_blank"
                  >
                    원문 ↗
                  </a>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {load.status === 'ready' && load.data.sources.length > 0 && (
        <p className="news-sources">
          출처: {[...new Set(load.data.sources.filter((source) => source.ok).map((s) => s.name))].join(' · ') || '없음'}
          {wantsTranslation ? ` · 번역: ${translateEngine === 'deepl' ? 'DeepL' : '구글 번역'}` : ''}
        </p>
      )}
    </section>
  )
}

function JournalistForm({
  onAdd,
  onReset,
}: {
  onAdd: (journalist: Journalist) => void
  onReset?: () => void
}) {
  const [name, setName] = useState('')
  const [handleInput, setHandleInput] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const handle = parseXHandle(handleInput)
    if (!handle) {
      setError('X 아이디를 확인해 주세요. 예: AlasdairGold')
      return
    }
    onAdd({ name: name.trim() || `@${handle}`, handle, note: '내가 추가' })
    setName('')
    setHandleInput('')
    setError(null)
  }

  return (
    <form className="news-journalist-form" onSubmit={submit}>
      <input
        aria-label="기자 이름"
        maxLength={30}
        onChange={(event) => setName(event.target.value)}
        placeholder="이름 (선택)"
        value={name}
      />
      <input
        aria-label="X 아이디 또는 주소"
        autoCapitalize="off"
        autoCorrect="off"
        maxLength={80}
        onChange={(event) => setHandleInput(event.target.value)}
        placeholder="X 아이디 또는 주소"
        spellCheck={false}
        value={handleInput}
      />
      <button className="news-journalist-add" type="submit">
        더하기
      </button>
      {error && <p className="news-form-error">{error}</p>}
      {onReset && (
        <button className="news-text-button news-journalist-reset" onClick={onReset} type="button">
          뺀 기본 기자 되돌리기
        </button>
      )}
    </form>
  )
}

function NewsSkeleton() {
  return (
    <div aria-live="polite" className="news-skeleton" role="status">
      <p className="news-muted">현지 기사를 모으는 중이에요…</p>
      {Array.from({ length: 4 }, (_, index) => (
        <div aria-hidden="true" className="news-skeleton-card" key={index}>
          <span className="news-skeleton-line news-skeleton-line--wide" />
          <span className="news-skeleton-line" />
          <span className="news-skeleton-line news-skeleton-line--short" />
        </div>
      ))}
    </div>
  )
}

export default NewsPage
