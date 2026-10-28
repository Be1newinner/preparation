"use strict";
console.log([1, 2].join(","), ["1,2"].join(","), String([1, [2]]));
const counter = { n: 0, inc() { return ++this.n; } };
const wrapArrow = (fn) => (...args) => fn(...args);
counter.inc2 = wrapArrow(counter.inc);
try { console.log(counter.inc2()); } catch (e) { console.log(e.constructor.name); }
console.log(counter.inc(), counter.n);
