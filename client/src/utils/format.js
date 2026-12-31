import { inspect } from 'util/util';

function stringifySymbol(value) {
  return typeof value === 'symbol' ? value.toString() : value;
}

export function format(x) {
  // we're trying to mimic console.log, so we avoid wrapping strings in quotes:
  if (typeof x === 'string') return x;
  else if (x instanceof Set) {
    return `Set(${x.size}) {${Array.from(x, stringifySymbol).join(', ')}}`;
  } else if (x instanceof Map) {
    return `Map(${x.size}) {${Array.from(
      x.entries(),
      ([k, v]) => `${stringifySymbol(k)} => ${stringifySymbol(v)}`
    ).join(', ')}}`;
  } else if (typeof x === 'bigint') {
    return x.toString() + 'n';
  } else if (typeof x === 'symbol') {
    return x.toString();
  }
  return inspect(x);
}
