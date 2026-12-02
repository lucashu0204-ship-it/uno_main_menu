// 把多個 Mixin class 的方法複製到目標 class 的 prototype

export function applyMixins(target, ...mixins) {
  for (const mixin of mixins) {
    for (const name of Object.getOwnPropertyNames(mixin.prototype)) {
      if (name === 'constructor') continue;
      Object.defineProperty(target.prototype, name, Object.getOwnPropertyDescriptor(mixin.prototype, name));
    }
  }
}
