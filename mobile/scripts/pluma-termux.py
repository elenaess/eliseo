"""Run inside Termux. Import the temporary file using the Android document picker."""
import argparse
import getpass
import json
import os
from pathlib import Path
import re
import sys

if not sys.stdin.isatty():
    sys.exit('Execute em um terminal interativo.')
parser = argparse.ArgumentParser()
parser.add_argument('--mostrar', action='store_true', help='Exibe as chaves durante a digitação.')
visible = parser.parse_args().mostrar
if visible:
    print('As chaves ficarão visíveis na tela e na rolagem do terminal.')
read_key = input if visible else getpass.getpass
path = Path.home() / 'pluma.json'
keys = {}
for name in ('Groq','Gemini','Mistral'):
    key = read_key(name+' (Enter para pular): ').strip()
    if key:
        if not re.fullmatch(r'[-A-Za-z0-9_.]{12,512}',key):
            sys.exit('Formato inválido para '+name)
        keys[name] = key
if not keys:
    sys.exit('Nenhuma chave fornecida.')
os.umask(0o077)
with path.open('x',encoding='utf8') as out:
    json.dump(keys,out)
try:
    input('Pluma → Configurar Pluma → Importar do Termux → Termux → pluma.json. Salve no app e volte aqui. Enter apaga o arquivo. ')
finally:
    path.unlink(missing_ok=True)
