"""Run independent scenarios against the isolated app and capture the real Android UI."""
import re, subprocess as sp, time, traceback
import xml.etree.ElementTree as ET
from pathlib import Path
out=Path('smoke-results')
def adb(*args):
    return sp.check_output(['adb',*args],timeout=24)
def snap(label):
    time.sleep(1.5)
    print('Inspecting',label,flush=True)
    data=adb('exec-out','screencap','-p')
    if len(data)<512:raise RuntimeError('Empty screen')
    (out/(label+'.png')).write_bytes(data)
def ui():
    adb('shell','uiautomator','dump','/sdcard/plums-ui.xml')
    return ET.fromstring(adb('exec-out','cat','/sdcard/plums-ui.xml'))
def node(text):
    for i in range(3):
        try:
            doc=ui()
            for n in doc.iter('node'):
                if n.get('package')!='com.eliseo.app':continue
                if any(text.lower() in n.get(attr,'').lower() for attr in ('text','content-desc','class')):
                    return n
        except Exception as exc:
            print(exc)
        time.sleep(1)
    raise RuntimeError('UI did not show '+text)
def tap(text):
    n=node(text)
    a,b,c,d=map(int,re.findall(r'\d+',n.get('bounds')))
    adb('shell','input','tap',str((a+c)//2),str((b+d)//2))
    time.sleep(0.85)
def back():
    adb('shell','input','keyevent','4')
    time.sleep(0.8)
def restart():
    adb('shell','am','force-stop','com.eliseo.app')
    adb('shell','am','start','-W','-n','com.eliseo.app/.MainActivity')
    time.sleep(3)
def home():
    node('andre.silva')
    snap('01-inicio')
    tap('Comunidades')
    snap('02-comunidades')
    node('Clube de leitura')
def messages():
    tap('Mensagens')
    snap('03-mensagens')
    tap('andre.silva')
    snap('04-chat')
    node('Mensagem direta')
    tap('andre.silva')
    snap('05-social')
    node('Biologia')
    back()
    back()
def profile():
    tap('Perfil')
    snap('06-perfil')
    tap('Editar perfil')
    snap('07-editar')
    back()
def compose():
    tap('Criar')
    snap('08-criar')
    tap('android.widget.EditText')
    time.sleep(1)
    adb('shell','input','text','Veja%seste%sartigo.%sdoi:10.1038/nature12373')
    time.sleep(1)
    if b'mInputShown=true' in adb('shell','dumpsys','input_method'):
        back()
    snap('09-rascunho')
    tap('Prévia')
    snap('10-previa')
    node('Editar')
    tap('Publicar')
    snap('11-publicado')
    node('Veja este artigo')
def appearance():
    tap('Perfil')
    tap('Conta')
    snap('12-conta')
    tap('Aparência')
    snap('13-aparencia')
    tap('Escuro')
    back()
    back()
    tap('Início')
    snap('14-escuro')
    node('andre.silva')
adb('shell','settings','put','secure','show_ime_with_hard_keyboard','0')
time.sleep(6)
failures=[]
for scenario in [home,messages,profile,compose,appearance]:
    try:
        scenario()
    except Exception:
        traceback.print_exc()
        failures.append(scenario.__name__)
        snap('failure-'+scenario.__name__)
        restart()
if failures:
    raise RuntimeError('Review these flows: '+', '.join(failures))
