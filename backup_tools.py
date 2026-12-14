"""Admin tools to CHECK and MANUALLY RESTORE the Telegram-pinned database backup, all from the phone.

  /checkbackup                     -> reports the pinned KDM_AUTO_BACKUP: age, size, integrity, users, deposits, banners
  send a .db / .db.gz file with the caption /restorebackup
                                   -> validates it and pins it as the backup; the next boot restores from it

Only ADMIN_ID can use these (checked in kdm_mini_app.py). Everything here is read-only for the live database."""
import gzip, io, os, re, sqlite3, tempfile, time
import requests

MARKER = "KDM_AUTO_BACKUP"


def _api(token):
    return f"https://api.telegram.org/bot{token}"


def inspect_db_bytes(raw):
    """raw = .db or .db.gz bytes. Returns (ok, info dict | error string, db_bytes)."""
    if raw[:2] == b"\x1f\x8b":
        try:
            raw = gzip.decompress(raw)
        except Exception as e:
            return False, f"gzip file is damaged ({e})", None
    if raw[:16] != b"SQLite format 3\x00":
        return False, "this is not a SQLite database file", None
    fd, tmp = tempfile.mkstemp(suffix=".db"); os.close(fd)
    try:
        with open(tmp, "wb") as f:
            f.write(raw)
        c = sqlite3.connect(tmp)
        try:
            integ = c.execute("PRAGMA integrity_check").fetchone()[0]

            def n(sql):
                try:
                    return c.execute(sql).fetchone()[0]
                except Exception:
                    return None
            info = {"integrity": integ, "users": n("SELECT COUNT(*) FROM users"),
                    "payments": n("SELECT COUNT(*) FROM payments"),
                    "marketplace_posts": n("SELECT COUNT(*) FROM marketplace_posts"),
                    "banners": n("SELECT COUNT(*) FROM banners WHERE active=1"),
                    "banners_with_picture": n("SELECT COUNT(*) FROM banners WHERE active=1 AND data IS NOT NULL"),
                    "size_kb": round(len(raw) / 1024, 1)}
        finally:
            c.close()
    except Exception as e:
        return False, f"cannot read database ({type(e).__name__}: {e})", None
    finally:
        try: os.remove(tmp)
        except OSError: pass
    if info["integrity"] != "ok":
        return False, f"integrity check failed: {info['integrity']}", None
    if not info["users"]:
        return False, "database has no users -- refusing it", None
    return True, info, raw


def fetch_pinned(token, chat_id):
    """Returns (caption, raw_bytes) of the pinned KDM_AUTO_BACKUP file, or raises RuntimeError with a readable reason."""
    api = _api(token)
    chat = requests.get(f"{api}/getChat", params={"chat_id": chat_id}, timeout=20).json().get("result") or {}
    pm = chat.get("pinned_message") or {}
    if not pm.get("document") or not str(pm.get("caption", "")).startswith(MARKER):
        raise RuntimeError("no pinned KDM_AUTO_BACKUP file in the admin chat -- there is NO backup to restore from")
    gf = requests.get(f"{api}/getFile", params={"file_id": pm["document"]["file_id"]}, timeout=20).json()
    path = (gf.get("result") or {}).get("file_path")
    if not path:
        raise RuntimeError(f"Telegram would not give the file back: {gf.get('description') or gf}")
    r = requests.get(f"https://api.telegram.org/file/bot{token}/{path}", timeout=120)
    r.raise_for_status()
    return str(pm.get("caption", "")), r.content, int(pm.get("date") or 0)


def live_users(db_file):
    try:
        c = sqlite3.connect(db_file, timeout=10)
        try:
            return c.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        finally:
            c.close()
    except Exception:
        return None


def check_report(token, chat_id, db_file):
    try:
        caption, raw, date = fetch_pinned(token, chat_id)
    except Exception as e:
        return f"❌ Backup check FAILED\n{e}"
    ok, info, _ = inspect_db_bytes(raw)
    if not ok:
        return f"❌ A pinned backup exists ({caption}) but it is NOT usable:\n{info}"
    age = int(time.time()) - date if date else None
    age_s = "unknown" if age is None else (f"{age // 60} min" if age < 7200 else f"{age // 3600} h")
    return ("✅ Backup is GOOD and can be restored\n"
            f"• Caption: {caption}\n• Pinned message age: {age_s}\n• File size (unzipped): {info['size_kb']} KB\n"
            f"• Users in backup: {info['users']}\n• Payments: {info['payments']}\n• Marketplace posts: {info['marketplace_posts']}\n"
            f"• Home banners: {info['banners']} (with picture stored in DB: {info['banners_with_picture']})\n"
            f"• Users in the LIVE database right now: {live_users(db_file)}")


def pin_manual_backup(token, chat_id, raw_file_bytes, filename):
    """Validates a file the admin sent and pins it as THE backup (next boot restores from it)."""
    ok, info, db_bytes = inspect_db_bytes(raw_file_bytes)
    if not ok:
        return False, info
    api = _api(token)
    caption = f"{MARKER} manual-{time.strftime('%Y-%m-%d_%H-%M-%S')} users={info['users']}"
    data = gzip.compress(db_bytes, 6)
    if len(data) > 19 * 1024 * 1024:
        return False, "file is too big for Telegram restore (20 MB limit)"
    r = requests.post(f"{api}/sendDocument", data={"chat_id": chat_id, "caption": caption, "disable_notification": "true"},
                      files={"document": ("manual_backup.db.gz", data)}, timeout=90).json()
    if not r.get("ok"):
        return False, f"Telegram refused the upload: {r.get('description') or r}"
    p = requests.post(f"{api}/pinChatMessage", data={"chat_id": chat_id, "message_id": r["result"]["message_id"], "disable_notification": "true"}, timeout=20).json()
    if not p.get("ok"):
        return False, f"uploaded but could not pin: {p.get('description') or p}"
    return True, info
