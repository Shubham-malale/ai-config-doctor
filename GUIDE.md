# Find a changed MCP argument across Codex and Claude Desktop

Two editors list a server named `notes`. Both entries point at the same command. Is the second editor actually starting it with the same options?

A line diff makes this awkward. One file is TOML, the other is JSON, and even the parent keys are different. Here is a small exercise you can run before opening either editor. It needs no server, API key or real configuration.

## Make two tiny profiles

Save this as `codex.toml` in an empty directory.

```toml
[mcp_servers.notes]
command = "notes"
args = ["--readonly"]
```

Create `desktop.json` alongside it.

```json
{
  "mcpServers": {
    "notes": {
      "command": "notes",
      "args": ["--write"]
    }
  }
}
```

These flags are fictional. A real server decides what its flags mean. A configuration checker can flag a difference but cannot establish which permissions a running server has.

## Reproduce the difference

In an activated Python 3.11+ virtual environment, run these commands from the directory containing the files.

```sh
python -m pip install ai-config-doctor-mcp==0.1.0
python -m ai_config_doctor.doctor codex.toml desktop.json
```

Each profile has one server. The command exits with status 1 and reports a single finding.

```json
{
  "counts": [1, 1],
  "findings": [
    {
      "entry": 1,
      "other_entry": 1,
      "code": "changed",
      "fields": ["args"]
    }
  ]
}
```

The checker pairs servers by name. The two entry numbers tell you where to look in the files. It shows which field differs and leaves the argument values out of the report. That matters if your real arguments include internal paths or tokens.

## Check the fix

For this exercise the intended option is `--readonly`. Replace `--write` in the JSON file with `--readonly` and rerun the second command. It now exits with status 0 and prints an empty `findings` list. This means the fields checked here match. It does not test whether the server is installed or reachable.

Try changing just the JSON server name to `notes-local`. You should see two unmatched entries. That is a useful clue when a tool appears to have disappeared during a migration.

## Try it without installing Python

Open the [interactive checker](https://shubham-malale.github.io/ai-config-doctor/), choose **Compare two profiles**, and try the edit above. The browser supports strict JSON and a small subset of Codex TOML. For full TOML files use the CLI locally.

If a real configuration behaves differently, [share a minimal example](https://github.com/Shubham-malale/ai-config-doctor/issues) with made-up commands and values. Include the two client formats and the field you expected to differ. Keep real configuration files and credentials private.
