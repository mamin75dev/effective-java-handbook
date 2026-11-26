import { marked } from 'marked';
import type { Tokens } from 'marked';
import type { MarkdownSource, StudyDocument, StudyItem, StudySnapshot, StudyToken } from './study.types.js';
import { headingParts } from './headings.js';
import { parseSheets } from './content.js';

const repository = 'https://github.com/sherman/codex-skills';
const treeUrl = 'https://api.github.com/repos/sherman/codex-skills/git/trees/master?recursive=1';
const rawBase = 'https://raw.githubusercontent.com/sherman/codex-skills/';
const core = 'skills/effective-java-core/';
const concurrency = 'skills/effective-java-concurrency/';
const concurrencyTopics = {
  'shared-state': 'Shared state and synchronization',
  'thread-pools': 'Executors and thread pools',
  'tasks-and-context': 'Task lifecycle and context',
  'review-and-testing': 'Review and verification',
};
const topicsByItem: Record<string, string[]> = {
  66: ['shared-state', 'review-and-testing'],
  67: ['shared-state'],
  68: ['thread-pools', 'tasks-and-context'],
  69: ['shared-state', 'tasks-and-context'],
  70: ['shared-state', 'review-and-testing'],
  71: ['shared-state'],
  72: ['shared-state', 'review-and-testing'],
  73: ['thread-pools'],
};

async function checkedFetch(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Codex Skills returned HTTP ' + response.status);
  return response;
}

export interface SkillsCache {
  revision: string;
  documents: Record<string, string>;
}

interface GitTree {
  sha: string;
  truncated: boolean;
  tree: { path: string; type: string }[];
}

export async function fetchSkills(): Promise<SkillsCache> {
  const signal = AbortSignal.timeout(12000);
  const tree: GitTree = await (await checkedFetch(treeUrl, signal)).json();
  if (tree.truncated || !/^[a-f0-9]{40}$/.test(tree.sha)) {
    throw new Error('The Codex Skills file list is incomplete.');
  }
  const skillFiles = [core + 'SKILL.md', concurrency + 'SKILL.md'];
  const topicFiles = Object.keys(concurrencyTopics).map(topic => concurrency + 'references/' + topic + '.md');
  const paths = new Set(tree.tree.filter(entry => entry.type === 'blob').map(entry => entry.path));
  const coreReferences = [...paths].filter(path => /^skills\/effective-java-core\/references\/(?:0[2-9]|11)-[a-z0-9-]+\.md$/.test(path));
  const selected = [...skillFiles, ...topicFiles, ...coreReferences];
  if (!selected.every(path => paths.has(path))) throw new Error('A required Effective Java skill file is missing.');
  const documents = Object.fromEntries(await Promise.all(selected.map(async path => {
    const source = await checkedFetch(rawBase + tree.sha + '/' + path, signal);
    return [path, await source.text()];
  })));
  return { revision: tree.sha, documents };
}

function documentContent(snapshot: SkillsCache, path: string) {
  const markdown = snapshot.documents[path];
  if (typeof markdown !== 'string' || !markdown.trim()) {
    throw new Error('Missing Markdown for ' + path);
  }
  const text = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
  return {
    tokens: marked.lexer(text),
    source: {
      readme: repository + '/blob/' + snapshot.revision + '/' + path,
      rawReadme: rawBase + snapshot.revision + '/' + path,
    },
  };
}

function checklistFrom(tokens: StudyToken[]) {
  const start = tokens.findIndex(token => token.type === 'heading' && token.text === 'Checklist by item');
  if (start === -1) throw new Error('The core skill has no numbered checklist.');
  const entries = new Map<string, StudyToken[]>();
  for (const token of tokens.slice(start + 1)) {
    if (token.type === 'heading' && token.depth <= 2) break;
    if (token.type !== 'list') continue;
    for (const item of (token as Tokens.List).items) {
      const match = /^(\d+):\s+([\s\S]+)$/.exec(item.text);
      if (match) entries.set(match[1], marked.lexer(match[2]));
    }
  }
  if (!entries.size) throw new Error('The core skill checklist is empty.');
  return entries;
}

export function parseSkills(snapshot: SkillsCache) {
  if (!/^[a-f0-9]{40}$/.test(snapshot.revision)) throw new Error('Invalid Codex Skills revision.');
  const coreSkill = {
    id: 'effective-java-core',
    ...documentContent(snapshot, core + 'SKILL.md'),
  };
  const concurrencySkill = {
    id: 'effective-java-concurrency',
    ...documentContent(snapshot, concurrency + 'SKILL.md'),
  };
  const references = new Map<string, { source: MarkdownSource; items: Map<string, StudyItem>; definitions: string[] }>();
  for (const path of Object.keys(snapshot.documents).filter(path => path.startsWith(core + 'references/'))) {
    const document = documentContent(snapshot, path);
    const { chapters: [chapter], definitions } = parseSheets(snapshot.documents[path]);
    const [number] = headingParts(chapter.label);
    references.set(number, {
      source: document.source,
      definitions,
      items: new Map(chapter.items.map(item => [headingParts(item.label)[0], item])),
    });
  }
  const topics = new Map<string, StudyDocument>(Object.entries(concurrencyTopics).map(([id, title]) => [id, {
    title,
    ...documentContent(snapshot, concurrency + 'references/' + id + '.md'),
  }]));
  return { coreSkill, concurrencySkill, checklist: checklistFrom(coreSkill.tokens), references, topics };
}

function normalizeBlock(token: StudyToken) {
  return token.raw.replace(/\s+/g, ' ').trim();
}

export function addSkills(sheets: StudySnapshot, skills?: ReturnType<typeof parseSkills>): StudySnapshot {
  if (!skills) return sheets;
  const chapters = sheets.chapters.map(chapter => {
    const [number] = headingParts(chapter.label);
    const isConcurrency = number === '10';
    const skill = isConcurrency ? skills.concurrencySkill : skills.coreSkill;
    const reference = skills.references.get(number);
    const items = chapter.items.map(item => {
      const [itemNumber] = headingParts(item.label);
      const checklist = skills.checklist.get(itemNumber);
      const checklistSource = checklist ? skills.coreSkill.source : undefined;
      const related = (topicsByItem[itemNumber] ?? []).flatMap(id => {
        const topic = skills.topics.get(id);
        return topic ? [{ title: topic.title, url: topic.source.readme }] : [];
      });
      const companionItem = reference?.items.get(itemNumber);
      if (reference && companionItem) {
        const original = new Set(item.body.map(normalizeBlock));
        const extra = companionItem.body.filter(token => token.type !== 'space' && !original.has(normalizeBlock(token)));
        if (extra.length) {
          const url = reference.source.readme + '#' + encodeURIComponent(companionItem.id);
          return { ...item, companion: { checklist, checklistSource, related, extra, extraDefinitions: reference.definitions, source: reference.source, url } };
        }
      }
      return checklist || related.length ? { ...item, companion: { checklist, checklistSource, related } } : item;
    });
    return {
      ...chapter,
      items,
      companion: {
        skill: skill.id,
        skillUrl: skill.source.readme,
        referenceUrl: reference?.source.readme,
        topics: isConcurrency ? [...skills.topics.values()] : undefined,
      },
    };
  });
  return { ...sheets, chapters, skills: [skills.coreSkill, skills.concurrencySkill] };
}
