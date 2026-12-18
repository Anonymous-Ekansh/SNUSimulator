// Same simple transcription check as tools/verify_hunt_code.mjs.
function checksum(value: string) {
  let n = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) n = Math.imul(n ^ value.charCodeAt(i), 16777619);
  return (n >>> 0).toString(16).toUpperCase().padStart(8, '0');
}
export function completion(
  seed: number,
  route: string[],
  cfg: { enabled: boolean; prizeText: string; codePrefix: string },
) {
  if (!cfg.enabled || !cfg.prizeText.trim()) return '';
  const body = cfg.codePrefix.toUpperCase() + '-' + checksum(seed + '|' + route.join(',')).slice(0, 6);
  return body + '-' + checksum(body);
}
