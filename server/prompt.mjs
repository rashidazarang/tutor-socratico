import { readFileSync } from 'node:fs';

const skill = readFileSync(new URL('../skills/socratic-tutor/SKILL.md', import.meta.url), 'utf8');
const boundary = skill.indexOf('\n---\n', 4);
if (!skill.startsWith('---\n') || boundary < 0) throw new Error('Invalid SKILL.md frontmatter.');
const instructions = skill.slice(boundary + 5).trim();

export function promptFor(locale) {
  const language = locale === 'en' ? 'English (en)' : 'Mexican Spanish (es)';
  return instructions + '\n\nHost settings\nMode: guided-chat\nSelected language: ' + language;
}
