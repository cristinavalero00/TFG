import { Box3, Mesh, Object3D, Vector3 } from "three";

// Sample the actual triangles on a common half-millimetre grid. The lowest
// point of the new piece at each sample must clear the top of the stack.
const resolution = 2;
function surface(object: Object3D) {
  object.updateWorldMatrix(true, true);
  const bounds = new Box3().setFromObject(object, true);
  const x0 = Math.floor(bounds.min.x * resolution),
    z0 = Math.floor(bounds.min.z * resolution);
  const width = Math.ceil(bounds.max.x * resolution) - x0 + 1,
    height = Math.ceil(bounds.max.z * resolution) - z0 + 1;
  const top = new Float32Array(width * height).fill(-Infinity);
  const bottom = new Float32Array(width * height).fill(Infinity);
  object.traverseVisible((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    const {
      index,
      attributes: { position },
    } = mesh.geometry;
    const vertices: Vector3[] = [];
    for (let i = 0; i < position.count; i++) {
      const v = new Vector3()
        .fromBufferAttribute(position, i)
        .applyMatrix4(mesh.matrixWorld);
      v.x = v.x * resolution - x0;
      v.z = v.z * resolution - z0;
      vertices.push(v);
    }
    const at = (i: number) => vertices[index ? index.getX(i) : i];
    for (let j = 0; j < (index?.count ?? position.count); j += 3) {
      const a = at(j),
        b = at(j + 1),
        c = at(j + 2);
      const bx = b.x - a.x,
        bz = b.z - a.z,
        cx = c.x - a.x,
        cz = c.z - a.z,
        det = bx * cz - bz * cx;
      if (Math.abs(det) < 1e-10) continue;
      const right = Math.max(a.x, b.x, c.x),
        end = Math.max(a.z, b.z, c.z);
      for (let z = Math.ceil(Math.min(a.z, b.z, c.z)); z <= end; z++)
        for (let x = Math.ceil(Math.min(a.x, b.x, c.x)); x <= right; x++) {
          const u = ((x - a.x) * cz - (z - a.z) * cx) / det,
            v = (bx * (z - a.z) - bz * (x - a.x)) / det;
          if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
          const y = a.y + u * (b.y - a.y) + v * (c.y - a.y),
            k = z * width + x;
          bottom[k] = Math.min(bottom[k], y);
          top[k] = Math.max(top[k], y);
        }
    }
  });
  return { x0, z0, width, height, top, bottom };
}
export function settle(dish: Object3D, pieces: Object3D[]) {
  const stack = [surface(dish)];
  for (const obj of pieces) {
    if (!obj.visible) continue;
    obj.position.y = 0;
    const part = surface(obj);
    let y = -3.9;
    for (const base of stack) {
      const dx = part.x0 - base.x0,
        dz = part.z0 - base.z0;
      const right = Math.min(part.width, base.width - dx),
        end = Math.min(part.height, base.height - dz);
      for (let z = Math.max(0, -dz); z < end; z++)
        for (let x = Math.max(0, -dx); x < right; x++) {
          y = Math.max(
            y,
            base.top[(z + dz) * base.width + x + dx] -
              part.bottom[z * part.width + x],
          );
        }
    }
    obj.position.y = y + 0.025;
    for (let k = 0; k < part.top.length; k++) part.top[k] += obj.position.y;
    stack.push(part);
  }
}
