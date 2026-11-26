import type { Tokens } from 'marked';
import type { Chapter, SkillDocument, StudyDocument, StudyToken } from './study.types.js';

export function markdownBlock(tokens: StudyToken[] = [], definitions: string[] = []) {
  const headings = tokens.flatMap(token => {
    if (token.type !== 'heading' || !token.anchor) return [];
    return [{ id: token.anchor, text: (token as Tokens.Heading).text }];
  });
  const markdown = tokens.map(token => token.raw).join('');
  return { markdown: markdown && definitions.length ? markdown + '\n\n' + definitions.join('\n') : markdown, headings };
}

export function chapterIndex(chapter: Chapter) {
  return {
    id: chapter.id,
    label: chapter.label,
    itemCount: chapter.items.length,
    anchors: [
      ...headingIds(chapter.body),
      ...chapter.items.flatMap(item => [item.id, ...headingIds(item.body)]),
    ],
  };
}

function headingIds(tokens: StudyToken[]) {
  return tokens.flatMap(token => token.anchor ? [token.anchor] : []);
}

export function documentResponse<T extends StudyDocument | SkillDocument>({ tokens, ...document }: T) {
  return { ...document, body: markdownBlock(tokens) };
}

export function chapterResponse({ items, companion, ...chapter }: Chapter, definitions: string[]) {
  return {
    ...chapter,
    body: markdownBlock(chapter.body, definitions),
    companion: companion && { ...companion, topics: companion.topics?.map(documentResponse) },
    items: items.map(({ body, companion: supplement, ...item }) => ({
      ...item,
      body: markdownBlock(body, definitions),
      companion: supplement && {
        related: supplement.related,
        source: supplement.source,
        url: supplement.url,
        checklistSource: supplement.checklistSource,
        checklist: supplement.checklist && markdownBlock(supplement.checklist),
        extra: supplement.extra && markdownBlock(supplement.extra, supplement.extraDefinitions),
      },
    })),
  };
}
