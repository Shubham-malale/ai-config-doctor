# AI Config Doctor

Does the same MCP server start with different arguments in two editors? Compare Codex TOML, VS Code JSON and Claude Desktop JSON without starting a server. The report shows entry numbers and changed field names. It omits server names, paths and values.

[Follow the two-file walkthrough](GUIDE.md) to reproduce a changed argument and check the fix.

## Interactive checker and VS Code

[Try the browser checker](https://shubham-malale.github.io/ai-config-doctor/) with the synthetic profiles. For offline use open index.html from a checkout with check.js, compare.js and demo.js beside it.

[Install from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=Shubham-malale.ai-config-doctor-mcp) or install the VSIX from the [release assets](https://github.com/Shubham-malale/ai-config-doctor/releases/latest) using Extensions > Install from VSIX. Open a strict JSON file and run **AI Config Doctor: Check MCP JSON** in the Command Palette. It checks the current buffer on demand, including unsaved edits. The editor checks one strict JSON buffer. The browser also compares two profiles without uploading data. Each input is limited to 1,048,576 UTF-16 code units. Choose Compare two profiles to see changed argument lists.

For the browser TOML subset use simple [mcp_servers.name] sections with quoted strings, string arrays and booleans on one line. Optional .env or .http_headers subtables must follow their server. Use the Python CLI for multiline settings, inline tables or complete Codex files. Both tools check a subset of server fields.

## Install the Python commands

In a Python 3.11+ virtual environment install the [published package](https://pypi.org/project/ai-config-doctor-mcp/).

~~~sh
python -m pip install ai-config-doctor-mcp==0.1.0
python -m ai_config_doctor.doctor --help
python -m ai_config_doctor.migrate --help
~~~

If a Windows command launcher exits silently in a path containing #!, use the module commands above with the same arguments. They bypass the generated executable. Alternatively install from this checkout with python -m pip install . Run ai-config-doctor --help and ai-config-migrate --help. For migration use only sanitized input and a fresh output path.


## Run the example

Python 3.11 or newer. No packages, account or API keys required.

~~~sh
git clone https://github.com/Shubham-malale/ai-config-doctor.git
cd ai-config-doctor
python doctor.py codex.toml vscode.json
python doctor.py codex.toml desktop.json
~~~

The first pair matches even though the entries appear in a different order. The second pair intentionally exits 1.

| Finding | What to check |
| --- | --- |
| only_here, profile 1, entry 1 | The docs server only appears in codex.toml. Decide if the second client needs it. |
| changed, entry 2, other_entry 1, fields [args] | The notes example switches from read-only to write mode. Review the arguments before starting the client. |

To try a fix, change --write to --readonly in a copy of desktop.json. Compare again. Only the missing server should remain. The example commands are fictional.

## Check your own files locally

Pass one file to inspect it or two to compare. Use a regular file, never a pipe or device. The tool reads only the paths you supply. Keep personal profiles out of Git and CI.

~~~sh
python doctor.py ~/.codex/config.toml
python doctor.py ~/.codex/config.toml .vscode/mcp.json
~~~

Use explicit paths on Windows. TOML files must end in .toml and contain mcp_servers. JSON must contain either servers or mcpServers. Use strict JSON without comments. Each profile needs at least one entry and must fit in 2 MiB.

- Exit 0 means the supported checks passed.
- Exit 1 means invalid fields or differences. Resolve validation findings before comparing again.
- Exit 2 means an unreadable file, unsupported root, duplicate property, non-finite number, oversize file or parse error.

Entries are numbered from 1 in file order and matched by exact name. A changed finding references the first file and then the second. The comparison covers transport, command, args, env, url, enabled and headers. It treats http_headers as headers and streamable-http as http. Missing enabled defaults to true. Names and values are compared locally, including placeholders, without expansion.

This is a partial structural check. It ignores other settings such as working directories, tool permissions and input definitions. It cannot establish client compatibility, server safety or identical runtime behavior. Reports can reveal counts and which fields changed. Review before sharing.

## Moving settings to Codex?

[Convert simple JSON profiles to TOML and make a backup](MIGRATION.md). The separate migration utility only writes to unused paths. Use sanitized inputs. Exported files can contain sensitive data.

## Contribute

Run python -m unittest -v from the repository root. For a bug report include a minimal invented example, Python version, expected result and actual exit code. Never attach real client profiles, secrets or private paths.

For merging compatible JSON profiles see [MCP Config Manager](https://github.com/Shubham-malale/mcp-config-manager). For checking environment files see [EnvGuard](https://github.com/Shubham-malale/envguard).

MIT licensed.
