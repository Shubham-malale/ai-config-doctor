import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest

import doctor


class Checks(unittest.TestCase):
    def run_cli(self, expected, *paths):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            self.assertEqual(doctor.main(list(map(str, paths))), expected)
        self.assertNotIn("PRIVATE", output.getvalue())
        return json.loads(output.getvalue())

    def test_order_and_defaults(self):
        self.assertFalse(self.run_cli(0, "codex.toml", "vscode.json")["findings"])

    def test_drift(self):
        findings = self.run_cli(1, "codex.toml", "desktop.json")["findings"]
        self.assertEqual(findings, [
            dict(profile=1, entry=1, code="only_here"),
            dict(entry=2, other_entry=1, code="changed", fields=["args"])])

    def test_parse_errors(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "PRIVATE.json"
            for text in ["{", "[]", '{"servers":{}}', '{"servers":{},"mcpServers":{}}',
                         '{"servers":{"a":{"command":"PRIVATE","command":"b"}}}',
                         '{"servers":{"a":{"x":NaN}}}', " " * (doctor.LIMIT+1)]:
                path.write_text(text)
                self.run_cli(2, path)
            path = path.with_suffix(".toml")
            self.run_cli(2, path)
            path.write_text("[mcp_servers.PRIVATE]\ncommand = ")
            self.run_cli(2, "vscode.json", path)

    def test_redaction(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "PRIVATE.json"
            path.write_text('{"servers":{"PRIVATE":{"command":"PRIVATE","env":{"PRIVATE":"PRIVATE"}}}}')
            self.run_cli(0, path)
            other = path.with_suffix(".toml")
            other.write_text('[mcp_servers.PRIVATE]\ncommand="PRIVATE"')
            self.assertEqual(self.run_cli(1, path, other)["findings"][0]["fields"], ["env"])
            path.write_text('{"servers":{"PRIVATE":{"url":"https://PRIVATE@example.org"}}}')
            self.run_cli(1, path)

    def test_invalid_fields(self):
        for item in [None, {}, dict(command=""), dict(command="x", url="x"),
                     dict(url="http://[bad"), dict(url="https://example.org:99999"),
                     dict(command="x", args="a"), dict(command="x", env={"k":3}),
                     dict(command="x", type="http"), dict(command="x", enabled=1),
                     dict(url="https://example.org", args=[])]:
            with self.subTest(item=item):
                self.assertTrue(doctor.inspect(item)[1])

    def test_headers(self):
        base = dict(url="https://example.org")
        a = dict(base, headers={"X":"one"})
        b = dict(base, http_headers={"X":"one"})
        self.assertEqual(doctor.inspect(a), doctor.inspect(b))
