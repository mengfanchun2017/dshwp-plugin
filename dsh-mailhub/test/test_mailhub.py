"""Unit tests for dsh-mailhub's local helper. Uses temporary accounts file and
unique self-test credential targets; never touches the real dsh-mailhub: or
dsh-mail163 credentials."""

from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import unittest
from email.message import EmailMessage
from email.parser import BytesParser
from email.policy import default as default_policy
from pathlib import Path

TEST_DIR = tempfile.mkdtemp(prefix="dsh-mailhub-test-")
PID = os.getpid()
PREFIX = f"dsh-mailhub-selftest-{PID}:"
LEGACY = f"dsh-mailhub-legacy-selftest-{PID}"
os.environ["DSH_MAILHUB_DATA_DIR"] = TEST_DIR
os.environ["DSH_MAILHUB_CRED_PREFIX"] = PREFIX
os.environ["DSH_MAILHUB_LEGACY_TARGET"] = LEGACY

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "lib"))
import mailhub  # noqa: E402


class MailhubUnitTests(unittest.TestCase):
    def setUp(self):
        # Clean the temp accounts store and all self-test credentials between tests.
        shutil.rmtree(mailhub.DATA_DIR, ignore_errors=True)
        mailhub.DATA_DIR = Path(TEST_DIR)
        for suffix in ("a@example.com", "b@example.com", "user@163.com", "user@qq.com", "user@gmail.com"):
            mailhub.cred_delete(PREFIX + suffix)
        mailhub.cred_delete(LEGACY)

    def tearDown(self):
        for suffix in ("a@example.com", "b@example.com", "user@163.com", "user@qq.com", "user@gmail.com"):
            mailhub.cred_delete(PREFIX + suffix)
        mailhub.cred_delete(LEGACY)

    def test_validation_and_providers(self):
        self.assertEqual(mailhub.validate_email("  User@Example.COM "), "user@example.com")
        with self.assertRaises(mailhub.UserError):
            mailhub.validate_email("not-an-email")
        # Any provider app password shape is accepted; whitespace is stripped; control chars rejected.
        self.assertEqual(mailhub.validate_code(" abcd ef-gh "), "abcdef-gh")
        self.assertEqual(mailhub.validate_code("app password with spaces"), "apppasswordwithspaces")
        with self.assertRaises(mailhub.UserError):
            mailhub.validate_code("   ")
        with self.assertRaises(mailhub.UserError):
            mailhub.validate_code("abc\ndef")

        self.assertEqual(mailhub.guess_provider("x@163.com"), "163")
        self.assertEqual(mailhub.guess_provider("x@126.com"), "126")
        self.assertEqual(mailhub.guess_provider("x@yeah.net"), "yeah")
        self.assertEqual(mailhub.guess_provider("x@qq.com"), "qq")
        self.assertEqual(mailhub.guess_provider("x@gmail.com"), "gmail")
        self.assertEqual(mailhub.guess_provider("x@example.org"), "custom")

        providers = mailhub.load_providers()
        self.assertGreaterEqual(len(providers), 9)
        for p in providers:
            self.assertTrue(p.get("label"))
            self.assertTrue(p.get("authHint"))
            self.assertTrue(p.get("authHintEn"))
            if p["id"] != "custom":
                self.assertRegex(p["imapHost"], r"[a-z0-9.-]+\.[a-z]{2,}")
                self.assertRegex(p["smtpHost"], r"[a-z0-9.-]+\.[a-z]{2,}")
                self.assertIn(p["imapPort"], (143, 993))
                self.assertIn(p["smtpPort"], (465, 587))
                self.assertIn(p["imapSecurity"], ("ssl", "starttls"))
                self.assertIn(p["smtpSecurity"], ("ssl", "starttls"))

        # Preset fallback fills servers and ports; custom requires explicit host values.
        cfg = mailhub.build_account_config({"email": "x@163.com", "provider": "163"})
        self.assertEqual(cfg["imapHost"], "imap.163.com")
        self.assertEqual(cfg["smtpPort"], 465)
        with self.assertRaises(mailhub.UserError):
            mailhub.build_account_config({"email": "x@example.org", "provider": "custom"})
        custom = mailhub.build_account_config(
            {
                "email": "x@example.org",
                "provider": "custom",
                "imapHost": "mail.example.org",
                "imapPort": "993",
                "imapSecurity": "ssl",
                "smtpHost": "mail.example.org",
                "smtpPort": "587",
                "smtpSecurity": "starttls",
                "label": "工作邮箱",
            }
        )
        self.assertEqual(custom["imapHost"], "mail.example.org")
        self.assertEqual(custom["smtpSecurity"], "starttls")
        with self.assertRaises(mailhub.UserError):
            mailhub.build_account_config({"email": "a@b.com", "provider": "nope"})
        with self.assertRaises(mailhub.UserError):
            mailhub.build_account_config({"email": "a@b.com", "provider": "163", "imapPort": "99999"})

    def test_imap_utf7_roundtrip(self):
        for name in ("INBOX", "已发送", "草稿箱", "A&B", "待办/归档"):
            encoded = mailhub.imap_utf7_encode(name)
            self.assertEqual(mailhub.imap_utf7_decode(encoded), name, name)
        self.assertEqual(mailhub.imap_utf7_encode("INBOX"), "INBOX")

    def test_html_to_text(self):
        html = "<p>你好，<b>请问</b>报价。</p><script>alert(1)</script><div>第二行 &amp; 更多</div>"
        text = mailhub._html_to_text(html)
        self.assertIn("你好", text)
        self.assertIn("报价", text)
        self.assertIn("第二行 & 更多", text)
        self.assertNotIn("alert(1)", text)

    def test_read_body_and_attachments(self):
        msg = EmailMessage()
        msg["Subject"] = "测试主题"
        msg["From"] = "sender@example.com"
        msg.set_content("纯文本正文\n第二行")
        msg.add_alternative("<p>HTML 版本</p>", subtype="html")
        msg.add_attachment(b"abc123", maintype="application", subtype="octet-stream", filename="quote.pdf")
        parsed = BytesParser(policy=default_policy).parsebytes(msg.as_bytes())
        self.assertEqual(mailhub._body_text(parsed), "纯文本正文\n第二行")
        attachments = mailhub._attachments(parsed)
        self.assertEqual(len(attachments), 1)
        self.assertEqual(attachments[0]["filename"], "quote.pdf")
        self.assertEqual(attachments[0]["size"], 6)

    def test_html_only_body(self):
        msg = EmailMessage()
        msg.set_content("<div>只有 <b>HTML</b> 正文</div>", subtype="html")
        parsed = BytesParser(policy=default_policy).parsebytes(msg.as_bytes())
        self.assertIn("只有 HTML 正文", mailhub._body_text(parsed))

    def test_draft_validation(self):
        good = {
            "account": "user@163.com",
            "to": ["dentist@example.com"],
            "cc": [],
            "bcc": [],
            "subject": "价格咨询",
            "body": "您好",
        }
        parsed = mailhub._validate_draft(good)
        self.assertEqual(parsed["to"], ["dentist@example.com"])
        self.assertEqual(parsed["account"], "user@163.com")
        with self.assertRaises(mailhub.UserError):
            mailhub._validate_draft({**good, "to": "not-email"})
        with self.assertRaises(mailhub.UserError):
            mailhub._validate_draft({**good, "subject": "a\r\nb"})
        with self.assertRaises(mailhub.UserError):
            mailhub._validate_draft({**good, "to": []})

    def test_parse_fetch_headers(self):
        raw = b"From: a@example.com\r\nSubject: hi\r\n\r\n"
        meta = b'7 (FLAGS (\\Seen) RFC822.SIZE 128 BODY[HEADER.FIELDS (FROM)] {35}'
        header, flags, size = mailhub._parse_fetch_headers([(meta, raw), b")"])
        self.assertEqual(header, raw)
        self.assertEqual(flags, ["\\Seen"])
        self.assertEqual(size, 128)

    @unittest.skipUnless(os.name == "nt", "Windows Credential Manager test")
    def test_temp_credential_roundtrip(self):
        target = PREFIX + "self-test-target"
        try:
            mailhub.cred_write("selftest@example.com", "DummyAuthCode-1234", target=target)
            got = mailhub.cred_read(target=target)
            self.assertIsNotNone(got)
            self.assertEqual(got[0], "selftest@example.com")
            self.assertEqual(got[1], "DummyAuthCode-1234")
        finally:
            mailhub.cred_delete(target=target)
        self.assertIsNone(mailhub.cred_read(target=target))

    @unittest.skipUnless(os.name == "nt", "Windows Credential Manager test")
    def test_multi_account_store_default_remove_and_no_secrets_on_disk(self):
        store = mailhub.load_store()
        self.assertEqual(mailhub.status()["total"], 0)

        cfg_a = mailhub.build_account_config({"email": "user@163.com", "provider": "163", "label": "工作"})
        mailhub.save_account_with_code(store, cfg_a, "AuthCode-A1", make_default=True)
        cfg_b = mailhub.build_account_config({"email": "user@qq.com", "provider": "qq"})
        mailhub.save_account_with_code(store, cfg_b, "AuthCode-B2")

        payload = mailhub.status()
        self.assertTrue(payload["ok"])
        self.assertEqual(payload["total"], 2)
        self.assertEqual(payload["default"], "user@163.com")
        by_email = {a["email"]: a for a in payload["accounts"]}
        self.assertTrue(by_email["user@163.com"]["isDefault"])
        self.assertEqual(by_email["user@163.com"]["providerLabel"], "网易 163 邮箱")
        self.assertEqual(by_email["user@qq.com"]["providerLabel"], "QQ 邮箱")
        self.assertTrue(all(a["credentialStored"] for a in payload["accounts"]))

        # The metadata file must never contain any authorization code.
        text = mailhub.accounts_path().read_text(encoding="utf-8")
        self.assertNotIn("AuthCode-A1", text)
        self.assertNotIn("AuthCode-B2", text)
        # Tool-visible payloads must never contain authorization codes either.
        dumped = json.dumps(payload, ensure_ascii=False)
        self.assertNotIn("AuthCode-A1", dumped)
        self.assertNotIn("AuthCode-B2", dumped)

        # Both credentials are independently retrievable from Windows Credential Manager.
        self.assertEqual(mailhub.cred_read(mailhub.cred_target("user@163.com"))[1], "AuthCode-A1")
        self.assertEqual(mailhub.cred_read(mailhub.cred_target("user@qq.com"))[1], "AuthCode-B2")

        # Change default to the second mailbox.
        result = mailhub.set_default("user@qq.com")
        self.assertTrue(result["ok"])
        self.assertEqual(mailhub.status()["default"], "user@qq.com")
        self.assertTrue({a["email"]: a for a in mailhub.status()["accounts"]}["user@qq.com"]["isDefault"])

        # Removal requires explicit confirmation and removes only its own credential.
        refused = mailhub.remove_account("user@qq.com", False)
        self.assertFalse(refused["ok"])
        self.assertEqual(refused["code"], "CONFIRM_REQUIRED")
        self.assertEqual(mailhub.status()["total"], 2)
        removed = mailhub.remove_account("user@qq.com", True)
        self.assertTrue(removed["ok"])
        self.assertEqual(removed["removed"], "user@qq.com")
        self.assertEqual(mailhub.status()["total"], 1)
        self.assertEqual(mailhub.status()["default"], "user@163.com")
        self.assertIsNone(mailhub.cred_read(mailhub.cred_target("user@qq.com")))
        self.assertIsNotNone(mailhub.cred_read(mailhub.cred_target("user@163.com")))

        # Removing the last mailbox clears the default.
        removed_last = mailhub.remove_account("user@163.com", True)
        self.assertTrue(removed_last["ok"])
        final = mailhub.status()
        self.assertEqual(final["total"], 0)
        self.assertIsNone(final["default"])
        self.assertIsNone(mailhub.cred_read(mailhub.cred_target("user@163.com")))

    @unittest.skipUnless(os.name == "nt", "Windows Credential Manager test")
    def test_missing_credential_is_reported_not_hidden(self):
        store = mailhub.load_store()
        cfg = mailhub.build_account_config({"email": "user@163.com", "provider": "163"})
        mailhub.upsert_account(store, cfg)
        mailhub.save_store(store)
        payload = mailhub.status(verify=True, account="user@163.com")
        acct = payload["accounts"][0]
        self.assertFalse(acct["credentialStored"])
        self.assertFalse(payload["verification"]["ok"])
        self.assertEqual(payload["verification"]["code"], "CREDENTIAL_MISSING")
        clean = json.dumps(payload, ensure_ascii=False)
        self.assertNotIn(PREFIX + "user@163.com", clean)

    @unittest.skipUnless(os.name == "nt", "Windows Credential Manager test")
    def test_legacy_credential_detected_and_migrated(self):
        mailhub.cred_write("user@163.com", "LegacyCode-99", target=mailhub.LEGACY_TARGET)
        initial = mailhub.status()
        self.assertEqual(initial["total"], 0)
        self.assertEqual(initial["legacy"]["detected"], True)
        self.assertEqual(initial["legacy"]["email"], "user@163.com")
        self.assertNotIn("LegacyCode-99", json.dumps(initial, ensure_ascii=False))

        migrated = mailhub.migrate_legacy(remove_legacy=True)
        self.assertTrue(migrated["ok"])
        self.assertEqual(migrated["imported"]["email"], "user@163.com")
        self.assertEqual(migrated["imported"]["provider"], "163")
        self.assertTrue(migrated["legacyRemoved"])

        after = mailhub.status()
        self.assertEqual(after["total"], 1)
        self.assertEqual(after["default"], "user@163.com")
        self.assertEqual(after["legacy"], None)
        self.assertEqual(mailhub.cred_read(mailhub.cred_target("user@163.com"))[1], "LegacyCode-99")
        self.assertIsNone(mailhub.cred_read(mailhub.LEGACY_TARGET))

        # Migration is idempotent; a second call reports NO_LEGACY once the old target is gone.
        again = mailhub.migrate_legacy(remove_legacy=True)
        self.assertFalse(again["ok"])
        self.assertEqual(again["code"], "NO_LEGACY")

    def test_parse_uids_validation(self):
        self.assertEqual(mailhub.parse_uids("3,1,2,2"), [1, 2, 3])
        self.assertEqual(mailhub.parse_uids([5, 5, 1]), [1, 5])
        self.assertEqual(mailhub.parse_uids(42), [42])
        for bad in ("", "0", "-1", "abc", [], [0], list(range(501))):
            with self.assertRaises(mailhub.UserError):
                mailhub.parse_uids(bad)


if __name__ == "__main__":
    try:
        unittest.main(verbosity=2)
    finally:
        shutil.rmtree(TEST_DIR, ignore_errors=True)
