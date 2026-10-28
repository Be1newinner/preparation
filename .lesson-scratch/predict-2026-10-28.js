function makeCounter() {
  let count = 0;
  return () => ++count;
}
const a = makeCounter();
const b = makeCounter();
a(); a();
console.log(a(), b());

let shared = 0;
const c = () => ++shared;
const d = () => ++shared;
c(); c();
console.log(c(), d());

const fns = [];
for (var i = 0; i < 3; i++) fns.push(() => i);
console.log(fns.map(f => f()));
