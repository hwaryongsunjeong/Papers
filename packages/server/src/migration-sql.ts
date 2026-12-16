/** Split plain MySQL migrations without treating comments or quoted text as SQL boundaries.
 * Stored routines and custom DELIMITER directives are not supported.
 */
export function migrationStatements(source: string): string[] {
  const statements: string[] = [];
  let statement = '';
  let quote = '';
  let comment: 'line' | 'block' | null = null;
  for (let i = 0; i < source.length; i++) {
    const char = source[i],
      next = source[i + 1];
    if (comment === 'line') {
      if (char === '\n') {
        comment = null;
        statement += '\n';
      }
      continue;
    }
    if (comment === 'block') {
      if (char === '*' && next === '/') {
        comment = null;
        i++;
      }
      continue;
    }
    if (quote) {
      statement += char;
      if (char === '\\' && next !== undefined) statement += source[++i];
      else if (char === quote) {
        if (next === quote) statement += source[++i];
        else quote = '';
      }
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      statement += char;
    } else if (
      char === '#' ||
      (char === '-' && next === '-' && /\s/.test(source[i + 2] ?? ''))
    ) {
      comment = 'line';
      statement += ' ';
    } else if (char === '/' && next === '*') {
      // Executable comments contain SQL; silently removing them would change a migration.
      if (source[i + 2] === '!')
        throw new Error(
          'Executable SQL comments are not supported in migrations',
        );
      comment = 'block';
      statement += ' ';
      i++;
    } else if (char === ';') {
      if (statement.trim()) statements.push(statement.trim());
      statement = '';
    } else statement += char;
  }
  if (quote || comment === 'block')
    throw new Error('Unterminated migration SQL');
  if (statement.trim()) statements.push(statement.trim());
  return statements;
}
