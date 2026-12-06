// Rode LOCALMENTE (Node 18+). Não publique o terminal, nem comite os valores.
import {createECDH,randomBytes} from 'node:crypto';
const ecdh=createECDH('prime256v1');ecdh.generateKeys();
console.log('PUSH_VAPID_PUBLIC_KEY='+ecdh.getPublicKey().toString('base64url'));
console.log('PUSH_VAPID_PRIVATE_KEY='+Buffer.concat([Buffer.alloc(32-ecdh.getPrivateKey().length),ecdh.getPrivateKey()]).toString('base64url'));
console.log('PUSH_CRON_SECRET='+randomBytes(32).toString('hex'));
console.log('PUSH_VAPID_SUBJECT=mailto:SEU-EMAIL-ADMINISTRATIVO');
