import {createECDH,timingSafeEqual} from 'node:crypto';
export function readVapidConfig(env){
 const publicKey=env.PUSH_VAPID_PUBLIC_KEY?.trim(),privateKey=env.PUSH_VAPID_PRIVATE_KEY?.trim(),subject=env.PUSH_VAPID_SUBJECT?.trim();
 for(const [name,val] of Object.entries({PUSH_VAPID_PUBLIC_KEY:publicKey,PUSH_VAPID_PRIVATE_KEY:privateKey,PUSH_VAPID_SUBJECT:subject}))if(!val)throw new Error('Variável ausente na Vercel: '+name);
 if(!/^[A-Za-z0-9_-]{87}$/.test(publicKey)||Buffer.from(publicKey,'base64url')[0]!==4)throw new Error('PUSH_VAPID_PUBLIC_KEY inválida. Copie somente o valor da chave.');
 if(!/^[A-Za-z0-9_-]{43}$/.test(privateKey))throw new Error('PUSH_VAPID_PRIVATE_KEY inválida. Copie somente o valor da chave.');
 if(!/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(subject)&&!/^https:\/\/[^\s]+$/i.test(subject))throw new Error('PUSH_VAPID_SUBJECT inválido. Use mailto: seguido do e-mail administrativo.');
 try{const e=createECDH('prime256v1');e.setPrivateKey(Buffer.from(privateKey,'base64url'));if(!timingSafeEqual(e.getPublicKey(),Buffer.from(publicKey,'base64url')))throw new Error();}catch{throw new Error('Chaves VAPID incompatíveis. Confira se ambas vieram da mesma geração.');}
 return {publicKey,privateKey,subject};
}
