// Conventional Commits check, used by the commit-msg hook and by CI.
// Usage: node scripts/check-commit-message.js <message-file>
const { readFileSync } = require('node:fs');

const CONVENTIONAL = /^(feat|fix|chore|test|docs|refactor)(\([a-z0-9-]+\))?!?: \S.*$/;
const WRITTEN_BY_GIT = /^(Merge |Revert "|fixup! |squash! )/;

const subject = readFileSync(process.argv[2], 'utf8')
  .split(/\r?\n/)
  .find((line) => line.trim() !== '' && !line.startsWith('#'));

if (!subject || !(CONVENTIONAL.test(subject) || WRITTEN_BY_GIT.test(subject))) {
  console.error(`Commit message rejected: "${subject ?? ''}"`);
  console.error(
    'Expected "type: description", type one of feat, fix, chore, test, docs, refactor.'
  );
  process.exit(1);
}
