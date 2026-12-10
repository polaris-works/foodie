// Checks bodega access tokens: RS256 from bodega's JWKS, aud foodie, access approved.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { problem } from './app.js';

const unauthorized = () => problem(401, 'unauthorized', { 'www-authenticate': 'Bearer' });
const REFUSED = { pending: 'access_pending', revoked: 'access_revoked' };

export const createVerifier = ({ jwksUrl }) => {
  // Caches the keys and fetches them again on an unknown kid.
  const keys = createRemoteJWKSet(new URL(jwksUrl));
  return async (authorization) => {
    const [scheme, token] = (authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized();
    let payload;
    try {
      ({ payload } = await jwtVerify(token, keys, { audience: 'foodie', algorithms: ['RS256'] }));
    } catch {
      throw unauthorized();
    }
    if (REFUSED[payload.access]) throw problem(403, REFUSED[payload.access]);
    if (payload.access !== 'approved' || !payload.sub) throw unauthorized();
    return { userId: payload.sub };
  };
};
