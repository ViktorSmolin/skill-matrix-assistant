# Журнал прогона тестов

<!-- В корень фазы: ссылка [tests.md](tests.md) без ../ -->
**План:** [tests.md](../tests.md)  
**Статус:** not_started | in_progress | completed | stopped   <!-- machine values: EN only, never русский -->
**Режим invoke:** phase | file  
**Текущий TC:** —  
**Прогресс:** 0/N PASS   <!-- опционально: · 0 M N/A -->
**Начало:** —  
**Обновлено:** —

<!-- Создаётся /expo-run-tests. test-phase не создаёт. Init: секция на КАЖДЫЙ TC из tests.md — не копировать фиксированный список ниже. -->

## Подготовка (prep log)

<!-- Для live-среды: startup-команда user · цитата «готово» · readiness evidence.
Для agent-команд: timestamp · команда · exit code · snippet. PID агента не
используется: долгоживущую среду запускает пользователь. -->

### Тестовые данные

<!-- Проверка «уже есть» (alias «уже в БД»): команда · результат. См. test-data.md -->

### Temp fixtures

<!-- Что создано · id/ключи · timestamp · как откатить (команда или "manual cleanup") -->

### User-provided data

<!-- Если данные не в БД и не безопасно создавать — ответ user, зафиксирован один раз -->

<!-- Пример секции одного TC (структура — см. tests-format.md): -->

## TC-NN · название из tests.md

**Статус:** pending | PASS | FAIL | N/A  
**Режим:** hybrid | agent | user  
**Попытки:** 0

### Агент

<!-- timestamp · действие · output snippet -->

### Пользователь

<!-- цитата ответа user; для agent mode — «—» или пусто -->

### Verdict

<!-- PASS | FAIL | N/A · причина · timestamp -->

---

## Blockers

<!-- FAIL с причиной, N/A, stop session -->

## Итог сессии

<!-- completed: X/N PASS · M N/A · handoff sync-status · archive note -->
