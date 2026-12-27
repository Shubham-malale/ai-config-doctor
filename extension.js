const inspect=require("./check");
exports.activate=function(context){
  const vscode=require("vscode");
  context.subscriptions.push(vscode.commands.registerCommand("aiConfigDoctor.inspect",()=>{
    const doc=vscode.window.activeTextEditor?.document;
    if(!doc || !["json","jsonc"].includes(doc.languageId))
      return vscode.window.showInformationMessage("Open an MCP JSON file first. Use the Python CLI for TOML.");
    const {count,issues}=inspect(doc.getText());
    if(!issues.length)return vscode.window.showInformationMessage("MCP JSON passed basic checks ("+count+" entries).");
    return vscode.window.showQuickPick(issues.slice(0,100),{title:"MCP JSON · "+issues.length+" findings (first 100 shown)"});
  }));
};
