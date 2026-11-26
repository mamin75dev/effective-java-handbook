import { marked } from 'marked';
import GithubSlugger from 'github-slugger';
import { overviewId } from '../shared/sheets.mjs';

export const repository = 'https://github.com/HugoMatilla/Effective-JAVA-Summary';
export const readme = repository + '/blob/master/README.md';
export const rawReadme = 'https://raw.githubusercontent.com/HugoMatilla/Effective-JAVA-Summary/master/README.md';

function plainHeading(tokens) {
  return tokens.map(token => token.tokens ? plainHeading(token.tokens) : token.text ?? '').join('');
}

export function parseSheets(markdown) {
  const tokens = marked.lexer(markdown);
  const slugger = new GithubSlugger();
  const sections = [];
  const intro = [];
  let section;
  let item;

  for (const token of tokens) {
    if (token.type === 'heading') {
      const label = plainHeading(token.tokens);
      const id = slugger.slug(label);
      if (token.depth === 1) {
        section = { id, label, heading: token, body: [], items: [] };
        sections.push(section);
        item = undefined;
        continue;
      }
      if (token.depth === 2 && section) {
        item = { id, label, heading: token, body: [] };
        section.items.push(item);
        continue;
      }
      token.anchor = id;
    }
    (item?.body ?? section?.body ?? intro).push(token);
  }

  const overview = sections.find(sheet => sheet.id === overviewId);
  const chapters = sections.filter(sheet => sheet !== overview);
  if (!chapters.length || !chapters.some(chapter => chapter.items.length)) {
    throw new Error('The README has no chapters with numbered items.');
  }
  return { intro, overview, chapters };
}
