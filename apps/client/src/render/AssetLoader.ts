import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Cargador de recursos 3D en formato glTF/GLB con caché y fallback seguro.
 * Permite reemplazar los modelos procedimentales por archivos `.glb` en `/assets/models/`
 * sin modificar la lógica de simulación ni del juego.
 */
export class AssetLoader {
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<string, Promise<THREE.Group | null>>();

  public loadOptionalModel(url: string): Promise<THREE.Group | null> {
    const existing = this.cache.get(url);
    if (existing) {
      return existing.then((scene) => (scene ? scene.clone(true) : null));
    }

    const promise = new Promise<THREE.Group | null>((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          gltf.scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          resolve(gltf.scene);
        },
        undefined,
        () => {
          // Si el archivo GLB aún no existe, el cliente usa el modelo procedimental
          resolve(null);
        }
      );
    });

    this.cache.set(url, promise);
    return promise.then((scene) => (scene ? scene.clone(true) : null));
  }
}
