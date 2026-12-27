export function merge(original, block) {
  const head = /^\s*match\s+\/databases\/\{(\w+)\}\/documents\s*\{/gm;
  const matches = [...original.matchAll(head)];
  if (matches.length !== 1) throw Error('Estrutura de regras desconhecida. Nada alterado.');
  const [match] = matches;
  const patch = block.trim().replaceAll('$(database)', () => '$(' + match[1] + ')');
  const start = original.indexOf('// PLUMS44-BEGIN'),
    end = original.indexOf('// PLUMS44-END');
  if (start >= 0 || end >= 0) {
    if (
      start < 0 ||
      end < start ||
      start !== original.lastIndexOf('// PLUMS44-BEGIN') ||
      end !== original.lastIndexOf('// PLUMS44-END')
    )
      throw Error('Bloco incompleto');
    return original.slice(0, start) + patch + original.slice(end + '// PLUMS44-END'.length);
  }
  const pos = match.index + match[0].length;
  return original.slice(0, pos) + '\n' + patch + '\n' + original.slice(pos);
}
