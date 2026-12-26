// This script runs only in a new temporary checkout, never in the distributable job.
const fs=require('node:fs');
const path=require('node:path');
if(!process.env.RUNNER_TEMP||process.cwd()!==path.join(process.env.RUNNER_TEMP,'plums-ui'))throw Error('Use a disposable checkout');
const write=(name,body)=>fs.writeFileSync(name,body);
const service=(name,body)=>write('src/services/'+name+'.ts',body);
write('index.js',`
import 'react-native-gesture-handler';
import React from 'react';
import {AppRegistry} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {MainTabs} from './src/navigation/MainTabs';
import {ChatScreen} from './src/screens/ChatScreen';
import {PublicProfileScreen} from './src/screens/PublicProfileScreen';
import {AppearanceScreen} from './src/screens/AppearanceScreen';
import {AppAppearanceProvider,useAppAppearance} from './src/context/AppAppearanceContext';
const Stack=createNativeStackNavigator();
function Gallery(){
 const {palette,isWhite}=useAppAppearance();
 return <NavigationContainer><Stack.Navigator screenOptions={{headerShown:false,statusBarStyle:isWhite?'dark':'light',contentStyle:{backgroundColor:palette.bg}}}>
   <Stack.Screen name="Main" component={MainTabs}/>
   <Stack.Screen name="PublicProfile" component={PublicProfileScreen}/>
   <Stack.Screen name="Chat" component={ChatScreen}/>
   <Stack.Screen name="Appearance" component={AppearanceScreen}/>
 </Stack.Navigator></NavigationContainer>;
}
const UI=()=><GestureHandlerRootView style={{flex:1}}><SafeAreaProvider><AppAppearanceProvider><Gallery/></AppAppearanceProvider></SafeAreaProvider></GestureHandlerRootView>;
AppRegistry.registerComponent('EliseoMobile',()=>UI);
`);
const ctx='src/context/AppAppearanceContext.tsx';
const appearance=fs.readFileSync(ctx,'utf8');
write(ctx,appearance.slice(0,appearance.indexOf('export function AppAppearanceProvider'))+`
export function AppAppearanceProvider({children}){
 const [light,setLight]=useState(true);
 const palette=light?whitePalette:darkPalette;
 return <AppAppearanceContext.Provider value={{palette,backgroundColor:palette.bg,isWhite:light,loading:false,setBackground:async name=>setLight(name==='white')}}>{children}</AppAppearanceContext.Provider>;
}
export function useAppAppearance(){return useContext(AppAppearanceContext);}
`);
service('firebase',`
export const self={uid:'self',username:'luisaluz',bio:'Ciências sociais, livros marcados a lápis e café gelado.',course:'Ciências Sociais',institutionTag:'UFES'};
export const friend={uid:'friend',username:'andre.silva',bio:'Estudando ecologia urbana e fotografia.',course:'Biologia'};
export const auth={currentUser:self};
export const stamp=mins=>({toDate:()=>new Date(Date.now()-mins*60000),toMillis:()=>Date.now()-mins*60000});
export const getUserById=async id=>id==='self'?self:friend;
export const listenToUserProfile=(id,cb)=>{cb(id==='self'?self:friend);return ()=>{};};
export const listenToUserConversations=(id,cb)=>{cb([{id:'dm',otherUser:friend,lastMessage:'Te mando o artigo depois da aula!',lastMessageAt:stamp(5),unread:2}]);return ()=>{};};
export const listenToUserServers=(id,cb)=>{cb([{id:'s1',name:'Clube de leitura',members:['self','friend']},{id:'s2',name:'Grupo de pesquisa',members:['self']}]);return ()=>{};};
export const getOrCreateConversation=async ()=>'dm';
export const markConversationRead=async ()=>{};
export const searchUsers=async ()=>[friend];
`);
service('media',`
import {stamp} from './firebase';
const example=[
  {id:'a',authorId:'friend',text:'Terminei a primeira parte da pesquisa! Alguém quer discutir o artigo na quinta?\\nhttps://doi.org/10.1038/nature12373',createdAt:stamp(12)},
  {id:'b',authorId:'self',text:'Reunião do clube de leitura amanhã. Qual livro vocês querem ler em janeiro?',createdAt:stamp(33)},
  {id:'c',authorId:'friend',text:'Olha esse vídeo! https://youtu.be/aqz-KE-bpKQ',createdAt:stamp(74)}
];
export function listenToMediaPosts(cb,author){cb(example.filter(p=>!author||p.authorId===author));return ()=>{};}
export async function createPostWithMedia(authorId,text){example.unshift({id:'new',authorId,text,createdAt:stamp(0)});}
export function listenToMediaMessages(id,cb){
 cb(['E aí, tudo bem?','Tudo! Como foi a reunião do grupo?','A gente escolheu o tema do seminário.','Boa! Me manda o material?','Te mando o artigo depois da aula!'].map((text,i)=>({id:String(i),text,senderId:i%2?'self':'friend',createdAt:stamp(9-i)})));
 return ()=>{};
}
`);
service('feed',`
export const listenToPostLikes=(id,me,cb)=>{cb(id==='a'?8:3,id==='a');return ()=>{};};
export const listenToComments=(id,cb)=>{cb([]);return ()=>{};};
export const listenToRepostCount=(id,cb)=>{cb(1);return ()=>{};};
`);
service('calls','export const listenToDmCallPresence=(id,cb)=>{cb(null);return ()=>{};};');
service('push','export const unregisterPushForUser=async()=>{};');
service('music','export const isRecentMusicActivity=()=>false;');
service('pix','export const unused=true;');
service('storage','export const unused=true;');
service('preferences','export const unused=true;');
const links='src/services/postLinks.ts';
const model=fs.readFileSync(links,'utf8');
write(links,model.slice(0,model.indexOf('const cache='))+`
export async function linkMetadata(item){return item.kind==='doi'?{title:'Exemplo de artigo científico',byline:'Ana Luz, André Silva',publication:'Periódico de demonstração · 2026'}:{title:'Exemplo de vídeo'};}
`);
service('pix','export const listenToIncomingPixRequests=()=>()=>{}; export const listenToOutgoingPixRequests=()=>()=>{};');
service('notifications','export const unused=true;');
