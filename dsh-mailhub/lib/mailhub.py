#!/usr/bin/env python3
"""Local multi-mailbox helper for dsh-mailhub.

Security boundary
- Authorization codes / app passwords are read only from Windows Credential
  Manager (Generic Credential, one target per mailbox) and stay in process memory.
- They are never accepted as CLI arguments, written to accounts.json, printed or logged.
- Non-secret mailbox metadata (address, provider, servers, verification times) lives in
  <dataDir>/accounts.json, outside the plugin repository.
- Sending is only performed from a preview draft created by the DSH plugin.
"""
from __future__ import annotations

import argparse
import base64
import ctypes
import email
import imaplib
import json
import os
import re
import smtplib
import ssl
import sys
import traceback
from ctypes import wintypes
from datetime import datetime, timezone
from email import policy as email_policy
from email.message import EmailMessage
from email.parser import BytesParser
from email.utils import formataddr, formatdate, make_msgid, parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

VERSION = "0.1.3"
HERE = Path(__file__).resolve().parent
PLUGIN_ROOT = HERE.parent
PROVIDERS_FILE = PLUGIN_ROOT / "providers.json"
DEFAULT_DATA_DIR = PLUGIN_ROOT.parent.parent / "data-mailhub"
DATA_DIR = Path(os.environ.get("DSH_MAILHUB_DATA_DIR") or DEFAULT_DATA_DIR)
CRED_PREFIX = os.environ.get("DSH_MAILHUB_CRED_PREFIX") or "dsh-mailhub:"
LEGACY_TARGET = os.environ.get("DSH_MAILHUB_LEGACY_TARGET") or "dsh-mail163"
TIMEOUT = 20
EMAIL_RE = re.compile(
    r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@"
    r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
    r"(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$"
)

# Ensure Chinese JSON survives pipes regardless of Windows console code page.
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8")
    except Exception:
        pass


class UserError(Exception):
    def __init__(self, message: str, code: str = "MAILHUB_ERROR"):
        super().__init__(message)
        self.code = code


def configure(data_dir: str | None = None, cred_prefix: str | None = None, legacy_target: str | None = None) -> None:
    global DATA_DIR, CRED_PREFIX, LEGACY_TARGET
    if data_dir:
        DATA_DIR = Path(data_dir)
    if cred_prefix:
        CRED_PREFIX = cred_prefix
    if legacy_target:
        LEGACY_TARGET = legacy_target


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


# ---------------------------------------------------------------------------
# Windows Credential Manager (generic credential, local-user storage)
# ---------------------------------------------------------------------------


class CREDENTIALW(ctypes.Structure):
    _fields_ = [
        ("Flags", wintypes.DWORD),
        ("Type", wintypes.DWORD),
        ("TargetName", wintypes.LPWSTR),
        ("Comment", wintypes.LPWSTR),
        ("LastWritten", wintypes.FILETIME),
        ("CredentialBlobSize", wintypes.DWORD),
        ("CredentialBlob", ctypes.POINTER(ctypes.c_ubyte)),
        ("Persist", wintypes.DWORD),
        ("AttributeCount", wintypes.DWORD),
        ("Attributes", ctypes.c_void_p),
        ("TargetAlias", wintypes.LPWSTR),
        ("UserName", wintypes.LPWSTR),
    ]


PCREDENTIALW = ctypes.POINTER(CREDENTIALW)
CRED_TYPE_GENERIC = 1
CRED_PERSIST_LOCAL_MACHINE = 2
ERROR_NOT_FOUND = 1168


def _advapi32():
    if os.name != "nt":
        raise UserError("dsh-mailhub 仅支持 Windows 凭据管理器。", "UNSUPPORTED_PLATFORM")
    api = ctypes.WinDLL("advapi32", use_last_error=True)
    api.CredReadW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, ctypes.POINTER(PCREDENTIALW)]
    api.CredReadW.restype = wintypes.BOOL
    api.CredWriteW.argtypes = [PCREDENTIALW, wintypes.DWORD]
    api.CredWriteW.restype = wintypes.BOOL
    api.CredDeleteW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD]
    api.CredDeleteW.restype = wintypes.BOOL
    api.CredFree.argtypes = [ctypes.c_void_p]
    api.CredFree.restype = None
    return api


def cred_read(target: str) -> tuple[str, str] | None:
    api = _advapi32()
    ptr = PCREDENTIALW()
    ok = api.CredReadW(target, CRED_TYPE_GENERIC, 0, ctypes.byref(ptr))
    if not ok:
        err = ctypes.get_last_error()
        if err == ERROR_NOT_FOUND:
            return None
        raise UserError(f"读取 Windows 凭据管理器失败（Win32 错误 {err}）。", "CRED_READ_FAILED")
    try:
        cred = ptr.contents
        blob = ctypes.string_at(cred.CredentialBlob, cred.CredentialBlobSize) if cred.CredentialBlobSize else b""
        username = cred.UserName or ""
        try:
            password = blob.decode("utf-8")
        except UnicodeDecodeError:
            password = blob.decode("utf-16-le", errors="strict").rstrip("\x00")
        return username, password
    except Exception as exc:
        raise UserError(f"解析凭据失败：{exc}", "CRED_READ_FAILED") from exc
    finally:
        api.CredFree(ptr)


def cred_write(account: str, code: str, target: str) -> None:
    api = _advapi32()
    account = validate_email(account)
    password = validate_code(code)
    blob = password.encode("utf-8")
    buf = (ctypes.c_ubyte * len(blob)).from_buffer_copy(blob)
    cred = CREDENTIALW()
    cred.Flags = 0
    cred.Type = CRED_TYPE_GENERIC
    cred.TargetName = target
    cred.Comment = f"DSH dsh-mailhub · 邮箱客户端授权码（仅本机当前用户） · v{VERSION}"
    cred.CredentialBlobSize = len(blob)
    cred.CredentialBlob = ctypes.cast(buf, ctypes.POINTER(ctypes.c_ubyte))
    cred.Persist = CRED_PERSIST_LOCAL_MACHINE
    cred.AttributeCount = 0
    cred.Attributes = None
    cred.TargetAlias = None
    cred.UserName = account
    if not api.CredWriteW(ctypes.byref(cred), 0):
        err = ctypes.get_last_error()
        raise UserError(f"写入 Windows 凭据管理器失败（Win32 错误 {err}）。", "CRED_WRITE_FAILED")
    del buf


def cred_delete(target: str) -> bool:
    api = _advapi32()
    ok = api.CredDeleteW(target, CRED_TYPE_GENERIC, 0)
    if ok:
        return True
    err = ctypes.get_last_error()
    if err == ERROR_NOT_FOUND:
        return False
    raise UserError(f"删除 Windows 凭据失败（Win32 错误 {err}）。", "CRED_DELETE_FAILED")


# ---------------------------------------------------------------------------
# Validation
# ---------------------------------------------------------------------------


def validate_email(value: str) -> str:
    account = (value or "").strip()
    if not EMAIL_RE.fullmatch(account):
        raise UserError("邮箱地址格式不正确，请输入完整的邮箱地址（例如 name@example.com）。", "INVALID_ACCOUNT")
    return account.lower()


def validate_code(value: str) -> str:
    # App passwords differ by provider: 16 letters (Gmail), hyphens (iCloud),
    # authorization codes (163/QQ), etc. Strip whitespace but reject newlines and
    # control characters outright (never silently accept them).
    incoming = str(value or "")
    if any(ch in "\r\n" or ord(ch) == 0x7F or (ord(ch) < 0x20 and ch != "\t") for ch in incoming):
        raise UserError("授权码格式不正确：不能包含换行或控制字符。", "INVALID_CODE")
    raw = re.sub(r"\s+", "", incoming)
    if not raw:
        raise UserError("授权码/应用专用密码不能为空。请填写邮箱服务商提供的授权码或应用专用密码（不是网页登录密码）。", "INVALID_CODE")
    if len(raw) > 512:
        raise UserError("授权码过长（最多 512 个字符）。", "INVALID_CODE")
    return raw


def validate_host(value: Any, field: str) -> str:
    host = str(value or "").strip()
    if not host:
        raise UserError(f"{field} 不能为空。", "INVALID_SERVER")
    if len(host) > 253 or not re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?", host):
        raise UserError(f"{field} 看起来不是合法的主机名：{host}", "INVALID_SERVER")
    return host.lower()


def validate_port(value: Any, field: str) -> int:
    try:
        port = int(str(value).strip())
    except Exception as exc:
        raise UserError(f"{field} 必须是 1–65535 的整数。", "INVALID_SERVER") from exc
    if not 1 <= port <= 65535:
        raise UserError(f"{field} 必须是 1–65535 的整数。", "INVALID_SERVER")
    return port


def validate_security(value: Any, field: str) -> str:
    mode = str(value or "").strip().lower()
    if mode not in ("ssl", "starttls"):
        raise UserError(f"{field} 只能是 ssl 或 starttls。", "INVALID_SERVER")
    return mode


def mask_email(account: str) -> str:
    local, sep, domain = (account or "").partition("@")
    if not sep:
        return "***"
    head = local[:2] if len(local) >= 2 else local[:1]
    return f"{head}***@{domain}"


# ---------------------------------------------------------------------------
# Provider presets
# ---------------------------------------------------------------------------


def load_providers() -> list[dict[str, Any]]:
    try:
        data = json.loads(PROVIDERS_FILE.read_text(encoding="utf-8"))
        providers = data["providers"]
        if not isinstance(providers, list) or not providers:
            raise ValueError("providers 为空")
        return providers
    except Exception as exc:
        raise UserError(f"读取插件服务商预设失败（{PROVIDERS_FILE}）：{exc}", "PROVIDERS_FAILED") from exc


def provider_map() -> dict[str, dict[str, Any]]:
    return {str(p["id"]): p for p in load_providers()}


def provider_by_id(pid: str) -> dict[str, Any] | None:
    return provider_map().get(str(pid or ""))


def guess_provider(email_addr: str) -> str:
    domain = email_addr.lower().rpartition("@")[2]
    for p in load_providers():
        if domain in [str(d).lower() for d in p.get("domains") or []]:
            return str(p["id"])
    return "custom"


def provider_label(pid: str) -> str:
    p = provider_by_id(pid)
    return str(p.get("label") if p else pid)


# ---------------------------------------------------------------------------
# Account metadata store (never contains secrets)
# ---------------------------------------------------------------------------


def accounts_path() -> Path:
    return DATA_DIR / "accounts.json"


def cred_target(email_addr: str) -> str:
    return f"{CRED_PREFIX}{email_addr.lower()}"


def empty_store() -> dict[str, Any]:
    return {"version": 1, "default": "", "accounts": []}


def load_store() -> dict[str, Any]:
    path = accounts_path()
    if not path.exists():
        return empty_store()
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        raise UserError(
            f"邮箱账号配置文件无法读取或已损坏：{path}（{exc}）。请修复或备份后删除它再重新添加邮箱。",
            "BAD_ACCOUNTS_FILE",
        ) from exc
    if not isinstance(raw, dict) or raw.get("version") != 1 or not isinstance(raw.get("accounts"), list):
        raise UserError(f"邮箱账号配置文件格式不正确：{path}", "BAD_ACCOUNTS_FILE")
    store = empty_store()
    store["default"] = str(raw.get("default") or "").lower()
    seen: set[str] = set()
    for item in raw["accounts"]:
        if not isinstance(item, dict):
            continue
        try:
            email_addr = validate_email(str(item.get("email") or ""))
        except UserError:
            continue
        if email_addr in seen:
            continue
        seen.add(email_addr)
        entry = {
            "email": email_addr,
            "label": str(item.get("label") or "").strip()[:120],
            "provider": str(item.get("provider") or "custom"),
            "imapHost": str(item.get("imapHost") or ""),
            "imapPort": int(item.get("imapPort") or 0),
            "imapSecurity": str(item.get("imapSecurity") or "ssl"),
            "smtpHost": str(item.get("smtpHost") or ""),
            "smtpPort": int(item.get("smtpPort") or 0),
            "smtpSecurity": str(item.get("smtpSecurity") or "ssl"),
            "createdAt": str(item.get("createdAt") or now_iso()),
            "updatedAt": str(item.get("updatedAt") or now_iso()),
        }
        if isinstance(item.get("lastVerifyAt"), str) and item["lastVerifyAt"]:
            entry["lastVerifyAt"] = item["lastVerifyAt"]
        if isinstance(item.get("lastVerifyOk"), bool):
            entry["lastVerifyOk"] = item["lastVerifyOk"]
        if isinstance(item.get("lastVerifyError"), str) and item["lastVerifyError"]:
            entry["lastVerifyError"] = item["lastVerifyError"]
        store["accounts"].append(entry)
    if store["default"] and not any(a["email"] == store["default"] for a in store["accounts"]):
        store["default"] = store["accounts"][0]["email"] if store["accounts"] else ""
    return store


def save_store(store: dict[str, Any]) -> None:
    path = accounts_path()
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + f".tmp-{os.getpid()}")
        tmp.write_text(json.dumps(store, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(tmp, path)
    except Exception as exc:
        raise UserError(f"写入邮箱账号配置失败：{path}（{exc}）", "STORE_WRITE_FAILED") from exc


def find_account(store: dict[str, Any], email_addr: str | None) -> dict[str, Any] | None:
    if not email_addr:
        return None
    wanted = email_addr.strip().lower()
    for item in store["accounts"]:
        if item["email"] == wanted:
            return item
    return None


def build_account_config(raw: dict[str, Any]) -> dict[str, Any]:
    email_addr = validate_email(str(raw.get("email") or ""))
    pid = str(raw.get("provider") or "custom").strip()
    pmap = provider_map()
    if pid not in pmap:
        raise UserError(f"未知的邮箱服务商预设：{pid}", "INVALID_PROVIDER")
    preset = pmap[pid]

    def pick(key: str) -> Any:
        value = raw.get(key)
        if value is None or value == "":
            value = preset.get(key)
        return value

    imap_host = validate_host(pick("imapHost"), "IMAP 服务器")
    imap_port = validate_port(pick("imapPort"), "IMAP 端口")
    imap_security = validate_security(pick("imapSecurity"), "IMAP 加密方式")
    smtp_host = validate_host(pick("smtpHost"), "SMTP 服务器")
    smtp_port = validate_port(pick("smtpPort"), "SMTP 端口")
    smtp_security = validate_security(pick("smtpSecurity"), "SMTP 加密方式")
    return {
        "email": email_addr,
        "label": str(raw.get("label") or "").strip()[:120],
        "provider": pid,
        "imapHost": imap_host,
        "imapPort": imap_port,
        "imapSecurity": imap_security,
        "smtpHost": smtp_host,
        "smtpPort": smtp_port,
        "smtpSecurity": smtp_security,
    }


def upsert_account(store: dict[str, Any], cfg: dict[str, Any], make_default: bool = False) -> dict[str, Any]:
    email_addr = cfg["email"]
    existing = find_account(store, email_addr)
    now = now_iso()
    if existing is None:
        entry = dict(cfg)
        entry["createdAt"] = now
        entry["updatedAt"] = now
        store["accounts"].append(entry)
    else:
        entry = existing
        for key in ("label", "provider", "imapHost", "imapPort", "imapSecurity", "smtpHost", "smtpPort", "smtpSecurity"):
            entry[key] = cfg[key]
        entry["updatedAt"] = now
        # server/config change invalidates the previous verification result
        entry.pop("lastVerifyAt", None)
        entry.pop("lastVerifyOk", None)
        entry.pop("lastVerifyError", None)
    if make_default or not store.get("default"):
        store["default"] = email_addr
    return entry


def save_account_with_code(
    store: dict[str, Any],
    cfg: dict[str, Any],
    code: str | None,
    make_default: bool = False,
) -> dict[str, Any]:
    email_addr = cfg["email"]
    existing = find_account(store, email_addr)
    clean_code = validate_code(code) if code else None
    if clean_code is not None:
        cred_write(email_addr, clean_code, cred_target(email_addr))
    elif existing is None:
        raise UserError("新邮箱必须填写授权码 / 应用专用密码。", "INVALID_CODE")
    elif cred_read(cred_target(email_addr)) is None:
        raise UserError("这个邮箱还没有保存过授权码，请填写授权码后再保存。", "INVALID_CODE")
    entry = upsert_account(store, cfg, make_default=make_default)
    save_store(store)
    return entry


def resolve_account(store: dict[str, Any], account: str | None = None) -> dict[str, Any]:
    if not store["accounts"]:
        raise UserError(
            "尚未配置邮箱。请打开「设置 → Mmailhub」点“添加邮箱”，或调用 mailhub_setup 工具在本机窗口录入。",
            "NOT_CONFIGURED",
        )
    if account:
        wanted = validate_email(account)
        found = find_account(store, wanted)
        if found is None:
            names = "、".join(a["email"] for a in store["accounts"])
            raise UserError(f"未找到邮箱 {wanted}。已配置：{names}", "ACCOUNT_NOT_FOUND")
        return found
    wanted = (store.get("default") or "").strip().lower()
    found = find_account(store, wanted) if wanted else None
    if found is None:
        found = store["accounts"][0]
    return found


def get_code(cfg: dict[str, Any]) -> str:
    email_addr = cfg["email"]
    item = cred_read(cred_target(email_addr))
    if not item:
        raise UserError(
            f"邮箱 {email_addr} 已登记，但 Windows 凭据管理器里没有它的授权码。请打开设置面板点“编辑”重新保存授权码。",
            "CREDENTIAL_MISSING",
        )
    _user, code = item
    try:
        return validate_code(code)
    except UserError as exc:
        raise UserError(f"邮箱 {email_addr} 保存的凭据格式不正确：{exc}", "BAD_STORED_CREDENTIAL") from exc


def account_public(store: dict[str, Any], cfg: dict[str, Any]) -> dict[str, Any]:
    try:
        stored = cred_read(cred_target(cfg["email"])) is not None
    except UserError:
        stored = False
    out: dict[str, Any] = {
        "email": cfg["email"],
        "label": cfg.get("label") or "",
        "provider": cfg.get("provider") or "custom",
        "providerLabel": provider_label(cfg.get("provider") or "custom"),
        "imapHost": cfg["imapHost"],
        "imapPort": cfg["imapPort"],
        "imapSecurity": cfg["imapSecurity"],
        "smtpHost": cfg["smtpHost"],
        "smtpPort": cfg["smtpPort"],
        "smtpSecurity": cfg["smtpSecurity"],
        "isDefault": (store.get("default") or "").lower() == cfg["email"],
        "credentialStored": stored,
        "createdAt": cfg.get("createdAt"),
        "updatedAt": cfg.get("updatedAt"),
    }
    if cfg.get("lastVerifyAt"):
        out["lastVerifyAt"] = cfg["lastVerifyAt"]
        out["lastVerifyOk"] = bool(cfg.get("lastVerifyOk"))
        if cfg.get("lastVerifyError"):
            out["lastVerifyError"] = cfg["lastVerifyError"]
    return out


def legacy_info(store: dict[str, Any]) -> dict[str, Any] | None:
    try:
        item = cred_read(LEGACY_TARGET)
    except Exception:
        return None
    if not item:
        return None
    email_addr = str(item[0] or "").strip()
    if not EMAIL_RE.fullmatch(email_addr):
        return None
    email_addr = email_addr.lower()
    if find_account(store, email_addr) is not None:
        return None
    return {
        "detected": True,
        "email": email_addr,
        "target": LEGACY_TARGET,
        "hint": "检测到旧 dsh-mail163 插件保存在本机的凭据。点“迁移旧凭据”把它导入 Mmailhub（不需要重新输入授权码）。",
    }


def status(verify: bool = False, account: str | None = None) -> dict[str, Any]:
    store = load_store()
    payload: dict[str, Any] = {
        "ok": True,
        "version": VERSION,
        "storage": f"Windows 凭据管理器 / Generic Credential / {CRED_PREFIX}<email>",
        "total": len(store["accounts"]),
        "default": store.get("default") or None,
        "accounts": [account_public(store, a) for a in store["accounts"]],
        "providers": load_providers(),
        "legacy": legacy_info(store),
    }
    if verify:
        cfg = resolve_account(store, account)
        payload["verification"] = verify_account(store, cfg)
        store = load_store()
        payload["accounts"] = [account_public(store, a) for a in store["accounts"]]
    return payload


def verify_account(store: dict[str, Any], cfg: dict[str, Any]) -> dict[str, Any]:
    email_addr = cfg["email"]
    try:
        code = get_code(cfg)
    except UserError as exc:
        return {"ok": False, "email": email_addr, "verified": False, "code": exc.code, "error": str(exc), "checks": {}}
    checks: dict[str, Any] = {}
    for name, fn in (("imap", _check_imap_login), ("smtp", _check_smtp_login)):
        try:
            fn(cfg, code)
            checks[name] = {"ok": True}
        except UserError as exc:
            checks[name] = {"ok": False, "code": exc.code, "error": str(exc)}
        except Exception as exc:
            checks[name] = {"ok": False, "code": "CHECK_FAILED", "error": f"{type(exc).__name__}: {exc}"}
    ok = bool(checks.get("imap", {}).get("ok") and checks.get("smtp", {}).get("ok"))
    err = None
    if not ok:
        err = "；".join(f"{k}: {v.get('error', '失败')}" for k, v in checks.items() if not v.get("ok"))[:600]
    now = now_iso()
    entry = find_account(store, email_addr)
    if entry is not None:
        entry["lastVerifyAt"] = now
        entry["lastVerifyOk"] = ok
        if err:
            entry["lastVerifyError"] = err
        else:
            entry.pop("lastVerifyError", None)
        save_store(store)
    result: dict[str, Any] = {
        "ok": ok,
        "email": email_addr,
        "verified": ok,
        "verifiedAt": now,
        "checks": checks,
    }
    if not ok:
        result["error"] = "凭据已保存，但至少一个协议登录失败；请查看 checks。" if checks else (err or "凭据不可用")
    return result


def set_default(account: str) -> dict[str, Any]:
    store = load_store()
    cfg = resolve_account(store, account)
    store["default"] = cfg["email"]
    save_store(store)
    return {"ok": True, "default": cfg["email"], "message": f"已将 {cfg['email']} 设为默认邮箱。"}


def remove_account(account: str, confirm: bool) -> dict[str, Any]:
    if confirm is not True:
        return {"ok": False, "code": "CONFIRM_REQUIRED", "error": "删除邮箱需要显式确认（confirm=true）。"}
    store = load_store()
    email_addr = validate_email(account)
    cfg = find_account(store, email_addr)
    if cfg is None:
        raise UserError(f"未找到邮箱 {email_addr}。", "ACCOUNT_NOT_FOUND")
    cred_delete(cred_target(email_addr))
    store["accounts"] = [a for a in store["accounts"] if a["email"] != email_addr]
    if (store.get("default") or "").lower() == email_addr:
        store["default"] = store["accounts"][0]["email"] if store["accounts"] else ""
    save_store(store)
    return {"ok": True, "removed": email_addr, "default": store.get("default") or None}


def migrate_legacy(remove_legacy: bool = False) -> dict[str, Any]:
    item = cred_read(LEGACY_TARGET)
    if not item:
        return {"ok": False, "code": "NO_LEGACY", "error": f"未发现旧凭据（Windows 凭据管理器目标 {LEGACY_TARGET}）。"}
    account, raw_code = item
    email_addr = validate_email(str(account or ""))
    code = validate_code(raw_code)
    store = load_store()
    existing = find_account(store, email_addr)
    if existing is not None:
        if cred_read(cred_target(email_addr)) is None:
            cred_write(email_addr, code, cred_target(email_addr))
        removed = cred_delete(LEGACY_TARGET) if remove_legacy else False
        return {"ok": True, "alreadyImported": True, "email": email_addr, "legacyRemoved": removed}
    pid = guess_provider(email_addr)
    if pid in ("163", "126", "yeah", "qq"):
        raw = {"email": email_addr, "provider": pid, "label": ""}
    else:
        # The old plugin was hard-wired to NetEase servers; preserve that for non-NetEase addresses.
        pid = "custom"
        raw = {
            "email": email_addr,
            "provider": "custom",
            "imapHost": "imap.163.com",
            "imapPort": 993,
            "imapSecurity": "ssl",
            "smtpHost": "smtp.163.com",
            "smtpPort": 465,
            "smtpSecurity": "ssl",
            "label": "",
        }
    cfg = build_account_config(raw)
    store["accounts"].append({**cfg, "createdAt": now_iso(), "updatedAt": now_iso()})
    if not store.get("default"):
        store["default"] = email_addr
    cred_write(email_addr, code, cred_target(email_addr))
    save_store(store)
    removed = cred_delete(LEGACY_TARGET) if remove_legacy else False
    return {
        "ok": True,
        "imported": account_public(store, find_account(store, email_addr) or cfg),
        "legacyRemoved": removed,
    }


# ---------------------------------------------------------------------------
# Setup dialog (tkinter). Authorization codes are entered here only and are
# written straight into Windows Credential Manager.
# ---------------------------------------------------------------------------


def setup_dialog(edit_account: str | None = None) -> dict[str, Any]:
    import tkinter as tk
    from tkinter import messagebox, ttk

    store = load_store()
    providers = load_providers()
    pmap = {str(p["id"]): p for p in providers}
    by_label = {str(p["label"]): p for p in providers}
    auto_label = "按邮箱自动识别（推荐）"

    existing: dict[str, Any] | None = None
    if edit_account:
        try:
            wanted = validate_email(edit_account)
        except UserError:
            wanted = edit_account
        existing = find_account(store, wanted)
        if existing is None:
            raise UserError(f"未找到要编辑的邮箱：{edit_account}", "ACCOUNT_NOT_FOUND")

    root = tk.Tk()
    root.title("DSH · Mmailhub 邮箱授权（仅保存在本机）")
    root.resizable(False, False)
    try:
        root.configure(background="#F7F7F8")
    except Exception:
        pass

    frame = tk.Frame(root, padx=24, pady=18)
    frame.pack(fill="both", expand=True)
    title_font = ("Microsoft YaHei UI", 14, "bold")
    body_font = ("Microsoft YaHei UI", 10)
    small_font = ("Microsoft YaHei UI", 9)

    heading = "编辑邮箱设置" if existing else "为 DSH 添加邮箱"
    tk.Label(frame, text=heading, font=title_font, anchor="w").grid(row=0, column=0, columnspan=4, sticky="w", pady=(0, 4))
    tk.Label(
        frame,
        text="授权码 / 应用专用密码只保存到当前 Windows 用户的凭据管理器，不进入项目、聊天、网页或日志。",
        font=small_font,
        fg="#555555",
        anchor="w",
        wraplength=560,
        justify="left",
    ).grid(row=1, column=0, columnspan=4, sticky="w", pady=(0, 12))

    def add_label(text: str, row: int, col: int = 0, colspan: int = 4) -> None:
        tk.Label(frame, text=text, font=body_font, anchor="w").grid(row=row, column=col, columnspan=colspan, sticky="w", pady=(0, 2))

    # Email + label
    add_label("邮箱地址", 2)
    email_var = tk.StringVar(value=existing["email"] if existing else "")
    email_entry = tk.Entry(frame, textvariable=email_var, width=56, font=body_font)
    if existing:
        email_entry.configure(state="disabled")
    email_entry.grid(row=3, column=0, columnspan=4, sticky="we", pady=(0, 10), ipady=4)

    add_label("备注 / 显示名（可选）", 4)
    label_var = tk.StringVar(value=(existing.get("label") or "") if existing else "")
    tk.Entry(frame, textvariable=label_var, width=56, font=body_font).grid(
        row=5, column=0, columnspan=4, sticky="we", pady=(0, 10), ipady=4
    )

    # Provider preset
    add_label("邮箱服务商", 6)
    provider_var = tk.StringVar(
        value=(by_label.get(provider_label(existing["provider"]), auto_label) if existing else auto_label)
    )
    provider_values = [auto_label] + [str(p["label"]) for p in providers]
    provider_box = ttk.Combobox(frame, textvariable=provider_var, values=provider_values, state="readonly", width=52, font=body_font)
    provider_box.grid(row=7, column=0, columnspan=4, sticky="we", pady=(0, 4))

    hint_var = tk.StringVar(value="")
    tk.Label(frame, textvariable=hint_var, font=small_font, fg="#555555", wraplength=560, justify="left", anchor="w").grid(
        row=8, column=0, columnspan=4, sticky="w", pady=(0, 10)
    )

    # Server rows
    add_label("IMAP 服务器 / 端口 / 加密", 9)
    imap_host_var = tk.StringVar(value=(existing.get("imapHost") if existing else "") or "")
    imap_port_var = tk.StringVar(value=str((existing.get("imapPort") if existing else "") or "993"))
    imap_sec_var = tk.StringVar(value=(existing.get("imapSecurity") if existing else "") or "ssl")
    tk.Entry(frame, textvariable=imap_host_var, width=36, font=body_font).grid(row=10, column=0, columnspan=2, sticky="we", pady=(0, 8), ipady=3)
    tk.Entry(frame, textvariable=imap_port_var, width=8, font=body_font).grid(row=10, column=2, sticky="we", padx=(6, 6), pady=(0, 8), ipady=3)
    ttk.Combobox(frame, textvariable=imap_sec_var, values=["ssl", "starttls"], width=10, state="readonly", font=body_font).grid(
        row=10, column=3, sticky="we", pady=(0, 8)
    )

    add_label("SMTP 服务器 / 端口 / 加密", 11)
    smtp_host_var = tk.StringVar(value=(existing.get("smtpHost") if existing else "") or "")
    smtp_port_var = tk.StringVar(value=str((existing.get("smtpPort") if existing else "") or "465"))
    smtp_sec_var = tk.StringVar(value=(existing.get("smtpSecurity") if existing else "") or "ssl")
    tk.Entry(frame, textvariable=smtp_host_var, width=36, font=body_font).grid(row=12, column=0, columnspan=2, sticky="we", pady=(0, 8), ipady=3)
    tk.Entry(frame, textvariable=smtp_port_var, width=8, font=body_font).grid(row=12, column=2, sticky="we", padx=(6, 6), pady=(0, 8), ipady=3)
    ttk.Combobox(frame, textvariable=smtp_sec_var, values=["ssl", "starttls"], width=10, state="readonly", font=body_font).grid(
        row=12, column=3, sticky="we", pady=(0, 8)
    )

    code_label = "授权码 / 应用专用密码（不是网页登录密码）"
    if existing:
        code_label += "；留空表示保持已保存的授权码不变"
    add_label(code_label, 13)
    code_var = tk.StringVar()
    code_entry = tk.Entry(frame, textvariable=code_var, width=56, font=body_font, show="●")
    code_entry.grid(row=14, column=0, columnspan=4, sticky="we", pady=(0, 8), ipady=4)

    default_var = tk.BooleanVar(value=False if not existing else bool(existing["email"] == store.get("default")))
    if not existing and not store["accounts"]:
        default_var.set(True)
    tk.Checkbutton(frame, text="设为默认邮箱（不指定 account 时使用）", variable=default_var, font=small_font).grid(
        row=15, column=0, columnspan=4, sticky="w", pady=(0, 10)
    )

    def current_provider() -> dict[str, Any] | None:
        value = provider_var.get().strip()
        if not value or value == auto_label:
            if email_var.get().strip():
                p = pmap.get(guess_provider(email_var.get().strip()))
                if p is not None and p["id"] != "custom":
                    return p
            return None
        return by_label.get(value)

    def refresh_hint() -> None:
        p = current_provider()
        if p is None:
            hint_var.set("请先填写邮箱地址，或手动选择服务商；未知域名请选择“自定义 IMAP/SMTP”并填写服务器。")
            return
        hint_var.set(str(p.get("authHint") or ""))

    def apply_preset(_event: Any = None) -> None:
        p = current_provider()
        if p is None:
            refresh_hint()
            return
        imap_host_var.set(str(p.get("imapHost") or ""))
        imap_port_var.set(str(p.get("imapPort") or 993))
        imap_sec_var.set(str(p.get("imapSecurity") or "ssl"))
        smtp_host_var.set(str(p.get("smtpHost") or ""))
        smtp_port_var.set(str(p.get("smtpPort") or 465))
        smtp_sec_var.set(str(p.get("smtpSecurity") or "ssl"))
        refresh_hint()

    provider_box.bind("<<ComboboxSelected>>", apply_preset)
    email_entry.bind("<FocusOut>", lambda _e: (apply_preset() if provider_var.get() == auto_label and not existing else refresh_hint()))
    if existing:
        refresh_hint()
    else:
        refresh_hint()

    def do_save() -> None:
        try:
            email_addr = validate_email(email_var.get().strip())
            if existing is not None and email_addr != existing["email"]:
                raise UserError("编辑已有邮箱时不能修改邮箱地址。要新增邮箱请重新打开“添加邮箱”。", "INVALID_ACCOUNT")
            p = current_provider()
            if p is None:
                raise UserError("无法识别这个邮箱的服务商。请选择对应的服务商预设，或选择“自定义 IMAP/SMTP”并填写服务器。", "INVALID_PROVIDER")
            raw = {
                "email": email_addr,
                "label": label_var.get().strip(),
                "provider": p["id"],
                "imapHost": imap_host_var.get().strip(),
                "imapPort": imap_port_var.get().strip(),
                "imapSecurity": imap_sec_var.get().strip(),
                "smtpHost": smtp_host_var.get().strip(),
                "smtpPort": smtp_port_var.get().strip(),
                "smtpSecurity": smtp_sec_var.get().strip(),
            }
            cfg = build_account_config(raw)
            code = code_var.get().strip()
            fresh = load_store()
            save_account_with_code(fresh, cfg, code if code else None, make_default=bool(default_var.get()))
        except UserError as exc:
            messagebox.showerror("未能保存", str(exc), parent=root)
            return
        except Exception as exc:
            messagebox.showerror("未能保存", f"保存邮箱时发生错误：{exc}", parent=root)
            return
        messagebox.showinfo(
            "已保存",
            f"邮箱：{email_addr}\n\n"
            "授权码已保存到 Windows 凭据管理器（仅当前 Windows 用户、本机）。\n"
            "它没有写入项目目录、聊天、网页、环境变量或日志。\n\n"
            "关闭本窗口回到 DSH，可在「设置 → Mmailhub」点“验证”检查登录。",
            parent=root,
        )
        root.destroy()

    def do_cancel() -> None:
        root.destroy()

    buttons = tk.Frame(frame)
    buttons.grid(row=16, column=0, columnspan=4, sticky="e")
    tk.Button(buttons, text="取消", width=12, font=body_font, command=do_cancel).pack(side="left", padx=(0, 8))
    tk.Button(buttons, text="保存到本机", width=16, font=body_font, command=do_save).pack(side="left")

    root.bind("<Return>", lambda _e: do_save())
    root.bind("<Escape>", lambda _e: do_cancel())
    root.protocol("WM_DELETE_WINDOW", do_cancel)
    root.after(100, email_entry.focus_set)
    try:
        root.tk.call("tk", "scaling", 1.25)
    except Exception:
        pass
    root.mainloop()
    return {"ok": True, "action": "dialog_closed"}


# ---------------------------------------------------------------------------
# IMAP helpers
# ---------------------------------------------------------------------------


def imap_utf7_encode(value: str) -> str:
    result: list[str] = []
    buf: list[str] = []

    def flush() -> None:
        if not buf:
            return
        raw = "".join(buf).encode("utf-16-be")
        token = base64.b64encode(raw).decode("ascii").rstrip("=").replace("/", ",")
        result.append("&" + token + "-")
        buf.clear()

    for ch in value:
        code = ord(ch)
        if 0x20 <= code <= 0x7E:
            flush()
            result.append("&-" if ch == "&" else ch)
        else:
            buf.append(ch)
    flush()
    return "".join(result)


def imap_utf7_decode(value: str) -> str:
    out: list[str] = []
    i = 0
    while i < len(value):
        ch = value[i]
        if ch != "&":
            out.append(ch)
            i += 1
            continue
        j = value.find("-", i)
        if j == -1:
            out.append(value[i:])
            break
        if j == i + 1:
            out.append("&")
        else:
            token = value[i + 1 : j].replace(",", "/")
            token += "=" * ((4 - len(token) % 4) % 4)
            try:
                out.append(base64.b64decode(token).decode("utf-16-be"))
            except Exception:
                out.append(value[i : j + 1])
        i = j + 1
    return "".join(out)


def _imap_login(cfg: dict[str, Any], code: str) -> imaplib.IMAP4_SSL | imaplib.IMAP4:
    host = cfg["imapHost"]
    port = int(cfg["imapPort"])
    security = cfg.get("imapSecurity") or "ssl"
    email_addr = cfg["email"]
    try:
        if security == "ssl":
            imap = imaplib.IMAP4_SSL(host, port, ssl_context=ssl.create_default_context(), timeout=TIMEOUT)
        else:
            imap = imaplib.IMAP4(host, port, timeout=TIMEOUT)
            imap.starttls(ssl_context=ssl.create_default_context())
    except Exception as exc:
        raise UserError(f"无法连接 IMAP 服务器 {host}:{port}：{exc}", "IMAP_CONNECT_FAILED") from exc
    try:
        imap.login(email_addr, code)
    except Exception as exc:
        try:
            imap.logout()
        except Exception:
            pass
        raise UserError(
            f"IMAP 登录被拒绝（{email_addr} @ {host}）。请确认：① 该邮箱已开启 IMAP 服务；"
            "② 密码栏填写的是服务商提供的应用专用密码或授权码（不是网页登录密码）；"
            f"③ 该服务商是否要求 OAuth2（本插件暂不支持）。服务器原始信息：{exc}",
            "IMAP_AUTH_FAILED",
        ) from exc
    # NetEase / QQ and some other servers ask clients to identify via RFC 2971 ID.
    try:
        imap.xatom("ID", f'("name" "dsh-mailhub" "version" "{VERSION}" "vendor" "dsh")')
    except Exception:
        pass
    return imap


def _select_folder(imap: imaplib.IMAP4, folder: str, readonly: bool = True) -> tuple[int, bytes]:
    if not folder or "\r" in folder or "\n" in folder:
        raise UserError("文件夹名称不合法。", "BAD_FOLDER")
    encoded = imap_utf7_encode(folder)
    try:
        typ, data = imap.select(encoded, readonly=readonly)
    except imaplib.IMAP4.error as exc:
        msg = str(exc)
        if "Unsafe Login" in msg:
            raise UserError(
                "IMAP 服务器拒绝了访问（Unsafe Login）。通常需要先在网页端开启 IMAP 或允许客户端登录。"
                f"原始信息：{msg}",
                "IMAP_UNSAFE_LOGIN",
            ) from exc
        raise UserError(f"无法打开文件夹“{folder}”：{msg}", "IMAP_SELECT_FAILED") from exc
    if typ != "OK":
        raise UserError(f"无法打开文件夹“{folder}”。", "IMAP_SELECT_FAILED")
    total = 0
    try:
        if data and data[0]:
            total = int(data[0])
    except Exception:
        total = 0
    return total, data[0] if data else b""


def _safe_text(value: Any, limit: int = 300) -> str:
    text = str(value or "")
    text = re.sub(r"\s+", " ", text).strip()
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _decode_header(value: Any) -> str:
    if value is None:
        return ""
    try:
        return _safe_text(str(value))
    except Exception:
        return _safe_text(value)


def _format_date(value: Any) -> str:
    raw = str(value or "").strip()
    if not raw:
        return ""
    try:
        dt = parsedate_to_datetime(raw)
        if dt is None:
            return _safe_text(raw)
        if dt.tzinfo is not None:
            dt = dt.astimezone()
        return dt.strftime("%Y-%m-%d %H:%M")
    except Exception:
        return _safe_text(raw)


def _parse_fetch_headers(data: Any) -> tuple[bytes, list[str], int | None]:
    raw_header = b""
    flags: list[str] = []
    size: int | None = None
    for part in data or []:
        if isinstance(part, tuple):
            meta, payload = part
            meta_bytes = meta if isinstance(meta, bytes) else str(meta).encode("utf-8", "replace")
            if isinstance(payload, bytes):
                raw_header += payload
            match = re.search(rb"FLAGS \(([^)]*)\)", meta_bytes)
            if match:
                flags = [f.decode("ascii", "replace") for f in match.group(1).split()]
            size_match = re.search(rb"RFC822\.SIZE (\d+)", meta_bytes)
            if size_match:
                size = int(size_match.group(1))
    return raw_header, flags, size


def _parse_uid_list(data: Any) -> list[int]:
    out: list[int] = []
    for part in data or []:
        if not part:
            continue
        for token in bytes(part).split():
            try:
                out.append(int(token))
            except ValueError:
                continue
    return out


def list_folders(account: str | None = None) -> dict[str, Any]:
    store = load_store()
    cfg = resolve_account(store, account)
    code = get_code(cfg)
    imap = _imap_login(cfg, code)
    try:
        typ, rows = imap.list()
        if typ != "OK":
            raise UserError("读取邮箱文件夹失败。", "IMAP_LIST_FAILED")
        folders: list[dict[str, Any]] = []
        pattern = re.compile(r'^\((?P<flags>[^)]*)\)\s+(?P<delim>"[^"]*"|NIL)\s+(?P<name>".*"|[^\s]+)\s*$')
        for raw in rows or []:
            if isinstance(raw, tuple):
                raw = b" ".join(x for x in raw if isinstance(x, bytes))
            if not isinstance(raw, bytes):
                continue
            line = raw.decode("utf-8", "replace")
            match = pattern.match(line)
            if not match:
                continue
            name = match.group("name")
            if name.startswith('"') and name.endswith('"'):
                name = name[1:-1].replace('\\"', '"').replace("\\\\", "\\")
            delim = match.group("delim")
            delimiter = "" if delim == "NIL" else delim.strip('"')
            folders.append(
                {"name": imap_utf7_decode(name), "flags": match.group("flags").strip(), "delimiter": delimiter}
            )
        return {"ok": True, "account": mask_email(cfg["email"]), "folders": folders}
    finally:
        try:
            imap.logout()
        except Exception:
            pass


def _fetch_header(imap: imaplib.IMAP4, uid: int) -> dict[str, Any] | None:
    typ, data = imap.uid(
        "fetch",
        str(uid),
        "(BODY.PEEK[HEADER.FIELDS (FROM TO SUBJECT DATE MESSAGE-ID)] FLAGS RFC822.SIZE)",
    )
    if typ != "OK" or not data:
        return None
    raw, flags, size = _parse_fetch_headers(data)
    if not raw:
        return None
    msg = BytesParser(policy=email_policy.default).parsebytes(raw)
    return {
        "uid": uid,
        "from": _decode_header(msg.get("From")),
        "to": _decode_header(msg.get("To")),
        "subject": _decode_header(msg.get("Subject")) or "(无主题)",
        "date": _format_date(msg.get("Date")),
        "message_id": _decode_header(msg.get("Message-ID")),
        "unread": "\\Seen" not in flags,
        "size": size,
    }


def list_messages(
    folder: str = "INBOX",
    limit: int = 10,
    unread_only: bool = False,
    query: str = "",
    account: str | None = None,
) -> dict[str, Any]:
    if not isinstance(limit, int) or not 1 <= limit <= 50:
        raise UserError("limit 必须是 1–50 的整数。", "BAD_ARGUMENT")
    store = load_store()
    cfg = resolve_account(store, account)
    code = get_code(cfg)
    imap = _imap_login(cfg, code)
    try:
        total, _ = _select_folder(imap, folder)
        criteria = ["UNSEEN"] if unread_only else ["ALL"]
        typ, data = imap.uid("search", None, *criteria)
        if typ != "OK":
            raise UserError("搜索邮件失败。", "IMAP_SEARCH_FAILED")
        uids = _parse_uid_list(data)
        matched_total = len(uids)
        if not uids:
            return {
                "ok": True,
                "account": mask_email(cfg["email"]),
                "folder": folder,
                "total_in_folder": total,
                "matched": 0,
                "messages": [],
                "note": "没有符合条件的邮件。" if unread_only else "文件夹为空。",
            }
        q = _safe_text(query, 120).casefold()
        scan_limit = min(len(uids), 200 if q else limit)
        candidates = list(reversed(uids[-scan_limit:]))
        messages: list[dict[str, Any]] = []
        for uid in candidates:
            row = _fetch_header(imap, uid)
            if not row:
                continue
            if q and not any(q in str(row.get(k, "")).casefold() for k in ("subject", "from", "to")):
                continue
            messages.append(row)
            if len(messages) >= limit:
                break
        return {
            "ok": True,
            "account": mask_email(cfg["email"]),
            "folder": folder,
            "total_in_folder": total,
            "matched": matched_total,
            "scanned": scan_limit,
            "query": query or "",
            "unread_only": unread_only,
            "messages": messages,
            "note": (
                "query 只在最近扫描的邮件头部（主题/发件人/收件人）里本地筛选，不搜索正文。"
                if q
                else "按 UID 倒序显示最新邮件；UID 只在其所在文件夹内有效。"
            ),
        }
    finally:
        try:
            imap.logout()
        except Exception:
            pass


class _HTMLText(HTMLParser):
    BLOCKS = {
        "p", "div", "br", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6",
        "table", "section", "article", "blockquote", "pre",
    }
    SKIP = {"script", "style", "head", "title", "meta", "link"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.skip_depth = 0

    def handle_starttag(self, tag: str, attrs: Any) -> None:
        tag = tag.lower()
        if tag in self.SKIP:
            self.skip_depth += 1
        elif tag == "br":
            self.parts.append("\n")
        elif tag == "li":
            self.parts.append("\n- ")
        elif tag in self.BLOCKS:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag in self.SKIP:
            self.skip_depth = max(0, self.skip_depth - 1)
        elif tag in self.BLOCKS:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self.skip_depth:
            self.parts.append(data)

    def text(self) -> str:
        raw = "".join(self.parts)
        raw = raw.replace("\r\n", "\n").replace("\r", "\n")
        raw = re.sub(r"[ \t]+\n", "\n", raw)
        raw = re.sub(r"\n{3,}", "\n\n", raw)
        return raw.strip()


def _html_to_text(markup: str) -> str:
    parser = _HTMLText()
    try:
        parser.feed(markup)
        parser.close()
    except Exception:
        return re.sub(r"<[^>]+>", " ", markup)
    return parser.text()


def _body_text(msg: Any) -> str:
    try:
        part = msg.get_body(preferencelist=("plain", "html"))
    except Exception:
        part = None
    if part is None:
        for candidate in msg.walk():
            if candidate.get_content_maintype() == "text" and not candidate.get_filename():
                part = candidate
                break
    if part is None:
        return "（无可显示的文本正文）"
    try:
        payload = part.get_payload(decode=True)
    except Exception:
        payload = None
    if payload is None:
        try:
            content = part.get_content()
            return _html_to_text(content) if part.get_content_subtype() == "html" else str(content).strip()
        except Exception:
            return "（正文解析失败）"
    charset = part.get_content_charset() or "utf-8"
    try:
        text = payload.decode(charset, errors="replace")
    except LookupError:
        text = payload.decode("utf-8", errors="replace")
    if part.get_content_subtype() == "html":
        text = _html_to_text(text)
    return text.strip()


def _attachments(msg: Any) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for part in msg.walk():
        if part.is_multipart():
            continue
        filename = part.get_filename()
        disposition = (part.get_content_disposition() or "").lower()
        if not (filename or disposition == "attachment"):
            continue
        try:
            payload = part.get_payload(decode=True) or b""
            size = len(payload)
        except Exception:
            size = None
        out.append(
            {
                "filename": _safe_text(filename or "(未命名附件)", 200),
                "content_type": part.get_content_type(),
                "size": size,
            }
        )
    return out


def read_message(uid: int, folder: str = "INBOX", max_chars: int = 12000, account: str | None = None) -> dict[str, Any]:
    if not isinstance(uid, int) or uid <= 0:
        raise UserError("uid 必须是正整数。", "BAD_ARGUMENT")
    if not isinstance(max_chars, int) or not 500 <= max_chars <= 50000:
        raise UserError("max_chars 必须是 500–50000 的整数。", "BAD_ARGUMENT")
    store = load_store()
    cfg = resolve_account(store, account)
    code = get_code(cfg)
    imap = _imap_login(cfg, code)
    try:
        _select_folder(imap, folder)
        typ, data = imap.uid("fetch", str(uid), "(BODY.PEEK[] FLAGS)")
        if typ != "OK":
            raise UserError("读取邮件失败。", "IMAP_FETCH_FAILED")
        raw = b""
        for part in data or []:
            if isinstance(part, tuple) and isinstance(part[1], bytes):
                raw += part[1]
        if not raw:
            raise UserError(f"文件夹“{folder}”中找不到 UID {uid} 的邮件。", "MESSAGE_NOT_FOUND")
        msg = BytesParser(policy=email_policy.default).parsebytes(raw)
        body = _body_text(msg)
        full_len = len(body)
        truncated = full_len > max_chars
        if truncated:
            body = body[:max_chars] + f"\n…[正文已截断，原文共 {full_len} 字符；可增大 max_chars 再读]"
        headers = {}
        for key in ("From", "To", "Cc", "Reply-To", "Subject", "Date", "Message-ID", "In-Reply-To", "References"):
            value = msg.get(key)
            if value is not None:
                headers[key.lower()] = _decode_header(value)
        return {
            "ok": True,
            "untrusted_external_content": True,
            "account": mask_email(cfg["email"]),
            "folder": folder,
            "uid": uid,
            "headers": headers,
            "text": body,
            "attachments": _attachments(msg),
            "truncated": truncated,
            "chars": full_len,
        }
    finally:
        try:
            imap.logout()
        except Exception:
            pass


def parse_uids(raw: Any) -> list[int]:
    """Validate and normalize a UID list (1..500 positive integers, deduplicated)."""
    if isinstance(raw, int) and not isinstance(raw, bool):
        items: list[Any] = [raw]
    elif isinstance(raw, str):
        items = [p.strip() for p in raw.split(",") if p.strip()]
    elif isinstance(raw, (list, tuple)):
        items = list(raw)
    else:
        raise UserError("uids 必须是正整数列表。", "BAD_ARGUMENT")
    out: list[int] = []
    seen: set[int] = set()
    for item in items:
        try:
            num = int(str(item).strip())
        except (TypeError, ValueError):
            raise UserError("uids 必须是正整数列表。", "BAD_ARGUMENT") from None
        if num < 1 or num > 2_147_483_647:
            raise UserError("uids 必须是正整数。", "BAD_ARGUMENT")
        if num not in seen:
            seen.add(num)
            out.append(num)
    if not out or len(out) > 500:
        raise UserError("uids 至少需要 1 个、最多 500 个。", "BAD_ARGUMENT")
    return sorted(out)


def delete_messages(
    folder: str = "INBOX",
    uids: Any = (),
    dry_run: bool = True,
    confirm: bool = False,
    account: str | None = None,
) -> dict[str, Any]:
    """Preview or permanently delete messages by UID (requires UIDPLUS / UID EXPUNGE).

    Two gates: dry_run=True never mutates; confirm must be explicitly True.
    Authorization codes come only from Windows Credential Manager in process memory.
    """
    uid_list = parse_uids(uids)
    store = load_store()
    cfg = resolve_account(store, account)
    code = get_code(cfg)
    imap = _imap_login(cfg, code)
    try:
        _, _ = _select_folder(imap, folder, readonly=True)
        typ, data = imap.uid(
            "fetch",
            ",".join(map(str, uid_list)),
            "(BODY.PEEK[HEADER.FIELDS (FROM TO SUBJECT DATE)] FLAGS)",
        )
        if typ != "OK":
            raise UserError("读取待删邮件摘要失败。", "IMAP_FETCH_FAILED")
        preview: list[dict[str, Any]] = []
        for part in data or []:
            if not isinstance(part, tuple) or not isinstance(part[1], bytes):
                continue
            meta_bytes = part[0] if isinstance(part[0], bytes) else str(part[0]).encode("utf-8", "replace")
            meta_s = meta_bytes.decode("ascii", "replace")
            match = re.search(r"UID (\d+)", meta_s)
            if not match:
                continue
            raw_header, flags, _ = _parse_fetch_headers([part])
            msg = BytesParser(policy=email_policy.default).parsebytes(raw_header)
            preview.append({
                "uid": int(match.group(1)),
                "from": _decode_header(msg.get("From")),
                "to": _decode_header(msg.get("To")),
                "subject": _decode_header(msg.get("Subject")) or "(无主题)",
                "date": _format_date(msg.get("Date")),
                "unread": "\\Seen" not in flags,
            })
        preview.sort(key=lambda row: row["uid"])
        if dry_run or not confirm:
            return {
                "ok": True,
                "dry_run": True,
                "account": mask_email(cfg["email"]),
                "folder": folder,
                "matched": len(preview),
                "messages": preview,
                "note": "仅预览，未删除。确认后需以 dry_run=false 且 confirm=true 才会执行永久删除。",
            }
        caps = [str(c).upper() if isinstance(c, str) else c.decode("ascii", "replace").upper() for c in (imap.capabilities or [])]
        if "UIDPLUS" not in caps:
            raise UserError("服务器不支持 UIDPLUS / UID EXPUNGE，无法按 UID 精准删除。", "IMAP_UIDPLUS_REQUIRED")
        _, _ = _select_folder(imap, folder, readonly=False)
        typ, data = imap.uid("search", None, "ALL")
        if typ != "OK":
            raise UserError("删除前核对 UID 失败。", "IMAP_SEARCH_FAILED")
        existing = set(_parse_uid_list(data))
        targets = sorted(set(uid_list) & existing)
        already_gone = len(set(uid_list) - existing)
        deleted = 0
        for i in range(0, len(targets), 100):
            chunk = targets[i : i + 100]
            csv = ",".join(map(str, chunk))
            typ, _ = imap.uid("store", csv, "+FLAGS", r"(\Deleted)")
            if typ != "OK":
                raise UserError(f"标记删除失败（UID {chunk[0]}…）。", "IMAP_STORE_FAILED")
            typ, _ = imap.uid("expunge", csv)
            if typ != "OK":
                raise UserError(f"执行 UID EXPUNGE 失败（UID {chunk[0]}…）。", "IMAP_EXPUNGE_FAILED")
            deleted += len(chunk)
        typ, data = imap.uid("search", None, "ALL")
        remaining = len(_parse_uid_list(data)) if typ == "OK" else None
        return {
            "ok": True,
            "dry_run": False,
            "account": mask_email(cfg["email"]),
            "folder": folder,
            "deleted": deleted,
            "already_gone": already_gone,
            "remaining": remaining,
            "note": "已按 UID 永久删除（UID EXPUNGE，不经过已删除文件夹）。",
        }
    finally:
        try:
            imap.logout()
        except Exception:
            pass


# ---------------------------------------------------------------------------
# Status verification
# ---------------------------------------------------------------------------


def _check_imap_login(cfg: dict[str, Any], code: str) -> None:
    imap = _imap_login(cfg, code)
    try:
        _select_folder(imap, "INBOX")
        imap.logout()
    except Exception:
        try:
            imap.logout()
        except Exception:
            pass
        raise


def _check_smtp_login(cfg: dict[str, Any], code: str) -> None:
    host = cfg["smtpHost"]
    port = int(cfg["smtpPort"])
    security = cfg.get("smtpSecurity") or "ssl"
    try:
        if security == "ssl":
            smtp = smtplib.SMTP_SSL(host, port, context=ssl.create_default_context(), timeout=TIMEOUT)
        else:
            smtp = smtplib.SMTP(host, port, timeout=TIMEOUT)
            smtp.ehlo()
            smtp.starttls(context=ssl.create_default_context())
            smtp.ehlo()
    except Exception as exc:
        raise UserError(f"无法连接 SMTP 服务器 {host}:{port}：{exc}", "SMTP_CONNECT_FAILED") from exc
    try:
        try:
            smtp.login(cfg["email"], code)
        except smtplib.SMTPAuthenticationError as exc:
            raise UserError(
                f"SMTP 登录被拒绝（{cfg['email']} @ {host}）。请确认保存的是服务商提供的应用专用密码/授权码，"
                f"且该邮箱已开启 SMTP 服务；部分服务商要求 OAuth2。原始信息：{exc.smtp_code} {exc.smtp_error!r}",
                "SMTP_AUTH_FAILED",
            ) from exc
        try:
            smtp.quit()
        except Exception:
            pass
    finally:
        try:
            if smtp.sock is not None:
                smtp.close()
        except Exception:
            pass


# ---------------------------------------------------------------------------
# Sending (only from a prepared draft)
# ---------------------------------------------------------------------------


def _validate_draft(draft: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(draft, dict):
        raise UserError("草稿格式不正确。", "BAD_DRAFT")

    def clean_list(key: str) -> list[str]:
        raw = draft.get(key) or []
        if not isinstance(raw, list):
            raise UserError(f"草稿字段 {key} 必须是地址数组。", "BAD_DRAFT")
        out: list[str] = []
        for item in raw:
            value = str(item).strip()
            if not EMAIL_RE.fullmatch(value):
                raise UserError(f"草稿里的收件地址不合法：{value}", "BAD_ADDRESS")
            if value.lower() not in [x.lower() for x in out]:
                out.append(value.lower())
        return out

    to = clean_list("to")
    cc = clean_list("cc")
    bcc = clean_list("bcc")
    if not (to or cc or bcc):
        raise UserError("至少需要一个收件人。", "BAD_DRAFT")
    subject = str(draft.get("subject") or "").strip()
    if not subject:
        raise UserError("主题不能为空。", "BAD_DRAFT")
    if "\r" in subject or "\n" in subject:
        raise UserError("主题不能包含换行。", "BAD_DRAFT")
    body = str(draft.get("body") or "")
    if not body.strip():
        raise UserError("正文不能为空。", "BAD_DRAFT")
    if len(body) > 200_000:
        raise UserError("正文字符数超过 200000 上限。", "BAD_DRAFT")
    single = {}
    for key in ("from_name", "reply_to", "in_reply_to", "references"):
        value = str(draft.get(key) or "").strip()
        if "\r" in value or "\n" in value:
            raise UserError(f"{key} 不能包含换行。", "BAD_DRAFT")
        if key == "reply_to" and value and not EMAIL_RE.fullmatch(value):
            raise UserError("reply_to 必须是一个不带显示名的邮箱地址。", "BAD_ADDRESS")
        single[key] = value
    account = str(draft.get("account") or "").strip()
    if account:
        account = validate_email(account)
    return {"to": to, "cc": cc, "bcc": bcc, "subject": subject, "body": body, "account": account, **single}


def send_draft(draft: dict[str, Any]) -> dict[str, Any]:
    data = _validate_draft(draft)
    store = load_store()
    cfg = resolve_account(store, data["account"] or None)
    code = get_code(cfg)
    msg = EmailMessage()
    msg["From"] = formataddr((data["from_name"], cfg["email"])) if data["from_name"] else cfg["email"]
    if data["to"]:
        msg["To"] = ", ".join(data["to"])
    if data["cc"]:
        msg["Cc"] = ", ".join(data["cc"])
    msg["Subject"] = data["subject"]
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain=cfg["email"].split("@", 1)[1])
    if data["reply_to"]:
        msg["Reply-To"] = data["reply_to"]
    if data["in_reply_to"]:
        msg["In-Reply-To"] = data["in_reply_to"]
    if data["references"]:
        msg["References"] = data["references"]
    msg.set_content(data["body"].replace("\r\n", "\n").replace("\r", "\n"), subtype="plain", charset="utf-8")
    envelope_rcpts = data["to"] + data["cc"] + data["bcc"]
    host = cfg["smtpHost"]
    port = int(cfg["smtpPort"])
    security = cfg.get("smtpSecurity") or "ssl"
    try:
        if security == "ssl":
            smtp = smtplib.SMTP_SSL(host, port, context=ssl.create_default_context(), timeout=TIMEOUT)
        else:
            smtp = smtplib.SMTP(host, port, timeout=TIMEOUT)
            smtp.ehlo()
            smtp.starttls(context=ssl.create_default_context())
            smtp.ehlo()
    except Exception as exc:
        raise UserError(f"无法连接 SMTP 服务器 {host}:{port}：{exc}", "SMTP_CONNECT_FAILED") from exc
    try:
        try:
            smtp.login(cfg["email"], code)
        except smtplib.SMTPAuthenticationError as exc:
            raise UserError(
                "SMTP 登录被拒绝，邮件没有发出。请检查应用专用密码/授权码以及该邮箱的 SMTP 服务开关；"
                f"部分服务商要求 OAuth2。服务器原始信息：{exc.smtp_code} {exc.smtp_error!r}",
                "SMTP_AUTH_FAILED",
            ) from exc
        try:
            refused = smtp.send_message(msg, from_addr=cfg["email"], to_addrs=envelope_rcpts)
        except smtplib.SMTPException as exc:
            raise UserError(f"SMTP 服务器拒绝发送：{exc}", "SMTP_SEND_FAILED") from exc
        if refused:
            raise UserError(f"部分收件人被服务器拒收：{refused}", "SMTP_RECIPIENTS_REFUSED")
        try:
            smtp.quit()
        except Exception:
            pass
    finally:
        try:
            if smtp.sock is not None:
                smtp.close()
        except Exception:
            pass
    return {
        "ok": True,
        "sent": True,
        "account": mask_email(cfg["email"]),
        "to": data["to"],
        "cc": data["cc"],
        "bcc_count": len(data["bcc"]),
        "subject": data["subject"],
        "message_id": str(msg["Message-ID"]),
        "note": "SMTP 已接受这封邮件；发件服务商可能自动保存到“已发送”，本插件未主动写入已发送文件夹。",
    }


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


def _print_json(obj: Any) -> None:
    print(json.dumps(obj, ensure_ascii=False))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="mailhub.py")
    parser.add_argument("--data-dir", default="")
    parser.add_argument("--cred-prefix", default="")
    parser.add_argument("--legacy-target", default="")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_setup = sub.add_parser("setup")
    p_setup.add_argument("--account", default="")

    p_status = sub.add_parser("status")
    p_status.add_argument("--verify", action="store_true")
    p_status.add_argument("--account", default="")

    p_resolve = sub.add_parser("resolve")
    p_resolve.add_argument("--account", default="")

    p_folders = sub.add_parser("folders")
    p_folders.add_argument("--account", default="")

    p_list = sub.add_parser("list")
    p_list.add_argument("--folder", default="INBOX")
    p_list.add_argument("--limit", type=int, default=10)
    p_list.add_argument("--unread", action="store_true")
    p_list.add_argument("--query", default="")
    p_list.add_argument("--account", default="")

    p_read = sub.add_parser("read")
    p_read.add_argument("--uid", type=int, required=True)
    p_read.add_argument("--folder", default="INBOX")
    p_read.add_argument("--max-chars", type=int, default=12000)
    p_read.add_argument("--account", default="")

    p_delete = sub.add_parser("delete")
    p_delete.add_argument("--folder", default="INBOX")
    p_delete.add_argument("--uids", required=True, help="comma-separated positive UIDs, max 500")
    p_delete.add_argument("--dry-run", action="store_true")
    p_delete.add_argument("--confirm", action="store_true")
    p_delete.add_argument("--account", default="")

    p_send = sub.add_parser("send")
    p_send.add_argument("--draft", required=True)

    p_default = sub.add_parser("default")
    p_default.add_argument("--account", required=True)

    p_remove = sub.add_parser("remove")
    p_remove.add_argument("--account", required=True)
    p_remove.add_argument("--confirm", action="store_true")

    p_migrate = sub.add_parser("migrate-legacy")
    p_migrate.add_argument("--remove-legacy", action="store_true")

    args = parser.parse_args(argv)
    configure(
        data_dir=args.data_dir or None,
        cred_prefix=args.cred_prefix or None,
        legacy_target=args.legacy_target or None,
    )
    try:
        if args.cmd == "setup":
            _print_json(setup_dialog(args.account or None))
        elif args.cmd == "status":
            _print_json(status(verify=args.verify, account=args.account or None))
        elif args.cmd == "resolve":
            store = load_store()
            cfg = resolve_account(store, args.account or None)
            _print_json({"ok": True, **account_public(store, cfg)})
        elif args.cmd == "folders":
            _print_json(list_folders(args.account or None))
        elif args.cmd == "list":
            _print_json(list_messages(args.folder, args.limit, args.unread, args.query, args.account or None))
        elif args.cmd == "read":
            _print_json(read_message(args.uid, args.folder, args.max_chars, args.account or None))
        elif args.cmd == "delete":
            _print_json(
                delete_messages(
                    args.folder,
                    args.uids,
                    dry_run=args.dry_run,
                    confirm=args.confirm,
                    account=args.account or None,
                )
            )
        elif args.cmd == "send":
            draft_path = Path(args.draft)
            draft = json.loads(draft_path.read_text(encoding="utf-8"))
            _print_json(send_draft(draft))
        elif args.cmd == "default":
            _print_json(set_default(args.account))
        elif args.cmd == "remove":
            if not args.confirm:
                _print_json({"ok": False, "code": "CONFIRM_REQUIRED", "error": "删除邮箱需要显式确认（--confirm）。"})
                return 1
            _print_json(remove_account(args.account, True))
        elif args.cmd == "migrate-legacy":
            _print_json(migrate_legacy(args.remove_legacy))
        return 0
    except UserError as exc:
        _print_json({"ok": False, "code": exc.code, "error": str(exc)})
        return 1
    except Exception as exc:
        _print_json({"ok": False, "code": type(exc).__name__, "error": str(exc)})
        if os.environ.get("DSH_MAILHUB_DEBUG") == "1":
            traceback.print_exc(file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
