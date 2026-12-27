"use strict";
const el=id=>document.getElementById(id),box=el("input");
const examples=[{servers:{docs:{url:"https://example.org/mcp",command:"demo"},notes:{command:"notes",args:"--readonly"}}},{servers:{docs:{type:"http",url:"https://example.org/mcp"}}},{mcpServers:{notes:{command:"notes",args:["--readonly"]}}}];
function render(status,title,items,hint){
  el("state").textContent=status;
  el("state").className=items.length?"warn":"";
  el("title").textContent=title;
  el("results").replaceChildren(...items.slice(0,50).map(msg=>{const li=document.createElement("li");li.textContent=msg;return li;}));
  el("hint").textContent=hint;
}
function run(){
  const {count,issues}=inspectProfile(box.value);
  render(issues.length?"Review":"Passed",issues.length?issues.length+" finding"+(issues.length===1?"":"s"):"Basic checks passed",issues,issues.length?(issues.length>50?"First 50 shown. ":"")+"Edit the JSON and check again.":"Checked "+count+" entries. No server was started.");
}
function loadExample(){box.value=JSON.stringify(examples[el("sample").selectedIndex],null,2);run();}
el("sample").onchange=loadExample;
el("run").onclick=run;
box.oninput=()=>render("Ready","Check your edits",[],"Run the check for updated results.");
box.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();run();}};
el("clear").onclick=()=>{box.value="";el("sample").selectedIndex=-1;box.oninput();box.focus();};
loadExample();
