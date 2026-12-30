/* Navigateurs un peu anciens (tablettes Huawei) : ajoute ce qui leur manque, avant tout le reste */
for (const T of [Array, String]) if (!T.prototype.at) Object.defineProperty(T.prototype, 'at', {value(i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i] }, writable: true, configurable: true});
if (!Object.hasOwn) Object.defineProperty(Object, 'hasOwn', {value: (o, k) => Object.prototype.hasOwnProperty.call(o, k), writable: true, configurable: true});
if (!window.structuredClone) window.structuredClone = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
