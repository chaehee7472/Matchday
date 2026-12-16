import { useEffect, useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { ErrorState } from '../components/common'
import { googleTranslateUrl } from '../constants/news'
import {
  TranslateError,
  articleErrorMessage,
  checkTranslateEnabled,
  fetchArticle,
  formatNewsTime,
  getTranslationCache,
  loadNewsPrefs,
  saveNewsPrefs,
  translateErrorMessage,
  translateTexts,
  type ArticleBody,
  type NewsItem,
  type TranslateEngine,
  type TranslateStatus,
} from '../utils/news'
import './NewsPage.css'
import './NewsReaderPage.css'

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; article: ArticleBody }
  | { status: 'error'; reason: string }

function isNewsItem(value: unknown): value is NewsItem {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as NewsItem).title === 'string' &&
    typeof (value as NewsItem).link === 'string'
  )
}

function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function NewsReaderPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const url = params.get('u') ?? ''
  const item = isNewsItem(location.state) && location.state.link === url ? location.state : null
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [retryKey, setRetryKey] = useState(0)
  const [translateStatus, setTranslateStatus] = useState<TranslateStatus>('unknown')
  const [translateEngine, setTranslateEngine] = useState<TranslateEngine>('google')
  const [translated, setTranslated] = useState(() => loadNewsPrefs().translated === true)
  const [translations, setTranslations] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    if (!url) return
    fetchArticle(url)
      .then((article) => {
        if (active) setLoad({ status: 'ready', article })
      })
      .catch((error: unknown) => {
        if (active) {
          setLoad({ status: 'error', reason: error instanceof Error ? error.message : 'network' })
        }
      })
    return () => {
      active = false
    }
  }, [url, retryKey])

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

  const title =
    load.status === 'ready' && load.article.title ? load.article.title : (item?.title ?? '')
  const paragraphs = useMemo(
    () =>
      load.status === 'ready'
        ? load.article.paragraphs
        : load.status === 'error' && item?.summary
          ? [item.summary]
          : [],
    [load, item],
  )
  const texts = useMemo(
    () => [title, ...paragraphs.map((text) => text.replace(/^## /, ''))].filter(Boolean),
    [title, paragraphs],
  )
  const known = useMemo(() => ({ ...getTranslationCache(), ...translations }), [translations])
  const missing = useMemo(() => texts.filter((text) => !known[text]), [texts, known])
  const wantsTranslation = translated && translateStatus === 'enabled'
  const translating = wantsTranslation && missing.length > 0 && !notice

  useEffect(() => {
    if (!wantsTranslation || missing.length === 0) return
    let active = true
    translateTexts(missing)
      .then((result) => {
        if (active) setTranslations((current) => ({ ...current, ...result }))
      })
      .catch((error: unknown) => {
        if (!active) return
        setNotice(translateErrorMessage(error instanceof TranslateError ? error.reason : 'network'))
        setTranslated(false)
      })
    return () => {
      active = false
    }
  }, [missing, wantsTranslation])

  const toggleTranslate = () => {
    if (translateStatus === 'disabled') {
      setNotice(translateErrorMessage('no-key'))
      return
    }
    const next = !wantsTranslation
    setTranslated(next)
    setNotice(null)
    saveNewsPrefs({ ...loadNewsPrefs(), translated: next })
  }

  const show = (text: string) => (wantsTranslation ? (known[text] ?? text) : text)

  if (!url) {
    return (
      <section className="page news-reader">
        <ErrorState description="뉴스 탭에서 기사를 다시 골라 주세요." title="기사 주소가 없어요" />
      </section>
    )
  }

  const image = load.status === 'ready' ? (load.article.image ?? item?.image) : item?.image
  const author = load.status === 'ready' ? load.article.author : null

  return (
    <article className="page news-reader">
      <div className="news-reader-top">
        <span className="news-reader-source">{item?.source ?? hostLabel(url)}</span>
        {item?.publishedAt && <span>{formatNewsTime(item.publishedAt)}</span>}
        <button
          aria-pressed={wantsTranslation}
          className="news-translate-toggle news-reader-translate"
          disabled={translating}
          onClick={toggleTranslate}
          type="button"
        >
          {translating ? '번역 중…' : wantsTranslation ? '원문으로' : '한글로 보기'}
        </button>
      </div>
      {title && <h1 className="news-reader-title">{show(title)}</h1>}
      {author && <p className="news-reader-author">{author}</p>}
      {notice && (
        <p className="news-notice" role="status">
          {notice}
        </p>
      )}
      {image && (
        <img
          alt=""
          className="news-reader-image"
          onError={(event) => {
            event.currentTarget.style.display = 'none'
          }}
          referrerPolicy="no-referrer"
          src={image}
        />
      )}

      {load.status === 'loading' && (
        <div aria-live="polite" className="news-reader-loading" role="status">
          <p className="news-muted">본문을 가져오는 중이에요…</p>
          {Array.from({ length: 5 }, (_, index) => (
            <span aria-hidden="true" className="news-skeleton-line news-skeleton-line--wide" key={index} />
          ))}
        </div>
      )}
      {load.status === 'error' && (
        <p className="news-reader-error">{articleErrorMessage(load.reason)}</p>
      )}

      {paragraphs.length > 0 && (
        <div className="news-reader-body">
          {paragraphs.map((text, index) =>
            text.startsWith('## ') ? (
              <h2 key={index}>{show(text.slice(3))}</h2>
            ) : (
              <p key={index}>{show(text)}</p>
            ),
          )}
        </div>
      )}

      <div className="news-reader-actions">
        {load.status === 'error' && load.reason === 'network' && (
          <button className="news-text-button" onClick={() => {
            setLoad({ status: 'loading' })
            setRetryKey((value) => value + 1)
          }} type="button">
            다시 시도
          </button>
        )}
        <a className="news-reader-link" href={url} rel="noreferrer" target="_blank">
          원문 사이트에서 보기 ↗
        </a>
        <a
          className="news-reader-link news-reader-link--translate"
          href={googleTranslateUrl(url)}
          rel="noreferrer"
          target="_blank"
        >
          번역해서 열기 ↗
        </a>
      </div>
      {load.status === 'ready' && (
        <p className="news-sources">
          본문 출처: {item?.source ?? hostLabel(url)}
          {wantsTranslation ? ` · 번역: ${translateEngine === 'deepl' ? 'DeepL' : '구글 번역'}` : ''}
          <br />
          사진·영상·표는 빠질 수 있어요. 개인 열람용이에요.
        </p>
      )}
    </article>
  )
}

export default NewsReaderPage
