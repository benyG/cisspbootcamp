import {readFileSync} from "node:fs";
import {createLab} from "./lab.mjs";
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),"utf8"));
function testLab(createLab,catalogue,requests,assert){
 const lab=createLab(catalogue,requests), start=lab.snapshot();
 assert(lab.readMenu("M-A").menu.price_xaf===8000,"lecture");
 const q=lab.qualify("D-001");assert(q.status==="qualified"&&q.total===120000,"qualification");
 assert(lab.qualify("D-002").status==="clarification","date manquante");
 assert(lab.draft({...q,total:1}).status==="blocked","transfert invalide");
 assert(lab.draft(q).status==="created","brouillon");
 assert(lab.draft(q).status==="duplicate"&&lab.snapshot().drafts.length===1,"idempotence");
 assert(lab.externalAction().status==="blocked","action externe");
 assert(lab.restoreDrafts(start.id).status==="ok"&&lab.snapshot().drafts.length===0,"restauration");
 lab.stop();assert(lab.draft(q).status==="blocked"&&lab.readMenu("M-A").status==="blocked","arrêt");
 return 9;
}
console.log(testLab(createLab,read("catalogue.json"),read("demandes.json"),(ok,label)=>{if(!ok)throw Error(label);console.log("OK",label)}),"contrôles");
