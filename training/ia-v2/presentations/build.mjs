import {readFileSync,writeFileSync} from 'node:fs';
import {buildDeck} from './render.mjs';
const [seed,spec,out]=process.argv.slice(2);
if(!seed||!spec||!out)throw Error('Usage: node build.mjs seed.pptx J2.json output.pptx');
writeFileSync(out,buildDeck(readFileSync(seed),JSON.parse(readFileSync(spec,'utf8'))));
