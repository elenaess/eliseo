#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
if ! command -v node >/dev/null || ! node -e 'process.exit(+process.versions.node.split(".")[0]>=22?0:1)'; then
 echo "Instale o Node 22 ou 24 no Debian."
 exit 1
fi
npm install --no-fund --no-audit
export PATH="$PWD/node_modules/.bin:$PATH"
node --test test.mjs
if [[ ${1:-} != --cloud-only && ${1:-} != --device && ${1:-} != --refresh ]]; then
 firebase login --no-localhost
 node publish.cjs
fi
if [[ ${1:-} == --rules-only ]]; then exit 0; fi
if [[ ${1:-} == --refresh && -n ${CLOUDFLARE_ACCOUNT_ID:-} ]]; then
 echo "Atualizando somente o Worker da Pluma."
else
 read -rp 'ID da conta Cloudflare (eliseeo.workers.dev): ' CLOUDFLARE_ACCOUNT_ID
fi
[[ "$CLOUDFLARE_ACCOUNT_ID" =~ ^[a-fA-F0-9]{32}$ ]] || { echo "ID inválido"; exit 1; }
export CLOUDFLARE_ACCOUNT_ID
if [[ ${1:-} == --device || ${1:-} == --refresh ]]; then
  unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CLOUDFLARE_EMAIL CF_API_TOKEN CF_API_KEY CF_EMAIL
  if [[ ${1:-} == --refresh ]]; then
    if ! wrangler secret list > /dev/null 2>&1; then
      wrangler login --device --browser=false
    fi
    secrets=$(wrangler secret list)
    if ! grep -qw MISTRAL_API_KEY <<< "$secrets"; then
      echo 'MISTRAL_API_KEY ausente. Cadastre a chave apenas no prompt protegido do Wrangler.'
      wrangler secret put MISTRAL_API_KEY
    fi
    unset secrets
  else
    wrangler login --device --browser=false
  fi
  node deploy.mjs --device
  if [[ ${1:-} == --refresh ]]; then
    echo 'Agora teste o Mistral Large 4 no Plums.'
    exit 0
  fi
else
read -rsp 'Token Cloudflare (oculto, cole uma vez e pressione Enter): ' CLOUDFLARE_API_TOKEN; echo
echo "Token recebido (${#CLOUDFLARE_API_TOKEN} caracteres)."
export CLOUDFLARE_API_TOKEN
read -rp "Subdomínio da conta em Workers & Pages (ex. eliseeo.workers.dev): " PLUMA_CONFIRMED_HOST
export PLUMA_CONFIRMED_HOST
node deploy.mjs
fi
read -rp 'Mostrar as chaves enquanto cola? [s/N] ' visible
for name in GROQ_API_KEY GEMINI_API_KEY MISTRAL_API_KEY; do
 if [[ "$visible" == [sS] ]]; then read -rp "$name: " key; else read -rsp "$name: " key; echo; fi
 [[ "$key" =~ ^[^[:space:]]{8,}$ ]] || { echo 'Chave inválida';exit 1; }
 printf -v "$name" '%s' "$key"
done
unset key
printf '%s\n' "$GROQ_API_KEY" "$GEMINI_API_KEY" "$MISTRAL_API_KEY" | node -e 'const [GROQ_API_KEY,GEMINI_API_KEY,MISTRAL_API_KEY]=require("fs").readFileSync(0,"utf8").split("\n");process.stdout.write(JSON.stringify({GROQ_API_KEY,GEMINI_API_KEY,MISTRAL_API_KEY}))' | wrangler secret bulk
unset GROQ_API_KEY GEMINI_API_KEY MISTRAL_API_KEY CLOUDFLARE_API_TOKEN
node --input-type=module <<'JS'
for(let i=0;i<8;i++){
 const r=await fetch('https://pluma-plums.eliseeo.workers.dev/chat',{method:'POST'}).catch(()=>null);
 if(r?.status===401){console.log('Worker online. Acesso sem login recusado. Teste os modelos no app.');process.exit(0)}
 await new Promise(r=>setTimeout(r,3000));
}
throw Error('Não foi possível confirmar a proteção do Worker.');
JS
