// A picture built into the main process's code as a data: address (Vite's ?inline).
declare module '*.png?inline' {
  const address: string;
  export default address;
}
