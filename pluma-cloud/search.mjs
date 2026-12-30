const clean = (value, max = 500) => typeof value === 'string' ? value.trim().slice(0, max) : '';
function normalize(items) {
  return (Array.isArray(items) ? items : []).slice(0, 6).map((item) => ({
    title: clean(item.title || item.url, 180),
    url: clean(item.url, 1000),
    snippet: clean(item.content || item.description || item.snippet, 600),
  })).filter((item) => item.title && /^https:\/\//.test(item.url));
}
export async function searchWeb(query, env, fetcher = fetch) {
  const q = clean(query, 300);
  if (!q) return [];
  const failures = [];
  if (env.SEARXNG_URL) {
    try {
      const base = new URL(env.SEARXNG_URL);
      if (base.protocol !== 'https:') throw Error('SearXNG exige HTTPS.');
      base.pathname = base.pathname.replace(/\/$/, '') + '/search';
      base.search = new URLSearchParams({q, format:'json'}).toString();
      const response = await fetcher(base.toString(), {headers:{Accept:'application/json'},signal:AbortSignal.timeout(9000)});
      if (!response.ok) throw Error('SearXNG indisponível.');
      const data = await response.json();
      const results = normalize(data.results);
      if (results.length) return results;
      failures.push('SearXNG sem resultados');
    } catch { failures.push('SearXNG indisponível'); }
  }
  if (env.BRAVE_SEARCH_API_KEY) {
    try {
      const url = new URL('https://api.search.brave.com/res/v1/web/search');
      url.searchParams.set('q', q);
      url.searchParams.set('count', '6');
      const response = await fetcher(url, {headers:{Accept:'application/json','X-Subscription-Token':env.BRAVE_SEARCH_API_KEY},signal:AbortSignal.timeout(9000)});
      if (!response.ok) throw Error('Brave indisponível.');
      const data = await response.json();
      const results = normalize(data.web?.results);
      if (results.length) return results;
      failures.push('Brave sem resultados');
    } catch { failures.push('Brave indisponível'); }
  }
  if (env.EXA_API_KEY) {
    try {
      const response = await fetcher('https://api.exa.ai/search', {
        method:'POST',
        headers:{'Content-Type':'application/json','x-api-key':env.EXA_API_KEY},
        body:JSON.stringify({query:q,type:'auto',numResults:6,contents:{text:{maxCharacters:700}}}),
        signal:AbortSignal.timeout(9000),
      });
      if (!response.ok) throw Error('Exa indisponível.');
      const data = await response.json();
      const results = normalize(data.results?.map((item)=>({title:item.title,url:item.url,content:item.text})));
      if (results.length) return results;
    } catch { failures.push('Exa indisponível'); }
  }
  return [];
}
