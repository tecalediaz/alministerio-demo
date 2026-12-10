export type GestionImageWrite={previousKey:string|null;nextKey:string;upload:()=>Promise<void>;persist:()=>Promise<boolean>;remove:(key:string)=>Promise<void>;report:(error:unknown)=>void};
export async function runGestionImageWrite(input:GestionImageWrite):Promise<boolean>{
  const clean=async(key:string)=>{try{await input.remove(key)}catch(error){input.report(error)}};
  try{await input.upload()}catch(error){await clean(input.nextKey);throw error}
  let saved:boolean;
  try{saved=await input.persist()}catch(error){await clean(input.nextKey);throw error}
  if(!saved){await clean(input.nextKey);return false}
  if(input.previousKey&&input.previousKey!==input.nextKey)await clean(input.previousKey);
  return true;
}
