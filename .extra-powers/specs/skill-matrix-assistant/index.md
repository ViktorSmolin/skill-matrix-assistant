# Skill Matrix Assistant

Личный CLI-помощник по матрице компетенций PRG.FRNT: превращает реальные рабочие задачи в доказательства компетенций, подсказывает недостающие артефакты и считает прогресс до настраиваемой цели.

**Корень — результат целиком; как делать — в `phases/<slug>/spec.md`.**

## С чего начать

| Документ | Назначение |
|----------|------------|
| [context.md](context.md) | Результат целиком, принципы, общий out of scope |
| [roadmap.md](roadmap.md) | Фазы (результат на строку), объём, gates |
| [status.md](status.md) | Статус инициативы |
| [questions.md](questions.md) | Открытые вопросы (пока не блокируют роадмап) |
| [user-intake.md](user-intake.md) | Направления пользователя по фазам |
| [risks.md](risks.md) | Отложенные риски и долг; пустой stub — норма |
| [observations.md](observations.md) | Находки по ходу работы; пустой stub — норма |
| [cost-summary.md](cost-summary.md) | Итог по стоимости; пустой stub — норма |

## Фазы

| Фаза | Spec |
|------|------|
| 01-profile-progress | [spec.md](phases/01-profile-progress/spec.md) |
| 02-matching | [spec.md](phases/02-matching/spec.md) |
| 03-evidence-pack | [spec.md](phases/03-evidence-pack/spec.md) |
| 04-llm-adapter | [spec.md](phases/04-llm-adapter/spec.md) |
| 05-learning-coach | [spec.md](phases/05-learning-coach/spec.md) |
| 06-server-docker | [spec.md](phases/06-server-docker/spec.md) |
| 07-web-ui | [spec.md](phases/07-web-ui/spec.md) |
| 08-competence-detail | [spec.md](phases/08-competence-detail/spec.md) |
| 09-human-description | [spec.md](phases/09-human-description/spec.md) |

Список фаз и статусы — в [roadmap.md](roadmap.md) и [status.md](status.md).

## Исходники

- `_raw/` — README, APP_SCHEME, SYSTEM_DESIGN, CRITERIA_CATALOG, SMOLIN_COMPETENCIES.
- Корневые документы проекта: `README.md`, `APP_SCHEME.md`, `SYSTEM_DESIGN.md`, `CRITERIA_CATALOG.md`, `SMOLIN_COMPETENCIES.md`.
