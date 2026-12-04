// All names, job evidence and responses here are fictional. No live account or external API is used.
import React from 'react';
import { ScrollView, Text } from 'react-native';
export const state = { mode: '', seq: 0, started: 0, failed: false, report: (v:string)=>{} };
const sample='a1000000-0000-4000-8000-000000000001';
const question='My pipe is leaking. Who can come today in East Legon?';
export const router={push:()=>{}};
export const useLocalSearchParams=()=>({fromHome:'1',question,submission:String(state.seq)});
export const useFocusEffect=()=>{};
export const useEventClock=()=>Date.now();
export function loadAskContext(){}
export function loadAskQuota(){}
export const quotaMessage=()=>'';
export const useProtectedResource=(fn:unknown)=>({data:fn===loadAskContext?{id:'fictional-area',name:'East Legon'}:undefined,loading:false,refresh:()=>{}});
export const subscribeMediaSession=()=>()=>{};
export const Screen=({children})=><ScrollView keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{padding:12,gap:8}}>{children}</ScrollView>;
export const AICharacterExperience=()=>null;
export const useAICharacter=()=>({character:{},selectCharacter:()=>{}});
export const safeAskHref=(s)=>s.href;
export const askFeedback=async()=>{};
export const askSourceClick=async()=>{};
export const followupProvider=()=>undefined;
export const askUnavailable='Temporarily unavailable';
export const askErrorMessage=()=>askUnavailable;
export async function askNeighborhood(){
 state.started=performance.now();
 await new Promise(r=>setTimeout(r,state.mode==='Slow'?800:0));
 if(state.mode==='Retry'&&!state.failed){state.failed=true; throw Error('sample disconnection');}
 return {id:sample,intent:'providers',neighborhood:'East Legon',generatedAt:new Date().toISOString(),excerpts:[],
 notice:'Matching providers serve your neighborhood. Same-day availability is unknown.',matchedCategoryId:'plumbing',providerLookup:'complete',
 sources:[{id:sample,kind:'provider',authority:'Provider profile',title:'Sample Pipe Service',text:'Sample repairs.',href:'/hire/provider/'+sample,
 publishedAt:'2026-09-01T10:00:00Z',hireEvidence:{checks:['phone'],recentJobs:1},reputation:{average:4,count:1,verifiedCount:1}}]};
}
export function WebSafeLink({href,children}){return React.cloneElement(children,{onPress:()=>console.info('QA_ROUTE '+href.pathname+' '+Object.values(href.params)[0])});}
