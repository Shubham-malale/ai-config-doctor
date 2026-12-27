"""Read-only, offline comparison of common MCP client settings."""
import argparse
import json
import math
from pathlib import Path
import sys
import tomllib
from urllib.parse import urlsplit

LIMIT = 2 * 1024 * 1024


def unique(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError
    return obj


def check_tree(value):
    if isinstance(value, dict):
        for v in value.values():
            check_tree(v)
    elif isinstance(value, list):
        for v in value:
            check_tree(v)
    elif isinstance(value, float) and not math.isfinite(value):
        raise ValueError


def load(path):
    with path.open("rb") as stream:
        data = stream.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError
    text = data.decode("utf-8-sig")
    if path.suffix.lower() == ".toml":
        obj = tomllib.loads(text)
        root = "mcp_servers"
    else:
        obj = json.loads(text, object_pairs_hook=unique)
        if not isinstance(obj, dict) or ("servers" in obj) == ("mcpServers" in obj):
            raise ValueError
        root = "servers" if "servers" in obj else "mcpServers"
    check_tree(obj)
    entries = obj.get(root)
    if not isinstance(entries, dict) or not entries:
        raise ValueError
    return entries


def string(v):
    return isinstance(v, str) and bool(v.strip())


def inspect(config):
    if not isinstance(config, dict):
        return {}, ["invalid_entry"]
    errors = []
    local = "command" in config
    if local == ("url" in config):
        errors.append("expected_command_or_url")
    kind = config.get("type", "stdio" if local else "http")
    if local:
        if not string(config["command"]):
            errors.append("invalid_command")
        if kind != "stdio":
            errors.append("transport_mismatch")
    elif "url" in config:
        if kind not in ("http", "sse", "streamable-http"):
            errors.append("transport_mismatch")
        try:
            url = config["url"]
            if not string(url) or any(c.isspace() for c in url):
                raise ValueError
            parts = urlsplit(url)
            if parts.scheme not in ("http", "https") or not parts.hostname or parts.port == 0:
                raise ValueError
            if parts.username is not None:
                errors.append("embedded_credentials")
        except ValueError:
            errors.append("invalid_url")
    args = config.get("args", [])
    if not isinstance(args, list) or not all(isinstance(x, str) for x in args):
        errors.append("invalid_args")
    for field in ("env", "headers", "http_headers"):
        values = config.get(field, {})
        if not isinstance(values, dict) or not all(string(k) and isinstance(v, str)
                                                   for k, v in values.items()):
            errors.append("invalid_" + field)
    if "headers" in config and "http_headers" in config:
        errors.append("ambiguous_headers")
    if not isinstance(config.get("enabled", True), bool):
        errors.append("invalid_enabled")
    if not local and ("args" in config or "env" in config):
        errors.append("local_fields_on_url")
    if local and ("headers" in config or "http_headers" in config):
        errors.append("headers_on_command")
    return dict(transport="http" if kind == "streamable-http" else kind,
                command=config.get("command"), args=args, env=config.get("env", {}),
                url=config.get("url"), enabled=config.get("enabled", True),
                headers=config.get("headers", config.get("http_headers", {}))), errors


def report(profiles):
    findings = []
    indexed = []
    for side, entries in enumerate(profiles, 1):
        mapping = {}
        for number, (name, entry) in enumerate(entries.items(), 1):
            fields, errors = inspect(entry)
            if not string(name):
                errors.append("empty_name")
            for code in errors:
                findings.append(dict(profile=side, entry=number, code=code))
            mapping[name] = (number, fields)
        indexed.append(mapping)
    if len(indexed) == 2 and not findings:
        left, right = indexed
        for side, (a, b) in enumerate(((left, right), (right, left)), 1):
            for name, (i, fields) in a.items():
                if name not in b:
                    findings.append(dict(profile=side, entry=i, code="only_here"))
                elif side == 1:
                    j, other = b[name]
                    changed = [key for key in fields if fields[key] != other[key]]
                    if changed:
                        findings.append(dict(entry=i, other_entry=j, code="changed", fields=changed))
    return dict(counts=[len(p) for p in profiles], findings=findings)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("first", type=Path)
    parser.add_argument("second", nargs="?", type=Path)
    args = parser.parse_args(argv)
    profiles = []
    for path in (args.first, args.second):
        if path is None:
            break
        try:
            profiles.append(load(path))
        except (OSError, ValueError, RecursionError, OverflowError):
            print(json.dumps(dict(profile=len(profiles)+1, error="unreadable_or_invalid_profile")))
            return 2
    result = report(profiles)
    print(json.dumps(result, indent=2))
    return int(bool(result["findings"]))


if __name__ == "__main__":
    sys.exit(main())
