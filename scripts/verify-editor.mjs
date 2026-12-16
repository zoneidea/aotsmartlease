import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const args=process.argv.slice(2),build=args.includes("--build");
const port=Number(process.env.DMK_VERIFY_PORT??3215);
const env={...process.env,DMK_BUILD_DIR:".next-editor-verify",PLAYWRIGHT_BASE_URL:`http://127.0.0.1:${port}`};
const next=path.join(root,"node_modules/next/dist/bin/next"),playwright=path.join(root,"node_modules/@playwright/test/cli.js");
const run=(file,args)=>new Promise((resolve,reject)=>{const p=spawn(process.execPath,[file,...args],{cwd:root,env,stdio:"inherit",windowsHide:true});p.on("error",reject);p.on("exit",code=>code===0?resolve():reject(new Error(`${file} exited ${code}`)));});
if(build)await run(next,["build"]);
if(!existsSync(path.join(root,env.DMK_BUILD_DIR,"BUILD_ID")))throw new Error("Run node scripts/verify-editor.mjs --build first.");
const server=spawn(process.execPath,[next,"start","-p",String(port)],{cwd:root,env,stdio:["ignore","pipe","pipe"],windowsHide:true});
let logs="";for(const stream of [server.stdout,server.stderr])stream.on("data",data=>{logs=(logs+data).slice(-64000);});
const stop=()=>server.kill();process.once("SIGINT",stop);process.once("SIGTERM",stop);
try{
 let ready=false;
 for(let i=0;i<120;i++){
  if(server.exitCode!==null)throw new Error(logs);
  try{const r=await fetch(env.PLAYWRIGHT_BASE_URL+"/api/mock/locations",{signal:AbortSignal.timeout(1000)});if(r.ok){ready=true;break;}}catch{/* Wait for this isolated server. */}
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 if(!ready)throw new Error("Isolated server did not become ready. "+logs);
 console.log("Testing isolated editor build at",env.PLAYWRIGHT_BASE_URL);
 await run(playwright,["test","--workers=2",...args.filter(a=>a!=="--build")]);
}finally{stop();}
