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
  if (!q || !env.TAVILY_API_KEY) return [];
  try {
    const response = await fetcher('https://api.tavily.com/search', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify({
        api_key: env.TAVILY_API_KEY,
        query: q,
        search_depth: 'basic',
        max_results: 6,
        include_answer: false,
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) return [];
    const data = await response.json();
    return normalize(data.results);
  } catch {
    return [];
  }
}
