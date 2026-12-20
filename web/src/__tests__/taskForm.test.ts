import { describe, expect, it } from 'vitest';
import {
  buildTaskPayload,
  EMPTY_TASK_FORM,
  formatArtifactLines,
  parseArtifactLines,
} from '../utils/taskForm';

describe('task form helpers', () => {
  it('разбирает артефакты из строк разного формата', () => {
    expect(parseArtifactLines('https://example.com/pr/1')).toEqual([
      { type: 'link', url: 'https://example.com/pr/1', label: 'https://example.com/pr/1' },
    ]);
    expect(parseArtifactLines('https://example.com/pr/1 | Pull request')).toEqual([
      { type: 'link', url: 'https://example.com/pr/1', label: 'Pull request' },
    ]);
    expect(parseArtifactLines('pr | https://example.com/pr/1 | PR | проверено тестами')).toEqual([
      {
        type: 'pr',
        url: 'https://example.com/pr/1',
        label: 'PR',
        summary: 'проверено тестами',
      },
    ]);
    expect(parseArtifactLines('\n\n')).toEqual([]);
  });

  it('форматирует артефакты для предзаполнения формы', () => {
    const lines = formatArtifactLines([
      { type: 'pr', url: 'https://example.com/pr/1', label: 'PR' },
      { type: 'link', url: 'https://example.com/report', label: 'Отчёт', summary: 'CI' },
    ]);
    expect(lines).toContain('pr | https://example.com/pr/1 | PR');
    expect(lines).toContain('link | https://example.com/report | Отчёт | CI');
    expect(parseArtifactLines(lines)[0]).toMatchObject({ type: 'pr', label: 'PR' });
  });

  it('валидирует обязательные поля и собирает payload рабочей задачи', () => {
    expect(buildTaskPayload(EMPTY_TASK_FORM).error).toContain('номер задачи');
    expect(buildTaskPayload({ ...EMPTY_TASK_FORM, taskId: 'AB#1' }).error).toContain('проект');
    expect(buildTaskPayload({ ...EMPTY_TASK_FORM, taskId: 'AB#1', project: 'P' }).error).toContain(
      'название',
    );
    expect(
      buildTaskPayload({ ...EMPTY_TASK_FORM, taskId: 'AB#1', project: 'P', title: 'T' }).error,
    ).toContain('Опишите');

    const result = buildTaskPayload({
      taskId: 'AB#12345',
      project: 'PRG.FRNT',
      title: 'Задача',
      description: 'Сделал проверку',
      acceptanceCriteria: 'Критерий 1\n\nКритерий 2',
      taskUrl: 'https://example.com/task/1',
      artifactsText: 'pr | https://example.com/pr/1 | PR',
    });
    expect(result.error).toBeUndefined();
    expect(result.payload).toEqual([
      {
        taskId: 'AB#12345',
        project: 'PRG.FRNT',
        projectType: 'work',
        title: 'Задача',
        description: 'Сделал проверку',
        acceptanceCriteria: ['Критерий 1', 'Критерий 2'],
        url: 'https://example.com/task/1',
        artifacts: [{ type: 'pr', url: 'https://example.com/pr/1', label: 'PR' }],
      },
    ]);
  });
});
