export type TxType = 'expense' | 'income' | 'refund' | 'transfer';
export type AccountKind = 'asset' | 'liability';
export type Transaction = { id:string; merchant:string; amount:number; date:string; type:string; baseType?:TxType; category:string; subcategory:string; project:string; note:string; attachmentId?:string; account:string };
export type Snapshot = { id:string; account:string; kind:string; balanceSide?:AccountKind; amount:number; date:string; group:string; attachmentId?:string };
export type Attachment = { id:string; name:string; mime:string; uri:string; createdAt:string };
export type Budget = { id:string; name:string; limit:number };
export type Journal = { transactions:Transaction[]; snapshots:Snapshot[]; attachments:Attachment[]; budgets:Budget[]; customCategories?:string[]; customTypes?:{label:string;base:TxType}[]; customBalanceTypes?:{label:string;side:AccountKind}[]; customAccountGroups?:string[]; accountNames?:string[]; amazonStorefront?:string };
export const emptyJournal = ():Journal => ({transactions:[],snapshots:[],attachments:[],budgets:[{id:'wedding',name:'Wedding',limit:3000}]});
export const today = () => {const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const money = (n:number) => '$'+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export const shortMoney = (n:number) => '$'+Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:0});
export const id = () => Math.random().toString(36).slice(2)+Date.now().toString(36);
export const startOfMonth = (date:string) => date.slice(0,7)+'-01';
export const priorMonth = (date:string) => {const d=new Date(date.slice(0,7)+'-01T12:00:00');d.setMonth(d.getMonth()-1);return d.toISOString().slice(0,7)};
export const transactionBase = (t:Transaction):TxType => t.baseType||(['expense','income','refund','transfer'].includes(t.type)?t.type as TxType:'expense');
export const snapshotSide = (s:Snapshot):AccountKind => s.balanceSide||(s.kind==='liability'?'liability':'asset');
export const netSpending = (txs:Transaction[]) => txs.reduce((sum,t)=>sum+(transactionBase(t)==='expense'?t.amount:transactionBase(t)==='refund'?-t.amount:0),0);
export const projectSpent = (txs:Transaction[],name:string) => netSpending(txs.filter(t=>t.project.toLowerCase()===name.toLowerCase()));
export const duplicateKey = (t:Pick<Transaction,'merchant'|'amount'|'date'|'type'>) => [t.date,t.merchant.trim().toLowerCase().replace(/\s+/g,' '),Math.round(t.amount*100),t.type].join('|');
export const isDuplicate = (t:Transaction, existing:Transaction[]) => existing.some(e=>e.id!==t.id&&duplicateKey(e)===duplicateKey(t));
export function defaultDraftSelection(drafts:Transaction[],existing:Transaction[]):Record<string,boolean>{const seen=new Set(existing.map(duplicateKey));const selection:Record<string,boolean>={};for(const draft of drafts){const key=duplicateKey(draft);selection[draft.id]=!seen.has(key);seen.add(key)}return selection}
export function balancesOn(snapshots:Snapshot[],date:string){
  const latest=new Map<string,Snapshot>();
  for(const s of snapshots){if(s.date>date)continue;const old=latest.get(s.account.toLowerCase());if(!old||old.date<=s.date)latest.set(s.account.toLowerCase(),s)}
  const rows=[...latest.values()];
  if(!rows.length)return {total:null as number|null,assets:0,liabilities:0,rows};
  const assets=rows.filter(x=>snapshotSide(x)==='asset').reduce((a,x)=>a+x.amount,0);
  const liabilities=rows.filter(x=>snapshotSide(x)==='liability').reduce((a,x)=>a+x.amount,0);
  return {total:assets-liabilities,assets,liabilities,rows};
}
export function parseDelimited(text:string,delimiter?:string):string[][]{
  const sep=delimiter||((text.split(/\r?\n/,1)[0].match(/\t/g)||[]).length>(text.split(/\r?\n/,1)[0].match(/,/g)||[]).length?'\t':',');
  const rows:string[][]=[];let row:string[]=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(c===sep&&!quoted){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell=''}else cell+=c}
  row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
const canonical=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
function normalizeDate(s:string):string{
  const v=s.trim();if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v;
  const m=v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if(m){let y=Number(m[3]);if(y<100)y+=y>70?1900:2000;return `${y}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`}
  const d=new Date(v);return Number.isNaN(d.getTime())?'':d.toISOString().slice(0,10);
}
export function parseImport(text:string):Transaction[]{
  const rows=parseDelimited(text.replace(/^\uFEFF/,''));if(rows.length<2)return [];
  const heads=rows[0].map(canonical);const get=(r:string[],...names:string[])=>{for(const n of names){const i=heads.indexOf(canonical(n));if(i>=0)return (r[i]||'').trim()}return ''};
  return rows.slice(1).map(r=>{
    const rawAmount=get(r,'amount','total','value');const debit=get(r,'debit','withdrawal');const credit=get(r,'credit','deposit');
    const raw=rawAmount||debit||credit;const num=Number(raw.replace(/[$,()\s]/g,''))*(raw.includes('(')?-1:1);
    const stated=get(r,'type','transaction type').toLowerCase();
    const type:TxType=stated.includes('refund')?'refund':stated.includes('transfer')?'transfer':stated.includes('income')?'income':stated.includes('expense')?'expense':credit&&!debit?'income':num<0?'expense':'expense';
    const merchant=get(r,'merchant','description','payee','name')||'Unlabeled transaction';
    const date=normalizeDate(get(r,'date','posted date','transaction date'));
    if(!date||!Number.isFinite(num)||!raw)return null;
    return {id:id(),merchant,amount:Math.abs(num),date,type,category:get(r,'category')||'Other',subcategory:get(r,'subcategory','sub category'),project:get(r,'project','project tag'),note:get(r,'note','memo','item note'),account:get(r,'account')||'',attachmentId:undefined} as Transaction;
  }).filter((x):x is Transaction=>x!==null);
}
export function suggestFromText(text:string):Partial<Transaction>{
  const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const dateMatch=text.match(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/);
  const amounts=[...text.matchAll(/(?:\$\s*)?(-?\d{1,5}(?:,\d{3})*\.\d{2})\b/g)].map(x=>Number(x[1].replace(/,/g,'')));
  const totalLine=lines.find(x=>/\b(total|amount due|payment due)\b/i.test(x)&&/\d+\.\d{2}/.test(x));
  const total=totalLine?.match(/(-?\d{1,5}(?:,\d{3})*\.\d{2})/);
  return {merchant:lines.find(x=>/[A-Za-z]{3}/.test(x)&&!/(statement|invoice|receipt|total|date)/i.test(x))||'',amount:total?Math.abs(Number(total[1].replace(/,/g,''))):amounts.length?Math.max(...amounts):0,date:dateMatch?normalizeDate(dateMatch[0]):today(),type:/refund|credit issued/i.test(text)?'refund':'expense'};
}
export function categorizeMerchant(merchant:string,confirmed:Transaction[]=[]):Pick<Transaction,'category'|'subcategory'> {
  const matches=confirmed.filter(t=>t.merchant.trim().toLowerCase()===merchant.trim().toLowerCase()).sort((a,b)=>b.date.localeCompare(a.date));
  if(matches.length)return {category:matches[0].category,subcategory:matches.every(x=>x.subcategory===matches[0].subcategory)?matches[0].subcategory:''};
  if(/\b(uber|lyft|taxi|rideshare)\b/i.test(merchant))return {category:'Transport',subcategory:'Rideshare'};
  if(/\b(whole foods|trader joe|grocery|kroger|aldi)\b/i.test(merchant))return {category:'Food',subcategory:'Groceries'};
  if(/\b(starbucks|coffee|cafe|restaurant)\b/i.test(merchant))return {category:'Food',subcategory:'Dining'};
  if(/\b(amazon|target|walmart|etsy)\b/i.test(merchant))return {category:'Shopping',subcategory:''};
  return {category:'Other',subcategory:''};
}
export function enrichDrafts(drafts:Transaction[],confirmed:Transaction[]):Transaction[]{
  const history=new Map<string,{category:string;subcategory:string;date:string;consistent:boolean}>();
  for(const t of confirmed){const key=t.merchant.trim().toLowerCase(),old=history.get(key);if(!old)history.set(key,{category:t.category,subcategory:t.subcategory,date:t.date,consistent:true});else{old.consistent=old.consistent&&old.subcategory===t.subcategory;if(t.date>old.date){old.category=t.category;old.subcategory=t.subcategory;old.date=t.date}}}
  return drafts.map(t=>{const old=history.get(t.merchant.trim().toLowerCase()),suggested=old?{category:old.category,subcategory:old.consistent?old.subcategory:''}:categorizeMerchant(t.merchant);return {...t,category:t.category==='Other'?suggested.category:t.category,subcategory:t.subcategory||suggested.subcategory}});
}
export function suggestBalanceFromText(text:string,asOf=today(),known:Snapshot[]=[]):Partial<Snapshot>{
  const lower=text.toLowerCase();let account='',group:Snapshot['group']='other',kind:AccountKind='asset';
  if(/brokerage|portfolio|investment/.test(lower)){account='Brokerage';group='investment'}
  else if(/savings/.test(lower)){account='Savings';group='cash'}
  else if(/checking/.test(lower)){account='Checking';group='cash'}
  else if(/credit card|card statement/.test(lower)){account='Credit card';group='credit';kind='liability'}
  else if(/loan|mortgage/.test(lower)){account='Loan';group='loan';kind='liability'}
  const direct=known.filter(x=>x.account.length>3&&lower.includes(x.account.toLowerCase())).sort((a,b)=>b.account.length-a.account.length)[0];
  const groupMatch=group==='other'?[]:known.filter(x=>x.group===group&&snapshotSide(x)===kind);
  const matched=direct||(groupMatch.length===1?groupMatch[0]:undefined);
  if(matched){account=matched.account;group=matched.group;kind=snapshotSide(matched)}
  const lines=text.split(/\r?\n/);
  const balanceLine=lines.find(x=>/(?:ending|current|closing|available)\s+balance|(?:portfolio|account)\s+value|balance\s+due|total\s+assets/i.test(x)&&/\$?\s*[\d,]+\.\d{2}/.test(x));
  const amountMatch=balanceLine?.match(/\$?\s*([\d,]+\.\d{2})/);
  const dateMatch=text.match(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/);
  return {account,group,kind,amount:amountMatch?Number(amountMatch[1].replace(/,/g,'')):NaN,date:dateMatch?normalizeDate(dateMatch[0]):asOf};
}
export function suggestSplitwiseFromText(text:string){
  const owe=text.match(/you\s+owe\s*\$?\s*([\d,]+(?:\.\d{2})?)/i);
  const owed=text.match(/you(?:'|’)?re\s+owed\s*\$?\s*([\d,]+(?:\.\d{2})?)/i);
  return {owe:owe?Number(owe[1].replace(/,/g,'')):0,owed:owed?Number(owed[1].replace(/,/g,'')):0};
}
export function suggestDraftsFromText(text:string,asOf=today()):Transaction[]{
  const year=asOf.slice(0,4);
  const drafts:Transaction[]=[];
  for(const line of text.split(/\r?\n/)){
    const match=line.trim().match(/^(?:(\d{4}-\d{2}-\d{2})|(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?)\s+(.+?)\s+\$?(-?\d{1,5}(?:,\d{3})*\.\d{2})\s*$/);
    if(!match||/^(total|balance|payment due|amount due)/i.test(match[5]))continue;
    let y=match[4]?Number(match[4]):Number(year);if(y<100)y+=y>70?1900:2000;
    const date=match[1]||`${y}-${match[2].padStart(2,'0')}-${match[3].padStart(2,'0')}`;
    const n=Number(match[6].replace(/,/g,''));
    drafts.push({id:id(),merchant:match[5].trim(),amount:Math.abs(n),date,type:/refund|return|credit/i.test(match[5])||n<0?'refund':'expense',...categorizeMerchant(match[5]),project:'',note:'',account:''});
  }
  return drafts;
}
export type AskAnswer={summary:string;total:number|null;transactions:Transaction[];detail:string};
export function answerQuestion(question:string,journal:Journal,asOf=today()):AskAnswer{
  const q=question.toLowerCase().trim();let from='0000-01-01',to=asOf;
  if(/last month|previous month/.test(q)){const m=priorMonth(asOf);from=m+'-01';to=m+'-31'}
  else if(/this month/.test(q)){from=startOfMonth(asOf)}
  else {const m=q.match(/(?:from|between)\s+(\d{4}-\d{2}-\d{2})\s+(?:to|and)\s+(\d{4}-\d{2}-\d{2})/);if(m){from=m[1];to=m[2]}}
  const project=journal.budgets.find(b=>q.includes(b.name.toLowerCase()));
  if(project&&/left|remain|budget/.test(q)){const tx=journal.transactions.filter(t=>t.project.toLowerCase()===project.name.toLowerCase()&&t.date<=asOf&&['expense','refund'].includes(transactionBase(t)));const spent=netSpending(tx);return {summary:`${project.name} budget remaining`,total:project.limit-spent,transactions:tx,detail:`${money(project.limit)} budget − ${money(spent)} net spent`}}
  const category=/food|dining|grocer/.test(q)?'food':/shopping|clothing/.test(q)?'shopping':/transport|uber|rideshare/.test(q)?'transport':null;
  const type:TxType=/income|earn|made/.test(q)?'income':/refund/.test(q)?'refund':/transfer/.test(q)?'transfer':'expense';
  const tx=journal.transactions.filter(t=>t.date>=from&&t.date<=to&&(!project||t.project.toLowerCase()===project.name.toLowerCase())&&(!category||t.category.toLowerCase()===category||(category==='food'&&['dining','groceries'].includes(t.category.toLowerCase())))&&(transactionBase(t)===type||(type==='expense'&&transactionBase(t)==='refund')));
  const total=type==='expense'?netSpending(tx):tx.reduce((a,t)=>a+t.amount,0);
  const label=project?`${project.name} ${type}`:category?`${category} ${type}`:type;
  return {summary:`${label[0].toUpperCase()+label.slice(1)}${from==='0000-01-01'?'':from===startOfMonth(asOf)?' this month':' last month'}`,total,transactions:tx,detail:type==='expense'?'Expenses minus refunds; transfers excluded.':`${tx.length} confirmed transaction${tx.length===1?'':'s'}.`};
}
export function chartDates(snapshots:Snapshot[],start:string,end:string){const dates=new Set([start,end]);for(const s of snapshots)if(s.date>=start&&s.date<=end)dates.add(s.date);return [...dates].sort()}
export function chartSeries(snapshots:Snapshot[],start:string,end:string){
  const dates=chartDates(snapshots,start,end);
  const ordered=[...snapshots].sort((a,b)=>a.date.localeCompare(b.date));
  const latest=new Map<string,Snapshot>();
  let index=0,assets=0,liabilities=0;
  return dates.map(date=>{
    while(index<ordered.length&&ordered[index].date<=date){
      const snapshot=ordered[index++],key=snapshot.account.toLowerCase(),previous=latest.get(key);
      if(previous){if(snapshotSide(previous)==='asset')assets-=previous.amount;else liabilities-=previous.amount}
      latest.set(key,snapshot);
      if(snapshotSide(snapshot)==='asset')assets+=snapshot.amount;else liabilities+=snapshot.amount;
    }
    return {date,value:latest.size?assets-liabilities:null};
  });
}
export function demoJournal(asOf=today()):Journal{
  const ago=(n:number)=>{const d=new Date(asOf+'T12:00:00');d.setDate(d.getDate()-n);return d.toISOString().slice(0,10)};
  const tx=(key:string,merchant:string,amount:number,days:number,type:TxType,category:string,subcategory='',project='',note=''):Transaction=>({id:'demo-'+key,merchant,amount,date:ago(days),type,category,subcategory,project,note,account:'Credit card'});
  return {attachments:[],budgets:[{id:'wedding',name:'Wedding',limit:3000}],transactions:[tx('amazon','Amazon',29.99,3,'expense','Shopping','Clothing','Wedding','Bridal shoes'),tx('uber','Uber',18.40,2,'expense','Transport','Rideshare','Wedding','Venue visit'),tx('groceries','Whole Foods',64.21,4,'expense','Food','Groceries','','Weekly groceries'),tx('coffee','Coffee Shop',6.95,5,'expense','Food','Dining','','Latte'),tx('refund','Amazon',10,1,'refund','Shopping','Clothing','Wedding','Returned accessory'),tx('transfer','Savings transfer',250,1,'transfer','Other'),tx('income','Paycheck',5200,7,'income','Other')],snapshots:[{id:'demo-checking-1',account:'Checking',kind:'asset',group:'cash',amount:12000,date:ago(30)},{id:'demo-checking-2',account:'Checking',kind:'asset',group:'cash',amount:14320,date:ago(1)},{id:'demo-savings',account:'Savings',kind:'asset',group:'cash',amount:4080,date:ago(15)},{id:'demo-brokerage-1',account:'Brokerage',kind:'asset',group:'investment',amount:8000,date:ago(25)},{id:'demo-brokerage-2',account:'Brokerage',kind:'asset',group:'investment',amount:10000,date:ago(3)},{id:'demo-credit',account:'Credit card',kind:'liability',group:'credit',amount:3550,date:ago(5)},{id:'demo-owe',account:'Splitwise · You owe',kind:'liability',group:'splitwise',amount:180,date:ago(2)},{id:'demo-owed',account:'Splitwise · You’re owed',kind:'asset',group:'splitwise',amount:65,date:ago(2)}]};
}
