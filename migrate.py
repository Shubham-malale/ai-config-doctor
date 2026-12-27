"""Export a new Codex MCP snippet or make a byte-for-byte private copy."""
import argparse
import json
import os
from pathlib import Path
import tomllib

if __package__:
    from . import doctor
else:
    import doctor


def quote(text):
    if not isinstance(text, str) or "$" in text or any(ord(c)<32 or ord(c)==127 for c in text):
        raise ValueError
    return json.dumps(text, ensure_ascii=False)


def convert(path):
    if path.suffix.lower() != ".json":
        raise ValueError
    data = path.read_bytes()
    if len(data) > doctor.LIMIT:
        raise ValueError
    obj = json.loads(data.decode("utf-8-sig"), object_pairs_hook=doctor.unique)
    if not isinstance(obj, dict) or len(obj) != 1:
        raise ValueError
    root = next(iter(obj))
    servers = obj[root]
    if root not in ("servers", "mcpServers") or not isinstance(servers, dict) or not servers:
        raise ValueError
    lines = []
    for name, server in servers.items():
        if not doctor.string(name) or doctor.inspect(server)[1]:
            raise ValueError
        lines.append("[mcp_servers." + quote(name) + "]")
        if "command" in server:
            if server.keys() - {"type", "command", "args"}:
                raise ValueError
            lines.append("command = " + quote(server["command"]))
            args = server.get("args", [])
            if any(x.lower().startswith(("--token", "--api-key", "--password", "--secret")) for x in args):
                raise ValueError
            lines.append("args = [" + ", ".join(map(quote, args)) + "]")
        else:
            url = server["url"]
            if (server.keys() - {"type", "url"} or server.get("type") == "sse"
                    or "?" in url or "#" in url or not url.startswith("https://")):
                raise ValueError
            lines.append("url = " + quote(url))
        lines.append("")
    text = "\n".join(lines)
    verified = tomllib.loads(text)["mcp_servers"]
    if doctor.report([servers, verified])["findings"]:
        raise ValueError
    return text.encode("utf-8")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["convert", "backup", "restore"])
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args(argv)
    try:
        if not args.source.is_file() or args.source.stat().st_size > doctor.LIMIT:
            raise ValueError
        if args.mode == "convert":
            if args.destination.suffix.lower() != ".toml":
                raise ValueError
            data = convert(args.source)
        else:
            data = args.source.read_bytes()
        if not data or len(data) > doctor.LIMIT:
            raise ValueError
        with open(args.destination, "xb", opener=lambda p, f: os.open(p, f, 0o600)) as stream:
            stream.write(data)
        print("Created new file. Review privately before use.")
        return 0
    except (OSError, ValueError, RecursionError, OverflowError):
        print("Cannot export. Check supported fields, input size and unused destination.")
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
