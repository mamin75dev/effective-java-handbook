import { marked } from 'marked';
import type { Token, Tokens } from 'marked';
import type { Chapter, StudyItem, StudyToken } from './study.types.js';
import GithubSlugger from 'github-slugger';
import { overviewId } from './headings.js';

export const repository = 'https://github.com/HugoMatilla/Effective-JAVA-Summary';
export const readme = repository + '/blob/master/README.md';
export const rawReadme = 'https://raw.githubusercontent.com/HugoMatilla/Effective-JAVA-Summary/master/README.md';

function plainHeading(tokens: Token[]): string {
  return tokens.map(token => {
    if ('tokens' in token && Array.isArray(token.tokens)) return plainHeading(token.tokens);
    return 'text' in token && typeof token.text === 'string' ? token.text : '';
  }).join('');
}

export function parseSheets(markdown: string) {
  const tokens = marked.lexer(markdown);
  const slugger = new GithubSlugger();
  const sections: Chapter[] = [];
  const intro: StudyToken[] = [];
  const definitions: string[] = [];
  let section: Chapter | undefined;
  let item: StudyItem | undefined;

  for (const token of tokens) {
    if (token.type === 'def') {
      definitions.push(token.raw);
      continue;
    }
    if (token.type === 'heading') {
      const heading = token as Tokens.Heading;
      const label = plainHeading(heading.tokens);
      const id = slugger.slug(label);
      if (heading.depth === 1) {
        section = { id, label, body: [], items: [] };
        sections.push(section);
        item = undefined;
        continue;
      }
      if (heading.depth === 2 && section) {
        item = { id, label, body: [] };
        section.items.push(item);
        continue;
      }
      (token as StudyToken).anchor = id;
    }
    (item?.body ?? section?.body ?? intro).push(token);
  }

  const overview = sections.find(sheet => sheet.id === overviewId);
  const chapters = sections.filter(sheet => sheet !== overview);
  if (!chapters.length || !chapters.some(chapter => chapter.items.length)) {
    throw new Error('The README has no chapters with numbered items.');
  }
  return { intro, overview, chapters, definitions };
}
