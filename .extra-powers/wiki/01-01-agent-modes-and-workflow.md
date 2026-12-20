# 01. Режимы агента и рабочий цикл

**Цель:** понимать режимы Cursor IDE и вести работу через harness (`/expo-*` / `/expd-*`), не теряя качество в длинных сессиях.

**Предыдущий:** [00-01-landscape.md](00-01-landscape.md) · **Следующий:** [02-01-rules.md](02-01-rules.md)

---

## Режимы Agent chat (Cursor IDE)

Переключение: **`Shift+Tab`** в поле ввода Agent chat. Это возможности IDE; **user workflow Extra Powers** — harness skills ([COOKBOOK](../README.md)), не отдельный «Plan Mode вместо spec».

| Режим | Когда в Extra Powers | Редактирует файлы? |
|-------|----------------------|-------------------|
| **Agent** | Основной: вызовы `/expo-*` / `/expd-*`, реализация внутри execute | Да |
| **Ask** | Изучение кодовой базы без правок | Нет (read-only) |
| **Debug** | Runtime evidence; дополняет `/expo-debug`, не заменяет | Да |
| **Plan** | Не целевой маршрут harness для фич | После approve плана (IDE) |

### Agent Mode

Основной режим. Здесь вызывают `/expd-spec-init`, `/expd-plan`, `/expd-execute`, `/expo-debug` и остальные harness skills.

### Ask Mode

Read-only. «Как работает X?», «где обрабатывается Y?» — без случайных правок.

### Debug Mode (IDE)

Систематическая отладка с runtime evidence. Для багов в harness-процессе стартуйте с `/expo-debug`; IDE Debug Mode — дополнительный инструмент, не замена skill.

### Plan Mode (IDE)

Встроенный planner Cursor. **Для фич Extra Powers не используйте его вместо** `/expd-spec-init` → `/expd-plan`: контракт и гейты живут в `.extra-powers/specs/`, не в эфемерном IDE-плане.

---

## Рабочий цикл Extra Powers

```mermaid
flowchart LR
    route[COOKBOOK маршрут] --> bug[/expo-debug]
    route --> feature[/expd-spec-init]
    feature --> plan[/expd-plan]
    plan --> execute[/expd-execute]
    execute --> runTests[/expo-run-tests]
    runTests --> seal[/expd-status]
    execute --> verify[/expa-verify embedded]
```

### 1. Маршрут

- Баг → `/expo-debug` ([COOKBOOK](../README.md#исправить-баг))
- Фича / изменение поведения → `/expd-*` ([COOKBOOK](../README.md#сделать-фичу))
- Constraints в промпте к skill: «не трогать auth», «использовать существующий API client»

### 2. Build (внутри execute)

- Агент реализует по утверждённому `spec.md`
- Не дублируйте контекст — агент найдёт файлы сам
- Тегайте `@file` только если знаете точный путь

### 3. Review

- Embedded `expa-review` в `/expd-execute`; standalone — попросите агента (`expa-review`, не user slash)
- **Всегда** читайте diff view
- Restore Checkpoint на сообщении — откат к предыдущему состоянию

### 4. Verify

- Агент гоняет machine skill `expa-verify` (`$EP_HOME/skills/expa-verify/SKILL.md`)
- При `tests.md` — `/expo-run-tests`
- Seals — `/expd-status` (user)

---

## Управление контекстом

### Когда начинать новый чат

**Новый чат:**
- Другая фича или задача
- Агент путается или повторяет ошибки
- Завершена одна логическая единица работы

**Продолжать чат:**
- Итерация на той же фиче / той же фазе
- Агенту нужен контекст из обсуждения
- Отладка только что написанного кода

### @-mentions для контекста

| Mention | Назначение |
|---------|------------|
| `@Branch` | Изменения на текущей ветке |
| `@Past Chats` | Выборочный контекст из прошлых сессий |
| `@file` | Конкретный файл (если знаете путь) |
| `@git:staged` | Staged changes для review |
| `@rule-name` | Ручная активация rule |

**Не нужно** тегать каждый файл — агент ищет через grep и semantic search.

### Context rot

При длинных сессиях качество падает: агент «забывает» constraints, переключается на нерелевантные задачи. Признаки:

- Повторяет исправленные ошибки
- Игнорирует rules
- Предлагает решения вне scope

**Лечение:** новый чат + `@Past Chats` + путь к пакету `@.extra-powers/specs/<slug>/` (или фазе).

---

## Multitask и Background agents

| Возможность | Когда |
|-------------|-------|
| **Background agents** | Долгие задачи (документация, рефакторинг) — не блокируют редактор |
| **Multitask / subagents** | Параллельные независимые подзадачи |
| **Task tool** | Изоляция exploration от основного чата |

Подробнее: [04-01-subagents-and-orchestration.md](04-01-subagents-and-orchestration.md)

---

## Чеклист

- [ ] Для фичи начинаю с `/expd-spec-init` / `/expd-plan`, не с IDE Plan Mode
- [ ] Для бага — `/expo-debug`
- [ ] Читаю diff перед accept
- [ ] Verify / seals по harness-процессу
- [ ] Новый чат при смене задачи; контекст — через `@` на spec-пакет

---

**Назад:** [00-01-landscape.md](00-01-landscape.md) · **Далее:** [02-01-rules.md](02-01-rules.md)

*Актуализация: август 2026*
