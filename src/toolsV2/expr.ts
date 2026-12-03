import { ToolError } from './errors.ts';
import type { Expr } from './types.ts';

/** Functions an expression may call. */
const FUNCTIONS: Record<string, (x: number) => number> = {
  // 1e-9 so float noise like 554.9999999 does not lose a millimetre.
  floor: (x) => Math.floor(x + 1e-9),
};

/**
 * Evaluates a rule value: a number, or an arithmetic expression over named
 * variables (`t_b / 2`, `t_a`). Supports + - * /, parentheses and `floor(…)`
 * (round down to a whole number — e.g. whole-millimetre door sizes). No `eval`.
 */
export function evalExpr(input: Expr, vars: Record<string, number>): number {
  if (typeof input === 'number') return input;
  const expr: string = input;
  const tokens = tokenize(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function primary(): number {
    const tok = next();
    if (tok === undefined) throw bad(expr, 'unexpected end');
    if (tok === '(') {
      const value = sum();
      if (next() !== ')') throw bad(expr, 'missing )');
      return value;
    }
    if (tok === '-') return -primary();
    if (/^\d/.test(tok)) return Number(tok);
    if (tok in FUNCTIONS && peek() === '(') {
      next();
      const value = sum();
      if (next() !== ')') throw bad(expr, `missing ) after ${tok}(`);
      return FUNCTIONS[tok](value);
    }
    if (/^[a-z_]\w*$/i.test(tok)) {
      if (!(tok in vars)) {
        throw new ToolError('unknown-variable', `Unknown variable "${tok}" in "${expr}"`, {
          expression: expr,
          known: Object.keys(vars),
        });
      }
      return vars[tok];
    }
    throw bad(expr, `unexpected "${tok}"`);
  }

  function product(): number {
    let value = primary();
    while (peek() === '*' || peek() === '/') {
      const op = next();
      const rhs = primary();
      value = op === '*' ? value * rhs : value / rhs;
    }
    return value;
  }

  function sum(): number {
    let value = product();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const rhs = product();
      value = op === '+' ? value + rhs : value - rhs;
    }
    return value;
  }

  const result = sum();
  if (pos !== tokens.length) throw bad(expr, `unexpected "${tokens[pos]}"`);
  if (!Number.isFinite(result)) throw bad(expr, 'result is not a finite number');
  return result;
}

function tokenize(src: string): string[] {
  const tokens = src.match(/\d+(?:\.\d+)?|[a-z_]\w*|[-+*/()]|\S/gi) ?? [];
  const badTok = tokens.find((t) => !/^(\d+(\.\d+)?|[a-z_]\w*|[-+*/()])$/i.test(t));
  if (badTok) throw bad(src, `unexpected "${badTok}"`);
  return tokens;
}

function bad(expr: string, why: string): ToolError {
  return new ToolError('bad-expression', `Bad expression "${expr}": ${why}`, { expression: expr });
}
