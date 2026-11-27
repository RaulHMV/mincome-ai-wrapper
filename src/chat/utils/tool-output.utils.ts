const TRUNCATION_SUFFIX = '…[truncado]';

export function stringifyToolOutput(output: unknown): string {
  if (typeof output === 'string') {
    return output;
  }

  return JSON.stringify(output ?? null);
}

export function truncate(text: string, maxLength: number): string {
  return text.length <= maxLength
    ? text
    : `${text.slice(0, maxLength)}${TRUNCATION_SUFFIX}`;
}
