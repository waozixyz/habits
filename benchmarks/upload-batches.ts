import { print } from "ziran"
import { byteLength } from "ziran/text/utf8"
import { emptyOutbox, enqueue, acknowledge } from "ziran/sync/outbox"
import type { Outbox, Write } from "ziran/sync/outbox"
import { sealRequest } from "waozi/entity/inbe-wire"
import type { Request } from "waozi/entity/inbe-sync"
import { selectUploads, uploadLimits } from "../data/sync/uploads"
import { collections } from "../data/sync/collections"

const seed = 0x12345678
const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"
// Registry order: habits, days, entries, changes, rewards, wallet, settings.
const dayCollection = collections[1]
const entryCollection = collections[2]

export function fixture(long: boolean, days = 7300, entries = 400): Outbox {
  let state = seed
  function random(): number {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return state >>> 0
  }
  function answer(): string {
    const chars: string[] = []
    for (let i = 0; i < 95000; i++) {
      chars.push(alphabet[random() & 63])
    }
    return chars.join("")
  }
  let queue = emptyOutbox()
  let chunk: Write[] = []
  function flush(): void {
    const next = enqueue(queue, chunk)
    if (next === undefined) {
      throw new Error("enqueue failed at " + queue.writes.length)
    }
    queue = next
    chunk = []
  }
  function add(write: Write): void {
    chunk.push(write)
    if (chunk.length === 1000) {
      flush()
    }
  }
  let seconds = 1700000000
  const months = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  let year = 2021
  let month = 1
  let day = 1
  for (let i = 0; i < days; i++) {
    const local_date = year * 10000 + month * 100 + day
    for (let h = 0; h < 6; h++) {
      const habit_id = "bench-habit-" + h
      const document = JSON.stringify({
        habit_id, local_date, completed: true, count: 1 + random() % 3,
        session_count: 1, updated_at: seconds++, completion_minute: 540
      })
      add({ collection: dayCollection, id: habit_id + ":" + local_date, document })
    }
    const length = month === 2 && year % 4 === 0 ? 29 : months[month - 1]
    day++
    if (day > length) {
      day = 1
      month++
      if (month > 12) {
        month = 1
        year++
      }
    }
  }
  if (long) {
    for (let i = 0; i < entries; i++) {
      const id = "bench-entry-" + i
      const started_at = 1699956000
      const document = JSON.stringify({
        id, habit_id: "bench-habit-" + (i % 6), local_date: 20231114,
        started_at, ended_at: started_at + 60, start_minute: 600,
        answers: [{ id: 1, answer_type: 1, question: "bench", value: answer() }],
        deleted_at: 0, updated_at: seconds++
      })
      add({ collection: entryCollection, id, document })
    }
  }
  flush()
  if (queue.writes.length !== days * 6 + (long ? entries : 0)) {
    throw new Error("unexpected fixture size")
  }
  return queue
}

export function drain(queue: Outbox, limit: number) {
  const copies: Record<string, string> = {}
  const owner = "a".repeat(64)
  const key = Array.from({ length: 32 }, (_, i) => i)
  let serial = 0
  function nonce(): number[] {
    serial++
    return Array.from({ length: 12 }, (_, i) => i === 0 ? serial % 256 : i === 1 ? Math.floor(serial / 256) : 0)
  }
  const policy = { accepts: () => true }
  let rounds = 0
  let select_ms = 0
  let seal_ms = 0
  let ack_ms = 0
  let records = 0
  let sealed_bytes = 0
  let plaintext_bytes = 0
  let max_batch_bytes = 0
  let max_batch_count = 0
  let pending = queue
  while (pending.writes.length > 0) {
    const start = Date.now()
    const writes = selectUploads(pending, copies, limit, uploadLimits.bytes)
    select_ms += Date.now() - start
    if (writes === undefined || writes.length === 0 || writes.length > limit || writes.length > uploadLimits.records) {
      throw new Error("invalid selection at " + records)
    }
    const sequences: number[] = []
    let bytes = 0
    for (const write of writes) {
      // A fresh queue has consecutive sequences and drains in insertion order.
      if (write.sequence !== records + 1) {
        throw new Error("missing or repeated sequence at " + records)
      }
      records++
      sequences.push(write.sequence)
      bytes += byteLength(write.document)
    }
    if (bytes > uploadLimits.bytes) {
      throw new Error("plaintext limit exceeded")
    }
    const request: Request = { since: 0, cursor: "", complete: false, writes }
    const sealing = Date.now()
    const sealed = sealRequest(request, owner, "habits", key, nonce, policy)
    seal_ms += Date.now() - sealing
    if (sealed === undefined) {
      throw new Error("seal failed at " + records)
    }
    const acknowledging = Date.now()
    const next = acknowledge(pending, sequences)
    ack_ms += Date.now() - acknowledging
    if (next === undefined) {
      throw new Error("acknowledge failed at " + records)
    }
    pending = next
    rounds++
    sealed_bytes += byteLength(sealed)
    plaintext_bytes += bytes
    max_batch_bytes = Math.max(max_batch_bytes, bytes)
    max_batch_count = Math.max(max_batch_count, writes.length)
  }
  const empty = selectUploads(pending, copies, limit, uploadLimits.bytes)
  if (empty === undefined || empty.length !== 0 || records !== queue.writes.length) {
    throw new Error("incomplete drain")
  }
  const total_ms = select_ms + seal_ms + ack_ms
  return { rounds, select_ms, seal_ms, ack_ms, total_ms, records, sealed_bytes,
    max_batch_bytes, max_batch_count, plaintext_bytes }
}

type Result = ReturnType<typeof drain>

function stats(values: number[]) {
  values.sort((a, b) => a - b)
  return { min: values[0], median: values[1] }
}

function summary(runs: Result[]) {
  const first = runs[0]
  return {
    total_ms: stats(runs.map(r => r.total_ms)), select_ms: stats(runs.map(r => r.select_ms)),
    seal_ms: stats(runs.map(r => r.seal_ms)), ack_ms: stats(runs.map(r => r.ack_ms)),
    rounds: first.rounds, records: first.records, sealed_bytes: first.sealed_bytes,
    plaintext_bytes: first.plaintext_bytes
  }
}

function scenario(name: string, long: boolean) {
  const queue = fixture(long)
  const small: Result[] = []
  const large: Result[] = []
  for (let repeat = 1; repeat <= 3; repeat++) {
    const limits = repeat % 2 === 1 ? [16, 200] : [200, 16]
    for (const limit of limits) {
      const runs = limit === 16 ? small : large
      const r = drain(queue, limit)
      if (small.length > 0 && (r.records !== small[0].records || r.plaintext_bytes !== small[0].plaintext_bytes)) {
        throw new Error("scenario totals changed")
      }
      if (runs.length > 0 && (r.rounds !== runs[0].rounds || r.sealed_bytes !== runs[0].sealed_bytes)) {
        throw new Error("batch totals changed")
      }
      runs.push(r)
      print(JSON.stringify({
        scenario: name, limit, repeat, rounds: r.rounds, select_ms: r.select_ms,
        seal_ms: r.seal_ms, ack_ms: r.ack_ms, total_ms: r.total_ms, records: r.records,
        sealed_bytes: r.sealed_bytes, max_batch_bytes: r.max_batch_bytes, max_batch_count: r.max_batch_count
      }))
    }
  }
  return { "16": summary(small), "200": summary(large) }
}

export function main(): void {
  const days = scenario("days", false)
  const mixed = scenario("days+long", true)
  print(JSON.stringify({ days, "days+long": mixed, uploadLimits }))
}
