const QUOTED_VALUE = /^(["'])(.*)\1$/;

function unquote(value: string): string {
  return QUOTED_VALUE.exec(value)?.[2] ?? value;
}

export function parseDevVars(text: string): Map<string, string> {
  const variables = new Map<string, string>();
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    const separatorIndex = trimmed.indexOf('=');
    if (trimmed.startsWith('#') || separatorIndex <= 0) continue;
    variables.set(trimmed.slice(0, separatorIndex).trim(), unquote(trimmed.slice(separatorIndex + 1).trim()));
  }
  return variables;
}
