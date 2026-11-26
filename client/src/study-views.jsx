import { useEffect, useState } from 'react';
import { headingParts } from '../../shared/sheets.mjs';
import { useApi } from './api.js';
import { Markdown } from './markdown.jsx';

export function hash(id) {
  return '#' + encodeURIComponent(id);
}

export function chapterTitle(label) {
  const [, title] = headingParts(label);
  return title === title.toUpperCase() ? title.toLowerCase() : title;
}

export function Loading({ resource, label, children }) {
  if (resource.loading) return <p className="notice" role="status">Loading {label}…</p>;
  if (resource.error) return <p className="notice" role="alert">Could not load {label}. Try reloading the page shortly.</p>;
  return children(resource.data);
}

function Hero({ title, context, metadata, chapter, children }) {
  return (
    <header className={chapter ? 'hero chapter-hero' : 'hero'}>
      <p className="eyebrow">{context}</p>
      <h1>{title}</h1>
      <div className="hero-tools"><span className="meta">{metadata}</span>{children}</div>
    </header>
  );
}

function CompanionDocument({ title, document }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <details className="companion-document" onToggle={event => event.currentTarget.open && setLoaded(true)}>
      <summary>{title}</summary>
      {loaded && (
        <div className="companion-content">
          <Markdown tokens={document.tokens} source={document.source} />
          <a href={document.source.readme}>Read on GitHub</a>
        </div>
      )}
    </details>
  );
}

export function Overview({ chapters, anchors }) {
  const overview = useApi('/api/overview');
  const skills = useApi('/api/skills');
  const itemCount = chapters.reduce((total, chapter) => total + chapter.itemCount, 0);
  return (
    <>
      <Hero title="Table of contents" context="Effective Java / Overview" metadata={`${chapters.length} chapters · ${itemCount} items`} />
      <div className="overview-grid">
        {chapters.map(chapter => (
          <a className="overview-card" key={chapter.id} href={hash(chapter.id)}>
            <span className="eyebrow">Chapter {headingParts(chapter.label)[0]}</span>
            <h2 className="chapter-title">{chapterTitle(chapter.label)}</h2>
            <span className="meta">{chapter.itemCount} items</span>
          </a>
        ))}
      </div>
      <Loading resource={skills} label="Codex skills">
        {({ skills }) => skills.length > 0 && (
          <section className="skills-section">
            <h2 className="section-heading">Codex skills</h2>
            {skills.map(skill => <CompanionDocument key={skill.id} title={skill.id} document={skill} />)}
          </section>
        )}
      </Loading>
      <Loading resource={overview} label="source notes">
        {({ intro, contents, source }) => (
          <details className="source-notes">
            <summary>Original README introduction and contents</summary>
            <Markdown tokens={intro} source={source} anchors={anchors} />
            <Markdown tokens={contents} source={source} anchors={anchors} />
          </details>
        )}
      </Loading>
    </>
  );
}

function ChapterCompanion({ companion }) {
  return (
    <section className="chapter-companion">
      <h2 className="section-heading">Codex skill and references</h2>
      <div className="companion-links">
        <a href={companion.skillUrl}>{companion.skill}</a>
        {companion.referenceUrl && <a href={companion.referenceUrl}>Chapter reference</a>}
      </div>
      {companion.topics?.map(topic => <CompanionDocument key={topic.title} title={topic.title} document={topic} />)}
    </section>
  );
}

function ItemCompanion({ companion }) {
  return (
    <aside className="item-companion">
      <h3 className="section-heading">{companion.checklist ? 'Codex skill checklist' : 'Related concurrency guides'}</h3>
      <Markdown tokens={companion.checklist} source={companion.checklistSource} />
      {companion.related?.length > 0 && (
        <div className="companion-links">
          {companion.related.map(guide => <a key={guide.url} href={guide.url}>{guide.title}</a>)}
        </div>
      )}
      {companion.extra?.length > 0 && (
        <details className="companion-document">
          <summary>Additional reference notes</summary>
          <Markdown tokens={companion.extra} source={companion.source} />
          <a href={companion.url}>View reference on GitHub</a>
        </details>
      )}
    </aside>
  );
}

function ItemCard({ item, expanded, source, anchors }) {
  const [number, title] = headingParts(item.label);
  const [loaded, setLoaded] = useState(expanded);
  return (
    <details id={item.id} className="item-card" open={expanded || undefined} onToggle={event => event.currentTarget.open && setLoaded(true)}>
      <summary className="item-summary">
        <span className="item-number">{number.padStart(2, '0')}</span>
        <span className="item-label">{title}</span>
        <span className="chevron" aria-hidden="true" />
      </summary>
      {loaded && (
        <div className="item-body">
          <Markdown tokens={item.body} source={source} anchors={anchors} />
          {item.companion && <ItemCompanion companion={item.companion} />}
          <div className="item-links">
            <a href={hash(item.id)}>Item permalink</a>
            <a href={source.readme + hash(item.id)}>View on GitHub</a>
          </div>
        </div>
      )}
    </details>
  );
}

function ChapterContent({ chapter, source, route, anchors }) {
  const directItem = chapter.items.find(item => item.id === route || item.body.some(token => token.anchor === route));
  const [number] = headingParts(chapter.label);

  useEffect(() => {
    if (!location.hash || location.hash === '#content') return;
    const target = document.getElementById(route) ?? document.getElementById('view');
    target?.scrollIntoView();
  }, [route]);

  return (
    <>
      <Hero chapter title={chapterTitle(chapter.label)} context={`Study sheets / Chapter ${number}`} metadata={`${chapter.items.length} items`}>
        <a href={source.readme + hash(chapter.id)} className="outline-link">View chapter on GitHub</a>
      </Hero>
      {chapter.companion && <ChapterCompanion companion={chapter.companion} />}
      <div className="reader-grid">
        <section className="items">
          <h2 className="section-heading">Study items</h2>
          <Markdown tokens={chapter.body} source={source} anchors={anchors} />
          {chapter.items.map((item, index) => (
            <ItemCard key={item.id} item={item} source={source} anchors={anchors} expanded={directItem ? directItem === item : index === 0} />
          ))}
        </section>
        <nav className="toc" aria-label="On this sheet">
          <h2 className="section-heading">On this sheet</h2>
          {chapter.items.map(item => {
            const [itemNumber, title] = headingParts(item.label);
            return <a key={item.id} href={hash(item.id)}><span>{itemNumber}</span>{title}</a>;
          })}
        </nav>
      </div>
    </>
  );
}

export function Chapter({ id, route, anchors }) {
  const resource = useApi('/api/sheets/' + encodeURIComponent(id));
  return (
    <Loading resource={resource} label="this study sheet">
      {({ chapter, source }) => <ChapterContent key={route} chapter={chapter} source={source} route={route} anchors={anchors} />}
    </Loading>
  );
}

export function SearchResults({ query }) {
  const search = useApi('/api/search?' + new URLSearchParams({ q: query }), 180);
  return (
    <Loading resource={search} label="search results">
      {({ results }) => (
        <>
          <Hero title="Search results" context="Study sheets" metadata={`${results.length} ${results.length === 1 ? 'result' : 'results'}`} />
          {!results.length && <p className="notice">No study items match “{query}”.</p>}
          {results.map(result => (
            <a key={result.id} className="search-result" href={hash(result.id)}>
              <span className="eyebrow chapter-title">{chapterTitle(result.chapter.label)}</span>
              <strong>{result.label}</strong>
            </a>
          ))}
        </>
      )}
    </Loading>
  );
}
