// 타이머·스톱워치·뽀모도로 — 확인일 2026-12-07. 화면 갱신 횟수를 세지 않고 '시작 시각과 지금 시각의 차'로 계산해 밀리지 않는다.
// shortcut: Date.now 기준이라 사용 중 기기 시계를 바꾸면 그만큼 어긋난다, 노트북 덮개를 닫아도 맞게 가는 쪽을 택함(performance.now는 맥에서 잠자기 중 멈춤).
function pad(n) { return (n < 10 ? '0' : '') + n; }
function fmt(ms, cs) { // 밀리초 → "H:MM:SS" 또는 "MM:SS"(+ ".cc" 100분의 1초). 음수는 0
  ms = Math.max(0, Math.floor(ms));
  var t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
  return (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(s) + (cs ? '.' + pad(Math.floor(ms % 1000 / 10)) : '');
}
function fmtDown(ms) { return fmt(Math.ceil(Math.max(0, ms) / 1000) * 1000, false); } // 남은 시간은 올림(4.2초 남음 → 0:05), 0이 되는 순간이 종료
function toMs(h, m, s) { // 입력 → 밀리초. 빈칸은 0, 음수·숫자 아님은 오류
  var v = [h, m, s].map(function (x) { return x === '' || x == null ? 0 : Number(x); });
  if (v.some(function (x) { return !isFinite(x) || x < 0; })) throw new Error('시간은 0 이상의 숫자로 적어 주세요');
  var ms = Math.round((v[0] * 3600 + v[1] * 60 + v[2]) * 1000);
  if (ms <= 0) throw new Error('1초 이상으로 맞춰 주세요');
  if (ms > 100 * 3600000) throw new Error('100시간까지 맞출 수 있습니다');
  return ms;
}
// 스톱워치/타이머 공통 상태: {acc: 멈춰 있던 동안까지 쌓인 ms, at: 마지막 시작 시각(null이면 멈춤)}
function elapsed(st, now) { return st.acc + (st.at == null ? 0 : now - st.at); }
function start(st, now) { return st.at == null ? { acc: st.acc, at: now } : st; }
function pause(st, now) { return st.at == null ? st : { acc: elapsed(st, now), at: null }; }
function laps(marks) { // 누적 기록 [t1,t2,...] → [{n, lap(구간), total(누적)}], 가장 빠른·느린 구간 표시용 min/max 번호
  var out = marks.map(function (t, i) { return { n: i + 1, lap: t - (i ? marks[i - 1] : 0), total: t }; });
  if (out.length > 1) {
    var ls = out.map(function (x) { return x.lap; });
    out.fast = ls.indexOf(Math.min.apply(null, ls)) + 1; out.slow = ls.indexOf(Math.max.apply(null, ls)) + 1;
  }
  return out;
}
function pomo(k, cfg) { // k번째 구간(0부터) → {kind, min}. 집중-휴식 반복, 집중 every번째마다 긴 휴식 (시릴로 기본 25·5·15분, 4회)
  if (k % 2 === 0) return { kind: 'focus', min: cfg.focus, n: k / 2 + 1 };
  var n = (k + 1) / 2;
  return n % cfg.every === 0 ? { kind: 'long', min: cfg.long, n: n } : { kind: 'short', min: cfg.short, n: n };
}
if (typeof module !== 'undefined' && require.main === module) {
  var a = require('assert');
  a.strictEqual(fmt(0), '00:00'); a.strictEqual(fmt(59999), '00:59'); a.strictEqual(fmt(60000), '01:00');
  a.strictEqual(fmt(3600000), '1:00:00'); a.strictEqual(fmt(100 * 3600000 - 1), '99:59:59');
  a.strictEqual(fmt(83456, true), '01:23.45'); a.strictEqual(fmt(-5), '00:00');
  a.strictEqual(fmtDown(300000), '05:00'); a.strictEqual(fmtDown(299001), '05:00'); a.strictEqual(fmtDown(299000), '04:59');
  a.strictEqual(fmtDown(1), '00:01'); a.strictEqual(fmtDown(0), '00:00'); a.strictEqual(fmtDown(-300), '00:00');
  a.strictEqual(toMs('', '5', ''), 300000); a.strictEqual(toMs(1, 30, 0), 5400000); a.strictEqual(toMs(0, 0, 1.5), 1500); a.strictEqual(toMs(0, 90, 0), 5400000);
  a.throws(function () { toMs(0, 0, 0); }); a.throws(function () { toMs(0, -1, 0); }); a.throws(function () { toMs('a', 0, 0); }); a.throws(function () { toMs(101, 0, 0); });
  // 시작 1000 → 멈춤 4000 → 재시작 10000 → 12500: 3000 + 2500 = 5500 (멈춘 6초는 빼고)
  var st = start({ acc: 0, at: null }, 1000); a.strictEqual(elapsed(st, 2500), 1500);
  st = pause(st, 4000); a.strictEqual(elapsed(st, 9999), 3000); a.strictEqual(pause(st, 5000), st);
  st = start(st, 10000); a.strictEqual(start(st, 11000), st); a.strictEqual(elapsed(st, 12500), 5500);
  // 화면 갱신이 늦게 와도(백그라운드 탭) 값은 시각 차라 밀리지 않는다: 1초마다 세는 방식은 59번 불리면 59초라 하지만 실제는 60초
  a.strictEqual(elapsed(start({ acc: 0, at: null }, 0), 60000), 60000);
  var L = laps([30000, 62000, 90500]);
  a.deepStrictEqual(L.map(function (x) { return x.lap; }), [30000, 32000, 28500]); a.strictEqual(L[2].total, 90500); a.strictEqual(L.fast, 3); a.strictEqual(L.slow, 2);
  a.strictEqual(laps([5000]).fast, undefined);
  var cfg = { focus: 25, short: 5, long: 15, every: 4 }, seq = [];
  for (var k = 0; k < 8; k++) seq.push(pomo(k, cfg).kind + pomo(k, cfg).min);
  a.deepStrictEqual(seq, ['focus25', 'short5', 'focus25', 'short5', 'focus25', 'short5', 'focus25', 'long15']); // 4회 집중 = 25×4 + 5×3 + 15 = 130분
  a.strictEqual(seq.reduce(function (s, x) { return s + +x.replace(/\D/g, ''); }, 0), 130);
  a.strictEqual(pomo(6, cfg).n, 4); a.strictEqual(pomo(7, cfg).n, 4);
  console.log('ok');
}
