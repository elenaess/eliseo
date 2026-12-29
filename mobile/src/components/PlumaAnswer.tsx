import React from 'react';
import {Text, View, Linking, Alert} from 'react-native';
import {usePlums} from './Plums';

function inline(text: string, accent: string) {
  return text
    .split(
      /(\*\*[^*\n]+\*\*|__[^_\n]+__|\x60[^\x60\n]+\x60|\*[^*\n]+\*|_[^_\n]+_|~~[^~\n]+~~|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g
    )
    .map((s, i) => {
      if (i % 2 === 0) return s;
      const link = s.match(/^\[(.+)\]\((https?:\/\/.+)\)$/);
      if (link)
        return (
          <Text
            key={i}
            accessibilityRole="link"
            style={{color: accent, textDecorationLine: 'underline'}}
            onPress={() =>
              Linking.openURL(link[2]).catch(() => Alert.alert('Não foi possível abrir o link.'))
            }
          >
            {link[1]}
          </Text>
        );
      const code = s.startsWith('\x60'),
        bold = /^(\*\*|__)/.test(s),
        strike = s.startsWith('~~'),
        cut = bold || strike ? 2 : 1;
      return (
        <Text
          key={i}
          style={
            code
              ? {fontFamily: 'monospace', color: accent}
              : bold
              ? {fontFamily: 'GoogleSans', fontWeight: '700'}
              : strike
              ? {textDecorationLine: 'line-through'}
              : {fontStyle: 'italic'}
          }
        >
          {s.slice(cut, -cut)}
        </Text>
      );
    });
}
export const PlumaAnswer = React.memo(function PlumaAnswer({text}: {text: string}) {
  const p = usePlums();
  return (
    <View style={{gap: 6}}>
      {text.split(/\x60{3}/).map((block, n) => {
        if (n % 2)
          return (
            <Text
              key={n}
              selectable
              style={{
                color: p.text,
                backgroundColor: p.panel,
                padding: 14,
                borderRadius: 14,
                fontFamily: 'monospace',
                fontSize: 14,
                lineHeight: 21,
              }}
            >
              {block.replace(/^[\w+#.-]*\r?\n/, '').trimEnd()}
            </Text>
          );
        return block
          .trim()
          .split(/\r?\n/)
          .map((line, i) => {
            const heading = /^#{1,6}\s+/.test(line),
              quote = /^> /.test(line);
            if (!line.trim()) return <View key={i} style={{height: 2}} />;
            return (
              <Text
                key={i}
                selectable
                style={{
                  fontFamily: heading ? 'GoogleSans' : 'GoogleSans',
                  fontSize: heading ? 19 : 16,
                  lineHeight: heading ? 27 : 24,
                  color: quote ? p.textSoft : p.text,
                  borderLeftWidth: quote ? 3 : 0,
                  borderLeftColor: p.accent,
                  paddingLeft: quote ? 10 : 0,
                }}
              >
                {inline(line.replace(/^(#{1,6}\s+|> )/, '').replace(/^\s*[-*+]\s+/, '•  '), p.accent)}
              </Text>
            );
          });
      })}
    </View>
  );
});
