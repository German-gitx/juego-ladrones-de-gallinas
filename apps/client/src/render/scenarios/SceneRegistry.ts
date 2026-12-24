import type { FarmMapConfig } from '@chicken-heist/game-config';
import { buildFarmScene, type BuiltFarmScene } from '../FarmSceneBuilder.js';
import { buildFrozenVillageScene } from './FrozenVillageBuilder.js';
import { buildPirateShipScene } from './PirateShipBuilder.js';
import { buildCargoTrainScene } from './CargoTrainBuilder.js';
import { buildVolcanoScene } from './VolcanoBuilder.js';
import { buildCastleScene } from './CastleBuilder.js';
import { buildAlienInvasionScene } from './AlienInvasionBuilder.js';
import { buildTropicalIslandScene } from './TropicalIslandBuilder.js';
import { buildRooftopsScene } from './RooftopsBuilder.js';
import { buildAmusementParkScene } from './AmusementParkBuilder.js';
import { buildWildWestScene } from './WildWestBuilder.js';
import { buildCandyKingdomScene } from './CandyKingdomBuilder.js';
import { buildJurassicValleyScene } from './JurassicValleyBuilder.js';
import { buildEgyptianDesertScene } from './EgyptianDesertBuilder.js';
import { buildHauntedFarmScene } from './HauntedFarmBuilder.js';
import { buildChristmasFarmScene } from './ChristmasFarmBuilder.js';
import { buildHauntedMansionScene } from './HauntedMansionBuilder.js';
import { buildCoffeeHaciendaScene } from './CoffeeHaciendaBuilder.js';
import { buildGiantKitchenScene } from './GiantKitchenBuilder.js';
import { buildUnderwaterKingdomScene } from './UnderwaterKingdomBuilder.js';
import { buildToyRoomScene } from './ToyRoomBuilder.js';
import {
  buildGoldMineScene,
  buildNinjaVillageScene,
  buildTreasureIslandScene,
} from './AdventureWorldsBuilder.js';
import {
  buildDragonKingdomScene,
  buildEnchantedForestScene,
  buildRobotFactoryScene,
  buildSpaceStationScene,
} from './FantasySciFiWorldsBuilder.js';

/**
 * Enrutador modular de escenarios 3D (28 de 28 escenarios con identidad propia):
 * - 'la-granja' conserva intacto el escenario original (referencia artística).
 * - Los 27 escenarios restantes usan constructores 3D independientes con arquitectura,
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
    case 'invasion-extraterrestre':
      return buildAlienInvasionScene(map);
    case 'isla-tropical':
      return buildTropicalIslandScene(map);
    case 'los-tejados':
      return buildRooftopsScene(map);
    case 'parque-diversiones':
      return buildAmusementParkScene(map);
    case 'viejo-oeste':
      return buildWildWestScene(map);
    case 'reino-dulces':
      return buildCandyKingdomScene(map);
    case 'valle-jurasico':
      return buildJurassicValleyScene(map);
    case 'desierto-egipcio':
      return buildEgyptianDesertScene(map);
    case 'granja-embrujada':
      return buildHauntedFarmScene(map);
    case 'navidad-granja':
      return buildChristmasFarmScene(map);
    case 'mansion-embrujada':
      return buildHauntedMansionScene(map);
    case 'isla-tesoro':
      return buildTreasureIslandScene(map);
    case 'reino-submarino':
      return buildUnderwaterKingdomScene(map);
    case 'estacion-espacial':
      return buildSpaceStationScene(map);
    case 'aldea-ninja':
      return buildNinjaVillageScene(map);
    case 'fabrica-robots':
      return buildRobotFactoryScene(map);
    case 'bosque-encantado':
      return buildEnchantedForestScene(map);
    case 'reino-dragones':
      return buildDragonKingdomScene(map);
    case 'habitacion-juguetes':
      return buildToyRoomScene(map);
    case 'cocina-gigante':
      return buildGiantKitchenScene(map);
    case 'mina-oro':
      return buildGoldMineScene(map);
    case 'hacienda-cafetera':
      return buildCoffeeHaciendaScene(map);
    case 'la-granja':
    default:
      return buildFarmScene(map);
  }
}
