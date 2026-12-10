export type AreaMapUrls = {embed:string;open:string};

/** Decimal (`-29.433`) or degrees (`29°25'58.9"S`, `66°51'35.7"W`). Empty input is null. */
export function parseCoordinate(raw: string): number | null {
  const text = raw.trim().replace(/,/g, ".");
  if (!text) return null;
  if (/^[+-]?\d+(?:\.\d+)?$/.test(text)) {
    const value = Number(text);
    return Number.isFinite(value) ? value : null;
  }
  const match = text.match(/^([+-]?\d+(?:\.\d+)?)\s*[°º]\s*(\d+(?:\.\d+)?)?(?:\s*['’′]\s*(\d+(?:\.\d+)?)?)?\s*["″”]?\s*([NnSsEeWwOo])?$/);
  if (!match) return null;
  const degrees = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const seconds = match[3] ? Number(match[3]) : 0;
  if (![degrees, minutes, seconds].every(Number.isFinite) || minutes >= 60 || seconds >= 60 || Math.abs(degrees) > 180) return null;
  const absolute = Math.abs(degrees) + minutes / 60 + seconds / 3600;
  const hemisphere = (match[4] ?? "").toUpperCase();
  const negative = hemisphere === "S" || hemisphere === "W" || hemisphere === "O" || (degrees < 0 && !hemisphere);
  return negative ? -absolute : absolute;
}
export function areaMapUrls(latitude:number,longitude:number):AreaMapUrls|null {
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude < -90||latitude > 90||longitude < -180||longitude > 180) return null;
  const embed=new URL("https://www.openstreetmap.org/export/embed.html");
  embed.searchParams.set("bbox",[Math.max(-180,longitude-.008),Math.max(-90,latitude-.005),Math.min(180,longitude+.008),Math.min(90,latitude+.005)].join(","));
  embed.searchParams.set("layer","mapnik");embed.searchParams.set("marker",`${latitude},${longitude}`);
  const open=new URL("https://www.openstreetmap.org/");open.searchParams.set("mlat",String(latitude));open.searchParams.set("mlon",String(longitude));open.hash=`map=16/${latitude}/${longitude}`;
  return {embed:embed.href,open:open.href};
}
