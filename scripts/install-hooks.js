// Points git at .githooks. Runs from `npm install` ("prepare"), and must never
// fail it: EAS Build and source archives have no git repository.
const { execFileSync } = require('node:child_process');
const { existsSync } = require('node:fs');

if (existsSync('.git')) {
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks']);
  } catch (error) {
    console.warn(`Git hooks not installed: ${error.message}`);
  }
}
