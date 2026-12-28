export interface Token {
  type: string;
  value: string;
  line: number;
  column: number;
}

export function tokenize(_source: string): Token[] {
  return [];
}
