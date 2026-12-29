import React from 'react';
import {Text, View, Linking, Alert} from 'react-native';
import {WebView} from 'react-native-webview';
import {usePlums} from './Plums';

function escapeHtml(value:string){
  return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function MathBlock({tex,display=true}:{tex:string;display?:boolean}){
  const p=usePlums(),[height,setHeight]=React.useState(display?76:38);
  const delimiter=display?'$$':'\\(';
  const closing=display?'$$':'\\)';
  const html='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><style>'+
    'html,body{margin:0;padding:0;background:transparent;color:'+p.text+';font-family:Arial,sans-serif;overflow:hidden}'+
    '#math{padding:7px 2px;text-align:'+(display?'center':'left')+';font-size:19px;overflow-wrap:anywhere}'+
    '</style>'+
    '<script>window.MathJax={startup:{typeset:false},tex:{inlineMath:[["\\\\(","\\\\)"]],displayMath:[["$$","$$"],["\\\\[","\\\\]"]],processEscapes:true},options:{skipHtmlTags:["script","noscript","style","textarea","pre","code"]}};</script>'+
    '<script defer src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js"></script>'+
    '<script>window.addEventListener("load",function(){var tries=0;function render(){if(window.MathJax&&window.MathJax.startup&&window.MathJax.startup.promise){window.MathJax.startup.promise.then(function(){return window.MathJax.typesetPromise();}).then(function(){requestAnimationFrame(function(){window.ReactNativeWebView.postMessage(String(Math.max(document.body.scrollHeight,document.documentElement.scrollHeight)));});}).catch(function(){window.ReactNativeWebView.postMessage("MATH_ERROR");});}else if(tries++<80){setTimeout(render,100);}else{window.ReactNativeWebView.postMessage("MATH_TIMEOUT");}}render();});</script>'+
    '</head><body><div id="math">'+delimiter+escapeHtml(tex)+closing+'</div></body></html>';
  return <WebView originWhitelist={['*']} source={{html}} javaScriptEnabled domStorageEnabled scrollEnabled={false}
    onMessage={e=>{const n=Number(e.nativeEvent.data);if(Number.isFinite(n))setHeight(Math.max(36,Math.min(520,n+8)));else if(e.nativeEvent.data==='MATH_ERROR'||e.nativeEvent.data==='MATH_TIMEOUT')setHeight(display?76:38)}}
    style={{height,backgroundColor:'transparent'}}/>;
}
function MathParagraph({value,color}:{value:string;color:string}){
  const [height,setHeight]=React.useState(34);
  const pieces=value.split(/(\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g);
  const content=pieces.map((part)=>{
    if(part.startsWith('\\[')&&part.endsWith('\\]'))return '<div class="display-math">\\['+escapeHtml(part.slice(2,-2))+'\\]</div>';
    if(part.startsWith('$$')&&part.endsWith('$$'))return '<div class="display-math">\\['+escapeHtml(part.slice(2,-2))+'\\]</div>';
    if(part.startsWith('\\(')&&part.endsWith('\\)'))return '\\('+escapeHtml(part.slice(2,-2))+'\\)';
    if(part.startsWith('$')&&part.endsWith('$'))return '\\('+escapeHtml(part.slice(1,-1))+'\\)';
    return escapeHtml(part).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>');
  }).join('');
  const html='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+
    'html,body{margin:0;padding:0;background:transparent;color:'+color+';font-family:Arial,sans-serif}'+
    '#content{font-size:16px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left}'+
    '.display-math{display:block;text-align:center;margin:8px 0;white-space:normal}'+
    '</style><script>window.MathJax={startup:{typeset:false},tex:{inlineMath:[["\\\\(","\\\\)"]],displayMath:[["\\\\[","\\\\]"]],processEscapes:true},options:{skipHtmlTags:["script","noscript","style","textarea","pre","code"]}};</script>'+
    '<script defer src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js"></script>'+
    '<script>window.addEventListener("load",function(){var n=0;function go(){if(window.MathJax&&window.MathJax.startup&&window.MathJax.startup.promise){window.MathJax.startup.promise.then(function(){return window.MathJax.typesetPromise();}).then(function(){requestAnimationFrame(function(){window.ReactNativeWebView.postMessage(String(Math.max(document.body.scrollHeight,document.documentElement.scrollHeight)));});}).catch(function(){window.ReactNativeWebView.postMessage("MATH_ERROR");});}else if(n++<80)setTimeout(go,100);else window.ReactNativeWebView.postMessage("MATH_TIMEOUT");}go();});</script>'+
    '</head><body><div id="content">'+content+'</div></body></html>';
  return <WebView originWhitelist={['*']} source={{html}} javaScriptEnabled domStorageEnabled scrollEnabled={false}
    onMessage={e=>{const n=Number(e.nativeEvent.data);if(Number.isFinite(n))setHeight(Math.max(30,Math.min(520,n+6)));else if(e.nativeEvent.data==='MATH_ERROR'||e.nativeEvent.data==='MATH_TIMEOUT')setHeight(60)}}
    style={{height,backgroundColor:'transparent'}}/>;
}
function inline(text:string,accent:string){
  return text.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|\x60[^\x60\n]+\x60|\*[^*\n]+\*|_[^_\n]+_|~~[^~\n]+~~|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g).map((s,i)=>{
    if(i%2===0)return s;
    const link=s.match(/^\[(.+)\]\((https?:\/\/.+)\)$/);
    if(link)return <Text key={i} accessibilityRole="link" style={{color:accent,textDecorationLine:'underline'}} onPress={()=>Linking.openURL(link[2]).catch(()=>Alert.alert('Não foi possível abrir o link.'))}>{link[1]}</Text>;
    const code=s.startsWith('\x60'),bold=/^(\*\*|__)/.test(s),strike=s.startsWith('~~'),cut=bold||strike?2:1;
    return <Text key={i} style={code?{fontFamily:'monospace',color:accent,backgroundColor:'#77777722'}:bold?{fontWeight:'700'}:strike?{textDecorationLine:'line-through'}:{fontStyle:'italic'}}>{s.slice(cut,-cut)}</Text>;
  });
}
export const PlumaAnswer=React.memo(function PlumaAnswer({text}:{text:string}){
  const p=usePlums();
  const renderParagraph=(value:string,key:string)=>{
    if(/\\\[|\\\(|\$\$|\$[^$\n]+\$/.test(value))return <MathParagraph key={key} value={value.replace(/^(#{1,6}\s+|> )/,'').replace(/^\s*[-*+]\s+/,'•  ')} color={p.text}/>;
    return <View key={key} style={{gap:5}}>
      <Text selectable style={{fontSize:16,lineHeight:24,color:p.text}}>
        {inline(value.replace(/^(#{1,6}\s+|> )/,'').replace(/^\s*[-*+]\s+/,'•  '),p.accent)}
      </Text>
    </View>;
  };
  return <View style={{gap:8}}>
    {text.split(/\x60{3}/).map((block,n)=>{
      if(n%2){
        const lines=block.replace(/^\r?\n/,'').split(/\r?\n/);
        const language=/^[\w+#.-]+$/.test(lines[0]?.trim()||'')?lines.shift()!.trim():'';
        return <View key={n} style={{backgroundColor:p.panel,borderWidth:1,borderColor:p.border,borderRadius:14,overflow:'hidden'}}>
          {!!language&&<Text style={{fontSize:11,fontWeight:'700',letterSpacing:.5,color:p.muted,paddingHorizontal:13,paddingTop:10}}>{language.toUpperCase()}</Text>}
          <Text selectable style={{color:p.text,padding:14,paddingTop:language?7:14,fontFamily:'monospace',fontSize:14,lineHeight:21}}>{lines.join('\n').trimEnd()}</Text>
        </View>;
      }
      return block.trim().split(/\r?\n(?:[ \t]*\r?\n)+/).map((paragraph,i)=>renderParagraph(paragraph,String(n)+'-'+i));
    })}
  </View>;
});
