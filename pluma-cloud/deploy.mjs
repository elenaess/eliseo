import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync, rmSync} from 'node:fs';
import {setTimeout as pause} from 'node:timers/promises';
import {checkCloud} from './check-cloud.mjs';

const id = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const nonce = randomUUID();
const origin = 'https://pluma-plums.eliseeo.workers.dev';

async function deploy(){
  const mode = process.argv[2] === '--device' ? 'Login pelo navegador' : await checkCloud(id,token);
  const fallback = mode === 'scripts-only';
  if(fallback) {
    console.log('Scripts acessíveis. Consulta geral bloqueada. Verifique o endereço em Workers & Pages.');
    if(process.env.PLUMA_CONFIRMED_HOST !== 'eliseeo.workers.dev') {
      throw Error('Confirme que a conta usa eliseeo.workers.dev antes de publicar.');
    }
  } else console.log(mode);
  const config = '.pluma-'+nonce+'.toml';
  const original = readFileSync('wrangler.toml','utf8');
  const content = fallback ? original.replace('workers_dev = true','workers_dev = false') : original;
  try {
    writeFileSync(config,content,{flag:'wx',mode:0o600});
    const result = spawnSync('wrangler',['deploy','--config',config,'--var','PLUMA_DEPLOY_ID:'+nonce],{stdio:'inherit'});
    if(result.status!==0) throw Error('Falha na publicação. Confira a saída do Wrangler e Workers Scripts → Edit.');
  } finally { rmSync(config,{force:true}); }
  if(fallback){
    const res = await fetch('https://api.cloudflare.com/client/v4/accounts/'+id+'/workers/scripts/pluma-plums/subdomain',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({enabled:true,previews_enabled:false})
    });
    const data = await res.json().catch(()=>null);
    if(!res.ok || !data?.success || !data.result?.enabled)
      throw Error('Falha ao ativar workers.dev · HTTP '+res.status+' · código '+(data?.errors?.[0]?.code??'desconhecido'));
  }
  for(let i=0;i<15;i++){
    const res = await fetch(origin+'/.well-known/pluma-deploy',{redirect:'error',signal:AbortSignal.timeout(5000)}).catch(()=>null);
    if(res?.ok && await res.text() === nonce){
      console.log('Versão publicada confirmada em '+origin);
      return;
    }
    await pause(3000);
  }
  throw Error('O endereço do APK não confirmou esta versão. Nenhuma chave de IA foi enviada.');
}
deploy().catch(error=>{console.error(error.message);process.exitCode=1});
