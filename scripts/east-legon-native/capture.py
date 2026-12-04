"""Exercise actual app components using only the local fictional data adapter."""
import json, os, pathlib, re, subprocess, time, xml.etree.ElementTree as ET
out=pathlib.Path(os.environ['RUNNER_TEMP'])/'east-legon-native'
out.mkdir(exist_ok=True)
def adb(*args): return subprocess.check_output(['adb',*args], timeout=25)
def nodes():
    try:
        adb('shell','uiautomator','dump','/sdcard/qa.xml')
        return ET.fromstring(adb('shell','cat','/sdcard/qa.xml')).findall('.//node')
    except Exception: return []
def wait(label,seconds=40):
    deadline=time.monotonic()+seconds
    while time.monotonic()<deadline:
        for item in nodes():
            if label in (item.get('text'), item.get('content-desc')): return item
        time.sleep(.4)
    raise RuntimeError('Did not see '+label)
def tap(label):
    item=wait(label)
    x,y,a,b=map(int,re.findall(r'\d+',item.get('bounds')))
    adb('shell','input','tap',str((x+a)//2),str((y+b)//2))
def scenario(mode,seq=0):
    tap('QA '+mode)
    try: wait('QA running '+mode,6)
    except RuntimeError:
        tap('QA '+mode)
        try: wait('QA running '+mode,6)
        except RuntimeError:
            adb('shell','am','start','-W','-a','android.intent.action.VIEW','-d','exp://127.0.0.1:8081/--/'+mode+'?iteration='+str(seq),'host.exp.exponent')
            wait('QA running '+mode,25)
def screenshot(name): (out/name).write_bytes(adb('exec-out','screencap','-p'))
def start():
    adb('reverse','tcp:8081','tcp:8081')
    adb('shell','am','start','-W','-a','android.intent.action.VIEW','-d','exp://127.0.0.1:8081','host.exp.exponent')
    deadline=time.monotonic()+150
    last_open=time.monotonic()
    while time.monotonic()<deadline:
        ns=nodes()
        launcher=any(n.get('package','').startswith('com.google.android.apps.nexuslauncher') for n in ns)
        if launcher and time.monotonic()-last_open>8:
            adb('shell','am','start','-W','-a','android.intent.action.VIEW','-d','exp://127.0.0.1:8081','host.exp.exponent')
            last_open=time.monotonic()
        if any(n.get('content-desc')=='QA Fast' for n in ns):
            time.sleep(2);return
        for item in ns:
            if item.get('text') in ['Continue','Got it','Dismiss','OK','Allow','Continue without an account']:
                x,y,a,b=map(int,re.findall(r'\d+',item.get('bounds')))
                adb('shell','input','tap',str((x+a)//2),str((y+b)//2))
        time.sleep(.5)
    raise RuntimeError('Expo fixture was not ready')
try:
    start()
    timings=[]
    for i,mode in enumerate(['Fast','Slow','Fast','Slow','Fast','Slow','Retry']):
        scenario(mode,i)
        if mode=='Retry': tap('Retry question')
        wait('View provider, Sample Pipe Service')
        labels=[n.get('text','') for n in nodes()]
        timings.extend((m.group(1),m.group(2)) for t in labels if (m:=re.search(r'QA_TIMING (Fast|Slow|Retry) (\d+)',t)))
        if mode=='Slow': screenshot('candidate-ask-slow.png')
    scenario('Today');wait('Today in your Neighborhood');screenshot('candidate-today.png')
    (out/'standard-results.json').write_text(json.dumps({'timings':timings,'retry':'passed','homeToday':'passed'},indent=2))
    print('Measured before configuration change:',timings,flush=True)
    adb('shell','settings','put','system','font_scale','1.6')
    time.sleep(4)
    start(); wait('Font 1.6');scenario('Today');wait('Today in your Neighborhood');screenshot('candidate-today-large-text.png')
    print('Native Ask transport-start to first layout of actionable provider card, milliseconds:', timings)
    assert sum(k=='Fast' for k,_ in timings)>=3 and sum(k=='Slow' for k,_ in timings)>=3
    (out/'results.json').write_text(json.dumps({'device':'Pixel 6 AVD, API 35, x86_64','environment':'Expo Go development mode, synthetic in-memory transport','timings':timings,'slowDelayMs':800,'retry':'passed','homeTodayFontScale':1.6},indent=2))
finally:
    (out/'app-runtime.log').write_bytes(adb('logcat','-d','-t','900','ReactNativeJS:V','AndroidRuntime:E','*:S'))
    screenshot('last-screen.png')
    (out/'last-screen.xml').write_bytes(adb('shell','cat','/sdcard/qa.xml'))
