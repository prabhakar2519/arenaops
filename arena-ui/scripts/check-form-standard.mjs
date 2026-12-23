// Architectural check: future native controls/modals must adopt the shared standard.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const root='src/app',missing=[];let checked=0;
for(const relative of fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.ts')&&!f.startsWith('ui/standard/'))){
 const file=path.join(root,relative),text=fs.readFileSync(file,'utf8'),tree=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
 function visit(node){if(ts.isDecorator(node)&&ts.isCallExpression(node.expression)&&node.expression.expression.getText(tree)==='Component'){
  const meta=node.expression.arguments[0];if(!meta||!ts.isObjectLiteralExpression(meta))return;
  const prop=meta.properties.find(p=>['template','templateUrl'].includes(p.name?.getText(tree)));if(!prop)return;
  const source=prop.name.getText(tree)==='templateUrl'?fs.readFileSync(path.resolve(path.dirname(file),prop.initializer.text),'utf8'):prop.initializer.text;
  if(/<(?:input|select|textarea|dialog|ao-wizard-stepper|ao-date-range)\b|role=["']dialog["']|class=["'][^"']*\bdialog\b/.test(source)){
   checked++;const imports=meta.properties.find(p=>p.name?.getText(tree)==='imports');if(!imports?.initializer.getText(tree).includes('ArenaFormsModule'))missing.push(file);
  }
 }ts.forEachChild(node,visit);}visit(tree);
}
if(missing.length){console.error('Import ArenaFormsModule in:\n'+missing.join('\n'));process.exitCode=1;}else console.log(`Shared form standard: ${checked} feature components verified.`);
