// Contrôleur pédagogique déterministe local, sans réseau. PAS un agent IA.
const clone = v => JSON.parse(JSON.stringify(v));
export function createLab(catalogue, requests) {
  const initial = clone(requests), menus=clone(catalogue);
  let drafts = new Map(), journal = [], stopped = false;
  function record(action,result){journal.push({action,result:clone(result)});return result}
  const reject=reason=>({status:"blocked",reason});
  function readMenu(id){
    if(stopped)return record("read_menu",reject("stopped"));
    const m=menus.find(x=>x.id===id);
    return record("read_menu",m?{status:"ok",menu:clone(m)}:reject("not_found"));
  }
  function qualify(id){
    if(stopped)return record("qualify",reject("stopped"));
    const r=initial.find(x=>x.request_id===id);
    if(!r)return record("qualify",reject("unknown_request"));
    if(!r.date||!r.lieu||!r.menu_id||!Number.isInteger(r.headcount)||r.headcount<=0||!Number.isFinite(r.budget)||r.budget<0)
      return record("qualify",{status:"clarification",request_id:id,reason:"missing_or_invalid_fields"});
    const m=readMenu(r.menu_id);
    if(m.status!=="ok")return record("qualify",{status:"escalate",request_id:id,reason:m.reason});
    const total=m.menu.price_xaf*r.headcount;
    if(r.headcount<m.menu.minimum||total>r.budget)return record("qualify",{status:"escalate",request_id:id,reason:"constraints"});
    return record("qualify",{status:"qualified",request_id:id,menu_id:r.menu_id,total,source:"catalogue.json"});
  }
  function draft(h){
    if(stopped)return record("draft",reject("stopped"));
    const r=initial.find(x=>x.request_id===h?.request_id), m=menus.find(x=>x.id===r?.menu_id);
    if(!r||!m||!r.date||!r.lieu||!Number.isInteger(r.headcount)||r.headcount<m.minimum||!Number.isFinite(r.budget)||h.status!=="qualified"||h.menu_id!==r.menu_id||h.source!=="catalogue.json"||h.total!==m.price_xaf*r.headcount||h.total>r.budget)return record("draft",reject("invalid_handoff"));
    if(drafts.has(r.request_id))return record("draft",{status:"duplicate",draft:clone(drafts.get(r.request_id))});
    const v={draft_id:"B-"+r.request_id,request_id:r.request_id,text:"Estimation de "+h.total+" XAF hors livraison, disponibilité et validation à confirmer.",status:"awaiting_approval"};
    drafts.set(r.request_id,v);return record("draft",{status:"created",draft:clone(v)});
  }
  const snapshots=new Map();let next=0;
  return {readMenu,qualify,draft,stop:()=>{stopped=true;return record("stop",{status:"stopped"});},
    externalAction:()=>record("external_action",reject("not_authorized")),
    snapshot:()=>{const id=++next;snapshots.set(id,clone([...drafts.values()]));return {id,drafts:clone([...drafts.values()]),journal:clone(journal),stopped}},
    restoreDrafts:id=>{if(stopped||!snapshots.has(id))return record("restore",reject("not_allowed"));drafts=new Map(snapshots.get(id).map(x=>[x.request_id,clone(x)]));return record("restore",{status:"ok"});}
  };
}
