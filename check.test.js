const test=require("node:test"), assert=require("node:assert/strict"),check=require("./check");
for(const f of ["desktop.json","vscode.json"])test(f,()=>assert.deepEqual(check(require("fs").readFileSync(f,"utf8")).issues,[]));
for(const [i,data] of [
  "{", "[]", '{"servers":{},"mcpServers":{}}', '{"servers":{"PRIVATE":{"command":"PRIVATE","url":"x"}}}',
  '{"servers":{"PRIVATE":{"command":"x","args":[3]}}}', '{"servers":{"x":{"url":"https://PRIVATE@example.org"}}}',
  '{"servers":{"x":{"command":"a","comm\\u0061nd":"b"}}}', '{"servers":{"x":{"url":"https://example.org","env":{}}}}'
].entries())test("reject "+i,()=>{const r=check(data);assert.ok(r.issues.length);assert.ok(!JSON.stringify(r).includes("PRIVATE"));});
test("string escapes",()=>assert.deepEqual(check(JSON.stringify({servers:{x:{command:'{"a":2}',args:["x:y"]}}})).issues,[]));
const review=require("./compare");
const toml='[mcp_servers.PRIVATE]\ncommand="notes"\nargs=["--read",]\nenabled=true';
const profile=command=>JSON.stringify({servers:{PRIVATE:{command,args:["--read"]}}});
test("Codex and JSON",()=>assert.deepEqual(review(toml,profile("notes")).issues,[]));
test("hidden values",()=>assert.deepEqual(review(toml,profile("PRIVATE")).issues,["A1 ↔ B1 · Changed command"]));
test("headers and order",()=>{
 const a='[mcp_servers."my.docs"]\nurl="https://example.org/mcp#v1" # test\n[mcp_servers."my.docs".http_headers]\nX="a"\nY="b"';
 const b=JSON.stringify({servers:{"my.docs":{url:"https://example.org/mcp#v1",headers:{Y:"b",X:"a"}}}});
 assert.deepEqual(review(a,b).issues,[]);
});
test("reject duplicates and unsupported syntax",()=>{
 for(const extra of ['command="other"','[mcp_servers.PRIVATE]','broken','[other]','x=5','z=["a" "b"]']){
  const result=review(toml+"\n"+extra,profile("notes"));
  assert.ok(result.issues.length);assert.ok(!JSON.stringify(result).includes("PRIVATE"));
 }
});
test("report both missing sides",()=>assert.deepEqual(review(toml,profile("notes").replace("PRIVATE","other")).issues,["A1 · Missing from B","B1 · Missing from A"]));
test("special property names",()=>assert.deepEqual(review(toml.replace("PRIVATE","__proto__"),profile("notes").replace("PRIVATE","__proto__")).issues,[]));

// A JS object's integer-like keys enumerate first even when written last.
const numbered='{"servers":{"notes":{"command":"a"},"2":{"command":"b"}}}';
test("numbered names keep source positions in validation",()=>{
  assert.deepEqual(check(numbered.replace('"a"','null')).issues,
    ["Entry 1 · Use a nonempty command."]);
});
test("report both file positions across JSON and TOML",()=>{
  const changed='{"mcpServers":{"2":{"command":"b"},"notes":{"command":"c"}}}';
  const source='[mcp_servers.notes]\ncommand="a"\n[mcp_servers.2]\ncommand="b"';
  for (const input of [numbered,source]) {
    assert.deepEqual(review(input,changed).issues,["A1 ↔ B2 · Changed command"]);
    assert.deepEqual(review(changed,input).issues,["A2 ↔ B1 · Changed command"]);
  }
});
test("only server keys contribute to numbering",()=>{
  const input='{"inputs":[{"id":"other"}],"ser\\u0076ers":{"first":{"command":"a","env":{"2":"b"}},"0":{"command":"c"}},"other":{"x":{}}}';
  assert.deepEqual(review(input,input.replace('"c"','"d"')).issues,
    ["A2 ↔ B2 · Changed command"]);
});
test("blank inputs and credential-free numbering",()=>{
  assert.ok(review("  ").issues.length);
  const raw='[mcp_servers.PRIVATE]\ncommand=""\n[mcp_servers.3]\ncommand="b"';
  assert.deepEqual(review(raw).issues,["A · Entry 1 · Use a nonempty command."]);
  assert.deepEqual(Object.keys(check(numbered)).sort(),["count","issues"]);
});
