"""Exercise an offline fixture app, saving screenshots only. Never use real accounts."""
import os, re, subprocess as sp, time
import xml.etree.ElementTree as ET
from pathlib import Path
out=Path('smoke-results')
def adb(*args):
    return sp.check_output(['adb',*args],timeout=20)
def snap(label):
    time.sleep(1.2)
    (out/(label+'.png')).write_bytes(adb('exec-out','screencap','-p'))
def ui():
    adb('shell','uiautomator','dump','/sdcard/plums-ui.xml')
    return ET.fromstring(adb('exec-out','cat','/sdcard/plums-ui.xml'))
def node(text):
    for i in range(4):
        try:
            doc=ui()
            for n in doc.iter('node'):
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
    time.sleep(0.6)
def back():
    adb('shell','input','keyevent','4')
    time.sleep(0.6)
adb('shell','settings','put','secure','show_ime_with_hard_keyboard','0')
time.sleep(3)
snap('01-inicio')
node('andre.silva')
tap('Comunidades')
snap('02-comunidades')
node('Clube de leitura')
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
tap('Perfil')
snap('06-perfil')
tap('Editar perfil')
snap('07-editar')
back()
tap('Criar')
snap('08-criar')
tap('android.widget.EditText')
adb('shell','input','text','Veja%seste%sartigo.%sdoi:10.1038/nature12373')
if b'mInputShown=true' in adb('shell','dumpsys','input_method'):
    back()
time.sleep(1)
snap('09-rascunho')
tap('Prévia')
snap('10-previa')
node('Editar')
tap('Publicar')
snap('11-publicado')
node('Veja este artigo')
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
