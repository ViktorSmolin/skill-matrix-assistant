# Шаблоны дополнений (только агент)

Канон для **всех** спек и фаз. Пользователь **не** переименовывает и **не** копирует файлы отсюда в фазу.

Агент при `/expd-plan`, `expa-review`, `expa-write-tests`, `/expo-run-tests`, `/expo-ui-polish`:

1. Решает, нужен ли файл (см. skill `expd-plan` Step 5b и соседние скиллы).
2. **Read** этот каталог → **Write** заполненный файл в **корень фазы** (не пустой copy-paste).
3. Обновляет `spec.md` § «Дополнения» и `index.md` (для questions — строка в index, если создан).
4. Если канона нет — **STOP**, не брать leftover `_supplements/` из старой фазы.

| Шаблон здесь | Файл в корне фазы | Кто создаёт |
|--------------|-------------------|-------------|
| `questions.md` | `questions.md` | `/expd-plan` — только если есть open question |
| `architecture.md` | `architecture.md` | `/expd-plan` |
| `frontend.md` | `frontend.md` | `/expd-plan` |
| `review.md` | `review.md` | `expa-review` |
| `tests.md` | `tests.md` | `expa-write-tests` |
| `test-session.md` | `test-session.md` | `/expo-run-tests` (шапка; секции TC из `tests.md`) |
| `polish-session.md` | `polish-session.md` | `/expo-ui-polish` (инвентарь→fix→seal; не TC) |

Стоимость фазы — не отдельный файл: строка в корневом `cost-summary.md` инициативы при `expd-status`.

Новая фаза **не** получает копию этой папки. Старые `phases/*/_supplements/` — leftover, не SoT, не обязательный rewrite (grandfather).

Ссылки вида `../spec.md` в файлах здесь — **маркеры materialize**: после Write в корень фазы они резолвятся. Из канона их не follow. Ссылки на wiki в этом каталоге считают глубину от `_template/_supplements/` (например `../../../wiki/…`).
