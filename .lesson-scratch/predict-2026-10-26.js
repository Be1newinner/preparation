const key = (...args) => JSON.stringify(args);
console.log(key(1, 2) === key("1", "2"), key(1, 2));
console.log(key(undefined), key(null), key(NaN));
console.log(key({ a: 1, b: 2 }) === key({ b: 2, a: 1 }));
console.log(key(() => 1) === key(() => 2), key(() => 1));
const cache = new Map();
cache.set([1, 2], "hit");
console.log(cache.get([1, 2]), cache.size);
