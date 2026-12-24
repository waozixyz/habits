// Offline Moto comparison. Keep each drain small enough for the foreground app.
import { documents } from "ziran/storage/documents";
import { drain, fixture } from "./upload-batches";

const store = documents("upload-check");
let step = 0;
let queue: ReturnType<typeof fixture> | undefined;
const results: ReturnType<typeof drain>[] = [];
function frame() {
  if (!store.ready()) return !store.failed();
  if (step >= 12) return false;
  if (!queue) {
    queue = fixture(step >= 6, 200, 12);
    return true;
  }
  const limit = [16, 200, 200, 16, 16, 200][step % 6];
  const result = drain(queue, limit);
  if (step % 6 && results[step - 1].plaintext_bytes !== result.plaintext_bytes) {
    throw new Error("different upload contents");
  }
  results.push(result);
  step++;
  if (step === 6) queue = undefined;
  store.write("results", JSON.stringify(results));
  return true;
}
export default <window title="Offline upload check" w={320} h={240}>
  <main onFrame={frame} />
</window>;
