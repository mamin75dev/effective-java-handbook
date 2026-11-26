import { BadRequestException, Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { StudyService } from './study.service.js';
import { chapterIndex, chapterResponse, documentResponse, markdownBlock } from './study.presenter.js';

@Controller('api')
export class StudyController {
  constructor(private readonly study: StudyService) {}

  @Get('sheets')
  async list() {
    const { chapters, source, updatedAt } = await this.study.current();
    return {
      source,
      updatedAt,
      chapters: chapters.map(chapterIndex),
    };
  }

  @Get('sheets/:id')
  async chapter(@Param('id') id: string) {
    const { chapters, source, definitions } = await this.study.current();
    const chapter = chapters.find(candidate => candidate.id === id);
    if (!chapter) throw new NotFoundException('Chapter not found.');
    return { chapter: chapterResponse(chapter, definitions), source };
  }

  @Get('overview')
  async overview() {
    const { intro, overview, source, definitions } = await this.study.current();
    return { intro: markdownBlock(intro, definitions), contents: markdownBlock(overview?.body, definitions), source };
  }

  @Get('skills')
  async skills() {
    const { skills } = await this.study.current();
    return { skills: (skills ?? []).map(documentResponse) };
  }

  @Get('search')
  async search(@Query('q') query: unknown) {
    if (typeof query !== 'string' || !query.trim() || query.length > 160) {
      throw new BadRequestException('Provide a search query between 1 and 160 characters.');
    }
    const terms = query.trim().toLowerCase().split(/\s+/);
    const { chapters } = await this.study.current();
    const results = chapters.flatMap(chapter => chapter.items.flatMap(item => {
      const { checklist = [], extra = [], related = [] } = item.companion ?? {};
      const text = [
        chapter.label, item.label,
        ...[...item.body, ...checklist, ...extra].map(token => token.raw),
        ...related.map(guide => guide.title),
      ].join(' ').toLowerCase();
      return terms.every(term => text.includes(term))
        ? [{ id: item.id, label: item.label, chapter: { id: chapter.id, label: chapter.label } }]
        : [];
    }));
    return { results };
  }
}
