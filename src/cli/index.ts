#!/usr/bin/env node
import { loadMatrixSeed } from '../core/matrix/index.js';
import { calculateProgress, loadProfileAndGoal } from '../core/profile/index.js';
import { formatProgressText } from './progress.js';
import { runTaskCommand } from './tasks.js';
import { runMatchCommand } from './match.js';
import { runPackCommand, runPlanCommand } from './evidence.js';
import { runStudyCommand } from './study.js';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];
  try {
    if (command === 'progress') {
      const asJson = args.includes('--json');
      const matrix = loadMatrixSeed();
      const { profile, goal } = loadProfileAndGoal();
      const snapshot = calculateProgress(matrix, profile, goal);
      if (asJson) console.log(JSON.stringify(snapshot, null, 2));
      else console.log(formatProgressText(snapshot));
      return;
    }
    if (command === 'task') {
      runTaskCommand(args.slice(1));
      return;
    }
    if (command === 'match') {
      await runMatchCommand(args.slice(1));
      return;
    }
    if (command === 'plan') {
      runPlanCommand(args.slice(1));
      return;
    }
    if (command === 'pack') {
      runPackCommand(args.slice(1));
      return;
    }
    if (command === 'study') {
      runStudyCommand(args.slice(1));
      return;
    }
    console.error(
      'Использование: progress [--json] | task <import|list> | match <task|competence> <id> [--llm] [--json] | plan <competenceId> <taskId> [--json] | pack <competenceId> <taskId> [--out <path>] [--json] | study <competenceId> [--json]',
    );
    process.exit(1);
  } catch (error) {
    console.error(`Ошибка: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

main();
