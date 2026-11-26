import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSheets, rawReadme, readme, repository } from './content.js';
import { addSkills, fetchSkills, parseSkills } from './skills.js';
import type { StudySnapshot } from './study.types.js';

type ReadmeCache = { markdown: string; updatedAt: string };
type SkillsCache = Awaited<ReturnType<typeof fetchSkills>>;

@Injectable()
export class StudyService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StudyService.name);
  private readonly cache = resolve(process.env.DATA_DIR || fileURLToPath(new URL('../.data', import.meta.url)));
  private readonly refreshMinutes = Number(process.env.REFRESH_MINUTES ?? 60);
  private readme?: StudySnapshot;
  private skills?: ReturnType<typeof parseSkills>;
  private snapshot?: StudySnapshot;
  private refreshing?: Promise<void>;
  private timer?: NodeJS.Timeout;
  private readonly refreshOnSignal = () => { void this.refresh(); };

  async onModuleInit() {
    const interval = this.refreshMinutes * 60_000;
    if (!Number.isFinite(interval) || interval < 0 || interval > 2_147_483_647) {
      throw new Error('REFRESH_MINUTES must be a nonnegative interval within Node’s timer range.');
    }
    [this.readme, this.skills] = await Promise.all([
      this.load('readme.json', (cached: ReadmeCache) => this.buildReadme(cached)),
      this.load('skills.json', (cached: SkillsCache) => parseSkills(cached)),
    ]);
    if (this.readme) this.snapshot = addSkills(this.readme, this.skills);
    if (interval > 0) this.timer = setInterval(this.refreshOnSignal, interval).unref();
    process.on('SIGHUP', this.refreshOnSignal);
    void this.refresh();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
    process.off('SIGHUP', this.refreshOnSignal);
  }

  isReady(): boolean {
    return this.snapshot !== undefined;
  }

  async current(): Promise<StudySnapshot> {
    if (!this.snapshot || !this.skills) await this.refreshing;
    if (!this.snapshot) throw new ServiceUnavailableException('Study sheets are temporarily unavailable.');
    return this.snapshot;
  }

  private buildReadme({ markdown, updatedAt }: ReadmeCache): StudySnapshot {
    return { ...parseSheets(markdown), updatedAt, source: { repository, readme, rawReadme } };
  }

  private async load<T, R>(name: string, parse: (data: T) => R): Promise<R | undefined> {
    try {
      return parse(JSON.parse(await readFile(join(this.cache, name), 'utf8')));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') this.logger.warn('Ignoring unreadable ' + name, error);
      return undefined;
    }
  }

  private async persist(name: string, data: object) {
    const file = join(this.cache, name);
    const temporary = file + '.' + process.pid + '.tmp';
    try {
      await mkdir(this.cache, { recursive: true });
      await writeFile(temporary, JSON.stringify(data));
      await rename(temporary, file);
    } catch (error) {
      this.logger.warn('Could not persist ' + name, error);
    }
  }

  private async updateReadme() {
    const response = await fetch(rawReadme, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('GitHub returned HTTP ' + response.status);
    const cache = { markdown: await response.text(), updatedAt: new Date().toISOString() };
    const next = this.buildReadme(cache);
    this.snapshot = addSkills(next, this.skills);
    this.readme = next;
    await this.persist('readme.json', cache);
  }

  private async updateSkills() {
    const cache = await fetchSkills();
    const next = parseSkills(cache);
    if (this.readme) this.snapshot = addSkills(this.readme, next);
    this.skills = next;
    await this.persist('skills.json', cache);
  }

  private refresh(): Promise<void> {
    return this.refreshing ??= Promise.all([
      this.updateReadme().catch(error => this.logger.warn('Summary refresh failed', error)),
      this.updateSkills().catch(error => this.logger.warn('Codex Skills refresh failed', error)),
    ]).then(() => {}).finally(() => { this.refreshing = undefined; });
  }
}
