export async function checkCloud(id, token, send=fetch) {
  if (!/^[a-f0-9]{32}$/i.test(id)) throw Error('Confira o Account ID de 32 caracteres.');
  if (!token || /\s/.test(token)) throw Error('Cole apenas o token, sem espaços ou prefixo Bearer.');
  async function call(path) {
    let res;
    try {
      res = await send('https://api.cloudflare.com/client/v4/'+path, {
        headers: {Authorization: 'Bearer '+token}, redirect:'error', signal:AbortSignal.timeout(15000)
      });
    } catch { throw Error('Falha de rede ao acessar a Cloudflare. Confira a conexão.'); }
    const data = await res.json().catch(()=>null);
    const code=data?.errors?.[0]?.code;
    const label='HTTP '+res.status+(Number.isInteger(code)?' · código '+code:'');
    if(res.status===429 || res.status>=500) throw Error(label+' · Tente novamente mais tarde.');
    return {label, status:res.status, result:res.ok && data?.success ? data.result : null};
  }
  const account=await call('accounts/'+id+'/workers/subdomain');
  if (!account.result) {
    if (account.status===403) {
      const scripts=await call('accounts/'+id+'/workers/scripts');
      if(Array.isArray(scripts.result)){
        return 'scripts-only';
      }
    }
    if ([400,401,403,404].includes(account.status)) {
      const user=await call('user/tokens/verify');
      if (user.result?.status==='active') {
        throw Error(account.label+' · Token de usuário ativo. Confira o Account ID, o escopo Workers Scripts → Edit na mesma conta e se workers.dev está habilitado.');
      }
      throw Error(account.label+' · Verificação do token de usuário falhou ('+user.label+'). Confira a cópia, validade e restrições de IP.');
    }
    throw Error(account.label+' · Resposta inesperada da Cloudflare.');
  }
  const host=account.result.subdomain;
  if(typeof host!=='string'||!/^[a-z0-9-]{1,63}$/i.test(host)) throw Error('Subdomínio workers.dev ausente ou inválido.');
  if(host!=='eliseeo') throw Error('A conta usa '+host+'.workers.dev. O APK espera eliseeo.workers.dev. Publicação interrompida.');
  return 'Conta confirmada · eliseeo.workers.dev';
}
