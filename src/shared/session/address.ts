/** An answer's bytes as an address an image can show: a plain address would be asked for without the token. */
export async function asAddress(response: Response): Promise<string> {
  const type = response.headers.get("Content-Type") ?? "image/webp";
  let bytes = "";
  for (const byte of new Uint8Array(await response.arrayBuffer())) {
    bytes += String.fromCharCode(byte);
  }
  return `data:${type};base64,${btoa(bytes)}`;
}
