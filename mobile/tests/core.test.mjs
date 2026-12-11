import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {answerQuestion,balancesOn,categorizeMerchant,chartSeries,defaultDraftSelection,duplicateKey,emptyJournal,enrichDrafts,isDuplicate,netSpending,parseImport,priorMonth,projectSpent,suggestBalanceFromText,suggestDraftsFromText,suggestSplitwiseFromText} from '../src/core.ts';

const sample=readFileSync(new URL('../samples/synthetic-transactions.csv',import.meta.url),'utf8');
const rows=parseImport(sample);

test('CSV review supports project tags, notes, and distinct transaction types',()=>{
  assert.equal(rows.length,7);
  assert.deepEqual(rows.slice(0,2).map(x=>[x.merchant,x.category,x.subcategory,x.project]),[['Amazon','Shopping','Clothing','Wedding'],['Uber','Transport','Rideshare','Wedding']]);
  assert.equal(rows[0].note,'Bridal shoes');
  assert.deepEqual(rows.slice(4).map(x=>x.type),['refund','transfer','income']);
});
test('duplicate key catches exact transaction and lets distinct types coexist',()=>{
  assert.equal(isDuplicate({...rows[0],id:'new'},rows),true);
  assert.notEqual(duplicateKey(rows[0]),duplicateKey({...rows[0],type:'refund'}));
  const second={...rows[0],id:'second'};
  assert.deepEqual(defaultDraftSelection([rows[0],second,rows[1]],[]),{[rows[0].id]:true,second:false,[rows[1].id]:true});
});
test('refunds restore Wedding budget and transfers do not count',()=>{
  assert.equal(Math.round(projectSpent(rows,'Wedding')*100),3839);
  assert.equal(Math.round(netSpending(rows)*100),10955);
  const j={...emptyJournal(),transactions:rows};
  const answer=answerQuestion('How much is left in my Wedding budget?',j,'2026-11-30');
  assert.equal(Math.round(answer.total*100),296161);
  assert.equal(answer.transactions.length,3);
});
test('questions respect last month and include source transactions',()=>{
  assert.equal(priorMonth('2026-03-31'),'2026-02');
  const j={...emptyJournal(),transactions:[...rows,{...rows[2],id:'oct',date:'2026-10-17',amount:42}]};
  const answer=answerQuestion('How much did I spend on food last month?',j,'2026-11-30');
  assert.equal(answer.total,42);
  assert.deepEqual(answer.transactions.map(x=>x.id),['oct']);
});
test('dated account snapshots replace balances forward and never leak into past',()=>{
  const snaps=[
    {id:'a',account:'Brokerage',kind:'asset',group:'investment',date:'2026-11-01',amount:10000},
    {id:'b',account:'Brokerage',kind:'asset',group:'investment',date:'2026-11-24',amount:12000},
    {id:'c',account:'Splitwise · You owe',kind:'liability',group:'splitwise',date:'2026-11-15',amount:180},
    {id:'d',account:'Splitwise · You’re owed',kind:'asset',group:'splitwise',date:'2026-11-15',amount:65},
  ];
  assert.equal(balancesOn(snaps,'2026-10-31').total,null);
  assert.equal(balancesOn(snaps,'2026-11-23').total,9885);
  assert.equal(balancesOn(snaps,'2026-11-24').total,11885);
  assert.equal(balancesOn(snaps,'2026-11-23').rows.find(x=>x.account==='Brokerage').amount,10000);
});
test('screenshot text can produce multiple editable statement drafts',()=>{
  const drafts=suggestDraftsFromText('11/24 Amazon 29.99\n11/25 Uber 18.40\nTotal 48.39','2026-11-30');
  assert.deepEqual(drafts.map(x=>[x.date,x.merchant,x.amount]),[['2026-11-24','Amazon',29.99],['2026-11-25','Uber',18.4]]);
});
test('imports suggest categories and remember a confirmed merchant',()=>{
  assert.deepEqual(categorizeMerchant('Uber'),{category:'Transport',subcategory:'Rideshare'});
  const confirmed=[{...rows[0],category:'Shopping',subcategory:'Clothing'}];
  const draft={...rows[0],id:'new',category:'Other',subcategory:''};
  assert.deepEqual(enrichDrafts([draft],confirmed).map(x=>[x.category,x.subcategory]),[['Shopping','Clothing']]);
});
test('scanned balances identify an existing portfolio without adding past totals',()=>{
  const known=[{id:'old',account:'Fidelity Brokerage',kind:'asset',group:'investment',amount:8000,date:'2026-11-01'}];
  const suggested=suggestBalanceFromText('Brokerage statement\nCurrent balance $10,250.45\n11/24/2026','2026-12-01',known);
  assert.equal(suggested.account,'Fidelity Brokerage');
  assert.equal(suggested.amount,10250.45);
  assert.equal(suggested.date,'2026-11-24');
  assert.equal(balancesOn([...known,{...known[0],...suggested,id:'new'}],'2026-11-23').total,8000);
});
test('Splitwise screenshot separates owed asset and owe liability',()=>{
  assert.deepEqual(suggestSplitwiseFromText('You owe $180.00\nYou’re owed $65.00'),{owe:180,owed:65});
});
test('chart points carry snapshots forward without showing a future balance',()=>{
  const snapshots=[
    {id:'old',account:'Brokerage',kind:'asset',group:'investment',amount:8000,date:'2026-11-02'},
    {id:'new',account:'Brokerage',kind:'asset',group:'investment',amount:10000,date:'2026-11-05'},
    {id:'card',account:'Credit card',kind:'liability',group:'credit',amount:500,date:'2026-11-04'},
  ];
  assert.deepEqual(chartSeries(snapshots,'2026-11-01','2026-11-06').map(x=>[x.date,x.value]),[
    ['2026-11-01',null],['2026-11-02',8000],['2026-11-04',7500],['2026-11-05',9500],['2026-11-06',9500],
  ]);
});
test('custom labels preserve expense and balance accounting',()=>{
  const customExpense={...rows[0],type:'subscription',baseType:'expense',amount:12};
  const customRefund={...rows[0],id:'custom-refund',type:'rebate',baseType:'refund',amount:2};
  assert.equal(netSpending([customExpense,customRefund]),10);
  assert.equal(answerQuestion('How much expense this month?',{...emptyJournal(),transactions:[customExpense]},customExpense.date).total,12);
  const snaps=[{id:'custom-asset',account:'Wallet',kind:'collectible',balanceSide:'asset',group:'other',amount:40,date:'2026-12-01'},{id:'custom-debt',account:'Card',kind:'line of credit',balanceSide:'liability',group:'credit',amount:15,date:'2026-12-01'}];
  assert.equal(balancesOn(snaps,'2026-12-02').total,25);
});
