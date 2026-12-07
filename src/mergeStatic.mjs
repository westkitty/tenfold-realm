import * as T from 'three';

export const NO_MERGE = 'noMerge';

function isExcluded(node, root) {
  let cur = node;
  while (cur && cur !== root) {
    const ud = cur.userData;
    if (ud && (ud[NO_MERGE] || ud.spin || ud.chestLid)) return true;
    cur = cur.parent;
  }
  return false;
}

function getVisibilityOwner(node, root) {
  let cur = node;
  while (cur && cur !== root) {
    const ud = cur.userData;
    if (ud && (ud.persistent !== undefined || ud.dormant !== undefined)) return cur;
    cur = cur.parent;
  }
  return root;
}

function combineBufferGeos(geos, useColor) {
  let totalVerts = 0;
  for (const g of geos) totalVerts += g.attributes.position.count;
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const col = useColor ? new Float32Array(totalVerts * 3) : null;

  let off = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, off * 3);
    norm.set(g.attributes.normal.array, off * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, off * 2);
    if (col) {
      if (g.attributes.color) {
        col.set(g.attributes.color.array, off * 3);
      } else {
        col.fill(1, off * 3, (off + n) * 3);
      }
    }
    off += n;
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(norm, 3));
  out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

function materialSig(m) {
  const parts = [
    m.type,
    m.map ? m.map.uuid : '',
    m.bumpMap ? m.bumpMap.uuid : '',
    m.bumpScale ?? '',
    m.roughness ?? '',
    m.metalness ?? '',
    m.shininess ?? '',
    m.specular ? m.specular.getHex() : '',
    m.emissive ? m.emissive.getHex() : '',
    m.emissiveIntensity ?? 0,
    m.transparent ? 1 : 0,
    m.opacity,
    m.side,
    m.flatShading ? 1 : 0,
    m.depthWrite ? 1 : 0,
    m.polygonOffset ? 1 : 0,
    m.polygonOffsetFactor ?? 0,
    m.blending,
  ];
  if ((m.emissiveIntensity ?? 0) > 0 && m.color) parts.push(m.color.getHex());
  if (m.onBeforeCompile && m.customProgramCacheKey) parts.push(m.customProgramCacheKey());
  return parts.join('|');
}

export function mergeStatic(root, { cellSize = 0 } = {}) {
  root.updateWorldMatrix(true, true);
  const buckets = new Map();
  const bounds = new T.Box3();
  const center = new T.Vector3();

  root.traverse((node) => {
    if (!node.isMesh || node.isInstancedMesh || node.isSkinnedMesh) return;
    if (isExcluded(node, root)) return;
    const material = node.material;
    if (!material || Array.isArray(material) || material.isShaderMaterial) return;
    const geo = node.geometry;
    if (!geo || !geo.attributes.position) return;

    let cellKey = '0:0';
    if (cellSize > 0) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      bounds.copy(geo.boundingBox).applyMatrix4(node.matrixWorld);
      if (bounds.max.x - bounds.min.x > cellSize * 1.4 || bounds.max.z - bounds.min.z > cellSize * 1.4) return;
      bounds.getCenter(center);
      cellKey = `${Math.floor(center.x / cellSize)}:${Math.floor(center.z / cellSize)}`;
    }

    const owner = getVisibilityOwner(node, root);
    const key = `${owner.uuid}:${materialSig(material)}:${node.castShadow ? 1 : 0}:${node.receiveShadow ? 1 : 0}:${cellKey}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { owner, material, castShadow: node.castShadow, receiveShadow: node.receiveShadow, meshes: [] };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(node);
  });

  const invOwner = new T.Matrix4();
  const relMat = new T.Matrix4();

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    b.owner.updateWorldMatrix(true, false);
    invOwner.copy(b.owner.matrixWorld).invert();

    const baseHex = b.material.color ? b.material.color.getHex() : null;
    const multiColor = b.meshes.some((m) => m.material.color && baseHex !== null && m.material.color.getHex() !== baseHex);
    const useColor = Boolean(multiColor || b.material.vertexColors || b.meshes.some((m) => m.geometry.attributes.color));
    const geos = [];
    for (const m of b.meshes) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      relMat.multiplyMatrices(invOwner, m.matrixWorld);
      g.applyMatrix4(relMat);
      if (relMat.determinant() < 0) {
        const posArr = g.attributes.position.array;
        const normArr = g.attributes.normal.array;
        const uvArr = g.attributes.uv?.array;
        const colArr = g.attributes.color?.array;
        const vCount = g.attributes.position.count;
        for (let k = 0; k + 2 < vCount; k += 3) {
          const i1 = (k + 1) * 3, i2 = (k + 2) * 3;
          for (let c = 0; c < 3; c++) {
            const tp = posArr[i1 + c]; posArr[i1 + c] = posArr[i2 + c]; posArr[i2 + c] = tp;
            const tn = normArr[i1 + c]; normArr[i1 + c] = normArr[i2 + c]; normArr[i2 + c] = tn;
            if (colArr) { const tc = colArr[i1 + c]; colArr[i1 + c] = colArr[i2 + c]; colArr[i2 + c] = tc; }
          }
          if (uvArr) {
            const u1 = (k + 1) * 2, u2 = (k + 2) * 2;
            for (let c = 0; c < 2; c++) { const tu = uvArr[u1 + c]; uvArr[u1 + c] = uvArr[u2 + c]; uvArr[u2 + c] = tu; }
          }
        }
      }
      if (multiColor && m.material.color) {
        const mc = m.material.color;
        const vCount = g.attributes.position.count;
        if (g.attributes.color) {
          const ca = g.attributes.color.array;
          for (let v = 0; v < vCount * 3; v += 3) {
            ca[v] *= mc.r;
            ca[v + 1] *= mc.g;
            ca[v + 2] *= mc.b;
          }
        } else {
          const ca = new Float32Array(vCount * 3);
          for (let v = 0; v < vCount * 3; v += 3) {
            ca[v] = mc.r;
            ca[v + 1] = mc.g;
            ca[v + 2] = mc.b;
          }
          g.setAttribute('color', new T.BufferAttribute(ca, 3));
        }
      }
      geos.push(g);
    }
    const mergedGeo = combineBufferGeos(geos, useColor);
    for (const g of geos) g.dispose();

    let mergedMat = b.material;
    if (multiColor || (useColor && !b.material.vertexColors)) {
      mergedMat = b.material.clone();
      mergedMat.vertexColors = true;
      if (multiColor && mergedMat.color) mergedMat.color.setHex(0xffffff);
    }

    const mergedMesh = new T.Mesh(mergedGeo, mergedMat);
    mergedMesh.castShadow = b.castShadow;
    mergedMesh.receiveShadow = b.receiveShadow;
    mergedMesh.matrixAutoUpdate = false;
    b.owner.add(mergedMesh);
    for (const m of b.meshes) m.removeFromParent();
  }
}
