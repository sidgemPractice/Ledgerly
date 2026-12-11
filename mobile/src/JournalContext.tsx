import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {Alert} from 'react-native';
import * as SQLite from 'expo-sqlite';
import {emptyJournal,Journal} from './core';

type JournalState={journal:Journal;setJournal:React.Dispatch<React.SetStateAction<Journal>>;ready:boolean};
const Context=createContext<JournalState|null>(null);

export function JournalProvider({children}:{children:React.ReactNode}){
  const [journal,setJournal]=useState<Journal>(emptyJournal());
  const [db,setDb]=useState<SQLite.SQLiteDatabase|null>(null);
  const saveQueue=useRef<Promise<unknown>>(Promise.resolve());
  useEffect(()=>{let active=true;(async()=>{try{const x=await SQLite.openDatabaseAsync('ledgerly.db');await x.execAsync('CREATE TABLE IF NOT EXISTS journal (id INTEGER PRIMARY KEY NOT NULL, payload TEXT NOT NULL)');const row=await x.getFirstAsync<{payload:string}>('SELECT payload FROM journal WHERE id=1');if(active){if(row)setJournal({...emptyJournal(),...JSON.parse(row.payload)});setDb(x)}}catch(e){Alert.alert('Local storage error',String(e))}})();return()=>{active=false}},[]);
  useEffect(()=>{if(!db)return;const payload=JSON.stringify(journal);saveQueue.current=saveQueue.current.then(()=>db.runAsync('INSERT OR REPLACE INTO journal (id,payload) VALUES (1,?)',payload)).catch(e=>Alert.alert('Save failed',String(e)))},[journal,db]);
  return <Context.Provider value={{journal,setJournal,ready:!!db}}>{children}</Context.Provider>;
}
export function useJournal(){const state=useContext(Context);if(!state)throw new Error('JournalProvider missing');return state}
