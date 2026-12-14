export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dy = (a.lat - b.lat) * 111320
  const dx = (a.lng - b.lng) * 111320 * Math.cos((b.lat * Math.PI) / 180)
  return { dx, dy, d: Math.round(Math.hypot(dx, dy)) }
}
