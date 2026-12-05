// Measures an STL file: its size (bounding box) and its solid volume, in mm
// and cm³. STL files carry no units; nearly every slicer and designer uses mm,
// so that is assumed, and a part that comes out tiny or huge is flagged so the
// owner can check.
//
// This is the measurement, not a slice: grams and hours from it are still an
// estimate until the paid build runs the file through the owner's slicer.

function fromTriangles(count, vertex) {
  let vol = 0
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < count; i++) {
    const [a, b, c] = [vertex(i, 0), vertex(i, 1), vertex(i, 2)]
    for (const p of [a, b, c]) for (let k = 0; k < 3; k++) { if (p[k] < min[k]) min[k] = p[k]; if (p[k] > max[k]) max[k] = p[k] }
    // Signed volume of the tetrahedron from the origin to this triangle.
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
  }
  if (!count) throw new Error('The STL file has no triangles in it.')
  const round = (n) => Math.round(n * 10) / 10
  const size = [0, 1, 2].map((k) => round(max[k] - min[k])).sort((x, y) => y - x)
  const volumeCm3 = Math.abs(vol) / 1000
  const warnings = []
  if (size[0] < 2) warnings.push('The part is under 2 mm long. The file may be in metres or cm, not mm.')
  if (size[0] > 1000) warnings.push('The part is over 1 metre long. The file may be in inches or µm, not mm.')
  if (volumeCm3 === 0) warnings.push('The model has no closed volume, so grams cannot be measured from it.')
  return { L: size[0], W: size[1], H: size[2], volumeCm3: Math.round(volumeCm3 * 100) / 100, triangles: count, warnings }
}

export function measureStl(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer)
  if (buf.length < 84) throw new Error('This file is too small to be an STL.')
  const count = buf.readUInt32LE(80)
  // Binary STL: 80-byte header, a count, then 50 bytes per triangle. Some
  // binary files start with the word "solid" too, so trust the size first.
  if (84 + count * 50 === buf.length) {
    return fromTriangles(count, (i, v) => {
      const o = 84 + i * 50 + 12 + v * 12
      return [buf.readFloatLE(o), buf.readFloatLE(o + 4), buf.readFloatLE(o + 8)]
    })
  }
  const text = buf.toString('utf8')
  if (!/^\s*solid/.test(text)) throw new Error('This does not look like an STL file.')
  const nums = [...text.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].map((m) => [m[1], m[2], m[3]].map(Number))
  if (nums.length % 3 !== 0 || nums.some((p) => p.some((n) => !Number.isFinite(n)))) throw new Error('The STL file is damaged.')
  return fromTriangles(nums.length / 3, (i, v) => nums[i * 3 + v])
}
