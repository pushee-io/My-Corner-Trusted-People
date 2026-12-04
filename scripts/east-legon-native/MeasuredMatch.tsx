import React,{useRef} from 'react';
import {View} from 'react-native';
import {AskProviderMatch as Match} from './Match';
import {state} from './adapters';
export function AskProviderMatch(props){
 const seen=useRef(false);
 return <View onLayout={()=>{if(!seen.current){seen.current=true; const value='QA_TIMING '+state.mode+' '+Math.round(performance.now()-state.started); console.info(value);state.report(value);}}}><Match {...props}/></View>;
}
