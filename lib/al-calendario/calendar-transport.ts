import {neon} from '@/db/postgres';
export async function executeCalendarQuery(q:{text:string;values:unknown[]}){
 const url=process.env.DATABASE_URL;if(!url)throw Error('DATABASE_URL required');
 const rows=await neon(url).query(q.text,q.values);return rows.map(row=>({id:String(row.id)}));
}
