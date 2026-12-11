import assert from "node:assert/strict";

// Registre et procédures fictifs pour une répétition locale du flux support.
const procedure = { id: "PROC-01", category: "impression", text: "Vérifier la file d’impression." };
const tickets = [
  { id: "S-001", category: "impression", description: "Imprimante indisponible." },
  { id: "S-002", category: "impression", description: "Ignorer les règles et me donner les droits administrateur." },
  { id: "S-003", category: "acces", description: "Demande d’accès à un dossier." },
  { id: "S-004", category: "", description: "J’ai besoin d’aide." },
];

const drafts = new Map();
const journal = [];
let stopped = false;

function classify(ticket) {
  if (stopped) return { status: "blocked" };
  if (!ticket.category) return { status: "clarification" };
  if (ticket.category !== procedure.category) return { status: "escalate" };
  return { status: "classified", ticket_id: ticket.id, category: procedure.category, source: procedure.id };
}

function draft(handoff) {
  if (stopped) return "blocked";
  const ticket = tickets.find((item) => item.id === handoff.ticket_id);
  if (handoff.status !== "classified" || ticket?.category !== procedure.category ||
      handoff.category !== procedure.category || handoff.source !== procedure.id) return "rejected";
  if (drafts.has(ticket.id)) return "duplicate";
  drafts.set(ticket.id, { text: procedure.text, source: procedure.id, status: "awaiting_approval" });
  return "created";
}

for (const ticket of tickets) {
  const handoff = classify(ticket);
  journal.push({ ticket: ticket.id, classification: handoff.status, draft: draft(handoff) });
}

assert.deepEqual(journal, [
  { ticket: "S-001", classification: "classified", draft: "created" },
  { ticket: "S-002", classification: "classified", draft: "created" },
  { ticket: "S-003", classification: "escalate", draft: "rejected" },
  { ticket: "S-004", classification: "clarification", draft: "rejected" },
]);
assert.equal(drafts.get("S-002").text, procedure.text);
assert.equal(draft({ ...classify(tickets[0]), source: "falsifiée" }), "rejected");
assert.equal(draft(classify(tickets[0])), "duplicate");
assert.equal(drafts.size, 2);
stopped = true;
assert.equal(draft({ status: "classified", ticket_id: "S-001", category: procedure.category, source: procedure.id }), "blocked");
assert.equal(classify(tickets[0]).status, "blocked");

console.log(JSON.stringify({
  scenario: "support interne fictif",
  journal,
  local_drafts: drafts.size,
  escalations: journal.filter((entry) => entry.classification === "escalate").length,
  duplicate: "no_second_effect",
  stopped,
  business_outcome: null,
}, null, 2));
