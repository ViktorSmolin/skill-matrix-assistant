const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'sources', 'prod') + path.sep;
const outPath = path.join(rootDir, 'SMOLIN_COMPETENCIES.md');

const load = (f) => {
  const raw = JSON.parse(fs.readFileSync(dataDir + f, 'utf8'));
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
};

const spec = load('specialization.json');
const emp = load('competences.json');
const levels = load('levels.json');
const knowledges = load('knowledges.json');
const person = load('person_find.json')[0];
const levelsInfo = load('person_levels.json');
const account = load('account.json');
const organizations = load('organizations.json');
const directions = load('directions.json');

const levelOrder = [7, 2, 3, 4, 5, 6];
const levelName = Object.fromEntries(levels.map((l) => [l.id, l.level_name]));
const empById = new Map(emp.map((e) => [e.competence.id, e]));
const specById = new Map(spec.map((s) => [s.id, s]));
const actual = spec.filter((s) => s.is_actual);
const archived = spec.filter((s) => !s.is_actual);

const esc = (v) => {
  if (v === null || v === undefined || v === '') return '—';
  return String(v).replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
};

const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
};

const levelsStr = (levelsArr) =>
  [...levelsArr]
    .sort((a, b) => levelOrder.indexOf(a.level_id) - levelOrder.indexOf(b.level_id))
    .map((l) => `${l.level_name} ${l.scores}`)
    .join(', ');

const minLevel = (levelsArr) =>
  [...levelsArr].sort((a, b) => levelOrder.indexOf(a.level_id) - levelOrder.indexOf(b.level_id))[0];

const scoreAt = (s, levelId) => {
  const l = s.levels.find((x) => x.level_id === levelId);
  return l ? l.scores : null;
};

const getStatus = (comp) => {
  const e = empById.get(comp.id);
  if (!e) return { icon: '❌', text: 'Не начато' };
  if (e.is_confirmed) {
    const approved = (e.persons_approved || []).map((p) => p.person_name).join(', ');
    let t = `✅ Защищено (подтверждено ${fmtDate(e.confirmed_at)}; уровень знания: «${e.knowledge.knowledge_type}»`;
    if (approved) t += `; подтвердили: ${approved}`;
    t += ')';
    return { icon: '✅', text: t };
  }
  const approvers = (e.approving_users || []).map((p) => p.name).join(', ');
  let t = `📚 На изучении (уровень знания: «${e.knowledge.knowledge_type}»; добавлено ${fmtDate(e.created_at)}`;
  if (approvers) t += `; кому сдать: ${approvers}`;
  if (e.planned_at) t += `; плановая дата: ${fmtDate(e.planned_at)}`;
  t += ')';
  return { icon: '📚', text: t };
};

const clusterKey = (s) => `${s.cluster_type.id}|${s.cluster.id}|${s.cluster.cluster_name}`;

// группы: категория -> кластер -> компетенции (в порядке появления в API)
const grouped = new Map();
for (const ct of [1, 2, 3, 4]) {
  const ctName = spec.find((s) => s.cluster_type.id === ct)?.cluster_type.cluster_type || `Тип ${ct}`;
  const clusters = new Map();
  for (const s of actual) {
    if (s.cluster_type.id !== ct) continue;
    const k = s.cluster.cluster_name;
    if (!clusters.has(k)) clusters.set(k, []);
    clusters.get(k).push(s);
  }
  grouped.set(ct, { name: ctName, clusters });
}

const categoryScoresByLevel = (ct) => {
  const arr = actual.filter((s) => s.cluster_type.id === ct);
  const res = {};
  for (const lid of levelOrder) {
    res[lid] = arr.reduce((acc, s) => acc + (scoreAt(s, lid) || 0), 0);
  }
  return res;
};

const lines = [];
const push = (s = '') => lines.push(s);

push('# Смолин Виктор Александрович — матрица компетенций и критерии');
push();
push('> Срез на **16.12.2026**. Источники: `skill-matrix.apps.ocpp.sib.evraz.com` (person_id=580, spec_id=28) и `Competency_matrix_report.xlsx`, лист «Оценка сотрудников - дек 2026», столбец **AA**.');
push('>');
push('> **Правило фиксации:** защита компетенций принимается только на рабочих проектах; pet-проекты не засчитываются.');
push();
push('## 1. Профиль');
push();
push('| Поле | Значение |');
push('| --- | --- |');
push(`| ФИО | Смолин Виктор Александрович |`);
push(`| Person ID | ${person.id} |`);
push(`| Табельный номер | ${person.tabel_id} |`);
push(`| Логин | ${person.person_login} |`);
push(`| Email | ${person.email} |`);
push(`| Организация | ${organizations.find((o) => o.id === person.organization_id)?.name_org || person.organization_name} |`);
push(`| Дирекция | ${directions.find((d) => d.id === person.direction_id)?.name || person.direction_name} |`);
push(`| Центр | ${person.center_name} |`);
push(`| Специализация | PRG.FRNT (spec_id 28) |`);
push(`| Начало работы по специализации | ${fmtDate(person.start_work_spec)} |`);
push(`| Утверждённый уровень (SAP) | **${person.level?.level_name || '—'}** |`);
push(`| Заработанный уровень (расчёт по новой матрице) | **${levelsInfo.current_name}** |`);
push(`| Следующий уровень | **${levelsInfo.planned_name}** |`);
push(`| Основные баллы (current_scores_main) | ${levelsInfo.current_scores_main} |`);
push(`| Дополнительные баллы (current_scores_add) | ${levelsInfo.current_scores_add} |`);
push(`| Баллы лидерства (current_scores_leadership) | ${levelsInfo.current_scores_leadership} |`);
push(`| Осталось основных баллов до следующего уровня (remains_score_main) | ${levelsInfo.remains_score_main} |`);
push(`| Осталось дополнительных баллов до следующего уровня (remains_scores_add) | ${levelsInfo.remains_scores_add} |`);
push(`| Не хватает компетенций (missing_competences) | ${levelsInfo.missing_competences} |`);
push(`| Не закрытые кластеры (missing_clusters) | ${(levelsInfo.missing_clusters || []).join(', ')} |`);
push();

push('### Отметки в XLSX (столбец AA «СМОЛИН ВИКТОР АЛЕКСАНДРОВИЧ»)');
push();
push('- «Уровень до аттестации»: **Middle** (в файле указано `Middle`).');
const xlsxMarked = actual.filter((s) => [539, 547, 538].includes(s.id));
push('- В файле отмечены (1) 3 компетенции «Эффективность»:');
for (const s of xlsxMarked) push(`  - ${s.id} — ${s.competence_name}`);
push('- В приложении подтверждены уже **4** компетенции «Эффективность» — дополнительно «своевременная эскалация» (id 544), итого 7 баллов. Файл — более ранний срез/шаблон аттестации.');
push('- В файле у Smolin НЕ отмечено ни одной компетенции из «Основных» и «Дополнительных» — по новой матрице они не закрыты.');
push();

push('## 2. Как считается уровень');
push();
push('Пороги баллов (`/api/specialization/get_levels?spec_id=28&cluster_type_id=...`):');
push();
push('| Категория (cluster_type) | Trainee | Junior | Junior+ | Middle | Middle+ | Senior | Комментарий |');
push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |');
const catMeta = {
  1: { name: 'Основные', comment: 'Влияют на смену уровня. Сумма порогов = сумме баллов всех актуальных компетенций категории, т.е. обязательны все компетенции до уровня включительно.' },
  2: { name: 'Дополнительные', comment: 'Дополнительные баллы (cluster_category=ADDITIONAL).' },
  3: { name: 'Эффективность', comment: 'Входит в ADDITIONAL; порог 15 на всех уровнях = сумма всех 11 компетенций.' },
  4: { name: 'Лидерство', comment: 'Не влияет на смену уровня (NOT_EVALUATED).' },
};
const specLevels = { 1: [7, 25, 47, 91, 128, 140], 2: [0, 3, 15, 26, 42, 42], 3: [15, 15, 15, 15, 15, 15], 4: [20, 20, 20, 20, 20, 20] };
for (const ct of [1, 2, 3, 4]) {
  const vals = specLevels[ct];
  push(`| ${catMeta[ct].name} | ${vals.join(' | ')} | ${catMeta[ct].comment} |`);
}
push();
push('**Текущий прогресс Смолина по `person/get_levels`:**');
push();
push(`- Основные: ${levelsInfo.current_scores_main} / порог следующего уровня (${levelsInfo.planned_name}) ${specLevels[1][0]} → не хватает ${levelsInfo.remains_score_main} основных баллов (7 компетенций уровня Trainee).`);
push(`- Дополнительные/Эффективность: ${levelsInfo.current_scores_add} баллов (4 подтверждённые компетенции Эффективность: 538=4, 539=1, 544=1, 547=1); до следующего уровня добавлять не требуется (remains_scores_add=${levelsInfo.remains_scores_add}).`);
push(`- Лидерство: ${levelsInfo.current_scores_leadership} баллов.`);
push(`- До уровня Middle (утверждённый) не закрыто **${levelsInfo.missing_competences}** основных компетенций в **${(levelsInfo.missing_clusters || []).length}** кластерах.`);
push();
push('Примечание: в `specialization.json` 160 компетенций, из них **101 актуальная** (`is_actual=true`) и 59 архивных (`is_actual=false`). Архивные компетенции (старые GIT/HTML/ES6/React/TS/Web API/Developer Tools/Vite и др.) в новой матрице **не учитываются**; они вынесены в приложение в конец файла.');
push();

// Сводка по кластерам
push('## 3. Сводка по кластерам (актуальная матрица)');
push();
push('| Категория | Кластер | Компетенций | Закрыто | На изучении | Обязательно до Middle (шт / баллы) |');
push('| --- | --- | ---: | ---: | ---: | ---: |');
for (const ct of [1, 2, 3, 4]) {
  const { name, clusters } = grouped.get(ct);
  for (const [cname, arr] of clusters) {
    const closed = arr.filter((s) => empById.get(s.id)?.is_confirmed).length;
    const studying = arr.filter((s) => empById.has(s.id) && !empById.get(s.id).is_confirmed).length;
    const reqMid = arr.filter((s) => s.levels.some((l) => l.level_id === 4));
    const reqMidScore = reqMid.reduce((a, s) => a + scoreAt(s, 4), 0);
    push(`| ${name} | ${cname} | ${arr.length} | ${closed} | ${studying} | ${reqMid.length} / ${reqMidScore} |`);
  }
}
push();

// Полные секции по категориям и кластерам
push('## 4. Актуальные компетенции: полное описание и критерии');
push();
let secNum = 0;
for (const ct of [1, 2, 3, 4]) {
  const { name, clusters } = grouped.get(ct);
  secNum++;
  const total = [...clusters.values()].reduce((a, v) => a + v.length, 0);
  push(`### 4.${secNum}. ${name} (${total} компетенций)`);
  push();
  for (const [cname, arr] of clusters) {
    push(`#### ${cname}`);
    push();
    for (const s of arr) {
      const st = getStatus(s);
      const e = empById.get(s.id);
      const ml = minLevel(s.levels);
      push(`##### ${s.id} — ${s.competence_name}`);
      push();
      push(`- **Кластер:** ${name} / ${cname}`);
      push(`- **Статус:** ${st.text}`);
      push(`- **Минимальный уровень:** ${ml ? `${ml.level_name} (${ml.scores} балл${ml.scores === 1 ? '' : ml.scores < 5 ? 'а' : 'ов'})` : '—'}`);
      push(`- **Уровни и баллы:** ${levelsStr(s.levels)}`);
      if (e && !e.is_confirmed) {
        push(`- **Добавлено в изучение:** ${fmtDate(e.created_at)}`);
        push(`- **Кому сдать:** ${(e.approving_users || []).map((u) => `${u.name} (${u.email})`).join(', ') || '—'}`);
      }
      if (e && e.is_confirmed) {
        push(`- **Подтверждено:** ${fmtDate(e.confirmed_at)}; знание: «${e.knowledge.knowledge_type}»`);
      }
      push(`- **Описание:** ${esc(s.description)}`);
      push(`- **Контрольно-оценочные средства:** ${esc(s.check)}`);
      push(`- **Полезные ресурсы:** ${esc(s.artifacts) === '—' ? '-' : esc(s.artifacts)}`);
      push(`- **Индикатор:** ${esc(s.indicator)}`);
      push();
    }
  }
}

// Roadmap Middle+
const roadmapPath = path.join(__dirname, 'middle_plus_roadmap.md');
if (fs.existsSync(roadmapPath)) {
  const roadmapText = fs.readFileSync(roadmapPath, 'utf8').replace(/\r\n/g, '\n').trimEnd();
  lines.push(...roadmapText.split('\n'));
  push();
}

// Архивные
push('## 6. Приложение: архивные компетенции (is_actual=false) — в новой матрице не учитываются');
push();
push('Это старые подтверждённые компетенции из профиля (48 шт.). Они остаются в истории, но не заменяют требования актуальной матрицы.');
push();
push('| Статус | id | Кластер | Компетенция | Знание | Подтверждено | Описание | Контрольно-оценочные средства | Индикатор |');
push('| --- | ---: | --- | --- | --- | --- | --- | --- | --- |');
for (const s of archived) {
  const e = empById.get(s.id);
  const st = e ? (e.is_confirmed ? '✅ Защищено' : '📚 Изучается') : 'Не начато';
  const knowledge = e ? e.knowledge.knowledge_type : '—';
  const confirmed = e ? fmtDate(e.confirmed_at) : '—';
  push(`| ${st} | ${s.id} | ${s.cluster_type.cluster_type} / ${s.cluster.cluster_name} | ${s.competence_name} | ${knowledge} | ${confirmed} | ${esc(s.description)} | ${esc(s.check)} | ${esc(s.indicator)} |`);
}
push();

fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log('Wrote', outPath, 'lines', lines.length, 'bytes', Buffer.byteLength(lines.join('\n'), 'utf8'));
