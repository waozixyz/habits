import { print } from "ziran";
import { documents, type DocumentWrite } from "ziran/storage/documents";
import { accountDocuments } from "ziran/storage/accounts";
import { createAccountStore } from "../data/account";
import { documentName, load } from "../data/document";
import { emptyDay, newHabit } from "../data/defaults";
import { emptyRecords } from "../data/wire";
import { validAccountDocument } from "../data/sync/state";
import { createBackupStore } from "../data/backup-store";
import { dateAgo } from "../habit/date";

const files = documents("history-account-test"), scope = { owner: "fixture", node: "https://fixture.invalid" };
const scoped = accountDocuments(files, scope);
const account = createAccountStore(files, scope);
const rows = emptyRecords("initial");
rows.habits.push(newHabit("a", "A", 0), newHabit("b", "B", 1));
for (let d = 2099; d >= 0; d--) rows.days.push(emptyDay("b", dateAgo(20261223, d)));
rows.days[3].extra = "界";
function wait(write?: DocumentWrite) {
  const stop = Date.now() + 5000;
  while (write && !write.done()) {
    if (write.failed() || write.conflict() || Date.now() > stop) throw "Write error";
  }
}
wait(scoped.write(documentName, JSON.stringify({ version: 1, records: JSON.stringify(rows), receipts: {} })));
let edits = 0;
function change(id: string, date: number) {
  const patch = emptyRecords("");
  patch.days.push({ ...emptyDay(id, date), count: 1, completed: true });
  const saved = account.commit({ id: String(++edits), base: account.read().records.revision, records: patch });
  if (saved.status !== "ok") throw "Account commit rejected";
  wait(saved.write);
  const fresh = load(accountDocuments(files, scope), validAccountDocument);
  if (!fresh.history || fresh.records.revision !== saved.revision ||
      JSON.stringify(fresh.records) !== JSON.stringify(account.read().records)) throw "Wrong account order at edit " + String(edits) + " status " + fresh.status;
}
change("b", 20261222);
change("a", 20261225);
change("a", 20261224);
change("a", 20261225);
const queued = account.uploads(20);
if (!queued.writes.length) throw "No queued changes";
let status = account.acknowledge(queued.writes.map(row => row.sequence));
const end = Date.now() + 5000;
while (status === "pending" && Date.now() < end) status = account.acknowledge([]);
const fresh = load(accountDocuments(files, scope), validAccountDocument);
if (status !== "ok" || !fresh.history || fresh.records.days[5].extra !== "界" ||
    fresh.records.days.length !== 2102 || account.uploads(20).writes.length) throw "Metadata or rows lost";
const backup = createBackupStore(accountDocuments(files, scope), true, true).read();
if (JSON.stringify(backup) !== JSON.stringify(fresh.records)) throw "Backup missing days";
const other = accountDocuments(files, { ...scope, owner: "other" });
wait(other.write(documentName, scoped.read(documentName).text));
if (load(other, validAccountDocument).status !== "failed") throw "History crossed owners";
print("PASS account sort order, unknown fields, backup, outbox acknowledgment and scope separation");
