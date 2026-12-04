import React,{useState,useEffect} from 'react';
import {View,Text,Pressable,LogBox,Linking,useWindowDimensions} from 'react-native';
import {registerRootComponent} from 'expo';
import Ask from './Ask';
import {HomeToday} from './Today';
import {state} from './adapters';
LogBox.ignoreAllLogs();
function App(){
 const [seq,setSeq]=useState(0); const [metric,setMetric]=useState(''); state.report=setMetric;
 function change(mode){setMetric('');state.mode=mode;state.failed=false;state.seq++;setSeq(state.seq);}
 useEffect(()=>{
   const route=url=>{ const match=/\/--\/(Fast|Slow|Retry|Today)(?:[?/#]|$)/.exec(url||'');if(match)change(match[1]);};
   Linking.getInitialURL().then(route);
   const sub=Linking.addEventListener('url',({url})=>route(url));return ()=>sub.remove();
 },[]);
 const {fontScale}=useWindowDimensions(); const now=Date.now();
 return <View style={{flex:1,paddingTop:34,backgroundColor:'#fff'}}>
   <Text style={{padding:6,color:'#21382e'}}>SAMPLE DATA · EAST LEGON DEVICE TEST</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap'}}>{['Fast','Slow','Retry','Today'].map(m=><Pressable key={m} accessibilityRole="button" accessibilityLabel={'QA '+m} onPress={()=>change(m)} style={{minHeight:48,padding:8,justifyContent:'center'}}><Text>{m}</Text></Pressable>)}</View>
   <Text>{seq ? "QA running "+state.mode : "QA ready"}</Text><Text>{"Font "+fontScale.toFixed(1)}</Text><Text>{metric}</Text>
   {state.mode==='Today'?<HomeToday event={{id:'sample-event',title:'Sample neighborhood meetup',startsAt:new Date(now+60000).toISOString()}} notice={{id:'sample-notice',scope:'neighborhood',title:'Sample road update',agencyName:'Sample notice source',publishedAt:new Date(now-1000).toISOString(),isAgencyApproved:true,moderationStatus:'clean'}}/>:seq>0?<Ask key={seq}/>:<Text>Choose a sample scenario.</Text>}
 </View>;
}
registerRootComponent(App);
