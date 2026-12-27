"use strict";
// Browser-only subset. Reject unfamiliar TOML syntax instead of interpreting it as JSON.
const checkMcp = typeof module === "undefined" ? inspectProfile : require("./check");

const checkTables = typeof module === "undefined" ? inspectEntries : checkMcp.inspectEntries;

function codexTables(input) {
  const entries = Object.create(null);
  const seen = new Set();
  let current;
  const fail = () => { throw new SyntaxError("Unsupported or invalid MCP table"); };
  const quoted = /^(?:"(?:[^"\\\x00-\x1f]|\\(?:["\\bfnrt]|u[0-9a-fA-F]{4}))*"|'[^'\x00-\x1f]*')/;
  function scalar(token) {
    const v = token.startsWith("'") ? token.slice(1,-1) : JSON.parse(token);
    if (/[\ud800-\udfff]/u.test(v)) fail();
    return v;
  }
  if (/\r(?!\n)|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(input)) fail();
  for (const line of input.split(/\r?\n/)) {
    let rest = line.trim();
    if (!rest || rest.startsWith("#")) continue;
    if (rest.startsWith("[")) {
      const header = /^\[mcp_servers\.([A-Za-z0-9_-]+|"(?:[^"\\]|\\["\\])*"|'[^']*')(\.env|\.http_headers)?\]\s*(?:#.*)?$/.exec(rest);
      if (!header) fail();
      const name = /^["']/.test(header[1]) ? scalar(header[1]) : header[1];
      const sub = header[2]?.slice(1);
      if (!name || (!sub && seen.has(name)) || (sub && !seen.has(name))) fail();
      if (!sub) {
        seen.add(name);
        current = entries[name] = Object.create(null);
      } else {
        if (Object.hasOwn(entries[name],sub)) fail();
        current = entries[name][sub] = Object.create(null);
      }
      continue;
    }
    const assignment = /^([a-zA-Z0-9_-]+)\s*=\s*/.exec(rest);
    if (!current || !assignment || Object.hasOwn(current,assignment[1])) fail();
    rest = rest.slice(assignment[0].length);
    function readString() {
      const tok = quoted.exec(rest);
      if (!tok) fail();
      rest = rest.slice(tok[0].length).trimStart();
      return scalar(tok[0]);
    }
    let v;
    if (rest.startsWith("[")) {
      v = [];
      rest = rest.slice(1).trimStart();
      while (!rest.startsWith("]")) {
        v.push(readString());
        if (rest.startsWith("]")) break;
        if (!rest.startsWith(",")) fail();
        rest = rest.slice(1).trimStart();
      }
      rest = rest.slice(1).trimStart();
    } else if (/^(true|false)/.test(rest)) {
      v = rest.startsWith("true");
      rest = rest.slice(v ? 4 : 5).trimStart();
    } else v = readString();
    if (rest && !rest.startsWith("#")) fail();
    current[assignment[1]] = v;
  }
  return Array.from(seen, name => [name,entries[name]]);
}

function fieldsOf(s) {
  const sorted = obj => Object.entries(obj ?? {}).sort(([a],[b])=>a<b?-1:a>b?1:0);
  return {
    transport:s.type==="streamable-http" ? "http" : s.type ?? ("command" in s?"stdio":"http"),
    command:s.command, url:s.url, args:s.args ?? [], env:sorted(s.env),
    headers:sorted(s.http_headers ?? s.headers), enabled:s.enabled ?? true
  };
}

function reviewProfiles(first, second) {
  const issues = [], profiles = [];
  const inputs = second === undefined ? [first] : [first,second];
  for (const [i,text] of inputs.entries()) {
    const label = i ? "B" : "A";
    if (text.length>1048576) return {issues:[label+" · Input too large."]};
    try {
      const keep = pairs => profiles.push(new Map(pairs.map(([name,s],j)=>
        [name,{pos:label+(j+1),fields:fieldsOf(s)}])));
      const result = text.trimStart().startsWith("{")
        ? checkMcp(text,keep)
        : checkTables(codexTables(text),keep);
      for(const error of result.issues) issues.push(label+" · "+error);
    } catch {
      issues.push(label+" · Unsupported or malformed format. Use strict JSON or simple Codex tables. Try the CLI for full TOML.");
    }
  }
  if (issues.length) return {issues};
  const [a,b]=profiles;
  if (b) {
    for (const [name,entry] of a) {
      const other=b.get(name);
      if (!other) issues.push(entry.pos+" · Missing from B");
      else {
        const keys=Object.keys(entry.fields).filter(k=>JSON.stringify(entry.fields[k])!==JSON.stringify(other.fields[k]));
        if (keys.length) issues.push(entry.pos+" ↔ "+other.pos+" · Changed "+keys.join(", "));
      }
    }
    for (const [name,entry] of b) if (!a.has(name)) issues.push(entry.pos+" · Missing from A");
  }
  return {issues, counts:profiles.map(p=>p.size)};
}
if (typeof module!=="undefined") module.exports=reviewProfiles;
