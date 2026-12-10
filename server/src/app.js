// The HTTP layer: routes, JSON answers and problems ({ type, status, code }).
const JSON_LIMIT = 1024 * 1024;

export const problem = (status, code, headers = {}) => Object.assign(new Error(code), { status, code, headers });

const send = (res, status, body, type = 'application/json', headers = {}) => {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
};

const sendProblem = (res, { status, code, headers }) =>
  send(res, status, { type: `urn:foodie:problem:${code}`, status, code }, 'application/problem+json', headers);

// Reads a JSON body of at most 1 MB (photo routes read their bytes themselves).
export const readJson = async (req) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > JSON_LIMIT) throw problem(413, 'too_large');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw problem(400, 'bad_request');
  }
};

export const createApp = ({ pool, verify, config }) => {
  const routes = {
    'GET /v1/meta': async () => ({ googleClientId: config.googleClientId, version: config.version }),
  };

  return async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const route = routes[`${req.method} ${pathname}`];
    try {
      if (!route) throw problem(404, 'not_found');
      send(res, 200, await route({ req, pool, verify }));
    } catch (error) {
      if (error.status) return sendProblem(res, error);
      console.error(error);
      sendProblem(res, { status: 500, code: 'internal' });
    }
  };
};
