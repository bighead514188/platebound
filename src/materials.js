import * as T from 'three'
const textures = []
export function atlasTexture(index) {
  if (textures[index]) return textures[index]
  const tex = new T.TextureLoader().load('/materials.webp')
  tex.colorSpace = T.SRGBColorSpace
  tex.offset.set((index % 2) * 0.5 + 0.006, index < 2 ? 0.506 : 0.006)
  tex.repeat.set(0.488, 0.488)
  tex.anisotropy = 4
  textures[index] = tex
  return tex
}
