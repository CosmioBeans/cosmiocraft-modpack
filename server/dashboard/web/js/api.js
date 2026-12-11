// Requests to the dashboard. A request that changes something carries the X-Dashboard header, which the dashboard
// requires and a page from another site cannot send. A failed request throws an ApiError whose problem the page
// words in its language.
import { t, problemText } from './i18n.js';

export class ApiError extends Error {
  constructor(problem) {
    super(problemText(problem));
    this.problem = problem;
  }
}

export class LoggedOut extends ApiError {}

let onLoggedOut = () => {};

export function whenLoggedOut(fn) {
  onLoggedOut = fn;
}

async function answer(res) {
  const type = res.headers.get('Content-Type') ?? '';
  const body = type.startsWith('application/json') ? await res.json() : { text: await res.text() };
  if (res.status === 401) {
    onLoggedOut();
    throw new LoggedOut(body?.code ? body : { code: 'login.required' });
  }
  if (!res.ok) throw new ApiError(body?.code || body?.error ? body : { error: t.app.httpError(res.status) });
  return body;
}

async function request(path, init) {
  let res;
  try {
    res = await fetch(`/api/${path}`, { credentials: 'same-origin', ...init });
  } catch {
    throw new ApiError({ error: t.app.unreachable });
  }
  return answer(res);
}

export const get = (path) => request(path);

export async function getText(path) {
  const body = await get(path);
  return body.text ?? '';
}

export const post = (path, data = {}) =>
  request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Dashboard': '1' },
    body: JSON.stringify(data),
  });

/** Sends a file as it is, as the request's body. */
export const postFile = (path, file, type) =>
  request(path, {
    method: 'POST',
    headers: { 'Content-Type': type, 'X-Dashboard': '1' },
    body: file,
  });
