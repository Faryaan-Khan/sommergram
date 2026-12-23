// Finds totals stated in the text, such as "twelve functional requirements", that differ from the model.
const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const NUMBER = `(?:${TENS.join('|')})(?:[- ](?:${UNITS.slice(1, 10).join('|')}))?|${[...UNITS].reverse().join('|')}`;

const value = (s) => {
  if (/^\d+$/.test(s)) return Number(s);
  const [a, b] = s.toLowerCase().split(/[- ]/), ten = TENS.indexOf(a);
  return ten < 0 ? UNITS.indexOf(a) : (ten + 2) * 10 + (b ? UNITS.indexOf(b) : 0);
};

// Longer names first, so "non-functional requirements" is not read as "requirements".
const THINGS = [
  ['non-?functional requirements', (m) => m.nonFunctional.length], ['functional requirements', (m) => m.functional.length], ['requirements', (m) => m.functional.length + m.nonFunctional.length],
  ['use cases', (m) => m.useCases.length], ['test cases', (m) => m.tests.length], ['stakeholders', (m) => m.stakeholders.length], ['actors', (m) => m.actors.length],
  ['activity diagrams', (m) => m.activities.length], ['sequence diagrams', (m) => m.sequences.length],
];
// Words before the number that show the text means only some of them.
const PART = /\b(?:of|first|last|next|other|another|further|only|these|those|least|most|than|to|about|and|or|table|figure|chapter|section|step|version|increment|phase|sprint)\s+$/i;
const N = `(?<![\\w.,-])(\\d{1,3}|${NUMBER})`;

export function countClaims(text, m) {
  const plain = text.replace(/[*`]/g, ''), found = [], taken = [];
  const add = (index, n, said, actual) => { if (value(n) > 1 && value(n) !== actual) found.push({ said, actual }); taken.push(index); };
  // "eight functional and five non-functional requirements" states two totals at once.
  for (const x of plain.matchAll(new RegExp(`${N} (functional|non-?functional) and (\\d{1,3}|${NUMBER}) (functional|non-?functional) requirements\\b`, 'gi'))) {
    if (PART.test(plain.slice(0, x.index))) continue;
    for (const [n, kind] of [[x[1], x[2]], [x[3], x[4]]]) add(x.index, n, `${n} ${kind} requirements`, /^non/i.test(kind) ? m.nonFunctional.length : m.functional.length);
  }
  const pair = taken.length > 0;
  for (const [name, total] of THINGS) {
    for (const x of plain.matchAll(new RegExp(`${N} ${name}\\b`, 'gi'))) {
      const before = plain.slice(0, x.index);
      if (pair && / (?:functional|non-?functional) and $/i.test(before)) continue;
      // "and" joins two totals ("seven use cases and nine actors") as often as it adds a part, so it needs a total before it.
      if (PART.test(before) && !(/\band\s+$/i.test(before) && /(?:requirements|cases|stakeholders|actors|diagrams?),? and\s+$/i.test(before))) continue;
      add(x.index, x[1], x[0], total(m));
    }
  }
  return found;
}
