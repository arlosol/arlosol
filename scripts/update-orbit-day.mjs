import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const orbitStart = '2026-12-01';
const shanghaiDate = new Intl.DateTimeFormat('sv-SE', {
  dateStyle: 'short',
  timeZone: 'Asia/Shanghai',
});

export function getOrbitDay(now = new Date()) {
  // Compare Shanghai calendar dates rather than elapsed local hours.
  const days = (Date.parse(shanghaiDate.format(now)) - Date.parse(orbitStart)) / 86_400_000;
  return Math.max(1, days + 1);
}

function replaceOnce(text, pattern, replacement, label) {
  if ([...text.matchAll(pattern)].length !== 1) {
    throw new Error(`Expected exactly one ¤{label} in README.md.`);
  }
  return text.replace(pattern, replacement);
}

export function updateOrbitDay(markdown, day) {
  const start = '<!-- ORBIT_DAY:START -->';
  const end = '<!-- ORBIT_DAY:END -->';
  if (markdown.split(start).length !== 2 || markdown.split(end).length !== 2) {
    throw new Error('Expected a single pair of Orbit Day markers in README.md.');
  }
  const badge = replaceOnce(markdown, /(<!-- ORBIT_DAY:START -->)([\s\S]*?)(<!-- ORBIT_DAY:END -->)/g,
    (_, open, content, close) => {
      const url = replaceOnce(content, /(https:\/\/img\.shields\.io\/badge\/Orbit-Day%20)\d+(?=-)/g,
        (_, prefix) => prefix + day, 'Orbit badge URL');
      const image = replaceOnce(url, /(alt="Orbit · Day )\d+(?=")/g,
        (_, prefix) => prefix + day, 'Orbit badge alt text');
      return open + image + close;
    }, 'marked Orbit badge block');

  // Update the snapshot inside its YAML fence, leaving unrelated Day text alone.
  let snapshotCount = 0;
  const result = badge.replace(/(^```yaml[ \t]*\r?\n)([\s\S]*?)(^```[ \t]*(?=\r?$))/gm,
    (_, open, content, close) => {
      const updated = content.replace(/^(orbiting_since:[ \t]+2026-12-01[ \t]+# Day )\d+(?=[ \t]*\r?$)/gm,
        (_, prefix) => {
          snapshotCount++;
          return prefix + day;
        });
      return open + updated + close;
    });
  if (snapshotCount !== 1) throw new Error('Expected exactly one orbiting_since line in a YAML block.');
  return result;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = new URL('../README.md', import.meta.url);
  const day = getOrbitDay();
  const current = await readFile(file, 'utf8');
  const updated = updateOrbitDay(current, day);
  if (updated !== current) await writeFile(file, updated, 'utf8');
  console.log(day);
}
