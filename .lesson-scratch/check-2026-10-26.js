// Reference checks for the lesson's test inputs (not shown to the student).
const pes = (a) => { const n = a.length, out = Array(n).fill(1); let l = 1; for (let i = 0; i < n; i++) { out[i] = l; l *= a[i]; } let r = 1; for (let i = n - 1; i >= 0; i--) { out[i] *= r; r *= a[i]; } return out.map((x) => x + 0); };
console.log("238", JSON.stringify(pes([1, 2, 3, 4])), JSON.stringify(pes([-1, 1, 0, -3, 3])), JSON.stringify(pes([0, 0])), JSON.stringify(pes([2, 3])));
const rot = (a, k) => { a = a.slice(); const n = a.length; k %= n; const rev = (l, r) => { while (l < r) { [a[l], a[r]] = [a[r], a[l]]; l++; r--; } }; rev(0, n - 1); rev(0, k - 1); rev(k, n - 1); return a; };
console.log("189", JSON.stringify(rot([1, 2, 3, 4, 5, 6, 7], 3)), JSON.stringify(rot([1, 2], 1)), JSON.stringify(rot([1, 2, 3], 4)), JSON.stringify(rot([1, 2, 3], 0)), JSON.stringify(rot([1], 5)));
const iso = (s, t) => { const a = new Map(), b = new Map(); for (let i = 0; i < s.length; i++) { if (a.has(s[i]) && a.get(s[i]) !== t[i]) return false; if (b.has(t[i]) && b.get(t[i]) !== s[i]) return false; a.set(s[i], t[i]); b.set(t[i], s[i]); } return true; };
console.log("205", iso("egg", "add"), iso("foo", "bar"), iso("paper", "title"), iso("badc", "baba"), iso("a", "a"), iso("ab", "aa"));
const inter = (x, y) => { const s = new Set(x); return [...new Set(y.filter((v) => s.has(v)))]; };
console.log("349", JSON.stringify(inter([1, 2, 2, 1], [2, 2])), JSON.stringify(inter([4, 9, 5], [9, 4, 9, 8, 4])), JSON.stringify(inter([1, 2, 3], [4, 5])), JSON.stringify(inter([0, 0], [0])), JSON.stringify(inter([3], [3, 3, 3])));
const sub = (a, k) => { const m = new Map([[0, 1]]); let p = 0, c = 0; for (const v of a) { p += v; c += m.get(p - k) ?? 0; m.set(p, (m.get(p) ?? 0) + 1); } return c; };
console.log("560", sub([1, 1, 1], 2), sub([1, 2, 3], 3), sub([3], 3), sub([1, -1, 0], 0), sub([0, 0, 0], 0));
