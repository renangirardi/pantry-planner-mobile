// Raises the committed /lib coverage thresholds when coverage passes a whole
// point. It never lowers them.
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const THRESHOLDS_FILE = 'coverage-thresholds.json';
const METRICS = ['lines', 'statements', 'functions', 'branches'];

const thresholds = JSON.parse(readFileSync(THRESHOLDS_FILE, 'utf8'));
const summary = JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8'));
let raised = false;

function measure(folder, metric) {
  const prefix = path.resolve(folder) + path.sep;
  let covered = 0;
  let total = 0;
  for (const [file, data] of Object.entries(summary)) {
    if (!file.startsWith(prefix)) continue;
    covered += data[metric].covered;
    total += data[metric].total;
  }
  return total === 0 ? 0 : Math.floor((covered / total) * 100);
}

for (const [folder, limits] of Object.entries(thresholds)) {
  for (const metric of METRICS) {
    const measured = measure(folder, metric);
    if (measured > limits[metric]) {
      limits[metric] = measured;
      raised = true;
    }
  }
}

if (raised) {
  writeFileSync(THRESHOLDS_FILE, `${JSON.stringify(thresholds, null, 2)}\n`);
  console.log(`Coverage rose: commit the new ${THRESHOLDS_FILE}.`);
}
