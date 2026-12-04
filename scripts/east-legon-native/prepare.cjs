// Builds a disposable Expo Go entry on the emulator runner. The app's normal entry never imports it.
const fs = require('node:fs'), cp = require('node:child_process'), path = require('node:path');
const dest = 'mobile/.east-legon-fixture';
fs.mkdirSync(dest,{recursive:true});
function source(ref,file) { return cp.execFileSync('git',['show',ref+':mobile/'+file],{encoding:'utf8'}); }
const askRef=process.env.ASK_REF, homeRef=process.env.HOME_REF;
const aliases = new Set(['expo-router','@/lib/ask-quota','@/components/AICharacterExperience',
  '@/hooks/useAICharacter','@/components/Screen','@/hooks/useProtectedResource','@/lib/media-session','@/lib/neighborhood-assistant']);
const ask = source(askRef,'app/ask.tsx').replace(/from '([^']+)'/g,(whole,mod) => {
  if(aliases.has(mod)) return "from './adapters'";
  return mod==='@/components/AskProviderMatch' ? "from './MeasuredMatch'" : whole;
});
fs.writeFileSync(dest+'/Ask.tsx',ask);
fs.writeFileSync(dest+'/Match.tsx',source(askRef,'src/components/AskProviderMatch.tsx'));
fs.writeFileSync(dest+'/home-today.ts',source(homeRef,'src/lib/home-today.ts'));
fs.writeFileSync(dest+'/Today.tsx',source(homeRef,'src/components/HomeToday.tsx')
  .replace("from '@/lib/home-today'","from './home-today'").replace("from '@/components/WebSafeLink'","from './adapters'").replace("from '@/hooks/useEventClock'","from './adapters'"));
for(const f of ['adapters.tsx','MeasuredMatch.tsx','App.tsx']) fs.copyFileSync(path.join('scripts/east-legon-native',f),path.join(dest,f));
const pkg=JSON.parse(fs.readFileSync('mobile/package.json'));pkg.main='.east-legon-fixture/App.tsx';fs.writeFileSync('mobile/package.json',JSON.stringify(pkg));
