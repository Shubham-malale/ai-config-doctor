"use strict";
function profileObject(x){return x!==null && typeof x==="object" && !Array.isArray(x);}
function inspectProfile(raw, onValid){
  const bad=message=>({count:0,issues:[message]});
  if(raw.length>1048576)return bad("Input exceeds one million characters.");
  let root, last, rootKey;
  const order=[];
  try{
    root=JSON.parse(raw,(key,v)=>{
      if(typeof v==="number"&&!Number.isFinite(v))throw Error();
      return v;
    });
    const stack=[];
    for(const [t] of raw.matchAll(/"(?:\\.|[^"\\])*"|[{}:]/g)){
      if(t==="{")stack.push(new Set());
      else if(t==="}")stack.pop();
      else if(t===":"){
        const k=JSON.parse(last),keys=stack.at(-1);
        if(keys.has(k))return bad("Duplicate JSON key. Keep one definition.");
        keys.add(k);
        // Object.keys() moves integer-like names ahead of their neighbours.
        // Use the decoded keys from the existing duplicate check in source order.
        if(stack.length===1)rootKey=k;
        else if(stack.length===2 && (rootKey==="servers" || rootKey==="mcpServers"))order.push(k);
      }else last=t;
    }
  }catch{return bad("Use strict JSON without comments or trailing commas.");}
  if(!profileObject(root)||Object.hasOwn(root,"servers")===Object.hasOwn(root,"mcpServers"))
    return bad("Use exactly one servers or mcpServers object.");
  const entries=root.servers??root.mcpServers;
  if(!profileObject(entries))return bad("Add at least one server.");
  return inspectEntries(order.map(name=>[name,entries[name]]),onValid);
}

// Keep names and values out of the public diagnostics object. Only the
// in-memory comparison needs the ordered entries of a validated profile.
function inspectEntries(pairs,onValid){
  const str=x=>typeof x==="string" && x.trim().length>0;
  if(!pairs.length)return {count:0,issues:["Add at least one server."]};
  const issues=[];
  pairs.forEach(([key,s],i)=>{
    const add=m=>issues.push("Entry "+(i+1)+" · "+m);
    if(!str(key))add("Give this entry a name.");
    if(!profileObject(s)||Object.hasOwn(s,"command")===Object.hasOwn(s,"url"))return add("Choose either command or url.");
    const local=Object.hasOwn(s,"command");
    if(local&&!str(s.command))add("Use a nonempty command.");
    if(!local){
      try{
        if(!str(s.url)||!/^(https?):\/\//i.test(s.url)||/\s/.test(s.url))throw Error();
        const u=new URL(s.url);
        if(!u.hostname||u.port==="0")throw Error();
        if(u.username||u.password)add("Remove credentials from the URL.");
      }catch{add("Use an HTTP or HTTPS URL with a host.");}
    }
    if("type" in s&&!(local?["stdio"]:["http","sse","streamable-http"]).includes(s.type))add("Match type to the transport.");
    if("args" in s&&(!Array.isArray(s.args)||s.args.some(a=>typeof a!=="string")))add("Use an array of strings for args.");
    if("enabled" in s&&typeof s.enabled!=="boolean")add("Use true or false for enabled.");
    for(const k of ["headers","env","http_headers"])if(k in s&&(!profileObject(s[k])||Object.entries(s[k]).some(([a,b])=>!str(a)||typeof b!=="string")))add("Use a string map for "+k+".");
    if(local&&("headers" in s||"http_headers" in s))add("Remove HTTP headers from a command.");
    if(!local&&("args" in s||"env" in s))add("Remove args and env from a URL server.");
    if("headers" in s&&"http_headers" in s)add("Use one header map.");
  });
  if(!issues.length && onValid)onValid(pairs);
  return {count:pairs.length,issues};
}
if(typeof module!=="undefined"){
  module.exports=inspectProfile;
  module.exports.inspectEntries=inspectEntries;
}
