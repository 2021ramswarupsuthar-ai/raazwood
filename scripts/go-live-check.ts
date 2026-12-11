// Run with the production settings loaded:  npm run check:golive
// (locally: dotenv -e .env.production is not needed; it reads the same variables Vercel will use)
import { checkProductionEnv } from '../src/lib/quality.ts';

const issues = checkProductionEnv(process.env);
const must = issues.filter((i) => i.level === 'must');
const should = issues.filter((i) => i.level === 'should');
for (const i of must) console.log(`MUST    ${i.key}: ${i.why}`);
for (const i of should) console.log(`SHOULD  ${i.key}: ${i.why}`);
if (issues.length === 0) console.log('All production settings look good.');
else console.log(`\n${must.length} must-fix, ${should.length} recommended.`);
process.exit(must.length ? 1 : 0);
