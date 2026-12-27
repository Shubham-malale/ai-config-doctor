import contextlib
import io
from pathlib import Path
import tempfile
import unittest

import doctor
import migrate


class Migration(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)

    def call(self, expected, *args):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            self.assertEqual(migrate.main(list(map(str, args))), expected)
        self.assertNotIn("PRIVATE", output.getvalue())

    def test_conversion(self):
        for source in ("desktop.json", "vscode.json"):
            path = self.root / (source + ".toml")
            self.call(0, "convert", source, path)
            self.assertFalse(doctor.report([doctor.load(Path(source)), doctor.load(path)])["findings"])
            self.call(2, "convert", source, path)

    def test_private_roundtrip(self):
        src = self.root / "PRIVATE.json"
        src.write_bytes(b"PRIVATE\r\n")
        backup = self.root / "copy"
        restored = self.root / "restored"
        self.call(0, "backup", src, backup)
        self.call(2, "restore", backup, src)
        self.call(0, "restore", backup, restored)
        self.assertEqual(restored.read_bytes(), src.read_bytes())

    def test_refuse_lossy_export(self):
        src = self.root / "sample.json"
        dest = self.root / "out.toml"
        for field in ['"env":{"key":"PRIVATE"}', '"cwd":"PRIVATE"', '"args":["--token=PRIVATE"]',
                      '"args":["${input:PRIVATE}"]']:
            src.write_text('{"servers":{"example":{"command":"tool",'+field+'}}}')
            self.call(2, "convert", src, dest)
            self.assertFalse(dest.exists())
