/**
 * build-schema.js
 * Concatenates prisma/modules/*.prisma files into prisma/schema.prisma
 *
 * Run: node prisma/build-schema.js
 * Or:  npm run schema:build
 */

const fs = require('fs');
const path = require('path');

const modulesDir = path.join(__dirname, 'modules');
const outputFile = path.join(__dirname, 'schema.prisma');

const ORDER = [
  '_base.prisma',
  'enums.prisma',
  'user.prisma',
  'tenant.prisma',
  'customer.prisma',
  'product.prisma',
  'plan.prisma',
  'subscription.prisma',
  'license.prisma',
  'usage.prisma',
  'billing.prisma',
  'webhook.prisma',
  'audit.prisma',
  'invite.prisma',
];

const header = `// ═══════════════════════════════════════════════════════════════
// AUTO-GENERATED — DO NOT EDIT DIRECTLY
// Edit files in prisma/modules/ then run: npm run schema:build
// Generated: ${new Date().toISOString()}
// ═══════════════════════════════════════════════════════════════

`;

const parts = ORDER.map((filename) => {
  const filePath = path.join(modulesDir, filename);
  if (!fs.existsSync(filePath)) {
    console.warn(`Warning: Module not found, skipping: ${filename}`);
    return '';
  }
  const content = fs.readFileSync(filePath, 'utf8');
  return content.trimEnd() + '\n';
});

const output = header + parts.join('\n');
fs.writeFileSync(outputFile, output, 'utf8');

console.log(`schema.prisma built from ${ORDER.length} modules`);
console.log(`Output: ${outputFile}`);
console.log(`Size: ${(output.length / 1024).toFixed(1)} KB`);
