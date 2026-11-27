import type { StandardSchemaValidationPipeOptions } from '@nestjs/common';
import { ValidationError } from './api-error';

type Issue = Parameters<
  NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>
>[0][number];

function fieldOf(issue: Issue): string | null {
  const path = (issue.path ?? []).map((segment) =>
    typeof segment === 'object' ? String(segment.key) : String(segment),
  );
  return path.length > 0 ? path.join('.') : null;
}

/** Zod issues as `422 validation_error` with one message per field, like the backend. */
export function validationExceptionFactory(
  issues: readonly Issue[],
): ValidationError {
  const fields: Record<string, string> = {};
  let message: string | undefined;

  for (const issue of issues) {
    const field = fieldOf(issue);
    if (field === null) {
      message ??= issue.message;
    } else {
      fields[field] ??= issue.message;
    }
  }

  return new ValidationError(
    Object.keys(fields).length > 0 ? fields : null,
    message ?? 'Revisa los campos marcados.',
  );
}
