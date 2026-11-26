import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'highlight.js/styles/github.css';
import './styles.css';
import { headingParts, overviewId } from '../../shared/sheets.mjs';
import { useApi } from './api.js';
import { Chapter, Loading, Overview, SearchResults, chapterTitle, hash } from './study-views.jsx';

const defaultChapter = '2-creating-and-destroying-objects';
const github = 'https://github.com/HugoMatilla/Effective-JAVA-Summary';

function routeFromHash() {
  try {
    return decodeURIComponent(location.hash.slice(1)) || defaultChapter;
  } catch {
    return defaultChapter;
  }
}

function App() {
  const index = useApi('/api/sheets');
  const [route, setRoute] = useState(routeFromHash);
  const [search, setSearch] = useState('');
  const navigation = useRef(null);
  const searchInput = useRef(null);
  const query = search.trim();
  const chapters = index.data?.chapters;
  const activeChapter = chapters?.find(chapter => chapter.id === route || chapter.anchors.includes(route));
  const anchors = useMemo(() => new Set([
    overviewId,
    ...(chapters ?? []).flatMap(chapter => [chapter.id, ...chapter.anchors]),
  ]), [chapters]);

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 760px)');
    if (mobile.matches) navigation.current.open = false;
    const onHashChange = () => {
      if (location.hash === '#content') return;
      setRoute(routeFromHash());
      setSearch('');
      if (mobile.matches) navigation.current.open = false;
    };
    const onKeyDown = event => {
      if (event.key === '/' && !event.ctrlKey && !event.altKey && !event.metaKey &&
          !event.target.matches('input, textarea, [contenteditable]')) {
        event.preventDefault();
        searchInput.current.focus();
      }
    };
    window.addEventListener('hashchange', onHashChange);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  function handleLink(event) {
    const href = event.target.closest('a')?.getAttribute('href');
    if (!href?.startsWith('#') || href === '#content' || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setSearch('');
    if (window.matchMedia('(max-width: 760px)').matches) navigation.current.open = false;
  }

  function handleSearch(event) {
    setSearch(event.target.value);
    window.scrollTo(0, 0);
  }

  return (
    <div onClick={handleLink}>
      <a className="skip" href="#content">Skip to content</a>
      <header className="topbar">
        <a className="brand" href={hash(overviewId)}>
          <span className="brand-icon" aria-hidden="true">{'{ }'}</span>
          <span>Effective Java <small>Study Sheets</small></span>
        </a>
        <div className="tools">
          <label className="search">
            <span aria-hidden="true">⌕</span>
            <input ref={searchInput} type="search" aria-label="Search all sheets" placeholder="Search all sheets" maxLength={160} value={search} onChange={handleSearch} />
            <kbd aria-hidden="true">/</kbd>
          </label>
          <a className="source" href={index.data?.source.repository ?? github}>GitHub source</a>
        </div>
      </header>
      <div className="layout">
        <aside className="sidebar">
          <details ref={navigation} id="navigation" open>
            <summary>Study sheets <span id="chapter-count">{chapters?.length}</span></summary>
            <nav aria-label="Study sheets" id="chapters">
              <a className="chapter-link overview-link" href={hash(overviewId)} aria-current={!query && !activeChapter ? 'page' : undefined}>
                <span className="chapter-number" aria-hidden="true">≡</span>Overview
              </a>
              {chapters?.map(chapter => (
                <a key={chapter.id} className="chapter-link" href={hash(chapter.id)} aria-current={!query && activeChapter?.id === chapter.id ? 'page' : undefined}>
                  <span className="chapter-number">{headingParts(chapter.label)[0].padStart(2, '0')}</span>
                  {chapterTitle(chapter.label)}
                </a>
              ))}
            </nav>
          </details>
        </aside>
        <main id="content" tabIndex={-1}>
          <div id="view">
            {query ? <SearchResults query={query} /> : (
              <Loading resource={index} label="study sheets">
                {() => activeChapter
                  ? <Chapter id={activeChapter.id} route={route} anchors={anchors} />
                  : <Overview chapters={chapters} anchors={anchors} />}
              </Loading>
            )}
          </div>
          <footer>Based on Hugo Matilla’s summary of <i>Effective Java, 2nd Edition</i> by Joshua Bloch.</footer>
        </main>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
