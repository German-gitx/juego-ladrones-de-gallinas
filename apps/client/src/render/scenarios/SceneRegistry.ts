import type { FarmMapConfig } from '@chicken-heist/game-config';
import { buildFarmScene, type BuiltFarmScene } from '../FarmSceneBuilder.js';
import { buildFrozenVillageScene } from './FrozenVillageBuilder.js';
import { buildPirateShipScene } from './PirateShipBuilder.js';
import { buildCargoTrainScene } from './CargoTrainBuilder.js';
import { buildVolcanoScene } from './VolcanoBuilder.js';
import { buildCastleScene } from './CastleBuilder.js';

/**
 * Enrutador modular de escenarios 3D:
 * - 'la-granja' conserva intacto el escenario original (referencia artística).
 * - Los escenarios rediseñados usan constructores 3D independientes con arquitectura,
 *   distribución espacial, corrales y animaciones 100% propias.
 */
export function buildScenarioScene(map: FarmMapConfig): BuiltFarmScene {
  switch (map.scenarioId) {
    case 'granja-congelada':
      return buildFrozenVillageScene(map);
    case 'barco-pirata':
      return buildPirateShipScene(map);
    case 'tren-carga':
      return buildCargoTrainScene(map);
    case 'el-volcan':
      return buildVolcanoScene(map);
    case 'castillo-encantado':
      return buildCastleScene(map);
    case 'la-granja':
    default:
      return buildFarmScene(map);
  }
}
