# Статус инициативы

**Статус:** в работе

> Статус фазы — `phases/<slug>/status.md`. Обновление через `/expd-status`.

### Текущая фаза

| Фаза | Статус | Spec |
|------|--------|------|
| `01-profile-progress` | готово | [spec.md](phases/01-profile-progress/spec.md) |
| `02-matching` | готово | [spec.md](phases/02-matching/spec.md) |
| `03-evidence-pack` | готово | [spec.md](phases/03-evidence-pack/spec.md) |
| `04-llm-adapter` | готово | [spec.md](phases/04-llm-adapter/spec.md) |
| `05-learning-coach` | готово | [spec.md](phases/05-learning-coach/spec.md) |
| `06-server-docker` | готово | [spec.md](phases/06-server-docker/spec.md) |
| `07-web-ui` | на тестировании | [spec.md](phases/07-web-ui/spec.md) |
| `08-competence-detail` | на тестировании | [spec.md](phases/08-competence-detail/spec.md) |
| `09-human-description` | на тестировании | [spec.md](phases/09-human-description/spec.md) |

### Кратко

Личный CLI-помощник по матрице компетенций: рабочие задачи → доказательства компетенций, пробелы и прогресс до цели.

### Следующий шаг

/expo-run-tests @.extra-powers/specs/skill-matrix-assistant/phases/07-web-ui/ — параллельно `08-competence-detail` (на тестировании), `09-human-description` (на тестировании), не блокирует

### Сделано

- Multi-phase package создан: контекст, роадмап, статус, риски, наблюдения, стоимость.
- Исходные документы импортированы в `_raw/`.
- Открытые вопросы зафиксированы в `questions.md` (не блокируют роадмап).
- Roadmap утверждён proxy (не человеком), 2026-12-17 — Роадмап задаёт результат по фазам без задач/техники и покрывает все пункты «Результат целиком» из `context.md`; в `questions.md` все 5 вопросов `Блокер? = нет`, объёмы всех фаз `M`.
- Roadmap утверждён человеком, 2026-12-20 — добавлена фаза `08-competence-detail` (карточка компетенции) с объёмом `M`; открытые вопросы 6–7 не блокируют.
- Roadmap утверждён человеком, 2026-12-23 — добавлена фаза `09-human-description` (человеческое описание компетенции через DeepSeek Harness) с объёмом `M`; открытые вопросы не блокируют.

### Осталось

- Утвердить роадмап.
- Спланировать и реализовать фазу `01-profile-progress`.
- Последующие фазы — по роадмапу.
- Спланировать и реализовать фазу `08-competence-detail` (карточка компетенции).
- Спланировать и реализовать фазу `09-human-description` (человеческое описание компетенции).

### Расхождения

Пока нет.

### Follow-up

- Открытые вопросы (`questions.md`) закрывать по ходу работы.
