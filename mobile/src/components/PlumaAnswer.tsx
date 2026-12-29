import React from 'react';
import {Text, View, Linking, Alert} from 'react-native';
import {WebView} from 'react-native-webview';
import {usePlums} from './Plums';

function escapeHtml(value:string){
  return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function MathBlock({tex}:{tex:string}){
  const p=usePlums(),[height,setHeight]=React.useState(76);
  const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><style>' +
    'html,body{margin:0;padding:0;background:transparent;color:' + p.text + ';font-family:Google Sans,Arial,sans-serif;overflow:hidden}' +
    '#math{padding:7px 2px;text-align:center;font-size:19px;overflow-wrap:anywhere}' +
    '</style><script>window.MathJax={tex:{inlineMath:[["$","$"]],displayMath:[["$$","$$"]],processEscapes:true}};</script>' +
    '<script defer src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js"></script></head><body>' +
    '<div id="math">$$' + escapeHtml(tex) + '$$</div>' +
    '<script>setTimeout(()=>window.ReactNativeWebView.postMessage(String(document.documentElement.scrollHeight)),900)</script></body></html>';
  return <WebView originWhitelist={['*']} source={{html}} javaScriptEnabled scrollEnabled={false}
    onMessage={e=>{const n=Number(e.nativeEvent.data);if(Number.isFinite(n))setHeight(Math.max(52,Math.min(420,n+4)))}}
    style={{height,backgroundColor:'transparent'}}/>;
}
function inline(text:string,accent:string){
  return text.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|\x60[^\x60\n]+\x60|\*[^*\n]+\*|_[^_\n]+_|~~[^~\n]+~~|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g).map((s,i)=>{
    if(i%2===0)return s;
    const link=s.match(/^\[(.+)\]\((https?:\/\/.+)\)$/);
    if(link)return <Text key={i} accessibilityRole="link" style={{color:accent,textDecorationLine:'underline'}}
      onPress={()=>Linking.openURL(link[2]).catch(()=>Alert.alert('Não foi possível abrir o link.'))}>{link[1]}</Text>;
    const code=s.startsWith('\x60'),bold=/^(\*\*|__)/.test(s),strike=s.startsWith('~~'),cut=bold||strike?2:1;
    return <Text key={i} style={code?{fontFamily:'monospace',color:accent,backgroundColor:'#77777722'}:
      bold?{fontFamily:'GoogleSans',fontWeight:'700'}:strike?{textDecorationLine:'line-through'}:{fontStyle:'italic'}}>{s.slice(cut,-cut)}</Text>;
  });
}
export const PlumaAnswer=React.memo(function PlumaAnswer({text}:{text:string}){
  const p=usePlums();
  const renderParagraph=(value:string,key:string)=>{
    const parts=value.split(/(\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g);
    return <View key={key} style={{gap:5}}>
      {parts.map((part,i)=>{
        if((part.startsWith('\\[')&&part.endsWith('\\]'))||(part.startsWith('$')&&part.endsWith('$'))||(part.startsWith('\\(')&&part.endsWith('\\)')))
          return <MathBlock key={i} tex={part.slice(2,-2)}/>;
        if(part.startsWith('
        if(!part.trim())return null;
        return <Text key={i} selectable style={{fontFamily:'GoogleSans',fontSize:16,lineHeight:24,color:p.text}}>
          {inline(part.replace(/^(#{1,6}\s+|> )/,'').replace(/^\s*[-*+]\s+/,'•  '),p.accent)}
        </Text>;
      })}
    </View>;
  };
  return <View style={{gap:8}}>
    {text.split(/\x60{3}/).map((block,n)=>{
      if(n%2){
        const lines=block.replace(/^\r?\n/,'').split(/\r?\n/),language=/^[\w+#.-]+$/.test(lines[0]?.trim()||'')?lines.shift()!.trim():'';
        return <View key={n} style={{backgroundColor:p.panel,borderWidth:1,borderColor:p.border,borderRadius:14,overflow:'hidden'}}>
          {!!language&&<Text style={{fontSize:11,fontWeight:'700',letterSpacing:.5,color:p.muted,paddingHorizontal:13,paddingTop:10}}>{language.toUpperCase()}</Text>}
          <Text selectable style={{color:p.text,padding:14,paddingTop:language?7:14,fontFamily:'monospace',fontSize:14,lineHeight:21}}>{lines.join('\n').trimEnd()}</Text>
        </View>;
      }
      return block.trim().split(/\r?\n/).map((line,i)=>line.trim()?renderParagraph(line,String(n)+'-'+i):<View key={String(n)+'-'+i} style={{height:2}}/>);
    })}
  </View>;
});
)&&part.endsWith('
        if(!part.trim())return null;
        return <Text key={i} selectable style={{fontFamily:'GoogleSans',fontSize:16,lineHeight:24,color:p.text}}>
          {inline(part.replace(/^(#{1,6}\s+|> )/,'').replace(/^\s*[-*+]\s+/,'•  '),p.accent)}
        </Text>;
      })}
    </View>;
  };
  return <View style={{gap:8}}>
    {text.split(/\x60{3}/).map((block,n)=>{
      if(n%2){
        const lines=block.replace(/^\r?\n/,'').split(/\r?\n/),language=/^[\w+#.-]+$/.test(lines[0]?.trim()||'')?lines.shift()!.trim():'';
        return <View key={n} style={{backgroundColor:p.panel,borderWidth:1,borderColor:p.border,borderRadius:14,overflow:'hidden'}}>
          {!!language&&<Text style={{fontSize:11,fontWeight:'700',letterSpacing:.5,color:p.muted,paddingHorizontal:13,paddingTop:10}}>{language.toUpperCase()}</Text>}
          <Text selectable style={{color:p.text,padding:14,paddingTop:language?7:14,fontFamily:'monospace',fontSize:14,lineHeight:21}}>{lines.join('\n').trimEnd()}</Text>
        </View>;
      }
      return block.trim().split(/\r?\n/).map((line,i)=>line.trim()?renderParagraph(line,String(n)+'-'+i):<View key={String(n)+'-'+i} style={{height:2}}/>);
    })}
  </View>;
});
))return <MathBlock key={i} tex={part.slice(1,-1)}/>;
        if(!part.trim())return null;
        return <Text key={i} selectable style={{fontFamily:'GoogleSans',fontSize:16,lineHeight:24,color:p.text}}>
          {inline(part.replace(/^(#{1,6}\s+|> )/,'').replace(/^\s*[-*+]\s+/,'•  '),p.accent)}
        </Text>;
      })}
    </View>;
  };
  return <View style={{gap:8}}>
    {text.split(/\x60{3}/).map((block,n)=>{
      if(n%2){
        const lines=block.replace(/^\r?\n/,'').split(/\r?\n/),language=/^[\w+#.-]+$/.test(lines[0]?.trim()||'')?lines.shift()!.trim():'';
        return <View key={n} style={{backgroundColor:p.panel,borderWidth:1,borderColor:p.border,borderRadius:14,overflow:'hidden'}}>
          {!!language&&<Text style={{fontSize:11,fontWeight:'700',letterSpacing:.5,color:p.muted,paddingHorizontal:13,paddingTop:10}}>{language.toUpperCase()}</Text>}
          <Text selectable style={{color:p.text,padding:14,paddingTop:language?7:14,fontFamily:'monospace',fontSize:14,lineHeight:21}}>{lines.join('\n').trimEnd()}</Text>
        </View>;
      }
      return block.trim().split(/\r?\n/).map((line,i)=>line.trim()?renderParagraph(line,String(n)+'-'+i):<View key={String(n)+'-'+i} style={{height:2}}/>);
    })}
  </View>;
});
