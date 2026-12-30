#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
configure_optional_secret() {
  local name="$1" label="$2" secrets="$3" value
  if grep -qw "$name" <<< "$secrets"; then
    if [[ "$name" != "TAVILY_API_KEY" ]]; then
      echo "$label já está configurado."
      return
    fi
    read -rp "$label já está configurado. Deseja substituir? [s/N]: " replace
    [[ "$replace" =~ ^[sS]$ ]] || { echo "Mantendo a chave Tavily atual."; return; }
  fi
  if [[ "$name" == "TAVILY_API_KEY" ]]; then
    read -rp "Cole a nova chave $label (o texto ficará visível): " value
  else
    read -rsp "Chave $label (Enter para pular): " value; echo
  fi
  if [[ -z "$value" ]]; then
    echo "$label não configurado; o preset correspondente ficará indisponível."
    return
  fi
  [[ "$value" =~ ^[^[:space:]]{8,}$ ]] || { echo "Chave inválida."; unset value; exit 1; }
  printf '%s' "$value" | wrangler secret put "$name"
  unset value
}
if ! command -v node >/dev/null || ! node -e 'process.exit(+process.versions.node.split(".")[0]>=22?0:1)'; then
 echo "Instale o Node 22 ou 24 no Debian."
 exit 1
fi
npm install --no-fund --no-audit
export PATH="$PWD/node_modules/.bin:$PATH"
node --test test.mjs
if [[ ${1:-} == --prepare ]]; then
 echo "Ambiente Debian preparado; dependências instaladas e testes concluídos. Nenhum login ou deploy foi executado."
 exit 0
fi
if [[ ${1:-} != --cloud-only && ${1:-} != --device && ${1:-} != --refresh ]]; then
 firebase login --no-localhost
 node publish.cjs
fi
if [[ ${1:-} == --rules-only ]]; then exit 0; fi
if [[ ${1:-} == --device || ${1:-} == --refresh || ${1:-} == --cloud-only ]]; then
  unset CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CLOUDFLARE_EMAIL CF_API_TOKEN CF_API_KEY CF_EMAIL
  if [[ ${1:-} == --refresh && -n ${CLOUDFLARE_ACCOUNT_ID:-} ]]; then
    echo "Atualizando somente o Worker da Pluma."
  fi
else
  read -rp 'ID da conta Cloudflare (eliseeo.workers.dev): ' CLOUDFLARE_ACCOUNT_ID
  [[ "$CLOUDFLARE_ACCOUNT_ID" =~ ^[a-fA-F0-9]{32}$ ]] || { echo "ID inválido"; exit 1; }
  export CLOUDFLARE_ACCOUNT_ID
fi
if [[ ${1:-} == --device || ${1:-} == --refresh || ${1:-} == --cloud-only ]]; then
  if [[ ${1:-} == --refresh ]]; then
    if ! wrangler whoami > /dev/null 2>&1; then
      wrangler login --device --browser=false
    fi
    echo "Atualizando a configuração do Kado (modelo principal)."
    read -rp 'Endpoint HTTPS OpenAI-compatible [https://api.kado.so/v1]: ' KADO_API_URL
    KADO_API_URL="${KADO_API_URL:-https://api.kado.so/v1}"
    read -rp 'ID do modelo Kado [kado]: ' KADO_MODEL
    KADO_MODEL="${KADO_MODEL:-kado}"
    node -e 'const u=new URL(process.argv[1]);process.exit(u.protocol==="https:"?0:1)' "$KADO_API_URL" || { echo 'A URL precisa ser HTTPS.'; exit 1; }
    read -rsp 'Chave da API Kado (oculta): ' KADO_API_KEY; echo
    [[ "$KADO_API_KEY" =~ ^[^[:space:]]{8,}$ ]] || { echo 'Chave inválida'; exit 1; }
    for name in KADO_API_KEY KADO_API_URL KADO_MODEL; do
      printf '%s' "${!name}" | wrangler secret put "$name"
    done
    unset KADO_API_KEY KADO_API_URL KADO_MODEL
    secrets=$(wrangler secret list)
    configure_optional_secret GEMINI_API_KEY "Gemini (Rápido, análise e criação de imagens)" "$secrets"
    secrets=$(wrangler secret list)
    configure_optional_secret GROQ_API_KEY "serviço de apoio do Alto" "$secrets"
    secrets=$(wrangler secret list)
    configure_optional_secret TAVILY_API_KEY "Tavily Search (pesquisa web)" "$secrets"
    unset secrets
  elif [[ ${1:-} == --cloud-only ]]; then
    echo "Abrindo autenticação da Cloudflare no navegador..."
    wrangler login
    wrangler whoami > /dev/null
  else
    wrangler login --device --browser=false
    wrangler whoami > /dev/null
  fi
  node deploy.mjs --device
  if [[ ${1:-} == --refresh ]]; then
    echo 'Segredos do Kado atualizados e Worker publicado. Teste Kado no Plums.'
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
KADO_API_URL="${KADO_API_URL:-https://api.kado.so/v1}"
KADO_MODEL="${KADO_MODEL:-kado}"
node -e 'const u=new URL(process.argv[1]);process.exit(u.protocol==="https:"?0:1)' "$KADO_API_URL" || { echo 'A URL precisa ser HTTPS.'; exit 1; }
printf 'Kado configurado: %s · modelo %s\\n' "$KADO_API_URL" "$KADO_MODEL"
read -rsp 'Chave da API Kado (oculta): ' KADO_API_KEY; echo
[[ "$KADO_API_KEY" =~ ^[^[:space:]]{8,}$ ]] || { echo 'Chave inválida'; exit 1; }
for name in KADO_API_KEY KADO_API_URL KADO_MODEL; do
  printf '%s' "${!name}" | wrangler secret put "$name"
done
unset KADO_API_KEY KADO_API_URL KADO_MODEL CLOUDFLARE_API_TOKEN
secrets=$(wrangler secret list)
configure_optional_secret GEMINI_API_KEY "Gemini (Rápido, análise e criação de imagens)" "$secrets"
secrets=$(wrangler secret list)
configure_optional_secret GROQ_API_KEY "GPT/Groq (apoio do Alto)" "$secrets"
unset secrets
node --input-type=module <<'JS'
for(let i=0;i<8;i++){
 const r=await fetch('https://pluma-plums.eliseeo.workers.dev/chat',{method:'POST'}).catch(()=>null);
 if(r?.status===401){console.log('Worker online. Acesso sem login recusado. Teste os modelos no app.');process.exit(0)}
 await new Promise(r=>setTimeout(r,3000));
}
throw Error('Não foi possível confirmar a proteção do Worker.');
JS
