/** A request a screen sent that the app's own screens never send: a wrong argument. It is logged and refused. */
export class RequestError extends Error {
  override name = 'RequestError';
}
