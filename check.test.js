const test=require("node:test"), assert=require("node:assert/strict"),check=require("./check");
for(const f of ["desktop.json","vscode.json"])test(f,()=>assert.deepEqual(check(require("fs").readFileSync(f,"utf8")).issues,[]));
for(const [i,data] of [
  "{", "[]", '{"servers":{},"mcpServers":{}}', '{"servers":{"PRIVATE":{"command":"PRIVATE","url":"x"}}}',
  '{"servers":{"PRIVATE":{"command":"x","args":[3]}}}', '{"servers":{"x":{"url":"https://PRIVATE@example.org"}}}',
  '{"servers":{"x":{"command":"a","comm\\u0061nd":"b"}}}', '{"servers":{"x":{"url":"https://example.org","env":{}}}}'
].entries())test("reject "+i,()=>{const r=check(data);assert.ok(r.issues.length);assert.ok(!JSON.stringify(r).includes("PRIVATE"));});
test("string escapes",()=>assert.deepEqual(check(JSON.stringify({servers:{x:{command:'{"a":2}',args:["x:y"]}}})).issues,[]));
