#!/usr/bin/env python3
"""Stage a read-only snapshot of an original Habits account database."""

import argparse
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import tempfile


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def sha256(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def read_account(database, owner, node):
    with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA query_only=ON")
        db.execute("BEGIN")
        meta = dict(db.execute("SELECT key, value FROM meta"))
        if meta.get("habits_initialized") != "true":
            raise ValueError("The original account database has never finished its first sync")
        groups = {}
        for group, table in (
            ("habits", "habits"),
            ("entries", "habit_entries"),
            ("changes", "habit_changes"),
            ("rewards", "habit_rewards"),
            ("wallet", "habit_coins"),
        ):
            groups[group] = [
                {key: row[key] for key in row.keys() if key != "user_id"}
                for row in db.execute(f"SELECT * FROM {table} WHERE user_id=? ORDER BY id", (owner,))
            ]
        groups["days"] = [
            dict(row)
            for row in db.execute(
                "SELECT d.* FROM habit_days d JOIN habits h ON h.id=d.habit_id "
                "WHERE h.user_id=? ORDER BY d.habit_id, d.local_date",
                (owner,),
            )
        ]
        groups["settings"] = [
            dict(row)
            for row in db.execute(
                "SELECT key,value,updated_at FROM settings WHERE user_id=? AND "
                "(key IN ('habit_shop_borrow_limit','habits_name_width',"
                "'habit_stats_trend_selection','habits_guide_seen') "
                "OR key GLOB 'habit_stats_series.?*') ORDER BY key",
                (owner,),
            )
        ]
        pending = [
            dict(row)
            for row in db.execute(
                "SELECT q.seq, q.entity_type, q.entity_id, q.local_date, q.queued_at, "
                "(d.seq IS NOT NULL) AS allow_delete FROM sync_outbox q "
                "LEFT JOIN habits_local_deletions d ON d.seq=q.seq "
                "WHERE q.entity_type<>'habit_setting' ORDER BY q.seq"
            )
        ]
        copies = [list(row) for row in db.execute("SELECT collection,id,json FROM sync_record_copies")]
        receipts = []
        if db.execute("SELECT 1 FROM sqlite_master WHERE name='habits_commit_receipts'").fetchone():
            receipts = [
                list(row)
                for row in db.execute(
                    "SELECT id,request_hash,revision FROM habits_commit_receipts WHERE user_id=? "
                    "AND account_id=COALESCE((SELECT value FROM settings "
                    "WHERE user_id=? AND key='sync_public_id'),'')",
                    (owner, owner),
                )
            ]
        server_version = (
            int(meta.get("habits_server_version", "0"))
            if int(meta.get("habits_record_fields", "0")) >= 1
            else 0
        )
    return {
        "version": 1,
        "owner": owner,
        "node": node,
        "serverVersion": server_version,
        "groups": groups,
        "pending": pending,
        "copies": copies,
        "receipts": receipts,
    }


def stage(path, snapshot):
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent) as file:
        file.write(encode(snapshot))
        file.flush()
        os.fsync(file.fileno())
        os.link(file.name, path)
        fd = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("owner", help="The original 64-digit lowercase hexadecimal account ID")
    parser.add_argument("node", help="The exact original account node URL")
    args = parser.parse_args()
    if not re.fullmatch("[0-9a-f]{64}", args.owner) or not args.node:
        parser.error("Expected a lowercase hexadecimal account ID and its original node URL")
    data = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share")
    original = Path(os.environ.get("KRYON_APP_DATA") or data / "kryon/apps")
    source = original / "habits-accounts" / (f"{args.owner}.{sha256(args.node)}.sqlite3")
    scoped = data / "ziran/habits" / ("account-" + sha256(encode([args.owner, args.node])))
    target = scoped.with_name(scoped.name + "-habits-sqlite-v1.json")
    account = scoped.with_name(scoped.name + "-habits-v1.json")
    try:
        if account.exists():
            raise ValueError("A Tao document already exists for this account")
        stage(target, read_account(source.resolve(), args.owner, args.node))
    except (OSError, ValueError, sqlite3.Error) as error:
        parser.exit(1, f"Habits migration: {error}\n")
    print("Habits account snapshot staged. Open the same account in Tao Habits to import it.")


if __name__ == "__main__":
    main()
