import { print } from "ziran";
import { documents } from "ziran/storage/documents";
import { accountDocuments } from "ziran/storage/accounts";
import { createAccountStore } from "../data/account";
import { documentName } from "../data/document";
import { emptyDay, newHabit } from "../data/defaults";
import { emptyRecords } from "../data/wire";
import { dateAgo } from "../habit/date";
import type { Records } from "../data/records";

const storage = documents("habits-test-paged-account");
const scope = { owner: "fixture", node: "https://fixture.invalid" };
const store = createAccountStore(storage, scope);
function save(id: string, records: Records): string {
  const receipt = store.commit({ id, base: store.read().records.revision, records });
  if (receipt.status !== "ok") throw "commit failed";
  const write = receipt.write;
  if (write !== undefined) {
    for (let i = 0; i < 20000 && !write.done(); i++) {
      if (write.failed() || write.conflict()) throw "write failed";
    }
    if (!write.done()) throw "write timeout";
  }
  return receipt.revision;
}
const seed = emptyRecords("");
seed.habits.push(newHabit("habit", "Fixture", 0));
for (let i = 0; i < 130; i++) {
  seed.days.push(emptyDay("habit", dateAgo(20261201, i)));
}
save("seed", seed);
const patch = emptyRecords("");
patch.days.push({ ...emptyDay("habit", 20261201), completed: true, count: 1 });
const revision = save("tick", patch);
let status = store.acknowledge([1]);
for (let i = 0; i < 20000 && status === "pending"; i++) status = store.acknowledge([1]);
if (status !== "ok") throw "acknowledgement failed";
// Bypass the process cache. A stale envelope can look fine until restart.
const file = accountDocuments(storage, scope).read(documentName);
const saved = JSON.parse(file.text) as { records: string; outbox: { writes: { sequence: number }[] } };
const rows = JSON.parse(saved.records) as Records;
if (rows.revision !== revision || rows.days.length !== 130 ||
    !rows.days.some((row) => row.local_date === 20261201 && row.completed) ||
    saved.outbox.writes.some((row) => row.sequence === 1)) throw "stale records after ack";
print("PASS paged account history survives acknowledgement");
