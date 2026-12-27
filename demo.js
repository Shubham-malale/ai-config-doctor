"use strict";
const el=id=>document.getElementById(id);
const box=el("input"), other=el("other"), toggle=el("compare");
const json=x=>JSON.stringify(x,null,2);
const examples=[
  json({servers:{docs:{url:"https://example.org/mcp",command:"demo"},notes:{command:"notes",args:"--readonly"}}}),
  json({servers:{docs:{type:"http",url:"https://example.org/mcp"}}}),
  json({mcpServers:{notes:{command:"notes",args:["--readonly"]}}}),
  '[mcp_servers.notes]\ncommand = "notes"\nargs = ["--readonly"]',
];
function render(status,title,items,hint){
  el("state").textContent=status;
  el("state").className=items.length?"warn":"";
  el("title").textContent=title;
  el("results").replaceChildren(...items.slice(0,50).map(msg=>{const li=document.createElement("li");li.textContent=msg;return li;}));
  el("hint").textContent=hint;
}
function run(){
  const {counts,issues}=reviewProfiles(box.value,toggle.checked?other.value:undefined);
  const hint=counts ? "Entries checked: "+counts.join(" / ")+". Only supported fields are compared." : "Resolve these findings before comparing.";
  render(issues.length?"Review":"Passed",issues.length?issues.length+" finding"+(issues.length===1?"":"s"):
    toggle.checked?"Checked fields match":"Basic checks passed",issues,(issues.length>50?"First 50 shown. ":"")+hint);
}
function mode(){
  el("secondary").hidden=!toggle.checked;
  el("run").textContent=toggle.checked?"Compare profiles →":"Check profile →";
  box.rows=toggle.checked?7:11;
}
function loadExample(){
  const n=el("sample").selectedIndex;
  toggle.checked=n===4;
  box.value=examples[n===4?3:n];
  other.value=examples[2].replace("--readonly","--write");
  mode();run();
}
function edited(){render("Ready","Check your edits",[],"Run again for updated results.");}
el("sample").onchange=loadExample;
el("run").onclick=run;
toggle.onchange=()=>{mode();edited();};
for(const field of [box,other]){
  field.oninput=edited;
  field.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();run();}};
}
el("clear").onclick=()=>{box.value=other.value="";el("sample").selectedIndex=-1;edited();box.focus();};
loadExample();
