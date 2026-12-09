import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const root = resolve(process.cwd(), "training/ia-v2");
function validate(chain){const known=new Set(),rev=new Map();for(let i=0;i<chain.length;i++){const d=chain[i];if(d.day!==i+2||d.schema_version!=="1.0"||d.project_id!==chain[0].project_id||!Number.isInteger(d.revision)||d.revision<1||d.status!=="validated"||!d.validation.confirmed||!d.validation.note.trim()||!d.decisions.some(x=>x.status==="approved")||d.decisions.some(x=>x.status==="proposed"))throw Error("invalid design "+d.day);if(d.upstream.length!==rev.size||new Set(d.upstream.map(x=>x.day)).size!==rev.size||d.upstream.some(x=>rev.get(x.day)!==x.revision))throw Error("stale upstream "+d.day);const items=Object.values(d.payload).flat();if(Object.values(d.payload).some(x=>!Array.isArray(x)||!x.length))throw Error("empty payload");for(const x of items){if(known.has(x.id))throw Error("duplicate "+x.id);known.add(x.id)}for(const x of items)for(const id of x.references)if(!known.has(id))throw Error("missing "+id);for(const e of d.evidence)if(e.status!=="not_run"&&(!e.observation.trim()||!e.reference.trim()))throw Error("evidence");rev.set(d.day,d.revision)}return true}
const data = Array.from({length:5},(_,i)=>JSON.parse(readFileSync(resolve(root,`skills/batisseur-ia-j${i+2}/examples/kofi-design.json`),"utf8")));
const tests = [["chaîne Kofi",()=>{},true],
["révision J2 obsolète",x=>x[0].revision++,false],
["référence inconnue",x=>x[1].payload.resources[0].references.push("P-999"),false],
["dossier non validé",x=>x[0].status="draft",false],
["identifiant dupliqué",x=>x[1].payload.resources[0].id="P-001",false],
["preuve sans observation",x=>x[2].evidence[0].status="passed",false],
["projet différent",x=>x[3].project_id="other",false],
["jour amont manquant",x=>x[4].upstream.pop(),false]];
for(const [name,change,expected] of tests){const x=structuredClone(data);change(x);let actual;try{actual=validate(x)}catch{actual=false}assert.equal(actual,expected,name);console.log("OK",name);}

const support = Array.from({length:5},(_,i)=>JSON.parse(readFileSync(resolve(root,`skills/batisseur-ia-j${i+2}/examples/support-design.json`),"utf8")));
assert.equal(validate(support),true);console.log("OK chaîne support interne");
