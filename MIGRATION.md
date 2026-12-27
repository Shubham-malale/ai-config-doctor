# Move a profile without overwriting existing files

Run in a private directory outside Git. Download doctor.py and migrate.py together. Use Python 3.11+. Try the synthetic vscode.json before using personal files.

~~~sh
python migrate.py backup vscode.json original.bak
python migrate.py convert vscode.json review.toml
python doctor.py vscode.json review.toml
python migrate.py restore original.bak recovered.json
~~~

All outputs require unused paths. The backup and restore commands copy bytes including credentials. Keep copies private and check directory permissions, especially on Windows. Files are created with mode 0600 where supported. A failed write can leave an incomplete file. Compare the recovered bytes with the original before relying on a backup.

The converter accepts server-only JSON profiles with plain commands and string arguments, or HTTPS URLs. It rejects extra fields, dollar placeholders, environment maps, headers, SSE, URL queries and some common credential flags. It cannot recognize every secret. Arguments and URLs are copied literally into the output. Use sanitized inputs only.

The generated file is a snippet. It is parsed again and checked for supported field differences before writing. Review it manually. Never replace your entire Codex configuration with this snippet. No command installs, enables or launches a server.
