import {createRemoteJWKSet, jwtVerify} from 'jose';
import {consult, generateImage} from '../mobile/src/services/plumaEngine.ts';
import {handler} from './handler.mjs';
import {searchWeb} from './search.mjs';

const keys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);
const project = 'eliseeo';
async function authenticate(token) {
  const {payload} = await jwtVerify(token, keys, {
    algorithms: ['RS256'],
    issuer: 'https://securetoken.google.com/' + project,
    audience: project,
    requiredClaims: ['exp', 'iat', 'auth_time', 'sub'],
  });
  const now = Date.now() / 1000;
  if (
    !payload.sub ||
    payload.sub.length > 128 ||
    typeof payload.auth_time !== 'number' ||
    payload.auth_time > now ||
    payload.iat > now ||
    !payload.firebase?.sign_in_provider ||
    payload.firebase.sign_in_provider === 'anonymous'
  )
    throw Error('session');
  return payload.sub;
}
const chat = handler(authenticate, consult, generateImage, searchWeb);
export default {
  fetch(request, env) {
    if (request.method === 'GET' && new URL(request.url).pathname === '/.well-known/pluma-deploy' && env.PLUMA_DEPLOY_ID) {
      return new Response(env.PLUMA_DEPLOY_ID, {headers: {'Cache-Control': 'no-store'}});
    }
    return chat(request, env);
  },
};
