const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const src = path.join(__dirname, '../src')
const files = []
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
  }
}
walk(src)
const source = files.map(file => fs.readFileSync(file, 'utf8')).join('\n')
for (const forbidden of ['demoWait', 'seedServices', 'initialEmployees', 'initialRecords', 'payrollFixtures', 'Iomsto-demo1', 'iomsto.example']) {
  assert.equal(source.includes(forbidden), false, `forbidden demo source remains: ${forbidden}`)
}
for (const required of ['src/api/httpClient.ts', 'src/api/services.ts', 'src/api/authTokenStore.ts', 'src/types/hr.ts', 'src/state/appState.ts', 'src/hooks/useApiResource.ts']) {
  assert.equal(fs.existsSync(path.join(__dirname, '..', required)), true, `missing architecture file: ${required}`)
}
console.log(`Architecture smoke test passed for ${files.length} TypeScript files.`)
