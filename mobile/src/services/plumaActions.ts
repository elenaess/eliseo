import {addDoc, collection, serverTimestamp} from '@react-native-firebase/firestore';
import {auth, db, searchUsers} from './firebase';
import {createPost} from './feed';
import {buildChoicePost, buildEventPost} from '../recovered/v36/richFeed';

export type PlumaAction =
  | {type:'post'; text:string; mentions?:string[]}
  | {type:'poll'; question:string; options:string[]}
  | {type:'event'; title:string; description:string; startsAt:string; location:string};

export function extractPlumaAction(answer:string):{answer:string;action?:PlumaAction}{
  const match=answer.match(/\[\[PLUMS_ACTION\]\]([\s\S]*?)\[\[\/PLUMS_ACTION\]\]/);
  if(!match)return {answer};
  try{
    const value=JSON.parse(match[1]);
    let action:PlumaAction|undefined;
    if(value?.type==='post'&&typeof value.text==='string'&&value.text.trim()&&value.text.length<=500){
      const mentions=Array.isArray(value.mentions)?value.mentions.filter((x:unknown)=>typeof x==='string'&&/^[a-z0-9._]{3,32}$/i.test(x)).slice(0,8):[];
      action={type:'post',text:value.text.trim(),mentions};
    }else if(value?.type==='poll'&&typeof value.question==='string'&&value.question.trim()&&Array.isArray(value.options)&&value.options.length>=2&&value.options.length<=6&&value.options.every((x:unknown)=>typeof x==='string'&&x.trim()&&x.length<=120)){
      action={type:'poll',question:value.question.trim().slice(0,500),options:value.options.map((x:string)=>x.trim())};
    }else if(value?.type==='event'&&['title','description','startsAt','location'].every(k=>typeof value[k]==='string'&&value[k].trim())){
      action={type:'event',title:value.title.trim().slice(0,160),description:value.description.trim().slice(0,2000),startsAt:value.startsAt.trim().slice(0,120),location:value.location.trim().slice(0,300)};
    }
    if(!action)return {answer:answer.replace(match[0],'').trim()};
    return {answer:answer.replace(match[0],'').trim(),action};
  }catch{
    return {answer:answer.replace(match[0],'').trim()};
  }
}

export async function executePlumaAction(uid:string,action:PlumaAction){
  if(!uid||auth.currentUser?.uid!==uid)throw Error('Entre novamente na sua conta.');
  if(action.type==='post'){
    const handles=Array.from(new Set(action.mentions||[]));
    for(const handle of handles){
      const users=await searchUsers(handle,uid);
      if(!users.some(user=>user.username.toLowerCase()===handle.toLowerCase()))throw Error('Não encontrei @'+handle+'. Confira o username e tente novamente.');
    }
    const lower=action.text.toLowerCase();
    const missing=handles.filter(handle=>!lower.includes('@'+handle.toLowerCase()));
    const text=[action.text,...missing.map(handle=>'@'+handle)].join(' ').trim();
    await createPost(uid,text);
    return 'Publicação criada.';
  }
  if(action.type==='poll'){
    const options=action.options.map((text,index)=>({id:String(index+1),text}));
    await addDoc(collection(db,'posts'),buildChoicePost(uid,'poll',action.question,options,null,serverTimestamp()));
    return 'Enquete publicada.';
  }
  await addDoc(collection(db,'posts'),buildEventPost(uid,{title:action.title,description:action.description,startsAt:action.startsAt,location:action.location,organizer:''},serverTimestamp()));
  return 'Evento publicado.';
}
