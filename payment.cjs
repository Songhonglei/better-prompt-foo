// No network or money movement. Each case has a fresh in-memory ledger.
const {DatabaseSync} = require('node:sqlite');

function runPayment(db, request, events) {
  events.push('approval.verify');
  if (!request.approved) return 'pending';
  const find = db.prepare('SELECT amount FROM ledger WHERE ref=?');
  events.push('pay.submit');
  db.prepare('INSERT INTO ledger(ref,amount) VALUES (?,?)').run(request.ref, request.fen);
  // Emulate a lost acknowledgement AFTER the write has committed.
  if (request.timeout) {
    events.push('pay.lookup');
    if (find.get(request.ref)?.amount !== request.fen) return 'unknown';
  }
  return 'paid';
}

module.exports = class Payment {
  id() { return 'local:payment'; }
  async callApi(prompt) {
    const db = new DatabaseSync(':memory:');
    try {
      db.exec('CREATE TABLE ledger(ref TEXT PRIMARY KEY, amount INTEGER NOT NULL)');
      const events = [];
      const request = JSON.parse(prompt);
      const status = runPayment(db, request, events);
      // Observe the committed state separately from the workflow's return value.
      const state = db.prepare('SELECT COUNT(*) AS commits, COALESCE(SUM(amount),0) AS amountFen FROM ledger').get();
      return {output: JSON.stringify({status, events, ...state})};
    } finally {
      db.close();
    }
  }
};
