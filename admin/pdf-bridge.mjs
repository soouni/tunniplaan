// Convert the existing PDF extractor's schedule matrix to reviewed admin records.
// No teacher inference: the source matrix does not reliably identify teachers.
export function matrixToImport(raw){
 const grid=raw?.schedule;
 if(!Array.isArray(grid)||grid.length!==5)throw Error('Oodatud on viie päeva tunniplaan.');
 const lessons=[];
 grid.forEach((day,d)=>{
 if(!Array.isArray(day)||day.length<1||day.length>8)throw Error('Vigane tunniridade arv.');
 day.forEach((row,p)=>{
 if(!Array.isArray(row)||row.length!==9)throw Error('Oodatud on üheksa klassi.');
 row.forEach((cell,c)=>{
 if(typeof cell!=='string')throw Error('Vigane tunnilahter.');
 const subject=cell.trim();if(subject)lessons.push({day:d+1,period:p+1,class:c+1,subject,teachers:[],reviewRequired:true});
 });
 });
 });
 return {lessons};
}
