// Guard-конфиг: ESLint 9 в проекте-потребителе не читает вложенные eslint.config.js по умолчанию,
// но при апгрейде/флаге этот файл игнорирует всё поддерево .extra-powers/ — payload не должен линтиться чужим ESLint.
export default [{ ignores: ['**/*'] }];
