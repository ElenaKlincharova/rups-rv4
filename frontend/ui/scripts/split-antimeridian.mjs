const JUMP = 180;

const splitRing = (ring) => {
  const pts = ring.slice(0, -1);
  const runs = [[pts[0]]];
  for (let i = 1; i < pts.length; i++) {
    if (Math.abs(pts[i][0] - pts[i - 1][0]) > JUMP) runs.push([]);
    runs[runs.length - 1].push(pts[i]);
  }
  const closingJumps = Math.abs(pts[pts.length - 1][0] - pts[0][0]) > JUMP;
  if (runs.length === 1 && !closingJumps) return [ring];

  if (!closingJumps && runs.length > 1) {
    const first = runs.shift();
    runs[runs.length - 1].push(...first);
  }

  const pieces = [];
  for (const run of runs) {
    if (run.length < 2) continue;
    const side = run.reduce((s, p) => s + p[0], 0) / run.length > 0 ? 180 : -180;
    const start = run[0];
    const end = run[run.length - 1];
    const piece = [[side, start[1]], ...run, [side, end[1]]];
    piece.push(piece[0]);
    if (piece.length >= 4) pieces.push(piece);
  }
  return pieces;
};

export const splitPolygonAtAntimeridian = (rings) => {
  const [outer, ...holes] = rings;
  const pieces = splitRing(outer);
  if (pieces.length === 1 && pieces[0] === outer) return [rings];
  return pieces.map((piece) => [piece]);
};

export const splitGeometryAtAntimeridian = (geometry) => {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const result = polygons.flatMap(splitPolygonAtAntimeridian);
  return result.length === 1
    ? { type: 'Polygon', coordinates: result[0] }
    : { type: 'MultiPolygon', coordinates: result };
};