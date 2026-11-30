// Only registration/assertion APIs are supplied here. Rust executes the tree.
const bridge = globalThis[Symbol.for('fcc.rust-adapter')];
if (!bridge) throw new Error('Rust adapter is not initialized');
const r = bridge.runnerApi;
const guarded = new WeakMap();
function registration(fn) {
  if (guarded.has(fn)) return guarded.get(fn);
  const wrapper = new Proxy(fn, {
    apply(target, receiver, args) {
      if (!bridge.collecting)
        throw new Error(
          'Test/hook registration is only supported during collection'
        );
      const result = Reflect.apply(target, receiver, args);
      return typeof result === 'function' ? registration(result) : result;
    },
    get(target, key, receiver) {
      if (key === 'extend')
        throw new Error(
          'Vitest fixture extensions are unsupported by this experiment'
        );
      const value = Reflect.get(target, key, receiver);
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (
        descriptor &&
        !descriptor.configurable &&
        'value' in descriptor &&
        !descriptor.writable
      )
        return value;
      return typeof value === 'function' ? registration(value) : value;
    }
  });
  guarded.set(fn, wrapper);
  return wrapper;
}
export const describe = registration(r.describe);
export const suite = registration(r.suite);
export const it = registration(r.it);
export const test = registration(r.test);
export const beforeAll = registration(r.beforeAll);
export const afterAll = registration(r.afterAll);
export const beforeEach = registration(r.beforeEach);
export const afterEach = registration(r.afterEach);
export const expect = bridge.expect;
export const assert = bridge.chai.assert;
export const vi = bridge.vi;
export const vitest = vi;
