# Архитектура

**Фаза:** `[название]`  
**Spec:** [../spec.md](../spec.md)

> Mermaid: preview в Cursor с расширением Markdown Preview Mermaid Support.

## 1. Обзор

<!-- Кратко: какие модули и как связаны после фазы -->

```mermaid
flowchart TD
  App["Существующее"]
  Feature["Новое / изменённое"]
  App --> Feature
```

## 2. Дерево файлов

```text
<!-- NEW / MODIFIED — пути из spec.md §5 -->
```

## 3. Поток данных

<!-- Если есть API или UI → backend — sequenceDiagram; иначе удалить секцию -->

```mermaid
sequenceDiagram
  participant UI
  participant API
  UI->>API: запрос
  API-->>UI: ответ
```

## 4. Решения из spec

<!-- Ссылка на §4 spec.md — без дублирования tasks -->

## 5. Границы модели (опционально)

<!-- Заполнять только если раздел выше намеренно упрощает связи/решение. Одна фраза: в каком контексте это верно и когда перестаёт быть верным. Не нужно — удалить секцию. -->
