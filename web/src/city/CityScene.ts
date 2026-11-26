import {IncidentOcclusion} from './hop/incidentOcclusion';
import {driftTarget,incidentFrame} from './hop/presentation';
import {hopOptions,type HopTier} from './hop/options';
import { hopRoofMark } from './hop/mark';
import { HopService, HOP_CRASH_WAIT, active as hopActive, type Ride as HopRide, type Command as HopCommand, type Member as HopMember, type Destination as HopDestination, type Obstacle as HopObstacle } from './hop/service';
import { roadGraph } from './hop/world';
import { towTruck } from './emergencyVehicles';
import { outsideRoad as outsideHopRoad, nearestStop as nearestHopStop, pointOnRoute as pointOnHopRoute, type Position as HopPosition } from './hop/roads';
import { walkReachable } from './hop/walking';
import { parseCommand as parseHopCommand, commandNonce } from './hop/protocol';
import type { HopView, HopQuote } from './hop/ui';
import { KitchenAudio } from './homeCookingAudio';
import { HomeCooking, groundIndexNear, groundNear, throwTarget } from './homeCooking';
import { ingredients } from './homeCookingRules';
import { updateShiftKeys } from './shiftInput';
import { slideSeaBodies } from './swimCollision';
import { BeachTrails } from './beachTrails';
import { applySwimPose, clearSwimPose } from './swimPose';
import { seaSurfaceAt, shoreIsWet } from './seaSurface';
import { freshSwim, hitSwimRing, stepSwimming, swimSink, swimSpeed, SWIM_SECONDS, type SwimStatus } from './swimming';
import { setSwimRing } from './swimRing';
import { SeaLife } from './seaLife';
import { DECK_Y, deckBoxes, deckOn, nearBench, onBikeway, STATION_BIKES } from './bikeway';
import { kick, pedal } from './pedal';
import { ExclaimMarks, exclaimGeometry } from './exclaim';
import { StrollerView } from './strollerView';
import { bouncerLine, bouncerPosts, packShove, pickBouncer, PUSH_BACK, PUSH_REARM, PUSH_SECONDS, pushAt, type AgeGate } from './bouncer';
import { BouncerView } from './bouncerModel';
import { patchWeatherTree, setWeatherSurface, MAX_SHELTERS } from './weatherSurface';
import { atBar, BAR, atClubSwitch, atOfficeDoor, atOfficeExit, CLUB_SCREEN, fromOffice, inOffice, nearOfficeSeat, OFFICE, OFFICE_H, officeDoorOutside, officeSite, officeWalk, type OfficeSite } from './office';
import { buildOfficeRoom, fitOfficeKit, makeClubBuilding, makeOfficeSign, OFFICE_FILES, OFFICE_URL, updateOfficeRoom, type OfficeKit } from './officeModel';
import { isStreak, LOOK_SECONDS, REACT_RANGE, STUN_SECONDS } from './strollers';
import { drawBikewayPath, drawBikewayProps, fitBench, type BikewayKit } from './bikewayModel';
import { NAVY_DAMAGE, NAVY_HIT, PILOT_SPEED, keepSea, type SeaEvent, type SeaMonsterKind, type SeaPilotPose, type SeaTarget } from './seaEncounter';
import { SeaCombat } from './seaCombat';
import { SHELL_BLAST, SHELL_GRAVITY, SHELL_SEA_Y, WARSHIP_SHELL_SPEED as CANNON_SPEED, shellInWater, type ShellArc, type ShellPoint } from './shell';
import { NINJA_GRASS } from '@/pixelArt/ninjaAdventure';
import { garageGateBoxes, nearGarageGate, stepGarage, type GarageState } from './homeGarage';
import { TreeDamage, applyTreeDamage, markTreeInstances } from './treeDamage';
import { pixelSurfacePoint, rayTerrain } from './pixel/terrainAim';
import type { PixelScar } from './pixel/scorchPixel';
import { kaijuMouth } from './pixel/kaijuArt';
import type { PixelKaijuState } from './pixel/PixelKaiju';
import type { PixelMover } from './pixel/moverPixel';
import { markScenery, sceneryMeshes } from './pixel/scenerySprites';
import { remoteCops } from './pixel/remoteCops';
import { PixelMountain, mountainMeshes } from './pixel/mountainPixel';
import { CLUB, CLUB_SLOTS, CLUB_LOTS, cityHallDoorAt, onCivicPlaza } from './cityHall';
import { makeCityHall } from './cityHallModel';
import {
  CARRY_LOOT_SLOW,
  COSTCO_WALL_H,
  checkZeroDollarExit,
  costcoDeckY,
  costcoGroundBox,
  costcoLandingY,
  costcoPromptAt,
  costcoRoofBoxes,
  costcoStepBlocked,
  createCostcoState,
  costcoDoorSpot,
  costcoLiftSpot,
  homeAt,
  HOME_STORY,
  HOME_CHAIR_SEAT_Y,
  homeCeiling,
  HOME_D,
  homeYardY,
  inHomePool,
  nearHomeLounger,
  homeCatLounger,
  homeCatPattern,
  HOME_LOUNGERS,
  HOME_WATER_Y,
  HOME_TV,
  homeBoxes,
  homeDoorSpot,
  homeFloorY,
  homeLevelBoxes,
  homeStepBlocked,
  interactCostco,
  nearCostcoDoor,
  nearCostcoLift,
  nearHomeBed,
  nearHomeChair,
  nearHomeConsole,
  nearHomeDesk,
  nearHomeNotebook,
  nearHomeDoor,
  nearHomeUse,
  onHome,
  stepCostco,
  type CostcoState,
  type Home,
  type HomeUseId,
  type LootBag,
  type OwnedLoot,
  HOME_H,
  inCostcoBuilding,
  costcoLocal,
  type Costco
} from './costco';
import { allied, phaseSpeed, stagePendulums, BELL, BELL_DELAY, HOLD_TO_WIN, holderAt, playerHitHolder, playerZap, penSpot, wallBoxes, applyRush, createRush, GOAL, GRAB_R, ITEM_LABELS, obstacleHit, packRush, packRushEvents, parseRush, parseRushEvents, PEN, playerGrab, playerShove, playerUse, rankOf, RUSH_EVERY, RUSH_MAX, rushBoxes, rushClock, rushPhase, rushWorld, BOOST, START_S, LANE_HW, stepRush, type KnockCause, type RushEvent, type RushPlayer, type RushPhase, type RushState } from './ps5Rush';
import { RushView } from './ps5RushModel';
import { atLabDoor } from './lab';
import { fadeOutTitanTheme, playTitanTheme, stopTitanTheme, titanThemePlaying } from './sacredSound';
import { makeLab } from './labModel';
import { HOME_TV_COUNT, homeTvLabel, makeCostcoView, makeHomeView, makeLootBox, type CostcoView, type DiscoMode, type HomeView, type HomeUseState } from './costcoModel';

import type { BeatLevel } from './tabBeat';
import type { DiscoState } from './homeTv';
import { markShrine, shrineMeshes } from './pixel/ShrinePixel';
import { airportMeshes, markAirport } from './pixel/airportPixel';
import { markSite, siteMeshes } from './pixel/SitePixel';
import { NPC_CHAR } from './pixel/npcSprite';
import { disposeGondolaKit, gondolaKit, GondolaModel, type GondolaKit } from './gondolaModel';
import { boardAt, BOARD_POINT, CABIN, cabinAt, cabinStep, DOOR_PASS, fenceAt, fenceOut, fromCabin, gondolaFor, openCabinAt, toCabin, type CabinPoint, type Gondola } from './gondola';
import { mountainVehicle } from './mountainVehicles';
import { KR, paintSubRoad } from './subRoadModel';
import { mountainGround, mountainPaved, mountainSurface } from './mountain';
import { drawBeach, WATER_Y, type BeachView, type SeaSun } from './beachModel';
import { BlobShadows, type Blob } from './blobShadows';
import { flowDir, flowField, navGrid, type NavGrid } from './navGrid';
import { beachLat, beachWorld, nearLounger } from './beach';
import { LIFE as FIREWORK_LIFE, PATTERNS, shellEvents, shellsAt, type Shell } from './fireworks';
import { FireworksView, shellBurst, type FireworksAt } from './fireworksModel';
import { cafePath, insideCafe, nearSeat } from './cafe';
import { drawCafe, drawCafePath } from './cafeModel';
import { mountainLanding, mountainRoadDistance, leisureFor, canInteractLeisure, insideBox, leisureAt, leisureHeight, inSpringWater, springBlocked, SPRING, type LeisureLayout, type LeisureKind } from './leisure';
import { LeisureModel, loadInfoBoard } from './leisureModel';
import { grenadeLaunch, grenadePower } from './grenadeCharge';
import { SkyBodies } from './skyBodies';
import { hideSwapped, markSwap, showSwapped } from './pixel/highwayPixel';
import { PixelView, type PixelCar, type PixelChar } from './pixel/PixelView';
import { buildingAt, pixelY, shown } from './pixel/grid';
import type { BakeArea } from './pixel/bake';
import { coveredBy, fillsView } from './pixel/cover';
import { PLATFORM_TILE, worldGround } from './pixel/world';
import type { MapWorld } from './mapDraw';
import { featherRing, valueNoise } from './outskirts';
import { aimPoint, lob, lockNear, targetAt, type AimTarget } from './pixel/aim';
import { markPixelTree, PixelTrees, PLANT_ARGS, treeMeshes, treeSpots } from './pixel/treesPixel';
import { markPixelGround, PixelHill, pixelGroundMeshes, shadowCasters } from './pixel/terrainPixel';
import { bambooGeometry } from './vegetation';
import * as THREE from 'three';
import { releaseCanvasMaps, flushStaleMaterials } from './staleMaterials';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { gltfLoader } from './gltfLoader';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BREATH_BOOM, KAIJU_BODY, BREATH_MIN, BREATH_RANGE, BREATH_TICK, stepEnergy, KAIJU_DEATH, KAIJU_HP, KAIJU_REGEN, KAIJU_REGEN_DELAY, kaijuDamage, kaijuDistance, rayKaiju, KAIJU_CAM, KAIJU_HEIGHT, KAIJU_RUN, KAIJU_SECONDS, KAIJU_WALK, KONAMI, KONAMI_REVERSE, kaijuLeft, konami, NPC_KAIJU_FOCUS, NPC_KAIJU_NAME, NPC_KAIJU_REACH, npcKaijuId, npcKaijuOwner, pickPrey, TITAN_ARRIVAL_R, TITAN_CAM, TITAN_CODE, TITAN_CODE_REVERSE, TITAN_RUN, TITAN_WALK, VENT_CHARGE, VENT_COOLDOWN, VENT_MIN, VENT_SHOW, ventRadius } from './kaiju';
import { disposeBolt, makeBolt, makeTitan, stepBolt, titanTemplate } from './titanModel';
import { HOOK_YANK, NAPE_REACH, ODM_MAX_SPEED, ODM_RANGE, stepOdm } from './odm';
import { SCOUT_AREA, SCOUT_COUNT, SCOUT_DEAD_KEEP, SCOUT_RESPAWN, blastScouts, hookPoint, spawnScout, spawnScouts, stepScout, type Scout, type TitanFrame } from './scouts';
import { aimRope, scoutRope } from './scoutModel';
import { fuse, isLocked, LOCK_RANGE, LOCK_SECONDS, MISSILE_BOOST, MISSILE_HIT, MISSILE_RANGE, MISSILE_SPEED, NO_LOCK, pickTarget, packLockWarn, steer, stepLock, type Lock, type LockWarn, type LockWire } from './lockOn';
import { PuffCloud } from './puffs';
import { beamHits, blastUnits, DRIVABLE, driveUnit, packArmy, parseArmy, spawnArmy, stepArmy, type Army, type ArmyWire, type UnitKind, type UnitView } from './army';
import { baseSolids, GUARD_CEILING, GUARD_DAMAGE, GUARD_FIRE, GUARD_RANGE, inBase } from './base';
import { drawBase } from './baseModel';
import { inPort, keepAboard, keepOnQuay, onDeck, onQuay, portBoatBoxes, portOf, quayFloor, SHIP, shipFloor, shipLocal, shipWorld } from './port';
import { WARSHIP_TOP, applyRequest, damage as warshipDamage, type RequestSeen, DOORS, DOOR_KINDS, WARSHIP_RANGE, freshWarship, LOAD_SECONDS, NO_REQUEST, packHost, packRequest, parseHost, parseRequest, pickHelm, seaDamage, shipPose, stepWarship, WARSHIP, WARSHIP_HP, type Act, type SignalKind, type WarshipRequest, type WarshipState } from './warship';
import { MAX_AIR_BURSTS } from './combat';
import { CARRY_SLOW, fromRoom, HELM_HATCH_W, HELM_HATCH_X, ROOM_DESIGN_H, ROOM_H, ROOM_SCALE, ROOM_Y, roomAt, ROOMS, roomWalk, spotAt, type Fixture, type RoomKind } from './warshipRooms';
import { drawPort, type PortView } from './portModel';
import { addHole, clearHoles, holeCount, patchHoles } from './holes';
import { disposeBeam, dropKaiju, kaijuTemplate, makeBeam, makeKaiju, placeBeam, setKaijuPose, type KaijuKit, type KaijuRig } from './kaijuModel';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { DrunkFx } from './drunkFx';
import { addDrink, blackedOut, BLACKOUT_SECONDS, drunkAt, DRINKS, SOBER, stagger, swayAngles, swayOf, type Drunk } from './drink';
import { SCREEN_DEFAULT, tvAdvance, tvKey, tvOn, tvPosition, TV_OFF, type HomeTvState, type ScreenState } from './homeTv';

import type { IssueStatus, IssueType } from '@/api/issues';
import { DECOR_MODELS, decorSpots, type DecorKind } from './decor';
import { DOOR_DIR, FLOOR_HEIGHT, MODELS, STACKS, doorSide, pickModel, type Kit as ModelKit, type ModelPlacement, type Side } from './model';
import { cumulative, isGrand, MIN_FLOORS, relative, type Offset, type Rebuild } from './rebuild';
import { HANG, release, startGame, stepGame, type RebuildGame } from './rebuildGame';
import { makeCarpet, makeHook, makePlaque, makeSearchlights, makeSpire } from './rebuildModel';
import { lampPosts, LOT_PAD, ROAD, ROADSIDE, type Building, type CityLayout, type District, type SignalPost } from './layout';
import { AVATARS, avatarModelUrl, type Avatar } from './avatars';
import { addCar, carPose, carUnder, createTraffic, LANE_OFFSET, signalColor, stepTraffic, type Car, type Obstacle, type Traffic } from './traffic';
import { CAR_HALF_LEN, CAR_HALF_W, CAR_MODELS, CAR_RADIUS, carBox, carExtent, carsOverlap, drive, handlingOf, KILL_SPEED, knock, lean, MOTO, rammed, MOTO_VARIANT, AE86_VARIANT, NSR_VARIANT, BICYCLE, BICYCLE_VARIANT, SCOOTER, SCOOTER_VARIANT, CHAIR, CHAIR_VARIANT, isChair, isBicycle, isPedaled, isScooter, isMotorcycle, runOver, scrape, slide, stopAtCars, stopAtPeople, stronger, touchesCar, type DriveInput, type DriveState, type Handling, type Pose, type Slide } from './drive';
import { BIKE_RESPAWN, bikeSpots } from './bikes';
import { roadTiles, type TileKind } from './roadTiles';
import { DEFAULT_VEHICLE, SUMMON_COOLDOWN } from './myVehicle';
import { randomCar, summonSlot, type SummonKind } from './summonWheel';
import { blockers, clearDistance, grow, landingSpot, moveWithin, PLAYER_RADIUS, propBlockers, sidewalkSpot, walkBounds, type Box, type Point } from './walk';
import { cushions, door, DOOR_RANGE, helipadBuilding, landing, leap, roofHeight, stepFall, towerAt, treeBoxes, type Cushion, type Fall } from './parachute';
import { grounded, HELI_SPEED, LAND_GAP, stepHeli, type HeliState } from './heli';
import { heliKit, makeHeli, makeHelipad, type HeliKit, type HeliModel } from './heliModel';
import { disposeParts, fitMatrix, mergeStatic, partsObject, sliceY, splitTriangles, type ModelPart } from './kitModel';
import { boxMinus, inTrench, inUnderNode, trenchBoxes, TRENCH_LEN, UNDER_DEPTH, underpassesFor, underpassHeight, underpassWalls, type Underpass } from './underpass';
import { RUNWAY_LENGTH, RUNWAY_U, RUNWAY_WIDTH, TAXI_U, type Airport } from './airport';
import { PLAY } from '@/play';
import { METERS_PER_UNIT } from './phone';
import { commit, evading, shareStars, tickWanted, WANTED_NONE, MAX_STARS, type Crime, type Wanted } from './wanted';
import { JET_COUNT, JET_RESPAWN, JET_SEE, leaveJet, missOffset, spawnJet, stepJet, type PoliceJet } from './policeJets';
import { cornerRange, GHOST_SECONDS, POLICE_CAR, JAM_SECONDS, laneAim, lineClear, PATROLS, waypoint, chaseInput, COP_HP, COP_RUN, copThink, CREW, cruisersFor, DISMOUNT, dismount, SLOW_DOWN, hitChance, RESPAWN_SECONDS as POLICE_RESPAWN, SEE_RANGE, spawnSpot, updateStuck, type Cop, type Cruiser, packPolice, type PoliceHit, type PoliceView, type PoliceWire } from './police';
import { applyResidents, createResidents, knockDown, packResidents, relayoutResidents, RESIDENT_MODELS, scare, SCARE, stepResidents, type ResidentState, type ResidentWire, type Residents, type Threat } from './residents';
import { makeSmallPlane, smallPlaneKit, stepGear, withGear, type SmallPlane } from './planeModel';
import { PLANE_BODY, planeSweep, stepPlane, type PlaneInput, type PlaneState } from './plane';
import { beachY } from './beach';
import { BOARD_SPEED, BOAT_FLEET, BOAT_RESPAWN, BOAT_RETURN, boatBounds, BOATS, keepAfloat, stepBoat, toBoat, type BoatInput, type BoatKind, type BoatState } from './boat';
import { BOAT_FILES, BOAT_URL, bobBuoys, drawPier, fitBoatKit, makeBoatView, placeBoatView, sternOf, Wake, type BoatKit, type BoatView } from './boatModel';
import { BOAT_REACH, boatToPier, landingOnPier, makePier, onPier, pierBoxes, pierY, SEA_Y, type Dock, type Pier } from './pier';
import { seaLayout } from './seaLayout';
import type { Body } from './drive';
import { COLLAPSE_FALL, collapseShape, crushDamage, HURT_REACH, RUBBLE, RUBBLE_SECONDS } from './collapse';
import { CORNER, DECK_WIDTH, HIGHWAY_HEIGHT, highwayFor, highwayHeight, keepOnRoad, LANE, LANE_WIDTH, MEDIAN, RAMP_WIDTH, ribbonNormal, type Highway } from './highway';
import { MAX_SNACKS, SNACK_KEEP, SNACK_KINDS, SNACK_LIFE, SNACKS, TREE_SNACKS, VEND_SNACKS, eatSnack, packSnacks, type Snack, type SnackDrop } from './snacks';
import { VEND_CHANCE, VEND_COOLDOWN, VEND_HALF, vendBoxes, vendOut, vendSpots, type VendSpot } from './vending';
import type { Kill, KillHow } from './kills';
import { makeReaper, poseReaper, REAPER_SECONDS } from './shinigamiModel';
import { HELI_SEATS, PLANE_SEATS, SEND_EVERY, STILL, approach, motionOf, packNpcKaiju, parsePeer, predict, type NpcKaiju, type AvatarPose, type Motion, type PeerState, type PeerWire, type PingKind, pingSlot } from './peers';
import { blessLeft } from './blessing';
import { addBeach, inSea, inShallow, onSand, keepAshore, type Ground, groundUnder, type Hill, hillGrid, hillY, plantSpots, type Plaza, SITE_GROUND, slopeY, onSuburb, onSuburbRoad, PLAZA, plazaAt, pushOntoSuburb,  siteBoxes, siteCenter, SITE_SIZE, suburbHeight, suburbsFor, tooSteep, type SiteKind, type Suburbs } from './suburbs';
import { JIAO_LABELS, MAX_LAMPS } from './mazu';
import { lightLamps, makeMazu, makeSansa, type MazuModel } from './sacredModel';
import { MAX_CANDLES, nearestSeat, PEW_SEATS } from './church';
import { flickerCandles, lightCandles, makeChurch, type ChurchModel } from './churchModel';
import { GATES, gatesOf, startLap, stepLap, type Gate, type Lap } from './race';
import { TRACK_ROAD_W, type TrackKind } from './raceTrack';
const TRACK_CARS = 2; // 賽道入口停車場（S134）：前兩格停跑車（updateLots 補），後兩格是機車停車點（bikes）
const TITAN_GONE_MS = 1500; // 巨人變身的音樂（S188）：別人的巨人一時沒收到狀態多久才算消失（毫秒）
import { inPolygon, roadDist, siteToWorld, underLowDeck } from './suburbs';
import { CAR_GAP as TRAIN_GAP, CAR_LEN as TRAIN_CAR, CARS as TRAIN_CARS, doorsOpen, FLOOR, PLAT_IN, PLAT_OUT, PLATFORM_LEN, mountainBranch, railFor, railPose, RAIL_Y, type Rail, STAIR_OUT, type Station, stationFloor, TRAIN_LEN as TRAIN_LEN_ALL, trainOver, trainsAt, TRANSFER_GAP, UNDER_Y } from './rail';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SACRED_SPOTS, spotPath } from './sacredSpots';
import { npcGreeting, npcPlacement, npcReaction, type NpcEvent } from './npcs';
import { dressNpc, wearOutfit } from './npcModel';
import { makeShrine, type ShrineModel } from './shrineModel';
import { makePyramid, type PyramidModel } from './pyramidModel';
import { stepAir, type Air } from './airborne';
import { drawTrack } from './trackDecor';
import { drawCampus } from './campusDecor';
import { cleaningLine, cleaningMood, dirtSpots, finished, MOOD_EMOJI, pileNear, pilesLeft, progress, startCleaning, sweep, TOOL_REACH, type Cleaning, type Mood } from './cleaning';
import { pyramidSandAt } from './roadPyramid';
import { jiaoCups, jiaoOf, ritePose, JIAO_LANDED, JIAO_RELEASE, newSeed, PAPER_IN, PAPER_LAST, packRite, RITE_SPOTS, riteOver, SPOT_RANGE, spotWorld, type Rite, type RiteKind, type RiteSpot, type SpotId } from './rites';
import { addRiteMats, makeBroom, poseRite, setHomeDrink } from './riteModel';
import { type BlastCause, GUNS, rayBox, rayCar, rayGround, carTire, reloadPose, BLAST_RADIUS, blastTargets, MAG, MAX_HP, PICK_RANGE, PUNCH_RANGE, punchTarget, regen, hurt, RELOAD, shotTarget, WEAPONS, wheelSlot, type Gun, type Hit, type Weapon, isGun, isExplosive, breaksVehicles, wearDown, VEHICLE_HP, type Wear, type HeldKind, type Shot, type ShotWire } from './combat';
import { packTraffic, parseTrafficEvent, unpackTraffic, type TrafficEvent, type TrafficWire } from './trafficSync';
import { MINUTES_PER_DAY, atmosphereAt, gameMinute, nightAt } from './atmosphere';
import { NO_WEATHER, dominantSeason, onlySeason, seasonColor, seasonEnv, seasonWeights, weatherAt, type ColorKind, type Season, type SeasonWeights, type Weather } from './season';
import { WeatherFx } from './weatherFx';

// 配色：SimCity 的分區色（住宅綠、商業藍、公共紫、工業琥珀）對應單的類型；其餘都是安靜的中性色
export const TYPE_COLORS: Record<'story' | 'task' | 'feature' | 'bug', string> = {
  story: '#57B26A',
  task: '#3F8FD8',
  feature: '#8A6FD1',
  bug: '#E39B2E'
};
export const BLUEPRINT = '#2F6FD0';
export const SCAFFOLD = '#A9A08C';
export const CRANE = '#F2C230';
export const FLAG = '#EF6F5E';

// 白天（淺色模式）與夜晚（深色模式）只差在環境：天空、道路、人行道、燈光、藍圖樓層；建築本身的類型色不變（使用者決定）
interface Palette {
  sky: string;
  road: string;
  // 街區人行道依大型工作的狀態上色；未分類用灰
  district: Record<IssueStatus | 'none', string>;
  hemi: { sky: string; ground: string; intensity: number };
  sun: { color: string; intensity: number };
  // 藍圖樓層：半透明的面往 tint 混 mix，加上藍圖線；夜晚面跟線都偏亮藍、線更實，看起來在發光
  ghost: { tint: string; mix: number; opacity: number; wire: string; wireOpacity: number };
  // 街道家具：人行道緣（街區外圈）、路面標線、燈桿、路燈燈頭；glow 是路燈照在地上的光暈（白天 0 不畫）
  street: { curb: string; marking: string; pole: string; lamp: string; glow: number };
}
// 客廳舞廳燈（2026-11-23 使用者）：牆上開關依序切換
const DISCO_NEXT: Record<DiscoMode, DiscoMode> = { off: 'edm', edm: 'ballad', ballad: 'off' };
const DISCO_LABEL: Record<DiscoMode, string> = { off: '關', edm: 'EDM', ballad: '抒情' };
/** 進出遊玩模式時，光線在「照調色盤」與「照遊戲時間」之間漸變的秒數。 */
const TIME_FADE_SECONDS = 1.5;
/** 太陽不跟遊戲時間時的位置（原本固定的位置）。 */
const SUN_REST = new THREE.Vector3(-60, 110, 40);
const SEA_SUN_REST = new THREE.Vector3(0.35, 0.8, 0.3).normalize(); // 俯瞰時海面反光照的方向（S132 原本寫死在著色器裡的）
/** 路燈、機場燈在夜色多少時開始亮、多少時全亮（黃昏天還有光時不用亮得太早）。 */
const lampOn = (n: number) => Math.min(1, Math.max(0, (n - 0.3) / 0.4));

const DAY: Palette = {
  sky: '#DCEFF2',
  road: '#6B7480',
  district: { todo: '#E3E6DA', idea: '#E3E6DA', in_progress: '#CBE3C0', in_review: '#E9E0C8', done: '#D6DCE6', none: '#D9D9D9' },
  hemi: { sky: '#ffffff', ground: '#9aa3ad', intensity: 1.1 },
  sun: { color: '#fff6e5', intensity: 1.6 },
  ghost: { tint: '#ffffff', mix: 0.75, opacity: 0.3, wire: BLUEPRINT, wireOpacity: 0.6 },
  street: { curb: '#C3C8CE', marking: '#F7F4EA', pole: '#5C636B', lamp: '#E4E0D2', glow: 0 }
};
const NIGHT: Palette = {
  sky: '#0D1524',
  road: '#3A4558',
  district: { todo: '#5E6862', idea: '#5E6862', in_progress: '#4C7258', in_review: '#7A6E52', done: '#56637A', none: '#5C5E64' },
  hemi: { sky: '#b0c2df', ground: '#52617a', intensity: 0.95 },
  sun: { color: '#c4d6f5', intensity: 1.1 },
  ghost: { tint: '#3d8bff', mix: 0.6, opacity: 0.35, wire: '#7cc4ff', wireOpacity: 0.95 },
  street: { curb: '#76808F', marking: '#C9CCD3', pole: '#9AA3B2', lamp: '#FFD68A', glow: 0.5 }
};

const PLATE_TOP = 0.05; // 街區人行道的高度（約 19 公分，跟真的路緣差不多；太高走在路上像站在溝裡）
const FLOOR_GAP = 0.06; // 樓層之間留一點縫，看得出幾層
const DIM_MIX = 0.88; // 變淡的建築往天空色混多少
// hover 變亮：乘上倍數（可以超過 1）。建築模型的 instance 色是白色，用 offsetHSL 調亮度對白色沒有作用
const HOVER_GAIN = 1.3;

// 街道家具照真實比例（1 單位約 3.75 公尺，樓層 0.8 約一層樓），之後第一人稱走進城市時不用重做
const CURB_WIDTH = 0.6; // 街區外圈的人行道寬
// 路面標線薄薄一層（約 2 公分）：太厚的話走在路上看像一塊塊凸起的板子
const MARK_H = 0.006;
const MARK_Y = MARK_H / 2;
const DASH = 0.8; // 中心虛線一段的長度
const DASH_GAP = 0.7;
const ZEBRA_STRIPES = 6;
// 紅綠燈週期在 traffic.ts（signalColor）：車子停不停跟燈號是同一套
const SIGNAL_ON = { red: '#FF3B30', yellow: '#FFC400', green: '#2EE66B' } as const;
const SIGNAL_OFF = '#2A2F36';
type SignalColor = keyof typeof SIGNAL_ON;

// 第一人稱行走：人眼 1.6 公尺；速度取好走而非寫實（真實步速走完城市要好幾分鐘）
const EYE_HEIGHT = 0.43;
const WALK_SPEED = 0.37; // 單位/秒，約時速 5 公里（S33 使用者要寫實：原本 4 換算成時速 54 公里，跑步比車流快三倍多）
const RUN_FACTOR = 4; // 按住 Shift：約時速 20 公里，車流（約 40）的一半（使用者覺得 3 倍〔15 公里〕太慢）
const COP_CHAR = 2; // 2D 的警察用第幾個像素人物（藍灰頭髮那個）
const GRADE_PROBE = 0.4; // 量車頭方向坡度時前後各看多遠（約半個車身）
const FEATHER = 12; // 園區地墊外緣漸層帶多寬（5 在 50 大的園區旁看不出來）
const HELI_ROCKET_COOLDOWN = 0.6; // 直升機火箭幾秒一發
const HELI_ROCKET_RANGE = 160; // 準心對不到東西時打多遠
// 玩家開軍隊的坦克、飛彈車、機場的戰鬥機（S126）：操控、開火間隔、鏡頭、機場停機位（停機坪局部座標，避開中間那台小飛機）
const TANK_DRIVE: Handling = { ...handlingOf(0), body: { len: 1, w: 0.45 }, accel: 5, cap: 4.5, climb: 1.2 }; // 履帶草坡爬得比較陡（S143：加速度 3 → 5，不然約 32° 就爬不上）
const MISSILE_DRIVE: Handling = { ...handlingOf(0), cap: 7 };
const ARMY_FIRE: Record<'tank' | 'missile' | 'jet', number> = { tank: 1.2, missile: 2.5, jet: 0.8 };
// 看的點接近鏡頭高度（準心＝畫面中央要指向前方遠處；往下看的話準心對到車前幾步的地面，砲彈全打在地上，實測抓到）
// near（S128 使用者回報坦克不能往下瞄、太近打不到）：滑鼠往下拉時看的點往車前地面拉近、壓低，拉到底看車頭前 ahead × near 的地面
const TANK_CAM = { distance: 4.5, height: 1.6, floor: 0.3, ahead: 6, lookY: 1.4, near: 0.3 };
const JET_CAM = { distance: 9, height: 2.8, floor: 0.3, ahead: 6, lookY: 2 };
const JET_STANDS = [-14, -7, 7]; // 變身時機場停給玩家開的戰鬥機（停機坪局部 v）
const LANE_DASH = 1; // 高速公路分線虛線一段多長、每多遠一段（2026-11-12 主線改兩線道）
const LANE_DASH_EVERY = 3;
const STEP_SLACK = 0.5; // 帶狀路面約每 0.5 取一點：虛線那段要容許一個取樣間距，不然一段只剩半格
const AIR_KEY = /^[abhj]/; // j 是警方戰鬥機（S179）； 天上的鎖定目標編號（lockTargets(true)：軍隊戰鬥機、基地戰鬥機、警用直升機、海軍直升機 `hn`）
const LOCK_NEAR_2D = 4; // 2D 鎖定：游標離目標畫出來的位置多近開始鎖（世界單位，約 15 公尺）；鎖著的放寬到 1.7 倍才放（2026-11-12）
const ARMY_ENTER = 2.2; // 離那台多近能按 F（坦克、戰鬥機比車大）
// 平常（沒人變身）開軍事基地停著的車（S128 使用者問「為什麼裡面的載具都不能開」）：armyRide 的 owner 是 BASE_OWNER，
// 編號是 BASE_RIDE + 基地停車位的索引（stands 接 parkedJets），送 av 讓別人畫、讓停車位空著
const BASE_OWNER = -2;
// 基地停著的載具擋人擋車的半長、半寬（S128 使用者回報穿模）
const PARKED_HALF: Record<UnitKind, readonly [number, number]> = { tank: [1.3, 0.6], missile: [0.75, 0.32], heli: [1.15, 0.32], jet: [0.9, 0.65], soldier: [0, 0] };
// 坦克模型（Poly by Google）裡砲塔那幾塊（S128 使用者要砲塔跟著瞄準轉）：砲塔座、頂、艙蓋、機槍、砲管；Box011 是砲塔座，轉軸在它的中心
const TANK_TURRET = new Set(['Box010', 'Box011', 'Box012', 'Cylinder040', 'Cylinder058', 'Cylinder059']);
const TURRET_RATE = 2.5; // 坦克砲塔每秒最多轉幾弧度
const GUARD_ID = -1000; // 衛兵在 copTargets 裡的編號：GUARD_ID − 第幾個（警察的編號都是正的）
const GUARD_RESPAWN = 60; // 衛兵倒了多久換一個新的
const GUARD_ALERT = 30; // 打了衛兵之後，人在圍牆外多久內也會被開槍
const BASE_RIDE = 1000;
const ARMY_CLAIM_WAIT = 3; // 搶了之後等變身的人確認幾秒；超過還沒人開就是沒搶到（太遠被拒）
const ARMY_GONE_WAIT = 1; // 軍隊不見了多久才下來（變身結束；比 DRIVER_TIMEOUT 短，那台還沒交還給電腦）
const FX_LAYER = 5; // 2D 疊畫的特效（renderFx）
const SOAK_STEP = 0.11; // 掃告示牌進溫泉：站在大姐旁邊，沿池緣每隔多少弧度一個位置（池緣半徑約 5.4，約 0.6 單位）
const SOAK_GAP = 0.4; // 那個位置這距離內有人就換下一個
const CITY_GROUND_PAD = 24; // 城市整片 3D 地面比城市寬深各多多少（2D 城外像素地面也照這個鋪路面色）
const FLAT_H = 0.08; // 2D 有城外像素地面時，3D 貼地平面的判斷：外框高低差小於這個
const FLAT_TOP = 0.15; // 而且頂端低於這個（人行道、標線、停機坪、跑道都在 0.1 以下；平台、山都高過）
const PIXEL_SHADOW_EVERY = 500; // 2D 時 3D 陰影幾毫秒才重算一次（陰影範圍是整個世界，每格重算佔底層 draw call 的八成；2D 會動的人車都是像素圖）
const HIGH_MIN_Y = 0.5; // 離地多高以上算高架（橋面約 1.2）
const HIGH_LAYER = 6;
// 效能（S135）：太陽的大陰影圖只畫標了這一層的（不會動的建築、樹、路燈、園區；tagStatic 標；重算那格 muteMovers 把其他的暫時關掉投影子），只在需要時重算（placeSun）；
// 會動的車、人改畫貼地圓影（blobShadows.ts）。走路時陰影範圍以自己為中心 SHADOW_NEAR，俯瞰照舊整座城 SHADOW_WIDE
const STATIC_SHADOW_LAYER = 9;
const SHADOW_NEAR = 50;
const ARMY_CAR_R = 0.75; // 坦克、飛彈車撞牆時方框加多少（車頭車尾比一般車長，0.55 的話車頭插進牆裡）
const MODEL_CHUNK = 20; // addModels 建築模型依位置分組的區塊邊長
const CAR_CULL_PAD = 4; // placeCars 判斷車看不看得到時，車身外多留這麼多（用的是上一格的鏡頭）
const FOG_CULL_EVERY = 100; // fogCull 名單最久沿用幾毫秒
const FOG_CULL_MOVE = 3; // 鏡頭動超過這麼多就重算（霧 110 全白，差 3 的地方約九成六是霧色）
const ANIM_NEAR = 20; // 骨架動畫每格更新的距離（S135-4）
const ANIM_MID_D = 60; // 這以內每 ANIM_MID 格更新一次，再遠每 ANIM_FAR 格
const ANIM_MID = 3;
const ANIM_FAR = 6;
const ARMY_BODY_R = 0.5; // 坦克、飛彈車彼此擋：車身前後各一個這麼大的圓
const ARMY_BODY_OFF = 0.55; // 那兩個圓離車中心多遠（沿車頭方向）
const ARMY_NAV_CELL = 0.75; // 軍隊找路的格子大小
const ARMY_NAV_R = 0.4; // 找路時方框加多少（比碰撞的 ARMY_CAR_R 小：軍營大門 3 寬，用碰撞的半徑會把門口格子全擋掉；實際照碰撞沿牆滑）
const ARMY_REFLOW = 1500; // flow field 多久重算（毫秒）
const ARMY_REFLOW_MOVE = 3; // 目標移動超過這麼多就重算
const SHADOW_WIDE = 130;
const SHADOW_EVERY = 10000; // 沒別的理由也每 10 秒重算一次（毫秒）
// 開飛的（直升機、飛機、戰鬥機，駕駛或乘客）離地這麼高（鏡頭到地面）起大陰影淡出、到 HIGH_SHADOW_OFF 全關而且不再重算陰影圖（2026-11-25 使用者：影子很耗效能，飛高了不用畫）。
// 不切 castShadow：那會讓所有材質的著色器重編，一跨過高度就卡一下；只把 shadow.intensity 調到 0、停止重算（飛得快時每 0.4 秒就要整城重畫一次陰影圖）
const HIGH_SHADOW_FROM = 15;
const HIGH_SHADOW_OFF = 25;
const AIR_LAYER = 7; // 2D 最後畫的直升機、飛機（renderPixel） // 2D 畫在像素城市上面的高架、環狀線、飛機（renderPixel）
const PIXEL_GRASS = new THREE.Color(NINJA_GRASS); // 2D 底層 3D 世界沒東西的地方
const STATION_NEAR = 2.5; // 離車站樓梯口多近能按 F 進站
const TARGET_RANGE = 30; // 準心對得到多遠的建築
const SIGN_RANGE = 40; // 行走時只顯示這個距離內的街區路牌，不然滿畫面都是
const SIGN_Y = PLATE_TOP + 0.1; // 俯瞰時路牌貼在街區上
const WALK_SIGN_Y = 2.8; // 行走時抬到約 10 公尺：放在眼高會壓在地平線、蓋住準心；抬太低的話遠處的路牌透視收回地平線一樣會蓋到（40 單位外約高出準心 35px）
const FLY_SECONDS = 0.8; // 進出行走時鏡頭飛過去的時間
// 第三人稱（V 切換）：鏡頭在視線反方向約 6 公尺、往右偏一點（越過肩膀，角色才不會擋住準心）；被建築擋住就拉近
const THIRD_DISTANCE = 1.6;
const THIRD_SHOULDER = 0.3;
// 自己的角色（Kenney Mini Characters，哪一個由 setAvatar 決定）縮到約 1.75 公尺高
const AVATAR_HEIGHT = 0.47;
const EXCLAIM_TOP = AVATAR_HEIGHT + 0.06; // 驚嘆號底部在腳底上多高（S159）
const HEAD_TURN = 1.1; // 居民轉頭看按鈴的人最多轉多少（S159）
// 開車（S25）：離車身中心這麼近按 F 上車；下車站在車的左側；追車鏡頭在車後上方
const ENTER_RANGE = 1.1;
const EXIT_SIDE = CAR_HALF_W + PLAYER_RADIUS + 0.1;
const CHASE_DISTANCE = 2.6;
const CHASE_HEIGHT = 0.9;
const RAISED = 0.15; // 腳下高過這個、而且是高架路面：算在匝道或橋面上（照 keepOnRoad 留在路面上）
const UNDER_CAM_GAP = 0.3;
const EXIT_REACH = 3; // 你在城外時，警車開到出城那點這麼近就直接往你開
const CLEAR_PAD = 0.45; // 警車直線開過去要留多寬（車身半寬 0.3 加一點） // 在高架底下時鏡頭離橋面底多遠（橋面厚 0.15）
const CHASE_LOOK_AHEAD = 2;
const MOTO_CHASE = 0.7; // 騎摩托車時鏡頭距離、高度乘多少（S43：車又矮又小，照汽車的距離整台縮在畫面底下被提示擋住）
// 料理鏡頭（S186，規格 §3）：v2.18 那種斜俯視、可轉可縮；看的中心是廚房中間往人那邊偏一點，從西南方看過去（島台、水槽、冰箱、東牆爐區的正面都朝這邊）
// 2026-11-24 使用者：走到餐桌出餐不好操作——中心往南移、跟人跟得多一點，走去餐桌時畫面跟著過去
const COOK_CAM = { center: { x: 2.2, y: 0.18, z: -1.45 }, follow: 0.5, az: -0.45, el: 1.0, dist: 3.0, azMin: -1.35, azMax: 0.75, elMin: 0.62, elMax: 1.3, distMin: 2.6, distMax: 6.2, fade: 0.6, drag: 0.006 };
const HOME_BED_TOP = 0.136; // 躺姿身體最低點比根節點高約 0.03：床墊頂 0.169 − 0.03，身體才貼著床墊（2026-11-24 實測）
const KITCHEN_USES = new Set(['kitchen-tap', 'stove', 'toaster', 'fridge']);
const FOLLOW_INSIDE = { back: 1.3, up: 0.55 }; // 跟隨的人在住家、夜店裡：鏡頭貼近一點，比較不會被隔間擋住
const FOLLOW_NEAR = { back: 2.4, up: 1.1 }; // 跟隨走路、開車的人時鏡頭在他身後多遠、多高（S49）
const FOLLOW_FAR = { back: 5, up: 2 }; // 跟隨開直升機、飛機（含搭直升機）的人
const FOLLOW_SPEED = 4; // 鏡頭每秒靠過去幾成
const CHASE_LOOK_DOWN = 0.4; // 追車鏡頭看的點比眼睛低多少
const CAR_CHASE = 0.85; // 開汽車時（S47：S46 換成寫實比例的車，車高從約 0.65 變約 0.35，使用者問視角要不要跟著調）
const KNOCK_KEEP = 0.5; // 撞開別的車後自己剩幾成速度
const WRECK_SECONDS = 15; // 被撞開的車滑停後多久消失（使用者決定；你自己下車停的車不會）
const PEER_TAG_GAP = 0.12; // 別人的名牌在頭上多高
const PEER_CAR_TAG = 0.55; // 開車時名牌在車頂上方（S47：車變矮，從 0.75 降下來）
const BUBBLE_SECONDS = 6; // 頭上的聊天泡泡留多久
const PING_RANGE = 150; // 標記最遠標得到多遠
const PING_SECONDS = 4; // 標記留多久
// 聖地 NPC 的對話泡泡留多久（2026-11-04 使用者要求不要停留，比玩家聊天的 6 秒短）：最少 2.5 秒，長的台詞（打掃、被通緝的指引）每字多 0.12 秒、最多 5 秒，讀得完才收
const NPC_BUBBLE_MIN = 2.5;
const NPC_BUBBLE_MAX = 5;
const npcBubbleSeconds = (text: string) => Math.min(NPC_BUBBLE_MAX, Math.max(NPC_BUBBLE_MIN, text.length * 0.12));
const AVATAR_HIDE_WITHIN = 0.3; // 第三人稱鏡頭被拉到這麼近（背貼牆）時不畫角色，不然鏡頭在頭裡面
const KNOCK_REPEAT = 0.3;
const GATE_MARK_H = 3; // 檢查點拱門高（賽道終點拱門 2.4，車鑽得過）
const DEATH_SECONDS = 4; // 被撞死後多久在旁邊的人行道復活（S33 使用者決定）
const DEATH_SLOWMO = 0.3; // 死亡畫面的慢動作倍率
const PUNCH_SECONDS = 0.4; // 出拳動作多久（這段時間 myPose 是 punch，別人也看得到）
const SHOOT_SECONDS = 0.25; // 開槍動作多久
const SCOPE_FOV = 12; // 狙擊鏡的垂直視角
const TRACER_SECONDS = 0.08; // 彈道線留多久
const WHEEL_SLOWMO = 0.3; // 選盤開著時世界放慢（只有自己一個人時）
// 手上的槍：第三人稱放在角色右手附近（角色座標：右 −x、上 y、前 +z；模型正面是 +z），第一人稱放在鏡頭右下角
const HELD_OFFSET = new THREE.Vector3(-0.075, 0.2, 0.08);
const VIEW_OFFSET = new THREE.Vector3(0.06, -0.05, -0.15);
const VIEW_SCALE = 0.55; // 第一人稱的槍縮小：貼在鏡頭前，原大小擋住右下四分之一畫面（截圖看到）
const VIEW_SHRINK: Partial<Record<HeldKind, number>> = { minigun: 0.6 }; // 火神機砲模型又粗又高，第一人稱再縮（截圖看到占掉右下角）
const UP = new THREE.Vector3(0, 1, 0);
const BARREL_FORWARD = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2); // 槍管（+x）轉到鏡頭前方（−z）
const KNOCKBACK = 0.08;
// 射擊回饋（S35，使用者要「打到不同地方有不同回饋」、先不要聲音）：撞擊碎屑的顏色、後座力、彈孔
type Impact = 'person' | 'concrete' | 'metal' | 'ground' | 'tree' | 'blast';
const IMPACT_COLOR: Record<Impact, string> = { person: '#c0262d', concrete: '#d8d2c4', metal: '#ffd37a', ground: '#8f7f60', tree: '#3f7d3a', blast: '#ff8a2a' };
const BURST_COUNT = 10;
const BURST_SECONDS = 0.4;
const BURST_GRAVITY = 3;
const RECOIL: Record<Gun, number> = { pistol: 0.02, rifle: 0.008, sniper: 0.05, rocket: 0.09, grenade: 0, minigun: 0.004 };
// 手榴彈（S35）：幾秒後爆炸、彈跳剩多少；投擲初速依蓄力算（S96，grenadeCharge.ts）
const GRENADE_FUSE = 2.5;
const GRENADE_BOUNCE = 0.35;
const GRENADE_GRAVITY = 6;
const PUFF_GAP = 0.08; // 飛彈每飛多遠留一團煙（0.2 時一顆顆分開像珠子，截圖抓到）
const PUFF_SECONDS = 1.5; // 煙多久散掉
const ROCKET_SPEED = 15; // 火箭飛多快（單位/秒，約 56 公尺/秒；射程 80 要飛 5 秒多）
const TERRAIN_STEP = 0.5; // 砲彈、火箭沿路量地形的間隔（S143）
const SHELL_SPEED = 60; // 坦克砲彈（S128 使用者要求砲彈不是火箭）：快很多、不冒煙，畫面上是一道發亮的曳光
const BLAST_COUNT = 80; // 爆炸噴幾顆火花
const BOOM_SECONDS = 1.8; // 爆炸動畫多久（火球約 0.6 秒、黑煙到最後）
const FIRE_GROW = 0.3; // 火球幾秒漲到最大
const FIRE_SECONDS = 0.6;
// 跳車、撞擊（S55，使用者決定）：時速 BAIL_KILL_KMH 以上跳車摔死，BAIL_SAFE_KMH 以下不扣血、中間照速度扣（接近致死時扣到剩一點）；
// 人帶著車速的 TUMBLE_KEEP 往前滾、每秒少 TUMBLE_FRICTION；機車撞擊力道（被擋住的速度）換算時速超過 MOTO_THROW_KMH 就把人甩出去（走跳車那套）
const KMH = METERS_PER_UNIT * 3.6; // 單位/秒 → 公里/時
const BAIL_KILL_KMH = 80;
const BAIL_SAFE_KMH = 20;
const BAIL_MAX_DAMAGE = 0.9; // 剛好低於致死時速時扣幾成血
const TUMBLE_KEEP = 0.5;
const TUMBLE_FRICTION = 4;
const MOTO_THROW_KMH = 35;
const LAND_SHAKE_MIN = 0.6; // 落地往下速度超過這個才震鏡頭（S50）
const LAND_SHAKE = 0.012; // 落地每單位／秒震多大
const CRASH_SHAKE = 0.006; // 撞擊每單位/秒震多大（弧度）
const NAPE_AIM = 0.12; // 準心離後頸紅點幾弧度內，左鍵就往後頸射繩（S188）
const ZIP_SPEED = 18; // 左鍵射後頸那條繩子把人直直拉過去的速度
const TITAN_BODY_R = 2.2; // 鉤索飛行時巨人身體擋人的圓柱半徑（後頸在中心後 1.2，NAPE_REACH 3 砍得到）
const NAPE_HOOK = 20; // 離後頸多近才射得到（約 75 公尺）
const NAPE_BACK = Math.PI / 3; // 要在巨人背後左右各 60 度內
const NPC_PLAYER_CHANCE = 0.15; // 電腦怪獸挑目標時把玩家列進去的機率（S188）
const NPC_TITAN_REACH = 5; // 電腦巨人走到離目標多近開始爆發
const NPC_VENT_R = 12; // 電腦巨人蒸氣爆發的半徑
const NPC_VENT_RANGE = 12; // 離目標這麼近就爆發（跟半徑一樣，炸得到目標）
const NPC_VENT_EVERY = 7; // 幾秒爆發一次
const TITAN_GROW = 1.5; // 巨人變身後幾秒長到原大（S188）
const SHAKE = 0.035; // 爆炸在旁邊時鏡頭震多大（弧度，越遠越小）
const SHAKE_RANGE = 5; // 多遠以內會震
const FIRE_HOT = new THREE.Color('#ffd23a');
const FIRE_COOL = new THREE.Color('#d8320c');
const BLAST_PUSH = 6; // 轟爆的車往外飛多快（被撞開的車照 slide 的摩擦停下）
const BURNT = new THREE.Color('#2a2622'); // 轟爆的車燒黑（乘在貼圖上）
const WHITE = new THREE.Color('#ffffff'); // 開一槍鏡頭往上跳多少（弧度）
const HOLE_MAX = 40;
const HOLE_SECONDS = 10;
const HOLE_SIZE = 0.035; // 約 13 公分
const FLASH_SECONDS = 0.05;
const KILL_WINDOW = 1.5; // 打中後這麼久內看到他倒地（他扣血、倒地、送回來要一兩個來回，慢的機器量到 0.7 秒），就算是自己打倒的（扣血是他自己算的，這邊只知道他倒了）
// 射擊判斷用的細東西：紅綠燈桿、路燈桿（金屬）、樹幹、花台（水泥）——半寬與高
const POLE_HIT = { r: 0.06, signal: 1.1, lamp: 2 };
const TREE_HIT = { r: 0.1, top: 1.2 };
const PLANTER_HIT = { r: 0.3, top: 0.15 }; // 被打往後退多遠（約 30 公分；0.15 時一拳就退出拳頭範圍、連打不到，瀏覽器實測抓到）
// 死亡鏡頭：從屍體旁拉高、往後退，同時繞著屍體轉
const DEATH_CAM_FROM = { r: 0.8, h: 0.4 };
const DEATH_CAM_TO = { r: 2.6, h: 2 };
const DEATH_CAM_SPIN = 0.35; // 弧度/秒
const SYNC_STALE = 1; // 不是主機時，這麼久沒對上主機的車流就自己撞開車（使用者決定：單資料重抓、路網不同時照樣有手感）
// 叫車（S131）：停在人旁邊多遠（左右、前後）、被推開超過多少就換下一個位置
const SUMMON_SIDE = 0.9;
const SUMMON_AHEAD = 1.4;
const SUMMON_SLACK = 0.5;
const SUMMON_BODY = { heli: { len: 1.2, w: 1.2 }, plane: { len: 1.2, w: 1.5 }, tank: { len: 1, w: 0.45 }, jet: { len: 0.9, w: 0.8 } }; // 叫特殊載具（S144）找空位用的半長半寬：直升機看旋翼、飛機看翼展
const SUMMON_MATCH = 3; // 不是主機時認主機停的那台：送出後到收到這段時間車可能滑了一點（跳車下車時更多）
const SUMMON_LOST = 2; // 秒：不是主機時送出叫車後這麼久還沒看到那台，就當主機沒收
const MAX_PARKED = 60; // 主機最多替別人停幾台車（不然一個分頁狂送停車就讓主機的車流卡住）
// 甩尾（S30）：側滑超過 SKID_SLIP 才在兩個後輪畫輪胎痕；最多 SKID_MAX 段（舊的被覆寫），SKID_SECONDS 秒淡成路面色
const SKID_SLIP = 1.5;
const SKID_MAX = 400;
const SKID_SECONDS = 10;
const SKID_WIDTH = 0.06; // 約 22 公分
const SKID_COLOR = new THREE.Color('#1A1A1A');
// 郊區草地（S38）：車速壓到 GRASS_SPEED（超過的每秒少 GRASS_DRAG），後輪濺泥巴（最多 MUD_MAX 顆，每顆活 MUD_LIFE 秒）
const GRASS_SPEED = 5;
const GRASS_DRAG = 12;
const PEDAL_FALL = 0.8; // 騎腳踏車、滑板車朝人撞過去超過這個速度（約時速 11）就摔車（S159；原本照 KILL_SPEED 約時速 20，使用者撞了沒倒）
const BELL_FLASH = 0.2; // 按一下鈴 lt 送多久（S159）
const BELL_RANGE = 25; // 別人按腳踏車鈴，多遠內聽得到（S158）
const SCOOTER_ROUGH = 0.6; // 滑板車輪子小，草地沙灘上更慢（約時速 8）
const BICYCLE_ROUGH = 1.2; // 腳踏車離開鋪面（草地、沙灘）最快多少（約時速 16）
const MUD_MAX = 160;
const MUD_LIFE = 0.9;
const MUD_RATE = 5; // 每單位車速每秒濺幾顆
const MUD_GRAVITY = 12;
// 開車經過郊外地面（S38，使用者要不同地面濺不同的東西、車速也不同）：最高車速（null 不限）、濺起來的顆粒顏色、
// 每單位車速每秒幾顆、往上噴多高、重力（沙、葉子飄得久、掉得慢）
const GROUND_FX: Record<Ground | 'field', { speed: number | null; colors: string[]; rate: number; up: number; gravity: number }> = {
  field: { speed: GRASS_SPEED, colors: ['#5a3d22', '#6b4a2b', '#4a3420'], rate: MUD_RATE, up: 1, gravity: MUD_GRAVITY },
  grass: { speed: GRASS_SPEED, colors: ['#5a3d22', '#6b8f3a', '#4a3420'], rate: MUD_RATE, up: 1, gravity: MUD_GRAVITY },
  desert: { speed: 3.5, colors: ['#e8d19c', '#d9bf85', '#f0dcae'], rate: MUD_RATE * 2, up: 0.8, gravity: MUD_GRAVITY * 0.5 },
  gravel: { speed: null, colors: ['#9a958a', '#bdb7a8', '#6f6a60'], rate: MUD_RATE * 0.6, up: 1.3, gravity: MUD_GRAVITY },
  forest: { speed: 4.5, colors: ['#6b4f2a', '#8a6a2f', '#4f6b3a'], rate: MUD_RATE * 0.8, up: 0.9, gravity: MUD_GRAVITY * 0.35 },
  bamboo: { speed: 4.5, colors: ['#9fbf5a', '#c9cf7a', '#7d9a3e'], rate: MUD_RATE * 0.8, up: 0.9, gravity: MUD_GRAVITY * 0.3 },
  sand: { speed: 3.5, colors: ['#e8d6a2', '#d8c48c', '#f2e4bc'], rate: MUD_RATE * 2, up: 0.8, gravity: MUD_GRAVITY * 0.5 } // 沙灘（S132）同沙漠
};
// 聖地面板開著時的鏡頭（S38）：人物側邊多遠、往後多少、高度、看人物前方多遠，往旁邊轉多少弧度讓人物落在畫面左半邊
const AUTO_WALK_SECONDS = 2.5; // 走到動作點位最多花幾秒（遠的就走快一點）
const AUTO_WALK_GIVEUP = 6; // 走這麼久還沒到（被擋住）就直接站過去
const CLEAN_HAPPY = 8; // 掃完之後 NPC 😊 幾秒（S50-7）
const CLEAN_PRAY = 20; // 接著 🙏 幾秒，之後恢復
const CLEAN_AGAIN = 120; // 平常掃完的那座過幾秒才再髒
const NPC_HIT_WINDOW = 3; // 幾秒內被打三下變 😡
const BROOM_SHOW = 1.2; // NPC 旁邊的掃帚（世界座標）放大多少：柄長約 1.3 公尺
const BROOM_SIDE = 0.22; // 離 NPC 中心多遠
const NPC_HIT_PUSH = 0.06; // 被打退多遠
const NPC_BUMP = 0.32; // 人走到離 NPC 這麼近就算撞上去
const NPC_PUSH = 0.06; // 每次推開多遠
const NPC_LEASH = 1.2; // 最多被推離原位多遠
const DOVE_SECONDS = 5; // 鴿子飛多久消失
// 臨場模式時用第一人稱的動作：鏡頭跟著頭鞠躬、跪下（使用者要拜拜時第一人稱畫面跟著變化）；擲筊、燒金紙、木魚、念珠主角是道具，照樣第三人稱特寫
const HOME_THIRD = 0.75; // 住家裡第三人稱鏡頭離人多遠
const HOME_THIRD_UP = 0.06; // 再往上抬多少（2026-11-19 使用者：原本被牆擋住時一路抬到天花板，太高）
const IMMERSIVE_RITES: RiteKind[] = ['pray', 'pewpray', 'sit', 'pew', 'bow', 'kneel', 'palms', 'incense'];
const LIE_FACE = 0.1; // 躺椅上（S132）眼睛離椅背多遠（臉的厚度加一點）
const HIP_H = 0.17; // 人的胯高（場景單位，約 64 公分）：鞠躬時頭繞著它往前彎
const IMMERSIVE_BREATH = 5.5; // 臨場模式呼吸一次幾秒
const IMMERSIVE_SWAY = 0.006; // 呼吸起伏多少（場景單位，約 2 公分）
const RITE_DRAG = 0.008; // 拖曳一像素轉幾弧度
const RITE_ZOOM = [0.5, 3] as const; // 滾輪拉近拉遠的範圍
const JIAO_CAM = { dist: 0.55, up: 0.32, follow: 6 }; // 擲筊特寫：離落點多遠、多高、跟得多快
const JIAO_HOLD = 2.2;
// 燒金紙越肩鏡頭：在人物後方多遠、往右多遠、多高；看人物前方多遠、多高（手上的金紙約 0.15～0.25、爐口約 0.6）
const PAPER_CAM = { back: -0.15, side: 0.8, up: 0.4, ahead: 0.35, look: 0.33 }; // 越肩會被帽沿擋住手（截圖），改從側面拍 // 筊停穩後特寫再停幾秒（結果揭曉）
const RITE_CAM = { side: 1.2, back: 0.35, front: 1.4, up: 0.7, ahead: 0.45, shift: 0.25, follow: 4 }; // front 原本 0.9，坐著時人物塞滿畫面（使用者截圖）
// 稜堡腹地的地面顏色（S38，使用者選：SITE_GROUND）
const GROUND_DAY: Record<Ground, string> = { desert: '#e2c98f', forest: '#4f6b3a', bamboo: '#7d8a4a', grass: '#8fbf5a', gravel: '#c9c2ae', sand: '#e8d6a2' };
const GROUND_NIGHT: Record<Ground, string> = { desert: '#6b5d40', forest: '#26331d', bamboo: '#3a4024', grass: '#3d5228', gravel: '#56524a', sand: '#6a6047' };
const FLAT_SINK = 0.05; // 爆掉的輪胎那個角往下沉多少（約 19 公分；四個全爆整台貼地）
const REAR_AXLE = 0.4; // 後輪在車身中心後方多遠（車長約 1.2）
const REAR_TRACK = 0.22; // 兩個後輪各離中心線多遠（車寬約 0.6）
const DRIVE_STEP = 1 / 60; // 開車每格切成不超過這麼長的小步算
const CHASE_FOLLOW = 8; // 追車鏡頭每秒往目標位置靠近的比例
// 直升機（S35）
const HELI_RADIUS = 0.3; // 算腳下有沒有建築時機身多寬（太大的話貼著建築降落會停在半空）
const HELI_ENTER = 0.9; // 離直升機多近按 F 上得去
const HELI_EXIT = 0.6; // 下機站到機身左邊多遠
// 追機鏡頭：在機尾後多遠（distance）、多高（height），離地面、屋頂至少 floor，看向機頭前 ahead、高 lookY 的地方
const HOP_CAM = {distance:3.3,height:1.6,floor:.3,ahead:1,lookY:.35};
const HELI_CAM = { distance: 3.2, height: 1.3, floor: 0.15, ahead: 2, lookY: 0.3 };
const ROTOR_SPEED = 28; // 旋翼轉速（弧度／秒）
const RIDE_PITCH = [-0.75, 1.2] as const; // 當乘客：往上看到快正上方（打天上的直升機）
const NEEDLE_KMH = 200; // 第一人稱錶的滿刻度
const NEEDLE_ARC = 2.2; // 指針從正上方往左右各轉多少（弧度）
const LOOK_UP_MAX = 1.2; // 往上看時看的點最多抬到幾度（弧度，約 69 度；鏡頭在後下方，準心實際仰角約 70～80 度）
// 防空砲手（2026-11-17 使用者：八門舷側小砲同時操控、只防空、二戰空爆彈留黑煙）
const AA_PITCH = [-1.5, 0.25] as const; // 滑鼠上下看的範圍（負的往上）
const AA_CAM = { back: 14, up: 5, low: 1.5, minBack: 8 }; // 防空鏡頭（2026-11-17 使用者：原本在船尾砲手眼睛看不到全艦）：繞著軍艦中心（甲板上 up）往視線反方向退 back，往上看時鏡頭跟著往下、軍艦留在畫面下緣，最低到甲板上 low、水平至少退 minBack（往正上方看時不鑽進艦橋）
const AA_SPEED = 55; // 砲彈速度
const AA_RANGE = 90; // 沒經過飛機就在這麼遠空爆
const AA_RELOAD = 0.3; // 每門砲多久打一發（八門錯開）
const AA_SPREAD = 0.07; // 散布（弧度）：2026-11-17 使用者要整片天空都是砲煙才打得下一台，故意散
const AA_PROX = 1.2; // 近炸引信：貼這麼近經過才炸（其他照定時引信前後散開炸，天上才一片砲煙，不是全擠在目標身上）
const AA_LETHAL = 2.5; // 炸點離目標這麼近才算打到（每發只扣 AA_DMG）
const AA_DMG = 15; // 一發空爆打到扣多少（累積到 VEHICLE_HP.air 300 才打下來，約 20 發；停火 WEAR_RESET 秒歸零）
const AA_TURN = 3; // 砲座每秒最多轉幾弧度
const AA_ARC = 1.9; // 砲座能從那一舷的正側面往前後轉多少（同舷的船頭到船尾都打得到、越過中線一點，另一舷打不到）
const AA_ELEV = 1.45; // 砲管最多抬多高
const AA_LOCK = 0.1; // 準心多近（弧度，約 6 度）的空中目標會被八門砲一起瞄
const AA_AIR = 1.5; // 離地這麼高以上才算空中目標
const HELI_PITCH = [-0.5, 1.2] as const;
const SHIP_GUN = 0.05; // 槍打軍艦：武器傷害的幾成（步槍 1.25、狙擊 5；WARSHIP_HP 300）
const SHIP_BLAST = { rocket: 25, grenade: 12 } as const; // 火箭（含坦克砲彈、直升機火箭、戰鬥機飛彈）、手榴彈炸到軍艦
const SHIP_SEA_SHELL = 30; // 小船的砲落在軍艦上
const DOOR_COLOR = { helm: '#4fb6ff', turret: '#ff9a3c', aa: '#c07bff' } as const; // 甲板入口光圈：掌舵藍、砲艙橘、防空紫
const DOOR_LABEL = { helm: '⚓ 掌舵', turret: '💥 砲艙', aa: '🎯 防空' } as const; // 開直升機時滑鼠上下看的範圍（比開車大：飛在高處要看得到下面）
const CAR_BOARD_SPEED = 0.5; // 別人的車慢到這個速度以下才上得去（當乘客）
const PILLAR_EVERY = 5; // 高架橋墩的間距
const RING_PIER = 0.2; // 環線橋墩擋車的半寬（畫出來的底部）
// 環狀線車廂（S83）：側牆離中心、門中心離車廂中心、門寬
const TRAIN_WALL = 0.46;
const TRAIN_DOOR_Z = 0.6;
const TRAIN_DOOR_W = 0.5;
const DOOR_SNAP = 0.4; // 離門中心這麼近就順著對準門口走進走出（門口只比人寬一點，要剛好對準很難）
const BED_HALF = 0.65; // 道床半寬（addRail 畫 1.3 寬）：月台邊跳下軌道後走得到的範圍
const RAIL_PIER = 0.36; // 鐵路橋墩柱寬（addRail）
const RAIL_DECK = 0.24; // 道床在軌面下多厚（addRail）
const RAIL_TOP = 0.1; // 鋼軌頂在軌面上多高
const RAIL_THIRD = 2.5; // 車站裡第三人稱鏡頭往後多遠（雨棚、地下車站天花板底下）
interface TrainCar {
  g: THREE.Group;
  leaves: { m: THREE.Mesh; side: number; z: number; dz: number }[]; // 車門：哪一側、門中心、往哪邊滑開
}
const FLASH_MIN = 0.5; // 按一下 H 至少亮多久（秒）：別人每 0.1 秒才收一次狀態
const HEADLIGHT = { side: 0.2, up: 0.14, front: 0.62, size: 0.7 }; // 大燈離車中心左右、離路面、往前多遠，光暈多大（車身 1.2 × 0.6）
const PLANE_ENTER = 1.6; // 離小飛機多近可以按 F 上機
const fullMags = () => Object.fromEntries(GUNS.map((g) => [g, MAG[g]])) as Record<Gun, number>; // 每把彈匣裝滿（S73）
const PLANE_TOP = 0.6; // 小飛機機身多高（S74 子彈打得到的高度）
const PLANE_HIT_LOW = 0.47; // 機身底離人腳下這麼高以內才撞得到（約一個人高）
const PLANE_EXIT = 1.2; // 下機站到機身左邊多遠
const PLANE_BAIL_SPEED = 12; // 乘客從別人開的飛機跳機時帶的速度（S64：飛行速度沒同步，用約最慢的飛行速度）
// 飛機的追機鏡頭比直升機遠、高、往前下方看（直升機那組太近、平視，飛高了只看到天空）
const PLANE_CAM = { distance: 7, height: 2.5, floor: 0.3, ahead: 6, lookY: -0.5 };
// 開船（S139）：郵輪大、鏡頭退得遠也高；快艇同車的追車感
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const FAR_AIM_PER_PX = 0.06; // 艦砲落點視角：滑鼠移一像素落點動多少
const SHELL_MAX_RANGE = CANNON_SPEED ** 2 / SHELL_GRAVITY - 2; // 艦砲最遠（45° 平地射程），落點拖不出去
const DOOR_LABEL_RANGE = 25; // 軍艦入口光圈上的標籤多近才顯示（S147）
// 砲塔室的 matcap（S147）：左上亮、邊緣暗的漸層，地圖底下沒有光也看得出立體（整頁一張；測試環境沒有 canvas 回 null）
let roomMatcapTex: THREE.Texture | null = null;
function roomMatcap() {
  if (roomMatcapTex || typeof document === 'undefined') return roomMatcapTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(24, 22, 4, 32, 32, 34);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#b9bcc0');
  grad.addColorStop(1, '#4a4d52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  roomMatcapTex = new THREE.CanvasTexture(c);
  roomMatcapTex.colorSpace = THREE.SRGBColorSpace;
  return roomMatcapTex;
}
const WARSHIP_CAM = { distance: 30, height: 12, floor: 0.4, ahead: 12, lookY: 2 }; // 掌舵軍艦（S147）：船長 24，鏡頭拉遠看得到整艘與前方
const BOAT_CAM: Record<BoatKind, typeof HELI_CAM> = {
  cruiser: { distance: 13, height: 5.5, floor: 0.4, ahead: 6, lookY: 1.2 },
  speedboat: { distance: 3.4, height: 1.3, floor: 0.3, ahead: 2.5, lookY: 0.4 }
};
const BOAT_TOP: Record<BoatKind, number> = { cruiser: 4.6, speedboat: 0.75 }; // 船身多高（打得到、名牌在上面）
const BOAT_STEP = 1 / 60; // 開船切小步（同開車的 DRIVE_STEP）
const PLANE_ROAM = 120; // 飛機能飛出走路範圍多遠
const PLANE_RETURN = 20; // 沒人開、停在停機位以外多久就開回停機位
const PLANE_RESPAWN = 30; // 墜毀後幾秒停機坪換一台
const DECK_LEVEL = 0.6; // 腳下高過這個就是在高架上（地面約 0、人行道 0.05、環線 1.2、橫貫線 2.6）
const TRUNK_PIER = 0.1; // 橫貫線在街道上的橋墩半寬（S128 起是門形橋墩的柱子，立在兩側人行道緣）
const HELI_TILT = 0.22; // 全速往前時機頭往下壓多少（弧度）
const HELI_HALF_LEN = 1.15; // 機身加尾桿的半長、半寬（擋人擋車、子彈打不打得到）；方框中心在機身中心往後 HELI_BOX_BACK
const HELI_HALF_W = 0.32;
const HELI_BOX_BACK = 0.3;
const HELI_BODY = { len: HELI_HALF_LEN, w: HELI_HALF_W }; // 撞人用的機身（S97），同 heliBox
const HELI_ID = 1e6; // planeLast 裡別人的直升機編號＝連線編號＋這個，不跟他的飛機搶同一格
const HELI_TOP = 0.85; // 機身多高（旋翼上緣以下）
const HELI_HIT = 0.5; // 火箭爆炸離機身中心多遠（再加爆炸半徑）算擊落
const HELI_POINTS = [0.85, 0, -0.8, -1.45]; // 碰撞檢查的點：機頭、機身中心、尾桿、尾翼（沿機頭方向離中心多遠）
const HELI_PROP_R = 0.35; // 機身碰路燈桿、樹幹、花台時多寬
const HELI_JUMP_OUT = 0.5; // 空中跳機時從機身左邊多遠出去
const HELI_RESPAWN = 30; // 被擊落後幾秒停機坪上再出現一台（使用者沒指定，先抓 30 秒）

// 送給別人的座標取到小數兩位
const r2v = (v: THREE.Vector3): [number, number, number] => [Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100, Math.round(v.z * 100) / 100];

/** 直升機機身加尾桿的軸對齊外框（照機頭方向），四邊再加 r。 */
function heliBox(s: { x: number; z: number; heading: number }, r: number): Box {
  const fx = Math.sin(s.heading);
  const fz = Math.cos(s.heading);
  const cx = s.x - fx * HELI_BOX_BACK;
  const cz = s.z - fz * HELI_BOX_BACK;
  const ex = Math.abs(fx) * HELI_HALF_LEN + Math.abs(fz) * HELI_HALF_W + r;
  const ez = Math.abs(fz) * HELI_HALF_LEN + Math.abs(fx) * HELI_HALF_W + r;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez };
}
const CHASE_DRIFT_FOLLOW = 3; // 拉手煞車時
const CHASE_PITCH = [-0.25, 0.9] as const; // 開車時滑鼠上下看的範圍（弧度，正的是鏡頭抬高往下看）
const CHASE_SLIDE = 0.5; // 側滑時追車鏡頭往行進方向偏多少（0 只看車頭、1 只看行進方向），車身打橫才看得出來
// 跳躍（S30）：只是眼高的拋物線，約 0.5 秒落地、最高約 1 公尺；碰撞照舊只看 2D 方框，跳不上建築
const JUMP_SPEED = 2.15;
const GRAVITY = 8.6;
// 手機「前往」（S31）：站在門那面外面 TRAVEL_GAP（約 2 公尺），門朝哪面看 doorSide（n 是 −z）
const TRAVEL_GAP = 0.55;
// 頂樓跳傘（S36）：電梯效果幾秒（CityView 的樓層數字照這個跳）、上頂樓站在離屋頂邊緣多遠、開傘後 A／D 轉多快（弧度/秒）
export const ELEVATOR_SECONDS = 1.6;
const ROOF_INSET = 0.2;
const CHUTE_TURN = 1.2;
const PEER_LIFT_SNAP = 2; // 別人的離地高度一次差這麼多就直接跳過去
const PEER_AIRBORNE = 1; // 別人離地這麼高（頂樓、空中）就不擋人、不擋車流（跳躍最高約 0.27）
// 同步點與樹叢落地（S36）：剛搭電梯上頂樓時鏡頭繞著人轉一圈（同步點，按任何鍵跳過）；不開傘落進樹冠、花台時噴出葉子
const SYNC_SECONDS = 3;
const SYNC_RADIUS = 1.6;
const SYNC_HEIGHT = 0.9;
const LEAF_COUNT = 80;
const LEAF_SECONDS = 1.6;
const LEAF_COLORS = ['#3f8a3a', '#5fae48', '#8cc84b', '#e86a8a', '#f2c230'];
// 補血零食（S36-6）：比真實大很多才看得到；在地上浮多高、剛掉出來彈多高、轉多快（弧度/秒）；
// 撿到時飛進身上幾秒、頭上的字留幾秒（都是真實秒數，畫面卡時 dt 會被夾住）
const SNACK_SIZE = 0.09;
const SNACK_LIFT = 0.12;
const SNACK_POP = 0.45;
const SNACK_SPIN = 2.5;
const SNACK_FLY = 0.35;
const SNACK_OUT = 0.7; // 彈到離落點多遠（不然一落地就撿到，沒有走過去撿的感覺）
const SNACK_READY = 0.6; // 彈出來這麼久之後才撿得到
const HEAL_TAG_SECONDS = 1.4;
// 俯瞰與行走的相機、霧：行走時近處要看得清楚（near 小），遠處早點淡出
interface View {
  fov: number;
  near: number;
  far: number;
  fogNear: number;
  fogFar: number;
}
const ORBIT_VIEW: View = { fov: 45, near: 0.5, far: 1000, fogNear: 180, fogFar: 460 };
const FIREWORK_OFFSHORE = 60; // 煙火發射區離海岸線多遠（S137）
const FIREWORK_GAP = 0.5; // 兩格之間超過這麼多遊戲分鐘就不發煙火聲
const WALK_VIEW: View = { fov: 70, near: 0.05, far: 300, fogNear: 25, fogFar: 110 };
const FLY_VIEW: View = { fov: 70, near: 0.1, far: 1000, fogNear: 150, fogFar: 450 }; // 開飛機（S40-3）：飛高了用走路的霧，地面整片淡成天空色
// 行走的視角以水平 90° 為準換算垂直 fov（夾在 45°～70°）：寬畫面固定垂直 70° 時水平會到 120°，邊緣像魚眼一樣拉長
const WALK_HFOV = 90;
function walkFov(aspect: number) {
  const v = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(WALK_HFOV / 2)) / aspect));
  return THREE.MathUtils.clamp(v, 45, WALK_VIEW.fov);
}
const MOVE_KEYS: Record<string, [number, number]> = {
  KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0],
  KeyA: [0, -1], ArrowLeft: [0, -1], KeyD: [0, 1], ArrowRight: [0, 1]
};
// 按著的移動鍵加總成 [前後, 左右]
function moveInput(keys: Set<string>): [number, number] {
  let fw = 0;
  let st = 0;
  for (const k of keys) {
    const m = MOVE_KEYS[k];
    if (!m) continue;
    fw += m[0];
    st += m[1];
  }
  return [fw, st];
}
// 照視線（只取水平）把前後、左右換成世界方向的單位向量；都沒按是 0
function moveDir(look: THREE.Vector3, fw: number, st: number): Point {
  const f = look.clone().setY(0).normalize();
  const dx = f.x * fw - f.z * st;
  const dz = f.z * fw + f.x * st;
  const len = Math.hypot(dx, dz) || 1;
  return { x: dx / len, z: dz / len };
}
export const isEditable = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

const typeColor = (t: IssueType) => new THREE.Color(TYPE_COLORS[t as keyof typeof TYPE_COLORS] ?? '#999999');
// 空地地基：類型色往白混 35%（圖例用 Story 的）
const lotColor = (t: IssueType) => typeColor(t).lerp(new THREE.Color('#ffffff'), 0.35);
export const LOT_COLOR = '#' + lotColor('story').getHexString();

// 路燈光暈：中間亮、往外淡掉的圓（畫在 canvas 上當貼圖），不然看起來是一塊硬邊的圓盤
function glowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

// 載入一個 glb：每個 mesh 的節點位移烘進幾何，材質只留貼圖、顏色、透明度（場景自己建 Lambert 材質）
async function loadMeshes(loader: GLTFLoader, url: string): Promise<KitMesh[]> {
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  const meshes: KitMesh[] = [];
  gltf.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const src = o.material as THREE.MeshStandardMaterial;
    meshes.push({
      name: o.name,
      geo: o.geometry.clone().applyMatrix4(o.matrixWorld),
      map: src.map,
      color: src.color.clone(),
      opacity: src.transparent ? src.opacity : 1
    });
    o.geometry.dispose();
    src.dispose();
  });
  return meshes;
}

// 建築模型、街景裝飾的幾何與貼圖（每次重建用的是 clone，這裡放的是原件）
function disposeKit(kit: Record<string, KitMesh[]>) {
  for (const meshes of Object.values(kit)) {
    for (const m of meshes) {
      m.geo.dispose();
      m.map?.dispose();
    }
  }
}

// 整個 glTF 場景（角色）：幾何、材質、貼圖（連同解碼的 ImageBitmap）、骨架貼圖
function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) {
      (m.map?.image as ImageBitmap | undefined)?.close?.();
      m.map?.dispose();
      m.dispose();
    }
  });
}

// 槍的樣子（S35）：用方塊拼，沿 +x 是槍管；真實大小放大 1.5 倍（手槍 20 公分在城裡只有 0.05 單位，藏在建築後面幾乎看不到）
const GUN_PARTS: Record<HeldKind, [w: number, h: number, d: number, x: number, y: number, color?: string][]> = {
  pistol: [[0.08, 0.026, 0.02, 0, 0], [0.022, 0.045, 0.018, -0.025, -0.03], [0.018, 0.012, 0.016, -0.026, -0.058]],
  rifle: [[0.3, 0.035, 0.024, 0, 0], [0.025, 0.05, 0.02, -0.04, -0.035], [0.035, 0.06, 0.02, 0.03, -0.035], [0.09, 0.045, 0.022, -0.17, -0.005]],
  sniper: [[0.42, 0.03, 0.022, 0, 0], [0.025, 0.05, 0.02, -0.08, -0.035], [0.11, 0.05, 0.024, -0.24, -0.01], [0.12, 0.026, 0.026, -0.02, 0.035], [0.03, 0.035, 0.018, 0.0, -0.03]],
  // 火箭筒：長管扛在肩上、握把、前面露出的彈頭（換彈時是彈頭掉出去再裝回來）
  rocket: [[0.5, 0.055, 0.055, -0.05, 0], [0.025, 0.05, 0.02, -0.04, -0.05], [0.07, 0.04, 0.04, 0.23, 0]],
  // 小刀（S35）：銀色刀身、護手、木柄
  knife: [[0.11, 0.016, 0.004, 0.05, 0, '#c9ccd0'], [0.008, 0.032, 0.014, -0.006, 0, '#2f3237'], [0.05, 0.018, 0.013, -0.035, 0, '#5a3d28']],
  // 手榴彈（S35）：橄欖綠彈體、灰色握片（換彈時整顆掉下去、下一顆拿上來）
  grenade: [[0.035, 0.045, 0.035, 0, 0, '#4a5a3a'], [0.008, 0.03, 0.012, 0.014, 0.022, '#8a8d90']],
  // 火神機砲（S74）：模型載好前的方塊版，也是模型縮放的外框：粗槍管組、前面的箍、機匣、上面的提把、下面的彈箱
  minigun: [[0.3, 0.05, 0.05, 0.1, 0, '#2b2d30'], [0.02, 0.065, 0.065, 0.24, 0, '#55585c'], [0.16, 0.07, 0.07, -0.06, 0, '#3a3d33'], [0.1, 0.012, 0.012, -0.05, 0.055, '#2b2d30'], [0.07, 0.05, 0.06, -0.05, -0.06, '#4a5a3a']]
};
// 哪一塊是彈匣（換彈匣時掉出去再推回來）：手槍是握把底下那塊、步槍是前面那支、狙擊槍是槍身下那塊、手榴彈是整顆
const MAG_PART: Partial<Record<HeldKind, number>> = { pistol: 2, rifle: 2, sniper: 4, rocket: 2, grenade: 0 };
const STAB_SECONDS = 0.3; // 小刀刺出去再收回要多久
const STAB_REACH = 0.07; // 刺出去多遠（第一人稱；第三人稱兩倍）
const STAB_TILT = 0.5; // 刀尖往下壓多少（弧度）
const RELOAD_TILT = 0.7; // 換彈匣時槍沿槍管往側邊翻多少（弧度），彈匣那面朝鏡頭
const RELOAD_RAISE = 0.35; // 槍口抬起多少（弧度）
const RELOAD_SHIFT = new THREE.Vector3(-0.035, 0.015, 0); // 第一人稱往畫面中間、往上靠（鏡頭座標）；原本往下沉，槍跑出畫面、看不到彈匣
const MAG_DROP = 0.08; // 彈匣掉多遠（槍自己的座標，放大前）
// 武器模型（使用者挑的 Poly Pizza 模型，作者見 License.txt）：檔名、繞 y／z 轉多少讓槍管（刀尖）朝 +x、哪個節點是彈匣（換彈時掉出去）；
// 手槍、狙擊槍的模型彈匣沒分開，換彈只翻槍；手榴彈整顆就是彈匣
// drop：不要的節點（名字開頭比對；火神機砲是砲塔模型，拿掉底座、支架、彈箱只留槍）
// tip：模型只有一塊、彈頭沒分開時，槍口那端多長（占全長幾成）切出來當彈匣
const GUN_MODELS: Record<HeldKind, { file: string; yaw?: number; roll?: number; mag?: string; drop?: string[]; tip?: number }> = {
  pistol: { file: 'pistol', yaw: -Math.PI / 2 },
  rifle: { file: 'm4', mag: 'Mag' },
  sniper: { file: 'sniper' },
  rocket: { file: 'bazooka', yaw: -Math.PI / 2, mag: 'tip', tip: 0.2 },
  knife: { file: 'knife', roll: -Math.PI / 2 },
  grenade: { file: 'grenade', mag: 'Hand_grenade' },
  minigun: { file: 'minigun', yaw: Math.PI / 2, drop: ['Base1', 'Middle', 'AmmoBox'] }
};
let gunKit: Partial<Record<HeldKind, KitMesh[]>> = {}; // 載好的模型已轉正、縮到跟方塊版一樣長、中心對齊，還沒載好的照舊用方塊

// 轉正並縮到方塊版的外框：長度照 x、中心對齊，握把、槍口位置跟原本差不多（HELD_OFFSET、VIEW_OFFSET 不用改）
function fitGun(gun: HeldKind, all: KitMesh[]): KitMesh[] {
  const { yaw = 0, roll = 0, drop = [], tip } = GUN_MODELS[gun];
  const unwanted = (m: KitMesh) => drop.some((d) => m.name?.startsWith(d));
  for (const m of all) if (unwanted(m)) m.geo.dispose();
  let meshes = all.filter((m) => !unwanted(m));
  const rot = new THREE.Matrix4().makeRotationZ(roll).multiply(new THREE.Matrix4().makeRotationY(yaw));
  const box = new THREE.Box3();
  for (const m of meshes) {
    m.geo.applyMatrix4(rot).computeBoundingBox();
    box.union(m.geo.boundingBox!);
  }
  if (tip) {
    const cut = box.max.x - tip * (box.max.x - box.min.x);
    meshes = meshes.flatMap((m) => {
      const [rest, front] = splitTriangles(m.geo, (a, b, c) => Math.min(a.x, b.x, c.x) > cut);
      m.geo.dispose();
      return [{ ...m, geo: rest }, { ...m, name: 'tip', geo: front }];
    });
  }
  const target = new THREE.Box3();
  for (const [w, h, d, x, y] of GUN_PARTS[gun]) target.union(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, 0), new THREE.Vector3(w, h, d)));
  const s = (target.max.x - target.min.x) / (box.max.x - box.min.x);
  const from = box.getCenter(new THREE.Vector3());
  const to = target.getCenter(new THREE.Vector3()).setZ(0);
  const fit = new THREE.Matrix4().makeTranslation(to.x, to.y, to.z).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-from.x, -from.y, -from.z));
  for (const m of meshes) m.geo.applyMatrix4(fit);
  return meshes;
}

function gunModel(gun: HeldKind, scale = 1.5): THREE.Group {
  const g = new THREE.Group();
  const kit = gunKit[gun];
  if (kit) {
    // 每把自己 clone 幾何、建材質（dropModel 會釋放）；貼圖共用 gunKit 的原件
    for (const p of kit) {
      const m = new THREE.Mesh(p.geo.clone(), new THREE.MeshLambertMaterial({ map: p.map, color: p.color }));
      if (p.name && p.name === GUN_MODELS[gun]?.mag) m.name = 'mag';
      m.userData.y0 = 0;
      m.castShadow = true;
      g.add(m);
    }
    g.userData.kit = true;
  } else {
    GUN_PARTS[gun].forEach(([w, h, d, x, y, color], i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: color ?? (gun === 'pistol' ? '#2f3237' : gun === 'rocket' ? '#4a5a3a' : '#3a3d33') }));
      m.position.set(x, y, 0);
      if (i === MAG_PART[gun]) m.name = 'mag';
      m.userData.y0 = y;
      m.castShadow = true;
      g.add(m);
    });
  }
  g.scale.setScalar(scale);
  return g;
}

// three 射線打到那一面朝外的世界方向（建築是 InstancedMesh：先套 instance 自己的矩陣，它們有轉向和縮放）
function faceNormal(h: THREE.Intersection): THREE.Vector3 | undefined {
  if (!h.face) return undefined;
  const n = h.face.normal.clone();
  const mesh = h.object as THREE.InstancedMesh;
  if (mesh.isInstancedMesh && h.instanceId !== undefined) {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(h.instanceId, m);
    n.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(m));
  }
  return n.transformDirection(h.object.matrixWorld);
}

// 把槍放在角色右手附近、槍管朝角色前方（角色正面是 +z，槍管是 +x）
// 鉤索的刀（S188，使用者：雙刀、像美工刀）：深色握把加一片長刀片，刀片上斜斜的分段刻痕；沿 +x（同槍管）
function makeBlade(): THREE.Group {
  const g = new THREE.Group();
  const box = (w: number, h: number, d: number, x: number, color: string, y = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, 0);
    g.add(m);
    return m;
  };
  box(0.06, 0.022, 0.018, 0, '#2c2f33'); // 握把
  box(0.012, 0.03, 0.022, 0.033, '#55595e'); // 護手
  box(0.2, 0.024, 0.003, 0.14, '#d7dbe0'); // 刀片
  for (let i = 0; i < 6; i++) box(0.002, 0.026, 0.0035, 0.06 + i * 0.03, '#7d838a').rotation.set(0, 0, 0.5); // 分段刻痕
  return g;
}

function placeHeld(obj: THREE.Object3D, root: THREE.Object3D) {
  obj.position.copy(HELD_OFFSET).applyAxisAngle(UP, root.rotation.y).add(root.position);
  obj.rotation.set(0, root.rotation.y - Math.PI / 2, 0);
}

// 殘骸：每塊材質的顏色換成燒黑（直升機、小飛機）
function burn(obj: THREE.Object3D) {
  obj.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.material as THREE.MeshLambertMaterial).color.copy(BURNT);
  });
}

// 移出場景並釋放（槍的方塊、材質都是自己建的）
// OFFICE（S162）的房間與招牌：同 dropModel，另外放掉 canvas 貼圖（userData.disposeMap）；材質有共用，Set 去重
function dropOfficeObject(scene: THREE.Scene, obj: THREE.Object3D) {
  scene.remove(obj);
  const mats = new Set<THREE.Material>();
  obj.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    m.geometry.dispose();
    const mt = m.material as THREE.MeshBasicMaterial;
    if (m.userData.disposeMap) mt.map?.dispose();
    mats.add(mt);
  });
  mats.forEach((m) => m.dispose());
}

function dropModel(scene: THREE.Scene, obj: THREE.Object3D) {
  scene.remove(obj);
  obj.traverse((m) => {
    if (m instanceof THREE.Sprite) return releaseCanvasMaps(m.material);
    if (!(m instanceof THREE.Mesh || m instanceof THREE.Line || m instanceof THREE.Points)) return;
    if (m instanceof THREE.SkinnedMesh) m.skeleton.dispose();
    m.geometry.dispose();
    releaseCanvasMaps(m.material);
  });
}

// 手上的槍（自己與別人共用）：換了才換模型，沒拿槍回 null
type Held = { gun: HeldKind; obj: THREE.Object3D };
function swapHeld(scene: THREE.Scene, held: Held | null | undefined, gun: HeldKind | null): Held | null {
  // 模型載好前拿的方塊槍，載好後換成模型
  if (held?.gun === gun && !!held.obj.userData.kit === !!gunKit[gun]) return held;
  if (held) dropModel(scene, held.obj);
  if (!gun) return null;
  const obj = gunModel(gun, 1);
  scene.add(obj);
  return { gun, obj };
}

// 角色：骨架動畫的 glTF 場景、動作（站／走／跑／跳）、目前的動作；自己和別人（S32）共用
interface Rig {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<AvatarPose, THREE.AnimationAction>;
  pose: AvatarPose;
}

// 倒著播的動作（S195 爬起來＝倒地倒著播）：每條軌道的時間反過來、關鍵影格照新時間重排
function reversedClip(clip: THREE.AnimationClip): THREE.AnimationClip {
  const tracks = clip.tracks.map((t) => {
    const r = t.clone();
    const n = t.times.length;
    const size = t.values.length / n;
    for (let i = 0; i < n; i++) {
      r.times[i] = clip.duration - t.times[n - 1 - i]!;
      for (let k = 0; k < size; k++) r.values[i * size + k] = t.values[(n - 1 - i) * size + k]!;
    }
    return r;
  });
  return new THREE.AnimationClip(`${clip.name}-reversed`, clip.duration, tracks);
}

// 載入一個角色：縮到 AVATAR_HEIGHT、投影子、先站著
async function loadRig(name: Avatar): Promise<Rig> {
  const gltf = await new GLTFLoader().loadAsync(avatarModelUrl(name));
  const root = gltf.scene;
  root.scale.setScalar(AVATAR_HEIGHT / new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y);
  root.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
  const mixer = new THREE.AnimationMixer(root);
  const action = (clip: string) => mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, clip)!);
  // 開傘（S36）：模型沒有拉傘的動作，用雙手舉高的 holding-both
  const actions = {
    idle: action('idle'), walk: action('walk'), sprint: action('sprint'), jump: action('jump'), die: action('die'),
    punch: action('attack-melee-right'), shoot: action('holding-right-shoot'), fall: action('fall'), chute: action('holding-both'),
    ride: action('drive'), pillion: action('sit'), // 摩托車（S43）：模型內建開車、坐著的動作
    // 被夜店保鏢推倒（S195）：跌坐用倒地那段另一份（同一個 clip 的 action 會共用、跟死掉搶），爬起來是倒地倒著播
    knock: mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, 'die')!.clone()),
    getup: mixer.clipAction(reversedClip(THREE.AnimationClip.findByName(gltf.animations, 'die')!))
  };
  // 跳躍動畫（0.5 秒）跟滯空時間差不多、倒地（S33）：都播一次停在最後一格
  for (const once of [actions.jump, actions.die, actions.punch, actions.shoot, actions.knock, actions.getup]) {
    once.setLoop(THREE.LoopOnce, 1);
    once.clampWhenFinished = true;
  }
  actions.idle.play();
  return { root, mixer, actions, pose: 'idle' };
}

// 降落傘（S36）：小圓傘（使用者試過長條形翼傘後選回圓傘），傘緣在頭上約 4 公尺、四條長傘繩拉到肩膀；原點在腳底，轉向跟著角色。
// 傘和繩掛在肩膀高度的 swing 底下，updateCanopy 讓它跟著加速度傾斜、平常輕輕晃——跟身體硬黏在一起看起來像長在頭上（使用者實測）
const CANOPY_RIM_Y = 1.5;
const CANOPY_SHOULDER = 0.36;
const CANOPY_TILT = 0.12; // 每單位加速度傾斜幾弧度
const CANOPY_TILT_MAX = 0.4;
const CHUTE_CAM_DISTANCE = 2.6; // 開傘時第三人稱鏡頭退遠一點，才看得到整頂傘
function makeCanopy(): THREE.Group {
  const cap = 0.35 * Math.PI;
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 16, 6, 0, Math.PI * 2, 0, cap),
    new THREE.MeshLambertMaterial({ color: '#e8452c', side: THREE.DoubleSide })
  );
  shell.scale.set(1, 0.5, 0.7);
  shell.position.y = CANOPY_RIM_Y - CANOPY_SHOULDER - 0.5 * Math.cos(cap) * 0.5;
  shell.castShadow = true;
  const rim = 0.5 * Math.sin(cap);
  const lines: number[] = [];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    lines.push(sx * rim * 0.7, CANOPY_RIM_Y - CANOPY_SHOULDER, sz * rim * 0.5, sx * 0.06, 0, 0);
  }
  const cords = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)),
    new THREE.LineBasicMaterial({ color: '#333333' })
  );
  const swing = new THREE.Group();
  swing.position.y = CANOPY_SHOULDER;
  swing.add(shell, cords);
  const g = new THREE.Group();
  g.add(swing);
  g.visible = false;
  g.userData = { last: null, tx: 0, tz: 0 };
  return g;
}

// 擺到人的位置並算傾斜：照前後兩格的位置算速度、加速度，換到傘自己的前後（x 軸）與左右（z 軸）；
// 轉彎時傘往彎的內側傾（離心力把人甩出去），加速時傘落在後面；再疊上一點左右前後的晃動
function updateCanopy(g: THREE.Group, x: number, y: number, z: number, heading: number, dt: number) {
  const d = g.userData as { last: { x: number; z: number; vx: number; vz: number; at: number } | null; tx: number; tz: number };
  g.position.set(x, y, z);
  g.rotation.set(0, heading, 0);
  const now = performance.now();
  // 收起來過（上一格太久以前）就從頭算，不然重新開傘那格會算出一個超大的加速度
  if (!g.visible || dt <= 0 || (d.last && now - d.last.at > 300)) d.last = null;
  if (!g.visible || dt <= 0) return;
  const vx = d.last ? (x - d.last.x) / dt : 0;
  const vz = d.last ? (z - d.last.z) / dt : 0;
  const ax = d.last ? (vx - d.last.vx) / dt : 0;
  const az = d.last ? (vz - d.last.vz) / dt : 0;
  d.last = { x, z, vx, vz, at: now };
  const ahead = ax * Math.sin(heading) + az * Math.cos(heading);
  const right = -ax * Math.cos(heading) + az * Math.sin(heading);
  const clamp = (n: number) => THREE.MathUtils.clamp(n * CANOPY_TILT, -CANOPY_TILT_MAX, CANOPY_TILT_MAX);
  const k = Math.min(1, dt * 3);
  d.tx += (-clamp(ahead) - d.tx) * k;
  // 本地 +x 是人的左手邊，rotation.z 為正時傘頂往右倒（往右彎時傘往右傾）
  d.tz += (clamp(right) - d.tz) * k;
  const t = now / 1000;
  g.children[0]!.rotation.set(d.tx + 0.05 * Math.sin(t * 1.3), 0, d.tz + 0.07 * Math.sin(t * 0.9));
}

function disposeCanopy(g: THREE.Group) {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
}

// 落進樹叢噴的葉子（S36）：一組 Points 重複用，每次落進去從落點重新噴
function makeLeaves(): THREE.Points {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(LEAF_COUNT * 3), 3));
  const colors = new Float32Array(LEAF_COUNT * 3);
  const c = new THREE.Color();
  for (let i = 0; i < LEAF_COUNT; i++) c.set(LEAF_COLORS[i % LEAF_COLORS.length]!).toArray(colors, i * 3);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, depthWrite: false }));
  pts.frustumCulled = false;
  pts.visible = false;
  return pts;
}

// 零食模型載好時做一次：幾何移到原點，三種共用一個縮放（保留模型間的大小差，最大的那個最大邊約 SNACK_SIZE × 2.2）；
// 三個 glb 的色票是同一張，只留一份
function fitSnackKit(kit: SnackKit) {
  const boxes = Object.values(kit).map((meshes) => {
    const box = new THREE.Box3();
    for (const km of meshes) {
      km.geo.computeBoundingBox();
      box.union(km.geo.boundingBox!);
    }
    return box;
  });
  const k = (SNACK_SIZE * 2.2) / Math.max(...boxes.flatMap((b) => b.getSize(new THREE.Vector3()).toArray()));
  let map: THREE.Texture | null = null;
  Object.values(kit).forEach((meshes, i) => {
    const center = boxes[i]!.getCenter(new THREE.Vector3()).negate();
    for (const km of meshes) {
      km.geo.translate(center.x, center.y, center.z).scale(k, k, k);
      if (!km.map) continue;
      if (!map) map = km.map;
      else if (km.map !== map) {
        (km.map.image as { close?: () => void } | undefined)?.close?.();
        km.map.dispose();
        km.map = map;
      }
    }
  });
}

// 補血零食的模型（原點在中間）：Food Kit 載好了用它（每次 clone 幾何，dropModel 會釋放），
// 還沒載好或載入失敗就用基本幾何拼的
function makeSnack(kind: Snack, kit: SnackKit | null): THREE.Group {
  const g = new THREE.Group();
  const meshes = kit?.[kind];
  if (meshes?.length) {
    for (const km of meshes) g.add(new THREE.Mesh(km.geo.clone(), new THREE.MeshLambertMaterial({ map: km.map, color: km.color })));
    return g;
  }
  const r = SNACK_SIZE;
  const part = (geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  if (kind === 'soda') {
    // 紅色鋁罐、銀色罐頂
    part(new THREE.CylinderGeometry(r * 0.55, r * 0.55, r * 1.7, 16), '#d8312f');
    part(new THREE.CylinderGeometry(r * 0.5, r * 0.55, r * 0.12, 16), '#c0c4c8', 0, r * 0.9, 0);
  } else if (kind === 'boba') {
    // 奶茶杯、底部一層珍珠、杯蓋、粗吸管
    part(new THREE.CylinderGeometry(r * 0.6, r * 0.48, r * 1.8, 16), '#d9b48a');
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      part(new THREE.SphereGeometry(r * 0.13, 6, 4), '#2a1a12', Math.sin(a) * r * 0.47, -r * 0.7, Math.cos(a) * r * 0.47);
    }
    part(new THREE.CylinderGeometry(r * 0.64, r * 0.64, r * 0.08, 16), '#ffffff', 0, r * 0.92, 0);
    part(new THREE.CylinderGeometry(r * 0.09, r * 0.09, r * 1.2, 8), '#e8452c', r * 0.15, r * 1.4, 0).rotation.z = -0.25;
  } else if (kind !== 'noodles') {
    // 還沒載好的包裝零食、瓶子：一個色塊
    const color = { bottle: '#7a2e1c', choco: '#6a3fb5', milk: '#f2c4dc', chips: '#e0b080' }[kind];
    part(new THREE.BoxGeometry(r * 1.1, r * 1.5, r * 0.6), color);
  } else {
    // 上寬下窄的紙杯、紅色腰帶、銀色杯蓋
    part(new THREE.CylinderGeometry(r * 0.8, r * 0.58, r * 1.3, 20), '#fafafa');
    part(new THREE.CylinderGeometry(r * 0.74, r * 0.66, r * 0.45, 20), '#d8312f');
    part(new THREE.CylinderGeometry(r * 0.86, r * 0.86, r * 0.05, 20), '#c0c4c8', 0, r * 0.67, 0);
  }
  return g;
}

// 城市居民（S53）：跟玩家同一套 Kenney Mini Characters（使用者要求），模型編號＝AVATARS 的順序
const RES_SEED = 53;
const RES_DOWN_GRACE = 2000; // 毫秒：主機的那包要多久才算到自己送的打倒（swiftshader 實測 1 秒多還沒算到；主機不認的話過了這段就站回來）
const NPC_REACH = 130; // 主機收別人「打倒居民」時，打的人最遠可以在多遠（狙擊槍射程 120）
type ResClip = 'walk' | 'run' | 'idle' | 'death';
const RES_CLIPS: Record<ResClip, string> = { walk: 'walk', run: 'sprint', idle: 'idle', death: 'die' };
const RES_POSE: Record<ResidentState, ResClip> = { walk: 'walk', back: 'walk', idle: 'idle', flee: 'run', down: 'death' };
type ResKit = { scene: THREE.Object3D; clips: THREE.AnimationClip[]; scale: number }[];
// 鉤索兵（S197）畫出來的樣子：角色、死掉的動作、繩子、下一次噴瓦斯的倒數
type ScoutView = { root: THREE.Object3D; mixer: THREE.AnimationMixer; die: THREE.AnimationAction; rope: THREE.Mesh; gas: number; dead: boolean };
interface ResRig {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<ResClip, THREE.AnimationAction>;
  pose: ResClip;
  model: number;
  shown: { x: number; z: number; heading: number };
}

// 一個居民：骨架照模板複製（幾何、材質共用，不能釋放），縮到 AVATAR_HEIGHT、投影子
function makeResRig(kit: ResKit[number], model: number, at: { x: number; z: number; heading: number }): ResRig {
  const root = cloneSkinned(kit.scene);
  root.scale.setScalar(kit.scale);
  root.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
  const mixer = new THREE.AnimationMixer(root);
  const actions = Object.fromEntries(
    (Object.keys(RES_CLIPS) as ResClip[]).map((k) => [k, mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, RES_CLIPS[k])!)])
  ) as Record<ResClip, THREE.AnimationAction>;
  actions.death.setLoop(THREE.LoopOnce, 1);
  actions.death.clampWhenFinished = true;
  actions.walk.play();
  return { root, mixer, actions, pose: 'walk', model, shown: { ...at } };
}

// 警察（S56-2）：用玩家同一套 Kenney 角色換成深藍制服、戴警帽（使用者選），警車是車款裡的 police
const COP_AVATARS: Avatar[] = ['male-a', 'female-c'];
const POLICE_VARIANT = CAR_MODELS.indexOf('police');
const CIVIL_VARIANTS = CAR_MODELS.map((_, i) => i).filter((i) => i !== POLICE_VARIANT);
const PATROL_REFILL = 8; // 沒人在被追時，主機每隔幾秒補一台警車回車流（補到 PATROLS 台）
const TAKEN_HOLD = 2; // 叫走的警車幾秒內主機那包還有也不畫回來
const COP_DAMAGE = 15; // 警察一槍扣多少血（玩家手槍是 34，兩名警察一起打太快死）
const COP_REMOVE = 10; // 倒地的警察多久後收掉
const WRECK_REMOVE = 15; // 炸爛、沒人的警車多久後收掉
const NAVY = new THREE.Color('#1d3461');
const OLIVE = new THREE.Color('#4b5a2a'); // 軍綠（S126 軍隊）
const ARMY_TILT = { len: 0.9, w: 0.45 }; // 坦克、飛彈車量地形傾斜的點離中心多遠（S143；履帶、輪子大約在這裡）
const TANK_LENGTH = 2.6; // 坦克全長含砲管（約 10 公尺）
// 戰鬥機的起落架（模型是收輪的飛行姿態）：鼻輪與兩個主輪，機頭 +z、原點在機身中心
const JET_GEAR = [[0, 0.5], [0.13, -0.12], [-0.13, -0.12]] as const;
const jetObject = (kit: KitMesh[]) => withGear(partsObject(kit), JET_GEAR, 0.08, 0.03);
const SEA_BLOB_LIFT = 0.15; // 海上的圓影抬多高（湧浪約 ±0.17，平均在 WATER_Y；太低整片被浪蓋住）
const HELI_BLOB_LEN = 2.3; // 直升機圓影的長（模型全長，heliModel 的 HELI_LENGTH）
const BLOB_MAX_LIFT = 60; // 離地超過這麼高，影子照這個高度偏（太陽低時才不會偏到幾百公尺外）
const JET_LENGTH = 1.8; // 戰鬥機全長：旁邊小飛機（2.4）像大型私人飛機（Gulfstream 約 30 公尺），F-16 約 15 公尺；三角翼又寬又深色，看起來比數字大，4.5、3、2.2 使用者都覺得比私人飛機大
const TANK_YAW = -Math.atan2(222, 163); // 模型（Poly by Google）整台斜放，砲管朝 (222, 163) 方向（量 glb 的砲管 Cylinder058 外框）；轉回朝 +z
// 警用直升機（S56-3）：3 星才派，在你上空繞（半徑 COPTER_ORBIT、離地 COPTER_ALT），每 COPTER_FIRE 秒發一枚火箭（火箭筒的飛彈與爆炸）；被炸下來 COPTER_RESPAWN 秒後再派
const COPTER_ORBIT = 7;
const COPTER_ALT = 9;
const COPTER_SPEED = 9;
const COPTER_FIRE = 4;
const COPTER_RANGE = 35; // 多遠以內才發火箭
const COPTER_SEE = 60; // 直升機看得到你的距離
const COPTER_RESPAWN = 30;
// 車上開槍時準心在畫面上的位置（NDC，2026-11-05）：追車鏡頭往車頭前的路面看，正中央開槍全打在車前地上；
// 改瞄中間偏上這點，預設大約水平。CityView 的 .crosshair--car 照它放（top = 50% − 0.4 × 50% = 30%），改這裡要一起改
const CAR_AIM = new THREE.Vector2(0, 0.4);
const SCREEN_CENTER = new THREE.Vector2(0, 0);
const HOMING_ANGLE = 0.12; // 開火時準心離警用直升機多少弧度內（約 7°）火箭會追著它飛
type CopClip = 'run' | 'aim' | 'idle' | 'down';
const COP_CLIPS: Record<CopClip, string> = { run: 'sprint', aim: 'holding-right-shoot', idle: 'idle', down: 'die' };
type CopKit = { scene: THREE.Object3D; clips: THREE.AnimationClip[]; scale: number }[];
interface CopRig {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<CopClip, THREE.AnimationAction>;
  pose: CopClip;
}
interface CruiserView {
  burnt?: boolean; // 畫成燒黑了（顏色回不去，別人的警車重複利用時要重建）
  obj: THREE.Object3D;
  lights: THREE.Object3D | null; // makePeerCar 另外加進場景的車頭燈（警車不開，收的時候要一起拿掉）
  lift: number;
  siren: THREE.Sprite[];
}

// 制服：角色的色票（一格一色）裡皮膚那幾格保留、其他（衣服、褲子、鞋）換成深藍，保留每格的明暗；只套在身體那塊（頭、臉、頭髮不動）
function policeTexture(src: THREE.Texture, uniform: THREE.Color = NAVY): THREE.Texture {
  const img = src.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const cw = canvas.width / 8;
  const ch = canvas.height / 4;
  // 皮膚：第 2 列（從 0 算）最左一格的淺膚色、第 3 列右邊三格的膚色
  const skin = (cx: number, cy: number) => (cy === 2 && cx === 0) || (cy === 3 && cx >= 5);
  const d = data.data;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (skin(Math.floor(x / cw), Math.floor(y / ch))) continue;
      const i = (y * canvas.width + x) * 4;
      const lum = (0.3 * d[i]! + 0.59 * d[i + 1]! + 0.11 * d[i + 2]!) / 255;
      const k = 0.55 + lum * 0.9;
      d[i] = Math.min(255, uniform.r * 255 * k);
      d[i + 1] = Math.min(255, uniform.g * 255 * k);
      d[i + 2] = Math.min(255, uniform.b * 255 * k);
    }
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = src.flipY;
  tex.colorSpace = src.colorSpace;
  tex.magFilter = src.magFilter;
  tex.minFilter = src.minFilter;
  return tex;
}

// 警察模板：身體換制服色票、頭上戴一頂深藍警帽（掛在 head 節點，跟著頭動）
// soldier（S126）：軍綠制服、頭上是鋼盔（半球）不是警帽
function makeCopTemplate(scene: THREE.Object3D, soldier = false) {
  let headMesh: THREE.Mesh | null = null;
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.name.startsWith('head-mesh')) headMesh = o;
    if (o.name.startsWith('body-mesh')) {
      const m = (o.material as THREE.MeshStandardMaterial).clone();
      if (m.map) m.map = policeTexture(m.map, soldier ? OLIVE : NAVY);
      o.material = m;
    }
  });
  const head = scene.getObjectByName('head');
  const hm = headMesh as THREE.Mesh | null;
  if (head && hm) {
    // 頭的外框換到 head 節點自己的座標（頭模型、head 節點各自有位移縮放，直接用幾何的外框帽子會飄在頭上、太大）
    scene.updateMatrixWorld(true);
    const world = new THREE.Box3().setFromObject(hm);
    const b = new THREE.Box3().setFromPoints([world.min, world.max].map((v) => head.worldToLocal(v.clone())));
    const w = b.max.x - b.min.x;
    const h = b.max.y - b.min.y;
    const cap = new THREE.Group();
    if (soldier) {
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(w * 0.54, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: OLIVE }));
      helmet.scale.y = 0.75; // 扁一點，蓋住頭髮
      helmet.position.set((b.min.x + b.max.x) / 2, b.max.y - h * 0.42, (b.min.z + b.max.z) / 2);
      helmet.castShadow = true;
      head.add(helmet);
      return;
    }
    const navy = new THREE.MeshLambertMaterial({ color: NAVY });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.56, h * 0.28, 16), navy);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h * 0.04, w * 0.35), navy);
    brim.position.set(0, -h * 0.12, w * 0.5);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h * 0.1, h * 0.02), new THREE.MeshLambertMaterial({ color: '#f2c94c' }));
    badge.position.set(0, 0, w * 0.53);
    cap.add(crown, brim, badge);
    cap.position.set((b.min.x + b.max.x) / 2, b.max.y - h * 0.06, (b.min.z + b.max.z) / 2);
    cap.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
    head.add(cap);
  }
}

function makeCopRig(kit: CopKit[number]): CopRig {
  const root = cloneSkinned(kit.scene);
  root.scale.setScalar(kit.scale);
  root.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
  const mixer = new THREE.AnimationMixer(root);
  const actions = Object.fromEntries(
    (Object.keys(COP_CLIPS) as CopClip[]).map((k) => [k, mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, COP_CLIPS[k])!)])
  ) as Record<CopClip, THREE.AnimationAction>;
  actions.down.setLoop(THREE.LoopOnce, 1);
  actions.down.clampWhenFinished = true;
  actions.idle.play();
  return { root, mixer, actions, pose: 'idle' };
}

// 警察、士兵（S126）換動作
function setCopPose(rig: CopRig, pose: CopClip) {
  if (pose === rig.pose) return;
  rig.actions[pose].reset().play().crossFadeFrom(rig.actions[rig.pose], 0.2, false);
  rig.pose = pose;
}

// 換動作：交叉淡入
function setPose(rig: Rig, pose: AvatarPose) {
  if (pose === rig.pose) return;
  rig.actions[pose].reset().play().crossFadeFrom(rig.actions[rig.pose], 0.2, false);
  rig.pose = pose;
}

// 摩托車轉彎往內傾（S43）：照這格實際從 from 轉到 to 多少，平滑跟上
// 每秒跟上的比例：原本 8（約 0.13 秒），2026-11-06 使用者回報第一人稱傾得太快會頭暈，改 3（約 0.33 秒）；騎士動作同一個值
const LEAN_FOLLOW = 3;
function followLean(cur: number, from: number, to: number, speed: number, dt: number): number {
  const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return cur + (lean(turn / dt, speed) - cur) * Math.min(1, dt * LEAN_FOLLOW);
}

// 坐在摩托車上（S43）：腳底在車的路面高度 y 往上 SEAT_Y、往後 back，跟著車身傾斜 tilt（繞車頭方向、正的往右）——
// 車是繞路面傾斜的，人要一起繞路面那一點轉，不然傾斜時人跟車分開
function placeSeated(rig: Rig, s: { x: number; z: number; heading: number }, y: number, tilt: number, back: number, seatY = SEAT_Y) {
  const h = s.heading;
  const side = -Math.sin(tilt) * seatY; // 往左（+x 是車的左邊）偏多少
  rig.root.position.set(s.x - Math.sin(h) * back + Math.cos(h) * side, y + Math.cos(tilt) * seatY, s.z - Math.cos(h) * back - Math.sin(h) * side);
  rig.root.rotation.set(0, h, tilt); // XYZ：先繞自己的前後軸傾，再轉到車頭方向
}

// 自己頭上的泡泡：0 大小的錨點（CSS2D 會把元素中心對到那一點），泡泡用 CSS 往上長
function bubbleAnchor() {
  const el = document.createElement('div');
  el.className = 'city-bubble-anchor';
  const bubble = document.createElement('div');
  bubble.className = 'city-bubble';
  bubble.hidden = true;
  el.append(bubble);
  return new CSS2DObject(el);
}

// 車輪底部貼地要抬多高：模型原點不在輪子底
function carLift(meshes: KitMesh[]) {
  const bottom = Math.min(
    ...meshes.map((km) => {
      km.geo.computeBoundingBox();
      return km.geo.boundingBox!.min.y;
    })
  );
  return -bottom * CAR_SCALE;
}

function disposeModels(set: ModelSet) {
  disposeKit(set.meshes);
  for (const tex of Object.values(set.accents)) tex.dispose();
}

// orbit 俯瞰；choose 按了「走進城市」、等著點地面選落腳處；walk 第一人稱行走
export type CityMode = 'orbit' | 'choose' | 'walk';

/** 賽道計時（S88-3）：第幾圈、這圈跑了多久（毫秒）、過了幾個檢查點、上一圈與這趟最佳（還沒有是 null）。 */
export interface LapTimer {
  kind: TrackKind;
  lap: number;
  time: number;
  gate: number;
  gates: number;
  last: number | null;
  best: number | null;
}

export interface CitySceneEvents {
  hopNotice?: (text:string)=>void;
  hopCrash?: ()=>void;
  // 模型載入進度（S75）：done／total 組，載入失敗的也算完成；建構時就會開始發
  loading: (done: number, total: number) => void;
  // 點到建築（單號）；點到空白處給 null
  pick: (key: string | null) => void;
  // 滑過建築時給 tooltip 用的資料與容器內座標；離開建築給 null
  hover: (b: Building | null, x: number, y: number) => void;
  // 警方戰鬥機鎖你（S179）：0 沒在鎖、1 鎖定中、2 鎖上了、3 飛彈在追；有變才發
  policeLock?: (lv: LockWarn) => void;
  // 模式或游標鎖定變了（行走時 locked 為 false 代表要點一下畫面才能轉頭）
  mode: (mode: CityMode, locked: boolean) => void;
  // 上下車提示變了：enter 附近有車可以按 F 上車、drive 正在開車（按 F 下車）、null 都不是
  car: (hint: CarHint) => void;
  temple: (kind: SiteKind) => void; // 在郊區聖地的平台上按了 E（S38）
  jiaoLanded: () => void; // 自己擲的筊落地停穩了（S38：面板這時才揭曉結果）
  paperIn: () => void; // 自己燒的金紙進到金爐、火冒起來了（S38：面板這時才出聲）
  templeAway: () => void; // 面板開著時走離了那座聖地（S38：CityView 收起面板）
  cleaning: (state: { progress: number; left: number; tool: boolean; sweeping: boolean; wanted: boolean } | null) => void; // 在聖地打掃消通緝的進度（S50-7），不在打掃是 null
  lapTimer: (state: LapTimer | null) => void; // 賽道計時（S88-3）：開車順著方向衝過終點線開始，開出賽道範圍或下車給 null
  gossip?: () => void;
  civic?: () => void; // 市政大樓：俯瞰點大樓、2D 點廣場、走到大門口按 E（S130），CityView 開市政功能選單
  lab?: () => void; // 市郊高級實驗室（S193）：走到門口按 E，CityView 開實驗室課程
  springBoard?: () => void;
  beach: (near: boolean) => void; // 走到沙灘附近（S132，換成海浪環境音），離開給 false
  swim?: (status: SwimStatus | null) => void;
  seaAlert?: (kind:'warning'|'roar',monster:'kraken'|'leviathan') => void;
  seaDefeated?: (name:string,killer:number|null) => void;
  warshipSignal?: (kind: SignalKind, from: number) => void; // 軍艦（S147）：船上的人收到「需要裝填」「已裝填」
  seaSound?: (kind: 'cannon' | 'splash') => void;
  firework: (kind: 'launch' | 'boom', dist: number) => void;
  bell: (dist: number) => void; // 腳踏車按鈴（S158）：自己按的 dist 是 0，別人按的是離自己多遠 // 海上煙火升空／炸開（S137），dist 是離自己多遠（CityView 照它延遲、調音量）
  office?: (inside: boolean) => void; // 進出 OFFICE（S162）：HUD 收起武器
  ageGate?: () => void; // 第一次要進夜店（S195）：CityView 跳 18+ 年齡確認視窗，回答交給 answerAgeGate
  bouncer?: (what: 'busy' | 'shoved' | 'up') => void; // 保鏢（S195）：都在忙先擋著／被推倒了／爬起來了
  clubScreen?: (on: boolean) => void; // 夜店銀幕開關變了（S185）：手機的點歌分頁跟著顯示
  sanctuary: (kind: SiteKind | null) => void; // 走進、開進哪座聖地的平台（S38-6，環境音、收起武器的提示用），離開給 null
  // 死了（開始死亡畫面，S33）給怎麼死的（S36 跳傘摔死另外一種說法）、復活給 null
  death: (cause: DeathCause | null) => void;
  // 誰用什麼把自己弄死了（擊殺通知，CityView 送給大家）
  kill: (k: Kill) => void;
  // 血量變了（S35）：hurt 是這次是被打（畫面閃紅），回血、復活是 false
  hp: (hp: number, hurt: boolean) => void;
  // 手榴彈蓄力（S96）：0～1 是蓄到多少，null 是沒在蓄（投出或取消）；只給本地 HUD
  charge?: (power: number | null) => void;
  // 手上的武器或子彈變了（S35）：ammo 是每種槍彈匣裡剩幾發（S73 起備彈無限）、reloading 是正在換彈匣
  weapon: (weapon: Weapon, ammo: Partial<Record<Gun, number>>, reloading: boolean) => void;
  // 換槍選盤（S35-3）：按住 Tab 開著時 open，slot 是滑鼠指到的那格
  wheel: (open: boolean, slot: Weapon | null) => void;
  // 標記輪盤（按住 Alt）：開著時 open，slot 是滑鼠指到的那格；放開選了一格就發 ping（位置是按下 Alt 那刻準心對到的）
  pingWheel?: (open: boolean, slot: PingKind | null) => void;
  ping?: (kind: PingKind, at: { x: number; y: number; z: number }) => void;
  // 狙擊鏡開關（S35-3，按住右鍵）
  scope: (on: boolean) => void;
  // 頂樓跳傘的提示變了（S36）
  tower: (hint: TowerHint) => void;
  // 打中人（S35 射擊回饋）：kill 是打完一秒內看到他倒地
  hitMarker: (kill: boolean) => void;
  // 跟隨別人的視角（S49）：開始給他的連線編號，停止（含他離開、自己走進城市）給 null
  follow: (id: number | null) => void;
  // 通緝星數變了、或開始／停止閃（S56）
  wanted: (stars: number, evading: boolean) => void;
  // 變身怪獸（S126）：剩幾秒（每秒一次），變回人給 null
  // 城裡的怪獸（自己或別人變的，S126）：剩幾秒、血量、是不是自己、誰；沒有怪獸給 null（有變才發）
  kaiju?: (s: { left: number; hp: number; mine: boolean; name: string; energy: number; npc: boolean; titan: boolean; cool: number } | null) => void;
  // 想變身但已經有人在變身（S126 使用者決定：同時只能一個人，不然太亂）
  kaijuBusy?: () => void;
  // 按 C 叫車（S131）：ok 叫到了、wait 冷卻中（還要幾秒）、blocked 這裡不能叫、full 身旁沒有空位
  // 自己按牆上開關切了舞廳燈（2026-11-23）：CityView 沒開「跟著音樂」時提示去手機開
  disco?: (mode: DiscoMode) => void;
  // 料理鏡頭開關（S186）：CityView 料理中不顯示「點一下繼續走」
  cookCam?: (on: boolean) => void;
  // 客廳電視的歌單自己換到下一首（S184）：CityView 收下並同步給大家，大家同一首同一個進度
  tv?: (s: HomeTvState) => void;
  clubTv?: (s: HomeTvState) => void;
  drink?: (n: number, name: string) => void; // 吧檯點了一杯（S185）：第幾杯（醉的程度取整）、什麼酒
  blackout?: (on: boolean) => void; // 喝到斷片（S185）：CityView 畫面漸黑，送回家床上時收掉 // 夜店的歌單自己換到下一首（S185），同上
  summon?: (r: 'ok' | 'ride' | 'wait' | 'blocked' | 'full' | 'lost' | 'busy' | 'none', left?: number) => void;
  summonWheel?: (open: boolean, slot: SummonKind | null) => void; // 叫車輪盤（S144）
  ps6?: () => void; // 打開電玩小屋的 PS6 / PS5《GTA 6》電視畫面（S160）
  work?: () => void; // 二樓書桌電腦：快逃.jpg
  notebook?: () => void; // 一樓餐桌的筆記本（S171）
  rebuild?: (hud: RebuildHud | null) => void; // 擺盪重蓋（S189）進行中：第幾層、剛剛完美或太歪；null 是結束
  rebuilt?: (key: string, offsets: Offset[]) => void; // 擺盪重蓋蓋完：每層相對下一層的錯開量
  resetRebuild?: (key: string) => void; // 準心對到重蓋過的大樓按 L（管理員重置，CityView 判斷權限與確認）
  loot?: (bag: LootBag, owned: OwnedLoot, notice?: string) => void; // 好市多戰利品狀態變更（S160）
  promptLabel?: (label: string | null) => void; // 好市多／住家的動態提示文字變了（坐下、換台時 carHint 不變，畫面原本不會更新）
  rush?: (info: RushHud | null) => void;
  rushHit?: (cause: KnockCause) => void; // 被打回起點了：是被什麼打的（S180）
  rushBell?: (at: number) => void; // 自己按了開賣鈴：電腦時間 at 開搶，CityView 送給大家 // PS5 開賣搶購賽（S180）：只給在賣場裡的人，沒事是 null
}

const RUSH_SOLO = 999999; // 還沒連上（自己一個人）時自己在比賽裡的編號：不能是負的（負的是 NPC）

/** PS5 搶購賽的畫面資訊（S180）：winner 是連線編號、NPC 是負的，me 是自己的編號。 */
export interface RushHud {
  phase: RushPhase;
  left: number; // 集合：還有幾秒開跑；比賽中：還剩幾秒流標
  item: string | null;
  rank: number | null;
  total: number;
  winner: number | null;
  holder: number | null; // 生存模式：拿著 PS5 的人（同 winner 的編法）
  holderHp: number;
  holdLeft: number; // 再撐幾秒就贏
  me: number;
  dist: number;
}

// heli：直升機旁邊可以按 F 上機；pilot：開直升機中；ride：坐在別人開的直升機上（S35）
// plane：小飛機旁邊可以按 F 上機；flying：開飛機中（S40-3）
export interface RebuildHud { floor: number; total: number; flash: 'perfect' | 'miss' | null }
export type CarHint = 'hop' | 'warship-aa' | 'aa-gun' | 'warship-helm' | 'warship-steer' | 'warship-load' | 'room' | 'room-exit' | 'room-helm' | 'room-sight' | 'room-rack' | 'room-breech' | 'room-carry' | 'cannon' | 'gunnery' | 'sea-monster' | 'civic' | 'lab' | 'home-door' | 'home-console' | 'home-bed' | 'home-desk' | 'home-notebook' | 'home-chair' | 'home-use' | 'costco-door' | 'costco-lift' | 'rush-bell' | 'costco-ps5' | 'costco-gta6' | 'costco-snatch' | 'costco-checkout' | 'costco-hotdog' | 'army-drive' | 'army-fly' | 'gondola-board' | 'gondola-wait' | 'gondola-ride' | 'gondola-exit' | 'spring-board' | 'gossip' | 'enter' | 'drive' | 'heli' | 'pilot' | 'ride' | 'carride' | 'plane' | 'flying' | 'boat' | 'boating' | 'station' | 'platform' | 'transfer' | 'board' | 'train-stop' | 'temple' | `rite-${SpotId}` | 'tool' | 'sweep' | 'lounge' | 'cafe-seat' | 'lying' | 'office-door' | 'office-exit' | 'office-seat' | 'office-screen' | 'office-bar' | 'chair' | null;
// hit：被車撞、被打倒（S35 的朗讀都是「你倒下了」）；fall：跳傘摔死（S36）
export type DeathCause = 'hit' | 'fall' | 'drown';
// door 站在能上頂樓的門口、up／down 搭電梯中、roof 在頂樓、fall 自由落體、chute 開傘了；floors 是那棟蓋好的層數（空中是 0）
export type TowerHint = { phase: 'door' | 'up' | 'down' | 'roof' | 'fall' | 'chute'; floors: number } | null;

// 頂樓跳傘（S36）：搭電梯中（start 是 performance.now()，跟 CityView 的樓層數字一樣照真實時間，畫面卡的時候 dt 會被夾住）、站在頂樓、在空中
type Tower = { phase: 'up' | 'down'; b: Building; start: number } | { phase: 'roof'; b: Building } | { phase: 'air'; fall: Fall };

// 一個街道家具 instance：位置、三軸縮放、（要逐個上色時）顏色
interface Decor {
  x: number;
  y: number;
  z: number;
  sx?: number;
  sy?: number;
  sz?: number;
  // 繞 y 軸轉幾弧度（房子的牆要朝外）
  ry?: number;
  rx?: number; // 再繞自己的 x 軸（環狀線的坡：正的是 +z 那頭往下）
  color?: THREE.Color;
}

// 別人（S32）：state 是收到的、shown 是畫出來的（每格往 state 靠近）；rigName 是要的角色（載入中 rig 還是 null）
const COOKING_ARM_AXIS = new THREE.Vector3(1, 0, 0);

interface Peer {
  state: PeerState;
  shown: { x: number; z: number; heading: number };
  motion: Motion; // 兩則之間量的速度，畫的時候往前推（每秒只收十則，不推的話載具走走停停）
  at: number; // 收到 state 的時間（秒）
  tag: CSS2DObject; // 名牌：裡面是 bubble（聊天泡泡）與 name
  name: HTMLElement;
  bubble: HTMLElement;
  rig: Rig | null;
  rigName: Avatar | null;
  car: { obj: THREE.Group; variant: number; lift: number; lights: THREE.Group; heading: number | null; lean: number } | null; // heading／lean：摩托車照上一格的朝向算轉彎傾斜（S43）
  // 頂樓跳傘（S36）：畫出來的離地高度（往收到的 jump 平滑靠近，每秒只收十則，掉下來會一格一格跳）、開傘時才建的傘
  lift: number;
  canopy: THREE.Group | null;
  held?: Held | null; // 手上的槍（S35-3）
  heli?: HeliModel | null; // 開著的直升機（S35）
  plane?: SmallPlane | null; // 開著的小飛機（S40-3）
  boat?: BoatView | null; // 開著的船（S139）
  kaiju?: KaijuRig | null; // 變身的怪獸（S126）
  beam?: THREE.Group | null; // 他噴的光束
}

// 模型的一個 mesh：節點位移已烘進幾何
interface KitMesh {
  name?: string; // glTF 節點名稱（槍的彈匣用）
  geo: THREE.BufferGeometry;
  map: THREE.Texture | null;
  color: THREE.Color;
  opacity: number;
}
// 建築模型（依模型名稱）與換好點綴色的色票（依 kit、類型）
// accents：每包一張色票，點綴色格換成保留明暗的白色，實際顏色由 shader 乘上每棟的 instanceAccent（S35 起照負責人上色）
// 擺盪重蓋的每層樓板（2026-11-25 使用者：歪了之後中間是空的、看得穿）：模型是空心的殼，照樓層切開後上下都開口，
// 錯開的地方看進去是空的。每層上下各一片薄樓板蓋住切口（第一版整層實心方塊，摩天樓的玻璃凹在牆裡，方塊擋在玻璃前面、窗戶全黑，使用者截圖）；大小取最窄那層的外框（含遮雨棚、招牌的那層外框會比牆大，塞進去會凸出牆外），最上層有屋頂、不算
const CORE_INSET = 0.94;
const CORE_COLOR = '#5d636e';
const SLAB = 0.04; // 樓板厚
// 只有牆整層高都有的樓層才塞（模型屋頂上的水塔、機房那幾層不塞，不然屋頂上多出一塊黑方塊），回每層一個（沒有是 null）
function floorCores(slices: { f: number; geo: THREE.BufferGeometry }[], floors: number): ({ x: number; z: number; w: number; d: number } | null)[] {
  const boxes = Array.from({ length: floors }, () => new THREE.Box3());
  for (const { f, geo } of slices) {
    geo.computeBoundingBox();
    boxes[f]!.union(geo.boundingBox!);
  }
  const area = (bx: THREE.Box3) => (bx.max.x - bx.min.x) * (bx.max.z - bx.min.z);
  // 整層高都有東西、而且外框不比最大那層小太多的才算有牆（屋頂上的細長天線、水塔也會整層高）；最上層也要塞，不然從下面看得到屋頂板的底面（黑的）
  const full = boxes.map((bx, f) => !bx.isEmpty() && bx.min.y <= f * FLOOR_HEIGHT + 0.05 && bx.max.y >= (f + 1) * FLOOR_HEIGHT - 0.05);
  const biggest = Math.max(0, ...boxes.filter((_, f) => full[f]).map(area));
  const walled = boxes.map((bx, f) => full[f]! && area(bx) >= biggest * 0.6);
  const best = boxes.filter((_, f) => walled[f]).reduce<THREE.Box3 | null>((m, bx) => (!m || area(bx) < area(m) ? bx : m), null);
  if (!best) return boxes.map(() => null);
  const cx = (best.min.x + best.max.x) / 2;
  const cz = (best.min.z + best.max.z) / 2;
  const hw = ((best.max.x - best.min.x) * CORE_INSET) / 2;
  const hd = ((best.max.z - best.min.z) * CORE_INSET) / 2;
  return boxes.map((bx, f) => {
    if (!walled[f]) return null;
    // 再夾進這層自己的外框裡
    const x0 = Math.max(cx - hw, bx.min.x), x1 = Math.min(cx + hw, bx.max.x);
    const z0 = Math.max(cz - hd, bx.min.z), z1 = Math.min(cz + hd, bx.max.z);
    return x1 > x0 && z1 > z0 ? { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 } : null;
  });
}

// 第 f 層的樓板高度（離街區面）：只在切口（層與層之間）放，往層裡縮半片厚；最下層的底貼著地基、最上層的頂有屋頂，都不用
// （同日使用者截圖：只有一層的民房，頂上那片從斜屋頂穿出來整棟蓋住）
// 上下那層也要有牆才放：上面只是屋頂小機房的話，這層的頂就是屋頂，樓板會凸出屋頂邊
const slabYs = (f: number, cores: unknown[]) => [...(cores[f - 1] ? [f * FLOOR_HEIGHT + SLAB / 2] : []), ...(cores[f + 1] ? [(f + 1) * FLOOR_HEIGHT - SLAB / 2] : [])];

const REBUILD_CLEAR = 7.5; // 擺盪重蓋時周圍多遠的建築不畫（比鏡頭距離多一點）
const REBUILD_CAM_DIST = 5.5; // 鏡頭離那棟中心多遠（側面）
const REBUILD_CAM_UP = 0.6; // 鏡頭比看的點高多少（接近平視）

type ModelSet = { meshes: Record<string, KitMesh[]>; accents: Record<ModelKit, THREE.CanvasTexture> };

// 一棟的模型零件與各自往上移多少（原始模型座標，乘 sy 才是世界）：疊樓是下段照原位、標準層一層一層往上接、上段整段往上移
function modelParts(p: ModelPlacement): [string, number][] {
  const stack = STACKS[p.model];
  if (!p.extra || !stack) return [[p.model, 0]];
  return [[`${p.model}#lo`, 0], ...Array.from({ length: p.extra }, (_, i) => [`${p.model}#band`, (i + 1) * stack.period] as [string, number]), [`${p.model}#hi`, p.extra * stack.period]];
}
type DecorKit = Record<DecorKind, KitMesh[]>;
type SnackKit = Record<Snack, KitMesh[]>;

// Kenney City Kit Commercial／Suburban（CC0），放在 web/public/models/
const KIT_URLS: Record<ModelKit, string> = {
  commercial: `${import.meta.env.BASE_URL}models/city-kit-commercial/`,
  suburban: `${import.meta.env.BASE_URL}models/city-kit-suburban/`
};
const DECOR_URL = KIT_URLS.suburban;
// 城裡街道的零件（S44）：Kenney City Kit Roads（CC0），只放用到的幾塊；方向與拼法見 roadTiles.ts
const ROAD_URL = `${import.meta.env.BASE_URL}models/city-kit-roads/`;
// lamp、signal（S44-3）：路燈（彎頭，燈臂往 −z）、紅綠燈（燈箱在桿頂、往 −x 偏一點，燈面只有 −x 那面、背面是窄支架——量外框以為是 ±z，截圖看到轉反兩次）
const ROAD_TILES: Record<TileKind | 'lamp' | 'signal' | 'sign' | 'barrier' | 'cone', string> = {
  straight: 'road-straight', crossing: 'road-crossing', tee: 'road-intersection', cross: 'road-crossroad', corner: 'road-bend-square', end: 'road-end',
  lamp: 'light-curved', signal: 'traffic-light',
  // S44-4：交流道前的門架指示牌（跨整個 1 寬、柱子在 ±z 兩端、牌面朝 −x）、施工路障（混凝土護欄、三角錐）
  sign: 'sign-highway', barrier: 'construction-barrier', cone: 'construction-cone'
};
type RoadKit = Record<keyof typeof ROAD_TILES, KitMesh[]>;
const LAMP_SCALE = 2 / 0.675; // 路燈模型高 0.675，放大到原本的 2（約 7.5 公尺）；燈臂伸出約 0.59
const SIGNAL_SCALE = 1.1 / 0.515; // 紅綠燈模型高 0.515，放大到原本的桿加燈箱 1.1
const SIGN_BEFORE = 6; // 指示牌放在交流道（地面道路穿過高架底下那點）前多遠
const PROP_SCALE = 3; // 施工路障跟街道零件一樣放大
const SIGNAL_HEAD = { x: -0.024, y: 0.44, step: 0.045, depth: 0.098 }; // 燈箱中心（模型座標）、三顆燈的間距、燈箱沿燈面方向（x）的厚度
// 高架、匝道、地下道的配色（S44-2，從 City Kit Roads 的貼圖取：柏油、車道線、路緣頂與側面、橋墩），白天夜晚共用（街道零件的貼圖本來就不分）
const TILE_Y = -0.008; // 零件柏油面高 0.01：壓低一點讓柏油面剛好在地面上方（跟地面同高會閃），路緣條高出 1 公分
// 補血零食（S37）：Kenney Food Kit（CC0）
const SNACK_URL = `${import.meta.env.BASE_URL}models/food-kit/`;
const SNACK_MODELS: Record<Snack, string> = {
  soda: 'soda-can',
  boba: 'frappe',
  noodles: 'bowl-broth',
  bottle: 'soda-bottle',
  choco: 'chocolate-wrapper',
  milk: 'carton-small',
  chips: 'bag-flat'
};
// 販賣機（S37）：Kenney Mini Arcade（CC0），原始高 0.75，縮到約 1.8 公尺
const VEND_URL = `${import.meta.env.BASE_URL}models/mini-arcade/vending-machine.glb`;
// 使用者挑的 Poly Pizza 模型（S41 起：直升機、飛機、摩托車、警車、跑車；授權與作者見 License.txt）
const POLY_URL = `${import.meta.env.BASE_URL}models/poly-pizza/`;
type AircraftKit = { heli: HeliKit; plane: ModelPart[] };
const disposeAircraft = (k: AircraftKit) => [k.heli.body, k.heli.rotor, k.plane].forEach(disposeParts);
const VEND_SCALE = 0.64;
const VEND_HEIGHT = 0.48;
const VEND_SHAKE = 0.25; // 被打一拳晃多久（秒）
const HIGHWAY_DECK = 0.15; // 高架橋面厚度
const HIGHWAY_CONCRETE = '#8d9096';
const RITE_SITES: SiteKind[] = ['mazu', 'sansa', 'church', 'shrine', 'pyramid']; // 已經有儀式的聖地（S38 一座一座做）
const RITE_RANGE = 6; // 離建築外框這麼近才能按 E 參拜（稜堡很大，走到尖端不算）
const INCENSE_LIFE = 600; // 插的香燒多久（秒）
const INCENSE_MAX = 12; // 天公爐最多插幾把（自己的）
const PAPER_BURN = 6; // 金爐冒火幾秒
const RACE_CARS = [CAR_MODELS.indexOf('supercar'), CAR_MODELS.indexOf('hatchback-sports')]; // 汽車賽道停車場的車款（S88）
const LOT_PARKED = 2; // 郊區停車場平常停幾台（格子 6 格，使用者：要留位子給開車來的人）
const LOT_REFILL = 20; // 郊區停車場空了幾秒補一台
const LOT_NEAR = 8; // 停車場這麼近有人就先不補（不要在人眼前冒出車來）
// 汽車模型（S46 起全部是 Poly Pizza，使用者要求；作者見 License.txt）：機頭都朝 +z，載入後照 CAR_SCALE 換算成這個全長。
// 碰撞一律照汽車車身 1.2 × 0.6（drive.ts），貨車、皮卡畫得比較長一點
const CAR_LENGTH: Record<string, number> = {
  sedan: 1.2, taxi: 1.2, suv: 1.25, van: 1.3, 'hatchback-sports': 1.2, police: 1.25, delivery: 1.35, supercar: 1.2
};
// 摩托車（S43，使用者挑的 Poly Pizza「Motorcycle」by Poly by Google，CC-BY 3.0）排在汽車後面，車款編號是 MOTO_VARIANT；車流只生 CAR_MODELS
// 腳踏車（S158，Poly Pizza「Bicycle」by jeremy，CC-BY 3.0）排在最後：BICYCLE_VARIANT
const BICYCLE_YAW = Math.PI; // 腳踏車模型車頭原本朝 −z，轉 180 度到 +z（S158，使用者實測回報反了）
const SCOOTER_YAW = Math.PI; // 滑板車模型車頭原本也朝 −z，轉 180 度（S158，使用者實測回報反了）
const SCOOTER_DECK = 0.03; // 站在滑板車上腳底離路面多高（S158）
const SCOOTER_SEAT = { up: 0.47, fwd: -0.02, left: 0 }; // 站著騎的第一人稱頭位置
type BikeSpot = Pose & { v?: number; level?: number }; // 停車點；v 沒給是摩托車；level 是停在哪一層（OFFICE 的辦公椅在地圖底下）
// 滑板車（S158，Poly Pizza「Scooter」by jeremy，CC-BY 3.0）：SCOOTER_VARIANT
// 辦公椅（S163，Kenney「Desk Chair」CC0，web/public/models/office/）：CHAIR_VARIANT，只在 OFFICE 房間裡
const HOP_CUT_PAD = 0.4; // 阿伯在郊區抄捷徑時車身離東西至少多遠（車半寬 0.3 加一點）
const HOP_CHASE_FROM = 0.15; // 阿伯載客跑過全程多少比例後警車開始追
const HOP_CHASE_GAP = 2.2; // 警車跟在後面多遠（車速快再拉開一點）
// 出事後的配角（S191）：離事故車多遠、幾秒後出現、從多遠開過來、花幾秒（救護車從後面、拖吊車倒車從前面）
const HOP_CREW = { cop: 4.6, amb: 2.5, ambSide: -1.0, ambAt: 0.8, ambRun: 14, ambSecs: 4, tow: 1.5, towAt: 1.8, towRun: 16, towSecs: 5 };
// 管制三角錐（S191）：[離事故車多遠（負的是後方）, 往路中間偏多少]，斜斜一排把車道收起來
const HOP_CONES: [number, number][] = [[-1.4, 0.35], [-2.3, 0], [-3.2, -0.35], [-4.1, -0.7]];
const HOP_CONE_MAX = 24;
const HOP_TOW_HOOKED = HOP_CREW.towAt + HOP_CREW.towSecs; // 拖吊車到位、車頭吊起來的時間點
const HOP_FLIP = { roll: 1, right: 0.9, bounce: 0.35 };
/** 出事後第 e 秒的翻車角度（繞車頭方向）與彈起高度；扶正之後回 null */
function hopFlip(e: number): { roll: number; hop: number } | null {
  const sm = (k: number) => k * k * (3 - 2 * k), start = HOP_TOW_HOOKED - HOP_FLIP.right;
  if (e < HOP_FLIP.roll) { const k = Math.max(0, e) / HOP_FLIP.roll; return { roll: 3 * Math.PI * sm(k), hop: Math.sin(Math.PI * k) * HOP_FLIP.bounce }; }
  if (e < start) return { roll: 3 * Math.PI, hop: 0 };
  if (e < HOP_TOW_HOOKED) { const k = (e - start) / HOP_FLIP.right; return { roll: 3 * Math.PI + Math.PI * sm(k), hop: Math.sin(Math.PI * k) * HOP_FLIP.bounce * 0.5 }; }
  return null;
}
const HOP_CREW_LOOK = {
  cop: { model: 'police', colors: ['#ff2a2a', '#2a6bff'], y: 0.42 },
  amb: { model: 'ambulance', colors: ['#ff2a2a', '#ffffff'], y: 0.62 },
  tow: { model: 'towtruck', colors: ['#ff9a1f', '#ff9a1f'], y: 0.6 }
} as const;
// 救護車（Poly Pizza「Ambulance」by jeremy，CC-BY 3.0）、拖吊車（皮卡加拖架）只給 Hop 事故畫面用（S191），排在最後
const VEHICLES = [...CAR_MODELS, 'motorcycle', 'ae86', 'nsr250r', 'bicycle', 'scooter', 'officeChair', 'ambulance', 'towtruck'];
const AMBULANCE_YAW = Math.PI; // 救護車模型車頭原本朝 −z
const CHAIR_YAW = Math.PI; // 辦公椅模型原檔椅面朝 −z，轉 180 度（截圖：椅背朝房間、騎的時候椅背在人前面）
const CHAIR_SEAT = 0.1; // 坐在辦公椅上腳底（坐姿的原點）離地多高
const CHAIR_SPIN = 6; // 撞牆時打轉多快（照撞擊力道，弧度／秒；可愛的回彈）
export const CAR_VARIANTS = VEHICLES.length;
// 開車第一人稱的頭（離路面高 up、往車頭 fwd、往左 left；汽車駕駛座在左邊）
// 汽車 up 原本 0.3，跟儀表板頂（0.26）幾乎一樣高、前方路面被擋住（2026-11-09 使用者截圖），抬到 0.33：儀表與方向盤落在畫面下三分之一
const CAR_SEAT = { up: 0.33, fwd: -0.02, left: 0.06 };
const MOTO_SEAT = { up: 0.42, fwd: 0, left: 0 };
const SEAT_Y = 0.1;

// 開車第一人稱的車內（車模型沒有內裝）：本地座標 +x 往左、+z 往車頭、y 離路面，跟著車擺；頭在 CAR_SEAT／MOTO_SEAT
function makeCockpit(scene: THREE.Scene) {
  // 車內零件塞在車模型裡面（會被車身蓋住）：不做深度測試、照加入順序畫在最上面（後加的蓋先加的）
  const mat = (color: string) => new THREE.MeshLambertMaterial({ color, depthTest: false, depthWrite: false });
  let order = 1000;
  const trim = mat('#6b707a'); // 比方向盤亮，黑色方向盤才看得出來
  const black = mat('#15171c');
  const add = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    mesh.renderOrder = order++;
    to.add(mesh);
  };
  const glow = (color: string) => new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false }); // 儀表自己發亮，晚上也看得到
  const chrome = mat('#b9bec6');
  // 斜的圓柱（從 a 到 b）：龍頭、前叉、後照鏡桿
  const rod = (to: THREE.Object3D, r: number, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), m);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    mesh.renderOrder = order++;
    to.add(mesh);
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // 錶：深色錶面、發亮的外圈、紅色指針；tilt 是錶面往後仰多少（0 是直立朝駕駛）
  const dial = (to: THREE.Object3D, r: number, ring: string, x: number, y: number, z: number, tilt: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.x = -tilt;
    const part = (geo: THREE.BufferGeometry, m: THREE.Material, dz: number, rz = 0) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.z = dz;
      mesh.rotation.z = rz;
      mesh.renderOrder = order++;
      g.add(mesh);
    };
    part(new THREE.CircleGeometry(r, 20).rotateY(Math.PI), glow('#16202b'), 0); // 錶面朝 −z（朝駕駛）
    part(new THREE.RingGeometry(r * 0.82, r, 20).rotateY(Math.PI), glow(ring), -0.001);
    part(new THREE.PlaneGeometry(r * 0.1, r * 0.75).translate(0, r * 0.3, 0).rotateY(Math.PI), glow('#ff4a3a'), -0.002); // 指針（driverView 照車速轉）
    to.add(g);
    needles.push(g.children[g.children.length - 1]!);
  };
  const needles: THREE.Object3D[] = []; // 汽車時速、轉速，機車時速、轉速
  // 照「後加的蓋先加的」：遠的先加、近的後加
  const car = new THREE.Group();
  // 位置照寬螢幕的垂直視角 45 度（walkFov）擺：上下各 22.5 度內才看得到
  add(car, new THREE.BoxGeometry(0.5, 0.04, 0.12), trim, 0, 0.24, 0.2); // 儀表板
  add(car, new THREE.BoxGeometry(0.11, 0.035, 0.05), mat('#3a3e46'), CAR_SEAT.left, 0.27, 0.19, -0.3); // 方向盤後面的儀表罩
  for (const dx of [-0.024, 0.024]) dial(car, 0.015, dx < 0 ? '#8fd3ff' : '#ffc97a', CAR_SEAT.left + dx, 0.275, 0.165, 0.3); // 時速、轉速兩個錶
  add(car, new THREE.BoxGeometry(0.065, 0.038, 0.005), glow('#142230'), -0.045, 0.265, 0.17, -0.35); // 中控螢幕（暗的）
  for (const x of [-0.2, 0.22]) add(car, new THREE.BoxGeometry(0.03, 0.2, 0.03), trim, x, 0.33, 0.3, -0.6); // A 柱，往後斜
  add(car, new THREE.BoxGeometry(0.46, 0.03, 0.05), trim, 0, 0.4, 0.3); // 擋風玻璃上緣
  add(car, new THREE.BoxGeometry(0.045, 0.015, 0.008), black, 0, 0.38, 0.29); // 後照鏡
  add(car, new THREE.TorusGeometry(0.04, 0.006, 6, 20), black, CAR_SEAT.left, 0.235, 0.12, -0.5); // 方向盤：露上半圈
  add(car, new THREE.BoxGeometry(0.08, 0.007, 0.007), black, CAR_SEAT.left, 0.235, 0.12, -0.5);
  const moto = new THREE.Group();
  const body = mat('#2b2f36');
  for (const x of [-0.045, 0.045]) rod(moto, 0.009, chrome, v(x, 0.12, 0.5), v(x, 0.34, 0.37)); // 前叉
  const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), body); // 大燈罩（半球，圓的那面朝前）
  cowl.position.set(0, 0.33, 0.4);
  cowl.rotation.x = Math.PI / 2;
  cowl.scale.set(1, 0.6, 0.7);
  cowl.renderOrder = order++;
  moto.add(cowl);
  add(moto, new THREE.BoxGeometry(0.13, 0.05, 0.035), body, 0, 0.365, 0.36, -0.6); // 儀表座
  dial(moto, 0.019, '#8fd3ff', -0.028, 0.385, 0.35, 0.7); // 時速錶
  dial(moto, 0.014, '#ffc97a', 0.03, 0.383, 0.352, 0.7); // 轉速錶
  for (const sx of [-1, 1]) {
    rod(moto, 0.006, chrome, v(0, 0.35, 0.34), v(sx * 0.12, 0.36, 0.31)); // 龍頭往兩邊、往後掠
    rod(moto, 0.003, chrome, v(sx * 0.11, 0.36, 0.32), v(sx * 0.17, 0.43, 0.35)); // 後照鏡桿（往外斜，鏡子在視野邊邊）
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.005, 16), black);
    mirror.position.set(sx * 0.18, 0.44, 0.355);
    mirror.rotation.set(Math.PI / 2, 0, 0);
    mirror.scale.set(1, 1, 0.6);
    mirror.renderOrder = order++;
    moto.add(mirror);
    rod(moto, 0.003, chrome, v(sx * 0.1, 0.362, 0.32), v(sx * 0.15, 0.36, 0.33)); // 煞車拉桿
    rod(moto, 0.011, black, v(sx * 0.12, 0.36, 0.31), v(sx * 0.165, 0.362, 0.3)); // 握把
  }
  const root = new THREE.Group();
  root.add(car, moto);
  root.visible = false;
  scene.add(root);
  return { root, car, moto, needles };
} // 騎士、後座的腳底離路面多高（坐姿動作的原點在腳底）
const PILLION_BACK = 0.14; // 後座比騎士往後多少
const PARKED_LEAN = -0.15; // 停著的摩托車用側柱往左斜
const FALLEN_LEAN = -1.4; // 摔倒的腳踏車、滑板車（S158）往左躺在地上
const MOTO_SEATS = 1; // 摩托車除了騎士只坐一個人

// 不是 Kenney 的車：轉 yaw 讓機頭朝 +z、照車的縮放 CAR_SCALE 換算到全長 length、輪子底在 0（摩托車原始機頭朝 −z）
const fitVehicle = (yaw: number, length: number) => (meshes: KitMesh[]): KitMesh[] => {
  const fit = fitMatrix(meshes, yaw, length / CAR_SCALE);
  return meshes.map((km) => ({ ...km, geo: km.geo.applyMatrix4(fit) }));
};
const CAR_SCALE = 0.45;
// 換成類型色的色格（欄, 列；色票 8 欄 × 4 列）：Suburban 的綠屋頂；Commercial 的一樓底座與屋頂面（深灰）、遮雨棚（綠）。
// 牆的白、窗框的灰紫不動，看起來跟官網一樣，只有點綴帶類型色（查證見設計文件 S21「開工前提查證結果」）
const ACCENT_CELLS: Record<ModelKit, [number, number][]> = {
  suburban: [[0, 1]],
  commercial: [[1, 2], [0, 1]]
};

const textureDataCache = new WeakMap<THREE.Texture, ImageData | null>();

function textureData(map: THREE.Texture): ImageData | null {
  if (textureDataCache.has(map)) return textureDataCache.get(map)!;
  const img = map.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!img?.width) return null; // 貼圖還沒好：不要記成「沒有」，下次再試
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return null; // 沒有 2D canvas（測試環境）：這棵樹不換季節色，但不能讓整座城市重建中斷
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, img.width, img.height);
  textureDataCache.set(map, data);
  return data;
}

/**
 * 四季換色用的幾何：每個頂點到貼圖上取它那個色格的顏色（這批模型的貼圖是一格一格的色票，頂點的 UV 就落在某一格），
 * 綠的（樹葉、灌木）乘上一個倍率變成 `tone` 給的這一季的顏色，其他（樹幹、花盆）不動，寫進頂點色（材質要開 `vertexColors`）。
 * 樹的葉子與樹幹在同一個網格裡（`tree-large_1` 一塊），所以不能只靠整個網格的 instance 色。沒有綠色頂點回 null。
 */
const seasonalCache = new WeakMap<KitMesh, Map<string, THREE.BufferGeometry | null>>();

/** `seasonalGeometry` 的快取：顏色只跟網格、季節、秋天的哪一種有關，每次重建城市都重算（clone 幾何、逐頂點取樣）太浪費；用的人拿到的是 clone。 */
function seasonalGeometryCached(km: KitMesh, key: string, tone: (hex: string) => string): THREE.BufferGeometry | null {
  let byKey = seasonalCache.get(km);
  if (!byKey) seasonalCache.set(km, (byKey = new Map()));
  if (!byKey.has(key)) byKey.set(key, seasonalGeometry(km, tone));
  return byKey.get(key)?.clone() ?? null;
}

function seasonalGeometry(km: KitMesh, tone: (hex: string) => string): THREE.BufferGeometry | null {
  const uv = km.geo.getAttribute('uv');
  const tex = km.map ? textureData(km.map) : null;
  if (!uv || !km.map || !tex) return null;
  const geo = km.geo.clone();
  const colors = new Float32Array(uv.count * 3);
  const base = new THREE.Color();
  const target = new THREE.Color();
  const cache = new Map<number, [number, number, number]>(); // 同一格的頂點很多，每個色格只算一次
  let leafy = false;
  for (let i = 0; i < uv.count; i++) {
    const sx = Math.min(tex.width - 1, Math.max(0, Math.floor(uv.getX(i) * tex.width)));
    const sy = Math.min(tex.height - 1, Math.max(0, Math.floor((km.map.flipY ? 1 - uv.getY(i) : uv.getY(i)) * tex.height)));
    const k = (sy * tex.width + sx) * 4;
    const r = tex.data[k]!;
    const g = tex.data[k + 1]!;
    const b = tex.data[k + 2]!;
    let m = cache.get(r * 65536 + g * 256 + b);
    if (!m) {
      m = [1, 1, 1];
      if (g > r * 1.05 && g > b * 1.1) {
        base.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
        target.set(tone(`#${base.getHexString()}`));
        // 倍率上限 12：原色的紅、藍很小（綠色的葉子），要變成橘或白，倍率常常是 5～10 倍，夾在 4 的話顏色變不過去（第一版截圖：秋天只偏黃綠）
        m = [Math.min(12, target.r / Math.max(base.r, 0.02)), Math.min(12, target.g / Math.max(base.g, 0.02)), Math.min(12, target.b / Math.max(base.b, 0.02))];
        leafy = true;
      }
      cache.set(r * 65536 + g * 256 + b, m);
    } else if (m[0] !== 1 || m[1] !== 1 || m[2] !== 1) leafy = true;
    colors.set(m, i * 3);
  }
  if (!leafy) {
    geo.dispose();
    return null;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

// 把色票上指定的色格換成某個顏色：保留格子裡原本的明暗（漸層），格子的平均亮度對到該顏色
function accentTexture(src: THREE.Texture, cells: [number, number][], color: THREE.Color) {
  const img = src.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const g = canvas.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const hex = color.getHex(); // sRGB
  const rgb = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  const cw = img.width / 8;
  const ch = img.height / 4;
  for (const [cx, cy] of cells) {
    const d = g.getImageData(cx * cw, cy * ch, cw, ch);
    const lum = (k: number) => 0.3 * d.data[k]! + 0.59 * d.data[k + 1]! + 0.11 * d.data[k + 2]!;
    let mean = 0;
    for (let k = 0; k < d.data.length; k += 4) mean += lum(k);
    mean /= d.data.length / 4;
    for (let k = 0; k < d.data.length; k += 4) {
      const s = Math.min(1.3, lum(k) / mean);
      for (let c = 0; c < 3; c++) d.data[k + c] = Math.min(255, rgb[c]! * s);
    }
    g.putImageData(d, cx * cw, cy * ch);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = src.flipY;
  tex.colorSpace = src.colorSpace;
  tex.magFilter = src.magFilter;
  tex.minFilter = src.minFilter;
  return tex;
}

// 一組 InstancedMesh：第 i 個 instance 屬於 owners[i]，base[i] 是它原本的顏色
interface Layer {
  mesh: THREE.InstancedMesh;
  owners: Building[];
  base: THREE.Color[];
  pickable: boolean;
  ghost: boolean; // 藍圖樓層：點得到、但子彈飛彈穿得過（2026-11-25 使用者：藍藍的不該擋子彈跟飛彈）
  // 有貼圖的建築模型：instance 色是乘在貼圖上的，怎麼混都混不成天空色，篩選改由 shader 在貼圖之後混（dimInShader）
  dim?: THREE.InstancedBufferAttribute;
}

// 讓貼圖材質能逐棟變淡：每個 instance 一個 instanceDim（0 或 1），在 map_fragment（貼圖取色）之後往天空色混 DIM_MIX，
// 跟沒貼圖的 layer 把 instance 色往天空色混是同一個效果。sky 在建立時決定（換主題會重建）
// accent（S35）：給了色格就再加一個 instanceAccent（每棟的屋頂顏色，linear），貼圖落在那些色格（色票 8 欄 × 4 列）時乘上它；
// 色票的點綴格已換成保留明暗的白色（accentTexture），乘完跟原本「每種顏色換一張色票」一樣
function dimInShader(mat: THREE.MeshLambertMaterial, sky: THREE.Color, accent?: { cells: [number, number][]; flipY: boolean }) {
  // three 照 onBeforeCompile 的原始碼快取 shader 程式：兩包的色格不同但函式原始碼一樣，不分開的話大樓會用到住宅的色格（截圖抓到）
  mat.customProgramCacheKey = () => (accent ? `accent:${JSON.stringify(accent.cells)}:${accent.flipY}` : 'dim');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.dimColor = { value: sky };
    let vs = 'attribute float instanceDim;\nvarying float vDim;\n';
    let fs = 'uniform vec3 dimColor;\nvarying float vDim;\n';
    let set = 'vDim = instanceDim;';
    let tint = '';
    if (accent) {
      vs += 'attribute vec3 instanceAccent;\nvarying vec3 vAccent;\n';
      fs += 'varying vec3 vAccent;\n';
      set += ' vAccent = instanceAccent;';
      // 色格的列從圖片上方數；貼圖 flipY 時 uv 的 y 從下方數
      const row = accent.flipY ? '3.0 - floor(vMapUv.y * 4.0)' : 'floor(vMapUv.y * 4.0)';
      const hit = accent.cells.map(([cx, cy]) => `(cell.x == ${cx.toFixed(1)} && cell.y == ${cy.toFixed(1)})`).join(' || ');
      tint = `\n\tvec2 cell = vec2(floor(vMapUv.x * 8.0), ${row});\n\tif (${hit}) diffuseColor.rgb *= vAccent;`;
    }
    shader.vertexShader = vs + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n\t${set}`);
    shader.fragmentShader =
      fs +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>${tint}\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, dimColor, vDim * ${DIM_MIX.toFixed(2)});`
      );
  };
}

/**
 * CityScene 把 layoutCity 的結果畫成方塊城市。
 * 同類的方塊（實心樓層、藍圖樓層、藍圖線、鷹架立柱、地基）各用一個 InstancedMesh，
 * 四百多棟、八百多層也只有幾個 draw call；點擊用 raycaster 拿 instanceId 對回單號。
 * InstancedMesh 的材質整組共用，沒辦法單棟改透明度，所以篩選掉的建築改成「顏色往天空色混」退到背景。
 */
export class CityScene {
  private renderer: THREE.WebGLRenderer;
  private labels: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private city = new THREE.Group();
  private layers: Layer[] = [];
  // 起重機、旗子：一棟一組，篩選掉時直接隱藏
  private props: THREE.Object3D[] = [];
  private rebuilds = new Map<string, Rebuild>(); // 擺盪重蓋（S189）伺服器的全部紀錄
  private rebuildHide = new Set<string>(); // 擺盪重蓋（S189）時不畫的：那棟（由遊戲自己畫）與旁邊擋鏡頭的（2026-11-25 使用者：旁邊清空、從側面看）
  private sliceCache = new Map<string, { f: number; geo: THREE.BufferGeometry; km: KitMesh }[]>(); // 樓層切片（S189）：同一款擺法同樣層數切一次，用的人各自 clone
  // 擺盪重蓋進行中（S189）：每層一組（還沒用到的藏著）、吊鉤、鏡頭要去的位置
  private rebuildPlay: { b: Building; g: RebuildGame; root: THREE.Group; floors: THREE.Group[]; hook: THREE.Group; cam: THREE.Vector3; snap: boolean; back: THREE.Quaternion; hidden: { mesh: THREE.InstancedMesh; i: number; m: THREE.Matrix4 }[] } | null = null;
  private celebrations: { view: FireworksView; at: FireworksAt; shells: Shell[]; until: number }[] = []; // 完美重蓋的煙火（S189）
  // 紅綠燈的燈：每座三顆（紅、黃、綠），axis 是它管哪個方向的車；phase 變了才重新上色
  private signals: { mesh: THREE.InstancedMesh; lights: { axis: 'ew' | 'ns'; color: SignalColor }[] } | null = null;
  private signalPhase = '';
  // 路燈光暈的貼圖：整個場景共用一張，重建時不釋放，dispose() 才放
  private glowMap = glowTexture();
  // 建築模型：載入完成前（或載入失敗）建築照舊畫成方塊；貼圖跟光暈一樣重建時不放，dispose() 才放
  private models: ModelSet | null = null;
  // 街景裝飾（樹、花台）：跟房子零件一起載入，載入前不畫
  private decorKit: DecorKit | null = null;
  private snackKit: SnackKit | null = null;
  private vendKit: KitMesh[] | null = null;
  private suburbs: Suburbs | null = null;
  private leisure: LeisureLayout | null = null;
  private covered = false;
  private hallObj: THREE.Object3D | null = null; // 市政大樓（S130：俯瞰點它開市政功能選單）
  private home: Home | null = null; // 市區住家（S160）
  private homeView: HomeView | null = null;
  readonly homeCooking = new HomeCooking();
  private cookCam = { t: 0, az: COOK_CAM.az, el: COOK_CAM.el, dist: COOK_CAM.dist, drag: false, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), on: false };
  /** 自己在料理中、走路、在住家一樓：用料理鏡頭。 */
  private cookingView() {
    return this.mode === 'walk' && (this.homeCooking.active || this.homeCooking.showResult) && !this.driving && !this.tower && this.dead === null && !this.pixelOn && this.inHomeNow();
  }
  /** v2.18 handleStagingPointer：站在暫放區時，用料理鏡頭與畫面座標打暫放兩格的點擊範圍，點到哪格選哪格。 */
  private clickStagingSlot(e: PointerEvent) {
    const p = this.homeCookingPosition();
    const hits = this.homeView?.kitchenSlotHits;
    if (!p || !hits || this.homeCooking.station(p)?.id !== 'staging') return;
    const rect = this.labels.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1));
    this.raycaster.setFromCamera(v, this.camera);
    const hit = this.raycaster.intersectObjects(hits, false)[0];
    if (hit) this.homeCooking.stagingSlot = hits.indexOf(hit.object as THREE.Mesh);
  }
  /** 料理 HUD 的「恢復預設鏡頭」。 */
  resetCookCam() {
    Object.assign(this.cookCam, { az: COOK_CAM.az, el: COOK_CAM.el, dist: COOK_CAM.dist });
  }
  /** 料理 HUD 點訂單票：照按那個鍵（多人時一樣送到房間）。 */
  pressCookingKey(code: string) {
    this.homeCookingKey(new KeyboardEvent('keydown', { code }));
  }
  /** 料理鏡頭的水平前方（WASD 照鏡頭轉，規格 §3.3）；不在料理鏡頭回 null。 */
  private cookLook() {
    if (this.cookCam.t <= 0) return null;
    return new THREE.Vector3(-Math.sin(this.cookCam.az), 0, -Math.cos(this.cookCam.az));
  }
  /** 只在本機料理／結算的 render 期間補光，render 的 finally 會還原城市光源。 */
  private applyCookingLighting() {
    if (!this.cookingView()) return;
    this.hemi.intensity = Math.max(2.0, this.hemi.intensity);
    this.hemi.color.set('#fff9ef');
    this.hemi.groundColor.set('#c8c4b8');
    this.sun.intensity = Math.max(0.6, this.sun.intensity);
    this.sun.color.set('#fff6e8');
  }
  /** 走路算完鏡頭之後：記下走路的鏡頭，料理中照 t 漸變到斜俯視（開始、結束都平順，結束回到原本的視角）。 */
  private applyCookCam(dt: number) {
    const c = this.cookCam;
    const want = this.cookingView();
    if (want !== c.on) {
      c.on = want;
      if (want) {
        c.az = COOK_CAM.az; c.el = COOK_CAM.el; c.dist = COOK_CAM.dist;
        if (this.look.isLocked) document.exitPointerLock();
      } else c.drag = false;
      this.homeView?.setCutaway(want);
      this.homeView?.setDisco(want ? 'off' : this.homeDisco); // 料理中自己畫面不開舞廳燈（同上），開關照常同步，結束換回目前模式
      this.events.cookCam?.(want);
    }
    c.t = Math.min(1, Math.max(0, c.t + (want ? dt : -dt) / COOK_CAM.fade));
    c.pos.copy(this.camera.position);
    c.quat.copy(this.camera.quaternion);
    if (c.t <= 0 || !this.home) return;
    const h = this.home.center;
    const k = COOK_CAM;
    const target = new THREE.Vector3(h.x + k.center.x, k.center.y, h.z + k.center.z);
    target.x += (this.eye.x - target.x) * k.follow;
    target.z += (this.eye.z - target.z) * k.follow;
    const cam = target.clone().add(new THREE.Vector3(Math.sin(c.az) * Math.cos(c.el), Math.sin(c.el), Math.cos(c.az) * Math.cos(c.el)).multiplyScalar(c.dist));
    // 鏡頭看 −z：用 Matrix4.lookAt（Object3D.lookAt 是讓 +z 對著目標，鏡頭會看天空）
    const look = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(cam, target, this.camera.up));
    const e = c.t * c.t * (3 - 2 * c.t);
    this.camera.position.lerpVectors(c.pos, cam, e);
    this.camera.quaternion.slerpQuaternions(c.quat, look, e);
    if (this.avatar && c.t > 0.2) this.avatar.root.visible = true;
  }
  /** 料理鏡頭覆蓋過的那幾格，下一格先把走路的鏡頭放回去，走路照原本的方式算。 */
  private restoreWalkCam() {
    if (this.cookCam.t <= 0) return;
    this.camera.position.copy(this.cookCam.pos);
    this.camera.quaternion.copy(this.cookCam.quat);
  }
  /** 住家 E 互動點；料理中（自己在這一局）廚房的水龍頭、爐子、吐司機、冰箱不能用，E 只給料理（2026-11-24 使用者）。 */
  private homeUseAt(feet: number) {
    const use = nearHomeUse(this.home, this.eye, feet);
    return this.homeCooking.active && use && KITCHEN_USES.has(use) ? null : use;
  }
  private cookingAudio = new KitchenAudio();
  private cookingAudioSerial = -1;
  private cookingChopStep = 0;
  private cookingPanAlert = '';
  cookingRemote: ((code: string, dt: number) => void) | null = null;
  cookingRoom = false;
  cookingParticipants = new Set<number>();
  cookingPeerCarry = new Map<number, string>();
  cookingPeerAction = new Map<number, 'chop' | 'wash' | 'assemble'>();
  private cookingArmMotion = new THREE.Quaternion();

  private poseCookingArm(avatar: THREE.Object3D, action?: 'chop' | 'wash' | 'assemble') {
    if (!action) return;
    const arm = avatar.getObjectByName('arm-right');
    if (!arm) return;
    const now = performance.now() / 1000;
    const swing = Math.sin(now * (action === 'chop' ? 19 : 11));
    this.cookingArmMotion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, action === 'wash' ? 0.22 * swing : 0);
    arm.quaternion.setFromAxisAngle(COOKING_ARM_AXIS, -0.72 - swing * 0.26).multiply(this.cookingArmMotion);
  }
  cookingLocalPosition() {
    return this.homeCookingPosition();
  }

  homeCookingPosition() {
    if (!this.home || this.mode !== 'walk' || this.paused || this.covered || this.pixelOn ||
        this.driving || this.inVehicle || this.flight || this.dead !== null || !this.inHome() ||
        Math.abs(this.feet()) > 0.18) return null;
    const p = { x: this.eye.x - this.home.center.x, z: this.eye.z - this.home.center.z };
    return p.x > 0.65 && p.z < 0.45 ? p : null;
  }

  private homeCookingKey(e: KeyboardEvent) {
    const p = this.homeCookingPosition();
    if (!p) return false;
    const cooking = this.homeCooking;
    const g = cooking.game;
    const station = cooking.station(p)?.id;
    const ground = cooking.ground;
    if (this.cookingRoom && cooking.active && cooking.atStart(p) && e.code === 'KeyE') return true;
    // 料理中 Q 只做丟棄、清焦食（v2.18）；沒東西可丟也吃掉，不會掉到「Q 回到俯瞰」把人帶出住家（2026-11-24 使用者怕誤觸）
    if (cooking.active && e.code === 'KeyQ' && !g.hand && !(station === 'stove' && g.pan?.stage === 'burnt')) return true;
    if (this.cookingRemote && cooking.active && /^(Key[EFQ]|Digit[123])$/.test(e.code) &&
        (e.code !== 'KeyE' || station || ground) && (e.code !== 'KeyQ' || g.hand || station === 'stove') &&
        (e.code !== 'KeyF' || g.hand)) {
      if (!e.repeat) this.cookingRemote(e.code, 0);
      return true;
    }
    // S186：起點不再直接開局（規格：開局前不誤觸，從手機「廚房」開）；離開用 Esc 或料理 HUD 的按鈕
    if (!cooking.active) return false;
    if (e.code === 'KeyE' && groundNear(cooking, p)) {
      if (!e.repeat) g.retrieveGround(groundIndexNear(cooking, p)); // 落地食材優先於工作站（不然撿不起來、之後丟不出去）
    } else if (e.code === 'KeyE' && station) {
      if (!e.repeat) cooking.use(station);
    } else if (e.code === 'Space' && (station === 'prep' || station === 'plate' || station === 'sink')) {
      this.keys.add(e.code);
    } else if ((e.code === 'Digit4' || e.code === 'Digit5') && station === 'staging') {
      if (!e.repeat) cooking.stagingSlot = e.code === 'Digit4' ? 0 : 1; // v2.18：4 左格、5 右格
    } else if (e.code === 'KeyR' && station === 'staging') {
      if (!e.repeat) cooking.stagingSlot = 1 - cooking.stagingSlot;
    } else if (e.code === 'KeyQ' && (g.hand || (station === 'stove' && g.pan?.stage === 'burnt'))) {
      if (!e.repeat) {
        if (g.hand) g.discard();
        else g.clearBurnt();
      }
    } else if (e.code === 'KeyF' && g.hand) {
      if (!e.repeat) {
        // v2.18 throwHeld：照角色面向輕度輔助瞄準（煎鍋、選中盤位、暫放區），沒對到就掉在前方地上；目標接不下也掉地上
        const item = g.hand;
        const ry = this.avatar?.root.rotation.y ?? 0;
        let { kind, to } = throwTarget(cooking, p, { x: Math.sin(ry), z: Math.cos(ry) });
        let result = kind === 'pan' ? g.throwPan() : kind === 'plate' ? g.throwPlate() : kind === 'staging' ? g.throwStaging() : g.throwGround();
        if (!result.ok && kind !== 'ground') {
          result = g.throwGround();
          kind = 'ground';
        }
        if (result.ok) {
          if (kind === 'ground') Object.assign(g.groundItems[g.groundItems.length - 1]!, to);
          cooking.toss = { item, from: p, to, at: Date.now() };
        }
      }
    } else if (/^Digit[123]$/.test(e.code)) {
      if (!e.repeat) g.choose(g.activeOrders[Number(e.code.slice(-1)) - 1]!);
    } else return false;
    return true;
  }

  private homeDisco: DiscoMode = 'off'; // 客廳舞廳燈（2026-11-23 使用者）；開關同步、燈光各自算
  private homeDiscoAt = 0; // 切換的電腦時間，同步時取比較新的
  private homeBeat: (() => BeatLevel) | null = null;
  private homeGarage: GarageState = { open: 0, hold: 0 };
  private homePoolDoorOpen = false;
  private homeUseState: HomeUseState = { kitchenTap: false, bathTap: false, shower: false, tub: false, toiletFlush: false, stove: false, food: null, toaster: 'off', fridgeOpen: false, fridgeStock: true, drink: null };
  private homeBathSeat: 'tub' | 'toilet' | null = null;
  private homeFlushUntil = 0;
  private homeToastReadyAt = 0;
  private homeCookedAt = 0;
  private homeCookRemaining = 0;
  private homeDoorT = 0;
  private costcoDoorT = 0;
  private costcoLift: { x: number; z: number; y0: number; y1: number; t0: number; dur: number } | null = null;
  private homeDoorUntil = 0;
  private homeTvChannel = -1;
  private homePs5 = false;
  private homePcOn = false;
  private homeUiPaused = false;
  private costcoDoorUntil = 0;
  private costcoView: CostcoView | null = null; // 郊區好市多（S160）
  private costcoState: CostcoState | null = null;
  private costcoShoppers = new Map<number, { root: THREE.Group; mixer?: THREE.AnimationMixer; idleAct?: THREE.AnimationAction; walkAct?: THREE.AnimationAction; moving?: boolean; ps5: THREE.Object3D; gta6: THREE.Object3D }>();
  private costcoStaff: { root: THREE.Group; mixer?: THREE.AnimationMixer }[] = [];
  private lootBag: LootBag = { ps5: false, gta6: false, unpaid: false };
  private ownedLoot: OwnedLoot = { ps5: false, gta6: false, method: null };
  private playerLootMesh: { group: THREE.Group; ps5: THREE.Object3D; gta6: THREE.Object3D } | null = null;
  private leisureModel: LeisureModel | null = null;
  private gossipCount = 0;
  private gondola: Gondola | null = null;
  private gondolaModel: GondolaModel | null = null;
  private gondolaKit: GondolaKit | null = null; // 纜車車廂、支柱模型（S122，遊玩模式才載）
  // 在纜車車廂裡走（S122）：哪台車廂、車廂局部座標（gondola.ts 的 CabinPoint）
  private gondolaWalk: ({ id: number } & CabinPoint) | null = null;
  private melon: KitMesh | null = null; // 吃瓜群眾手上的西瓜片（S122，Food Kit watermelon.glb 的一片）

  private cityArea: Box | null = null; // 城市（含外圍道路）範圍；郊區、高架另外判斷
  private suburbGroup: THREE.Group | null = null;
  private beachView: BeachView | null = null; // 沙灘與海（S132），每格更新浪
  private portView: PortView | null = null; // 軍港（S140），每格掃探照燈
  private npcs = new Map<SiteKind, { root: THREE.Object3D; mixer: THREE.AnimationMixer; bubble: HTMLElement; mood: HTMLElement; tag: CSS2DObject; broom: THREE.Object3D; x: number; z: number; heading: number; lastGreeting: number; turn: number }>();
  private mazu: MazuModel | null = null;
  private incense: number[] = []; // 自己插的每把香（三支）燒到幾秒（performance.now）；只有自己看得到
  private incenseGroup: THREE.Group | null = null;
  private fireUntil = 0; // 金爐的火燒到幾秒
  private lampsLit = 0;
  private church: ChurchModel | null = null; // 教堂（S38-3）
  // 自己走到動作點位（S38，使用者覺得瞬移太突兀）：沿 path 走，到了面向 dir、跑 then 裡排著的動作；走太久就直接站過去
  private autoWalk: { path: Point[]; dir: THREE.Vector3; speed: number; since: number; then: (() => void)[] } | null = null;
  private riteTap = { at: -Infinity, count: 0 }; // 自己敲木魚、撥念珠（S38，riteModel 照它擺手）
  private spotAt: Point | null = null; // 剛走到的動作點位（goToSpot）：在那裡做動作就照點位的方向，不轉向建築中心
  private riteView = false;
  private riteYaw = 0; // 使用者拖曳轉了多少（弧度，繞人物）
  private riteZoom = 1; // 滾輪拉近拉遠的倍數
  private riteDrag = false;
  private immersive = false; // 臨場模式（S38，使用者要 inpeace.online 那種臨場感）：第一人稱、呼吸起伏
  private firstPerson = false; // 這格臨場模式用第一人稱（自己的角色不畫：鞠躬時鏡頭往前移，會從頭裡面看出去）
  private ritePitch = 0; // 臨場模式拖曳上下看（弧度）
  private riteSide = 1; // 鏡頭在人物哪一邊（1 左、−1 右）
  private riteCam: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null; // 平滑跟著的鏡頭位置與看的點 // 聖地面板開著（鏡頭轉到人物前側方）
  private doves: { obj: THREE.Group; at: number; from: THREE.Vector3; dir: THREE.Vector3 }[] = []; // 教堂放飛的鴿子（只有自己看得到）
  private candlesLit = 0;
  private shrine: ShrineModel | null = null; // S38-4
  private pyramid: PyramidModel | null = null; // S38-5
  private emaHung = 0; // 自己這週掛的繪馬（CityView 照 localStorage 給）
  private blessedAt: Partial<Record<SiteKind, number>> = {}; // 每座聖地上次參拜補血的電腦時間（S38-6）
  private sanctuaryKind: SiteKind | null = null;
  private nearBeach = false;
  private wasInHome = false; // 剛走進住家才收一次武器（2026-11-24 使用者），屋裡再拿出來不會一直被收
  private vends: VendSpot[] = [];
  private vendProps: THREE.Object3D[] = [];
  private vendCool = new Map<number, number>(); // 主機：第幾台冷卻到電腦時間幾秒
  private vendAsked = new Map<number, number>(); // 主機：每條連線上次打販賣機（擋連發）
  private vendShake = new Map<number, number>(); // 第幾台、幾秒開始晃
  private lotsFilled = false; // 主機停過郊區停車場沒有（之後只在空了時補）
  private lotEmpty = new Map<string, number>(); // 停車場從幾秒開始空著、附近沒人（聖地照種類、賽道是 track-汽車）
  // 車：模型（依車款名稱）、車流（路網沒變的重建沿用，車不會跳回起點）、每款車的 InstancedMesh 與開這款的車
  private carKit: Record<string, KitMesh[]> | null = null;
  private roadKit: RoadKit | null = null; // 街道零件（S44），還沒載好照舊畫標線
  private aircraft: AircraftKit | null = null; // 直升機與飛機模型（S41），還沒載入時用基本幾何拼的
  private traffic: { roads: string; state: Traffic } | null = null;
  private carGroups: { meshes: THREE.InstancedMesh[]; cars: Car[]; lift: number }[] = [];
  private disposed = false;
  private pings = new Map<number, { tag: CSS2DObject; timer: number }>(); // 標記：誰標的 → 畫面上那個
  // 城市居民（S53）：模型模板、居民狀態、每個人畫出來的角色、這格收到的嚇人事件
  private resKit: ResKit | null = null;
  private residents: Residents | null = null;
  private resSig = '';
  private resRigs = new Map<number, ResRig>();
  private resThreats: Threat[] = [];
  private resDowned = new Map<number, number>(); // 不是主機時自己剛打倒的（編號 → 時間），主機那包還沒算到前不讓他站回來
  private dimmed = new Set<string>();
  private palette = DAY;
  // 遊戲時間（S84）：遊玩模式（走進城市）的天色與光線照 `atmosphereAt` 連續變，俯瞰維持 DAY／NIGHT 兩態（跟深淺色）。
  // 時間模式下建築底色一律照白天烤（palette 固定 DAY），夜晚全靠光線變暗，所以不用重建城市；只有會發光的東西（路燈、玻璃、機場燈）
  // 登記在 nightFx，每格照夜色更新
  private themeDark = false;
  private lightPalette = DAY; // 光線漸變的起點（跟著深淺色）；`palette` 是建立時烤的底色，遊玩模式固定 DAY，兩者可以不同
  private timeTarget = 0; // 1＝遊玩模式（走進城市）、0＝俯瞰
  private timeMix = 0; // 目前跟著遊戲時間的程度，往 timeTarget 漸變（進出遊玩模式時光線不會跳）
  private atmosphereLive = false; // 上一格還在跟遊戲時間混（回到 0 的那一格要再收一次尾）
  private clockOverride: number | null = null;
  private nightShown = 0; // 目前畫面的夜色 0～1（HUD、聲音用）
  private dimSky = new THREE.Color(); // 有貼圖的建築被篩掉時往這個顏色混；所有材質共用同一個，天色變時原地更新
  private nightFx: ((night: number) => void)[] = [];
  private tmpA = new THREE.Color();
  // 四季（S85）：建築以外的底色（草地、樹葉、地面）建立時就烤進這一季的顏色，`bakedSeason` 是烤進去的那一季
  // （null＝遊玩模式關閉，不烤）。2026-11-25 起遊玩模式的俯瞰也烤（使用者選）：原本俯瞰不烤，進出走路都要整城重建換顏色、卡好幾秒；
  // 天色、日照、天氣不用重建，跟遊戲時間一起每 0.25 遊戲分鐘重算
  private seasonOverride: Season | null = null;
  private bakedSeason: SeasonWeights | null = PLAY ? onlySeason(dominantSeason(seasonWeights(new Date()))) : null;
  private weather: Weather = NO_WEATHER;
  private weatherFx = new WeatherFx();
  private skyBodies = new SkyBodies();
  private fireworks = new FireworksView(); // 海上煙火（S137）
  private fwAt: FireworksAt | null = null; // 外海發射區（有海才有，placeSuburbs 算）
  private fwMinute: number | null = null; // 上一格的遊戲分鐘（聲音事件照兩格之間跨過的算）
  private nextSeasonCheck = 0;
  private layout: CityLayout | null = null;
  private hemi = new THREE.HemisphereLight();
  private sun = new THREE.DirectionalLight();
  private sunBase = SUN_REST.clone(); // 太陽方向（atmosphere 算的位置，原點為中心）；實際位置照陰影中心加上去（placeSun）
  private readonly blobs = new BlobShadows();
  private readonly blobAt = new THREE.Vector3();
  private readonly blobDir = new THREE.Vector3();
  private shadowAt = 0;
  private shadowFocus = new THREE.Vector3(Infinity, 0, 0);
  private shadowSun = new THREE.Vector3();
  private shadowR = 0;
  private shadowDirty = true; // 城市、郊區重建了
  private readonly cullSphere = new THREE.Sphere();
  private followInside: 'home' | 'club' | null = null; // 跟隨鏡頭上一格在哪個室內（進出時直接跳，不穿牆）
  private readonly carFrustum = new THREE.Frustum();
  private readonly carProj = new THREE.Matrix4();
  private fogCache: { at: number; far: number; cam: THREE.Vector3; list: THREE.Object3D[] } | null = null; // fogCull 上次算的名單
  private readonly animLod = new WeakMap<object, { acc: number; n: number }>();
  private hovered: string | null = null;
  private frame = 0;
  private resizeObserver: ResizeObserver;
  private downAt = { x: 0, y: 0 };
  // 左鍵按下時游標是不是鎖著：按住中按 Esc 放開游標，放開左鍵時不再鎖回（S96）
  private downLocked = false;
  // 行走：鎖定游標轉頭、按著的移動鍵、碰撞方框與邊界、進入前的俯瞰位置、正在飛的鏡頭
  private mode: CityMode = 'orbit';
  private look: PointerLockControls;
  private keys = new Set<string>();
  // 詳細面板開著：行走暫停，鍵盤留給面板（使用者決定）
  private paused = false;
  private walkBoxes: Box[] = []; // 建築加上停著的車
  private buildingBoxes: Box[] = [];
  private propBoxes: Box[] = [];
  private camBoxes: Box[] = [];
  private driveBoxes: Box[] = []; // 建築與街道家具，沒加半徑（開車時照車頭方向加上車身外框）
  // 我的車（S131）：叫哪一款、上次叫出來（或開過後停下）的位置、上次叫的時間、現在開的是不是它
  private myVehicle = CAR_MODELS.indexOf(DEFAULT_VEHICLE);
  // id 是那台車的編號；不是主機時要等主機停好、下一包車流才知道，先是 null（floor：主機給的編號一定不小於它）
  private summoned: { id: number | null; x: number; z: number; v: number; floor: number; sentAt: number; announce: boolean } | null = null;
  private summonAt = -Infinity;
  private summonRide = false;
  // 正在開的車（已經離開車流，car.free 每格跟著 state 更新）；開車時 eye 跟著車走
  // yaw、pitch：滑鼠繞著車看的角度（0 是車後方），上車時歸零
  // under（S35 地下道）：在下層（從坑道開進來，在路口下面也是下層；離開坑道與路口就回地面）
  private driving: { car: Car; state: DriveState; yaw: number; pitch: number; under: boolean; lean: number; air?: Air } | null = null; // lean：摩托車轉彎傾斜（S43）；air：郊區裡車的高度與垂直速度（S50，可以離開路面）
  private bikes: { spots: BikeSpot[]; empty: number[] } | null = null; // 摩托車停車點與各自空了幾秒（S43，主機補車用）；S158 起也含海邊租車站的腳踏車（v）
  private carHint: CarHint = null;
  // 被撞開、還在滑的車（都已經是 free）；滑停了就移掉
  private slides = new Map<Car, Slide>();
  // 被撞開的車：滑停後倒數，歸零就移出車流（車流撞開時已經補過車）；搶來開就不再倒數
  private wrecks = new Map<Car, number>();
  private wear: Wear = new Map(); // 火神機砲打在各台載具上累積的傷害（S74；只算自己打的）
  // 輪胎痕：環狀覆寫的 InstancedMesh（不在 city 群組裡，重建不清掉）；每段的年紀（Infinity＝空的）、下一段寫哪格、上一格兩個後輪的位置
  private skids = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    // 跟路面一樣受光、吃陰影，往 palette.road 淡才真的融進路面（不受光的材質夜晚、陰影裡會淡成比路面亮的痕）
    new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    SKID_MAX
  );
  private skidAge = new Float32Array(SKID_MAX).fill(Infinity);
  private skidNext = 0;
  private lastWheels: [Point, Point] | null = null;
  private mud = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshLambertMaterial({ color: '#ffffff' }), MUD_MAX);
  private mudPos = Array.from({ length: MUD_MAX }, () => new THREE.Vector3());
  private mudVel = Array.from({ length: MUD_MAX }, () => new THREE.Vector3());
  private mudAge = new Float32Array(MUD_MAX).fill(Infinity);
  private mudGravity = new Float32Array(MUD_MAX).fill(MUD_GRAVITY);
  private mudColor = new THREE.Color();
  private mudNext = 0;
  private mudOwed = 0;
  private mudSize = new Float32Array(MUD_MAX).fill(1);
  private beachTrails = new BeachTrails();
  private beachStep = 0;
  private beachFoot = 1;
  private beachPrev: Point | null = null;
  private swimRipple = 0;
  // 跳躍：離地高度與往上的速度（落地時兩個都是 0）
  private jumpY = 0;
  private jumpV = 0;
  private walkArea: Box | null = null;
  private orbitPose: { position: THREE.Vector3; target: THREE.Vector3 } | null = null;
  // 跟隨別人（S49，使用者決定只在俯瞰時）：跟誰、開始前的俯瞰鏡頭（停止時放回去）
  private following: { id: number; from: { position: THREE.Vector3; target: THREE.Vector3 } } | null = null;
  // 人站的位置（眼睛高度）：第一人稱鏡頭就在這裡，第三人稱鏡頭在它後上方
  private eye = new THREE.Vector3();
  private mapLook = new THREE.Vector3();
  private thirdPerson = false;
  private carFirstPerson = false; // 開車、騎車時第一人稱（V 切換；預設追車鏡頭）
  private cockpit: ReturnType<typeof makeCockpit> | null = null; // 第一人稱的車內（driverView 每格擺好，其他時候藏起來）
  // 第三人稱看到的自己（avatarName 是目前要的角色）：載入前或載入失敗時第三人稱照樣能用，只是看不到角色
  private avatarName: Avatar | null = null;
  private avatar: Rig | null = null;
  // 自己這格的動作（S32 送給別人；角色還沒載入也照算）
  private myPose: AvatarPose = 'idle';
  // 正在做的參拜動作（S38，rites.ts；別人照 rt 自己播）；plant 是天公爐前持香拜完要插香
  private rite: (Rite & { plant: boolean }) | null = null;
  // 別人（S32，連線編號 → 收到的狀態、畫出來的位置、名牌、角色或車）；不在 city 群組裡，重建不動
  private peers = new Map<number, Peer>();
  // 自己頭上的聊天泡泡（第三人稱、開車時看得到）；別人的泡泡在名牌裡
  private selfBubble = bubbleAnchor();
  private bubbleTimers = new Map<HTMLElement, number>();
  // 車流同步（S32-3）：主機跑全部（補車、撞開、被撞的車消失）；不是主機時照樣在本機跑（車才會平滑），
  // 收到主機的車流就照編號校正，搶車、撞車、停車改成事件送給主機算
  private trafficHost = true;
  // 城裡（含俯瞰）只有自己：死亡畫面才放慢整個世界（CityView 照完整的在線名單給；peers 只有走路、開車的人）
  private alone = true;
  private trafficEvents: TrafficEvent[] = [];
  private lastKnock = { id: 0, at: 0 }; // 不是主機時，車還沒被主機撞開前每格都會撞到，同一台 KNOCK_REPEAT 秒內只送一次
  private syncedAt = 0; // 上次照主機的車流校正成功（performance.now 秒）
  // 被撞死了幾秒（S33）；活著是 null。死掉期間不能動、不能上車，DEATH_SECONDS 後復活
  private dead: number | null = null;
  private deathAngle = 0; // 死亡鏡頭繞到哪個角度
  // 攻擊（S35）：血量、上次受傷與出手的時間（performance.now 秒）、還沒送出去的打擊
  private hp = MAX_HP;
  private hurtAt = 0;
  private swimState = freshSwim();
  private swimHint = '';
  private wanted: Wanted = WANTED_NONE; // 通緝（S56）
  // 警察（S56-2，見 police.ts）：狀態、模板、畫出來的東西
  private police = { cruisers: [] as Cruiser[], cops: [] as Cop[], nextId: 1, respawn: 0, gone: new Map<number, number>(), goals: new Map<number, { p: Point; final: boolean; along?: Point; passed?: Point; t: number }>(), knocked: new Map<number, number>(), taken: new Map<number, number>() };
  private copKit: CopKit | null = null;
  private copRigs = new Map<number, CopRig>();
  private cruiserViews = new Map<number, CruiserView>();
  private policeSeen = false;
  // 警用直升機（S56-3）：wreck 是被擊落後過了幾秒（null 是還在飛）
  private copter: { model: HeliModel; x: number; y: number; z: number; heading: number; fire: number; wreck: number | null; boomed: boolean } | null = null;
  private copterRespawn = 0;
  // 警方戰鬥機（S179）：通緝 3 星而且在開戰鬥機時派，見 policeJets.ts 與 updatePoliceJets
  private policeJets: { jet: PoliceJet; view: ReturnType<CityScene['makeArmyView']>; boomed: boolean }[] = [];
  private jetWait: number[] = []; // 打下來的那幾架還要幾秒才補
  private nextJetId = 0;
  private jetLock: LockWarn = 0;
  // 別人的警察（S56-4）：連線編號 → 他送的 po 與畫出來的東西（只有畫面）
  private patrolRefill = PATROL_REFILL;
  private peerRunOver = new Map<string, number>(); // 撞倒別人的警察：上次送的時間
  private policeHits: PoliceHit[] = []; // 打到別人的警察（2026-11-03），CityView 送出後清掉
  private peerPolice = new Map<number, { view: PoliceView; cars: CruiserView[]; cops: CopRig[]; heli: HeliModel | null; jets: Map<number, THREE.Object3D> }>();
  private wantedShown = '';
  private crewSeen = new Map<number, number>(); // 上一格同車的人幾顆星（shareStars）
  private tumble: { vx: number; vz: number; until?: number } | null = null; // 跳車後往前滾（S55），滾完才能走
  private attackAt = -Infinity;
  private hits: Hit[] = [];
  private reapers: { g: THREE.Group; at: number }[] = []; // 死亡筆記的死神（S171）
  private connId: number | null = null;
  // PS5 開賣搶購賽（S180，見 ps5Rush.ts）
  private rush: RushState | null = null;
  private rushView: RushView | null = null;
  private rushStore: Costco | null = null; // 這份 view／方框是照哪個賣場建的（郊區重建會換）
  private rushLocalBoxes: Box[] = [];
  private rushOffset = 0; // 開發時把場次往前挪（?rush=秒）
  private rushEvents: RushEvent[] = [];
  private rushKnockSeen = 0;
  private rushBoostUntil = 0;
  private rushGrabSent = 0;
  private rushLastT = -Infinity;
  private rushSimT = 0; // 主機模擬到比賽時間幾秒
  private rushFinal: { rank: number; total: number } | null = null;
  private rushWasHolding = false;
  private rushWasHost = false;
  private rushLive = false; // 主機：賣場裡有人在比
  private rushHudKey = '';
  // 武器店（S35）：櫃台前的位置（按 E 的範圍從這裡算）、擋人的方框；每個人照佈局算出來一樣
  private highway: Highway | null = null; // 環城高架（S35）；城市太小時沒有
  // 車行地下道（S35）：路口與方向、開車時上層／下層要多擋的牆
  private unders: Underpass[] = [];
  private underWalls = { surface: [] as Box[], under: [] as Box[] };
  // 走路在不在地下道下層（2026-11-04 使用者要求人走得進地下道；同 driving.under：進坑道是下層、路口那格維持、離開回地面）
  // shortcut: 狀態沒送層，別人看到你在路口下面時畫在上層、居民和警察走路也不分層；要準再在 PeerWire 帶 under
  private walkUnder = false;
  private walkBoxesUnder: Box[] = []; // 下層走路擋人的方框（walkBoxes 換成下層的牆）
  private ownerColors = new Map<number, string>(); // 每個人的顏色（S35，屋頂用）
  // 身上每種槍剩幾發、拿在手上的
  private ammo: Partial<Record<Gun, number>> = {};
  private reloading: { gun: Gun; done: number } | null = null;
  private weapon: Weapon = 'punch';
  // 開槍（S35-3）：左鍵按著（步槍連發）、狙擊鏡、換槍選盤（滑鼠累計移動）、手上的槍模型、彈道線
  private firing = false;
  // 手榴彈開始蓄力的時間（秒，S96）；null 是沒在蓄
  private grenadeStarted: number | null = null;
  private scoped = false;
  private wheel: { dx: number; dy: number } | null = null;
  private summonWheel: { dx: number; dy: number } | null = null; // 按住 C 的叫車輪盤（S144）
  private pingWheel: { dx: number; dy: number; at: { x: number; y: number; z: number } } | null = null;
  // 俯視 2D 像素模式（S125）：開著時每格改畫 pixel 的 scene，3D 照常模擬只是不畫；pointerAt 是游標在畫面上的位置（2D 的「準心」）
  private pixel: PixelView | null = null;
  private pixelOn = false;
  private pixelShadowAt = -Infinity; // 2D 上次重算陰影的時間
  private pixelFlat: THREE.Object3D[] | null = null; // 2D 有城外像素地面時底層不畫的貼地平面（flatGround）；clearCity、dropSuburbs 清掉
  private pixelWorldOf: Suburbs | null | undefined = undefined; // 城外像素地面照哪一份郊區算的（同一份就不重算、不重烤）
  private pixelCovered: THREE.Object3D[] | null = null; // 2D 底層不畫的 3D 物件（被像素城市整個蓋住）；clearCity 清掉，下次 renderPixel 重算
  private pixelTrees: PixelTrees | null = null; // 城外的像素樹（2D 第一次開才建）
  private springReveal: { center: Point; until: number } | null = null;
  private pixelMountain: PixelMountain | null = null;
  private pixelHill: PixelHill | null = null; // 山寺那座山的像素地形（2D 第一次看到城外才建，terrainPixel.ts）
  private pointerAt: { x: number; y: number } | null = null;
  private held: Held | null = null;
  private tracers: { line: THREE.Line; age: number }[] = [];
  // 頂樓跳傘（S36）：tower 不是 null 時不跑 walk()；nearTower 是站在哪棟能上頂樓的門口（按 R 搭電梯）
  private tower: Tower | null = null;
  private nearTower: Building | null = null;
  private towerHint: TowerHint = null;
  private canopy = makeCanopy();
  private cushions: Cushion[] = [];
  private sync: { start: number; out: THREE.Vector3 } | null = null;
  private leaves = makeLeaves();
  private leafVel = new Float32Array(LEAF_COUNT * 3);
  private leafAge = Infinity;
  // 射擊回饋：撞擊碎屑、彈孔（環狀覆寫，跟輪胎痕一樣）、槍口閃光、細東西的射擊範圍、最近打中誰（算倒地是不是自己打的）
  private bursts: { pts: THREE.Points; vel: Float32Array; age: number }[] = [];
  // 爆炸動畫（S35 火箭）：火球、黑煙；myBooms 是自己炸的，交給 CityView 送給別人也畫
  private booms: { group: THREE.Group; y: number; age: number; r: number; life: number }[] = []; // r 火球半徑、life 秒數（巨人的大爆炸比較大、比較久，S188）
  private bolts: { group: THREE.Group; age: number }[] = []; // 巨人變身的落雷（S188）
  private myBooms: [number, number, number][] = [];
  private shake = 0;
  // 直升機（S35）：停機坪在屋頂最高那棟；heli 跨重建保留（停在哪就在哪），piloting 是自己在開
  // wreck：被擊落後剩幾秒換新的一台（null 是好的）；parked：上一格是不是停著（變了才重算擋人的方框）
  private heli: (HeliModel & { state: HeliState; spin: number; wreck: number | null; parked: boolean }) | null = null;
  private piloting = false;
  private heliRocketAt = -Infinity; // 上次發射直升機火箭（秒）
  // 秘技變身怪獸（S126）：模板、自己變身中的那隻（until 是 Date.now 毫秒）、秘技輸入到第幾個鍵
  private kaijuKit: KaijuKit | null = null;
  private titanKit: KaijuKit | null = null; // 巨人（S188）：市民模型放大
  // 鉤索裝置（S188）：城裡有別人變成巨人時，武器換成刀、右鍵射釘擺盪（odm.ts）；odm 不是 null 就是在空中（或站在屋頂上等下一次射釘）
  // slash：繩子釘在那隻巨人的後頸上、拉到砍得到就砍（連線編號、還剩幾秒；2026-11-25 使用者：對後頸按攻擊是射新的線收縮拉過去）
  private odm: { vel: THREE.Vector3; anchor: THREE.Vector3 | null; rope: number; on: { id: number; off: THREE.Vector3 } | null; slash: { id: number; left: number } | null } | null = null;
  private odmPrevWeapon: Weapon | null = null; // 換成刀之前拿的武器，巨人不見了換回來
  private odmFx: { rope: THREE.Mesh; tip: THREE.Mesh; aim: THREE.Mesh; napes: THREE.Mesh[]; blades: THREE.Group[]; aimAt: number } | null = null; // 繩子、釘點、落點提示、後頸標記、雙刀
  // breath：左鍵按著噴光束（tick／boom 是下次拆樓、爆炸的倒數，to 是這格光束終點，送給別人畫）
  // hp／hurtAt：血量與上次被打（S126，只有玩家打得痛）；dying：被打死後倒地幾秒了，killer 是誰打死的
  private kaiju: { until: number; rig: KaijuRig; heading: number; breath: boolean; beam: THREE.Group; tick: number; boom: number; to: THREE.Vector3 | null; hp: number; hurtAt: number; dying: number | null; killer: number | null; energy: number; held: boolean; drained: boolean; stomp: number; foot: number; titan: boolean; vent: number; show: number; killHow: KillHow } | null = null; // killHow：被什麼打死（擊殺通知）；titan：巨人（S188；energy 是蒸氣蓄力，vent 是冷卻，show 是爆發後冒蒸氣還剩幾秒）
  private kaijuHudSent = '';
  private konamiBuf = { n: 0, at: 0 };
  private summonBuf = { n: 0, at: 0 }; // 反過來那串（S129 召喚電腦怪獸）
  private titanBuf = { n: 0, at: 0 }; // 巨人的秘技與反過來那串（S188）
  private titanSummonBuf = { n: 0, at: 0 };
  // 自己召喚的電腦怪獸（S129）：自己的分頁算，狀態送 nk；畫面、射擊、鎖定照「編號 id 的在線怪獸」走（peers 裡一位假的）
  private npc: {
    id: number; until: number; x: number; z: number; heading: number; hp: number; hurtAt: number; dying: number | null;
    energy: number; breath: boolean; drained: boolean; to: THREE.Vector3 | null; tick: number; boom: number; stomp: number; foot: number;
    prey: { x: number; z: number; at: () => THREE.Vector3 | null } | null; focus: number; sent: number;
    titan: boolean; vent: number; // 叫出來的是巨人（S188，下下上上下下上上）：不噴光束，走過去踩、蒸氣爆發（vent 冷卻），只有刀砍後頸打得倒
  } | null = null;
  // 軍隊（S126）：自己變身時打自己的（army，自己算）、別人變身時打他的（peerArmies，照他送的畫）；畫的東西照 `擁有者:編號` 記
  private army: Army | null = null;
  private peerArmies = new Map<number, UnitView[]>();
  // 自己在開別人軍隊裡的那台（S126）：owner 是變身的人、id 是那台的編號；地面的照 drive 算、戰鬥機照 plane 算；
  // cool 是下次能開火的時間、since 是上車時間（等變身的人確認）；crashed 是墜毀時要送一次的最後狀態
  private armyRide: { owner: number; id: number; kind: 'tank' | 'missile' | 'jet'; drive?: DriveState; plane?: PlaneState; cool: number; since: number; gone: number; turret?: number } | null = null;
  private peerBaseRides = new Map<number, { slot: number; x: number; lift: number; z: number; heading: number; turret: number }>(); // 別人平常開走的基地載具（S128）
  private armyCrash: number[] | null = null;
  private armyViews = new Map<string, { kind: UnitKind; obj: THREE.Object3D; rig?: CopRig; rotor?: THREE.Object3D; gear?: THREE.Object3D; turret?: THREE.Object3D; burnt: boolean; fallback: boolean }>();
  private tankKit: KitMesh[] | null = null;
  // 怪獸拆路（S126）：路面、高架橋面、軌道上的焦坑與碎塊（環狀覆寫），城裡沒有怪獸了就全部清掉（同建築長回來）
  private treeDamage = new TreeDamage();
  private treeDamageOf: { s: Suburbs | null; l: LeisureLayout | null } | null = null;
  private pixelScarMarks = new Map<number, PixelScar>();
  private scars: { pit: THREE.InstancedMesh; rubble: THREE.InstancedMesh; next: number } | null = null;
  private jetKit: KitMesh[] | null = null;
  private soldierKit: CopKit | null = null;
  private heliPod = 1; // 這發從哪一側的發射架（左右輪流）
  // 當乘客（S35）：直升機或別人開的車；駕駛的連線編號（直升機沒人在開時 −1）、座位、上一格載具的位置（下車、跳機從這裡算）
  // S64 起也能坐別人開的小飛機（kind 'plane'）
  private riding: { kind: 'heli' | 'car' | 'plane'; pilot: number; seat: number; last: HeliState; moto?: boolean } | null = null; // moto：坐的是機車後座（騎士死了跟著摔死）
  /** 在直升機上（自己開）或當乘客（直升機、汽車）、在環狀線車站或車廂裡：不會被撞、不算車流障礙（自己開車另外看 driving） */
  private get aboard() {
    return this.inVehicle || !!this.railWalk || !!this.gondolaWalk;
  }
  /** 開飛的、當乘客：不能打、不畫手上的槍；環狀線車站、車廂裡照常能用武器（2026-11-04 使用者要求） */
  private get inVehicle() {
    return !!this.hopRiding || this.piloting || !!this.riding || this.flying || !!this.armyRide || !!this.boating || this.atHelm || this.aaGun || !!this.interior;
  }
  /** 開車、騎車、坐別人的汽車機車：車上也能開槍（2026-11-05 使用者要求；直升機、飛機不行） */
  private get inCar() {
    return !!this.driving || this.riding?.kind === 'car';
  }
  // 環狀線（rail.ts）：路線、車站在 city 群組（重建一起清）；trains 是每列車的車廂
  private rail: Rail | null = null;
  private trains: TrainCar[][] = [];
  private branch: Rail | null = null;
  private branchTrains: TrainCar[][] = [];
  private railLine: 'ring' | 'branch' = 'ring';
  private get activeRail() { return this.railLine === 'branch' ? this.branch : this.rail; }
  private get activeTrains() { return this.railLine === 'branch' ? this.branchTrains : this.trains; }
  private get railways() { return [this.rail, this.branch].filter((r): r is Rail => !!r); }
  // 在車站或車廂裡走：車站用站座標（a 沿行車方向、b 往月台那側）；車廂用列車座標（a 從車頭往後、x 往右），h 是上一格車廂的方向（轉彎時視線跟著轉）
  private railWalk: { kind: 'station'; st: number; a: number; b: number } | { kind: 'train'; k: number; a: number; x: number; h: number } | { kind: 'track'; s: number; off: number } | null = null;
  // 可以開的小飛機（S40-3）：停機坪上一台（不在 city 群組，第一次有機場才放）；flying 是自己在開；wreck 是墜毀後還剩幾秒換一台新的
  // idle：沒人開、停在停機位以外的地方多久了（草地、屋頂走不到，PLANE_RETURN 秒後開回停機位）
  private plane: (SmallPlane & { state: PlaneState; wreck: number | null; standKey: string; idle: number }) | null = null;
  private flying = false;
  // 碼頭與船（S139）：pier 照 seaLayout 算（純函式，模型沒載好也走得上去）；boatKit 在 loadRareKits 載；
  // boats 每個人城裡各一艘郵輪、一艘快艇停在碼頭（同小飛機：不同步，別人開走那一種時藏起自己那艘）；boating 是自己在開的那艘
  private pier: Pier | null = null;
  private pierView: { group: THREE.Group; buoys: THREE.Object3D[] } | null = null;
  // OFFICE 資訊業紓壓遊樂場（S162）：側門在哪一棟、招牌、地圖底下的房間、家具模型、自己在不在裡面
  private drunk: Drunk = SOBER; // 夜店吧檯喝了多少（S185，見 drink.ts）
  private drunkFx: DrunkFx | null = null; // 第一次喝醉才建
  private blackoutAt: number | null = null; // 斷片倒地的時間（秒），送回家床上就清掉
  private bartender: { root: THREE.Object3D; mixer: THREE.AnimationMixer; idle: THREE.AnimationAction; pour: THREE.AnimationAction } | null = null;
  private clubObj: THREE.Group | null = null; // 市政大樓後方的夜店外觀（S185）
  private officeAt: OfficeSite | null = null;
  // 夜店門口的保鏢與年齡確認（S195）：保鏢模型、自己的年齡設定（CityView 照帳號給）、正在被推的那段（start 是秒、from 是被推前站的位置）
  private bouncers: BouncerView[] = [];
  private ageGate: AgeGate = 'unknown';
  private shove: { start: number; side: number; from: Point; dir: Point } | null = null;
  private shoveRearm = 0; // 爬起來後這時間（秒）以前、或還沒離開門口，不會再被擋（不會無限推倒）
  private shoveArmed = true;
  private officeSign: THREE.Group | null = null;
  private officeRoom: THREE.Group | null = null;
  private officeKit: OfficeKit | null = null;
  private inOfficeRoom = false;
  private strollers: StrollerView | null = null; // 自行車道上散步的人（S159）
  private exclaim: ExclaimMarks | null = null; // 頭上的驚嘆號（S159）
  private bellTimes = new Map<number, number[]>(); // 誰（自己 −1）最近幾下按鈴的時間（秒，performance.now）
  private resStun = new Map<number, { at: number; x: number; z: number; heading: number }>(); // 被腳踏車、滑板車撞倒的居民（S159）：撞倒的時間（performance.now 秒）與倒下的位置，STUN_SECONDS 後站起來；只有撞的人看得到（主機不知道，躺著時不跟主機的位置走）
  private resLook = new Map<number, { at: number; from: Point }>(); // 被連按鈴嚇到、轉頭看的居民
  private fallen = new Set<Car>(); // 摔倒在地上的腳踏車、滑板車（S158；只有自己看得到，有人騎走就扶起來）
  private bikeKit: Omit<BikewayKit, 'ramp'> | null = null; // 海邊自行車道（S158）的長椅、看板
  private bikeProps: THREE.Group | null = null; // 觀海平台、長椅、租車站看板（不在郊區群組，placePier 重畫）
  private boatKit: BoatKit | null = null;
  private seaCombat: SeaCombat | null = null;
  private seaLife: SeaLife | null = null;
  // 會開的軍艦（S147，見 warship.ts）：主機（trafficHost）算 warship、送 h；每個人送自己的請求 p
  private warship: WarshipState | null = null;
  private warshipReq: WarshipRequest = { ...NO_REQUEST };
  private aaAim = { aimH: 0, aimE: 0, aimD: 0 }; // 自己當防空砲手時這格的瞄準點（updateAA 算、放進軍艦請求）
  private warshipPeers = new Map<number, { req: WarshipRequest; last: RequestSeen }>();
  private warshipSelfLast = { fire: 0, load: 0, eject: 0, sig: 0, dmg: 0 };
  // 軍艦的房間（S147 第 2 版，見 warshipRooms.ts）：在駕駛室或砲塔室裡（地圖底下）；carry 抱著一顆砲彈
  private interior: { room: RoomKind; carry: boolean } | null = null;
  private roomMeshes: THREE.Group | null = null;
  private breech: { door: THREE.Group; rod: THREE.Mesh; pusher: THREE.Mesh; round: THREE.Object3D; casing: THREE.Object3D } | null = null; // 砲塔室砲尾會動的部分（房間設計座標）
  private carryMesh: THREE.Object3D | null = null;
  private warshipRemote: WarshipState | null = null; // 不是主機：收到主機的
  private atHelm = false;
  private helmFromRoom = false; // 從砲塔室的艙門來掌舵的：離開舵輪回砲塔室
  private aaGun = false; // 正在當防空砲手（後甲板紫色光圈按 F）
  private aaFiring = false; // 按著左鍵
  private aaCool: number[] = []; // 每門砲還要幾秒才能再打
  private aaShells: { mesh: THREE.Mesh; pos: THREE.Vector3; vel: THREE.Vector3; flown: number; fuse: number }[] = []; // fuse：飛多遠空爆（定時引信）
  private myAirBursts: [number, number, number][] = []; // 自己的空爆位置，交給 CityView 放進狀態的 ab
  private aaShellGeo = new THREE.SphereGeometry(0.06, 6, 4);
  private aaShellMat = new THREE.MeshBasicMaterial({ color: '#ffd27a' });
  private loadHold = 0; // 在彈藥艙口按住 E 幾秒了
  private loadKey = false;
  private ammoHold: { ammo: 0 | 1; until: number } | null = null; // 自己剛開火／裝填，主機還沒回傳前先照自己的
  private signalSeen = 0;
  private warshipEvents = new Set<number>(); // 主機已經扣過血的海怪事件
  private warshipHud: HTMLDivElement | null = null;
  private wasSunk = false;
  private crewAt = -Infinity; // 最後一次在軍艦上（甲板或房間）的時間：死了照它決定復活在不在船上
  private seaHostId:number|null=null;
  private navyDents=0; // 這艘船被海軍打中幾發（上船歸零）
  // 自己變海怪（S145，海上按上上下下左左右右）：confirmed 是主機已經生出來；dying／killer 記最後看到的，收掉時決定陣亡還是回碼頭
  private seaPilot:{kind:SeaMonsterKind;pose:SeaPilotPose;since:number;confirmed:boolean;dying:boolean;killer:number|null}|null=null;
  private boatFirstPerson = false;
  private navalHitAt = -Infinity;
  private boats: { kind: BoatKind; view: BoatView; state: BoatState; dock: Dock; wreck: number | null; idle: number }[] = [];
  private boating: CityScene['boats'][number] | null = null;
  private dockKey = '';
  private wake: Wake | null = null;
  private flyView = false; // 現在套的是不是開飛機的遠霧
  private heliLook = { yaw: 0, pitch: 0 }; // 開直升機時滑鼠繞著看（同開車的 yaw／pitch，不自己轉回去）
  // ghost：別人的（S35，照他送的彈道畫一份，飛到不爆炸、不算傷害；爆炸照他送的 bm 畫）
  private grenades: { obj: THREE.Object3D; pos: THREE.Vector3; vel: THREE.Vector3; fuse: number; ghost: boolean }[] = [];
  private myShots: ShotWire[] = []; // 自己剛發射的火箭、丟出去的手榴彈，交給 CityView 送給別人畫
  private rockets: { obj: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; t: number; len: number; puffAt: number; ghost: boolean; how: BlastCause | 'rocket'; police?: boolean; homing?: boolean; shell?: boolean; lock?: { key: string; air: boolean; miss?: THREE.Vector3; dir: THREE.Vector3; prev?: { at: THREE.Vector3; t: number } } }[] = [];
  private lock: Lock = NO_LOCK; // 準心對著誰、對了多久（lockOn.ts）
  private lockMark: CSS2DObject | null = null; // 鎖定框（第一次要畫才建）
  private puffs = new PuffCloud(); // 煙團全部共用一個 InstancedMesh（2026-11-12 效能，見 puffs.ts）
  // 倒塌中的建築（S63）：單號 → 開始時間（performance.now 秒）與往哪邊歪；重建好就移掉
  // hold（S126）：變身怪獸拆的樓，倒下後一直是瓦礫，等那隻怪獸（−1 是自己，其他是連線編號）變回人才長回來
  private collapses = new Map<string, { at: number; dir: number; hold?: number }>();
  // 城外拆得倒的地標（使用者 2026-11-12 要求怪獸也能拆聖地那些景點）：五座聖地（site:種類）、基地的瞭望塔與建築（base:i）；
  // 跟城裡的建築共用 collapses（倒塌、瓦礫、怪獸變回人才長回來、cl 同步），畫法是整組壓扁。shortcut：倒了照樣擋人擋車
  private landmarks = new Map<string, { obj: THREE.Object3D; x: number; y: number; z: number; r: number; box: Box; top: number }>();
  private landmarkBase = new WeakMap<THREE.Object3D, THREE.Matrix4>(); // 倒之前的矩陣
  private myCollapses: string[] = [];
  private collapseBase = new WeakMap<THREE.InstancedMesh, Map<number, THREE.Matrix4>>(); // 倒之前的 instance 矩陣
  private planeHit: Building | null = null; // 這一步飛機撞到的建築
  private holes = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(HOLE_SIZE, HOLE_SIZE),
    new THREE.MeshBasicMaterial({ color: '#1d1d1f', polygonOffset: true, polygonOffsetFactor: -2 }),
    HOLE_MAX
  );
  private holeAge = new Float32Array(HOLE_MAX).fill(Infinity);
  private holeNext = 0;
  // 閃大燈：車頭兩團疊加發光的光暈（不用點光源：加光源所有材質要重新編譯，畫面會卡），自己的與別人的共用材質
  private headlightMat = new THREE.SpriteMaterial({ map: this.glowMap, color: '#fff6d8', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  private myLights: THREE.Group | null = null;
  private flashUntil = 0; // 按一下 H 至少亮到這時候（秒，performance.now）
  private flash = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ffd27a', blending: THREE.AdditiveBlending, depthWrite: false }));
  private flashAge = Infinity;
  private shotProps: { box: Box; top: number; kind: Impact }[] = [];
  private recentHits = new Map<number, number>();
  // 地上的補血零食（S36-6）：清單是主機的（不是主機時照主機廣播的換掉）；畫出來的模型（born 是出現的時間、y 是地面高度）；
  // 已經吃過的（撿到的人看到清單裡 by 是自己才吃，換主機不重吃）、送過撿的請求（1 秒內不重送）
  private snacks = new Map<number, SnackDrop>();
  private snackProps = new Map<number, { obj: THREE.Group; born: number; y: number }>();
  private nextSnack = 1;
  private eaten = new Set<number>();
  private snackAsked = new Map<number, number>();
  // 撿到的特效：零食飛進身上、頭上飄出補了多少
  private snackFx: { obj: THREE.Group; from: THREE.Vector3; start: number } | null = null;
  private healTag: { tag: CSS2DObject; start: number } | null = null;
  private flight: {
    from: THREE.Vector3; to: THREE.Vector3; fromLook: THREE.Vector3; toLook: THREE.Vector3;
    fromFov: number; toFov: number; start: number; done: () => void;
  } | null = null;
  private signs: CSS2DObject[] = [];
  private lastFrame = performance.now();
  // 量 FPS 用：最近一秒畫了幾格
  private frames = 0;
  private fpsSince = performance.now();
  fps = 0;

  constructor(
    private container: HTMLElement,
    private events: CitySceneEvents
  ) {
    // 不開抗鋸齒（S135-5，使用者決定）：MSAA 每個像素畫四次，軟體繪圖量到 FPS 3.4 → 6.7，邊緣的鋸齒換得起
    // alpha：客廳電視的 YouTube 疊層放在畫布後面，靠 tvHole 在畫布上挖洞露出來，牆和家具才擋得住它（2026-11-23 使用者截圖電視穿牆）；清除時一樣是不透明
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    this.renderer.setClearAlpha(1);
    this.renderer.domElement.style.position = 'relative'; // 定位元素才照 DOM 順序疊在電視疊層上面
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // 正式版不逐個檢查著色器編譯錯誤：這個檢查每個材質第一次用時都要同步等編譯完成（getShaderInfoLog），載入時有幾十種材質，量到約佔載入的三成；
    // 關掉後瀏覽器可以平行編譯。開發時留著（寫錯著色器才看得到錯誤）
    // （取捨：關掉後著色器編譯失敗不會有 console 錯誤，只看到東西消失或變黑；要查就暫時改成 true）
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // three 0.18x 已拿掉 PCFSoft，原本會警告後自動換成這個
    container.appendChild(this.renderer.domElement);

    // 路牌是疊在 canvas 上的 HTML；滑鼠事件也掛在這層（它蓋在 canvas 上面）
    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'city-labels';
    container.appendChild(this.labels.domElement);

    this.scene.fog = new THREE.Fog(DAY.sky, ORBIT_VIEW.fogNear, ORBIT_VIEW.fogFar);
    this.applyPalette();
    this.scene.add(this.hemi);
    const sun = this.sun;
    sun.position.set(-60, 110, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera;
    s.left = s.bottom = -SHADOW_WIDE;
    s.right = s.top = SHADOW_WIDE;
    s.far = 400;
    this.scene.add(sun, sun.target, this.blobs.mesh);
    this.scene.add(this.city);
    this.scene.add(this.weatherFx.group, this.skyBodies.root, this.fireworks.points);
    // 先建好 instance 顏色：第一次畫之後才建的話，材質已經照「沒有 instance 顏色」編譯了
    this.skids.setColorAt(0, SKID_COLOR);
    this.skids.count = 0;
    this.skids.frustumCulled = false;
    this.skids.receiveShadow = true;
    this.scene.add(this.skids);
    // 每顆的顏色照地面換：第一次畫之前先建好 instance 顏色（之後才建的話材質已照沒有 instance 顏色編譯）
    for (let i = 0; i < MUD_MAX; i++) this.mud.setColorAt(i, this.mudColor.set('#5a3d22'));
    this.mud.count = 0;
    this.mud.frustumCulled = false;
    this.scene.add(this.mud, this.beachTrails.root);
    this.scene.add(this.canopy, this.leaves);
    this.scene.add(this.selfBubble);
    this.holes.count = HOLE_MAX;
    this.holes.frustumCulled = false;
    for (let i = 0; i < HOLE_MAX; i++) this.holes.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    this.scene.add(this.holes);
    this.flash.scale.setScalar(0.09);
    this.flash.visible = false;
    this.scene.add(this.flash);

    this.camera = new THREE.PerspectiveCamera(ORBIT_VIEW.fov, 1, ORBIT_VIEW.near, ORBIT_VIEW.far);
    this.controls = new OrbitControls(this.camera, this.labels.domElement);
    this.controls.enableDamping = true;
    // 不讓鏡頭鑽到地底下
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 380;
    // 行走時轉頭：鎖在標籤層（它蓋在 canvas 上面）；上下看不到正上正下
    this.look = new PointerLockControls(this.camera, this.labels.domElement);
    this.look.minPolarAngle = 0.1;
    this.look.maxPolarAngle = Math.PI - 0.1;
    // 它先發事件才改 isLocked，所以鎖定狀態照事件給，不能讀 isLocked
    this.look.addEventListener('lock', () => this.emitMode(true));
    this.look.addEventListener('unlock', () => this.emitMode(false));
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('mousemove', this.onWheelMove);
    document.addEventListener('mousemove', this.onDriveLook);
    document.addEventListener('pointerlockchange', this.onLockChange);

    const el = this.labels.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onPointerCancel);
    el.addEventListener('pointerleave', this.onLeave);
    el.addEventListener('wheel', this.onRiteWheel, { passive: false });
    el.addEventListener('contextmenu', this.onContextMenu);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.loop();
    this.loadKits();
  }

  // 模型載入進度（S75 載入畫面）：每組模型（不管成功失敗）算一份，完成時已經用它重建好城市
  private loadDone = 0;
  private loadTotal = 0;
  private track(job: Promise<unknown>) {
    this.loadTotal++;
    this.events.loading(this.loadDone, this.loadTotal);
    void job.finally(() => {
      if (this.disposed) return;
      try {
        // 最後一組載完（不管成功失敗）：前面各組完成時排著沒做的重建，這時候一次做完（見 useKit）；要在發 loading 事件之前，載入畫面才不會早一步消失
        if (this.rebuildQueued && !this.othersLoading()) this.rebuildNow();
      } catch (err) {
        // 重建丟例外不能讓載入進度停住（載入畫面永遠不消失）；原本重建在各組的 .then 裡，例外會被 .catch 接住記一行
        console.error('載入完成後重建城市失敗', err);
      } finally {
        this.events.loading(++this.loadDone, this.loadTotal);
        if (this.loadDone === this.loadTotal && this.afterLoad) {
          const next = this.afterLoad;
          this.afterLoad = null;
          next();
        }
      }
    });
  }

  /** 除了正在跑 `.then`／`finally` 的這一組以外，還有別組模型沒載完（呼叫的時候這一組的 `loadDone` 還沒加）。 */
  private othersLoading() {
    return this.loadDone + 1 < this.loadTotal;
  }

  private rebuildQueued = false;
  // 模型還在載入時收到的佈局（見 setLayout）：等最後一組載完才建，fitCamera 也留到那時
  private pendingLayout: { layout: CityLayout; fit: boolean } | null = null;
  private rebuildNow() {
    this.rebuildQueued = false;
    const p = this.pendingLayout;
    this.pendingLayout = null;
    if (p) this.buildCity(p.layout, p.fit);
    else if (this.layout) this.buildCity(this.layout, false);
  }

  // 載入建築模型與街景裝飾，各自完成後用目前的佈局重建；兩組分開載入，裝飾失敗不會讓建築退回方塊
  private loadKits() {
    // 共用外部貼圖（gltfLoader.ts）；建築另外一個 loader：它的色票用完就 close，不能跟街景樹共用同一張
    const loader = gltfLoader();
    const names = Object.keys(MODELS);
    const buildingLoader = new GLTFLoader();
    const kinds = Object.keys(DECOR_MODELS) as DecorKind[];
    this.track(Promise.all(names.map((n) => loadMeshes(buildingLoader, `${KIT_URLS[MODELS[n]!.kit]}${n}.glb`)))
      .then((loaded) => {
        const meshes = Object.fromEntries(names.map((n, i) => [n, loaded[i]!]));
        // 每個 kit 拿第一個模型的色票（同一包共用同一張）把點綴色格換成白色（保留明暗），顏色交給 shader 逐棟乘
        // （S35 前是每種類型換一張；改成照負責人上色後人數不定，每人一張太吃記憶體）
        const accents = {} as ModelSet['accents'];
        for (const kit of Object.keys(KIT_URLS) as ModelKit[]) {
          const src = names.filter((n) => MODELS[n]!.kit === kit).map((n) => meshes[n]![0]?.map).find(Boolean)!;
          accents[kit] = accentTexture(src, ACCENT_CELLS[kit], new THREE.Color('#ffffff'));
        }
        // 畫的時候只用換好色的色票；每個 glb 自己解碼的那張（512×512 的 ImageBitmap，各約 1 MiB）用不到，
        // 現在就放掉——Texture.dispose() 不會 close ImageBitmap，要自己關
        for (const km of Object.values(meshes).flat()) {
          (km.map?.image as ImageBitmap | undefined)?.close?.();
          km.map?.dispose();
          km.map = null;
        }
        // 能疊的摩天樓先切成三段：cut 以下、一層標準層、cut 以上（addModels 照 extra 疊）
        for (const [n, { cut, period }] of Object.entries(STACKS)) {
          const part = (key: string, lo: number, hi: number) => (meshes[`${n}#${key}`] = meshes[n]!.map((km) => ({ ...km, geo: sliceY(km.geo, lo, hi) })));
          part('lo', -Infinity, cut);
          part('band', cut - period, cut);
          part('hi', cut, Infinity);
        }
        this.useKit({ meshes, accents }, disposeModels, (m) => (this.models = m));
      })
      .catch((err) => console.error('建築模型載入失敗，改畫方塊', err)));
    this.track(Promise.all(kinds.map((k) => loadMeshes(loader, DECOR_URL + DECOR_MODELS[k].file)))
      .then((decor) => this.useKit(Object.fromEntries(kinds.map((k, i) => [k, decor[i]!])) as DecorKit, disposeKit, (k) => (this.decorKit = k)))
      .catch((err) => console.error('街景裝飾模型載入失敗，不畫樹', err)));
    const tiles = Object.keys(ROAD_TILES) as (keyof RoadKit)[];
    this.track(Promise.all(tiles.map((k) => loadMeshes(loader, `${ROAD_URL}${ROAD_TILES[k]}.glb`)))
      .then((all) => this.useKit(Object.fromEntries(tiles.map((k, i) => [k, all[i]!])) as RoadKit, disposeKit, (k) => (this.roadKit = k)))
      .catch((err) => console.error('街道零件載入失敗，照舊畫標線', err)));
    // 遊玩模式關閉（S52）：城市只畫靜態街景，車、飛機、零食、販賣機的模型都不載（沒有 carKit 就不建車流）
    if (!PLAY) return;
    // 摩托車載入失敗只是沒有摩托車（停車點照樣有，但看不到），不拖累汽車
    const moto = loadMeshes(loader, `${POLY_URL}motorcycle.glb`)
      .then(fitVehicle(Math.PI, 2 * MOTO.body.len))
      .catch((err) => (console.error('摩托車模型載入失敗', err), null));
    const car = (m: string) => loadMeshes(loader, `${POLY_URL}${m}.glb`).then(fitVehicle(0, CAR_LENGTH[m]!));
    const cars = CAR_MODELS.map(car);
    const ae86 = cars[CAR_MODELS.indexOf('hatchback-sports')]!.then(meshes => mountainVehicle(meshes, 'ae86'));
    const nsr = moto.then(meshes => meshes ? mountainVehicle(meshes, 'nsr250r') : null);
    // 腳踏車（S158）載入失敗只是沒有腳踏車
    const bicycle = loadMeshes(loader, `${POLY_URL}bicycle.glb`)
      .then(fitVehicle(BICYCLE_YAW, 2 * BICYCLE.body.len))
      .catch((err) => (console.error('腳踏車模型載入失敗', err), null));
    const scooter = loadMeshes(loader, `${POLY_URL}scooter.glb`)
      .then(fitVehicle(SCOOTER_YAW, 2 * SCOOTER.body.len))
      .catch((err) => (console.error('滑板車模型載入失敗', err), null));
    const chair = loadMeshes(loader, `${OFFICE_URL}chair.glb`)
      .then(fitVehicle(CHAIR_YAW, 2 * CHAIR.body.len))
      .catch((err) => (console.error('辦公椅模型載入失敗', err), null));
    // 救護車、拖吊車（S191）載入失敗只是事故時沒有它們
    const ambulance = loadMeshes(loader, `${POLY_URL}ambulance.glb`)
      .then(fitVehicle(AMBULANCE_YAW, 1.4))
      .catch((err) => (console.error('救護車模型載入失敗', err), null));
    const tow = cars[CAR_MODELS.indexOf('van')]!.then((meshes) => towTruck(meshes)).catch(() => null);
    this.track(Promise.all([...cars, moto, ae86, nsr, bicycle, scooter, chair, ambulance, tow])
      .then((all) => this.useKit(Object.fromEntries(VEHICLES.flatMap((m, i) => (all[i] ? [[m, all[i]]] : []))), disposeKit, (k) => (this.carKit = k)))
      .catch((err) => console.error('車的模型載入失敗，路上不畫車', err)));
    this.track(Promise.all(['helicopter', 'jet'].map((n) => loadMeshes(loader, `${POLY_URL}${n}.glb`)))
      .then(([h, j]) => {
        const kit = { heli: heliKit(h!), plane: smallPlaneKit(j!) };
        // 直升機、小飛機只建一次，已經放上去的就地換模型
        this.useKit(kit, disposeAircraft, (k) => {
          this.aircraft = k;
          this.swapAircraft();
        });
      })
      .catch((err) => console.error('飛機模型載入失敗，照舊用基本幾何拼的', err)));
    // 武器模型：載好後重建（武器店櫃台的槍跟著換），手上的槍下一格 swapHeld 換成模型；失敗照舊用方塊
    const guns = Object.keys(GUN_MODELS) as HeldKind[];
    this.track(Promise.all(guns.map((g) => loadMeshes(loader, `${POLY_URL}${GUN_MODELS[g]!.file}.glb`).then((m) => fitGun(g, m))))
      .then((all) => this.useKit(Object.fromEntries(guns.map((g, i) => [g, all[i]!])), disposeKit, (k) => (gunKit = k)))
      .catch((err) => console.error('武器模型載入失敗，照舊用方塊', err)));
    // S126 的模型不常用：等上面全部載完（載入畫面消失）才開始載，不拖慢進城市；載好前變身沒反應、軍隊畫方塊
    this.afterLoad = () => this.loadRareKits(loader);
    this.track(Promise.all(SNACK_KINDS.map((k) => loadMeshes(loader, `${SNACK_URL}${SNACK_MODELS[k]}.glb`)))
      .then((snacks) => {
        // 零食是撿到、掉出來時才建模型，不用重建城市
        const kit = Object.fromEntries(SNACK_KINDS.map((k, i) => [k, snacks[i]!])) as SnackKit;
        if (this.disposed) return disposeKit(kit);
        fitSnackKit(kit);
        this.snackKit = kit;
      })
      .catch((err) => console.error('零食模型載入失敗，改用基本幾何', err)));
    // 警察（S56-2）：模板載好就好（換制服色票、戴帽子），出動時才複製
    this.track(Promise.all(COP_AVATARS.map((a) => loader.loadAsync(avatarModelUrl(a))))
      .then((all) => {
        if (this.disposed) return all.forEach((g) => disposeObject(g.scene));
        this.copKit = all.map((g) => {
          const scale = AVATAR_HEIGHT / new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3()).y;
          makeCopTemplate(g.scene);
          return { scene: g.scene, clips: g.animations, scale };
        });
      })
      .catch((err) => console.error('警察模型載入失敗', err)));
    // 居民（S53）：模板載好就好，角色在 updateResidents 用到時才複製，不用重建城市
    this.track(Promise.all(AVATARS.map((a) => loader.loadAsync(avatarModelUrl(a))))
      .then((all) => {
        if (this.disposed) return all.forEach((g) => disposeObject(g.scene));
        this.resKit = all.map((g) => ({ scene: g.scene, clips: g.animations, scale: AVATAR_HEIGHT / new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3()).y }));
        this.placeNpcs();
        this.placeStrollers();
        this.placeCostcoShoppers();
        this.placeLeisurePeople();
      })
      .catch((err) => console.error('居民模型載入失敗，城裡沒有居民', err)));
    // 吃瓜群眾手上的西瓜（S122）：watermelon.glb 是 8 片 slice 拼成一整顆，只留一片
    this.track(loadMeshes(loader, `${SNACK_URL}watermelon.glb`)
      .then(([first, ...rest]) => {
        for (const m of rest) m.geo.dispose();
        if (!first) return;
        if (this.disposed) return disposeKit({ m: [first] });
        this.melon = first;
        this.placeLeisurePeople();
      })
      .catch((err) => console.error('西瓜模型載入失敗，吃瓜群眾等不到西瓜', err)));
    // 八卦山纜車（S122）：車廂（Cable Car）與支柱（Ski lift pole）載好後切好、改色，郊區重建時照它畫；失敗只是沒有車廂與支柱
    this.track(Promise.all([loadMeshes(loader, `${POLY_URL}cablecar.glb`), loadMeshes(loader, `${POLY_URL}lift-pole.glb`)])
      .then(([cabin, pole]) => this.useKit(gondolaKit(cabin!, pole!), disposeGondolaKit, (k) => (this.gondolaKit = k)))
      .catch((err) => console.error('纜車模型載入失敗，不畫車廂與支柱', err)));
    this.track(loadMeshes(loader, VEND_URL)
      .then((meshes) => {
        if (this.disposed) return disposeKit({ meshes });
        this.vendKit = meshes;
        this.placeVends();
      })
      .catch((err) => console.error('販賣機模型載入失敗，改畫方塊', err)));
  }

  /**
   * 換成登入者選的角色（第三人稱看得到）。同一個不重載；載入途中又換了，只留最後一個。
   * 角色不在 city 群組裡（重建不動它），只在第三人稱行走時顯示；動畫用 glb 內建的 idle／walk／sprint。
   */
  setAvatar(name: Avatar) {
    if (name === this.avatarName) return;
    this.avatarName = name;
    loadRig(name)
      .then((rig) => {
        const root = rig.root;
        if (this.disposed || this.avatarName !== name) return disposeObject(root);
        root.visible = false;
        // 行走中換角色：站在原地、面向原本的方向
        if (this.avatar) {
          root.position.copy(this.avatar.root.position);
          root.rotation.copy(this.avatar.root.rotation);
        }
        this.dropAvatar();
        this.scene.add(root);
        this.avatar = rig;
      })
      .catch((err) => {
        console.error('角色模型載入失敗，第三人稱看不到角色', err);
        if (this.avatarName === name) this.avatarName = null; // 之後再設同一個會重試
      });
  }

  private dropAvatar() {
    if (!this.avatar) return;
    this.avatar.mixer.stopAllAction();
    this.scene.remove(this.avatar.root);
    this.takeOffUniform(this.avatar.root);
    disposeObject(this.avatar.root);
    this.avatar = null;
  }

  /** 自己現在的狀態（S32 送給別人）：飛行中、選點、俯瞰都算 orbit；座標取到小數兩位，沒動時字串一樣、不用重送。 */
  myState(): PeerWire {
    const w = this.stateWire();
    (w as PeerWire & {hopBusy?:boolean}).hopBusy=!this.hopAvailable();
    if (this.seaLife) w.sm = this.seaLife.wire();
    if (this.warship) (w as PeerWire & { wr?: unknown }).wr = this.trafficHost ? { p: packRequest(this.warshipReq), h: packHost(this.warship) } : { p: packRequest(this.warshipReq) };
    // 開軍隊的車墜毀（S126）：人已經不在車上了，最後一次的 av（炸了）附在下一則狀態送給變身的人
    if (this.armyCrash) [w.av, this.armyCrash] = [this.armyCrash, null];
    if (this.npc) w.nk = packNpcKaiju(this.npcWire());
    return w;
  }

  private stateWire(): PeerWire {
    const a = this.avatarName ?? undefined;
    if (this.mode !== 'walk' || this.flight || this.seaPilot) return { m: 'orbit', a }; // 變成海怪時人不畫（別人看到的是那隻海怪）
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const ws = this.wanted.stars || undefined; // 載具上才送，同車的人當共犯（shareStars）
    const hs = this.piloting && this.heli?.state;
    if (hs) return { m: 'heli', x: r2(hs.x), z: r2(hs.z), h: r2(hs.heading), j: r2(hs.y - this.groundAt(hs)), a, ws };
    const ps = this.flying && this.plane?.state;
    if (ps) return { m: 'plane', x: r2(ps.x), z: r2(ps.z), h: r2(ps.heading), j: r2(ps.y - this.groundAt(ps, ps.y)), pi: r2(ps.pitch), ro: r2(ps.roll), a, ws, l: this.highway ? r2(this.groundAt(ps, ps.y)) : undefined }; // 高架底下滑行時別人照 l 畫在底下那層
    const bt = this.boating;
    if (bt) return { m: 'boat', x: r2(bt.state.x), z: r2(bt.state.z), h: r2(bt.state.heading), v: bt.dock.slot, s: r2(bt.state.speed), a, ws };
    const ar = this.armyRide;
    if (ar) {
      // 開軍隊的車（S126）：別人照變身的人廣播的軍隊畫那台，自己當沒人開的乘客（不畫人、不畫名牌）；av 給變身的人
      const s = ar.plane ?? { ...ar.drive!, y: this.groundAt(ar.drive!, 0) };
      const lift = s.y - this.groundAt(s, 0);
      return { m: 'carride', x: r2(s.x), z: r2(s.z), h: r2(s.heading), j: r2(lift), a, r: -1, q: 1, av: [ar.id, r2(s.x), r2(lift), r2(s.z), r2(s.heading), 0, r2(ar.turret ?? s.heading)] };
    }
    const ride = this.riding;
    if (ride) {
      const l = ride.last;
      const m = ride.kind === 'heli' ? 'ride' : ride.kind === 'plane' ? 'planeride' : 'carride';
      return { m, x: r2(l.x), z: r2(l.z), h: r2(l.heading), j: r2(l.y - this.groundAt(l)), a, r: ride.pilot, q: ride.seat, ws };
    }
    const d = this.driving;
    if (d) return { m: 'drive', x: r2(d.state.x), z: r2(d.state.z), h: r2(d.state.heading), j: r2(this.inOfficeRoom ? ROOM_Y : d.air?.y ?? this.roadY(d.state, d.under, this.feet())), v: d.car.variant, s: r2(Math.abs(d.state.speed)), a, ws, ...(this.lightsOn() ? { lt: 1 as const } : {}) };
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    const h = this.avatar?.root.rotation.y ?? Math.atan2(look.x, look.z);
    // 頂樓、空中、下樓的電梯裡（S36）送離地高度（下樓時人還在屋頂上的位置，送 0 別人會看到站在建築裡）；上樓的電梯裡當站在門口
    const t = this.tower;
    // 環狀線車站、車廂裡（2026-11-04 使用者回報別人在車站裡時名單是俯瞰、城裡看不到）：送離地面那層多高、層是地面
    // （高架站、高架上的車廂是正的，機場地下站是負的）
    const railGround = this.railWalk || this.gondolaWalk ? this.groundAt(this.eye, 0) : 0; // 纜車車廂裡（S122）也一樣
    const j = this.odm ? this.feet() - this.groundAt(this.eye, this.feet()) : this.swimmingAt(this.eye, this.feet()) ? this.eye.y - EYE_HEIGHT - this.groundAt(this.eye, this.feet()) : this.railWalk || this.gondolaWalk ? this.eye.y - EYE_HEIGHT - railGround : t && t.phase !== 'up' ? this.eye.y - EYE_HEIGHT - this.groundAt(this.eye) : this.jumpY;
    const g = this.weapon === 'punch' || this.inSanctuary() || this.lying() || this.inOfficeRoom ? undefined : this.weapon;
    const l = this.highway ? r2(this.railWalk || this.gondolaWalk ? railGround : this.groundAt(this.eye, this.feet())) : undefined;
    const rt = this.rite && !t ? packRite(this.rite) : undefined;
    const kz = this.kaiju;
    if (kz) return { m: 'walk', x: r2(this.eye.x), z: r2(this.eye.z), h: r2(kz.heading), j: 0, p: 'idle', a, l, kj: Math.ceil(kaijuLeft(kz.until, Date.now())), kh: Math.round(kz.hp), kb: kz.to ? [r2(kz.to.x), r2(kz.to.y), r2(kz.to.z)] : undefined, kt: kz.titan ? 1 : undefined };
    return { m: 'walk', sw: this.swimmingAt(this.eye, this.feet()) ? [this.swimState.ring, this.swimState.breakAge, this.swimState.drowning] : undefined, ws, x: r2(this.eye.x), z: r2(this.eye.z), h: r2(h), j: r2(j), p: this.myPose, a, g, l, rt, rest: this.soaking() ? 'soak' as const : undefined, ob: this.shove ? packShove(this.shove.side, (performance.now() / 1000 - this.shove.start) * 1000) : undefined };
  }

  /** 別人的狀態（S32）：走路畫角色、開車畫車，頭上有名牌；不是走路、開車就移掉。 */
  setPeer(id: number, name: string, avatar: Avatar, state: PeerState) {
    // 他召喚的電腦怪獸（S129）：在 peers 裡放一位假的在線怪獸（編號 npcKaijuId），不論他自己在做什麼
    if (id >= 0) {
      const npc = state.npc ? this.npcPeerState(state.npc) : null;
      if (npc) this.setPeer(npcKaijuId(id), NPC_KAIJU_NAME, AVATARS[0]!, npc);
      else if (this.peers.has(npcKaijuId(id))) this.removePeer(npcKaijuId(id));
    }
    if (state.mode === 'orbit' || state.mode === 'off') return this.removePeer(id, false);
    // 別人開槍、打人也嚇到附近的居民（S53；火箭、手榴彈的爆炸走 boom）
    if (state.pose === 'shoot' || state.pose === 'punch') this.resThreats.push({ x: state.x, z: state.z, r: state.pose === 'shoot' ? SCARE.shot : SCARE.melee });
    let p = this.peers.get(id);
    if (!p) {
      const el = document.createElement('div');
      el.className = 'city-peer-tag';
      const bubble = document.createElement('div');
      bubble.className = 'city-bubble';
      bubble.hidden = true;
      const nameEl = document.createElement('span');
      el.append(bubble, nameEl);
      const tag = new CSS2DObject(el);
      this.scene.add(tag);
      p = { state, shown: { x: state.x, z: state.z, heading: state.heading }, motion: STILL, at: performance.now() / 1000, tag, name: nameEl, bubble, rig: null, rigName: null, car: null, lift: state.jump, canopy: null };
      this.peers.set(id, p);
    }
    // 名字來自伺服器補的帳號 id，不是對方送的；用 textContent 不當 HTML
    p.name.textContent = name;
    // 自己剛打中的人倒地了：命中標記換成大的
    const at = this.recentHits.get(id);
    if (state.pose === 'die' && p.state.pose !== 'die' && at !== undefined && performance.now() / 1000 - at < KILL_WINDOW) {
      this.events.hitMarker(true);
      this.crime('player'); // 打倒別的玩家（S56）
    }
    // 他騎腳踏車按鈴（S158）：lt 從無到有，照距離調音量
    if (state.mode === 'drive' && state.lights && !p.state.lights && isPedaled(state.variant)) {
      const dist = Math.hypot(state.x - this.eye.x, state.z - this.eye.z);
      if (dist < BELL_RANGE) this.events.bell(dist);
      this.ringBell(id, { x: state.x, z: state.z, heading: state.heading }); // 別人按鈴，他附近的人一樣閃開、轉頭（S159）
    }
    // 他不開直升機了（下機、跳機）：自己城裡那台搬到他最後的位置（在空中的話會掉下去）
    if (p.state.mode === 'heli' && state.mode !== 'heli') this.takeHeliFrom(p);
    if (p.state.mode === 'plane' && state.mode !== 'plane') {
      this.takePlaneFrom(p);
      // 駕駛墜機陣亡（S64）：自己坐在他飛機上就一起墜毀（不然在地上撞爛的話，搬過來的飛機停著、乘客沒事）
      if (state.pose === 'die' && this.riding?.kind === 'plane' && this.riding.pilot === id) this.crashPlane({ by: null, how: 'crash' });
    }
    if (p.state.mode === 'boat' && state.mode !== 'boat') this.takeBoatFrom(p); // 他不開船了（S139）：自己那艘搬到他最後的位置
    const now = performance.now() / 1000;
    p.motion = motionOf(p.state, state, now - p.at);
    if (state.rite && state.rite.at !== p.state.rite?.at) this.sayJiao(id, state.rite);
    p.at = now;
    p.state = state;
    if (state.mode !== 'heli' && p.heli) this.dropPeerHeli(p);
    if (state.mode !== 'plane' && p.plane) {
      dropModel(this.scene, p.plane.obj);
      p.plane = null;
    }
    if (p.boat && (state.mode !== 'boat' || p.boat.kind !== BOAT_FLEET[state.variant])) {
      dropModel(this.scene, p.boat.obj);
      p.boat = null;
    }
    p.tag.visible = state.mode !== 'ride' && state.mode !== 'carride' && state.mode !== 'planeride' && !(state.level === ROOM_Y && !this.interior && !this.inOfficeRoom && this.followSpot() !== 'club'); // 乘客坐在裡面，不畫人也不畫名牌；在軍艦房間裡（地圖底下）的只有房間裡的人看得到
    // 變身怪獸（S126）：畫怪獸、不畫人
    // 巨人（S188）：換了種類就換一隻；剛變成巨人（還有很多秒）畫落雷與爆炸火球（倒樓、傷害由他那邊算、照 cl／hit 送來）
    if (p.kaiju && !!p.kaiju.titan !== state.titan) {
      dropKaiju(p.kaiju);
      p.kaiju = null;
    }
    const kit = state.titan ? this.titanKit : this.kaijuKit;
    if (state.kaiju > 0 && state.mode === 'walk' && kit) {
      if (!p.kaiju) {
        this.scene.add((p.kaiju = state.titan ? makeTitan(kit) : makeKaiju(kit)).root);
        if (state.titan && state.kaiju > KAIJU_SECONDS - 3) this.titanArrival(new THREE.Vector3(state.x, this.groundAt(state, 0), state.z), p.kaiju);
      }
    } else if (p.kaiju) {
      dropKaiju(p.kaiju);
      p.kaiju = null;
    }
    if (state.mode === 'walk' && p.kaiju) {
      this.dropPeerCar(p);
      this.dropPeerRig(p);
    } else if (state.mode === 'walk') {
      this.dropPeerCar(p);
      if (npcKaijuOwner(id) === null) this.loadPeerRig(id, p, avatar); // 電腦怪獸（S129）模型還沒載好時什麼都不畫
      else this.dropPeerRig(p);
    } else if (state.mode === 'ride' || state.mode === 'carride' || state.mode === 'planeride') {
      // 坐摩托車後座（S43）看得到人：載他的是摩托車就載角色
      if (state.mode === 'carride' && isMotorcycle(this.vehicleOf(state.ride))) this.loadPeerRig(id, p, avatar);
      else this.dropPeerRig(p);
      this.dropPeerCar(p);
    } else if (state.mode === 'boat') {
      // 開船（S139）：不畫人；船模型還沒載好時 boat 是 null，下一則再試
      this.dropPeerRig(p);
      this.dropPeerCar(p);
      if (!p.boat && this.boatKit) this.scene.add((p.boat = makeBoatView(this.boatKit, BOAT_FLEET[state.variant]!, id)).obj);
    } else if (state.mode === 'plane') {
      this.dropPeerRig(p);
      this.dropPeerCar(p);
      if (!p.plane) {
        p.plane = makeSmallPlane(this.aircraft?.plane);
        p.plane.obj.rotation.order = 'YXZ';
        this.scene.add(p.plane.obj);
      }
    } else if (state.mode === 'heli') {
      // 別人開的直升機（S35）：每個人自己城裡停機坪上那台不同步（shortcut），這裡只畫正在開的
      this.dropPeerRig(p);
      this.dropPeerCar(p);
      if (!p.heli) {
        p.heli = makeHeli(this.aircraft?.heli);
        p.heli.obj.rotation.order = 'YXZ';
        this.scene.add(p.heli.obj);
      }
    } else {
      // 騎摩托車（S43）看得到騎士
      if (isMotorcycle(state.variant)) this.loadPeerRig(id, p, avatar);
      else this.dropPeerRig(p);
      // 車模型還沒載入時 car 是 null，下一則再試
      if (p.car?.variant !== state.variant) {
        this.dropPeerCar(p);
        p.car = this.makePeerCar(state.variant);
      }
    }
  }

  /**
   * 聊天泡泡（S35）：id 是連線編號，null 是自己，SiteKind 是聖地 NPC；不在場景裡（俯瞰）的人不畫。同一個人說新的就換掉。
   * 留多久：玩家 `BUBBLE_SECONDS`；NPC 是 `npcBubbleSeconds(字數)`（短、不停留，但長的台詞要讀得完）
   */
  say(id: number | null | SiteKind, text: string) {
    const el = typeof id === 'string' ? this.npcs.get(id)?.bubble : id === null ? (this.selfBubble.element.firstChild as HTMLElement) : this.peers.get(id)?.bubble;
    if (!el) return;
    el.textContent = text; // 別人送的，不當 HTML
    el.hidden = false;
    clearTimeout(this.bubbleTimers.get(el));
    const seconds = typeof id === 'string' ? npcBubbleSeconds(text) : BUBBLE_SECONDS;
    this.bubbleTimers.set(el, window.setTimeout(() => (el.hidden = true), seconds * 1000));
  }

  /**
   * 標記（像 LOL 的 ping）：準心對到的那一點——最先碰到的建築、走路的人（標在頭上）或地面，`PING_RANGE` 外、看天空回 null。
   * 走路、開車時才能標（俯瞰、暫停、死掉不行）。shortcut: 地面只算 y = 0，高架、郊區山坡上會標在路面底下；要準再改用 groundAt
   */
  pingPoint(): { x: number; y: number; z: number } | null {
    if (this.mode !== 'walk' || this.paused || this.dead !== null) return null;
    if (this.pixelOn) {
      // 2D：標在游標指的地面
      const w = this.pixelPoint();
      if (!w || Math.hypot(w.x - this.eye.x, w.z - this.eye.z) > PING_RANGE) return null;
      return { x: w.x, y: 0, z: w.z };
    }
    const { origin, dir } = this.aimRay();
    this.raycaster.set(origin, dir);
    this.raycaster.far = PING_RANGE;
    const wall = this.raycaster.intersectObjects(this.layers.filter((l) => l.pickable).map((l) => l.mesh), false)[0];
    this.raycaster.far = Infinity;
    const people = this.fighters().map(([id, p]) => ({ id, x: p.shown.x, y: this.groundAt(p.shown, p.state.level ?? undefined) + p.state.jump, z: p.shown.z }));
    const who = shotTarget(origin, dir, people, PING_RANGE, wall?.distance ?? Infinity);
    if (who !== null) {
      const q = people.find((t) => t.id === who)!;
      return { x: q.x, y: q.y + 0.5, z: q.z };
    }
    if (wall) return { x: wall.point.x, y: wall.point.y, z: wall.point.z };
    const d = rayGround(origin, dir);
    if (d === null || d > PING_RANGE) return null;
    const at = origin.addScaledVector(dir.normalize(), d);
    return { x: at.x, y: 0, z: at.z };
  }

  /** 畫一個標記 `PING_SECONDS` 秒；同一個人（`from`，自己是 −1）再標就換掉舊的，狂按也只有一個。`name` 是誰標的，別人送的不當 HTML */
  showPing(from: number, kind: PingKind, at: { x: number; y: number; z: number }, name: string) {
    this.dropPing(from);
    const el = document.createElement('div');
    el.className = `city-ping city-ping--${kind}`;
    const icon = document.createElement('div');
    icon.className = 'city-ping-icon';
    icon.textContent = kind === 'q' ? '?' : '📍';
    const label = document.createElement('div');
    label.className = 'city-ping-label';
    label.textContent = kind === 'q' ? name : `${name}：前往這裡`;
    el.append(icon, label);
    const anchor = document.createElement('div'); // CSS2D 定位寫在外層的 transform，裡層的 translateY 才不會被蓋掉
    anchor.append(el);
    const tag = new CSS2DObject(anchor);
    tag.position.set(at.x, at.y, at.z);
    this.scene.add(tag);
    this.pings.set(from, { tag, timer: window.setTimeout(() => this.dropPing(from), PING_SECONDS * 1000) });
  }

  private dropPing(from: number) {
    const p = this.pings.get(from);
    if (!p) return;
    clearTimeout(p.timer);
    this.scene.remove(p.tag);
    p.tag.element.remove(); // CSS2D 的 DOM 不會跟著物件移掉
    this.pings.delete(from);
  }

  // 自己的泡泡跟著角色或車；第一人稱、俯瞰時藏起來
  private placeSelfBubble() {
    const b = this.selfBubble;
    b.visible = this.mode === 'walk' && !this.flight && (!!this.driving || !!this.avatar?.root.visible);
    if (b.visible) b.position.set(this.eye.x, this.eye.y - EYE_HEIGHT + (this.driving ? PEER_CAR_TAG : AVATAR_HEIGHT + PEER_TAG_GAP), this.eye.z);
  }

  removePeer(id: number, npc = true) {
    this.warshipPeers.delete(id);
    if(npc)this.seaLife?.forget(id);
    if (npc && id >= 0 && this.peers.has(npcKaijuId(id))) this.removePeer(npcKaijuId(id)); // 他召喚的電腦怪獸（S129）跟著收掉
    this.dropPeerPolice(id); // 他離開城市、回俯瞰：追他的警察也收掉（S56-4）
    this.peerArmies.delete(id); // 打他的軍隊（S126）
    this.peerBaseRides.delete(id); // 他平常開走的基地載具（S128）
    const p = this.peers.get(id);
    if (!p) return;
    if (this.following?.id === id) this.follow(null); // 他離開城市或回俯瞰：停止跟隨
    if (p.state.mode === 'heli') this.takeHeliFrom(p);
    if (p.state.mode === 'plane') this.takePlaneFrom(p);
    if (p.state.mode === 'boat') this.takeBoatFrom(p);
    this.dropPeerHeli(p);
    if (p.plane) dropModel(this.scene, p.plane.obj);
    if (p.boat) dropModel(this.scene, p.boat.obj);
    this.dropPeerRig(p);
    this.dropPeerCar(p);
    if (p.kaiju) dropKaiju(p.kaiju);
    if (p.beam) disposeBeam(p.beam);
    if (p.canopy) {
      this.scene.remove(p.canopy);
      disposeCanopy(p.canopy);
    }
    if (p.held) dropModel(this.scene, p.held.obj);
    this.scene.remove(p.tag);
    p.tag.element.remove();
    this.peers.delete(id);
  }

  // 載入失敗不重試（每秒十則，重試會一直打）：只剩名牌
  private loadPeerRig(id: number, p: Peer, avatar: Avatar) {
    if (p.rigName === avatar) return;
    p.rigName = avatar;
    loadRig(avatar)
      .then((rig) => {
        if (this.disposed || this.peers.get(id) !== p || p.rigName !== avatar) return disposeObject(rig.root);
        this.dropPeerRig(p);
        p.rigName = avatar;
        p.rig = rig;
        this.scene.add(rig.root);
      })
      .catch((err) => console.error('別人的角色模型載入失敗', err));
  }

  private dropPeerRig(p: Peer) {
    if (p.rig) {
      p.rig.mixer.stopAllAction();
      this.scene.remove(p.rig.root);
      this.takeOffUniform(p.rig.root);
      disposeObject(p.rig.root);
    }
    p.rig = null;
    p.rigName = null;
  }

  // 一台車：幾何、貼圖共用 carKit 的原件（不釋放），只建自己的材質
  // 自己的大燈亮著：按住 H，或按一下之後的 FLASH_MIN 秒內（狀態每 0.1 秒才送一次，點一下太短別人收不到，使用者回報）
  private lightsOn() {
    return !!this.driving && (this.keys.has('KeyH') || performance.now() / 1000 < this.flashUntil);
  }

  private makeHeadlights() {
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      const s = new THREE.Sprite(this.headlightMat);
      s.position.set(side * HEADLIGHT.side, HEADLIGHT.up, HEADLIGHT.front);
      s.scale.setScalar(HEADLIGHT.size);
      g.add(s);
    }
    g.visible = false;
    this.scene.add(g);
    return g;
  }

  // 大燈擺到車頭（y 是路面高度，heading 0 朝 +z 同車）
  private placeHeadlights(g: THREE.Group, on: boolean, x: number, y: number, z: number, heading: number, moto = false) {
    g.visible = on;
    if (!on) return;
    // 摩托車（S43）只有車頭中間一盞：兩團疊在中間
    g.children.forEach((s, i) => s.position.set(moto ? 0 : (i ? 1 : -1) * HEADLIGHT.side, HEADLIGHT.up, moto ? MOTO.body.len : HEADLIGHT.front));
    g.position.set(x, y, z);
    g.rotation.y = heading;
  }

  private makePeerCar(variant: number): Peer['car'] {
    const meshes = this.carKit?.[VEHICLES[variant]!];
    if (!meshes) return null;
    const obj = new THREE.Group();
    obj.rotation.order = 'YXZ'; // 摩托車照轉彎傾斜（繞車頭方向）
    for (const km of meshes) {
      const mesh = new THREE.Mesh(km.geo, new THREE.MeshLambertMaterial({ map: km.map, color: km.color, vertexColors: !!km.geo.getAttribute('color') }));
      mesh.castShadow = true;
      obj.add(mesh);
    }
    obj.scale.setScalar(CAR_SCALE);
    this.scene.add(obj);
    return { obj, variant, lift: carLift(meshes), lights: this.makeHeadlights(), heading: null, lean: 0 };
  }

  // 別人不開了：自己城裡的直升機搬到他畫出來的最後位置
  private takeHeliFrom(p: Peer) {
    const h = this.heli;
    if (!h || this.piloting) return;
    h.state = this.peerHeliState(p);
  }

  private dropPeerHeli(p: Peer) {
    if (p.heli) dropModel(this.scene, p.heli.obj);
    p.heli = null;
  }

  private dropPeerCar(p: Peer) {
    if (!p.car) return;
    this.scene.remove(p.car.obj, p.car.lights);
    for (const m of p.car.obj.children) ((m as THREE.Mesh).material as THREE.Material).dispose();
    p.car = null;
  }

  // 每格：畫出來的位置往收到的位置靠近，角色換動作，名牌跟著
  /** 這個人正在掌舵軍艦（S147）：人在艦橋裡，甲板上不畫他（2026-11-17 使用者回報掌舵的人留在甲板上）。 */
  private peerAtHelm(id: number) {
    return this.warshipPeers.get(id)?.req.act === 'helm';
  }

  private updatePeers(dt: number) {
    for (const [id, p] of this.peers) {
      const helm = this.peerAtHelm(id);
      const target = predict(p.state, p.motion, performance.now() / 1000 - p.at);
      p.shown = approach(p.shown, target, dt);
      const { x, z, heading } = p.shown;
      // 開車的高度是他送的路面高度（lift），其他照他腳下那層（S39）
      const ground = p.state.mode === 'drive' ? 0 : this.groundAt(p.shown, p.state.level ?? undefined);
      // 差太多（搭電梯上下樓）直接跳過去，不然看起來像飛上去
      const gap = target.jump - p.lift;
      p.lift = Math.abs(gap) > PEER_LIFT_SNAP ? target.jump : p.lift + gap * Math.min(1, dt * 10);
      if (p.rig) {
        p.rig.root.position.set(x, ground + p.lift, z);
        setSwimRing(p.rig.root, p.state.mode === 'walk' && p.state.pose !== 'die' && this.swimmingAt(p.shown, ground + p.lift), p.state.swim?.ring, p.state.swim?.breakAge);
        p.rig.root.rotation.set(0, heading, 0);
        // 騎摩托車、坐後座（S43）的動作照模式給：carride 的封包不帶動作，照 p.state.pose 會每格 idle／pillion 來回重設（審查抓到）
        clearSwimPose(p.rig.root);
        setPose(p.rig, p.state.mode === 'drive' ? (isScooter(p.car?.variant ?? p.state.variant) ? 'idle' : isChair(p.car?.variant ?? p.state.variant) ? 'pillion' : 'ride') : p.state.mode === 'carride' ? 'pillion' : p.state.pose); // 滑板車（S158）站著騎、辦公椅（S163）坐著
        p.rig.mixer.update(this.animDt(p.rig, p.rig.root.position, dt));
        if (p.state.mode === 'walk' && p.state.pose !== 'die' && this.floatingAt(p.shown, ground + p.lift)) applySwimPose(p.rig.root, Math.hypot(p.motion.x, p.motion.z) > 0.05, (p.state.swim?.drowning ?? 0) > 0, Date.now()/1000);
        poseRite(p.rig.root, p.state.rite, Date.now() / 1000);
        this.poseCookingArm(p.rig.root, this.cookingPeerAction.get(id));
        this.homeView?.setCookingCarry(p.rig.root, this.cookingPeerCarry.get(id) ?? null);
        if (p.state.rite?.kind === 'pew') this.alignHomeSeat(p.rig.root, p.shown);
        // 泡湯（S122）：畫在池底只露頭肩；位置本來就照池底高度，rest 確保對方送的層不對時也不會浮在水面上
        if (p.state.rest === 'soak') p.rig.root.position.y = Math.min(p.rig.root.position.y, SPRING.floor + Math.max(0, p.lift));
        p.rig.root.visible = !helm;
      }
      if (helm) p.tag.visible = false;
      // 別人手上的槍（S35-3）
      const gun = p.rig && p.state.mode === 'walk' && p.state.pose !== 'die' && !helm ? p.state.gun : null;
      p.held = swapHeld(this.scene, p.held, gun);
      if (p.held && p.rig) placeHeld(p.held.obj, p.rig.root);
      if (p.car) {
        const moto = isMotorcycle(p.car.variant);
        if (moto && dt > 0 && p.car.heading !== null) p.car.lean = followLean(p.car.lean, p.car.heading, heading, p.state.speed, dt);
        p.car.heading = heading;
        p.car.obj.position.set(x, p.car.lift + p.lift, z); // 他送的路面高度（高架、地下道）
        p.car.obj.rotation.set(0, heading, p.car.lean);
        // 腳踏車、滑板車（S158）：lt 是車鈴、不畫大燈；騎士照他的車速踩踏板／踢腳
        const scooter = isScooter(p.car.variant);
        this.placeHeadlights(p.car.lights, p.state.lights && !isPedaled(p.car.variant), x, p.lift, z, heading, moto);
        if (isChair(p.car.variant)) p.car.lean = 0; // 辦公椅不傾斜
        if (moto && p.rig) placeSeated(p.rig, p.shown, p.lift, p.car.lean, 0, scooter ? SCOOTER_DECK : isChair(p.car.variant) ? CHAIR_SEAT : SEAT_Y);
        if (p.rig && isBicycle(p.car.variant)) pedal(p.rig.root, p.state.speed, dt);
        if (p.rig && scooter) kick(p.rig.root, p.state.speed, SCOOTER.top);
      }
      // 坐別人摩托車後座的人（S43）：跟著載他的那台
      if (p.rig && p.state.mode === 'carride') {
        const bike = this.bikeOf(p.state.ride);
        if (bike) placeSeated(p.rig, bike.pose, bike.y, bike.lean, PILLION_BACK);
      }
      if (p.plane) {
        p.plane.obj.position.set(x, ground + p.lift, z);
        p.plane.obj.rotation.set(-p.state.pitch, heading, -p.state.roll);
        stepGear(p.plane.gear, p.lift, dt);
        p.plane.prop.rotation.z += 60 * dt;
      }
      if (p.heli) {
        p.heli.obj.position.set(x, ground + p.lift, z);
        p.heli.obj.rotation.set(0, heading, 0);
        p.heli.rotor.rotation.y += ROTOR_SPEED * dt;
        p.heli.tail.rotation.x += ROTOR_SPEED * 1.5 * dt;
      }
      if (p.kaiju) {
        p.kaiju.root.position.set(x, ground, z);
        p.kaiju.root.rotation.set(0, heading, 0);
        const v = Math.hypot(p.motion.x, p.motion.z); // 兩則之間量的速度
        setKaijuPose(p.kaiju, p.state.kaijuHp <= 0 ? 'death' : p.state.breath ? 'roar' : v > (p.kaiju.titan ? TITAN_WALK : KAIJU_WALK) * 1.3 ? 'run' : v > 0.3 ? 'walk' : 'idle'); // 血打光是倒地（S129）
        p.kaiju.mixer.update(dt);
        this.titanGrow(p.kaiju);
        // 巨人（S188）：kb 是蒸氣爆發的中心，冒蒸氣、不畫光束
        const br = p.kaiju.titan ? null : p.state.breath;
        if (p.kaiju.titan && p.state.breath && Math.random() < dt * 25) this.titanSteam(p.state.breath, 2, 10);
        const vent = p.kaiju.titan && p.state.breath ? `${p.state.breath.x},${p.state.breath.z}` : null; // 他剛爆發：照樣畫大火球（半徑看不到，用中間值）
        if (vent && vent !== p.kaiju.root.userData.vent) this.ventFx(new THREE.Vector3(p.state.breath!.x, p.state.breath!.y, p.state.breath!.z), ventRadius(0.5));
        p.kaiju.root.userData.vent = vent;
        if (br && !p.beam) this.scene.add((p.beam = makeBeam()));
        if (p.beam) {
          if (br) {
            p.kaiju.root.updateMatrixWorld(true);
            const from = p.kaiju.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(KAIJU_HEIGHT * 0.12));
            placeBeam(p.beam, from, new THREE.Vector3(br.x, br.y, br.z), performance.now() / 1000);
          } else p.beam.visible = false;
        }
      }
      if (!p.kaiju && p.beam) {
        disposeBeam(p.beam);
        p.beam = null;
      }
      const chute = p.state.mode === 'walk' && p.state.pose === 'chute';
      if (chute && !p.canopy) this.scene.add((p.canopy = makeCanopy()));
      if (p.canopy) {
        p.canopy.visible = chute;
        updateCanopy(p.canopy, x, ground + p.lift, z, heading, dt);
      }
      const above = p.kaiju ? KAIJU_HEIGHT : chute ? CANOPY_RIM_Y + 0.3 : AVATAR_HEIGHT;
      const tagY = p.state.mode === 'drive' ? p.lift + PEER_CAR_TAG : p.state.mode === 'heli' || p.state.mode === 'plane' ? p.lift + 0.9 : above + PEER_TAG_GAP + p.lift;
      p.tag.position.set(x, ground + tagY, z);
      if (p.boat) {
        // 開船（S139）：照畫出來的位置起伏，快艇冒尾浪，名牌在船上方
        const s = { x, z, heading, speed: p.state.speed };
        placeBoatView(p.boat, s, Date.now() / 1000);
        if (p.boat.kind === 'speedboat') this.wake?.emit(p, sternOf(p.boat.kind, s), p.state.speed, BOATS.speedboat.top, dt);
        p.tag.position.set(x, SEA_Y + BOAT_TOP[p.boat.kind] + 0.3, z);
      }
    }
  }

  // 別人畫出來的位置（碰撞用）：走路的人、開的車
  // 倒在地上的人（die）不算：不擋你、不擋車流，跟他自己那邊一致
  // 在頂樓、空中的人（S36，離地超過 PEER_AIRBORNE）也不算
  // level 給了就只算同一層的（S39：走路照他送的 l、開車照他送的路面高度）
  private peerPoses(mode: 'walk' | 'drive', level?: number, cookingOnly = false): Pose[] {
    return [...this.peers].filter(([id]) => !cookingOnly || this.cookingParticipants.has(id)).map(([, peer]) => peer)
      .filter((p) => p.state.mode === mode && p.state.pose !== 'die' && Math.abs(p.state.jump) < PEER_AIRBORNE) // 地下站月台上的（負的）也不算
      .filter((p) => level === undefined || this.sameLevel(mode === 'drive' ? p.lift : (p.state.level ?? 0), level))
      .map((p) => (mode === 'drive' ? this.peerCarPose(p) : p.shown));
  }

  // 打得到的別人（S35）：走路中、沒倒地；站在頂樓的也打得到（2026-11-03 使用者要求頂樓能開槍，兩邊要對等），空中（掉落、開傘）的打不到
  private fighters() {
    return [...this.peers].filter(([id, p]) => id >= 0 && p.state.mode === 'walk' && !p.kaiju && p.state.pose !== 'die' && (p.state.jump < PEER_AIRBORNE || (p.state.pose !== 'fall' && p.state.pose !== 'chute')));
  }

  private afterLoad: (() => void) | null = null;
  private loadRareKits(loader: GLTFLoader) {
    // 碼頭與船（S139）：Kenney Watercraft Kit；載好才放船、畫棧板（棧板走得上去不用等模型）；失敗只是沒有船
    const files = Object.entries(BOAT_FILES) as [keyof BoatKit, string][];
    void (Promise.all(files.map(([, f]) => loadMeshes(loader, `${BOAT_URL}${f}.glb`)))
      .then((all) => {
        const kit = {} as BoatKit;
        files.forEach(([k], i) => (kit[k] = all[i]!));
        if (this.disposed) return Object.values(kit).forEach(disposeParts);
        this.boatKit = fitBoatKit(kit);
        this.placePier();
      })
      .catch((err) => console.error('船的模型載入失敗，碼頭沒有船', err)));
    // 海邊自行車道（S158）的長椅與租車站看板；平台用上面的 ramp，要等船的模型（placePier 一起畫）
    void (Promise.all([loadMeshes(loader, `${POLY_URL}bench.glb`), loadInfoBoard()])
      .then(([bench, board]) => {
        if (this.disposed) return disposeParts(bench);
        this.bikeKit = { bench: fitBench(bench), board };
        this.placePier();
      })
      .catch((err) => console.error('長椅模型載入失敗，觀海平台沒有長椅', err)));
    // OFFICE 的家具（S162）：載好才畫家具（房間與舞台不用等）；失敗只是空房間
    const officeFiles = Object.entries(OFFICE_FILES) as [keyof OfficeKit, string][];
    void (Promise.all(officeFiles.map(([, f]) => loadMeshes(loader, `${OFFICE_URL}${f}.glb`)))
      .then((all) => {
        const kit = {} as OfficeKit;
        officeFiles.forEach(([k], i) => (kit[k] = all[i]!));
        if (this.disposed) return Object.values(kit).forEach(disposeParts);
        this.officeKit = fitOfficeKit(kit);
        if (this.officeRoom) this.buildOffice(true);
      })
      .catch((err) => console.error('OFFICE 家具模型載入失敗', err)));
    // 頭上的驚嘆號（S159）：失敗只是沒有驚嘆號，人照樣轉頭
    void (loadMeshes(loader, `${POLY_URL}exclamation.glb`)
      .then((parts) => {
        const geo = exclaimGeometry(parts);
        disposeParts(parts);
        if (!geo) return;
        if (this.disposed) return geo.dispose();
        this.exclaim = new ExclaimMarks(geo);
        this.scene.add(this.exclaim.root);
      })
      .catch((err) => console.error('驚嘆號模型載入失敗', err)));
    // 軍隊（S126）：坦克模型（轉正縮好）與士兵模板（軍綠制服、鋼盔）；失敗只是改畫方塊
    void (loadMeshes(loader, `${POLY_URL}tank.glb`)
      .then((meshes) => {
        if (this.disposed) return disposeKit({ meshes });
        const fit = fitMatrix(meshes, TANK_YAW, TANK_LENGTH);
        for (const m of meshes) m.geo.applyMatrix4(fit);
        this.tankKit = meshes;
      })
      .catch((err) => console.error('坦克模型載入失敗，改畫方塊', err)));
    // 戰鬥機（使用者指定的 Jet by jeremy，機頭已經朝 +z）；失敗改用小飛機模型
    void (loadMeshes(loader, `${POLY_URL}fighter.glb`)
      .then((meshes) => {
        if (this.disposed) return disposeKit({ meshes });
        const fit = fitMatrix(meshes, 0, JET_LENGTH);
        for (const m of meshes) m.geo.applyMatrix4(fit);
        this.jetKit = meshes;
      })
      .catch((err) => console.error('戰鬥機模型載入失敗，改用小飛機', err)));
    void (Promise.all(COP_AVATARS.map((a) => loader.loadAsync(avatarModelUrl(a))))
      .then((all) => {
        if (this.disposed) return all.forEach((g) => disposeObject(g.scene));
        this.soldierKit = all.map((g) => {
          const scale = AVATAR_HEIGHT / new THREE.Box3().setFromObject(g.scene).getSize(new THREE.Vector3()).y;
          makeCopTemplate(g.scene, true);
          return { scene: g.scene, clips: g.animations, scale };
        });
      })
      .catch((err) => console.error('士兵模型載入失敗', err)));
    // 變身怪獸（S126）：模板載好就好，變身時才複製；失敗只是秘技沒反應
    void (loader.loadAsync(`${POLY_URL}trex.glb`)
      .then((g) => {
        if (this.disposed) return disposeObject(g.scene);
        this.kaijuKit = kaijuTemplate(g);
      })
      .catch((err) => console.error('怪獸模型載入失敗，秘技不能用', err)));
    // 巨人（S188）：市民模型放大；失敗只是變身一律是怪獸
    void (new GLTFLoader().loadAsync(avatarModelUrl('male-b'))
      .then((g) => {
        if (this.disposed) return disposeObject(g.scene);
        this.titanKit = titanTemplate(g);
      })
      .catch((err) => console.error('巨人模型載入失敗', err)));
  }

  // 載入完成：場景已經 dispose 就放掉，否則記下來並重建
  private useKit<T>(kit: T, dispose: (kit: T) => void, assign: (kit: T) => void) {
    if (this.disposed) {
      dispose(kit);
      return;
    }
    assign(kit);
    // 還有別組模型在載入就先排著、等最後一組載完才重建一次：原本每載完一組就整座城市重建一次（建築、街景、道路、車、飛機、武器，
    // 載入時重建六七次，每次幾百毫秒，而且每加一種模型就多一次——使用者回報載入城市越來越慢）。載入畫面蓋著，晚一點重建看不出來
    if (this.othersLoading()) this.rebuildQueued = true;
    else this.rebuildNow();
  }

  /** 換一份佈局就整座城市重建（四百多棟重建很快，不必做差異更新）。fitCamera 為 true 時鏡頭拉到看得到全城。 */
  setLayout(layout: CityLayout, fitCamera: boolean) {
    // 模型還在載入：載入畫面蓋著，現在用方塊建一次城市沒人看得到、載完又整座重建（一次幾百毫秒），先記著等載完一起建
    if (this.loadDone < this.loadTotal) {
      this.pendingLayout = { layout, fit: (this.pendingLayout?.fit ?? false) || fitCamera };
      this.rebuildQueued = true;
      return;
    }
    this.buildCity(layout, fitCamera);
  }

  private buildCity(layout: CityLayout, fitCamera: boolean) {
    this.shadowDirty = true;
    this.layout = layout;
    this.rebakePixel();
    this.clearCity();

    // 地面整片是道路，街區是墊高的人行道；車行地下道（S35）的坑道挖掉（一片片拼起來，不然坑道的路面被地面蓋住）
    const gw = (layout.width + CITY_GROUND_PAD) / 2;
    const gd = (layout.depth + CITY_GROUND_PAD) / 2;
    const groundMat = new THREE.MeshLambertMaterial({ color: this.palette.road });
    for (const b of boxMinus({ minX: -gw, maxX: gw, minZ: -gd, maxZ: gd }, underpassesFor(layout).flatMap(trenchBoxes))) {
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ), groundMat.clone());
      ground.rotation.x = -Math.PI / 2;
      ground.position.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
      ground.receiveShadow = true;
      this.city.add(ground);
    }
    for (const d of layout.districts) this.addDistrict(d);
    // 城市東南邊陲的住家（S160，不放在市政廣場內，一般住宅，按 E 進門）
    this.home = homeAt(layout.districts);
    if (this.home && PLAY) {
      this.homeGarage = { open: 0, hold: 0 };
      this.homeView = makeHomeView(this.home);
      this.homeView.update(this.lootBag, this.ownedLoot);
      this.homeView.setDisco(this.homeDisco);
      this.homeView.setBeat(this.homeBeat);
      this.city.add(this.homeView.root);
      const homeSign = document.createElement('div');
      homeSign.className = 'city-sign';
      homeSign.textContent = '住家';
      const homeLabel = new CSS2DObject(homeSign);
      homeLabel.position.set(this.home.center.x, SIGN_Y, this.home.center.z);
      this.city.add(homeLabel);
      this.signs.push(homeLabel);
    } else {
      this.homeView = null;
    }
    this.addStreets(layout);
    if (this.decorKit) this.addTrees(this.decorKit, layout);
    if (this.carKit) this.addCars(this.carKit, layout);
    this.addBuildings(this.rebuildHide.size ? layout.buildings.filter((b) => !this.rebuildHide.has(b.key)) : layout.buildings, layout.districts);
    this.paint();

    this.buildingBoxes = blockers(layout);
    // 路燈桿、紅綠燈桿、樹、花台也擋（S33）；buildingBoxes 只給鏡頭拉近用，細的東西不拉
    this.vends = vendSpots(layout);
    this.propBoxes = [...propBlockers(layout), ...vendBoxes(this.vends, PLAYER_RADIUS)];
    this.cushions = cushions(layout, PLATE_TOP);
    this.driveBoxes = [...blockers(layout, 0), ...propBlockers(layout, 0), ...vendBoxes(this.vends, 0)];
    this.walkArea = walkBounds(layout);
    // 車行地下道（S35）：開車時上層擋洞口、下層擋路口下面兩側，坑道兩側都擋（driveCar 依層加）；
    // 走路一樣（2026-11-04 起走得進去，從坑道口沿路走下去；原本整段坑道不能走）：上層的牆在 walkBoxes，下層的在 walkBoxesUnder
    this.unders = underpassesFor(layout);
    this.underWalls = { surface: this.unders.flatMap((u) => underpassWalls(u, false)), under: this.unders.flatMap((u) => underpassWalls(u, true)) };
    this.addUnderpasses(this.unders);
    // 環城高架（S35）：城市夠大才蓋；走路、開車的範圍擴到高架外緣，空地由 keepOnRoad 每步推回路面（不用方框，見 highway.ts）
    // 遊玩模式關閉（S52）時不蓋：高架、橫貫線、交流道指示牌、機場都是玩法用的，只畫單轉成的城市
    this.highway = PLAY ? highwayFor(layout) : null;
    if (this.highway) {
      this.walkArea = this.highway.outer;
      // 落在地下道坑道、路口下層的橋墩不放（橋墩從地面畫起、方框不分高低，會浮在坑道上又擋住坑道）
      this.highway.pillars = this.highway.pillars.filter((p) => !p.city || !(inTrench(this.unders, p) || inUnderNode(this.unders, p)));
      // 環狀線要避開郊區公路，所以郊區在這裡先算（遊玩模式才有高架）；草地要挖掉引道，addHighway 前就要有
      const hw = this.highway;
      const sub = (this.suburbs = suburbsFor(layout, hw));
      const onBlock = (p: Point) => !!hw.airport?.blocks.some(({ box: q }) => p.x > q.minX - 0.5 && p.x < q.maxX + 0.5 && p.z > q.minZ - 0.5 && p.z < q.maxZ + 0.5);
      // 八卦山（S122）：接外環的平面道路併進郊區公路（畫法、路面高度、能不能下車都照郊區），要在其他郊區查詢之前
      this.leisure = leisureFor(sub.bounds, sub.plazas.find(p => p.kind === 'shrine'), hw.airport?.side, sub);
      addBeach(sub, [this.leisure.mountain, ...this.leisure.sites.map((x) => x.box)]); // 沙灘與海（S132）：在八卦山外面
      sub.roads.push(this.leisure.hill.connector);
      const clear = (p: Point) => highwayHeight(hw, p) === null && !onBlock(p) && sub.roads.every((r) => roadDist(r.pts, p) > r.w / 2 + 0.4);
      this.rail = railFor(hw, clear);
      // 支線高架從上面過：郊區園區（廟、鳥居、樹）、機場建物不能有軌道（S125，使用者回報穿模）
      const inArea = (p: Point) => [...sub.plazas.map((z) => z.area), ...(sub.costco ? [sub.costco.area] : [])].some((poly) => {
        const xs = poly.map((q) => q.x);
        const zs = poly.map((q) => q.z);
        return p.x > Math.min(...xs) - 2 && p.x < Math.max(...xs) + 2 && p.z > Math.min(...zs) - 2 && p.z < Math.max(...zs) + 2;
      });
      // 支線的柱子另外避開八卦山的山路、山腳停車場（它們不在 sub.roads 裡；使用者截圖看到柱子立在山路正中間）
      const hill = this.leisure.hill;
      const branchClear = (p: Point) => clear(p) && mountainRoadDistance(this.leisure!, p) > hill.road.w / 2 + 0.6 && !insideBox(hill.lot, p);
      this.branch = this.rail ? mountainBranch(this.rail, hill.branchStop, hill.gondolaBase, branchClear, (p) => !inArea(p) && !onBlock(p)) : null;
      this.addHighway(this.highway);
      for (const r of this.railways) {
        const cars = this.addRail(r);
        if (r === this.branch) this.branchTrains = cars;
        else this.trains = cars;
        this.propBoxes.push(...grow(r.blocks, { x: PLAYER_RADIUS, z: PLAYER_RADIUS }));
        this.driveBoxes.push(...r.blocks);
      }
      // 橫貫線（S39）在街道上的橋墩擋人擋車（方框不分高低：在橋面上貼著分隔島也會碰到，所以做得比分隔島外的車道窄）
      const pier = (p: Point, r: number) => ({ minX: p.x - TRUNK_PIER - r, maxX: p.x + TRUNK_PIER + r, minZ: p.z - TRUNK_PIER - r, maxZ: p.z + TRUNK_PIER + r });
      const piers = this.highway.pillars.filter((p) => p.city);
      this.propBoxes.push(...piers.map((p) => pier(p, PLAYER_RADIUS)));
      // 機場的航廈、塔台（S40）擋人擋車
      const blocks = this.highway.airport?.blocks.map((q) => q.box) ?? [];
      this.propBoxes.push(...grow(blocks, { x: PLAYER_RADIUS, z: PLAYER_RADIUS }));
      this.driveBoxes.push(...blocks);
      this.driveBoxes.push(...piers.map((p) => pier(p, -TRUNK_PIER / 2))); // 車的方框照車身外框長大、斜一點就比車身大一圈，橋墩只算中間那段，不然在底下的街道稍微偏一點就擦到
    }
    // 郊區（S38）：範圍擴到郊區外框，能不能去由 keep 每步判斷；建築擋人、擋車
    this.cityArea = walkBounds(layout);
    // 遊玩模式關閉（S52）：只畫單轉成的城市，郊區、停機坪、小飛機、武器店、販賣機都不放
    if (!PLAY) {
      this.updateSignals(0); // 紅綠燈停在固定的燈號
      return this.fitOrbit(fitCamera);
    }
    if (!this.highway) {
      this.suburbs = suburbsFor(layout, null);
      this.rail = null;
      this.branch = null;
      this.branchTrains = [];
      this.trains = [];
      this.railWalk = null;
    }
    const suburbs = this.suburbs!;
    if (!this.highway) {
      this.leisure = leisureFor(suburbs.bounds, suburbs.plazas.find(p => p.kind === 'shrine'), undefined, suburbs);
      addBeach(suburbs, [this.leisure.mountain, ...this.leisure.sites.map((x) => x.box)]);
      suburbs.roads.push(this.leisure.hill.connector);
    }
    const leisure = this.leisure!;
    const sb = leisure.bounds;
    const zb = suburbs.bounds; // addBeach 往海那邊延伸過（S132），八卦山的範圍沒含到
    const pb = portOf(suburbs)?.box ?? zb; // 軍艦停在淺水區外（S140），甲板也要走得到
    const wa = this.walkArea;
    this.walkArea = { minX: Math.min(wa.minX, sb.minX, zb.minX, pb.minX), maxX: Math.max(wa.maxX, sb.maxX, zb.maxX, pb.maxX), minZ: Math.min(wa.minZ, sb.minZ, zb.minZ, pb.minZ), maxZ: Math.max(wa.maxZ, sb.maxZ, zb.maxZ, pb.maxZ) };
    if (suburbs.beach) this.walkArea = boatBounds(this.walkArea, suburbs.beach);
    // 碼頭（S139）伸出淺水區外：走路範圍要包到碼頭盡頭，不然走到一半被 walkArea 夾住
    const tip = seaLayout(suburbs)?.pier.tip;
    if (tip) {
      const w = this.walkArea;
      this.walkArea = { minX: Math.min(w.minX, tip.x - 2), maxX: Math.max(w.maxX, tip.x + 2), minZ: Math.min(w.minZ, tip.z - 2), maxZ: Math.max(w.maxZ, tip.z + 2) };
    }
    // 軍艦會開到外海（S147）：站在甲板上的人跟著出去，走路範圍要包到開船的範圍（海裡照 keepAshore 擋，走不出去）
    if (suburbs.beach && portOf(suburbs)) this.walkArea = boatBounds(this.walkArea, suburbs.beach);
    this.propBoxes.push(...siteBoxes(suburbs, PLAYER_RADIUS), ...homeBoxes(this.home, PLAYER_RADIUS, 'camera', true));
    // 景觀咖啡廳（S133）的牆：擋人、擋車（鏡頭見 updateWalkBoxes 的 camBoxes）
    this.propBoxes.push(...grow(leisure.cafe.walls, { x: PLAYER_RADIUS, z: PLAYER_RADIUS }));
    this.driveBoxes.push(...leisure.cafe.walls);
    this.driveBoxes.push(...siteBoxes(suburbs, 0, 'drive'), ...homeBoxes(this.home, 0, 'drive'));
    this.driveBoxes.push(...deckBoxes(suburbs.bikeway)); // 觀海平台（S158）擋車，人走得上去
    this.parkTrackBikes(suburbs);
    this.placeSuburbs();
    this.syncPixelWorld(); // 郊區、高架、八卦山都換成這次的才算城外像素地面（setLayout 開頭的 rebakePixel 看到的還是上一份，審查抓到）
    this.weatherFx.setLeafSources([
      ...decorSpots(layout).filter(p => p.kind !== 'planter').map(p => ({ x: p.x, z: p.z, ground: PLATE_TOP, height: p.kind === 'tree-large' ? 1.5 : 0.85, radius: 0.25 })),
      ...suburbs.plazas.flatMap(plaza => ((plaza.decor.churchTrees ?? []) as Point[]).map(p => ({ x: p.x, z: p.z, ground: plaza.y, height: 2.5, radius: 0.7 })))
    ]);
    this.placeShotProps(layout);
    this.placeHeli(layout);
    this.placePlane();
    this.placeVends();
    this.placeOffice(layout);
    // 居民（S53）：第一次建；街區變了的話人留在原地、走回新的人行道
    const sig = JSON.stringify(layout.districts.map((d) => [d.x, d.z, d.width, d.depth]));
    if (!this.residents) this.residents = createResidents(layout, RES_SEED);
    else if (sig !== this.resSig) this.residents = relayoutResidents(this.residents, layout);
    this.resSig = sig;
    // 停著的車被新建築占住（例如停在 To Do 空地、後來開工長出樓層）就推出去
    const area = this.walkArea;
    for (const c of this.traffic?.state.cars ?? []) {
      if (c.free && c !== this.driving?.car && !isChair(c.variant)) c.free = { ...landingSpot(c.free, grow(this.driveBoxes, carExtent(c.free.heading, handlingOf(c.variant).body)), area), heading: c.free.heading }; // 辦公椅在地圖底下的 OFFICE（S163），不在城市範圍裡，不能推
    }
    this.updateWalkBoxes();
    this.initHop();
    // 行走中重建（即時同步、換主題）：人留在原地；原地被新建築占住就推到最近的可走位置（還在飛就等落地再推）
    if (this.mode === 'walk') {
      // 在頂樓或電梯裡（S36）：關詳細面板會重新載入、即時同步也會重建，那棟沒變就留在原地；變矮、移位或不見了才回到門口
      // （還在空中就照新的建築繼續掉）。頂樓、空中的人本來就在建築方框裡或半空，不能 settle
      const t = this.tower;
      if (t && t.phase !== 'air') {
        const b = layout.buildings.find((x) => x.key === t.b.key);
        if (b && b.builtFloors === t.b.builtFloors && b.x === t.b.x && b.z === t.b.z && b.size === t.b.size) t.b = b;
        else this.leaveTower(b ?? t.b);
      }
      if (!this.flight && !this.tower && !this.aboard) this.settle();
      return;
    }
    this.fitOrbit(fitCamera);
  }

  private fitOrbit(fitCamera: boolean) {
    if (!fitCamera || this.mode !== 'orbit' || !this.layout) return;
    const r = Math.max(this.layout.width, this.layout.depth, 30);
    this.camera.position.set(r * 0.55, r * 0.7, r * 0.85);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  /**
   * 每個人的顏色（S35，使用者要求：ticket 掛誰，屋頂就用誰的顏色）：帳號 id → #rrggbb（CityView 照成員名單給，沒選過的已經依 id 分配好）；
   * 有變才用同一份佈局重建（顏色在建立時決定），鏡頭不動。
   */
  setOwnerColors(colors: Map<number, string>) {
    const same = colors.size === this.ownerColors.size && [...colors].every(([id, c]) => this.ownerColors.get(id) === c);
    if (same) return;
    this.ownerColors = colors;
    if (this.layout) this.setLayout(this.layout, false);
  }

  // 屋頂（建築模型的點綴色格）的顏色：負責人的顏色，沒指派（或名單裡找不到）用類型色（使用者決定）
  private roofColor(b: Building) {
    const c = b.assignee === null ? undefined : this.ownerColors.get(b.assignee);
    return c ? new THREE.Color(c) : typeColor(b.type);
  }

  /** 深色模式是夜晚：換天空與燈光，再用同一份佈局重建（顏色在建立時決定），鏡頭不動。 */
  setTheme(dark: boolean) {
    this.themeDark = dark;
    this.lightPalette = dark ? NIGHT : DAY; // 遊玩模式裡也記著：回俯瞰時光線往它漸變
    if (this.timeTarget === 1) return; // 遊玩模式照遊戲時間，不看深淺色；回俯瞰時 setTimeDriven 會照 themeDark 換回來
    const next = dark ? NIGHT : DAY;
    if (next === this.palette) return;
    this.palette = next;
    this.applyPalette();
    if (this.layout) this.setLayout(this.layout, false);
  }

  /**
   * 遊玩模式（走進城市）照遊戲時間、俯瞰照深淺色（S84）。進遊玩模式時建築底色要是白天烤的（palette 換成 DAY，深色模式時要重建一次）；
   * 回俯瞰時照目前的深淺色換回來。光線由 `updateAtmosphere` 漸變過去。
   */
  private setTimeDriven(on: boolean) {
    this.timeTarget = on ? 1 : 0;
    this.lightPalette = this.themeDark ? NIGHT : DAY;
    const want = on ? DAY : this.lightPalette;
    // 只換建築底色與季節顏色（重建城市），不動光線：光線由 updateAtmosphere 從目前的樣子漸變過去，深色模式進遊玩模式時才不會先閃成白天
    const paletteChanged = want !== this.palette;
    this.palette = want;
    const seasonChanged = this.syncSeasonBake();
    if ((paletteChanged || seasonChanged) && this.layout) this.setLayout(this.layout, false);
  }

  /** 現在的季節權重：手動覆寫的那一季；沒有就照真實日期（交界前後兩季漸變）。 */
  seasonNow(): SeasonWeights {
    return this.seasonOverride ? onlySeason(this.seasonOverride) : seasonWeights(new Date());
  }

  /** 現在算哪一季（HUD 顯示；烤進建築以外底色的也是這一季）。 */
  season(): Season {
    return dominantSeason(this.seasonNow());
  }

  /** 季節是不是手動覆寫的（不是照真實日期）。 */
  get seasonManual(): boolean {
    return this.seasonOverride !== null;
  }

  /** 手動換季節（null 回到照真實日期）；遊玩模式裡會重建一次城市換顏色，天色與天氣馬上跟著換。 */
  setSeasonOverride(s: Season | null) {
    if (s === this.seasonOverride) return;
    this.seasonOverride = s;
    this.atmKey = -1; // 天色、天氣的快取作廢
    if (this.syncSeasonBake() && this.layout) this.setLayout(this.layout, false);
  }

  /** 烤進底色的季節要不要換（遊玩模式才烤，俯瞰也烤；換的是「哪一季」，兩季交界的漸變只影響天色與天氣）。回傳有沒有換，重建由呼叫端決定。 */
  private syncSeasonBake(): boolean {
    const want = PLAY ? this.season() : null;
    const have = this.bakedSeason ? dominantSeason(this.bakedSeason) : null;
    if (want === have) return false;
    this.bakedSeason = want ? onlySeason(want) : null;
    return true;
  }

  /** 建立時烤進底色的季節顏色；俯瞰（沒有季節）原樣回傳。 */
  private tone(hex: string, kind: ColorKind, variant = 0): string {
    return this.bakedSeason ? seasonColor(hex, kind, this.bakedSeason, variant) : hex;
  }

  /**
   * 海上煙火（S137）：只有遊玩模式的 3D（時間照遊戲時間走時）看得到；位置與時間全照遊戲日、分鐘算，大家一樣。
   * 這格跟上一格之間升空、炸開的，照離自己多遠發 `firework` 事件（聲音照距離延遲）；只在走路模式、沒暫停時發。
   * 只有在海邊（`nearBeach`，同海浪環境音的範圍）聽得到；咖啡廳裡、城裡其他地方只看得到、聽不到（2026-11-16 使用者決定）。
   */
  private updateFireworks() {
    const at = this.timeMix > 0 && !this.pixelOn ? this.fwAt : null;
    const day = this.gameDay();
    const minute = this.clockMinute();
    const shells = at ? shellsAt(day, minute) : [];
    this.fireworks.update(shells, minute, at);
    const prev = this.fwMinute;
    this.fwMinute = minute;
    // 隔太久（分頁在背景、畫面卡住）不補發：不然切回來時天上每一發都算剛升空，一次響一堆
    if (!at || prev === null || minute - prev > FIREWORK_GAP || this.mode !== 'walk' || this.paused || this.covered || !this.nearBeach || insideCafe(this.leisure?.cafe, this.eye)) return;
    const { launch, burst } = shellEvents(day, prev, minute, shells);
    const dist = (x: number, y: number, z: number) => Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z);
    // 升空的聲音從海面上的發射點來、炸開的從炸開處來
    for (const sh of launch) {
      const b = shellBurst(sh, at);
      this.events.firework('launch', dist(b.x, at.y, b.z));
    }
    for (const sh of burst) {
      const b = shellBurst(sh, at);
      this.events.firework('boom', dist(b.x, b.y, b.z));
    }
  }
  /** 遊戲日期的編號（天氣、煙火的種子）；`?time=` 固定時刻時固定成 0（不然每 24 真實分鐘跳一天、固定的畫面會突然變，展示與測試不可重現）。 */
  gameDay(): number {
    return this.clockOverride !== null ? 0 : Math.floor(Date.now() / 1000 / MINUTES_PER_DAY);
  }
  /** 現在是遊戲時間的第幾分鐘（網址 `?time=21:30` 可以固定，測試與展示用）。 */
  peachWeather(): 'rain' | 'snow' | 'clear' {
    return this.weather.snow > 0.12 ? 'snow' : this.weather.rain > 0.12 ? 'rain' : 'clear';
  }

  clockMinute(): number {
    return this.clockOverride ?? gameMinute(Date.now());
  }

  /** 遊戲時間此刻的夜色（不是畫面上漸變中的值）：進遊玩模式的 1.5 秒漸變期間，聲音等要照目標不是照畫面。 */
  clockNight(): number {
    return nightAt(this.clockMinute(), seasonEnv(this.seasonNow()).daylight); // 日出日落隨季節，跟畫面用同一份日照
  }

  /** 目前畫面的夜色 0（白天）～1（深夜）；俯瞰時是 0 或 1（深淺色）。 */
  nightness(): number {
    return this.nightShown;
  }

  /** 遊玩模式現在是不是照遊戲時間（HUD 時鐘用）。 */
  get timeDriven(): boolean {
    return this.timeTarget === 1;
  }

  setClockOverride(minute: number | null) {
    this.clockOverride = minute;
  }

  // 每格：照遊戲時間更新天空、霧、光線與會發光的東西。timeMix 在 0（照調色盤）與 1（照遊戲時間）之間漸變
  private atmKey = -1;
  private atmSea: { x: number; z: number } | null = null; // 上次算天色時日落朝哪（沙灘的 out）
  private atm = atmosphereAt(0);
  private atmColors = { sky: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), sun: new THREE.Color() };
  private baseOf: Palette | null = null;
  private baseColors = { sky: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), sun: new THREE.Color() };
  private paintSky = new THREE.Color(); // 上次畫「被篩掉的建築」時用的天空色

  // 海面反光照的太陽（S138）：遊玩模式照看得到的太陽（真的仰角、日落在海那邊），俯瞰照原本固定的方向；進出遊玩模式跟著 timeMix 漸變
  private seaSun: SeaSun = { dir: new THREE.Vector3(), color: new THREE.Color(), on: 1 };
  private seaSunNow(): SeaSun {
    const mix = this.timeMix;
    const b = this.atm.bodies.sun;
    const s = this.seaSun;
    s.dir.copy(SEA_SUN_REST).lerp(this.tmpSeaSun.set(b.x, b.y, b.z), mix).normalize();
    s.color.setRGB(1, 0.95, 0.85).lerp(this.atmColors.sun, mix); // 俯瞰的顏色同原本著色器寫死的（baseColors 俯瞰時不會設）
    s.on = 1 - 0.9 * mix * Math.max(this.weather.rain, this.weather.snow * 0.6);
    return s;
  }
  private tmpSeaSun = new THREE.Vector3();

  private updateAtmosphere(dt: number) {
    const target = this.timeTarget;
    if (this.timeMix === target && target === 0 && !this.atmosphereLive) return;
    // 日期跨到下一季（或手動換了）：每秒看一次，變了就重建一次城市換顏色
    if (target === 1 && performance.now() > this.nextSeasonCheck) {
      this.nextSeasonCheck = performance.now() + 1000;
      if (this.syncSeasonBake() && this.layout) this.setLayout(this.layout, false);
    }
    const step = dt / TIME_FADE_SECONDS;
    this.timeMix = target > this.timeMix ? Math.min(target, this.timeMix + step) : Math.max(target, this.timeMix - step);
    const mix = this.timeMix;
    this.atmosphereLive = mix > 0;
    // 天色每 0.25 遊戲分鐘（0.25 秒）才重算一次，顏色先轉成 Color：每格都算會一直產生字串垃圾
    const key = Math.floor(this.clockMinute() * 4);
    // 日落落在海那一邊（S138）：郊區（沙灘）換了也要重算，`?time=` 固定時刻時 key 不會變
    const sea = this.suburbs?.beach?.out ?? null;
    if (key !== this.atmKey || sea !== this.atmSea) {
      this.atmKey = key;
      this.atmSea = sea;
      // 季節與天氣（S85）：日照長短、太陽高度、天空色隨季節；下雨下雪時陰天（天灰、陽光弱）
      const w = this.seasonNow();
      const minute = this.clockMinute();
      // 天氣由遊戲日期決定（gameDay）
      this.weather = weatherAt(w, this.gameDay(), minute);
      const overcast = Math.max(this.weather.rain, this.weather.snow * 0.6);
      const a = (this.atm = atmosphereAt(key / 4, { ...seasonEnv(w), overcast, sunsetToward: sea }));
      this.atmColors.sky.set(a.sky);
      this.atmColors.hemiSky.set(a.hemi.sky);
      this.atmColors.hemiGround.set(a.hemi.ground);
      this.atmColors.sun.set(a.sun.color);
    }
    const a = this.atm;
    const p = this.lightPalette;
    if (this.baseOf !== p) {
      this.baseOf = p;
      this.baseColors.sky.set(p.sky);
      this.baseColors.hemiSky.set(p.hemi.sky);
      this.baseColors.hemiGround.set(p.hemi.ground);
      this.baseColors.sun.set(p.sun.color);
    }
    const lerp = (x: number, y: number) => x + (y - x) * mix;
    const sky = this.tmpA.copy(this.baseColors.sky).lerp(this.atmColors.sky, mix);
    (this.scene.background as THREE.Color).copy(sky);
    (this.scene.fog as THREE.Fog).color.copy(sky);
    this.dimSky.copy(sky);
    this.hemi.color.copy(this.baseColors.hemiSky).lerp(this.atmColors.hemiSky, mix);
    this.hemi.groundColor.copy(this.baseColors.hemiGround).lerp(this.atmColors.hemiGround, mix);
    this.hemi.intensity = lerp(p.hemi.intensity, a.hemi.intensity);
    this.sun.color.copy(this.baseColors.sun).lerp(this.atmColors.sun, mix);
    this.sun.intensity = lerp(p.sun.intensity, a.sun.intensity);
    this.sunBase.set(lerp(SUN_REST.x, a.sun.x), lerp(SUN_REST.y, a.sun.y), lerp(SUN_REST.z, a.sun.z)); // 太陽方向；位置在 placeSun 照陰影中心加上去
    const night = lerp(p === NIGHT ? 1 : 0, a.night);
    this.nightShown = night;
    for (const fx of this.nightFx) fx(night);
    // 被篩掉的（沒貼圖的）建築是繪製時往天空色混的：天色變得夠多就重畫一次，不然白天混進去的顏色到了晚上很突兀
    if (this.dimmed.size && Math.abs(this.paintSky.r - sky.r) + Math.abs(this.paintSky.g - sky.g) + Math.abs(this.paintSky.b - sky.b) > 0.06) this.paint();
  }

  /** 會發光的玻璃：夜色 n 時 emissive ＝ 顏色 × n（先套一次目前的夜色）。重建城市時 `nightFx` 跟著清掉。 */
  private litEmissive(mat: THREE.MeshLambertMaterial, color: string) {
    const c = new THREE.Color(color);
    const apply = (n: number) => mat.emissive.setRGB(0, 0, 0).lerp(c, n);
    this.nightFx.push(apply);
    apply(this.nightShown);
  }

  /** 白天夜晚顏色不同的發光件（燈泡、跑道燈）：顏色在白天與夜晚之間照 `ease(夜色)` 插值。 */
  private litColor(mat: THREE.MeshBasicMaterial, day: string, night: string, ease: (n: number) => number = (n) => n) {
    const d = new THREE.Color(day);
    const n = new THREE.Color(night);
    const apply = (v: number) => mat.color.copy(d).lerp(n, ease(v));
    this.nightFx.push(apply);
    apply(this.nightShown);
  }

  // 天空、霧、光線照 `lightPalette`（跟深淺色）；`palette`（建築底色）只管重建時的顏色。遊玩模式裡兩者不同，
  // 所以這裡不能看 palette——不然有人呼叫它就會把光線換成白天、回俯瞰時漸變的起點錯成白天（審查抓到這個不變式太脆弱）
  private applyPalette() {
    const p = this.lightPalette;
    this.nightShown = p === NIGHT ? 1 : 0; // 俯瞰時夜色是深淺色決定的 0 或 1；遊戲時間模式下由 updateAtmosphere 每格更新
    this.dimSky.set(p.sky);
    this.scene.background = new THREE.Color(p.sky);
    (this.scene.fog as THREE.Fog).color.set(p.sky);
    this.hemi.color.set(p.hemi.sky);
    this.hemi.groundColor.set(p.hemi.ground);
    this.hemi.intensity = p.hemi.intensity;
    this.sun.color.set(p.sun.color);
    this.sun.intensity = p.sun.intensity;
  }

  /** 篩選：不符合的建築退到背景（不移除，城市格局才不會跳動），也不能點。 */
  setDimmed(keys: Set<string>) {
    this.dimmed = keys;
    this.paint();
    this.pixel?.setDimmed(keys);
  }

  /** 切 2D／3D（S125）：人和車留在原地，只換鏡頭、畫法、輸入。 */
  setView2d(on: boolean) {
    this.stopHopCrashCamera();
    if (on === this.pixelOn) return;
    if (on) this.endRebuild(true); // 擺盪重蓋（S189）只有 3D
    this.pixelOn = on;
    this.springReveal = null;
    if (!on && this.pixel) {
      // 切回 3D：烤好的城外地面塊（每塊 CPU、GPU 各約 1MB）放掉，下次進 2D 再烤
      this.pixel.setWorld(null);
      this.pixelWorldOf = undefined;
    }
    if (on) {
      this.pixel ??= new PixelView();
      this.pixel.resize(this.container.clientWidth, this.container.clientHeight);
      this.pixel.setWalking(this.mode === 'walk');
      const t = this.mode === 'walk' ? this.eye : this.controls.target;
      this.pixel.center = { x: t.x, z: t.z };
      this.rebakePixel();
      this.look.unlock();
    }
    // 進出城的鏡頭飛行做到一半就直接落地
    const f = this.flight;
    if (f) {
      this.flight = null;
      this.camera.position.copy(f.to);
      this.camera.lookAt(f.toLook);
      f.done();
    }
    this.controls.enabled = !on && this.mode === 'orbit' && !this.following;
    if (this.mode === 'walk') this.labels.domElement.style.cursor = on ? 'crosshair' : 'default';
    if (this.hovered !== null) this.setHovered(null);
  }

  private rebakePixel() {
    if (!this.pixelOn || !this.pixel || !this.layout) return;
    void this.pixel.setCity(this.layout, this.ownerColors, this.dimmed);
    this.syncPixelWorld();
  }

  /** 「走進城市」：等使用者在俯瞰畫面點一處地面（還是可以拖曳旋轉找位置）。城市還沒載入時不理會。 */
  /**
   * 跟隨別人的視角（S49）：只在俯瞰、沒在飛行時（使用者決定：走路、開車時人還在路上，鏡頭跑去別處會被撞、被打卻看不到）。
   * 鏡頭在他身後跟著（看他在走路、開車還是開直升機、飛機決定遠近），不能拖曳旋轉；null 停止，鏡頭放回開始前的俯瞰位置。
   * shortcut：只能看他身後，不能繞著看；看到的不是他畫面上的視角（狀態沒送他的鏡頭方向）
   */
  follow(id: number | null) {
    this.followInside = null;
    if (id === null) {
      const f = this.following;
      if (!f) return;
      this.following = null;
      this.camera.position.copy(f.from.position);
      this.controls.target.copy(f.from.target);
      this.controls.enabled = true;
      this.controls.update();
      this.events.follow(null);
      return;
    }
    if (this.mode !== 'orbit' || this.flight || !this.peers.has(id)) return;
    const from = this.following?.from ?? { position: this.camera.position.clone(), target: this.controls.target.clone() };
    this.following = { id, from };
    this.controls.enabled = false;
    this.events.follow(id);
  }

  // 跟隨中每格：鏡頭往他身後（照他朝的方向）平滑靠過去，看他前面一點
  private updateFollow(dt: number) {
    const p = this.peers.get(this.following!.id);
    if (!p) return this.follow(null);
    const { x, z, heading } = p.shown;
    const m = p.state.mode;
    const far = m === 'heli' || m === 'plane' || m === 'ride' || m === 'planeride';
    const y = (m === 'drive' || m === 'carride' ? 0 : this.groundAt(p.shown, p.state.level ?? undefined)) + p.lift;
    // 他在住家或夜店裡（2026-11-24 使用者：跟隨時要看得到裡面的燈光、聽得到音樂）：鏡頭貼近、夾在屋裡，
    // 屋內（setInside 照鏡頭位置）、舞廳燈、電視都照鏡頭在屋裡算；夜店在地圖底下，高度照他送的層
    const spot = this.followSpot();
    const inside = spot ? FOLLOW_INSIDE : far ? FOLLOW_FAR : FOLLOW_NEAR;
    const py = spot === 'club' ? ROOM_Y + p.lift : y;
    const f = { x: Math.sin(heading), z: Math.cos(heading) };
    const want = new THREE.Vector3(x - f.x * inside.back, py + inside.up, z - f.z * inside.back);
    const clamp = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, top: number) => {
      want.x = Math.min(b.maxX, Math.max(b.minX, want.x));
      want.z = Math.min(b.maxZ, Math.max(b.minZ, want.z));
      want.y = Math.min(top, want.y);
    };
    if (spot === 'club') {
      const { bounds } = officeWalk(0.15);
      clamp(bounds, ROOM_Y + OFFICE_H - 0.15);
      if (!this.officeRoom) this.buildOffice(); // 自己沒進去過的話房間還沒蓋
    } else if (spot === 'home' && this.home && (insideBox(this.home.box, p.shown) || insideBox(this.home.garage, p.shown))) {
      const b = this.home.box, g = this.home.garage;
      clamp(insideBox(g, p.shown) ? { minX: g.minX + 0.2, maxX: g.maxX - 0.2, minZ: g.minZ + 0.2, maxZ: g.maxZ - 0.2 } : { minX: b.minX + 0.25, maxX: b.maxX - 0.25, minZ: b.minZ + 0.25, maxZ: b.maxZ - 0.25 }, homeCeiling(this.home, want, py) - 0.1);
    }
    // 進出屋子時直接跳過去：慢慢靠過去的話中間會穿過牆
    if (spot !== this.followInside) this.camera.position.copy(want);
    else this.camera.position.lerp(want, Math.min(1, dt * FOLLOW_SPEED));
    this.followInside = spot;
    this.camera.lookAt(x + f.x * 2, py + 0.3, z + f.z * 2);
    this.updateSigns();
  }

  /** 跟隨的人在住家（含車庫、後院）或夜店裡：俯瞰跟隨時照他那邊畫屋內、放那邊的電視（自己不在裡面也一樣）。 */
  private followSpot(): 'home' | 'club' | null {
    if (!this.following || this.mode !== 'orbit') return null;
    const p = this.peers.get(this.following.id);
    if (!p || p.state.mode !== 'walk') return null;
    if (p.state.level === ROOM_Y) return inOffice(p.shown) ? 'club' : null;
    const h = this.home;
    if (!h) return null;
    return insideBox(h.box, p.shown) || insideBox(h.garage, p.shown) || homeYardY(h, p.shown) !== null ? 'home' : null;
  }

  chooseLanding() {
    if (!PLAY || this.mode !== 'orbit' || this.flight || !this.walkArea) return;
    this.follow(null);
    this.setMode('choose'); // 2D 也一樣點地圖選落腳處（使用者要求，不然都在市中心）
  }

  /** 畫面被整個蓋住時不畫（S130：公會蓋在城市上，3D 照畫的話慢的電腦公會只剩幾格）。 */
  setCovered(covered: boolean) {
    this.covered = covered;
  }

  /** 詳細面板、手機開著時暫停行走：移動鍵、Q 都交給面板（方向鍵才能捲面板），按著的鍵當成放開，游標放開才點得到。 */
  setPaused(paused: boolean) {
    this.paused = paused;
    if (!paused) return;
    this.keys.clear();
    this.stopAiming();
    this.look.unlock();
    // 開著的車當場停住：放開油門只會慢慢滑，全速時滑將近 100 公尺、沒人控制還會撞車
    if (this.driving) this.driving.state = { ...this.driving.state, speed: 0, slip: 0 };
  }

  /** 行走中人（開車時是車）的位置；俯瞰、選點、飛行中是 null。 */
  /** 時速表（S54）：自己開車、騎車時的時速（公里，取整數）與是不是在倒車；其他時候 null。 */
  speedometer(): { kmh: number; reverse: boolean } | null {
    // 坦克、飛彈車也有（S144 使用者要求）；戰鬥機不算（同直升機、飛機沒有時速表）
    const speed = (this.driving ?? this.boating)?.state.speed ?? this.armyRide?.drive?.speed ?? (this.atHelm ? this.warship?.speed : undefined);
    if (this.mode !== 'walk' || speed === undefined || this.flight) return null;
    return { kmh: Math.round(Math.abs(speed) * METERS_PER_UNIT * 3.6), reverse: speed < -0.05 };
  }

  player(): Point | null {
    if (this.mode !== 'walk' || this.flight) return null;
    return { x: this.eye.x, z: this.eye.z };
  }

  /** 小地圖（S34）：位置同 `player()`，朝向取鏡頭（開車時是追車鏡頭，跟畫面一致）；不在行走中是 null。 */
  mapView(): { x: number; z: number; heading: number; driving: boolean } | null {
    const p = this.player();
    if (!p) return null;
    const look = this.camera.getWorldDirection(this.mapLook);
    return { ...p, heading: Math.atan2(look.x, look.z), driving: !!this.driving };
  }

  /** 在線的人畫出來的位置（S34 小地圖用；只有走路、開車的人在場景裡）。 */
  peerDots(): Point[] {
    return [...this.peers.values()].map((p) => p.shown);
  }

  /** 移到那棟的門口外面、面向建築；開車中先下車。不在行走中或找不到那棟時回 false。 */
  travelTo(key: string): boolean {
    if(this.hopRiding)return false;
    this.shove = null; // 被保鏢推到一半（S195）
    this.leaveOffice(true); // OFFICE（S162）
    const layout = this.layout;
    const b = layout?.buildings.find((x) => x.key === key);
    if (!layout || !b || !this.walkArea || !this.player() || this.racing() || this.kaiju) return false; // 比賽中、變身怪獸時不能「前往」
    if (this.driving) this.getOut();
    this.tumble = null;
    this.piloting = false;
    this.flying = false; // 飛機沒人開：在空中的話滑下去
    this.boating = null; // 船沒人開：照原本的速度滑一段（S139）
    this.armyRide = null;
    this.riding = null;
    this.railWalk = null;
    this.gondolaWalk = null;
    this.tower = null;
    this.sync = null;
    const p = this.outsideDoor(b);
    const toward = new THREE.Vector3(b.x - p.x, 0, b.z - p.z);
    if (toward.lengthSq() < 1e-6) toward.set(b.x - this.eye.x, 0, b.z - this.eye.z);
    this.standAt(p, this.groundAt(p, 0), toward.normalize());
    return true;
  }

  // 門那面外面 TRAVEL_GAP 的可走位置（被擋就推開）
  private outsideDoor(b: Building): Point {
    const { at, out } = door(b, this.layout!);
    return landingSpot({ x: at.x + out.x * TRAVEL_GAP, z: at.z + out.z * TRAVEL_GAP }, this.walkBoxes, this.walkArea!);
  }

  // 瞬移到 p（腳底高度 feet）、面向 toward（水平單位向量）
  private standAt(p: Point, feet: number, toward: THREE.Vector3) {
    this.eye.set(p.x, feet + EYE_HEIGHT, p.z);
    this.jumpY = this.jumpV = 0;
    // 視角就是鏡頭朝向：先站在人的位置看向那邊，第三人稱再退到肩後
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.eye.clone().add(toward));
    this.camera.position.copy(this.viewpoint(toward, this.tower ? this.airBoxes(this.eye.y) : this.camBoxes));
    this.avatar?.root.rotation.set(0, Math.atan2(toward.x, toward.z), 0);
  }

  // ---- 頂樓跳傘（S36） ----

  // 空中、頂樓擋人和鏡頭的方框：只有頂樓比 y 高的建築（藍圖樓層不算，飛得過矮房子）
  private airBoxes(y: number): Box[] {
    const boxes: Box[] = [];
    for (const b of this.layout?.buildings ?? []) {
      if (!b.builtFloors || this.roofTop(b) <= y) continue;
      const h = b.size / 2 + PLAYER_RADIUS;
      boxes.push({ minX: b.x - h, maxX: b.x + h, minZ: b.z - h, maxZ: b.z + h });
    }
    return boxes;
  }

  // 屋頂高度記起來（2026-11-03 使用者回報上高樓 FPS 很低）：頂樓、空中每格的 airBoxes 要每棟都算，groundAt 會查整個高架，
  // 一棟約 0.1 毫秒，建築一多一格就幾十毫秒；城市重建會換新的 Building，所以用 WeakMap 不用清
  private roofTops = new WeakMap<Building, number>();
  private roofTop(b: Building) {
    if (this.collapses.has(b.key)) return this.groundAt(b) + (b.builtFloors * FLOOR_HEIGHT) * RUBBLE; // 倒塌到重建好之前都當瓦礫（S63）
    let y = this.roofTops.get(b);
    if (y === undefined) this.roofTops.set(b, (y = this.groundAt(b) + roofHeight(b, this.layout!)));
    return y;
  }

  // 按 R：門口搭電梯上樓、頂樓搭電梯下樓
  private useElevator() {
    const t = this.tower;
    const b = t?.phase === 'roof' ? (this.atRoofElevator(t.b) ? t.b : null) : !t ? this.nearTower : null;
    if (!b) return false;
    this.keys.clear();
    this.jumpY = this.jumpV = 0;
    this.myPose = 'idle'; // 別人看到站在門口等電梯，不是原地走路
    this.stopAiming();
    // 準心只在走路時更新：門口對到的那棟浮框不收掉會一直留在頂樓、空中
    if (this.hovered !== null) this.setHovered(null);
    this.tower = { phase: t ? 'down' : 'up', b, start: performance.now() };
    return true;
  }

  // 頂樓的電梯口（搭上來站的地方：門那側的屋頂邊緣）：在這附近 R 是下樓，其他地方 R 是換彈匣
  private roofElevator(b: Building) {
    const { at: d, out } = door(b, this.layout!);
    return { x: d.x - out.x * ROOF_INSET, z: d.z - out.z * ROOF_INSET };
  }

  private atRoofElevator(b: Building) {
    const e = this.roofElevator(b);
    return Math.hypot(this.eye.x - e.x, this.eye.z - e.z) < DOOR_RANGE;
  }

  // 站上頂樓：at 是 null 時站在門那側的屋頂邊緣、面向外面（搭電梯上來）；落在屋頂上就站在落地的地方
  private standOnRoof(b: Building, at: Point | null) {
    const { out } = door(b, this.layout!);
    const half = b.size / 2 - ROOF_INSET;
    const p = at ? { x: THREE.MathUtils.clamp(at.x, b.x - half, b.x + half), z: THREE.MathUtils.clamp(at.z, b.z - half, b.z + half) } : this.roofElevator(b);
    this.tower = { phase: 'roof', b };
    if (at) this.eye.set(p.x, this.roofTop(b) + EYE_HEIGHT, p.z);
    else {
      const toward = new THREE.Vector3(out.x, 0, out.z);
      this.standAt(p, this.roofTop(b), toward);
      this.sync = { start: performance.now(), out: toward };
    }
  }

  // 同步點：鏡頭從人背後起繞一圈（頭尾慢）看著人，轉完或按鍵就回到人的視角、面向外面
  private updateSync(now: number, dt: number) {
    const s = this.sync!;
    const t = Math.min(1, (now - s.start) / 1000 / SYNC_SECONDS);
    const body = new THREE.Vector3(this.eye.x, this.eye.y - EYE_HEIGHT, this.eye.z);
    const a = Math.atan2(-s.out.x, -s.out.z) + t * t * (3 - 2 * t) * Math.PI * 2;
    this.camera.position.set(body.x + Math.sin(a) * SYNC_RADIUS, body.y + SYNC_HEIGHT, body.z + Math.cos(a) * SYNC_RADIUS);
    this.camera.lookAt(body.x, body.y + 0.3, body.z);
    const rig = this.avatar;
    if (rig) {
      rig.root.visible = true;
      rig.root.position.copy(body);
      rig.root.rotation.set(0, Math.atan2(s.out.x, s.out.z), 0);
      setPose(rig, 'idle');
      rig.mixer.update(dt);
    }
    if (t >= 1) this.endSync();
  }

  private endSync() {
    const out = this.sync!.out;
    this.sync = null;
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.eye.clone().add(out));
    this.camera.position.copy(this.viewpoint(out, this.airBoxes(this.eye.y)));
  }

  // 落進樹冠、花台：從頂到腳邊那一段往上、往四周噴葉子（只從頂噴的話第三人稱鏡頭看不到），受一點重力、慢慢淡掉
  private burstLeaves(at: Point, top: number, bottom: number) {
    const pos = this.leaves.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < LEAF_COUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 1.2;
      pos.setXYZ(i, at.x, bottom + Math.random() * (top - bottom), at.z);
      this.leafVel.set([Math.sin(a) * r, 0.6 + Math.random() * 1.6, Math.cos(a) * r], i * 3);
    }
    pos.needsUpdate = true;
    this.leafAge = 0;
    this.leaves.visible = true;
  }

  // 落進樹叢：在落點旁邊隨機一個方向掉一個隨機零食（主機直接放，不是主機請主機放）
  private dropSnackAt(landed: Point) {
    const s = SNACK_KINDS.indexOf(TREE_SNACKS[Math.floor(Math.random() * TREE_SNACKS.length)]!);
    const a = Math.random() * Math.PI * 2;
    const at = landingSpot({ x: landed.x + Math.sin(a) * SNACK_OUT, z: landed.z + Math.cos(a) * SNACK_OUT }, this.walkBoxes, this.walkArea!);
    if (this.trafficHost) this.addSnack(at.x, at.z, SNACK_KINDS[s]!);
    else this.trafficEvents.push({ k: 'snack', x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100, s });
  }

  private addSnack(x: number, z: number, kind: Snack) {
    if (this.snacks.size >= MAX_SNACKS) return;
    this.snacks.set(this.nextSnack++, { x, z, kind, until: Date.now() / 1000 + SNACK_LIFE, by: null });
  }

  /** 主機要廣播的零食清單。 */
  snackState() {
    return packSnacks(this.snacks);
  }

  /** 不是主機：照主機的零食清單（給自己的由 updateSnacks 吃）。 */
  applySnacks(list: Map<number, SnackDrop>) {
    if (this.trafficHost) return;
    this.snacks = list;
    // 之後自己當主機時編號接著發，不跟清單裡的撞
    for (const id of list.keys()) this.nextSnack = Math.max(this.nextSnack, id + 1);
  }

  // 每格：主機把過期的移掉；清單裡給自己的吃掉；地上的畫出來（剛出現的彈一下）、被撿走或消失的收掉；走到旁邊就撿
  private updateSnacks(dt: number) {
    const wall = Date.now() / 1000;
    const now = performance.now();
    const me = this.connId ?? 0;
    if (this.trafficHost) for (const [i, d] of this.snacks) if (d.until <= wall) this.snacks.delete(i);
    for (const [i, d] of this.snacks) {
      if (d.by === me && !this.eaten.has(i)) {
        this.eaten.add(i);
        this.eat(d.kind, this.snackProps.get(i)?.obj.position ?? null);
      }
      if (d.by !== null || this.snackProps.has(i)) continue;
      const obj = makeSnack(d.kind, this.snackKit);
      const y = this.groundAt(d);
      obj.position.set(d.x, y, d.z);
      this.scene.add(obj);
      this.snackProps.set(i, { obj, born: now, y });
    }
    for (const [i, p] of this.snackProps) {
      if (this.snacks.get(i)?.by === null) continue;
      dropModel(this.scene, p.obj);
      this.snackProps.delete(i);
    }
    for (const p of this.snackProps.values()) {
      const age = (now - p.born) / 1000;
      // 剛掉出來：從地上彈起來再落回浮著的高度；之後上下輕輕晃
      const pop = age < 0.6 ? Math.sin((Math.PI * age) / 0.6) * SNACK_POP : Math.sin(age * 3) * 0.02;
      p.obj.position.y = p.y + SNACK_LIFT + pop;
      p.obj.rotation.y += SNACK_SPIN * dt;
      p.obj.scale.setScalar(Math.min(1, age / 0.15));
    }
    this.updateSnackFx(dt, now);
    if (!this.canFight() || this.tower) return;
    let near: number | null = null;
    let best = PICK_RANGE;
    for (const [i, d] of this.snacks) {
      const dist = Math.hypot(d.x - this.eye.x, d.z - this.eye.z);
      const born = this.snackProps.get(i)?.born ?? now;
      if (d.by === null && dist < best && now - born > SNACK_READY * 1000) [near, best] = [i, dist];
    }
    if (near === null) return;
    if (this.trafficHost) {
      const d = this.snacks.get(near)!;
      d.by = me;
      d.until = wall + SNACK_KEEP;
      return;
    }
    if (now / 1000 - (this.snackAsked.get(near) ?? -Infinity) < 1) return;
    this.snackAsked.set(near, now / 1000);
    this.trafficEvents.push({ k: 'eat', i: near });
  }

  // 撿到零食：補血（滿血就沒補到），零食從地上飛進身上，頭上飄出吃到什麼、補了多少
  private eat(kind: Snack, from: THREE.Vector3 | null) {
    const before = this.hp;
    this.hp = eatSnack(this.hp, kind);
    const gained = Math.round(this.hp - before);
    if (gained) this.events.hp(this.hp, false);
    this.clearSnackFx();
    const obj = makeSnack(kind, this.snackKit);
    const start = from?.clone() ?? this.eye.clone();
    obj.position.copy(start);
    this.scene.add(obj);
    this.snackFx = { obj, from: start, start: performance.now() };
    const el = document.createElement('div');
    el.className = 'city-snack-tag';
    el.textContent = gained ? `${SNACKS[kind].label} +${gained}` : `${SNACKS[kind].label} · 血是滿的`;
    const tag = new CSS2DObject(el);
    this.scene.add(tag);
    this.healTag = { tag, start: performance.now() };
  }

  private updateSnackFx(dt: number, now: number) {
    const body = new THREE.Vector3(this.eye.x, this.eye.y - EYE_HEIGHT + AVATAR_HEIGHT * 0.6, this.eye.z);
    const f = this.snackFx;
    if (f) {
      const k = Math.min(1, (now - f.start) / 1000 / SNACK_FLY);
      f.obj.position.lerpVectors(f.from, body, k * k);
      f.obj.position.y += Math.sin(Math.PI * k) * 0.15;
      f.obj.scale.setScalar(1 - 0.8 * k);
      f.obj.rotation.y += SNACK_SPIN * 3 * dt;
      if (k >= 1) {
        dropModel(this.scene, f.obj);
        this.snackFx = null;
      }
    }
    const h = this.healTag;
    if (!h) return;
    const t = (now - h.start) / 1000;
    if (t > HEAL_TAG_SECONDS) {
      h.tag.element.remove();
      this.scene.remove(h.tag);
      this.healTag = null;
      return;
    }
    // 第三人稱在頭上；第一人稱頭上看不到，放在視線前方偏上
    if (this.thirdPerson) h.tag.position.set(body.x, this.eye.y - EYE_HEIGHT + AVATAR_HEIGHT + 0.08 + t * 0.12, body.z);
    else h.tag.position.copy(this.eye).add(this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().multiplyScalar(0.8)).setY(this.eye.y + 0.05 + t * 0.08);
    h.tag.element.style.opacity = String(Math.min(1, (HEAL_TAG_SECONDS - t) / 0.4));
  }

  private clearSnackFx() {
    if (this.snackFx) dropModel(this.scene, this.snackFx.obj);
    this.snackFx = null;
    if (this.healTag) {
      this.healTag.tag.element.remove();
      this.scene.remove(this.healTag.tag);
    }
    this.healTag = null;
  }

  private updateLeaves(dt: number) {
    if (this.leafAge > LEAF_SECONDS) return;
    this.leafAge += dt;
    const pos = this.leaves.geometry.getAttribute('position') as THREE.BufferAttribute;
    const drag = Math.exp(-2.5 * dt);
    for (let i = 0; i < LEAF_COUNT; i++) {
      const v = this.leafVel;
      v[i * 3]! *= drag;
      v[i * 3 + 2]! *= drag;
      v[i * 3 + 1] = v[i * 3 + 1]! * drag - 1.5 * dt;
      pos.setXYZ(i, pos.getX(i) + v[i * 3]! * dt, Math.max(PLATE_TOP, pos.getY(i) + v[i * 3 + 1]! * dt), pos.getZ(i) + v[i * 3 + 2]! * dt);
    }
    pos.needsUpdate = true;
    (this.leaves.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - this.leafAge / LEAF_SECONDS);
    this.leaves.visible = this.leafAge < LEAF_SECONDS;
  }

  // 搭電梯下樓、城市重建時人在頂樓或電梯裡：回到門口外面、背對建築
  private leaveTower(b: Building) {
    this.tower = null;
    this.sync = null;
    const p = this.outsideDoor(b);
    const away = new THREE.Vector3(p.x - b.x, 0, p.z - b.z);
    this.standAt(p, this.groundAt(p, 0), away.lengthSq() > 1e-6 ? away.normalize() : new THREE.Vector3(0, 0, 1));
  }

  // 頂樓跳起來衝出屋頂邊緣：往 dir（沒給是面對的方向）、從那一側的屋頂邊緣外面跳下
  private leapOff(b: Building, dir?: Point) {
    const look = dir ? new THREE.Vector3(dir.x, 0, dir.z) : this.camera.getWorldDirection(new THREE.Vector3()).setY(0);
    if (look.lengthSq() < 1e-6) return;
    look.normalize();
    const half = b.size / 2 + PLAYER_RADIUS + 0.02;
    const reach = (d: number, from: number) => (d ? (Math.sign(d) * half - from) / d : Infinity);
    const s = Math.min(reach(look.x, this.eye.x - b.x), reach(look.z, this.eye.z - b.z));
    const start = { x: this.eye.x + look.x * s, z: this.eye.z + look.z * s, y: this.eye.y - EYE_HEIGHT };
    const heading = Math.atan2(look.x, look.z);
    this.jumpY = this.jumpV = 0;
    this.setScope(false);
    this.tower = { phase: 'air', fall: leap(start, heading) };
    this.avatar?.root.rotation.set(0, heading, 0);
    this.eye.x = start.x;
    this.eye.z = start.z;
  }

  // 頂樓跳傘每格：電梯期間不動（畫面由 CityView 蓋住）、頂樓只能轉頭、空中照 stepFall 掉
  private updateTower(dt: number, now: number) {
    const t = this.tower!;
    if (t.phase === 'up' || t.phase === 'down') {
      if (now - t.start < ELEVATOR_SECONDS * 1000) return;
      if (t.phase === 'up') this.standOnRoof(t.b, null);
      else this.leaveTower(t.b);
      return;
    }
    if (this.sync) return this.updateSync(now, dt);
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    let move: Point | null = null;
    if (t.phase === 'air' && !this.paused) this.glide(t, look, dt);
    else if (t.phase === 'roof' && !this.paused) move = this.walkRoof(t.b, look, dt);
    if (this.tower?.phase === 'roof' || this.tower?.phase === 'air') {
      const air = this.tower.phase === 'air' ? this.tower.fall : null;
      this.camera.position.copy(this.scoped ? this.eye : this.viewpoint(look, this.airBoxes(this.eye.y), air?.chute ? CHUTE_CAM_DISTANCE : THIRD_DISTANCE));
      const fov = this.scoped ? SCOPE_FOV : walkFov(this.camera.aspect);
      if (this.camera.fov !== fov) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
      if (air) {
        this.myPose = air.chute ? 'chute' : 'fall';
        move = air.chute && Math.hypot(air.vx, air.vz) > 0.1 ? { x: air.vx, z: air.vz } : null;
      }
      this.updateAvatar(move, dt);
      if (air?.chute) {
        this.canopy.visible = true;
        updateCanopy(this.canopy, this.eye.x, this.eye.y - EYE_HEIGHT, this.eye.z, this.avatar?.root.rotation.y ?? Math.atan2(look.x, look.z), dt);
      }
    }
  }

  // 頂樓上走路：跟地上一樣跟著視線走、Shift 跑、空白鍵跳、能開槍（2026-11-03 使用者要求），夾在屋頂邊緣往內 ROOF_INSET 裡；
  // 跳在空中時衝出邊緣就從那裡跳下去（跳傘）
  private walkRoof(b: Building, look: THREE.Vector3, dt: number): Point | null {
    const [fw, st] = moveInput(this.keys);
    const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    if (this.jumpV || this.jumpY) {
      this.jumpV -= GRAVITY * dt;
      this.jumpY = Math.max(0, this.jumpY + this.jumpV * dt);
      if (!this.jumpY) this.jumpV = 0;
    }
    this.eye.y = this.roofTop(b) + EYE_HEIGHT + this.jumpY;
    const move = fw || st ? moveDir(look, fw, st) : null;
    if (move) {
      const step = WALK_SPEED * (running ? RUN_FACTOR : 1) * dt;
      const half = b.size / 2 - ROOF_INSET;
      const nx = this.eye.x + move.x * step;
      const nz = this.eye.z + move.z * step;
      if (this.jumpY && (Math.abs(nx - b.x) > half || Math.abs(nz - b.z) > half)) {
        this.leapOff(b, move);
        return null;
      }
      const x = THREE.MathUtils.clamp(nx, b.x - half, b.x + half);
      const z = THREE.MathUtils.clamp(nz, b.z - half, b.z + half);
      // 停在這個屋頂上的直升機擋人（S35）：x、z 分開試，貼著機身可以沿著走
      const hb = this.heli && Math.abs(this.heli.state.y - this.roofTop(b)) < 0.05 ? this.parkedHeliBox(PLAYER_RADIUS) : null;
      const inside = (px: number, pz: number) => !!hb && px > hb.minX && px < hb.maxX && pz > hb.minZ && pz < hb.maxZ;
      if (!inside(x, this.eye.z)) this.eye.x = x;
      if (!inside(this.eye.x, z)) this.eye.z = z;
    }
    const since = performance.now() / 1000 - this.attackAt;
    const attacking = isGun(this.weapon) ? since < SHOOT_SECONDS && 'shoot' : since < PUNCH_SECONDS && 'punch';
    this.myPose = attacking || (this.jumpY ? 'jump' : !move ? 'idle' : running ? 'sprint' : 'walk');
    return move;
  }

  // 空中一格：自由落體時 WASD 微調方向；開傘後 W／S 加速減速、A／D 轉鏡頭（滑鼠也可以）；撞到比自己高的建築沿牆滑；落地或落在屋頂上
  private glide(t: { phase: 'air'; fall: Fall }, look: THREE.Vector3, dt: number) {
    const f = t.fall;
    const [throttle, turn] = moveInput(this.keys);
    if (f.chute && turn) {
      this.camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), -turn * CHUTE_TURN * dt);
      this.camera.getWorldDirection(look);
    }
    // 自由落體的 WASD：跟走路一樣照視線換算成世界方向
    const steer = moveDir(look, throttle, turn);
    const next = stepFall(f, { heading: Math.atan2(look.x, look.z), throttle, steer }, dt);
    // 樹冠照這格開始的高度算：這格穿過樹冠頂的不擋，交給 landing 判斷是不是從上面掉進去
    const boxes = [...this.airBoxes(next.y), ...treeBoxes(this.cushions, f.y)];
    const p = moveWithin({ x: f.x, z: f.z }, next.x - f.x, next.z - f.z, boxes, this.walkArea!);
    if (p.x !== next.x) next.vx = 0;
    if (p.z !== next.z) next.vz = 0;
    next.x = p.x;
    next.z = p.z;
    // 腳下是地面或比自己矮的屋頂（占地加上人的半徑，跟擋人的方框一致）
    let floor = this.groundAt(p);
    let roof: Building | null = null;
    for (const b of this.layout!.buildings) {
      const h = b.size / 2 + PLAYER_RADIUS;
      if (!b.builtFloors || Math.abs(p.x - b.x) > h || Math.abs(p.z - b.z) > h || this.roofTop(b) <= floor) continue;
      floor = this.roofTop(b);
      roof = b;
    }
    const land = landing(f, next, floor, this.cushions);
    if (!land) {
      t.fall = next;
      this.eye.set(next.x, next.y + EYE_HEIGHT, next.z);
      return;
    }
    this.tower = null;
    if (land === 'cushion') {
      // 落進樹叢：落在樹幹、花台旁邊可以走的地方
      this.burstLeaves(p, f.y, floor);
      const q = landingSpot(p, this.walkBoxes, this.walkArea!);
      this.eye.set(q.x, this.groundAt(q) + EYE_HEIGHT, q.z);
      this.dropSnackAt(q);
      return;
    }
    // 落在地上：推出擋人的方框（只有藍圖樓層的建築、路燈、樹幹、停著的車都不在空中擋人的方框裡）；
    // 落在高架路面上不推（2026-11-25 使用者回報從空中掉到高架上卡住：街上的橋墩、底下的建築方框會把人推出橋面外、高度卻還在橋面）
    const q = roof || this.onDeck(floor, p) ? p : landingSpot(p, this.walkBoxes, this.walkArea!);
    this.eye.set(q.x, floor + EYE_HEIGHT, q.z);
    if (land === 'dead') this.die('fall', { by: null, how: 'fall' });
    else if (roof) this.standOnRoof(roof, p);
  }

  // 提示有變才通知；門口只在走路（沒開車、沒死、沒在飛）時算
  private updateTowerHint() {
    const t = this.tower;
    const walking = this.mode === 'walk' && !this.driving && !this.aboard && !this.flight && this.dead === null && !!this.layout;
    this.nearTower = !t && walking ? towerAt(this.eye, this.layout!) : null;
    let hint: TowerHint = null;
    if (walking) {
      if (t?.phase === 'air') hint = { phase: t.fall.chute ? 'chute' : 'fall', floors: 0 };
      else if (t) hint = { phase: t.phase, floors: t.b.builtFloors };
      else if (this.nearTower) hint = { phase: 'door', floors: this.nearTower.builtFloors };
    }
    if (hint?.phase === this.towerHint?.phase && hint?.floors === this.towerHint?.floors) return;
    this.towerHint = hint;
    this.events.tower(hint);
  }

  cancelChoose() {
    if (this.mode === 'choose') this.setMode('orbit');
  }

  /**
   * 回到俯瞰：鏡頭飛回走進去之前的位置，落定才切回 orbit（飛行中按鈕維持「回到俯瞰」）。
   * 走進去的飛行還沒結束也可以按，直接從半路飛回去；重複按就從目前位置重新飛。
   */
  exitWalk() {
    stopTitanTheme();
    this.stopHopCrashCamera();
    if(this.hopRiding){this.events.hopNotice?.('Hop 乘車中，請抵達後按 E 下車。');return;}
    this.endRebuild(true);
    this.seaCombat?.stop();
    this.endSeaPilot(false);
    this.leaveGondola();
    this.endKaiju();
    this.dropOdm();
    this.dropOdmView();
    this.endNpc(); // 召喚的人回俯瞰，電腦怪獸收掉（shortcut）
    this.shove = null; // 被保鏢推到一半回俯瞰（S195）
    if (this.mode !== 'walk' || !this.orbitPose) return;
    const pose = this.orbitPose;
    if (this.driving) this.getOut();
    this.tumble = null;
    this.clearWanted();
    this.piloting = false; // 直升機沒人開：在空中的話會掉下去
    this.flying = false;
    this.boating = null;
    this.armyRide = null;
    this.riding = null;
    this.railWalk = null;
    this.leaveOffice(true); // OFFICE（S162）
    // 軍艦上的位置（S147，2026-11-17 使用者回報 Q 回俯瞰再進城又回到舵位、砲塔室）：掌舵、砲塔室、防空砲手一律退出
    this.interior = null;
    this.atHelm = false;
    this.helmFromRoom = false;
    this.aaGun = false;
    this.aaFiring = false;
    this.loadHold = 0;
    if (this.dead !== null) this.revive();
    this.stopAiming();
    this.tower = null;
    this.sync = null;
    this.rite = null;
    this.clearSnackFx();
    this.look.unlock();
    this.keys.clear();
    this.jumpY = this.jumpV = 0;
    if (this.hovered !== null) this.setHovered(null);
    for (const s of this.signs) {
      s.visible = true;
      s.position.y = SIGN_Y;
    }
    // 先換回俯瞰的霧與遠裁切面，飛高時城市才不會整片淡掉或被裁掉
    this.applyView(ORBIT_VIEW);
    const ahead = this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(5).add(this.camera.position);
    this.fly(pose.position, ahead, pose.target, ORBIT_VIEW.fov, () => {
      this.controls.target.copy(pose.target);
      this.controls.enabled = !this.pixelOn;
      this.controls.update();
      this.setMode('orbit');
    });
  }

  private enterWalk(point: Point) {
    if (!this.walkArea) return;
    this.resetLoot(false); // 每次進城都要重新拿（S160）
    // 點在軍艦上（S147，使用者要求出海時能選擇重生在軍艦上）：落在後甲板
    const ship = this.warshipDeckSpot(point);
    if (ship) return this.landOnWarship(ship);
    point = mountainLanding(this.leisure, point, this.gondola?.stops);
    this.tumble = null;
    const spot = landingSpot(point, this.walkBoxes, this.walkArea);
    this.orbitPose = { position: this.camera.position.clone(), target: this.controls.target.clone() };
    this.controls.enabled = false;
    this.setMode('walk');
    // 點在好市多車頂或車道上就落在那一層。groundAt(spot, 0) 會當成還在一樓，人會穿進賣場。
    const deck = costcoLandingY(this.suburbs?.costco ?? null, spot);
    const floor = deck === null ? this.groundAt(spot, 0) : deck;
    const eye = new THREE.Vector3(spot.x, floor + EYE_HEIGHT, spot.z); // 其他地方落在地面那層（S39：點到橫貫線底下的街道不會站到橋面上）
    // 面向城市中心；落在中心附近就面向北；落在郊區平台上就面向那座聖地（S38，使用者要求）
    const plaza = this.suburbs && plazaAt(this.suburbs, spot);
    const site = plaza ? siteCenter(plaza) : { x: 0, z: 0 };
    const toward = new THREE.Vector3(site.x - spot.x, 0, site.z - spot.z);
    if (toward.lengthSq() < 1) toward.set(0, 0, -1);
    const lookAt = eye.clone().add(toward.normalize());
    this.eye.copy(eye);
    this.jumpY = this.jumpV = 0;
    this.giveStarter();
    // 角色落地就面向前方（落地那格還沒走過 updateAvatar）
    this.avatar?.root.rotation.set(0, Math.atan2(toward.x, toward.z), 0);
    // 行走的霧很近，落地後才換，不然從高處往下飛時整座城市先淡成天空色
    this.fly(this.viewpoint(toward), this.controls.target.clone(), lookAt, walkFov(this.camera.aspect), () => {
      this.applyView(WALK_VIEW);
      this.settle();
    });
  }

  // 被建築占住就推到最近的可走位置（行走中重建、飛行中重建後落地）
  private settle() {
    if (!this.walkArea) return;
    // 車可能被瞬移推出建築，輪胎痕不能從舊位置連過來
    this.lastWheels = null;
    const pos = this.eye;
    const d = this.driving;
    const feet = pos.y - EYE_HEIGHT;
    const p = landingSpot({ x: pos.x, z: pos.z }, d ? grow(this.driveBoxes, carExtent(d.state.heading)) : this.costcoMoveBoxes(this.walkBoxes, feet, 0), this.walkArea);
    pos.x = p.x;
    pos.z = p.z;
    if (d) d.state = { ...d.state, x: p.x, z: p.z };
  }

  // 停著的車擋人：建築方框加上每台離開車流、沒人在開的車
  private updateWalkBoxes() {
    const tr = this.traffic?.state;
    const parked = tr ? tr.cars.filter((c) => c.free && c !== this.driving?.car && !this.onDeck(this.carLevelOf(c), c.free!)).map((c) => carBox(carPose(tr, c), PLAYER_RADIUS)) : []; // carPose：摩托車帶上比較小的車身
    // 停著的直升機（S35）也擋人
    const heli = this.parkedHeliBox(PLAYER_RADIUS);
    if (heli) parked.push(heli);
    const r = { x: PLAYER_RADIUS, z: PLAYER_RADIUS };
    const poolDoor = this.home && !this.homePoolDoorOpen ? grow([this.home.poolDoor], r) : [];
    this.walkBoxes = [...this.buildingBoxes, ...this.propBoxes, ...poolDoor, ...parked, ...grow(this.underWalls.surface, r), ...this.baseParkedBoxes(PLAYER_RADIUS), ...this.bouncerBoxes(PLAYER_RADIUS)];
    this.walkBoxesUnder = [...this.buildingBoxes, ...this.propBoxes, ...poolDoor, ...parked, ...grow(this.underWalls.under, r)];
    // 第三人稱鏡頭只被建築和停著的車拉近：路燈桿、樹幹這種細的東西也拉的話，走過去鏡頭會一直撞到背上（審查抓到）
    this.camBoxes = [...this.buildingBoxes, ...parked, ...(this.suburbs ? siteBoxes(this.suburbs, PLAYER_RADIUS, 'camera') : []), ...homeBoxes(this.home, PLAYER_RADIUS, 'camera', true), ...poolDoor, ...this.railways.flatMap(r => r.towers), ...(this.leisure?.cafe.walls ?? [])];
  }

  // F：開車時下車；走路時上最近的那台車（開著的、停著的都行），那台車離開車流
  private toggleCar() {
    if (this.driving && this.racing()) return; // 比賽中不能下車（S88-4）
    if (this.driving) return this.onSuburbRoad() ? undefined : this.getOut(true);
    this.stopAiming();
    const tr = this.traffic?.state;
    const cop = this.nearCruiser();
    if (tr && cop) return this.stealCruiser(tr, cop);
    const best = this.nearestCar();
    if (!tr || !best) return;
    if (!best.free) this.crime('carjack'); // 從車流搶車（停著的不算，S56）
    this.takeCar(tr, best, carPose(tr, best));
  }

  // 開走這台車、停在 p（F 上車；賽車中死掉在檢查點換一台也用）
  private takeCar(tr: Traffic, best: Car, p: { x: number; z: number; heading: number }) {
    // 從車流搶走的補一台同款的（路上車數不變）；搶停著的不補。每款車的 InstancedMesh 數量固定，所以車重畫
    // 不是主機時由主機移掉這台、補車
    this.summonRide = this.isSummoned(best);
    this.fallen.delete(best);
    if (!this.trafficHost) this.trafficEvents.push({ k: 'take', i: best.id! });
    else if (!best.free && addCar(tr, best.variant)) this.redrawCars();
    best.free = { ...p };
    this.slides.delete(best);
    this.wrecks.delete(best);
    this.tumble = null;
    this.driving = { car: best, state: { x: p.x, z: p.z, heading: p.heading, speed: 0, slip: 0 }, yaw: 0, pitch: 0, under: this.carIsUnder(best, p), lean: 0 };
    this.jumpY = this.jumpV = 0;
    this.lastWheels = null;
    this.eye.x = p.x;
    this.eye.z = p.z;
    if (this.hovered !== null) this.setHovered(null);
    this.updateWalkBoxes();
  }

  // 警察都下車了（或倒了）、沒被炸爛的警車，ENTER_RANGE 內而且比最近的一般車還近（2026-11-11 使用者要求：警察下車後警車開得走）
  private nearCruiser(): Cruiser | null {
    const tr = this.traffic?.state;
    const near = this.nearestCar();
    const nearDist = near && tr ? Math.hypot(carPose(tr, near).x - this.eye.x, carPose(tr, near).z - this.eye.z) : ENTER_RANGE;
    let best: Cruiser | null = null;
    let bestDist = nearDist;
    for (const c of this.police.cruisers) {
      if (c.burnt || this.police.cops.some((p) => p.car === c.id && p.state === 'aboard')) continue;
      const dist = Math.hypot(c.state.x - this.eye.x, c.state.z - this.eye.z);
      if (dist < bestDist) [best, bestDist] = [c, dist];
    }
    return best;
  }

  // 開走警車：從追捕名單拿掉、變成一台自己開的車流警車；下了車的警察留著徒步追（車不見了 copThink 當成車爛了）。
  // 不是主機時用負的編號（不跟主機的撞號），主機找不到那台、take 事件不理；下車照一般停車事件請主機停一台
  private stealCruiser(tr: Traffic, c: Cruiser) {
    const P = this.police;
    P.cruisers = P.cruisers.filter((x) => x !== c);
    P.gone.delete(c.id);
    P.goals.delete(c.id);
    this.dropCruiserView(c.id);
    const pose = { x: c.state.x, z: c.state.z, heading: c.state.heading };
    const car: Car = { id: this.trafficHost ? tr.nextId++ : -1 - P.nextId++, lane: 0, s: 0, turn: null, variant: POLICE_VARIANT, free: pose };
    tr.cars.push(car);
    this.redrawCars();
    this.crime('carjack');
    this.takeCar(tr, car, pose);
  }

  // 離人最近、ENTER_RANGE 內的車（開著的、停著的都算）
  private nearestCar(): Car | null {
    const tr = this.traffic?.state;
    if (!tr) return null;
    let best: Car | null = null;
    let bestDist = ENTER_RANGE;
    for (const c of tr.cars) {
      if (c.burnt) continue; // 轟爆的車不能開
      if (isChair(c.variant) !== this.inOfficeRoom) continue; // 辦公椅只在 OFFICE 房間裡（S163；房間在地圖底下，水平位置可能跟地面上的東西重疊）
      const p = carPose(tr, c);
      const dist = Math.hypot(p.x - this.eye.x, p.z - this.eye.z);
      if (dist < bestDist) [best, bestDist] = [c, dist];
    }
    return best;
  }

  // 上下車提示：有變才發事件（每格都會算）
  private updateCarHint() {
    if(this.hopHint()){if(this.carHint!=='hop'){this.carHint='hop';this.events.car('hop');}return;}
    const cable = this.gondolaHint();
    if (cable) { if (cable !== this.carHint) { this.carHint = cable; this.events.car(cable); } return; }
    let hint: CarHint = null;
    if (this.mode === 'walk' && !this.flight && !this.paused) {
      const cleaning = this.cleanHint();
      const rw = this.railWalk;
      const t = rw?.kind === 'train' ? trainsAt(this.activeRail!, this.railClock())[rw.k] : null;
      hint = this.seaPilot ? 'sea-monster' : this.atHelm ? 'warship-steer' : this.aaGun ? 'aa-gun' : this.seaCombat?.active ? 'gunnery' : !this.warship && this.seaCombat?.near(this.eye, this.feet()) ? 'cannon' : this.interior ? this.roomHint() : this.atDoor('helm') ? 'warship-helm' : this.atDoor('turret') ? 'warship-load' : this.atDoor('aa') ? 'warship-aa' : this.armyRide ? (this.armyRide.kind === 'jet' ? 'army-fly' : 'army-drive') : rw ? (rw.kind === 'station' ? (this.openTrainAt(rw.st) !== null ? 'board' : this.activeRail?.stations[rw.st]?.transfer ? 'transfer' : 'platform') : t && doorsOpen(t) > 0 ? 'train-stop' : null) : this.boating ? 'boating' : this.nearBoat() ? 'boat' : this.flying ? 'flying' : this.nearPlane() ? 'plane' : this.piloting ? 'pilot' : this.riding ? (this.riding.kind === 'car' ? 'carride' : 'ride') : this.nearHeli() || this.nearPeerHeli() ? 'heli' : this.nearPeerPlane() ? 'plane' : this.sweeping ? null : this.nearSpringBoard() ? 'spring-board' : (this.inOfficeRoom && !this.driving && atOfficeExit(this.eye) && !this.lying() ? 'office-exit' : this.inOfficeRoom && !this.driving && atClubSwitch(this.eye) ? 'office-screen' : this.inOfficeRoom && !this.driving && atBar(this.eye) && this.blackoutAt === null ? 'office-bar' : !this.inOfficeRoom && atOfficeDoor(this.officeAt, this.eye) ? 'office-door' : null) ?? this.costcoOrHomeHint() ?? (this.nearCityHall() ? 'civic' : null) ?? (this.nearLab() ? 'lab' : null) ?? (this.leisureHere()?.kind === 'gossip' ? 'gossip' : null) ?? (cleaning ? cleaning : this.lying() ? 'lying' : this.loungerHere() ? (this.loungerHere()!.kind === 'lie' ? 'lounge' : this.inOfficeRoom ? 'office-seat' : 'cafe-seat') : this.riteSpot() ? `rite-${this.riteSpot()!.id}` : this.nearTemple() ? 'temple' : this.tower ? null : this.driving ? (isChair(this.driving.car.variant) ? 'chair' : 'drive') : this.nearPeerCar() || this.nearestCar() || this.nearCruiser() || this.nearArmyUnit() ? 'enter' : this.nearStation() ? 'station' : null);
    }
    if (hint === this.carHint) return;
    this.carHint = hint;
    this.events.car(hint);
  }

  // 自己坐在摩托車上（S43：騎士或後座）：角色看得到、照傾斜擺、換坐姿動作
  private seatAvatar(s: { x: number; z: number; heading: number }, y: number, tilt: number, pose: 'ride' | 'pillion' | 'idle', back: number, dt: number, seatY = SEAT_Y) {
    const a = this.avatar;
    if (!a) return;
    a.root.visible = true;
    placeSeated(a, s, y, tilt, back, seatY);
    setPose(a, pose);
    a.mixer.update(dt);
  }

  // 停一台摩托車（S43）或腳踏車（S158，spot.v）：跟搶走、下車停的車一樣是 free 的車，之後照汽車那套被騎、被撞、同步
  private parkBike(spot: BikeSpot) {
    const tr = this.traffic!.state;
    tr.cars.push({ id: tr.nextId++, lane: 0, s: 0, turn: null, variant: spot.v ?? MOTO_VARIANT, free: { x: spot.x, z: spot.z, heading: spot.heading }, ...(spot.level !== undefined ? { level: spot.level } : {}) });
  }

  // 越野賽道入口（S88）與海邊租車站（S158）的停車位：郊區算好才有
  private suburbBikeSpots(s: Suburbs | null): BikeSpot[] {
    // OFFICE 的辦公椅（S163）：房間在地圖底下固定位置，不看佈局
    const chairs = OFFICE.chairs.map((c) => ({ ...fromOffice(c), heading: c.heading, v: CHAIR_VARIANT, level: ROOM_Y }));
    if (!s) return chairs;
    return [...chairs, ...s.tracks.flatMap((t) => t.slots.slice(TRACK_CARS)), ...(s.bikeway?.stations.flatMap((st) => st.slots.map((p, i) => ({ ...p, v: i < STATION_BIKES ? BICYCLE_VARIANT : SCOOTER_VARIANT }))) ?? [])];
  }

  // 越野賽道入口停車場（S88）的機車：addCars 放車時郊區可能還沒算好（setLayout 先放車），這裡補進摩托車停車點、空著的各停一台
  private parkTrackBikes(s: Suburbs) {
    const b = this.bikes;
    if (!b || !this.traffic) return; // 車的模型還沒載好：之後 addCars 建停車點時郊區已經在了
    const extra = this.suburbBikeSpots(s).filter((sp) => !b.spots.some((q) => Math.hypot(q.x - sp.x, q.z - sp.z) < 0.1));
    b.spots.push(...extra);
    const park = extra.filter((sp) => !this.bikeAt(sp));
    for (const sp of park) this.parkBike(sp);
    if (park.length) this.redrawCars();
  }

  // 停車點上有沒有那種車（沒燒黑的）；腳踏車車位只隔 0.5，照 0.3 算
  private bikeAt(spot: BikeSpot) {
    const v = spot.v ?? MOTO_VARIANT;
    const r = isPedaled(v) ? 0.3 : 1;
    return !!this.traffic?.state.cars.some((c) => c.variant === v && c.free && !c.burnt && Math.hypot(c.free.x - spot.x, c.free.z - spot.z) < r);
  }

  // 主機補車（S43）：停車點空著 BIKE_RESPAWN 秒就補一台；整座城的摩托車已經是停車點兩倍（被騎去別的地方停）就不補
  private refillBikes(dt: number) {
    const b = this.bikes;
    const tr = this.traffic?.state;
    if (!b || !tr) return;
    // 摩托車、腳踏車各算各的：那種車整座城已經是它停車點的兩倍就不補
    const kinds = [MOTO_VARIANT, BICYCLE_VARIANT, SCOOTER_VARIANT, CHAIR_VARIANT];
    const total = kinds.map((v) => tr.cars.filter((c) => c.variant === v && !c.burnt).length);
    const room = kinds.map((v) => b.spots.filter((sp) => (sp.v ?? MOTO_VARIANT) === v).length * 2);
    const kindOf = (spot: BikeSpot) => Math.max(0, kinds.indexOf(spot.v ?? MOTO_VARIANT));
    let added = false;
    // 停車點上有車（任何車、殘骸）或有人站著就先不補，等他走開（不然生在人、車身上）；腳踏車車位只隔 0.5，照 0.3 算
    const near = (p: Point, spot: BikeSpot) => Math.hypot(p.x - spot.x, p.z - spot.z) < (isPedaled(spot.v) ? 0.3 : 1);
    const busy = (spot: BikeSpot) => tr.cars.some((c) => c.free && near(c.free, spot)) || near(this.eye, spot) || [...this.peers.values()].some((p) => near(p.shown, spot));
    b.spots.forEach((spot, i) => {
      const k = kindOf(spot);
      b.empty[i] = this.bikeAt(spot) ? 0 : (b.empty[i] ?? 0) + dt;
      if (b.empty[i]! < BIKE_RESPAWN || total[k]! >= room[k]! || busy(spot)) return;
      b.empty[i] = 0;
      this.parkBike(spot);
      total[k]!++;
      added = true;
    });
    if (added) this.redrawCars();
  }

  // 別人開的車畫出來的位置（碰撞、射擊用）：摩托車帶上車身大小
  private peerCarPose(p: Peer): Pose {
    return isMotorcycle(p.state.variant) ? { ...p.shown, body: handlingOf(p.state.variant).body } : p.shown;
  }

  // 某條連線（可能是自己）正在開哪一款車；沒在開回 null
  private vehicleOf(id: number | null | undefined) {
    if (id === null || id === undefined) return null;
    if (id === this.connId) return this.driving?.car.variant ?? null;
    const p = this.peers.get(id);
    return p?.state.mode === 'drive' ? p.state.variant : null;
  }

  // 某條連線（可能是自己）正在騎的摩托車：位置、路面高度、傾斜；不是摩托車回 null
  private bikeOf(id: number | null | undefined): { pose: Pose; y: number; lean: number } | null {
    if (!isMotorcycle(this.vehicleOf(id))) return null;
    if (id === this.connId) {
      const d = this.driving!;
      return { pose: d.state, y: this.feet(), lean: d.lean };
    }
    const p = this.peers.get(id!)!;
    return { pose: p.shown, y: p.lift, lean: p.car?.lean ?? 0 };
  }

  // 下車：車停在原地（擋人、不擋車流），人站到車的左側，被擋住就推出去
  /**
   * 下車；bail 是自己按 F 跳車（S55）：照車速扣血、往前滾，夠快就摔死。coast：車子帶著速度往前滑（沒人開，慢慢停）；
   * 在車裡被炸的殘骸、機車撞牆把人甩出去時車留在原地（coast false，停車事件也不帶速度，不然主機那邊照樣滑）。
   */
  /** 我的車（S131）：C 叫車用哪一款（`myVehicle.ts` 的名稱，CityView 照 localStorage 給）。 */
  setMyVehicle(name: string) {
    const v = VEHICLES.indexOf(name);
    if (v >= 0 && v !== POLICE_VARIANT) this.myVehicle = v;
  }

  // 叫自己的車（S131）：走在地面那層（不在載具、頂樓、高架、地下道、聖地、變身中）時，停一台在身旁；
  // 同時只留一台：上一台還停在叫出來（或你開過後停下）的地方就收掉。停車沿用下車的 park 事件、收車沿用 take
  // 叫車輪盤（S144）：叫不到的地方不開，直接說為什麼；開著時鏡頭不轉、滑鼠移動是選格子（同武器選盤）
  private openSummonWheel() {
    if (this.summonWheel || this.wheel || this.pingWheel) return;
    if (this.summonBlocked()) return this.events.summon?.('blocked');
    this.cancelGrenade();
    this.firing = false;
    this.summonWheel = { dx: 0, dy: 0 };
    this.look.enabled = false;
    this.events.summonWheel?.(true, null);
  }

  // 放開 C：指到哪格叫那台；沒拖（在中間）照舊叫手機「我的車」選的那台（S131）
  private closeSummonWheel(choose: boolean) {
    const sw = this.summonWheel;
    if (!sw) return;
    this.summonWheel = null;
    if (!this.wheel && !this.pingWheel) this.look.enabled = true;
    this.events.summonWheel?.(false, null);
    if (!choose) return;
    const kind = summonSlot(sw.dx, sw.dy);
    if (!kind) return this.summonCar(this.myVehicle);
    if (kind === 'car' || kind === 'supercar') return this.summonCar(VEHICLES.indexOf(kind === 'car' ? randomCar() : 'supercar'));
    this.summonSpecial(kind);
  }

  // 叫得到車的地方：走在地面那層（不在載具、頂樓、高架、地下道、聖地、變身中）
  private summonBlocked() {
    return !this.traffic?.state || !this.walkArea || !this.canFight() || !!this.tower || this.aboard || this.walkUnder || this.onDeck(this.feet(), this.eye);
  }

  // 身旁的空位：右邊、左邊、前面、後面依序找（離人照車身大小拉開），被推開太遠、碰到車流的車就換下一個；車頭朝人面對的方向
  private summonSpot(body: { len: number; w: number }, skip?: Car): Point | null {
    const tr = this.traffic!.state;
    const h = this.avatar?.root.rotation.y ?? 0;
    const fx = Math.sin(h), fz = Math.cos(h);
    const others = tr.cars.filter((c) => c !== skip).map((c) => carPose(tr, c));
    const sideGap = SUMMON_SIDE - CAR_HALF_W + body.w;
    const aheadGap = SUMMON_AHEAD - CAR_HALF_LEN + body.len;
    for (const [side, ahead] of [[-1, 0], [1, 0], [0, 1], [0, -1]] as const) {
      const want = { x: this.eye.x + fz * side * sideGap + fx * ahead * aheadGap, z: this.eye.z - fx * side * sideGap + fz * ahead * aheadGap };
      let p = this.keep(want, body.w, false, 0);
      p = landingSpot(p, grow(this.driveBoxes, carExtent(h, body)), this.walkArea!);
      if (Math.hypot(p.x - want.x, p.z - want.z) > SUMMON_SLACK) continue;
      if (others.some((o) => touchesCar(p, o, body.len + CAR_HALF_LEN))) continue;
      return p;
    }
    return null;
  }

  // 叫特殊載具（S144）：直升機、飛機、坦克、戰鬥機都只有固定那幾台，叫來放到身旁就直接坐上去——
  // 直升機不是主機的話停著會被主機的位置（hl）拉回停機坪，所以不停著等你按 F；坦克、戰鬥機借基地停著的那台，下車照舊開回基地
  private summonSpecial(kind: Exclude<SummonKind, 'car' | 'supercar'>) {
    const now = performance.now() / 1000;
    if (this.summonBlocked()) return this.events.summon?.('blocked');
    const left = this.summonAt + SUMMON_COOLDOWN - now;
    if (left > 0) return this.events.summon?.('wait', Math.ceil(left));
    const h = this.avatar?.root.rotation.y ?? 0;
    const at = (body: { len: number; w: number }) => {
      const p = this.summonSpot(body);
      if (p) this.summonAt = now;
      else this.events.summon?.('full');
      return p;
    };
    if (kind === 'heli') {
      const hl = this.heli;
      if (!hl || hl.wreck !== null) return this.events.summon?.('none');
      if (this.peerPilot() || [...this.peers.values()].some((p) => p.state.mode === 'ride')) return this.events.summon?.('busy');
      const p = at(SUMMON_BODY.heli);
      if (!p) return;
      hl.state = { x: p.x, y: this.groundAt(p, 0), z: p.z, heading: h, vx: 0, vz: 0, vy: 0, spin: 0, roll: 0 };
      hl.parked = false;
      this.boardHeli();
    } else if (kind === 'plane') {
      const pl = this.plane;
      if (!pl || pl.wreck !== null) return this.events.summon?.('none');
      if (this.peerPlane()) return this.events.summon?.('busy');
      const p = at(SUMMON_BODY.plane);
      if (!p) return;
      pl.state = { x: p.x, y: this.groundAt(p, 0), z: p.z, heading: h, pitch: 0, roll: 0, speed: 0 };
      pl.idle = 0;
      this.boardPlane();
    } else {
      // 有人變身時基地的車變成出動的軍隊（S128），不能借
      if (!this.suburbs?.base || this.anyKaiju()) return this.events.summon?.('none');
      const i = this.baseSlots().findIndex((st, k) => st.kind === kind && !this.baseSlotTaken(k));
      if (i < 0) return this.events.summon?.('busy');
      const p = at(SUMMON_BODY[kind]);
      if (!p) return;
      this.boardArmy({ owner: BASE_OWNER, u: { id: BASE_RIDE + i, kind, x: p.x, y: 0, z: p.z, heading: h, dead: false, driver: null, parked: true } });
    }
    this.updateWalkBoxes();
    this.events.summon?.('ride');
  }

  private summonCar(v: number) {
    const tr = this.traffic?.state;
    const now = performance.now() / 1000;
    if (!tr || this.summonBlocked()) return this.events.summon?.('blocked');
    const left = this.summonAt + SUMMON_COOLDOWN - now;
    if (left > 0) return this.events.summon?.('wait', Math.ceil(left));
    const body = handlingOf(v).body;
    const h = this.avatar?.root.rotation.y ?? 0;
    const old = tr.cars.find((c) => this.isSummoned(c));
    const p = this.summonSpot(body, old);
    if (p) {
      if (old) this.dropSummoned(tr, old);
      this.summonAt = now;
      if (this.trafficHost) {
        const id = tr.nextId++;
        tr.cars.push({ id, lane: 0, s: 0, turn: null, variant: v, free: { x: p.x, z: p.z, heading: h } });
        this.summoned = { id, x: p.x, z: p.z, v, floor: id, sentAt: now, announce: false };
        this.redrawCars();
        this.updateWalkBoxes();
        return this.events.summon?.('ok');
      }
      // 不是主機：等主機停好（resolveSummon）才說叫到了；主機停車滿了不收的話 2 秒後提示、冷卻重設
      this.trafficEvents.push({ k: 'park', x: p.x, z: p.z, h, v });
      this.summoned = { id: null, x: p.x, z: p.z, v, floor: tr.nextId, sentAt: now, announce: true };
      this.updateWalkBoxes();
      return;
    }
    this.events.summon?.('full');
  }

  // 自己叫出來的那台（照編號認，被撞開滑走也算；別人開走後主機會換新編號，就不是了）、沒燒黑、沒人在開
  private isSummoned(c: Car) {
    const s = this.summoned;
    return !!s && s.id !== null && c.id === s.id && !!c.free && !c.burnt && c !== this.driving?.car;
  }

  // 不是主機（S131）：收到車流包時認出主機替自己停的那台——同款、編號不小於送出時的 nextId、在送出的位置附近
  private resolveSummon(tr: Traffic) {
    const s = this.summoned;
    if (!s || s.id !== null) return;
    const c = tr.cars.find((k) => k.free && !k.burnt && k.variant === s.v && k.id !== undefined && k.id >= s.floor && Math.hypot(k.free.x - s.x, k.free.z - s.z) < SUMMON_MATCH);
    if (c) {
      s.id = c.id!;
      if (s.announce) this.events.summon?.('ok');
    } else if (performance.now() / 1000 - s.sentAt > SUMMON_LOST) {
      if (s.announce) {
        this.summonAt = -Infinity;
        this.events.summon?.('lost');
      }
      this.summoned = null;
    }
  }

  private dropSummoned(tr: Traffic, c: Car) {
    if (!this.trafficHost && c.id !== undefined) this.trafficEvents.push({ k: 'take', i: c.id });
    tr.cars.splice(tr.cars.indexOf(c), 1);
    this.slides.delete(c);
    this.wrecks.delete(c);
    this.redrawCars();
  }

  private getOut(bail = false, coast = true) {
    const d = this.driving!;
    this.driving = null;
    // 開的是自己叫出來的車（S131）：停下的地方就是它的新位置，下次叫車照這裡收
    // 主機：同一台車留在原地、編號不變；不是主機：主機會停一台新編號的，照叫車一樣等它
    if (this.summonRide) {
      const now = performance.now() / 1000;
      const floor = this.traffic?.state.nextId ?? 0;
      this.summoned = { id: this.trafficHost ? d.car.id ?? null : null, x: d.state.x, z: d.state.z, v: d.car.variant, floor, sentAt: now, announce: false };
    }
    this.summonRide = false;
    this.cancelGrenade(); // 上下車都取消蓄力（上車在 toggleCar 的 stopAiming，S96）
    const fx = Math.sin(d.state.heading);
    const fz = Math.cos(d.state.heading);
    const vel = { vx: fx * d.state.speed + fz * d.state.slip, vz: fz * d.state.speed - fx * d.state.slip };
    const moving = coast && !this.inOfficeRoom && Math.hypot(vel.vx, vel.vz) > 0.3; // OFFICE 的辦公椅不滑（滑行照城市的方框與範圍算）
    if (this.myLights) this.myLights.visible = false;
    this.updateWalkBoxes();
    const h = d.state.heading;
    // 不是主機：主機在這裡停一台（新編號），你這台等下一包車流換掉
    const level = this.feet();
    d.car.level = level || undefined; // 停在哪一層（S39：高架、橫貫線底下還有路）
    if (!this.trafficHost) this.trafficEvents.push({ k: 'park', x: d.state.x, z: d.state.z, h, v: d.car.variant, ...(d.car.flats ? { ft: d.car.flats } : {}), ...(d.car.burnt ? { b: 1 as const } : {}), ...(level ? { y: level } : {}), ...(moving ? { vx: Math.round(vel.vx * 100) / 100, vz: Math.round(vel.vz * 100) / 100 } : {}) });
    // 沒人開的車往前滑（S55）：不是主機的話自己這台先滑，等主機那台（帶著同樣的速度）換掉
    if (moving) this.slides.set(d.car, { ...vel, spin: 0, roll: 1 });
    // 車頭朝 (sin h, cos h)，左邊是 (cos h, −sin h)；在高架上下車的話推回同一層的路面（不然站到橋面外會掉下去），在郊區稜堡就留在稜堡裡
    const out = { x: d.state.x + Math.cos(h) * EXIT_SIDE, z: d.state.z - Math.sin(h) * EXIT_SIDE };
    this.walkUnder = d.under; // 在地下道裡下車就站在下層（2026-11-04 起人走得進去）
    const exitBoxes = this.costcoMoveBoxes(d.under ? this.walkBoxesUnder : this.walkBoxes, level, PLAYER_RADIUS);
    let p = this.walkArea ? landingSpot(out, exitBoxes, this.walkArea) : out;
    if (this.highway) p = this.keep(p, PLAYER_RADIUS, true, level);
    if (this.inOfficeRoom) {
      // OFFICE 裡（S163）：站在辦公椅旁、推出家具，夾在房間裡（城市的走路範圍不含地圖底下）
      const ow = officeWalk(PLAYER_RADIUS);
      p = landingSpot(out, ow.boxes, ow.bounds);
      this.eye.y = ROOM_Y + EYE_HEIGHT;
    }
    this.eye.x = p.x;
    this.eye.z = p.z;
    if (costcoDeckY(this.suburbs?.costco ?? null, p, level) !== null) this.eye.y = this.groundAt(p, level) + EYE_HEIGHT;
    this.avatar?.root.rotation.set(0, h, 0);
    this.tumble = null;
    if (bail) this.bail(vel);
  }

  // 從開著的車上跳下來（S55）：照車速判生死、扣血、往前滾
  private bail(vel: { vx: number; vz: number }) {
    const kmh = Math.hypot(vel.vx, vel.vz) * KMH;
    if (kmh >= BAIL_KILL_KMH) {
      this.hp = 0;
      this.events.hp(0, true);
      return this.die('fall', { by: null, how: 'fall' });
    }
    if (kmh > BAIL_SAFE_KMH) {
      this.hp = Math.max(1, this.hp - Math.round(MAX_HP * BAIL_MAX_DAMAGE * ((kmh - BAIL_SAFE_KMH) / (BAIL_KILL_KMH - BAIL_SAFE_KMH))));
      this.hurtAt = performance.now() / 1000;
      this.events.hp(this.hp, true);
      this.shake = Math.max(this.shake, Math.min(SHAKE * 2, kmh * 0.0006));
    }
    if (kmh > 3) this.tumble = { vx: vel.vx * TUMBLE_KEEP, vz: vel.vz * TUMBLE_KEEP };
  }

  // 每格開車：W／S 油門與煞車倒車、A／D 轉向、空白鍵手煞車；鏡頭在車後上方跟著車頭轉（側滑時往行進方向偏），被建築擋住就拉近
  // 車子走一小步的物理（自己開的車、追人的警車共用，2026-11-11 使用者要求警車跟我們同一套）：
  // 擋車的方框（高架上不吃底下的、地下道分層）、車頭方向的坡度、推回能開的路面（scrape）、郊外地面限速
  // open：這格不擋的方框（S128：軍隊的車撞得開基地大門柵欄，一般車照擋）
  private carStep(before: DriveState, input: DriveInput, dt: number, level: number, under: boolean, poses: Pose[], handling: Handling, open?: Box) {
    // 地下道（S35）：上層擋洞口、下層擋路口下面兩側
    // 在高架、匝道上（腳下是架高的路面，同 keep 的 raised）底下的建築、路燈、橋墩都不擋（邊緣由 keepOnRoad 管；
    // 只看 onDeck 的話匝道爬到 DECK_LEVEL 前會被自己底下的橋墩擋住，2026-11-03 使用者回報交流道上不去）
    const rawBoxes = this.onDeck(level, before) || (level > RAISED && this.highway && highwayHeight(this.highway, before, level) != null) ? [] : this.unders.length ? [...this.driveBoxes, ...(under ? this.underWalls.under : this.underWalls.surface)] : this.driveBoxes;
    const boxes = this.costcoMoveBoxes(rawBoxes, level, 0);
    // 車頭方向的坡度（S125：爬山要變慢、下坡變快），照腳下這層的路面前後各量 GRADE_PROBE
    const fx = Math.sin(before.heading);
    const fz = Math.cos(before.heading);
    const ahead = this.groundAt({ x: before.x + fx * GRADE_PROBE, z: before.z + fz * GRADE_PROBE }, level);
    const behind = this.groundAt({ x: before.x - fx * GRADE_PROBE, z: before.z - fz * GRADE_PROBE }, level);
    // 只有軍隊的車（帶 open）開得進基地：停著的載具只對它們擋，一般車、警車每小步不用多算（審查抓到）
    const solid = open ? [...boxes.filter((b) => b.minX !== open.minX || b.maxX !== open.maxX || b.minZ !== open.minZ || b.maxZ !== open.maxZ), ...this.baseParkedBoxes(0)] : boxes;
    const ground = this.paved(before, level) ? null : this.wheelGround(before);
    const offroad = !!ground && ground !== 'gravel'; // 草坡、森林、沙地算（S143）；石子路、柏油不算
    const { hit, impact, ...state } = drive(before, { ...input, grade: (ahead - behind) / (2 * GRADE_PROBE), offroad }, dt, solid, this.walkArea!, poses, handling);
    // 高架（S35）、郊區公路（S38）：開出能開的地方就推回路面，車頭順著護欄轉、只扣掉撞進去的速度（scrape）
    if (this.highway || this.suburbs) Object.assign(state, scrape(state, this.keep(state, handling.body.w, false, level, before)));
    const cap = this.suburbs?.plazas.some((z) => pyramidSandAt(z, state)) ? 3 : this.suburbs && !this.paved(state, level) && GROUND_FX[this.wheelGround(state) ?? 'gravel'].speed;
    if (cap && Math.abs(state.speed) > cap) state.speed = Math.sign(state.speed) * Math.max(cap, Math.abs(state.speed) - GRASS_DRAG * dt);
    // 腳踏車（S158）在草地、沙灘上踩不快（機動車的地面限速都比它的極速高）；自行車道、柏油不限
    const rough = handling === BICYCLE ? BICYCLE_ROUGH : handling === SCOOTER ? SCOOTER_ROUGH : null;
    if (rough && ground && Math.abs(state.speed) > rough) state.speed = Math.sign(state.speed) * Math.max(rough, Math.abs(state.speed) - GRASS_DRAG * dt);
    return { hit, impact, state };
  }

  private driveCar(dt: number) {
    if (this.inOfficeRoom) return this.driveChair(dt);
    const d = this.driving!;
    const tr = this.traffic!.state;
    let throttle = 0;
    let steer = 0;
    for (const k of this.keys) {
      const m = MOVE_KEYS[k];
      if (!m) continue;
      throttle += m[0];
      steer -= m[1]; // MOVE_KEYS 往左是 −1，drive 往左是 +1
    }
    const deckLevel = this.feet();
    const handling = handlingOf(d.car.variant);
    const moto = isMotorcycle(d.car.variant);
    const startHeading = d.state.heading;
    const startCurb = this.onDistrict(d.state);
    const others = tr.cars.filter((c) => c !== d.car && this.sameLevel(this.carLevelOf(c), deckLevel)); // 高架上下的車撞不到（S39）
    // 在空中（S50 沙丘飛起來）：輪子沒著地，油門、方向盤都沒作用
    const flying = !!d.air?.air;
    // 比賽倒數中（S88-4）：停在起跑格不能動
    const hold = !!this.race && performance.now() < this.race.goAt;
    if (hold) d.state = { ...d.state, speed: 0, slip: 0 };
    const input = { throttle: flying || hold ? 0 : throttle, steer: flying || hold ? 0 : steer, handbrake: hold || (!flying && this.keys.has('Space')), flats: d.car.flats, t: performance.now() / 1000, air: flying && !hold };
    // 別人的車排在車流後面：撞到只會停，不會撞開（位置由他自己的分頁決定）。
    // 走路的別人不擋你（S33：人不能卡住車子），撞死與否由他自己的分頁判定
    // 警車（S56）也擋你（只停、不撞開；它撞你另外由 updatePolice 處理）
    const poses = [...others.map((c) => carPose(tr, c)), ...this.peerPoses('drive', deckLevel), ...(this.sameLevel(deckLevel, 0) ? [...this.police.cruisers.map((c) => c.state), ...this.peerCruisers()] : [])];
    // 停在地上的直升機（S35）當成一台停著的車擋你（只停、不撞開）
    const hs = this.heli?.parked && this.heli.state;
    if (hs && hs.y - this.groundAt(hs) < 0.1 && !this.onDeck(deckLevel, d.state)) poses.push({ x: hs.x - Math.sin(hs.heading) * HELI_BOX_BACK, z: hs.z - Math.cos(hs.heading) * HELI_BOX_BACK, heading: hs.heading });
    // 切成小步跑：低 FPS（dt 到 0.1）時手煞車打橫一格就轉過頭，speed 正負跳、車頭和鏡頭每格來回抖
    const steps = Math.ceil(dt / DRIVE_STEP);
    let level = this.feet(); // 每一小步後跟著路面更新：一格開好幾步爬坡時，同一層的判斷才不會落後
    let bump = 0; // 這格最大的撞擊力道（S55）
    const hitFrom = d.state;
    for (let i = 0; i < steps; i++) {
      const before = d.state;
      const { hit, impact, state } = this.carStep(before, input, dt / steps, level, !!d.under, poses, handling);
      bump = Math.max(bump, impact);
      d.state = state;
      if (this.highway) level = this.groundAt(state, level);
      // 開進坑道就是下層，在路口那格維持原本的層，離開就回地面
      if (inTrench(this.unders, state)) d.under = true;
      else if (!inUnderNode(this.unders, state)) d.under = false;
      if (hit === null) continue;
      if (hit < others.length && (before.speed || before.slip)) {
        // 撞車的力道看相對速度（S55 審查：用自己的全速的話，追撞差不多快的車也算重撞）：停著的是全速、同向的是差速
        const o = others[hit]!;
        const sl = this.slides.get(o);
        const ov = sl ? { x: sl.vx, z: sl.vz } : !o.free && o.v ? { x: Math.sin(carPose(tr, o).heading) * o.v, z: Math.cos(carPose(tr, o).heading) * o.v } : { x: 0, z: 0 };
        const fx = Math.sin(before.heading);
        const fz = Math.cos(before.heading);
        bump = Math.max(bump, Math.hypot(fx * before.speed + fz * before.slip - ov.x, fz * before.speed - fx * before.slip - ov.z));
        this.knockCar(o, before);
      }
      break;
    }
    d.car.free = { x: d.state.x, z: d.state.z, heading: d.state.heading };
    this.runOverCops(); // 撞倒下了車的警察（S56-2）
    if (isPedaled(d.car.variant) && this.pedalCrash(d)) return; // 腳踏車、滑板車撞到人（S158）：人被推開、自己摔車
    // 撞擊（S55）：鏡頭照力道震；機車撞得夠重把人甩出去（照撞上去的速度跳車，車倒在原地）
    if (bump > 0.5) this.shake = Math.max(this.shake, Math.min(SHAKE * 2, bump * CRASH_SHAKE));
    if (moto && bump * KMH >= MOTO_THROW_KMH) {
      const v = Math.hypot(hitFrom.speed, hitFrom.slip) || bump;
      const sgn = Math.sign(hitFrom.speed) || 1;
      d.state = { ...d.state, speed: sgn * Math.max(v, bump), slip: 0 };
      this.getOut(true, false); // 機車留在撞到的地方
      return;
    }
    const pos = this.eye;
    pos.x = d.state.x;
    pos.z = d.state.z;
    const feet = this.feet();
    let surf = inUnderNode(this.unders, pos) ? this.roadY(pos, d.under, feet) : this.groundAt(pos, feet);
    // 郊區（不在高架、地下道）：車可以離開路面（S50，沙丘頂飛起來），落地照往下的速度震鏡頭
    if (this.suburbs && !d.under && !(this.highway && highwayHeight(this.highway, pos, feet) !== null)) {
      const curb = this.onDistrict(pos);
      const r = stepAir(d.air ?? null, surf, dt, curb === startCurb ? 0 : curb ? PLATE_TOP : -PLATE_TOP);
      d.air = r.air;
      surf = r.air.y;
      if (r.landed > LAND_SHAKE_MIN) this.shake = Math.max(this.shake, Math.min(SHAKE * 2, r.landed * LAND_SHAKE));
    } else d.air = undefined;
    pos.y = surf + EYE_HEIGHT;
    this.myLights ??= this.makeHeadlights();
    const pedaled = isPedaled(d.car.variant); // 腳踏車、滑板車（S158）沒有大燈，H 是車鈴
    this.placeHeadlights(this.myLights, !pedaled && this.lightsOn(), pos.x, pos.y - EYE_HEIGHT, pos.z, d.state.heading, moto);
    if (moto && dt > 0) {
      // 騎士跟著車傾；滑板車站著（腳在板上）、一腳往後踢，腳踏車踩踏板
      d.lean = followLean(d.lean, startHeading, d.state.heading, d.state.speed, dt);
      const scooter = isScooter(d.car.variant);
      this.seatAvatar(d.state, pos.y - EYE_HEIGHT, d.lean, scooter ? 'idle' : 'ride', 0, dt, scooter ? SCOOTER_DECK : SEAT_Y);
      if (this.avatar && isBicycle(d.car.variant)) pedal(this.avatar.root, d.state.speed, dt);
      if (this.avatar && scooter) kick(this.avatar.root, d.state.speed, SCOOTER.top);
    }
    const f = new THREE.Vector3(Math.sin(d.state.heading), 0, Math.cos(d.state.heading));
    const left = new THREE.Vector3(f.z, 0, -f.x);
    this.addSkids(f, left);
    const ground = this.suburbs && !this.paved(d.state, this.feet()) && this.wheelGround(d.state);
    if (this.suburbs?.plazas.some((z) => pyramidSandAt(z, d.state))) this.splashMud(dt, f, left, GROUND_FX.desert);
    else if (ground) this.splashMud(dt, f, left, GROUND_FX[ground]);
    // 往前開而且在側滑：鏡頭往行進方向偏，看得到車身打橫；倒車時不偏，不然鏡頭會甩到車頭前面。
    // 偏多少跟著往前速度連續變（到 2 才偏滿）：車身打橫時 speed 在 0 附近正負跳，直接切換會讓畫面每格來回甩
    const dir = f.clone();
    const slide = CHASE_SLIDE * THREE.MathUtils.clamp(d.state.speed / 2, 0, 1);
    if (slide && d.state.slip) {
      const travel = f.clone().multiplyScalar(d.state.speed).addScaledVector(left, d.state.slip).normalize();
      dir.lerp(travel, slide).normalize();
    }
    // 滑鼠轉過去就停在那裡，不自己轉回車後（2026-11-13 使用者要求所有載具都關掉）
    dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), d.yaw);
    if (this.carFirstPerson) return this.driverView(d, pos, dir, moto);
    const chase = moto ? MOTO_CHASE : CAR_CHASE;
    const back = CHASE_DISTANCE * chase * Math.cos(d.pitch);
    const want = pos.clone().addScaledVector(dir, -back);
    const k = clearDistance(pos, want, this.buildingBoxes) / back;
    if (k < 1) want.lerpVectors(pos, want, k);
    want.y = pos.y + (CHASE_HEIGHT + CHASE_DISTANCE * Math.sin(d.pitch)) * chase;
    // 在高架底下（2026-11-03 起開得過去）：鏡頭壓在橋面底下，不然卡進橋面裡、整個畫面只看到橋底
    if (this.highway) {
      const roofs = [pos, want].map((q) => highwayHeight(this.highway!, q)).filter((h): h is number => h != null && h > pos.y + DECK_LEVEL);
      if (roofs.length) want.y = Math.min(want.y, Math.min(...roofs) - UNDER_CAM_GAP);
    }
    // 拉手煞車時鏡頭跟慢一點：甩到迴轉時車尾那一側繞半圈到另一邊，跟太快整個畫面一下子甩過去
    this.camera.position.lerp(want, Math.min(1, dt * (d.state.drift ? CHASE_DRIFT_FOLLOW : CHASE_FOLLOW)));
    // 摩托車看近一點；看的點壓低 CHASE_LOOK_DOWN（S47：車變矮後看眼睛高度，整台車擠在畫面底下被提示擋住）
    const look = pos.clone().addScaledVector(dir, CHASE_LOOK_AHEAD * chase * chase);
    look.y -= CHASE_LOOK_DOWN;
    this.camera.lookAt(look);
    this.updateSigns();
  }

  // 開車第一人稱（2026-11-06 使用者要求，V 切換）：鏡頭在駕駛座頭的位置，看的方向照車頭（加上滑鼠轉的 yaw、pitch）；騎機車時藏起自己
  private driverView(d: NonNullable<CityScene['driving']>, pos: THREE.Vector3, dir: THREE.Vector3, moto: boolean) {
    const seat = isScooter(d.car.variant) ? SCOOTER_SEAT : moto ? MOTO_SEAT : CAR_SEAT;
    if (moto && this.avatar) this.avatar.root.visible = false;
    const c = (this.cockpit ??= makeCockpit(this.scene));
    c.root.visible = true;
    c.car.visible = !moto;
    c.moto.visible = moto;
    // 機車轉彎人車一起往內傾（同 seatAvatar 的 placeSeated：XYZ 先繞前後軸傾 lean，再轉到車頭方向）；汽車 lean 是 0
    const tilt = moto ? d.lean : 0;
    c.root.position.set(pos.x, pos.y - EYE_HEIGHT, pos.z);
    c.root.rotation.set(0, d.state.heading, tilt);
    c.root.updateMatrixWorld();
    const head = c.root.localToWorld(new THREE.Vector3(seat.left, seat.up, seat.fwd));
    this.camera.position.copy(head);
    const look = head.clone().addScaledVector(dir, Math.cos(d.pitch));
    look.y -= Math.sin(d.pitch);
    this.camera.lookAt(look);
    this.camera.rotateZ(-tilt); // 鏡頭的 z 朝後，繞前後軸傾 tilt 是 rotateZ(−tilt)
    // 指針照車速轉（左下 0 → 右下滿刻度）；轉速跟著車速、每 1/4 換一檔掉回去
    const k = Math.min(1, (Math.abs(d.state.speed) * KMH) / NEEDLE_KMH);
    const rpm = Math.min(1, 0.15 + ((k * 4) % 1) * 0.8);
    const [sp, rp] = moto ? [c.needles[2]!, c.needles[3]!] : [c.needles[0]!, c.needles[1]!];
    sp.rotation.z = -NEEDLE_ARC * (0.5 - k) * 2; // 錶面朝駕駛（−z），從駕駛看 rotation.z 是反過來轉
    rp.rotation.z = -NEEDLE_ARC * (0.5 - rpm) * 2;
    this.updateSigns();
  }

  // 側滑夠大時從上一格的兩個後輪位置各拉一段輪胎痕到這一格；沒在滑就斷開，下次重新起頭
  private addSkids(f: THREE.Vector3, left: THREE.Vector3) {
    const s = this.driving!.state;
    if (Math.abs(s.slip) < SKID_SLIP) {
      this.lastWheels = null;
      return;
    }
    const track = isMotorcycle(this.driving!.car.variant) ? 0 : REAR_TRACK; // 摩托車只有一個後輪，兩條疊在一起
    const wheel = (side: number) => ({
      x: s.x - f.x * REAR_AXLE + left.x * side * track,
      z: s.z - f.z * REAR_AXLE + left.z * side * track
    });
    const wheels: [Point, Point] = [wheel(1), wheel(-1)];
    const prev = this.lastWheels;
    this.lastWheels = wheels;
    if (!prev) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    wheels.forEach((w, i) => {
      const a = prev[i]!;
      const len = Math.hypot(w.x - a.x, w.z - a.z);
      if (len < 1e-4) return;
      const mid = { x: (a.x + w.x) / 2, z: (a.z + w.z) / 2 };
      q.setFromAxisAngle(up, Math.atan2(w.x - a.x, w.z - a.z));
      // 貼在路面標線上面（人行道上就貼在墊高的街區上）
      m.compose(new THREE.Vector3(mid.x, this.groundAt(mid, this.feet()) + MARK_H + 0.001, mid.z), q, new THREE.Vector3(SKID_WIDTH, 1, len));
      const slot = this.skidNext;
      this.skidNext = (slot + 1) % SKID_MAX;
      this.skids.setMatrixAt(slot, m);
      this.skids.setColorAt(slot, SKID_COLOR);
      this.skidAge[slot] = 0;
      this.skids.count = Math.max(this.skids.count, slot + 1);
    });
    this.skids.instanceMatrix.needsUpdate = true;
    this.skids.instanceColor!.needsUpdate = true;
  }

  // 兩個後輪往後上方濺東西（泥巴、沙、碎石、落葉，照地面 fx），顆數跟著車速與側滑
  private splashMud(dt: number, f: THREE.Vector3, left: THREE.Vector3, fx: (typeof GROUND_FX)[Ground]) {
    const s = this.driving!.state;
    const v = Math.abs(s.speed) + Math.abs(s.slip);
    if (v < 0.8) return;
    this.mudOwed += v * fx.rate * dt;
    const back = -Math.sign(s.speed || 1);
    for (; this.mudOwed >= 1; this.mudOwed--) {
      const i = this.mudNext;
      this.mudNext = (i + 1) % MUD_MAX;
      const side = i % 2 ? 1 : -1;
      const p = this.mudPos[i]!.set(s.x, 0, s.z).addScaledVector(f, -CAR_HALF_LEN * 0.7).addScaledVector(left, side * CAR_HALF_W);
      p.y = this.groundAt(p) + 0.05;
      this.mudVel[i]!.copy(f)
        .multiplyScalar(back * (0.4 + Math.random()) * Math.min(v, 6) * 0.5)
        .addScaledVector(left, side * Math.random() * 1.2 - s.slip * 0.3)
        .setY((1.5 + Math.random() * 2.5) * fx.up);
      this.mudGravity[i] = fx.gravity;
      this.mudSize[i] = 1;
      this.mud.setColorAt(i, this.mudColor.set(fx.colors[i % fx.colors.length]!));
      this.mud.instanceColor!.needsUpdate = true;
      this.mudAge[i] = 0;
      this.mud.count = Math.max(this.mud.count, i + 1);
    }
  }

  // 軍隊的地面部隊（坦克、飛彈車、士兵）：army.ts 只會直線朝目標走（純函式、不知道世界），這裡每格照上一格的位置補碰撞（2026-11-13 使用者回報穿過所有東西）：
  // 坦克、飛彈車照開車的方框（建築、街道家具，加 ARMY_CAR_R）、士兵照走路的方框，沿牆滑（moveWithin）；剛出生卡在裡面就推出去（landingSpot）；
  // 海邊擋回海岸線（S132）。玩家開的（driver）照開車那套，不在這裡
  private armyLast = new Map<number, Point>();
  private armyBoxes: { from: Box[]; grown: Box[]; nav: NavGrid } | null = null;
  private armyFlow: { x: number; z: number; at: number; dist: Float32Array } | null = null;
  // 找路（2026-11-13 使用者：軍隊要會找路，原本都卡在軍營裡）：導航格子照擋車的方框（不含軍營大門柵欄——柵欄只擋一般車），
  // 從目標往外算一次 flow field（目標移動超過 ARMY_REFLOW_MOVE 或過 ARMY_REFLOW 毫秒才重算），往目標走的單位照它的方向走
  private armyGround(target: Point) {
    const army = this.army;
    if (!army || !this.walkArea) return this.armyLast.clear();
    if (this.armyBoxes?.from !== this.driveBoxes) {
      const bar = this.suburbs?.base?.barrier;
      const free = bar ? this.driveBoxes.filter((b) => Math.abs(b.minX - bar.minX) + Math.abs(b.maxX - bar.maxX) + Math.abs(b.minZ - bar.minZ) + Math.abs(b.maxZ - bar.maxZ) > 1e-6) : this.driveBoxes;
      const s = this.suburbs;
      this.armyBoxes = { from: this.driveBoxes, grown: grow(free, { x: ARMY_CAR_R, z: ARMY_CAR_R }), nav: navGrid(this.walkArea, grow(free, { x: ARMY_NAV_R, z: ARMY_NAV_R }), ARMY_NAV_CELL, s?.beach ? (p) => inSea(s, p) : undefined) };
      this.armyFlow = null;
    }
    const now = performance.now();
    const f = this.armyFlow;
    if (!f || now - f.at > ARMY_REFLOW || Math.hypot(f.x - target.x, f.z - target.z) > ARMY_REFLOW_MOVE) this.armyFlow = { x: target.x, z: target.z, at: now, dist: flowField(this.armyBoxes.nav, target) };
    const flow = this.armyFlow!;
    const seen = new Set<number>();
    for (const u of army.units) {
      if (u.kind === 'heli' || u.kind === 'jet' || u.driver !== null || u.dead !== null) continue;
      seen.add(u.id);
      const boxes = u.kind === 'soldier' ? this.walkBoxes : this.armyBoxes.grown;
      const prev = this.armyLast.get(u.id);
      let p: Point;
      if (!prev) p = landingSpot(u, boxes, this.walkArea);
      else {
        let dx = u.x - prev.x;
        let dz = u.z - prev.z;
        const len = Math.hypot(dx, dz);
        // 往目標走（不是在後退保持距離）就照 flow field 的方向，走的距離不變；照著走的方向轉車頭
        if (len > 1e-4 && dx * (target.x - prev.x) + dz * (target.z - prev.z) > 0) {
          const d = flowDir(this.armyBoxes.nav, flow.dist, prev);
          if (d) {
            dx = d.x * len;
            dz = d.z * len;
            u.heading = Math.atan2(d.x, d.z);
          }
        }
        p = moveWithin(prev, dx, dz, boxes, this.walkArea);
      }
      if (this.suburbs) p = keepAshore(this.suburbs, p, 0.6, false);
      u.x = p.x;
      u.z = p.z;
    }
    // 彼此也擋（使用者：坦克都融合在一起）：車身前後各一個圓（坦克全長 2.6、寬 0.9，一個小圓的話車頭車尾照樣穿過去）、士兵一個小圓；
    // 被打爆的殘骸不會動、照樣擋（同日使用者截圖：活的坦克開進冒煙的殘骸裡），只推活的那台；推的時候照樣沿牆滑
    const ground = army.units.filter((u) => seen.has(u.id));
    const wrecks = army.units.filter((u) => u.dead !== null && (u.kind === 'tank' || u.kind === 'missile'));
    type U = (typeof army.units)[number];
    const circles = (u: U) =>
      u.kind === 'soldier'
        ? [{ x: u.x, z: u.z, r: PLAYER_RADIUS }]
        : [-1, 1].map((k) => ({ x: u.x + Math.sin(u.heading) * ARMY_BODY_OFF * k, z: u.z + Math.cos(u.heading) * ARMY_BODY_OFF * k, r: ARMY_BODY_R }));
    const shove = (u: U, dx: number, dz: number) => {
      const q = moveWithin(u, dx, dz, u.kind === 'soldier' ? this.walkBoxes : this.armyBoxes!.grown, this.walkArea!);
      u.x = q.x;
      u.z = q.z;
    };
    // 兩台最深的那一對圓的重疊：沿兩圓中心連線推開（share 是 a 推多少，其餘推 b）
    const separate = (a: U, b: U, share: number) => {
      let best: { dx: number; dz: number; d: number; over: number } | null = null;
      for (const p of circles(a)) for (const q of circles(b)) {
        const dx = q.x - p.x;
        const dz = q.z - p.z;
        const d = Math.hypot(dx, dz);
        const over = p.r + q.r - d;
        if (over > 0 && (!best || over > best.over)) best = { dx, dz, d, over };
      }
      if (!best) return;
      let { dx, dz, d } = best;
      if (d < 1e-6) [dx, dz, d] = [Math.cos(a.id + b.id), Math.sin(a.id + b.id), 1]; // 疊在同一點：照編號挑個方向
      if (share > 0) shove(a, (-dx / d) * best.over * share, (-dz / d) * best.over * share);
      if (share < 1) shove(b, (dx / d) * best.over * (1 - share), (dz / d) * best.over * (1 - share));
    };
    for (let i = 0; i < ground.length; i++) {
      for (let j = i + 1; j < ground.length; j++) separate(ground[i]!, ground[j]!, 0.5);
      for (const w of wrecks) separate(ground[i]!, w, 1);
    }
    for (const u of ground) this.armyLast.set(u.id, { x: u.x, z: u.z });
    for (const id of this.armyLast.keys()) if (!seen.has(id)) this.armyLast.delete(id);
  }

  // 走在淺水裡（S132）：腳邊往四周濺白色水花，用車輪濺泥巴同一組粒子
  private splashFeet(dt: number, speed: number, sand = false, surfaceY?: number, up = 1) {
    this.mudOwed += speed * 10 * dt;
    for (; this.mudOwed >= 1; this.mudOwed--) {
      const i = this.mudNext;
      this.mudNext = (i + 1) % MUD_MAX;
      const a = Math.random() * Math.PI * 2;
      const surface = surfaceY ?? (sand ? this.groundAt(this.eye, this.feet())+0.015 : this.suburbs?.beach ? seaSurfaceAt(this.suburbs.beach,this.eye,Date.now()/1000)+0.02 : WATER_Y);
      const spread = sand ? 0.07 : 0.22;
      this.mudPos[i]!.set(this.eye.x + Math.cos(a) * spread, surface, this.eye.z + Math.sin(a) * spread); // 海面（沙灘往下斜，海面在 −SEA_DROP 附近）
      this.mudVel[i]!.set(Math.cos(a) * (0.15 + Math.random() * 0.25) * up, (0.3 + Math.random() * (sand ? 0.35 : 0.6)) * up, Math.sin(a) * (0.15 + Math.random() * 0.25) * up);
      this.mudSize[i] = sand ? 0.2 : 0.35;
      this.mudGravity[i] = MUD_GRAVITY;
      this.mud.setColorAt(i, this.mudColor.set(sand ? i % 2 ? '#d9bc85' : '#bfa06d' : i % 3 ? '#f4fbff' : '#9fd9e6'));
      this.mud.instanceColor!.needsUpdate = true;
      this.mudAge[i] = 0;
      this.mud.count = Math.max(this.mud.count, i + 1);
    }
  }

  private updateMud(dt: number) {
    if (!this.mud.count) return;
    const m = new THREE.Matrix4();
    const one = new THREE.Vector3(1, 1, 1);
    const q = new THREE.Quaternion();
    for (let i = 0; i < this.mud.count; i++) {
      const age = (this.mudAge[i]! += dt);
      const p = this.mudPos[i]!;
      if (age < MUD_LIFE) {
        const vel = this.mudVel[i]!;
        vel.y -= this.mudGravity[i]! * dt;
        p.addScaledVector(vel, dt);
        const g = this.groundAt(p) + 0.03;
        if (p.y < g) {
          p.y = g;
          vel.set(0, 0, 0);
        }
      }
      m.compose(p, q, age < MUD_LIFE ? one.setScalar(this.mudSize[i]! * (1 - (age / MUD_LIFE) ** 3)) : one.setScalar(0));
      this.mud.setMatrixAt(i, m);
    }
    this.mud.instanceMatrix.needsUpdate = true;
  }

  // 輪胎痕每格變老、往路面色淡；到 SKID_SECONDS 縮成 0（那格留著給之後覆寫）
  private fadeSkids(dt: number) {
    const color = new THREE.Color();
    const road = new THREE.Color(KR.asphalt); // S44 起路面是 Kenney 的固定顏色，夜晚也一樣（照 palette.road 晚上會淡成比路面暗的斑）
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    let changed = false;
    for (let i = 0; i < this.skids.count; i++) {
      const age = this.skidAge[i]!;
      if (age === Infinity) continue;
      const next = age + dt;
      changed = true;
      if (next >= SKID_SECONDS) {
        this.skidAge[i] = Infinity;
        this.skids.setMatrixAt(i, gone);
        continue;
      }
      this.skidAge[i] = next;
      this.skids.setColorAt(i, color.copy(SKID_COLOR).lerp(road, next / SKID_SECONDS));
    }
    if (!changed) return;
    this.skids.instanceMatrix.needsUpdate = true;
    this.skids.instanceColor!.needsUpdate = true;
  }

  // 撞開一台車：車流的車離開車流變成停著的（補一台，跟搶車一樣），依撞上時的車速彈出去；自己剩一半速度
  private knockCar(car: Car, before: DriveState) {
    const v = knock(before, carPose(this.traffic!.state, car));
    this.resThreats.push({ x: this.eye.x, z: this.eye.z, r: SCARE.crash }); // 撞車嚇到附近的居民（S53）
    this.shake = Math.max(this.shake, Math.min(SHAKE * 2, Math.hypot(v.vx, v.vz) * CRASH_SHAKE)); // 撞車照撞開的力道震（S55；撞車不算 impact）
    // 追上去又撞到正在滑、而且滑得比較快的車：照舊讓它滑，你只是被擋住（drive 已經把你停下）
    const cur = this.slides.get(car);
    if (cur && stronger(cur, v) === cur) return;
    const s = this.driving!.state;
    s.speed = before.speed * KNOCK_KEEP;
    s.slip = before.slip * KNOCK_KEEP;
    const now = performance.now() / 1000;
    if (this.trafficHost || now - this.syncedAt > SYNC_STALE) return this.knockAway(car, v);
    if (car.id === this.lastKnock.id && now - this.lastKnock.at < KNOCK_REPEAT) return;
    this.lastKnock = { id: car.id!, at: now };
    this.trafficEvents.push({ k: 'knock', i: car.id!, ...v });
  }

  // 主機：車被撞開（車流的車離開車流並補一台），開始滑行與倒數
  private knockAway(car: Car, v: Slide) {
    const tr = this.traffic!.state;
    const at = carPose(tr, car);
    this.resThreats.push({ x: at.x, z: at.z, r: SCARE.crash }); // 主機替別人撞開的車也嚇人（S53）
    const refill = !car.free && addCar(tr, car.variant);
    car.free = { ...carPose(tr, car) };
    if (refill) this.redrawCars();
    this.slides.set(car, stronger(this.slides.get(car), v));
    this.wrecks.set(car, WRECK_SECONDS);
  }

  /** 車流主機（S32-3）：在城市頁的人裡連線編號最小的；自己一個人或還沒連上時也是。 */
  // Hop shares the existing traffic authority; phone components never drive vehicles.
  private hop: HopService | null = null;
  private hopUser: number | null = null;
  private hopMembers = new Map<number,HopMember>();
  private hopPending: HopCommand | null = null;
  private hopReplies: {user:number;nonce:string;error:string|null}[] = [];
  private hopHandled = new Map<string,string|null>();
  private hopAcceptOlder=true;
  private hopError = '';
  private hopNotice = '';
  private hopNoticePhase = '';
  private hopRiding: string | null = null;
  private hopCrashCamera:{ride:string;look:THREE.Quaternion;position:THREE.Vector3;third:boolean;fov:number}|null=null;
  private stopHopCrashCamera(){
    this.hopRecoverLeft=0;
    const view=this.hopCrashCamera;if(!view)return;this.hopCrashCamera=null;this.hopIncidentOcclusion.restore();this.renderer.localClippingEnabled=this.hopClipBefore;this.thirdPerson=view.third;this.camera.fov=view.fov;this.camera.updateProjectionMatrix();
    if(this.mode!=='walk'||this.flight||this.aboard||this.driving||this.tower||this.following||this.rebuildPlay)return;
    const toward=new THREE.Vector3(0,0,-1).applyQuaternion(view.look);this.standAt({x:this.eye.x,z:this.eye.z},this.feet(),toward);this.applyView(WALK_VIEW);
  }
  private updateHopCrashCamera(dt:number){
    const view=this.hopCrashCamera;if(!view)return;
    const r=this.hop?.rides.find(r=>r.id===view.ride);
    if(!r||this.mode!=='walk'||this.flight||this.aboard||this.driving||this.tower||this.following||this.rebuildPlay||this.pixelOn){this.stopHopCrashCamera();return;}
    const points:HopPosition[]=[r.pose];for(const c of Object.values(this.hopCrew.get(r.id)??{}))if(c)points.push(c.p);
    const frame=incidentFrame(points,r.pose.heading,this.camera.aspect,view.fov,{x:this.eye.x,y:this.feet(),z:this.eye.z});
    this.camera.fov=frame.fov;this.camera.updateProjectionMatrix();
    const at=new THREE.Vector3(frame.camera.x,frame.camera.y,frame.camera.z);
    view.position.lerp(at,Math.min(1,dt*5));this.camera.position.copy(view.position);this.camera.lookAt(frame.look.x,frame.look.y,frame.look.z);
    if(this.avatar){this.avatar.root.visible=true;this.avatar.root.rotation.y=Math.atan2(frame.look.x-this.eye.x,frame.look.z-this.eye.z);}
    this.hopOcclusionTick-=dt;if(this.hopOcclusionTick<=0){this.hopOcclusionTick=.25;this.hopIncidentOcclusion.update(this.city,this.camera,points,HIGH_LAYER);}
  }
  private hopIncidentOcclusion=new IncidentOcclusion();
  private hopClipBefore=false;
  private hopOcclusionTick=0;
  private updateHopRecovery(dt:number){
    if(this.hopRecoverLeft>0){
      if(this.mode!=='walk'||this.dead!==null||this.flight||this.driving||this.aboard)this.hopRecoverLeft=0;
      else {
        this.hopRecoverLeft=Math.max(0,this.hopRecoverLeft-dt);this.myPose=this.hopRecoverLeft>0?'pillion':'idle';
        if(this.avatar){setPose(this.avatar,this.myPose);this.avatar.root.position.y=this.feet();}
      }
    }
  }
  private hopRecoverLeft=0;
  private hopSickLeft=0;
  private hopSway=0;
  private hopCrashApplied=new Set<string>();
  hopNausea(){return this.hopSickLeft/7;}
  private hopCars = new Map<string,{shown:HopPosition&{heading:number};car:NonNullable<Peer['car']>;driver:Rig|null;mark:THREE.Mesh;drift:number;smoke:number}>();
  private hopQuoteCache: {key:string;value:HopQuote|null}|null = null;
  private hopLastRide: HopView['ride'] = null;

  setHopIdentity(user:number|null) { this.hopUser=user; }
  setHopMember(user:number,connection:number,busy:boolean) {
    const p=this.peers.get(connection);if(!p)return;
    this.hopMembers.set(connection,{user,connection,position:{x:p.state.x??0,z:p.state.z??0,y:(p.state.mode==='drive'?0:this.groundAt(p.shown,p.state.level??undefined))+p.lift},alive:p.state.pose!=='die',available:p.state.mode==='walk'&&!busy&&p.state.pose!=='die'});
  }
  dropHopMember(connection:number) {this.hopMembers.delete(connection);}
  private hopAvailable() {
    return this.mode==='walk'&&!this.flight&&!this.driving&&!this.aboard&&!this.kaiju&&!this.seaPilot&&!this.seaCombat?.active&&!this.tower&&!this.odm&&!this.rebuildPlay&&!this.homeCooking.active&&!this.cookingParticipants.has(this.connId??-1)&&!this.race&&this.dead===null;
  }
  private hopPeople():HopMember[] {
    const members=[...this.hopMembers.values()];
    if(this.hopUser!==null&&this.connId!==null)members.push({user:this.hopUser,connection:this.connId,position:{x:this.eye.x,y:this.feet(),z:this.eye.z},available:this.hopAvailable(),alive:this.dead===null});
    return members;
  }
  private initHop() {
    if(!this.layout)return;
    const graph=roadGraph(this.layout,this.highway,this.suburbs,this.leisure);
    if(this.hop?.world.graph.signature===graph.signature)return;
    const interrupted=this.hopView().ride;
    if(this.hopRiding)this.leaveHop();
    this.clearHopCars();
    const at=(p:Point):HopPosition=>{const safe=landingSpot(p,this.walkBoxes,this.walkArea!);return {...safe,y:this.groundAt(safe,0)};};
    const destinations:HopDestination[]=[];
    if(this.home)destinations.push({id:'home',name:'回家',entry:at(homeDoorSpot(this.home,'out'))});
    if(this.officeAt)destinations.push({id:'office',name:'OFFICE',entry:at(officeDoorOutside(this.officeAt))});
    if(this.suburbs?.costco)destinations.push({id:'costco',name:'好市多',entry:at(costcoDoorSpot(this.suburbs.costco,'out'))});
    for(const p of this.suburbs?.plazas??[])destinations.push({id:`site:${p.kind}`,name:({mazu:'媽祖廟',sansa:'三峽祖師廟',church:'教堂',shrine:'神社',pyramid:'金字塔'})[p.kind],entry:{...p.gate,y:p.y}});
    for(const s of this.leisure?.sites??[]){const shrine=this.suburbs?.plazas.find(p=>p.kind==='shrine');destinations.push({id:`leisure:${s.kind}`,name:s.kind==='spring'&&shrine?`${s.name}（神社步道入口）`:s.name,entry:at(s.kind==='spring'&&shrine?shrine.gate:s.entry)});}
    if(this.leisure)destinations.push({id:'mountain-parking',name:'八卦山停車場',entry:at(this.leisure.parking)});
    for(const b of this.layout.buildings){if(!b.key)continue;destinations.push({id:`building:${b.key}`,name:`${b.key} ${b.summary}`,entry:at(this.outsideDoor(b))});}
    this.hop=new HopService({graph,destinations,origin:p=>this.hopOrigin(p),safeWalk:(p,from)=>{
      if(Math.abs(this.groundAt(p,p.y)-p.y)>.4)return false;
      return walkReachable(from,p,this.walkBoxes);
    },weather:()=>this.peachWeather(),forceCrash:()=>this.hopForceCrash,offroad:(a,b)=>this.hopOffroad(a,b),redLight:(p,h)=>{
      if(p.y<-.1)return false;
      const fx=Math.sin(h),fz=Math.cos(h);
      return this.layout!.intersections.some(n=>{
        if(n.arms<3)return false;
        const dx=n.x-p.x,dz=n.z-p.z,ahead=dx*fx+dz*fz;
        return ahead>ROAD/2+.4&&ahead<ROAD/2+1.1&&Math.abs(dx*fz-dz*fx)<ROAD/2&&signalColor(Math.abs(fx)>.7?'ew':'ns',Date.now()/1000)!=='green';
      });
    }});
    this.hopQuoteCache=null;
    this.hopPending=null;
    this.hopLastRide=interrupted&&hopActive(interrupted.phase)?{...interrupted,phase:'FAILED',reason:'城市道路已更新，原行程已結束，請重新叫車。'}:null;
    if(this.hopLastRide){this.hopError=this.hopLastRide.reason;this.events.hopNotice?.(this.hopError);}
  }
  private hopOrigin(p:HopPosition):HopPosition {
    let out:Point|null=null;
    if(inOffice(p)&&this.officeAt)out=officeDoorOutside(this.officeAt);
    else if(this.home&&insideBox(this.home.box,p))out=homeDoorSpot(this.home,'out');
    else if(this.suburbs?.costco?.inner&&insideBox(this.suburbs.costco.inner,p))out=costcoDoorSpot(this.suburbs.costco,'out');
    if(out){const safe=landingSpot(out,this.walkBoxes,this.walkArea!);return {...safe,y:this.groundAt(safe,0)};}
    const safe=landingSpot(p,this.walkBoxes,this.walkArea!);return {...safe,y:p.y};
  }
  hopPreview(destination:string,tier:HopTier='standard'):HopQuote|null {
    const me=this.hopPeople().find(m=>m.user===this.hopUser);if(!me||!this.hop)return null;
    const key=`${tier}:${destination}:${Math.round(me.position.x*2)}:${Math.round(me.position.z*2)}:${Math.round(me.position.y)}`;
    if(this.hopQuoteCache?.key===key)return this.hopQuoteCache.value;
    const q=this.hop.preview(me,destination,this.hopPeople(),tier),value=q?{...q,pickupLabel:this.hopLocation()}:null;this.hopQuoteCache={key,value};return value;
  }
  private hopLocation(){
    if(inOffice(this.eye))return 'OFFICE 室內 · 請先出門';
    if(this.home&&insideBox(this.home.box,this.eye))return '住家室內 · 請先出門';
    if(this.suburbs?.costco?.inner&&insideBox(this.suburbs.costco.inner,this.eye))return '好市多室內 · 請先出門';
    return `道路旁 ${this.eye.x.toFixed(0)}, ${this.eye.z.toFixed(0)}`;
  }
  hopView():HopView {
    const r=this.hopUser===null?null:this.hop?.forUser(this.hopUser);
    if(r)this.hopLastRide={id:r.id,phase:r.phase,destination:r.destination,tier:r.tier,pickup:r.pickup,dropoff:r.dropoff,pose:r.pose,route:r.phase==='PICKUP_EN_ROUTE'?r.plan:r.trip,travel:r.travel,seconds:Math.max(0,r.plan.seconds*(1-r.travel/(r.plan.length||1))),reason:r.reason,driver:`阿${['哲','宏','仁','凱'][r.user%4]}`};
    return {roads:this.hop?.world.graph.roads??[],destinations:this.hop?.world.destinations??[],position:this.hop&&this.walkArea?this.hopOrigin({x:this.eye.x,y:this.feet(),z:this.eye.z}):{x:this.eye.x,y:this.feet(),z:this.eye.z},location:this.hopLocation(),weather:this.peachWeather(),rescuing:!!r?.crashed,available:this.hopAvailable(),pending:!!this.hopPending,error:this.hopError,notice:this.hopNotice,ride:this.hopLastRide};
  }
  hopAction(action:HopCommand['action'],destination?:string,tier?:HopTier) {
    if(this.hopPending)return;
    const ride=this.hopUser===null?null:this.hop?.forUser(this.hopUser);
    if(this.connId===null){this.hopError='目前尚未連線，請恢復連線後再操作 Hop。';return;}
    this.hopError='';this.hopPending={nonce:commandNonce(),action,destination,tier,ride:ride?.id};
    if(action==='board'||action==='exit')this.events.hopNotice?.(action==='board'?'正在上車…':'正在下車…');
  }
  hopNetworkTick() {
    const pending=this.hopPending;
    if(pending&&this.trafficHost&&this.hopUser!==null&&this.connId!==null)this.receiveHopCommand(pending,this.hopUser,this.connId);
    return {command:this.hopPending,replies:this.hopReplies.splice(0),snapshot:this.trafficHost?this.hop?.snapshot():null};
  }
  receiveHopCommand(data:unknown,user:number,connection:number) {
    if(!this.trafficHost||!this.hop)return;
    const command=parseHopCommand(data),member=this.hopPeople().find(m=>m.user===user&&m.connection===connection);
    if(!command||!member)return;
    const key=`${user}:${command.nonce}`;
    let error=this.hopHandled.get(key);
    if(!this.hopHandled.has(key)){
      error=this.hop.command(member,command,this.hopPeople());this.hopHandled.set(key,error??null);
      if(this.hopHandled.size>500)this.hopHandled.delete(this.hopHandled.keys().next().value!);
    }
    if(user===this.hopUser)this.receiveHopReply(user,command.nonce,error??null);
    else this.hopReplies.push({user,nonce:command.nonce,error:error??null});
  }
  receiveHopReply(user:number,nonce:unknown,error:unknown) {
    if(user!==this.hopUser||nonce!==this.hopPending?.nonce||!(error===null||typeof error==='string'))return;
    this.hopPending=null;this.hopError=typeof error==='string'?error.slice(0,200):'';
  }
  applyHop(data:unknown) {
    if(this.trafficHost||!this.hop)return;
    const prior=this.hopUser===null?null:this.hop.forUser(this.hopUser),view=this.hopView().ride;
    if(!this.hop.apply(data,this.hopAcceptOlder))return;
    if(this.hopAcceptOlder&&prior&&hopActive(prior.phase)&&!this.hop.rides.some(r=>r.id===prior.id)){
      if(this.hopRiding)this.leaveHop(prior);
      const reason='車隊主機已切換，未同步的行程已結束，請重新叫車。';
      this.hopLastRide=view?{...view,phase:'FAILED',reason}:null;this.hopError=reason;this.events.hopNotice?.(reason);
    }
    this.hopAcceptOlder=false;
  }
  private hopHint() {
    const r=this.hopUser===null?null:this.hop?.forUser(this.hopUser);
    if(this.hopRiding)return r?.phase==='ARRIVED'?'Hop 已抵達 · E 下車':'Hop 乘車中 · T 開啟手機';
    return r?.phase==='WAITING_PASSENGER'&&Math.hypot(this.eye.x-r.pose.x,this.eye.z-r.pose.z)<2&&Math.abs(this.feet()-r.pose.y)<1?'Hop 專屬接送 · E 上車':null;
  }
  private hopInteract() {
    const r=this.hopUser===null?null:this.hop?.forUser(this.hopUser);
    if(this.hopRiding){if(r?.phase==='ARRIVED')this.hopAction('exit');else this.events.hopNotice?.('車輛仍在行駛，停妥後才能下車。');return true;}
    if(r?.phase==='WAITING_PASSENGER'&&this.hopHint()){this.hopAction('board');return true;}
    return false;
  }
  // 阿伯抄捷徑（S191，使用者決定只在郊區：城裡要算路人行走，不再多算）：城市範圍（外加 1）內、海邊自行車道一律不抄；
  // a→b 直線每 0.25 檢查一次車身（`driveBoxes` 外加 HOP_CUT_PAD）、不上高架、不進地下道坑道、
  // 不下海不進溫泉、`keep` 不推、坡度不陡；可以就回每 1 單位一點的貼地路線。只看靜態東西，換主機重算結果一樣。
  private hopCutIndex:{src:Box[];n:number;cells:Map<string,Box[]>;memo:Map<string,number|null>}|null=null;
  private hopOffroad(a:HopPosition,b:HopPosition):HopPosition[]|null {
    const d=Math.hypot(b.x-a.x,b.z-a.z);if(d<1||this.hopInCity(a)||this.hopInCity(b))return null;
    const n=Math.ceil(d/.25),out:HopPosition[]=[];let y=a.y;
    for(let k=1;k<=n;k++){
      const t=k/n,p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};if(this.hopInCity(p))return null;const g=this.hopClear(p,y);
      if(g===null||Math.abs(g-y)>.1)return null;
      y=g;if(k%4===0||k===n)out.push({x:p.x,y,z:p.z});
    }
    return Math.abs(y-b.y)<.15?out:null;
  }
  private hopClear(p:{x:number;z:number},y:number):number|null {
    const src=this.driveBoxes;let ix=this.hopCutIndex;
    if(!ix||ix.src!==src||ix.n!==src.length){
      const cells=new Map<string,Box[]>();
      for(const b of src)for(let x=Math.floor((b.minX-HOP_CUT_PAD)/4);x<=Math.floor((b.maxX+HOP_CUT_PAD)/4);x++)for(let z=Math.floor((b.minZ-HOP_CUT_PAD)/4);z<=Math.floor((b.maxZ+HOP_CUT_PAD)/4);z++){
        const k=`${x},${z}`;const l=cells.get(k);if(l)l.push(b);else cells.set(k,[b]);
      }
      ix=this.hopCutIndex={src,n:src.length,cells,memo:new Map()};
    }
    const key=`${Math.round(p.x*4)},${Math.round(p.z*4)},${Math.round(y*2)}`;
    if(ix.memo.has(key))return ix.memo.get(key)!;
    const ok=():number|null=>{
      for(const b of ix!.cells.get(`${Math.floor(p.x/4)},${Math.floor(p.z/4)}`)??[])
        if(p.x>b.minX-HOP_CUT_PAD&&p.x<b.maxX+HOP_CUT_PAD&&p.z>b.minZ-HOP_CUT_PAD&&p.z<b.maxZ+HOP_CUT_PAD)return null;
      if(inSpringWater(this.leisure,p)||onBikeway(this.suburbs?.bikeway??null,this.suburbs?.beach??null,p,.3))return null;
      const g=this.groundAt(p,y);if(this.onDeck(g,p))return null;
      const k=this.keep({...p},.3,false,g);if(Math.hypot(k.x-p.x,k.z-p.z)>.01)return null;
      return g;
    };
    const v=ok();ix.memo.set(key,v);return v;
  }
  private hopInCity(p:{x:number;z:number}){const c=this.cityArea;return !!c&&p.x>c.minX-1&&p.x<c.maxX+1&&p.z>c.minZ-1&&p.z<c.maxZ+1;}
  private leaveHop(prior?:HopRide) {
    const r=prior??this.hop?.rides.find(r=>r.id===this.hopRiding);
    const near=r?.phase==='COMPLETED'?r.dropoff.walk:r?nearestHopStop(this.hop!.world.graph,r.pose,p=>{
      if(!walkReachable(r.pose,p,this.walkBoxes))return false;
      if(!r.crashed)return true;
      if(!outsideHopRoad(this.hop!.world.graph,p,PLAYER_RADIUS+.08)||Math.abs(this.groundAt(p,p.y)-p.y)>.3)return false;
      const landed=landingSpot(p,this.walkBoxes,this.walkArea!);if(Math.hypot(landed.x-p.x,landed.z-p.z)>.05)return false;
      return !(this.traffic?.state.cars??[]).some(c=>{const car=carPose(this.traffic!.state,c);return Math.abs(this.carLevelOf(c)-p.y)<.6&&Math.hypot(car.x-p.x,car.z-p.z)<CAR_RADIUS+PLAYER_RADIUS+.2;});
    },r.crashed?12:6)?.walk:null;
    if(r?.tier==='uncle')this.hopSickLeft=7;
    if(r?.crashed)this.hopRecoverLeft=near?4:0;
    this.hopRiding=null;this.keys.clear();
    const p=landingSpot(near??this.eye,this.walkBoxes,this.walkArea!);
    this.standAt(p,near?.y??this.groundAt(p,0),this.camera.getWorldDirection(new THREE.Vector3()));
    if(r?.crashed&&!this.pixelOn){this.hopClipBefore=this.renderer.localClippingEnabled;this.renderer.localClippingEnabled=true;this.hopOcclusionTick=0;this.hopCrashCamera={ride:r.id,look:this.camera.quaternion.clone(),position:this.camera.position.clone(),third:this.thirdPerson,fov:this.camera.fov};this.thirdPerson=true;this.applyView(FLY_VIEW);}
  }
  private stepHop(dt:number) {
    if(!this.hop)return;
    if(this.trafficHost){
      const obstacles:HopObstacle[]=[];
      for(const c of this.traffic?.state.cars??[]){const p=carPose(this.traffic!.state,c);obstacles.push({...p,y:this.carLevelOf(c),radius:CAR_RADIUS});}
      for(const r of this.residents?.list??[])if(r.state!=='down')obstacles.push({x:r.x,z:r.z,y:this.groundAt(r,0),radius:PLAYER_RADIUS});
      for(const m of this.hopPeople())if(m.available)obstacles.push({...m.position,radius:PLAYER_RADIUS,user:m.user});
      for(const p of this.peers.values())if(p.state.mode==='drive')obstacles.push({...p.shown,y:p.lift,radius:CAR_RADIUS});
      // Static geometry is authoritative as well: a newly blocked road cannot be driven through.
      for(const r of this.hop.rides){if(!hopActive(r.phase)&&!r.departing)continue;for(const b of this.driveBoxes){
        const x=Math.max(b.minX,Math.min(b.maxX,r.pose.x)),z=Math.max(b.minZ,Math.min(b.maxZ,r.pose.z));
        if(Math.hypot(x-r.pose.x,z-r.pose.z)<Math.max(4,r.speed*r.speed/(2*hopOptions[r.tier].braking)+2)&&Math.abs(this.groundAt({x,z},r.pose.y)-r.pose.y)<.6)obstacles.push({x,z,y:r.pose.y,radius:0,box:b});
      }}
      this.hop.step(dt,this.hopPeople(),obstacles);
    }
    const r=this.hopUser===null?null:this.hop.forUser(this.hopUser);
    if(r?.crashed&&!this.hopCrashApplied.has(r.id)){
      this.hopCrashApplied.add(r.id);
      const key=`iini.hop.crash.${this.hopUser}`;let seen:string[]=[];
      try{const saved=JSON.parse(localStorage.getItem(key)??'[]');if(Array.isArray(saved))seen=saved.filter(v=>typeof v==='string');}catch{}
      if(!seen.includes(r.id)){
        try{localStorage.setItem(key,JSON.stringify([...seen,r.id].slice(-64)));}catch{}
        this.hp=Math.max(1,this.hp-30);this.hurtAt=performance.now()/1000;this.events.hp(this.hp,true);
        this.events.hopNotice?.('阿伯出事了！打滑擦撞，扣 30 血，行程已終止。');
        this.events.hopCrash?.();
      }
    }
    if(r&&['IN_TRANSIT','ARRIVED'].includes(r.phase)&&!this.hopRiding){
      if(this.mode!=='walk'){this.orbitPose={position:this.camera.position.clone(),target:this.controls.target.clone()};this.controls.enabled=false;this.setMode('walk');this.flight=null;this.applyView(WALK_VIEW);this.followHeli(r.pose,1,HOP_CAM);}
      this.hopRiding=r.id;this.heliLook={yaw:0,pitch:.1};this.keys.clear();this.rite=null;this.autoWalk=null;this.stopAiming();}
    if(this.hopRiding&&(!r||!['IN_TRANSIT','ARRIVED'].includes(r.phase)))this.leaveHop();
    const phase=r?`${r.id}:${r.phase}`:'';
    if(phase!==this.hopNoticePhase){this.hopNoticePhase=phase;
      this.hopNotice=r?.phase==='WAITING_PASSENGER'?'車輛已抵達上車點，走到有 Hop 車頂標誌的接送車旁按 E 上車。':r?.phase==='ARRIVED'?'已抵達目的地，按 E 安全下車。':r?.phase==='FAILED'?r.reason:'';
      this.events.hopNotice?.(this.hopNotice);
    }
    const ids=new Set(this.hop.rides.map(r=>r.id));
    for(const [id] of this.hopCars)if(!ids.has(id))this.dropHopCar(id);
    for(const ride of this.hop.rides){
      let v=this.hopCars.get(ride.id);
      if(!v){const car=this.makePeerCar(VEHICLES.indexOf(hopOptions[ride.tier].model));if(!car)continue;
        const mark=hopRoofMark();mark.position.y=new THREE.Box3().setFromObject(car.obj).max.y/CAR_SCALE+.11;car.obj.add(mark);v={car,driver:null,mark,drift:0,smoke:0,shown:{...ride.pose}};this.hopCars.set(ride.id,v);
        const entry=v;void loadRig(AVATARS[ride.user%AVATARS.length]!).then(rig=>{
          if(this.disposed||this.hopCars.get(ride.id)!==entry){disposeObject(rig.root);return;}
          entry.driver=rig;this.scene.add(rig.root);setPose(rig,'ride');
        }).catch(()=>{});
      }
      const target=ride.pose;
      if(this.trafficHost)v.shown={...target};else{
        const t=Math.min(1,dt*9),s=v.shown;
        if(Math.hypot(target.x-s.x,target.z-s.z)>8)v.shown={...target};else{
          s.x+=(target.x-s.x)*t;s.y+=(target.y-s.y)*t;s.z+=(target.z-s.z)*t;s.heading+=Math.atan2(Math.sin(target.heading-s.heading),Math.cos(target.heading-s.heading))*t;
        }
      }
      const p=v.shown;v.car.obj.position.set(p.x,p.y+v.car.lift*CAR_SCALE,p.z);const hooked=ride.crashed&&HOP_CRASH_WAIT-Math.max(0,ride.wait)>HOP_TOW_HOOKED,wrecked=ride.crashed&&!hooked;v.drift+=(driftTarget(ride)-v.drift)*Math.min(1,dt*8);v.car.obj.rotation.y=p.heading+(wrecked?.3:v.drift);
      if(!this.pixelOn&&Math.abs(v.drift)>.1){v.smoke+=dt;if(v.smoke>.16){v.smoke=0;this.addPuff(new THREE.Vector3(p.x-Math.sin(p.heading)*.4,p.y+.06,p.z-Math.cos(p.heading)*.4),.09,.35,'#bdbbb4');}}v.car.obj.rotation.x=hooked?-.14:0;if(hooked)v.car.obj.position.y+=.06;
      if(ride.crashed&&!v.car.obj.userData.hopCrashed){v.car.obj.userData.hopCrashed=true;v.car.obj.traverse(o=>{if(o instanceof THREE.Mesh){const m=o.material as THREE.MeshLambertMaterial;m.color?.multiplyScalar(.55);}});}
      v.car.obj.rotation.z=-v.drift*.13;
      // 翻車（S191，使用者要四輪朝天、拖吊車到了再扶正）：出事 HOP_FLIP.roll 秒內翻一圈半、繞車身中心轉並彈起，
      // 之後朝天停著，拖吊車到位前 HOP_FLIP.right 秒再翻半圈扶正；只是畫面
      const flip=ride.crashed?hopFlip(HOP_CRASH_WAIT-Math.max(0,ride.wait)):null;
      if(flip){
        const h=(v.mark.position.y-.11)*CAR_SCALE,s=Math.sin(flip.roll),side=h/2*s;
        v.car.obj.rotation.z=flip.roll;
        v.car.obj.position.x+=Math.cos(p.heading)*side;v.car.obj.position.z-=Math.sin(p.heading)*side;
        v.car.obj.position.y+=h/2*(1-Math.cos(flip.roll))+flip.hop;
      }
      v.mark.visible=!ride.crashed||hooked;
      this.placeHeadlights(v.car.lights,!this.pixelOn&&ride.flashing&&Math.floor(ride.age*8)%2===0,p.x,p.y,p.z,p.heading);
      v.car.obj.visible=!this.pixelOn;
      if(v.driver){const s={x:p.x+Math.cos(p.heading)*.11,z:p.z-Math.sin(p.heading)*.11,heading:p.heading};placeSeated(v.driver,s,p.y,0,0,-.16);v.driver.root.visible=!this.pixelOn&&!ride.crashed;v.driver.mixer.update(dt);}
    }
    this.chaseUncles(dt);
  }
  // 阿伯的配角（S191，只是畫面、不擋人車、不同步，每台電腦照同步來的行程自己畫）：
  // 載客跑過 HOP_CHASE_FROM 起警車沿同路線跟在後面閃燈；出事後救護車從後面開來停旁邊、拖吊車倒車到車頭前，
  // 停留結束拖吊車吊起車頭拖走，救護車、警車跟在後面；行程收掉就一起收。位置都往目標平滑靠（換階段不瞬移）
  /** 開發時網址 `?hopcrash`：阿伯每趟必定出事（只有車流主機判定；正式建置不會呼叫） */
  private hopForceCrash=false;
  setHopForceCrash(on:boolean){this.hopForceCrash=on;}
  private hopCrew=new Map<string,Partial<Record<'cop'|'amb'|'tow',{v:CruiserView;p:HopPosition&{heading:number}}>>>();
  private chaseUncles(dt:number) {
    const live=new Set<string>(),blink=Math.floor(performance.now()/250)%2,cones:{x:number;y:number;z:number;ry:number}[]=[];
    const smooth=(k:number)=>k<=0?0:k>=1?1:k*k*(3-2*k);
    for(const r of this.hop?.rides??[]){
      if(r.tier!=='uncle')continue;
      const chasing=r.phase==='IN_TRANSIT'&&r.travel>r.trip.length*HOP_CHASE_FROM,crew=this.hopCrew.get(r.id)??{};
      const goals:Partial<Record<'cop'|'amb'|'tow',HopPosition&{heading:number}>>={};
      // 沿路線的位置；s 是負的就從起點往後延伸（事故現場在路線起點）
      const along=(s:number,side=0)=>{
        const base=s>=0?pointOnHopRoute(r.plan,s):(()=>{const p=pointOnHopRoute(r.plan,0);return {...p,x:p.x-Math.sin(p.heading)*-s,z:p.z-Math.cos(p.heading)*-s};})();
        return {...base,x:base.x-Math.cos(base.heading)*side,z:base.z+Math.sin(base.heading)*side};
      };
      // 管制三角錐：出事地點（離場路線起點）後方斜斜一排往路中間收，拖吊離開現場後立即收掉，不等待車隊走完整段
      if(r.crashed&&(r.wait>0||r.departing&&r.travel<4))for(const [s,side] of HOP_CONES){const c=along(s,side);cones.push({x:c.x,y:c.y,z:c.z,ry:c.heading});}
      if(chasing)goals.cop=pointOnHopRoute(r.plan,Math.max(0,r.travel-HOP_CHASE_GAP-r.speed*.25));
      else if(r.crashed&&(r.wait>0||r.departing)){
        const e=HOP_CRASH_WAIT-Math.max(0,r.wait),t=r.departing&&r.wait<=0?r.travel:0;
        if(crew.cop)goals.cop=along(t-HOP_CREW.cop);
        if(e>HOP_CREW.ambAt)goals.amb=along(t-HOP_CREW.amb-HOP_CREW.ambRun*(1-smooth((e-HOP_CREW.ambAt)/HOP_CREW.ambSecs)),HOP_CREW.ambSide*Math.max(0,1-t/4));
        if(e>HOP_CREW.towAt)goals.tow=along(t+HOP_CREW.tow+HOP_CREW.towRun*(1-smooth((e-HOP_CREW.towAt)/HOP_CREW.towSecs)));
      }
      for(const k of ['cop','amb','tow'] as const){
        const g=goals[k];if(!g)continue;
        let c=crew[k];
        if(!c){const v=this.makeCruiserView(VEHICLES.indexOf(HOP_CREW_LOOK[k].model),HOP_CREW_LOOK[k].colors,HOP_CREW_LOOK[k].y);if(!v)continue;c={v,p:{...g}};crew[k]=c;}
        const a=Math.min(1,dt*6);
        c.p.x+=(g.x-c.p.x)*a;c.p.y+=(g.y-c.p.y)*a;c.p.z+=(g.z-c.p.z)*a;c.p.heading+=Math.atan2(Math.sin(g.heading-c.p.heading),Math.cos(g.heading-c.p.heading))*a;
        c.v.obj.position.set(c.p.x,c.p.y+c.v.lift*CAR_SCALE,c.p.z);c.v.obj.rotation.set(0,c.p.heading,0);
        this.paintCruiserView(c.v,false,k==='tow'?Math.floor(performance.now()/400)%2:blink);c.v.obj.visible=!this.pixelOn;
      }
      for(const k of ['cop','amb','tow'] as const)if(crew[k]&&!goals[k]){this.freeCruiserView(crew[k]!.v);delete crew[k];}
      if(crew.cop||crew.amb||crew.tow){this.hopCrew.set(r.id,crew);live.add(r.id);}
    }
    for(const [id,crew] of this.hopCrew)if(!live.has(id)){for(const c of Object.values(crew))if(c)this.freeCruiserView(c.v);this.hopCrew.delete(id);}
    this.placeHopCones(cones);
  }
  // 全部事故共用一組 InstancedMesh（道路零件的三角錐，幾何共用不釋放），最多 HOP_CONE_MAX 個
  private hopCones:THREE.InstancedMesh[]|null=null;
  private placeHopCones(list:{x:number;y:number;z:number;ry:number}[]) {
    const kit=this.roadKit?.cone;if(!kit||(!list.length&&!this.hopCones))return;
    this.hopCones??=kit.map(km=>{const m=new THREE.InstancedMesh(km.geo,new THREE.MeshLambertMaterial({map:km.map,color:km.color}),HOP_CONE_MAX);m.frustumCulled=false;m.userData.mover=true;m.count=0;this.scene.add(m);return m;});
    const n=Math.min(list.length,HOP_CONE_MAX),mat=new THREE.Matrix4(),q=new THREE.Quaternion(),pos=new THREE.Vector3(),scale=new THREE.Vector3(PROP_SCALE,PROP_SCALE,PROP_SCALE),up=new THREE.Vector3(0,1,0);
    for(const m of this.hopCones){
      for(let i=0;i<n;i++){const c=list[i]!;mat.compose(pos.set(c.x,c.y,c.z),q.setFromAxisAngle(up,c.ry),scale);m.setMatrixAt(i,mat);}
      m.count=n;m.instanceMatrix.needsUpdate=true;m.visible=n>0&&!this.pixelOn;
    }
  }
  private rideHop(dt:number) {
    const r=this.hop?.rides.find(r=>r.id===this.hopRiding);if(!r)return;
    const p=this.hopCars.get(r.id)?.shown??r.pose;this.followHeli(p,dt,HOP_CAM);
    this.seatAvatar({x:p.x-Math.cos(p.heading)*.12,z:p.z+Math.sin(p.heading)*.12,heading:p.heading},p.y,0,'pillion',.14,dt,-.16);
  }
  private seatHopPeers(dt:number) {
    for(const r of this.hop?.rides??[]){if(!['IN_TRANSIT','ARRIVED'].includes(r.phase))continue;
      const p=this.peers.get(r.connection),s=this.hopCars.get(r.id)?.shown??r.pose;if(!p?.rig)continue;
      placeSeated(p.rig,{x:s.x-Math.cos(s.heading)*.12,z:s.z+Math.sin(s.heading)*.12,heading:s.heading},s.y,0,.14,-.16);setPose(p.rig,'pillion');p.rig.mixer.update(dt);
    }
  }
  private dropHopCar(id:string) {
    const v=this.hopCars.get(id);if(!v)return;
    if(v.driver){this.scene.remove(v.driver.root);disposeObject(v.driver.root);}
    this.scene.remove(v.car.obj,v.car.lights);
    v.car.obj.traverse(o=>{if(o instanceof THREE.Mesh)(o.material as THREE.Material).dispose();});
    v.mark.geometry.dispose();(v.mark.userData.hopTexture as THREE.Texture)?.dispose();this.hopCars.delete(id);
  }
  private clearHopCars(){for(const id of this.hopCars.keys())this.dropHopCar(id);for(const crew of this.hopCrew.values())for(const c of Object.values(crew))if(c)this.freeCruiserView(c.v);this.hopCrew.clear();for(const m of this.hopCones??[]){this.scene.remove(m);(m.material as THREE.Material).dispose();m.dispose();}this.hopCones=null;}

  setTrafficHost(host: boolean, alone: boolean, connId: number | null, hostId: number|null = null) {
    if(hostId!==this.seaHostId)this.hopAcceptOlder=true;
    this.seaHostId=hostId;
    this.seaLife?.setAuthority(hostId);
    this.trafficHost = host;
    this.alone = alone;
    this.connId = connId;
  }

  /** 主機要廣播的車流（不含自己正在開的車：別人從你的狀態看到它）。 */
  trafficSnapshot(): TrafficWire | null {
    if (!this.traffic) return null;
    return packTraffic(this.traffic.state, this.traffic.roads, this.driving?.car ?? null, this.slides, this.wrecks);
  }

  /** 不是主機時累積的搶車、撞車、停車，交給 CityView 送出。 */
  takeTrafficEvents(): TrafficEvent[] {
    const e = this.trafficEvents;
    this.trafficEvents = [];
    return e;
  }

  /** 不是主機：照主機的車流校正（照編號原地改，車的 InstancedMesh 不用重建；自己正在開的不動）。 */
  applyTraffic(data: unknown) {
    if (this.trafficHost || !this.traffic) return;
    const tr = this.traffic.state;
    const got = unpackTraffic(data, tr, this.traffic.roads, CAR_VARIANTS);
    if (!got) return;
    tr.seed = got.seed;
    tr.nextId = got.nextId;
    const mine = this.driving?.car;
    const now = performance.now() / 1000;
    for (const [id, at] of this.police.taken) if (now - at > TAKEN_HOLD) this.police.taken.delete(id);
    const byId = new Map(tr.cars.map((c) => [c.id, c]));
    let changed = false;
    const cars: Car[] = [];
    this.slides.clear();
    this.wrecks.clear();
    for (const { car: next, slide, wreck } of got.cars) {
      if (mine && next.id === mine.id) continue;
      if (next.id !== undefined && this.police.taken.has(next.id)) continue; // 剛叫去追人的警車（S56），主機還沒移掉
      let car = byId.get(next.id);
      // 車款不同要重畫（每款車一組 InstancedMesh）
      if (car && car.variant !== next.variant) changed = true;
      if (car) {
        for (const k of Object.keys(car)) delete (car as unknown as Record<string, unknown>)[k];
        Object.assign(car, next);
      } else {
        car = next;
        changed = true;
      }
      cars.push(car);
      if (slide) this.slides.set(car, slide);
      if (wreck !== undefined) this.wrecks.set(car, wreck);
    }
    if (mine) cars.push(mine);
    if (cars.length !== tr.cars.length) changed = true;
    tr.cars = cars;
    if (changed) this.redrawCars();
    this.resolveSummon(tr);
    this.updateWalkBoxes();
    this.syncedAt = performance.now() / 1000;
  }

  /** 主機：處理別的分頁送來的搶車、撞車、停車（找不到那台、是自己正在開的就不理）。 */
  applyTrafficEvent(data: unknown, from: number) {
    const e = parseTrafficEvent(data, CAR_VARIANTS);
    const tr = this.traffic?.state;
    if (e?.k === 'npc') {
      // 打倒居民（S53）：打的人要在射程內
      const p = this.residents?.list.find((q) => q.id === e.i);
      const by = this.peers.get(from)?.state;
      if (this.trafficHost && p && by && Math.hypot(by.x - p.x, by.z - p.z) < NPC_REACH) this.hitResident(e.i, false);
      return;
    }
    if (!this.trafficHost || !e || !tr) return;
    if (e.k === 'snack') {
      // 要真的在那附近落地（照他送的位置，容許一點延遲）
      const by = this.peers.get(from)?.state;
      if (by && Math.hypot(by.x - e.x, by.z - e.z) < 1.5) this.addSnack(e.x, e.z, SNACK_KINDS[e.s]!);
      return;
    }
    if (e.k === 'vend') {
      // 要真的站在那台前面；一條連線最快照出拳冷卻打一次
      const spot = this.vends[e.i];
      const by = this.peers.get(from)?.state;
      const now = performance.now() / 1000;
      if (!spot || !by || Math.hypot(by.x - spot.x, by.z - spot.z) > PUNCH_RANGE * 3 || now - (this.vendAsked.get(from) ?? 0) < WEAPONS.punch.cooldown * 0.8) return;
      this.vendAsked.set(from, now);
      this.vendShake.set(e.i, now);
      this.vendHit(e.i);
      return;
    }
    if (e.k === 'eat') {
      // 先撿先贏；要真的站在零食旁邊
      const d = this.snacks.get(e.i);
      const by = this.peers.get(from)?.state;
      if (!d || d.by !== null || !by || Math.hypot(by.x - d.x, by.z - d.z) > PICK_RANGE * 3) return;
      d.by = from;
      d.until = Date.now() / 1000 + SNACK_KEEP;
      return;
    }
    if (e.k === 'cop') {
      // 他被通緝、叫這台警車去追（S56）：移出車流、不補
      const car = tr.cars.find((c) => c.id === e.i);
      if (!car || car.free || car.variant !== POLICE_VARIANT) return;
      tr.cars.splice(tr.cars.indexOf(car), 1);
      this.redrawCars();
      return;
    }
    if (e.k === 'park') {
      const a = this.walkArea;
      if (!a || e.x < a.minX || e.x > a.maxX || e.z < a.minZ || e.z > a.maxZ) return;
      if (tr.cars.filter((c) => c.free).length >= MAX_PARKED) return;
      const car: Car = { id: tr.nextId++, lane: 0, s: 0, turn: null, variant: e.v, free: { x: e.x, z: e.z, heading: e.h }, flats: e.ft, burnt: e.b === 1 || undefined, level: e.y };
      tr.cars.push(car);
      if (car.burnt) this.wrecks.set(car, WRECK_SECONDS); // 他在車裡被炸：殘骸照被撞開的車倒數消失
      else if (e.vx !== undefined && e.vz !== undefined) this.slides.set(car, { vx: e.vx, vz: e.vz, spin: 0, roll: 1 }); // 他跳車（S55）：車帶著速度往前滑
      this.redrawCars();
    } else {
      const car = tr.cars.find((c) => c.id === e.i);
      if (!car || car === this.driving?.car) return;
      if (e.k === 'knock') {
        this.knockAway(car, { vx: e.vx, vz: e.vz, spin: e.spin });
      } else if (e.k === 'blast') {
        if (!car.burnt) this.blowUp(car, { vx: e.vx, vz: e.vz, spin: e.spin });
      } else if (e.k === 'tire') {
        car.flats = (car.flats ?? 0) | e.t;
        return;
      } else {
        if (!car.free) addCar(tr, car.variant);
        tr.cars.splice(tr.cars.indexOf(car), 1);
        this.slides.delete(car);
        this.wrecks.delete(car);
        this.redrawCars();
      }
    }
    this.updateWalkBoxes();
  }

  // 被撞開的車每格滑一步：撞到建築沿牆滑、撞到別的車（含你開的車）或走路的人就停；滑行中擋人的方框跟著動
  private slideCars(dt: number) {
    const tr = this.traffic?.state;
    if (!tr || !this.walkArea) return;
    // 被撞的車消失只有主機決定（不是主機的話等車流包把它拿掉，不然會一下消失一下又出現）
    if (this.trafficHost) this.clearWrecks(tr, dt);
    if (this.trafficHost) this.refillBikes(dt);
    if (this.trafficHost) this.refillPatrols(dt);
    if (!this.slides.size) return;
    const person = [...(this.mode === 'walk' && !this.driving && !this.flight ? [this.eye] : []), ...this.peerPoses('walk')];
    for (const [car, v] of this.slides) {
      const from = carPose(tr, car); // 摩托車帶上車身大小（free 本身沒帶）
      const others = [...tr.cars.filter((c) => c !== car).map((c) => carPose(tr, c)), ...this.peerPoses('drive')];
      const r = slide(from, v, dt, this.driveBoxes, this.walkArea, others);
      // 人擋車：車身碰到人就停。滑得比 KILL_SPEED 快就不停（S33：撞死人，由被撞的人自己判定）
      const fast = Math.hypot(v.vx, v.vz) > KILL_SPEED;
      const hitPerson = !fast && person.some((e) => touchesCar(e, r.pose, PLAYER_RADIUS));
      car.free = hitPerson ? from : r.pose;
      if (hitPerson || (!r.v.vx && !r.v.vz && !r.v.spin)) this.slides.delete(car);
      else this.slides.set(car, r.v);
    }
    this.updateWalkBoxes();
  }

  // 走路時被車撞（S33）：車流的車、滑行中的車、別人開的車；往人衝過來的速度超過 KILL_SPEED 撞死，其他碰到的把人推到車身外
  // 這格在動、撞得到人的小飛機（S65）與直升機（S97）：別人開的（畫出來的位置）、自己開的、自己城裡沒人開還在空中滑的；
  // 每架記上一格的位置，這格掃過整段路線（planeSweep），速度照這格實際移動算——收到的速度（p.motion）訊息間隔不勻時會變 0
  private planeLast = new Map<number, Point & { t: number }>(); // 別人的照連線編號、自己城裡那台是 -1
  private planeSweeps: { from: Point; to: Pose; speed: number; y: number; by: number | null; mine?: true }[] = [];
  private sweepPlanes() {
    const now = performance.now() / 1000;
    const out: typeof this.planeSweeps = [];
    const seen = new Set<number>();
    const add = (id: number, to: Pose, y: number, by: number | null, mine: boolean) => {
      seen.add(id);
      const last = this.planeLast.get(id);
      this.planeLast.set(id, { x: to.x, z: to.z, t: now });
      if (!last || now - last.t > 0.5) return;
      const speed = Math.hypot(to.x - last.x, to.z - last.z) / Math.max(now - last.t, 1e-3);
      out.push({ from: last, to, speed, y, by, ...(mine ? { mine: true as const } : {}) });
    };
    for (const [id, p] of this.peers) if (p.state.mode === 'plane') add(id, { ...p.shown, body: PLANE_BODY }, this.groundAt(p.shown, p.state.level ?? undefined) + p.lift, id, false);
    const pl = this.plane;
    if (pl && pl.wreck === null && !this.peerPlane() && (this.flying || pl.state.y - this.groundAt(pl.state, pl.state.y) > 0.05)) {
      const s = pl.state;
      add(-1, { x: s.x, z: s.z, heading: s.heading, body: PLANE_BODY }, s.y, null, this.flying);
    }
    // 直升機（S97，使用者要求也要撞得死人）：機身加尾桿那個框，中心在機身往後 HELI_BOX_BACK；別人開的照連線編號＋HELI_ID，自己城裡那台 -2
    const heliPose = (h: { x: number; z: number; heading: number }): Pose => ({ x: h.x - Math.sin(h.heading) * HELI_BOX_BACK, z: h.z - Math.cos(h.heading) * HELI_BOX_BACK, heading: h.heading, body: HELI_BODY });
    for (const [id, p] of this.peers) if (p.state.mode === 'heli') add(HELI_ID + id, heliPose(p.shown), this.groundAt(p.shown) + p.lift, id, false);
    const h = this.heli;
    if (h && h.wreck === null && !this.peerPilot() && (this.piloting || !h.parked)) add(-2, heliPose(h.state), h.state.y, null, this.piloting);
    for (const id of [...this.planeLast.keys()]) if (!seen.has(id)) this.planeLast.delete(id);
    this.planeSweeps = out;
  }

  private checkRunOver() {
    if (this.mode !== 'walk' || this.kaiju || this.driving || this.aboard || this.flight || this.tower || this.paused || this.dead !== null || !this.walkArea || this.inSanctuary()) return;
    const tr = this.traffic?.state;
    // 每台在動的車的實際速度：車流照車頭方向、滑行的照滑的方向、別人開的照車頭方向（shortcut: 別人倒車撞人會被當成往前，要準再讓他送有正負的車速）
    const forward = (pose: { heading: number }, v: number) => ({ x: Math.sin(pose.heading) * v, z: Math.cos(pose.heading) * v });
    const cars: { pose: { x: number; z: number; heading: number }; vel: Point; by: number | null; soft?: boolean }[] = [];
    const feet = this.feet();
    for (const c of tr?.cars ?? []) {
      if (!this.sameLevel(this.carLevelOf(c), feet)) continue; // 高架上下（S39）撞不到
      const sl = this.slides.get(c);
      const pose = carPose(tr!, c);
      if (sl) cars.push({ pose, vel: { x: sl.vx, z: sl.vz }, by: null, soft: isPedaled(c.variant) });
      // 地下道下面的車（S35）撞不到地面上的人
      else if (!c.free && c.v && carUnder(tr!, c) === this.walkUnder) cars.push({ pose, vel: forward(pose, c.v), by: null });
    }
    for (const [id, p] of this.peers) if (p.state.mode === 'drive' && p.state.speed && p.lift <= -0.05 === this.walkUnder && this.sameLevel(p.lift, feet)) cars.push({ pose: this.peerCarPose(p), vel: forward(p.shown, p.state.speed), by: id, soft: isPedaled(p.car?.variant ?? p.state.variant) });
    // 警車（S56-2）：直接開過來撞你
    if (this.sameLevel(feet, 0) && !this.walkUnder) for (const c of this.police.cruisers) if (Math.abs(c.state.speed) > 0.1) cars.push({ pose: c.state, vel: forward(c.state, c.state.speed), by: null });
    // 低飛、滑行中的小飛機（S65）與直升機（S97）：機身底在人高以內才算，自己開的撞不到自己（aboard 時不跑這裡）
    for (const h of this.planeSweeps) {
      if (h.mine || h.y - feet >= PLANE_HIT_LOW || h.y - feet <= -0.3) continue;
      const hit = planeSweep(this.eye, h.from, h.to, h.speed);
      if (!hit) continue;
      if (hit.kill) return this.die('hit', { by: h.by, how: 'car' });
      const q = landingSpot(hit.push!, this.walkBoxes, this.walkArea);
      this.eye.x = q.x;
      this.eye.z = q.z;
    }
    for (const { pose, vel, by, soft } of cars) {
      const hit = runOver(this.eye, pose, vel, soft); // 腳踏車、滑板車（S158）只推開
      if (!hit) continue;
      if (hit.kill) return this.die('hit', { by, how: 'car' });
      const q = landingSpot(hit.push!, this.walkBoxes, this.walkArea);
      // 被腳踏車、滑板車撞得夠快（S159）：跌倒往推開的方向滾一下，STUN_SECONDS 後才能走（不扣血）
      if (soft && (hit.toward ?? 0) > PEDAL_FALL) {
        const dx = q.x - this.eye.x;
        const dz = q.z - this.eye.z;
        const len = Math.hypot(dx, dz) || 1;
        this.tumble = { vx: (dx / len) * 0.6, vz: (dz / len) * 0.6, until: performance.now() / 1000 + STUN_SECONDS };
      }
      this.eye.x = q.x;
      this.eye.z = q.z;
    }
  }

  private die(cause: DeathCause, kill: Kill) {
    if (this.kaiju) return; // 變身怪獸無敵（S126）
    this.shove = null; // 被保鏢推到一半死掉（S195）：照死掉那套
    this.endRebuild(true);
    if (this.avatar) { clearSwimPose(this.avatar.root); setSwimRing(this.avatar.root, false); }
    this.aaGun = false;
    this.aaFiring = false;
    this.events.kill(kill);
    this.dropOdm();
    this.dead = 0;
    this.tumble = null;
    this.clearWanted(); // 死掉就不通緝了（S56）
    this.resetLoot(true); // 手上沒結帳的掉了，零元購來的也沒了（S160）
    this.rite = null;
    // 彈匣全部補滿、手上換回拳頭（S73 起七種武器一直都有、子彈無限；原本死掉槍全沒了要去武器店買）
    this.ammo = fullMags();
    this.reloading = null;
    this.weapon = 'punch';
    this.emitWeapon();
    this.stopAiming();
    this.keys.clear();
    this.tower = null;
    this.sync = null;
    this.railWalk = null; // 車站、軌道上死掉：loop 才輪得到 updateDeath（walkRail 排在它前面）
    this.leaveOffice(true); // OFFICE（S162）：復活在人行道
    this.armyRide = null; // 開軍隊的車被打爆（S126）
    this.gondolaWalk = null; // 纜車車廂裡死掉也一樣（S122）
    // 跳到一半被撞：屍體落回地上
    this.eye.y -= this.jumpY;
    this.jumpY = this.jumpV = 0;
    this.myPose = 'die';
    // 鏡頭從現在看的方向繞起
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    this.deathAngle = Math.atan2(-look.x, -look.z);
    if (this.hovered !== null) this.setHovered(null);
    this.events.death(cause);
  }

  // 死掉期間（S33）：人倒在原地播倒地動畫（第一人稱也畫出來），鏡頭拉高繞著屍體轉；DEATH_SECONDS 後在旁邊的人行道復活。
  // dt 是真實時間（慢動作只放慢世界，倒數照真的 4 秒）
  private updateDeath(dt: number) {
    this.dead! += dt;
    const body = new THREE.Vector3(this.eye.x, this.eye.y - EYE_HEIGHT, this.eye.z);
    const a = this.avatar;
    if (a) {
      a.root.visible = true;
      a.root.position.copy(body);
      setPose(a, 'die');
      a.mixer.update(dt * DEATH_SLOWMO);
    }
    const k = Math.min(1, this.dead! / DEATH_SECONDS);
    const ease = 1 - (1 - k) * (1 - k);
    const r = DEATH_CAM_FROM.r + (DEATH_CAM_TO.r - DEATH_CAM_FROM.r) * ease;
    const h = DEATH_CAM_FROM.h + (DEATH_CAM_TO.h - DEATH_CAM_FROM.h) * ease;
    this.deathAngle += DEATH_CAM_SPIN * dt;
    // 被建築擋住就拉近，不鑽進牆裡
    const want = new THREE.Vector3(body.x + Math.sin(this.deathAngle) * r, body.y + h, body.z + Math.cos(this.deathAngle) * r);
    const reach = clearDistance(body, want, this.buildingBoxes) / r;
    if (reach < 1) want.set(body.x + (want.x - body.x) * reach, want.y, body.z + (want.z - body.z) * reach);
    this.camera.position.copy(want);
    this.camera.lookAt(body.x, body.y + 0.15, body.z);
    if (this.dead! < DEATH_SECONDS) return;
    this.revive();
    if (this.raceRespawn()) return;
    if (this.warshipRespawn()) return;
    const p = sidewalkSpot(this.eye, this.layout!, this.walkBoxes, this.walkArea!);
    this.eye.x = p.x;
    this.eye.z = p.z;
    this.eye.y = this.groundAt(p, 0) + EYE_HEIGHT;
    // 鏡頭轉回水平看出去（死亡鏡頭是往下看屍體的）
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.eye.x + Math.sin(this.deathAngle + Math.PI), this.eye.y, this.eye.z + Math.cos(this.deathAngle + Math.PI));
  }

  // 佈局變了重新放藏槍點的槍（S35-2）：不在 city 群組，自己釋放
  // 停機坪（S35）：屋頂最高那棟的屋頂中央畫停機坪（在 city 群組，重建時一起清）；直升機第一次才放上去，之後停在哪就在哪
  private placeHeli(layout: CityLayout) {
    const pad = helipadBuilding(layout);
    if (!pad) return;
    const top = this.roofTop(pad);
    const deck = makeHelipad(Math.min(pad.size * 0.85, 2.2));
    deck.position.set(pad.x, top, pad.z);
    this.city.add(deck);
    if (!this.heli) return this.spawnHeli(pad);
    // 重建後腳下變高（建築長高）就抬上去
    const s = this.heli.state;
    s.y = Math.max(s.y, this.heliFloor(s));
  }

  // 飛機模型載好時，把已經放上去的直升機、小飛機換成模型（位置、姿態每格照 state 擺，殘骸照樣燒黑）。
  // shortcut: 別人正在開的那台照舊是拼的，等他下機再上機才換
  private swapAircraft() {
    const k = this.aircraft!;
    const swap = (cur: { obj: THREE.Object3D; wreck: number | null }, next: { obj: THREE.Object3D }) => {
      next.obj.rotation.order = 'YXZ';
      next.obj.position.copy(cur.obj.position);
      next.obj.rotation.copy(cur.obj.rotation);
      next.obj.visible = cur.obj.visible;
      if (cur.wreck !== null) burn(next.obj);
      dropModel(this.scene, cur.obj);
      this.scene.add(next.obj);
      Object.assign(cur, next);
    };
    if (this.heli) swap(this.heli, makeHeli(k.heli));
    if (this.plane) swap(this.plane, makeSmallPlane(k.plane));
  }

  // 在停機坪上放一台新的直升機（第一次、被擊落後換新）
  private spawnHeli(pad: Building) {
    if (this.heli) dropModel(this.scene, this.heli.obj);
    const m = makeHeli(this.aircraft?.heli);
    m.obj.rotation.order = 'YXZ';
    this.scene.add(m.obj);
    this.heli = { ...m, state: { x: pad.x, y: this.roofTop(pad), z: pad.z, heading: 0, vx: 0, vz: 0, vy: 0, spin: 0, roll: 0 }, spin: 0, wreck: null, parked: true };
    this.updateWalkBoxes();
  }

  // 停著（含殘骸）的直升機擋人、擋車的方框；在飛、自己在開時 null
  private parkedHeliBox(r: number): Box | null {
    const h = this.heli;
    return h && h.parked ? heliBox(h.state, r) : null;
  }

  /** 直升機被擊落（S35）：殘骸燒黑往下掉、HELI_RESPAWN 秒後停機坪上換一台新的；自己在開的話人也陣亡。 */
  private shootDownHeli(kill: Kill = { by: null, how: 'crash' }) {
    const h = this.heli;
    if (!h || h.wreck !== null) return;
    h.wreck = HELI_RESPAWN;
    burn(h.obj);
    if (!this.piloting) return;
    this.piloting = false;
    // 屍體落在下面的地面或屋頂上
    const s = h.state;
    this.eye.set(s.x, this.heliFloor(s) + EYE_HEIGHT, s.z);
    this.die('hit', kill);
  }

  // 直升機腳下最高的地面或屋頂（機身範圍內，藍圖樓層不算）
  private heliFloor = (p: Point & { y?: number }) => {
    let top = this.groundAt(p, p.y); // 有高度的（手榴彈、直升機）照自己的高度選層（S39 橫貫線底下的街道）
    for (const b of this.layout?.buildings ?? []) {
      if (b.builtFloors <= 0) continue;
      const h = b.size / 2 + HELI_RADIUS;
      if (Math.abs(p.x - b.x) < h && Math.abs(p.z - b.z) < h) top = Math.max(top, this.roofTop(b));
    }
    return top;
  };

  // 直升機會不會撞到東西：比自己高的建築、路燈桿、紅綠燈桿、樹幹、花台（使用者要撞到任何東西都影響飛行）；
  // 照機頭、機身中心、機尾三個點算（只看中心的話機頭會插進建築裡，實測抓到）
  private heliBlocked = (p: Point, y: number, heading: number) => {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    return HELI_POINTS.some((d) => {
      const q = { x: p.x + fx * d, z: p.z + fz * d };
      if (this.heliFloor(q) > y + LAND_GAP) return true;
      if (this.railHit(q, y, HELI_TOP, HELI_PROP_R)) return true;
      return this.shotProps.some((s) => y < s.top && q.x > s.box.minX - HELI_PROP_R && q.x < s.box.maxX + HELI_PROP_R && q.z > s.box.minZ - HELI_PROP_R && q.z < s.box.maxZ + HELI_PROP_R);
    });
  };

  // 飛機、直升機撞高架鐵路（S99，使用者回報飛機穿過柱子與軌道）：橋墩柱（柱頂以下）與道床（軌面下 RAIL_DECK 到軌面上 RAIL_TOP）。
  // 機身底在 y、高 top，pad 是機身半寬。shortcut: 市區柱頂伸向軌道的橫樑、高架站的月台與雨棚沒算，要準再照 addRail 的方塊算
  private railHit(p: Point, y: number, top: number, pad: number) {
    for (const r of this.railways) {
      for (const q of r.pillars) if (y < q.y && Math.hypot(p.x - q.cx, p.z - q.cz) < RAIL_PIER / 2 + pad) return true;
      // 路線每 1 取一點，照最近的點量會多算最多半格寬
      for (const q of r.pts) if (q.y > 0 && y < q.y + RAIL_TOP && y + top > q.y - RAIL_DECK && Math.hypot(p.x - q.x, p.z - q.z) < BED_HALF + pad + 0.5) return true;
    }
    return false;
  }

  // 停著的直升機旁邊、按 F 上得去：走路（含站在頂樓）、跟機身差不多高
  private nearHeli() {
    const h = this.heli;
    if (!h || h.wreck !== null || this.aboard || this.peerPilot() || this.driving || this.dead !== null || this.flight || (this.tower && this.tower.phase !== 'roof')) return false;
    const s = h.state;
    return Math.hypot(s.x - this.eye.x, s.z - this.eye.z) < HELI_ENTER && Math.abs(this.eye.y - EYE_HEIGHT - s.y) < 0.5 && grounded(s, this.heliFloor);
  }

  private boardHeli() {
    this.stopAiming();
    this.tower = null;
    this.sync = null;
    this.piloting = true;
    this.heliLook = { yaw: 0, pitch: 0 };
    this.keys.clear();
    this.jumpY = this.jumpV = 0;
    if (this.hovered !== null) this.setHovered(null);
  }

  // 下機（要著陸才行）：站到機身左邊；停在屋頂上就是站在那棟頂樓（可以搭電梯下樓），地上被擋就推出去
  private leaveHeli() {
    const s = this.heli!.state;
    if (!grounded(s, this.heliFloor)) return this.bailOut(s);
    this.piloting = false;
    this.standBesideHeli(s);
  }

  // 下機：站到機身左邊；停在屋頂上就是站在那棟頂樓（可以搭電梯下樓），地上被擋就推出去
  private standBesideHeli(s: HeliState) {
    this.keys.clear();
    const out = { x: s.x + Math.cos(s.heading) * HELI_EXIT, z: s.z - Math.sin(s.heading) * HELI_EXIT };
    const roof = this.layout?.buildings.find((b) => b.builtFloors > 0 && Math.abs(s.x - b.x) < b.size / 2 && Math.abs(s.z - b.z) < b.size / 2 && Math.abs(this.roofTop(b) - s.y) < 0.05);
    if (roof) this.standOnRoof(roof, out);
    else {
      const p = landingSpot(out, this.walkBoxes, this.walkArea!);
      this.eye.set(p.x, this.groundAt(p) + EYE_HEIGHT, p.z);
    }
    this.avatar?.root.rotation.set(0, s.heading, 0);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.eye.x + Math.sin(s.heading), this.eye.y, this.eye.z + Math.cos(s.heading));
  }

  // 空中跳機（使用者要求）：從機身左邊出去、帶著直升機的速度自由落體（可以開傘，同頂樓跳下）；直升機沒人開會掉下去墜毀
  private bailOut(s: HeliState) {
    this.piloting = false;
    this.riding = null;
    this.keys.clear();
    const fall = { x: s.x + Math.cos(s.heading) * HELI_JUMP_OUT, z: s.z - Math.sin(s.heading) * HELI_JUMP_OUT, y: s.y, vx: s.vx, vz: s.vz, vy: 0, chute: false };
    this.tower = { phase: 'air', fall };
    this.eye.set(fall.x, fall.y + EYE_HEIGHT, fall.z);
    this.avatar?.root.rotation.set(0, s.heading, 0);
  }

  // 小飛機（S40-3）放到停機坪：第一次有機場才建；機場搬了（城市變大變小）而且沒人在開就搬回去；沒有機場就收掉
  private placePlane() {
    const ap = this.highway?.airport;
    if (!ap) {
      if (this.plane && !this.flying) {
        dropModel(this.scene, this.plane.obj);
        this.plane = null;
      }
      return;
    }
    const key = `${ap.stand.x},${ap.stand.z}`;
    if (this.plane?.standKey === key || this.flying) return;
    if (!this.plane) {
      this.plane = { ...makeSmallPlane(this.aircraft?.plane), state: { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 0 }, wreck: null, standKey: key, idle: 0 };
      this.plane.obj.rotation.order = 'YXZ';
      this.scene.add(this.plane.obj);
    }
    this.plane.standKey = key;
    this.plane.state = { x: ap.stand.x, y: 0, z: ap.stand.z, heading: ap.stand.heading, pitch: 0, roll: 0, speed: 0 };
  }

  // 別人在開的小飛機（同時只有一台，同直升機）
  private peerPlane(): Peer | null {
    for (const p of this.peers.values()) if (p.state.mode === 'plane') return p;
    return null;
  }

  // 走到停著的小飛機旁邊（不是殘骸、沒人在開）
  private nearPlane() {
    const pl = this.plane;
    if (!pl || pl.wreck !== null || this.flying || this.aboard || this.driving || this.dead !== null || this.flight || this.tower || this.peerPlane()) return false;
    const s = pl.state;
    return Math.hypot(s.x - this.eye.x, s.z - this.eye.z) < PLANE_ENTER && s.y - this.groundAt(s, s.y) < 0.05 && Math.abs(this.feet() - s.y) < 0.4;
  }

  private boardPlane() {
    this.stopAiming();
    this.flying = true;
    this.heliLook = { yaw: 0, pitch: 0 };
    this.keys.clear();
    this.jumpY = this.jumpV = 0;
    if (this.hovered !== null) this.setHovered(null);
  }

  // F 下機：在地上站到機身左邊，在空中跳機（同直升機，可以開傘；飛機沒人開會往下滑）
  private leavePlane() {
    const s = this.plane!.state;
    this.flying = false;
    if (s.y - this.groundAt(s, s.y) > 0.05) return this.bailOut({ ...s, vx: Math.sin(s.heading) * s.speed, vz: Math.cos(s.heading) * s.speed } as unknown as HeliState);
    this.keys.clear();
    let p = landingSpot({ x: s.x + Math.cos(s.heading) * PLANE_EXIT, z: s.z - Math.sin(s.heading) * PLANE_EXIT }, this.walkBoxes, this.walkArea!);
    if (this.highway) p = keepOnRoad(this.highway, p, PLAYER_RADIUS, s.y);
    this.eye.set(p.x, this.groundAt(p, s.y) + EYE_HEIGHT, p.z);
    this.avatar?.root.rotation.set(0, s.heading, 0);
  }

  // 飛機撞到建築（蓋好的樓層、機場的航廈塔台）
  private planeBlocked = (p: Point, y: number) => {
    for (const b of this.layout?.buildings ?? []) {
      const h = b.size / 2 + 0.6;
      if (b.builtFloors > 0 && Math.abs(p.x - b.x) < h && Math.abs(p.z - b.z) < h && this.roofTop(b) > y + 0.1) {
        this.planeHit = b;
        return true;
      }
    }
    if (this.railHit(p, y, PLANE_TOP, 0.6)) return true;
    return !!this.highway?.airport?.blocks.some((q) => q.height > y && p.x > q.box.minX - 0.6 && p.x < q.box.maxX + 0.6 && p.z > q.box.minZ - 0.6 && p.z < q.box.maxZ + 0.6);
  };

  private planeStep(input: PlaneInput, dt: number) {
    const pl = this.plane!;
    const w = this.walkArea!;
    const bounds = { minX: w.minX - PLANE_ROAM, maxX: w.maxX + PLANE_ROAM, minZ: w.minZ - PLANE_ROAM, maxZ: w.maxZ + PLANE_ROAM };
    this.planeHit = null;
    const step = stepPlane(pl.state, input, dt, (p, y) => this.heliFloor({ ...p, y }), this.planeBlocked, bounds);
    pl.state = step.state;
    // 撞樓那棟倒塌（S63）：自己開的送給大家；沒人開滑過去撞的每個人城裡各自算（同墜機），不送
    const hit = this.planeHit as Building | null; // planeBlocked 在 stepPlane 裡設，TS 看不出來
    if (step.crashed && hit) this.collapse(hit.key, null, this.flying, step.state.heading);
    return step.crashed;
  }

  // 開飛機：W／S 油門、A／D 轉彎、空白鍵拉起、Shift 壓低；鏡頭跟直升機一樣在機尾後上方（滑鼠繞著看）
  private flyPlane(dt: number) {
    const [fw, st] = moveInput(this.keys);
    const climb = (this.keys.has('Space') ? 1 : 0) - (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1 : 0);
    if (this.planeStep({ throttle: Math.sign(fw), turn: -Math.sign(st), climb }, dt)) return this.crashPlane({ by: null, how: 'crash' });
    this.followHeli(this.plane!.state, dt, PLANE_CAM);
  }

  /**
   * 飛機撞樓倒塌（S63）：那棟壓成瓦礫、揚起灰塵，旁邊的人被砸（照 crushDamage，各自的分頁算自己）；已經在倒的不重來。
   * by 是撞的人的連線編號（自己撞的、沒人開的是 null），send 是要不要送給大家（takeCollapses），heading 是往哪邊歪。
   */
  collapse(key: string, by: number | null, send = false, heading = Math.random() * Math.PI * 2) {
    const hold = by === null ? (this.kaiju || this.npc ? -1 : undefined) : this.kaijuOf(by);
    const lm = this.landmarks.get(key);
    if (lm) {
      // 城外地標：一樣倒、揚灰，不砸人（shortcut）
      if (this.collapses.has(key)) return;
      this.collapses.set(key, { at: performance.now() / 1000, dir: heading, hold });
      if (send) this.myCollapses.push(key);
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = lm.r * (0.3 + Math.random() * 0.6);
        this.addPuff(new THREE.Vector3(lm.x + Math.cos(a) * r, lm.y + Math.random() * Math.min(lm.top, 2), lm.z + Math.sin(a) * r), 0.4 + Math.random() * 0.4, 4 + Math.random() * 2, '#a89f92');
      }
      this.resThreats.push({ x: lm.x, z: lm.z, r: lm.r + HURT_REACH * 2 });
      return;
    }
    const b = this.layout?.buildings.find((x) => x.key === key);
    if (!b || b.floors <= 0 || this.collapses.has(key)) return;
    this.collapses.set(key, { at: performance.now() / 1000, dir: heading, hold });
    if (send) this.myCollapses.push(key);
    const h = b.builtFloors * FLOOR_HEIGHT;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = b.size * (0.3 + Math.random() * 0.5);
      this.addPuff(new THREE.Vector3(b.x + Math.cos(a) * r, PLATE_TOP + Math.random() * Math.min(h, 2), b.z + Math.sin(a) * r), 0.3 + Math.random() * 0.3, 4 + Math.random() * 2, '#a89f92');
    }
    this.resThreats.push({ x: b.x, z: b.z, r: b.size / 2 + HURT_REACH * 2 });
    if (this.trafficHost) for (const p of this.residentTargets()) if (crushDamage(b, p)) this.hitResident(p.id, false); // 居民由主機定案
    this.crushSelf(b, by);
  }

  // 自己被倒下來的樓砸到：在那棟的頂樓、電梯裡一定死；走路時照離牆多遠（開車、載具上、聖地裡不算）
  private crushSelf(b: Building, by: number | null) {
    if (this.mode !== 'walk' || this.dead !== null || this.kaiju) return; // 變身中不算：巨人爆炸、怪獸踩倒身邊的樓會把人形的血扣光，變回人就死（S188 使用者回報）
    const kill: Kill = { by, how: 'collapse' };
    const t = this.tower;
    if (t && t.phase !== 'air' && t.b.key === b.key) {
      this.hp = 0;
      this.events.hp(0, true);
      return this.die('hit', kill);
    }
    if (t || this.driving || this.aboard || this.flight || this.inSanctuary()) return;
    const d = crushDamage(b, this.eye);
    if (!d) return;
    this.hp = d === 'dead' ? 0 : Math.max(0, this.hp - d);
    this.hurtAt = performance.now() / 1000;
    this.events.hp(this.hp, true);
    if (!this.hp) this.die('hit', kill);
  }

  /** 別人送的倒塌 key 認不認得：城外地標（S128 起；城裡的建築由 CityView 照佈局判斷）。 */
  hasLandmark(key: string) {
    return this.landmarks.has(key);
  }

  /** 自己撞倒的建築單號，交給 CityView 放進狀態的 cl。 */
  takeCollapses() {
    const c = this.myCollapses;
    this.myCollapses = [];
    return c;
  }

  // 每格照 collapseShape 把倒塌中那幾棟的 instance 壓扁（以地面為軸、往 dir 歪）；重建好放回原本的矩陣、移掉
  private updateCollapses() {
    if (!this.collapses.size) return;
    const now = performance.now() / 1000;
    const shapes = new Map<string, THREE.Matrix4 | null>();
    for (const [key, c] of this.collapses) {
      const b = this.layout?.buildings.find((x) => x.key === key);
      if (c.hold !== undefined) {
        // 怪獸還在：停在瓦礫；變回人（或離開）了就從瓦礫開始長回來
        const alive = c.hold === -1 ? !!this.kaiju || !!this.npc : (this.peers.get(c.hold)?.state.kaiju ?? 0) > 0;
        if (alive) c.at = Math.max(c.at, now - COLLAPSE_FALL - 1); // 倒完就停在瓦礫那段，不往重建走
        else {
          c.at = Math.min(c.at, now - COLLAPSE_FALL - RUBBLE_SECONDS);
          c.hold = undefined;
        }
      }
      const s = collapseShape(now - c.at);
      const lm = this.landmarks.get(key);
      if (!s || (!b && !lm)) {
        this.collapses.delete(key);
        shapes.set(key, null);
        continue;
      }
      const pivot = b ? new THREE.Vector3(b.x, PLATE_TOP, b.z) : new THREE.Vector3(lm!.x, lm!.y, lm!.z);
      const axis = new THREE.Vector3(Math.cos(c.dir), 0, -Math.sin(c.dir)); // 往 heading 那邊倒（繞機頭右手邊的軸）
      shapes.set(key, new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z)
        .multiply(new THREE.Matrix4().makeRotationAxis(axis, s.tilt))
        .multiply(new THREE.Matrix4().makeScale(1, s.squash, 1))
        .multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z)));
    }
    const m = new THREE.Matrix4();
    for (const { mesh, owners } of this.layers) {
      let base = this.collapseBase.get(mesh);
      let changed = false;
      owners.forEach((b, i) => {
        if (!shapes.has(b.key)) return;
        const shape = shapes.get(b.key)!;
        if (!base) this.collapseBase.set(mesh, (base = new Map()));
        let orig = base.get(i);
        if (!orig) {
          if (!shape) return; // 這個 mesh 是重建城市後新建的，沒壓過
          mesh.getMatrixAt(i, (orig = new THREE.Matrix4()));
          base.set(i, orig);
        }
        mesh.setMatrixAt(i, shape ? m.multiplyMatrices(shape, orig) : orig);
        if (!shape) base.delete(i);
        changed = true;
      });
      if (changed) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    }
    for (const p of this.props) p.visible = !this.dimmed.has(p.userData.owner) && !this.collapses.has(p.userData.owner); // 起重機、旗子跟著倒
    // 城外地標：整組照倒塌形狀壓扁（群組的父層是單位矩陣，形狀是世界座標），長回來就放回原本的矩陣
    for (const [key, shape] of shapes) {
      const o = this.landmarks.get(key)?.obj;
      if (!o) continue;
      let orig = this.landmarkBase.get(o);
      if (!orig) {
        if (!shape) continue;
        o.updateMatrix();
        this.landmarkBase.set(o, (orig = o.matrix.clone()));
        o.matrixAutoUpdate = false;
      }
      if (shape) o.matrix.multiplyMatrices(shape, orig);
      else {
        o.matrix.copy(orig);
        o.matrixAutoUpdate = true;
        this.landmarkBase.delete(o);
      }
      o.matrixWorldNeedsUpdate = true;
    }
  }

  // 墜毀：爆炸、燒黑變殘骸，PLANE_RESPAWN 秒後停機坪換一台；自己在開的話陣亡
  private crashPlane(kill: Kill) {
    const pl = this.plane;
    if (!pl || pl.wreck !== null) return;
    const s = pl.state;
    this.boom(new THREE.Vector3(s.x, s.y + 0.4, s.z));
    pl.wreck = PLANE_RESPAWN;
    pl.state = { ...s, y: this.heliFloor(s), speed: 0, pitch: 0, roll: 0 };
    burn(pl.obj);
    // 坐在上面的乘客（S64）：駕駛跳機或斷線後飛機在自己城裡滑下去墜毀，還沒跳機就跟著陣亡（同直升機）
    if (this.riding?.kind === 'plane') {
      this.riding = null;
      this.eye.set(s.x, pl.state.y + EYE_HEIGHT, s.z);
      return this.die('hit', kill);
    }
    if (!this.flying) return;
    this.flying = false;
    this.eye.set(s.x, pl.state.y + EYE_HEIGHT, s.z);
    this.die('hit', kill);
  }

  // 每格：沒人開還在空中就往下滑（落地太猛照樣墜毀）；殘骸倒數完換新的；別人在開時藏起來；擺模型、轉螺旋槳
  private updatePlane(dt: number) {
    const pl = this.plane;
    if (!pl) return;
    if (pl.wreck !== null) {
      pl.wreck -= dt;
      if (pl.wreck <= 0) {
        dropModel(this.scene, pl.obj);
        this.plane = null;
        return this.placePlane();
      }
    }
    const other = !this.flying && this.peerPlane();
    pl.obj.visible = !other;
    if (other) return;
    const s = pl.state;
    if (!this.flying && pl.wreck === null && this.walkArea && s.y - this.heliFloor(s) > 0.05 && this.planeStep({ throttle: 0, turn: 0, climb: -0.4 }, dt)) this.crashPlane({ by: null, how: 'crash' });
    // 沒人開、停在停機位以外的地方（落在草地、屋頂上走不到）：PLANE_RETURN 秒後回停機位（審查抓到：不然整局再也開不到）
    const stand = this.highway?.airport?.stand;
    const away = !this.flying && pl.wreck === null && !!stand && Math.hypot(pl.state.x - stand.x, pl.state.z - stand.z) > 1 && pl.state.y - this.heliFloor(pl.state) < 0.05;
    pl.idle = away ? pl.idle + dt : 0;
    if (pl.idle > PLANE_RETURN && stand) {
      pl.idle = 0;
      pl.state = { x: stand.x, y: 0, z: stand.z, heading: stand.heading, pitch: 0, roll: 0, speed: 0 };
    }
    const t = pl.state;
    pl.obj.position.set(t.x, t.y, t.z);
    pl.obj.rotation.set(-t.pitch, t.heading, -t.roll); // 機頭朝 +z；轉左（roll 正）時左翼（+x）往下
    pl.prop.rotation.z += (this.flying ? 30 + t.speed * 3 : 0) * dt;
    stepGear(pl.gear, t.y - this.heliFloor(t), dt);
  }

  // 別人不開了：自己城裡那台搬到他畫出來的最後位置（在空中就照沒人開的往下滑）
  private takePlaneFrom(p: Peer) {
    const pl = this.plane;
    if (!pl || this.flying || pl.wreck !== null) return;
    pl.state = { x: p.shown.x, y: this.groundAt(p.shown, p.state.level ?? undefined) + p.lift, z: p.shown.z, heading: p.shown.heading, pitch: 0, roll: 0, speed: p.lift > 0.05 ? 12 : 0 };
  }

  // 碼頭與船（S139）：照 seaLayout 放碼頭（沒有沙灘、不是遊玩模式就收掉）；模型載好才畫棧板、放船。
  // 碼頭搬了（城市變大變小）而且沒人在開才把船搬回停靠位置
  setPeerSea(id:number,raw:unknown) { this.seaLife?.receive(id,raw); }
  /** 別人的軍艦資料（S147）：p 是他的請求（主機處理）；h 是主機的狀態（只認目前的主機）。 */
  setPeerWarship(id: number, raw: unknown) {
    if (!raw || typeof raw !== 'object') return;
    const r = raw as { p?: unknown; h?: unknown };
    const req = parseRequest(r.p);
    if (req) {
      const cur = this.warshipPeers.get(id);
      // 第一次收到：已經用過的流水號不算（不然晚進來的人一出現就開火、裝填一次）
      this.warshipPeers.set(id, cur ? { ...cur, req } : { req, last: { fire: req.fire, load: req.load, eject: req.eject, sig: req.sig, dmg: req.dmg } });
    }
    if (r.h !== undefined && id === this.seaHostId && !this.trafficHost) this.warshipRemote = parseHost(r.h) ?? this.warshipRemote;
  }

  private updateSeaLife(dt:number) {
    const b=this.suburbs?.beach,area=this.walkArea;
    if(!PLAY||!b||!area)return;
    if(!this.seaLife){
      this.seaLife=new SeaLife(this.container,e=>this.seaAction(e),(name,killer)=>this.events.seaDefeated?.(name,killer),kind=>{if(this.nearBeach&&!this.covered)this.events.seaSound?.(kind);},(kind,monster)=>{if(this.nearBeach&&!this.covered)this.events.seaAlert?.(kind,monster);});
      this.scene.add(this.seaLife.root);
    }
    this.seaLife.setAuthority(this.seaHostId);
    const targets:SeaTarget[]=[];
    if(this.mode==='walk'&&this.dead===null&&!this.seaPilot){const ws=this.interior&&this.warship;const p=ws?ws:this.boating?.state??this.eye;const atSea=inSea(this.suburbs!,p)&&this.feet()<=SEA_Y+6;const me=atSea?{x:p.x,z:p.z,y:SEA_Y}:this.seaMe();const air=!atSea&&(this.flying||this.piloting||!!this.armyRide?.plane)&&me.y-this.groundAt(me,0)>1;targets.push({id:this.connId??0,x:me.x,z:me.z,y:atSea?undefined:me.y,air,stars:this.wanted.stars,atSea,boat:!!this.boating});} // 在軍艦房間裡（地圖底下，S147）算在軍艦上
    for(const[id,p]of this.peers)if(id>=0&&p.state.mode!=='off'&&p.state.mode!=='orbit'&&p.state.pose!=='die')targets.push({id,...(p.state.level===ROOM_Y&&this.warship?{x:this.warship.x,z:this.warship.z}:{x:p.shown.x,z:p.shown.z}),y:(p.state.level??this.groundAt(p.shown,0))+p.lift,air:(p.state.mode==='heli'||p.state.mode==='plane'||p.state.mode==='carride')&&p.lift>1,stars:p.state.stars,atSea:inSea(this.suburbs!,p.shown)&&(p.state.level??this.groundAt(p.shown,0))+p.lift<=SEA_Y+6,boat:p.state.mode==='boat'});
    const ships:Pose[] = this.boats.filter(b=>b.wreck===null&&!this.peerBoat(b.dock.slot)).map(b=>({...b.state,body:BOATS[b.kind].body}));
    for(const p of this.peers.values())if(p.boat)ships.push({...p.shown,body:BOATS[p.boat.kind].body});
    this.seaLife.tick(Math.min(dt,0.05),this.trafficHost,this.connId??0,targets,b,area,this.port,this.gameDay(),this.clockMinute(),this.mode==='walk',this.pixelOn,this.pier?pierBoxes(this.pier):[],ships,this.nightness());
    if (this.mode==='walk' && !this.inVehicle && !this.seaPilot && this.dead===null && this.swimmingAt(this.eye,this.feet())) {
      const p=slideSeaBodies(this.eye,this.eye,this.seaLife.swimBodies(),PLAYER_RADIUS);
      this.eye.x=p.x;this.eye.z=p.z;
    }
    this.watchSeaPilot();
  }

  // 海軍砲彈打中（S145，2026-11-16 使用者覺得太快被打死）：火箭的一半，開船時兩發才沉，走路兩發倒地
  private navyHit() {
    const b=this.boating;
    if(b){if(++this.navyDents>=2)this.sinkBoat(b,null);else{this.shake=Math.max(this.shake,SHAKE*2);b.state.speed*=0.5;}return;}
    this.takeHit(-1,'rocket',true,NAVY_DAMAGE,'shell');
  }

  // 自己在哪（腳底或載具底的世界座標）：海怪打陸上、空中的人用（2026-11-17）
  private seaMe(): { x: number; y: number; z: number } {
    const air = (this.flying && this.plane?.state) || (this.piloting && this.heli?.state) || this.armyRide?.plane;
    if (air) return { x: air.x, y: air.y, z: air.z };
    const car = this.armyRide?.drive ?? this.driving?.state;
    if (car) return { x: car.x, y: this.feet(), z: car.z };
    return { x: this.eye.x, y: this.feet(), z: this.eye.z };
  }

  private seaAction(e:SeaEvent) {
    if(this.seaPilot||this.mode!=='walk'||this.dead!==null||!this.suburbs)return;
    if(!inSea(this.suburbs,this.eye)||this.feet()>SEA_Y+6){
      // 陸上、空中（2026-11-17 使用者：海怪也打路上、空中的人）：只有海怪的吐彈與怪蝠打得到，落在身旁 3.5、上下 4 內才算（同海上）
      const me=this.seaMe();
      const r=this.flying||this.piloting||this.armyRide?.plane?6:3.5; // 飛機、直升機機身大、怪蝠追撞時主機看到的位置慢一點，範圍放寬
      if(e.kind==='shell'&&e.monster!==undefined&&e.owner===(this.connId??0)&&Math.hypot(me.x-e.x,me.z-e.z)<r&&Math.abs(me.y-(e.y??SEA_Y))<r+0.5)this.takeHit(-1,'rocket',true,undefined,'shell');
      return;
    }
    const me=this.boating?.state??this.eye,d=Math.hypot(me.x-e.x,me.z-e.z);
    const own=e.owner===(this.connId??0);
    if(e.kind==='shell'&&own&&e.monster===undefined){if(d<NAVY_HIT)this.navyHit();}
    else if(e.kind==='shell'&&own&&d<3.5)this.monsterSwimHit('rocket');
    if(e.kind==='sink'&&own&&d<6&&this.boating)this.sinkBoat(this.boating,{by:null,how:'rocket'});
    if(e.kind==='grab'&&own){this.shake=Math.max(this.shake,SHAKE);if(this.boating)this.boating.state.speed*=0.1;}
    if(e.kind==='wave'&&d<14){
      this.shake=Math.max(this.shake,SHAKE);
      const b=this.boating;
      if(b){const distance=Math.max(0.1,d),push=(14-d)*0.5;const p={x:b.state.x+(b.state.x-e.x)/distance*push,z:b.state.z+(b.state.z-e.z)/distance*push};Object.assign(b.state,keepAfloat(this.suburbs.beach!,p,b.state.heading,BOATS[b.kind].body));b.state.speed*=0.35;}
      else if(d<7)this.monsterSwimHit('rifle');
    }
  }

  private monsterSwimHit(weapon: 'rifle' | 'rocket') {
    if (this.paused) return;
    if (this.swimmingAt(this.eye, this.feet()) && !this.inVehicle) {
      if (this.swimState.ring > 0) {
        this.swimState = hitSwimRing(this.swimState);
        this.shake = Math.max(this.shake, SHAKE);
        this.events.seaSound?.('splash');
        return;
      }
      this.takeHit(-1, weapon, true, 25);
      return;
    }
    this.takeHit(-1, weapon, true);
  }

  private updateSwimming(dt: number) {
    const active = this.mode === 'walk' && this.dead === null && !this.inVehicle && !this.flight && !this.kaiju && !this.seaPilot && this.swimmingAt(this.eye, this.feet());
    const deep = active && !!this.suburbs && !inShallow(this.suburbs, this.eye);
    this.swimState = stepSwimming(this.swimState, this.paused ? 0 : dt, deep, !active, this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const status: SwimStatus | null = active ? { ring: this.swimState.ring, stamina: Math.ceil(this.swimState.stamina / SWIM_SECONDS * 100), drowning: 0, deep } : null;
    const hint = JSON.stringify(status);
    if (hint !== this.swimHint) { this.swimHint = hint; this.events.swim?.(status); }
    if (active && deep && this.swimState.ring === 0 && this.swimState.stamina <= 0) {
      this.hp = 0;
      this.events.hp(0, true);
      this.die('drown', { by: null, how: 'drown' });
    }
  }

  private updateSeaCombat(dt: number) {
    if (!PLAY) return;
    if (!this.seaCombat && this.port) {
      // 落點照地面、屋頂、海面（S146 起打得到陸地）：海上是海面，其他照 heliFloor（含屋頂，打到樓炸在樓上）
      this.seaCombat = new SeaCombat(this.container, arc => this.seaShellHit(arc), kind => this.events.seaSound?.(kind), url => loadMeshes(new GLTFLoader(), url), (p, y) => {
        const beach = this.suburbs?.beach;
        const ground = this.heliFloor({ ...p, y });
        return beach && shellInWater(beach, p) ? Math.max(ground, SHELL_SEA_Y) : ground;
      });
      this.scene.add(this.seaCombat.root);
    }
    const combat = this.seaCombat;
    if (!combat) return;
    combat.sync(this.port);
    if (this.mode !== 'walk' || this.dead !== null) combat.stop();
    combat.step(dt, this.seaAim());
    combat.warning(this.mode === 'walk' && (inPort(this.port, this.eye) || !!this.seaLife?.warning), this.pixelOn, this.nightShown);
  }

  private fireCannon() {
    // 軍艦砲塔（S147）：只存 1 發，沒彈要到船尾彈藥艙口裝填；小船的船砲（boating）不受影響
    const turret = !!this.warship && !!this.seaCombat?.active; // 操作軍艦砲塔（開小船時 seaCombat 不是 active，同 d1dad62）
    if (turret && this.warshipAmmo() < 1) return this.flashWarshipHud('砲膛沒彈 · 裝填手要從彈藥架取彈、到砲尾退彈殼再送彈（按 G 叫人裝填）');
    if (!this.seaCombat?.fire()) return;
    // 軍艦是軍方的，開砲不算海上攻擊（2026-11-16 使用者決定，不然一開砲海軍就來打自己的軍艦）；小船照 S142 算
    if (!turret) return this.crime('seaAttack');
    this.warshipReq = { ...this.warshipReq, fire: this.warshipReq.fire + 1 };
    this.ammoHold = { ammo: 0, until: performance.now() / 1000 + 2 };
  }

  // ---- 會開的軍艦（S147，規則見 warship.ts） ----

  /** 每格：主機算（不是主機照收到的平滑跟上）、照軍艦擺 port.ship（甲板、舷梯、碰撞都看它）、甲板上的人跟著船、船身與砲塔、沉船、訊號、狀態列。 */
  private updateWarship(dt: number) {
    const port = this.port;
    const beach = this.suburbs?.beach;
    if (!PLAY || !port || !beach || !this.walkArea) {
      this.warship = null;
      return;
    }
    const first = !this.warship;
    if (!this.warship) this.warship = freshWarship(port.dock);
    const now = performance.now() / 1000;
    if (this.ammoHold && now > this.ammoHold.until) this.ammoHold = null;
    // 站在甲板上、掌舵、操作艦砲：記下在船上的位置，船動完照它放回去（同列車車廂）
    const riding = this.mode === 'walk' && this.dead === null && !this.flight && !this.interior && onDeck(port, this.eye) && Math.abs(this.feet() - port.ship.deckY) < 0.6;
    const crew = riding || !!this.interior; // 船上的人（甲板上或房間裡）
    if (crew) this.crewAt = now;
    const local = riding ? shipLocal(port.ship, this.eye) : null;
    const h0 = port.ship.heading;
    const [fw, st] = this.atHelm && !this.paused ? moveInput(this.keys) : [0, 0];
    this.warshipReq = { ...this.warshipReq, helm: this.atHelm, throttle: Math.sign(fw), steer: -Math.sign(st), act: this.myAct(), prog: this.loadHold / LOAD_SECONDS, ...(this.aaGun ? this.aaAim : { aimH: this.seaCombat?.heading ?? 0, aimE: this.seaCombat?.elevation ?? 0, aimD: 0 }) };
    this.updateLoading(dt, now);
    this.animateBreech();
    if (this.trafficHost) this.warship = this.hostWarship(dt, port, beach);
    else if (this.warshipRemote) {
      // 不是主機：平滑跟上主機送的位置（每秒十則）；差太多直接跳過去
      const r = this.warshipRemote;
      const cur = this.warship;
      const k = Math.min(1, dt * 6);
      const jump = Math.hypot(r.x - cur.x, r.z - cur.z) > 6;
      const dh = Math.atan2(Math.sin(r.heading - cur.heading), Math.cos(r.heading - cur.heading));
      this.warship = { ...r, x: jump ? r.x : cur.x + (r.x - cur.x) * k, z: jump ? r.z : cur.z + (r.z - cur.z) * k, heading: jump ? r.heading : cur.heading + dh * k };
    }
    const w = this.warship;
    if (this.atHelm && w.helm !== null && w.helm !== (this.connId ?? 0)) {
      this.atHelm = false;
      if (this.helmFromRoom) { this.helmFromRoom = false; this.enterRoom('turret', 'helm'); }
      this.flashWarshipHud('別人先掌舵了');
    }
    Object.assign(port.ship, shipPose(w), { docked: w.docked });
    // 沉了：爆炸、船上的人（甲板、掌舵、砲塔室）全部陣亡（2026-11-17 使用者：原本落海還活著，砲艙裡的人半血沒事），60 秒後碼頭換一艘
    if (w.sunk !== null && !this.wasSunk) {
      this.boom(new THREE.Vector3(w.x, SEA_Y + 1, w.z));
      if (crew) {
        this.atHelm = false;
        this.helmFromRoom = false;
        this.aaGun = false;
        this.seaCombat?.stop();
        this.interior = null;
        this.eye.set(w.x, SEA_Y + EYE_HEIGHT, w.z);
        if (this.dead === null) this.die('hit', { by: null, how: 'sunk' });
      }
      if (crew || this.nearBeach) this.flashWarshipHud('軍艦沉了 · 60 秒後碼頭換一艘新的');
    }
    this.wasSunk = w.sunk !== null;
    if (local && w.sunk === null) {
      const p = shipWorld(port.ship, local.mx, local.mz);
      this.eye.x = p.x;
      this.eye.z = p.z;
      const dh = port.ship.heading - h0;
      if (dh) {
        this.camera.rotateOnWorldAxis(WORLD_UP, dh);
        if (this.avatar) this.avatar.root.rotation.y += dh;
      }
    }
    // 船身、舷梯、砲塔
    const v = this.portView;
    if (v?.ship) {
      const sinking = w.sunk === null ? 0 : Math.min(4, (60 - w.sunk) * 0.35);
      v.ship.position.set(port.ship.x, port.ship.y - sinking, port.ship.z);
      v.ship.rotation.y = port.ship.heading;
      v.ship.visible = sinking < 4;
    }
    for (const g of v?.gangway ?? []) g.visible = w.docked;
    this.updateDoorRings(v?.ship ?? null, w, now);
    this.seaCombat?.follow(port, w.sunk === null);
    const gunner = [...this.warshipPeers.values()].find(p => p.req.act === 'sight')?.req;
    if (gunner) this.seaCombat?.remoteAim(gunner.aimH, gunner.aimE, dt);
    // 訊號：船上的人才看得到；剛進來不重播舊的
    for (const sg of w.signals) {
      if (sg.seq <= this.signalSeen) continue;
      this.signalSeen = sg.seq;
      if (!first && crew) this.events.warshipSignal?.(sg.kind, sg.from);
    }
    this.showCrewActs();
    this.updateWarshipHud(crew, w, now);
  }

  /** 主機：處理大家的請求（掌舵、開火、裝填、訊號）、海怪打到扣血、照掌舵的人的油門方向開船。 */
  private hostWarship(dt: number, port: NonNullable<CityScene['port']>, beach: NonNullable<Suburbs['beach']>): WarshipState {
    let w = this.warship!;
    const me = this.connId ?? 0;
    const self = applyRequest(w, me, this.warshipReq, this.warshipSelfLast);
    w = self.w;
    this.warshipSelfLast = self.last;
    for (const [id, pr] of this.warshipPeers) {
      const r = applyRequest(w, id, pr.req, pr.last);
      w = r.w;
      pr.last = r.last;
    }
    const wanting = [...(this.atHelm ? [me] : []), ...[...this.warshipPeers].filter(([, p]) => p.req.helm).map(([id]) => id)];
    w = { ...w, helm: pickHelm(w, wanting) };
    const input = w.helm === me ? this.warshipReq : w.helm !== null ? (this.warshipPeers.get(w.helm)?.req ?? NO_REQUEST) : NO_REQUEST;
    // 海怪的攻擊（seaLife 也是主機算的事件）：照落點離船多近扣血，同一則只扣一次
    const nowSec = Date.now() / 1000;
    for (const e of this.seaLife?.recentEvents ?? []) {
      if (this.warshipEvents.has(e.id) || e.at > nowSec) continue; // 落地才扣（2026-11-17：吐彈飛行途中可能被防空攔下）
      this.warshipEvents.add(e.id);
      if (e.cut) continue;
      w = warshipDamage(w, seaDamage(w, e, true));
    }
    if (this.warshipEvents.size > 400) this.warshipEvents.clear();
    const others: Pose[] = [];
    for (const o of this.boats) if (o.wreck === null && !this.peerBoat(o.dock.slot)) others.push({ ...o.state, body: BOATS[o.kind].body });
    for (const p of this.peers.values()) if (p.boat) others.push({ ...p.shown, body: BOATS[p.boat.kind].body });
    others.push(...(this.seaLife?.colliders() ?? []));
    // 範圍：船身中心開到地圖邊界、往外海 WARSHIP_RANGE（使用者要至少開到地圖邊界）；甲板超出走路範圍的那段由 warshipArea 放行
    const bounds = boatBounds(this.walkArea!, beach, WARSHIP_RANGE);
    const env = { boxes: [...(this.pier ? pierBoxes(this.pier) : []), ...(port.quay?.regions ?? [])], bounds, others, afloat: (p: Point, heading: number, body: Body) => keepAfloat(beach, p, heading, body) };
    for (let left = dt; left > 1e-6; left -= BOAT_STEP) w = stepWarship(w, { throttle: input.throttle, steer: input.steer }, Math.min(left, BOAT_STEP), env, port.dock);
    return w;
  }

  /** 掌舵：鏡頭在船後上方拉遠跟著（滑鼠繞著看，同開船）。 */
  private steerWarship(dt: number) {
    const w = this.warship;
    if (!w) return;
    this.followHeli({ x: w.x, y: SEA_Y + 2, z: w.z, heading: w.heading }, dt, WARSHIP_CAM);
    // followHeli 把人放到跟的東西上（船身中心）；掌舵的人站在艦橋的門口（放開舵時才站在甲板上、別人看到的位置也對）
    const port = this.port;
    if (port) {
      const d = shipWorld(port.ship, DOORS.helm.x, DOORS.helm.z);
      this.eye.set(d.x, port.ship.deckY + EYE_HEIGHT, d.z);
    }
  }

  /** p 點在軍艦（沒沉）船身上：回後甲板的落點（模型 z 10、中線），不然 null。 */
  private warshipDeckSpot(p: Point): Point | null {
    const w = this.warship;
    const port = this.port;
    if (!w || !port || w.sunk !== null || toBoat(p, w, WARSHIP.body) > 1) return null;
    return shipWorld(port.ship, 0, 10);
  }

  /** 選落點點在軍艦上：直接站上後甲板（不飛鏡頭：船在動，飛到的時候船已經走了）。 */
  private landOnWarship(at: Point) {
    const port = this.port!;
    this.orbitPose = { position: this.camera.position.clone(), target: this.controls.target.clone() };
    this.controls.enabled = false;
    this.tumble = null;
    this.setMode('walk');
    this.eye.set(at.x, port.ship.deckY + EYE_HEIGHT, at.z);
    this.jumpY = this.jumpV = 0;
    this.giveStarter();
    this.camera.position.copy(this.eye);
    const f = shipWorld(port.ship, 0, 15);
    this.camera.lookAt(f.x, this.eye.y, f.z);
    this.applyView(WALK_VIEW);
  }

  /** 在軍艦上（甲板或房間）死掉、軍艦還在海上：復活在後甲板（S147）。 */
  private warshipRespawn() {
    const w = this.warship;
    const port = this.port;
    if (!w || !port || w.sunk !== null || w.docked || performance.now() / 1000 - this.crewAt > DEATH_SECONDS + 1.5) return false;
    this.interior = null;
    this.atHelm = false;
    this.helmFromRoom = false;
    this.aaGun = false;
    const at = shipWorld(port.ship, 0, 10);
    this.eye.set(at.x, port.ship.deckY + EYE_HEIGHT, at.z);
    this.camera.position.copy(this.eye);
    return true;
  }

  /** 自己正在做什麼（送給隊友看）。 */
  private myAct(): Act {
    if (this.atHelm) return 'helm';
    if (this.aaGun) return 'aa';
    if (this.interior && this.seaCombat?.active) return 'sight';
    if (this.loadHold > 0) return 'load';
    if (this.interior?.carry) return 'carry';
    return 'none';
  }

  private peerShells = new Map<number, THREE.Object3D>();
  private farAim: Point | null = null; // 艦砲落點視角裡滑鼠拖的落點（S147）
  /** 隊友在做什麼（S147）：名牌後面加動作；抱著砲彈的畫在他身上。 */
  private showCrewActs() {
    const label: Record<Act, (prog: number) => string> = {
      none: () => '',
      carry: () => ' · 抱著砲彈',
      load: () => ' · 送彈中',
      sight: () => ' · 瞄準中',
      helm: () => ' · 掌舵',
      aa: () => ' · 防空砲'
    };
    for (const [id, p] of this.peers) {
      const req = this.warshipPeers.get(id)?.req;
      const base = (p.name.dataset.base ??= p.name.textContent ?? '');
      const text = base + (req ? label[req.act](req.prog) : '');
      if (p.name.textContent !== text) p.name.textContent = text;
      let shell = this.peerShells.get(id);
      const carrying = !!req && req.act === 'carry' && p.state.level === ROOM_Y && !!p.rig; // 送彈中的砲彈畫在托架上（animateBreech）
      if (!carrying) {
        if (shell) shell.visible = false;
        continue;
      }
      if (!shell && this.carryMesh) {
        shell = this.carryMesh.clone(); // 幾何材質共用
        this.scene.add(shell);
        this.peerShells.set(id, shell);
      }
      if (!shell) continue;
      const root = p.rig!.root;
      const h = root.rotation.y;
      shell.visible = true;
      shell.position.set(root.position.x + Math.sin(h) * 0.07, root.position.y + EYE_HEIGHT - 0.17, root.position.z + Math.cos(h) * 0.07);
      shell.rotation.set(0, h, Math.PI / 2, 'YXZ');
    }
    for (const [id, m] of this.peerShells) if (!this.peers.has(id)) { this.scene.remove(m); this.peerShells.delete(id); }
  }

  private doorRings: { parent: THREE.Object3D; rings: { kind: (typeof DOOR_KINDS)[number]; mesh: THREE.Mesh; label: CSS2DObject }[] } | null = null;
  /**
   * 甲板上兩個入口的傳送點光圈（使用者選光圈，不做門）：掌舵藍、砲艙橘，掛在軍艦上跟著船；慢慢呼吸、站進去變亮；
   * 上方小標籤只在附近（DOOR_LABEL_RANGE 內）顯示。光圈半徑就是按 F 的範圍（DOORS.reach）。
   */
  private updateDoorRings(ship: THREE.Object3D | null, w: WarshipState, now: number) {
    if (!ship) return;
    if (this.doorRings?.parent !== ship) {
      // 第一次、或郊區重建換了一艘：照模型座標擺（軍艦群組有縮放，光圈照世界大小做再除回去）
      const k = ship.scale.x;
      const rings = DOOR_KINDS.map((kind) => {
        const d = DOORS[kind];
        const mesh = new THREE.Mesh(
          new THREE.RingGeometry(DOORS.reach * 0.7, DOORS.reach, 40).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: DOOR_COLOR[kind], transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
        );
        mesh.position.set(d.x, SHIP.deckY + 0.03 / k, d.z);
        mesh.scale.setScalar(1 / k);
        mesh.renderOrder = 2;
        const el = document.createElement('div');
        el.className = 'city-peer-tag';
        el.textContent = DOOR_LABEL[kind];
        const label = new CSS2DObject(el);
        label.position.set(0, 0.9, 0);
        mesh.add(label);
        ship.add(mesh);
        return { kind, mesh, label };
      });
      this.doorRings = { parent: ship, rings };
    }
    const crewNear = this.mode === 'walk' && !this.interior && w.sunk === null;
    for (const r of this.doorRings.rings) {
      const on = this.atDoor(r.kind);
      const mat = r.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = on ? 1 : 0.6 + 0.25 * Math.sin(now * 3 + DOOR_KINDS.indexOf(r.kind) * 1.5);
      r.mesh.visible = w.sunk === null;
      const p = r.mesh.getWorldPosition(new THREE.Vector3());
      r.label.visible = crewNear && Math.hypot(p.x - this.eye.x, p.z - this.eye.z) < DOOR_LABEL_RANGE;
    }
  }

  /**
   * 站在軍艦甲板上時的走路範圍：軍艦能開的範圍再往外一個船身（船貼著地圖邊界時甲板會伸出走路範圍，
   * 照走路範圍夾的話人被夾回邊界、看起來被傳到城市邊緣，2026-11-16 使用者回報）；不在甲板上 null（照走路範圍）。
   */
  private warshipArea(): Box | null {
    const port = this.port;
    const beach = this.suburbs?.beach;
    if (!port || !beach || !this.walkArea || !this.warship || !onDeck(port, this.eye) || Math.abs(this.feet() - port.ship.deckY) > 0.6) return null;
    const b = boatBounds(this.walkArea, beach, WARSHIP_RANGE);
    const pad = WARSHIP.body.len + 1;
    return { minX: b.minX - pad, maxX: b.maxX + pad, minZ: b.minZ - pad, maxZ: b.maxZ + pad };
  }

  // ---- 玩家打軍艦（2026-11-17 使用者：玩家武器跟載具要能夠攻擊得到戰艦）：傷害加進自己送的請求 dmg，主機照增加的量扣 ----

  /** 打了軍艦多少血（主機自己的也走請求，同一套）。 */
  private hurtWarship(n: number) {
    if (n > 0 && this.warship && this.warship.sunk === null) this.warshipReq = { ...this.warshipReq, dmg: this.warshipReq.dmg + n };
  }

  /** p 在軍艦船身裡（水面到艦橋上方）：火箭、砲彈飛進去就在那裡炸。 */
  private inWarship(p: { x: number; y: number; z: number }, pad = 0) {
    const w = this.warship;
    return !!w && w.sunk === null && toBoat(p, w, WARSHIP.body) <= pad && p.y > SEA_Y - 0.5 && p.y < SEA_Y + WARSHIP_TOP + pad;
  }

  /** 射線打到軍艦船身（照船身方向的長方體）多遠，沒打到 null。 */
  private rayWarship(origin: THREE.Vector3, dir: THREE.Vector3): number | null {
    const w = this.warship;
    if (!w || w.sunk !== null) return null;
    const c = Math.cos(w.heading), s2 = Math.sin(w.heading);
    const dx = origin.x - w.x, dz = origin.z - w.z;
    const local = (x: number, z: number) => ({ x: x * c - z * s2, z: x * s2 + z * c });
    const o = local(dx, dz), d = local(dir.x, dir.z);
    const b = WARSHIP.body;
    return rayBox({ x: o.x, y: origin.y - SEA_Y, z: o.z }, { x: d.x, y: dir.y, z: d.z }, { minX: -b.w, maxX: b.w, minZ: -b.len, maxZ: b.len }, WARSHIP_TOP)?.dist ?? null;
  }

  /** 射線打到腳下多遠：陸地是 y = 0；落在海上（含淺水）改照海面 SEA_Y 算（2026-11-17：快艇比 y = 0 低，火箭、砲彈原本炸在半空、打不到船）。 */
  private rayFloor(origin: THREE.Vector3, dir: THREE.Vector3): number | null {
    const land = rayGround(origin, dir);
    const s = this.suburbs;
    if (!s?.beach || dir.y >= 0) return land !== null && land > 0 ? land : null;
    const k = Math.hypot(dir.x, dir.y, dir.z);
    const at = (d: number) => ({ x: origin.x + (dir.x / k) * d, z: origin.z + (dir.z / k) * d });
    if (land !== null && land > 0 && !inSea(s, at(land)) && !inShallow(s, at(land))) return land;
    const sea = ((SEA_Y - origin.y) / dir.y) * k;
    return sea > 0 && (inSea(s, at(sea)) || inShallow(s, at(sea))) ? sea : land !== null && land > 0 ? land : null;
  }

  /** p 在船身裡（自己城裡沒沉的船、別人在開的船）：火箭、砲彈飛進去就在那裡炸（2026-11-17）。 */
  private inBoat(p: { x: number; y: number; z: number }) {
    if (p.y < SEA_Y - 0.5) return false;
    for (const b of this.boats) if (b.wreck === null && !this.peerBoat(b.dock.slot) && b !== this.boating && p.y < SEA_Y + BOAT_TOP[b.kind] && toBoat(p, b.state, BOATS[b.kind].body) <= 0) return true;
    for (const q of this.peers.values()) if (q.boat && p.y < SEA_Y + BOAT_TOP[q.boat.kind] && toBoat(p, q.shown, BOATS[q.boat.kind].body) <= 0) return true;
    return false;
  }

  // ---- 防空砲手（2026-11-17）：後甲板紫色光圈按 F；滑鼠看天上、按住左鍵八門舷側小砲一起打（另一舷轉不過來的不打）；
  // 空爆彈經過空中目標 AA_PROX 內就炸、沒經過就在 AA_RANGE 炸，留一團黑煙；只打天上（掉到地面、海面不炸、不傷人）----

  /** 砲手的鏡頭：人站在光圈上（跟著船），鏡頭繞著軍艦中心、照 heliLook 看（yaw 是絕對方位、pitch 負的往上），退到 AA_CAM 的位置。 */
  private aimAA() {
    const port = this.port;
    const w = this.warship;
    if (!port || !w) return;
    const d = shipWorld(port.ship, DOORS.aa.x, DOORS.aa.z);
    this.eye.set(d.x, port.ship.deckY + EYE_HEIGHT, d.z);
    const { yaw, pitch } = this.heliLook;
    const c = Math.cos(-pitch);
    const dir = new THREE.Vector3(Math.sin(yaw) * c, Math.sin(-pitch), Math.cos(yaw) * c);
    const back = Math.max(AA_CAM.minBack, AA_CAM.back * c);
    this.camera.position.set(w.x - Math.sin(yaw) * back, Math.max(port.ship.deckY + AA_CAM.low, port.ship.deckY + AA_CAM.up - AA_CAM.back * Math.sin(-pitch)), w.z - Math.cos(yaw) * back);
    this.camera.lookAt(this.camera.position.clone().add(dir));
    this.updateSigns();
  }

  /** 空中目標（近炸、傷害用）：天上的戰鬥機、警用直升機（lockTargets）、別人開的直升機飛機與乘客、自己城裡沒人開在天上的直升機飛機。 */
  private aaTargets(): THREE.Vector3[] {
    const out = this.lockTargets(true).map((t) => new THREE.Vector3(t.at.x, t.at.y, t.at.z));
    for (const p of [...(this.seaLife?.airShells() ?? []), ...(this.seaLife?.batTargets() ?? [])]) out.push(new THREE.Vector3(p.x, p.y, p.z)); // 海怪吐彈、怪蝠（2026-11-17）
    for (const p of this.peers.values()) {
      if (p.state.mode !== 'heli' && p.state.mode !== 'ride' && p.state.mode !== 'plane' && p.state.mode !== 'planeride') continue;
      if (p.lift < AA_AIR) continue;
      out.push(new THREE.Vector3(p.shown.x, this.groundAt(p.shown) + p.lift + HELI_TOP / 2, p.shown.z));
    }
    const hs = this.heli?.state;
    if (hs && !this.piloting && this.heli!.wreck === null && hs.y - this.heliFloor(hs) > AA_AIR) out.push(new THREE.Vector3(hs.x, hs.y + HELI_TOP / 2, hs.z));
    const ps = this.plane?.state;
    if (ps && !this.flying && !this.peerPlane() && ps.y - this.heliFloor(ps) > AA_AIR) out.push(new THREE.Vector3(ps.x, ps.y + HELI_TOP / 2, ps.z));
    return out;
  }

  /** 每格：砲座照準心轉（沒在當砲手就轉回原位）、按著左鍵時能打的砲輪流開火、砲彈飛、近炸。 */
  private updateAA(dt: number) {
    const mounts = this.portView?.aa ?? [];
    const ship = this.portView?.ship;
    if (mounts.length && ship) {
      const inv = ship.getWorldQuaternion(new THREE.Quaternion()).invert();
      const view = this.aaGun ? this.camera.getWorldDirection(new THREE.Vector3()) : null;
      // 準心附近（AA_LOCK 內）有空中目標就八門都瞄它、砲彈在它那個距離附近炸；不然照準心方向 AA_RANGE 外
      // （八門砲在船頭那段、砲手在船尾，各門瞄同一個遠點的話砲彈到目標那個距離還沒交會，實測打不中）
      let aimAt: THREE.Vector3 | null = null;
      if (view) {
        let best = AA_LOCK;
        for (const t of this.aaTargets()) {
          const to = t.clone().sub(this.camera.position);
          const len = to.length();
          if (len > AA_RANGE * 1.5) continue;
          const ang = to.angleTo(view);
          if (ang < best) [best, aimAt] = [ang, t];
        }
        aimAt ??= this.camera.position.clone().addScaledVector(view, AA_RANGE);
        // 送給別人（從軍艦模型原點看瞄準點的世界方向、仰角、距離），別人照它轉自己畫面上的砲座
        const d = aimAt.clone().sub(ship.getWorldPosition(new THREE.Vector3()));
        this.aaAim = { aimH: Math.atan2(d.x, d.z), aimE: THREE.MathUtils.radToDeg(Math.atan2(d.y, Math.hypot(d.x, d.z))), aimD: d.length() };
      } else {
        // 別人在當防空砲手：照他送的瞄準點轉（不開火；砲煙照舊靠 ab 空爆同步）
        const g = [...this.warshipPeers.values()].find(p => p.req.act === 'aa')?.req;
        if (g && g.aimD > 0) {
          const e = THREE.MathUtils.degToRad(g.aimE);
          aimAt = ship.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(Math.sin(g.aimH) * Math.cos(e), Math.sin(e), Math.cos(g.aimH) * Math.cos(e)).multiplyScalar(g.aimD));
        }
      }
      if (this.aaCool.length !== mounts.length) this.aaCool = mounts.map((_, i) => (i * AA_RELOAD) / mounts.length);
      const midX = mounts.reduce((a, m) => a + m.mount.position.x, 0) / mounts.length; // 船的中線（模型座標）
      const step = (cur: number, want: number) => cur + THREE.MathUtils.clamp(Math.atan2(Math.sin(want - cur), Math.cos(want - cur)), -AA_TURN * dt, AA_TURN * dt);
      mounts.forEach((m, i) => {
        this.aaCool[i] = Math.max(0, this.aaCool[i]! - dt);
        let yaw = 0, elev = 0, can = false;
        if (aimAt) {
          const at = m.mount.getWorldPosition(new THREE.Vector3());
          const dir = aimAt.clone().sub(at).applyQuaternion(inv).normalize(); // 軍艦模型座標
          const want = Math.atan2(dir.x, dir.z);
          const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
          const rel = wrap(want - m.rest);
          // 能轉的範圍以那一舷的正側面（朝船外）為中心（2026-11-17 使用者回報吐彈、怪蝠都在打不到的地方：原本以模型砲管方向為中心，砲管朝船頭，兩舷都轉不到船尾那半邊）
          can = Math.abs(wrap(want - (m.mount.position.x >= midX ? Math.PI / 2 : -Math.PI / 2))) < AA_ARC && dir.y > -0.05;
          if (can) {
            yaw = rel;
            elev = THREE.MathUtils.clamp(Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), 0, AA_ELEV);
          }
        }
        m.mount.rotation.y = step(m.mount.rotation.y, yaw);
        m.pitch.rotation.x = step(m.pitch.rotation.x, -elev);
        const aligned = Math.abs(m.mount.rotation.y - yaw) < 0.08 && Math.abs(m.pitch.rotation.x + elev) < 0.08;
        if (!can || !aligned || !this.aaFiring || this.paused || this.aaCool[i]! > 0 || !aimAt) return;
        this.aaCool[i] = AA_RELOAD;
        const muzzle = m.pitch.localToWorld(new THREE.Vector3(0, 0, m.len));
        const vel = aimAt.clone().sub(muzzle).normalize();
        vel.x += (Math.random() - 0.5) * 2 * AA_SPREAD;
        vel.y += (Math.random() - 0.5) * 2 * AA_SPREAD;
        vel.z += (Math.random() - 0.5) * 2 * AA_SPREAD;
        vel.normalize().multiplyScalar(AA_SPEED);
        const mesh = new THREE.Mesh(this.aaShellGeo, this.aaShellMat);
        mesh.position.copy(muzzle);
        this.scene.add(mesh);
        const fuse = Math.min(AA_RANGE * 1.5, muzzle.distanceTo(aimAt)) * (0.85 + Math.random() * 0.3); // 定時引信本來就不準：前後散開，天上才一片砲煙
        this.aaShells.push({ mesh, pos: muzzle.clone(), vel, flown: 0, fuse });
        this.addPuff(muzzle, 0.06 + Math.random() * 0.04, PUFF_SECONDS, '#8f8a82'); // 砲口的煙
      });
    }
    if (!this.aaShells.length) return;
    const targets = this.aaTargets();
    const seg = new THREE.Line3();
    const near = new THREE.Vector3();
    this.aaShells = this.aaShells.filter((sh) => {
      const from = sh.pos.clone();
      sh.pos.addScaledVector(sh.vel, dt);
      sh.flown += AA_SPEED * dt;
      sh.mesh.position.copy(sh.pos);
      seg.set(from, sh.pos);
      let burst: THREE.Vector3 | null = null;
      for (const t of targets) {
        seg.closestPointToPoint(t, true, near);
        if (near.distanceTo(t) < AA_PROX && (!burst || near.distanceTo(from) < burst.distanceTo(from))) burst = near.clone();
      }
      if (!burst && sh.flown >= sh.fuse) burst = sh.pos.clone();
      const dud = !burst && sh.pos.y < this.heliFloor(sh.pos) + 0.3; // 掉到地面、海面、屋頂：不炸（只防空）
      if (!burst && !dud) return true;
      this.scene.remove(sh.mesh);
      if (burst) {
        this.airBurst(burst);
        this.airDamage(burst);
        this.myAirBursts.push([Math.round(burst.x * 100) / 100, Math.round(burst.y * 100) / 100, Math.round(burst.z * 100) / 100]);
      }
      return false;
    });
  }

  /** 空爆的樣子：一下橘光、留一團慢慢散的黑煙（自己的，或 CityView 收到別人的 ab）。 */
  airBurst(at: { x: number; y: number; z: number }) {
    const p = new THREE.Vector3(at.x, at.y, at.z);
    this.addPuff(p, 0.35, 0.35, '#ffb347');
    for (let k = 0; k < 3; k++) this.addPuff(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.8)), 0.6 + Math.random() * 0.45, 10 + Math.random() * 5, '#1f1c1a'); // 黑煙停久一點，天上留一片
  }

  /**
   * 自己的空爆打中的：只算天上的（同 explode 的空中那幾種），範圍 AA_LETHAL；每發只扣 AA_DMG，
   * 同一台累積到 VEHICLE_HP.air 才打下來（wearDown，同火神機砲；2026-11-17 使用者：傷害低、整片天空都是砲煙才打得下一台）。
   */
  private airDamage(at: THREE.Vector3) {
    const now = performance.now() / 1000;
    const worn = (key: string) => wearDown(this.wear, `aa:${key}`, VEHICLE_HP.air, AA_DMG, now);
    for (const t of this.lockTargets(true)) if (!t.key!.startsWith('h') && Math.hypot(t.at.x - at.x, t.at.y - at.y, t.at.z - at.z) < AA_LETHAL && worn(t.key!)) this.hitJet(t.key!, 'rocket');
    const inBlast = (c: { x: number; y: number; z: number }) => Math.hypot(c.x - at.x, c.y + HELI_TOP / 2 - at.y, c.z - at.z) < AA_LETHAL;
    const cp = this.copter;
    if (cp && cp.wreck === null && inBlast(cp) && worn('copter')) {
      cp.wreck = 0;
      this.crime('police');
    }
    for (const [owner, p] of this.peerPolice) if (p.view.heli && !p.view.heli.wreck && inBlast(p.view.heli) && worn(`pp${owner}`)) this.hitPeerPolice(owner, 'heli', 0, 'rocket');
    // 海怪吐彈一發就攔下、怪蝠照 AA_DMG 扣（BAT_HP 30，兩發）（2026-11-17 使用者：海怪出來時防空也要有事做）
    for (const sh of this.seaLife?.airShells() ?? []) if (Math.hypot(sh.x - at.x, sh.y - at.y, sh.z - at.z) < AA_LETHAL) this.seaLife!.intercept(sh.id);
    for (const b of this.seaLife?.batTargets() ?? []) if (Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z) < AA_LETHAL) this.seaLife!.hit(b, AA_DMG, 0.3);
    // 海軍直升機（2026-11-17）：每發照 AA_DMG 直接扣它自己的血（海軍由 seaLife 主機算，250 血約 17 發）
    for (const n of this.seaLife?.navyTargets() ?? []) {
      const c = { x: n.x, y: SEA_Y + 9, z: n.z };
      if (n.air && Math.hypot(c.x - at.x, c.y - at.y, c.z - at.z) < AA_LETHAL) this.seaLife!.hit(c, AA_DMG, 0.3);
    }
    for (const [id, p] of this.peers) {
      if ((p.state.mode !== 'heli' && p.state.mode !== 'ride' && p.state.mode !== 'plane' && p.state.mode !== 'planeride') || p.lift < AA_AIR) continue;
      if (!inBlast({ x: p.shown.x, y: this.groundAt(p.shown) + p.lift, z: p.shown.z })) continue;
      this.markHit(id);
      if (worn(`p${id}`)) this.hits.push({ to: id, w: 'rocket' });
    }
    const hs = this.heli?.state;
    if (hs && !this.piloting && this.heli!.wreck === null && hs.y - this.heliFloor(hs) > AA_AIR && inBlast(hs) && worn('heli')) this.shootDownHeli();
    const ps = this.plane?.state;
    if (ps && !this.flying && !this.peerPlane() && ps.y - this.heliFloor(ps) > AA_AIR && inBlast(ps) && worn('plane')) this.crashPlane({ by: null, how: 'rocket' });
  }

  /** 自己的空爆位置，交給 CityView 放進狀態的 ab。 */
  takeAirBursts() {
    const b = this.myAirBursts.slice(0, MAX_AIR_BURSTS);
    this.myAirBursts = this.myAirBursts.slice(MAX_AIR_BURSTS);
    return b;
  }

  /** 站在甲板上的入口旁（駕駛室門、砲塔艙口）。 */
  private atDoor(kind: (typeof DOOR_KINDS)[number]) {
    const port = this.port;
    const w = this.warship;
    if (!port || !w || w.sunk !== null || this.mode !== 'walk' || this.dead !== null || this.inVehicle || this.flight) return false;
    if (!onDeck(port, this.eye) || Math.abs(this.feet() - port.ship.deckY) > 0.6) return false;
    const d = DOORS[kind];
    const p = shipWorld(port.ship, d.x, d.z);
    return Math.hypot(p.x - this.eye.x, p.z - this.eye.z) < DOORS.reach;
  }

  // ---- 軍艦的房間（S147 第 2 版，見 warshipRooms.ts）：地圖底下的駕駛室、砲塔室，從甲板的入口按 F 傳送進去 ----

  private enterRoom(kind: RoomKind, from: Fixture = 'exit') {
    this.stopAiming();
    this.buildRooms();
    const r = ROOMS[kind];
    // 進來的位置稍微錯開：同時進來的人不會疊在同一點（鏡頭在別人頭裡面）；從艦橋回來的站在艙門前
    const at = from === 'helm' ? { x: HELM_HATCH_X, z: 1.3 } : r.spawn;
    const p = fromRoom(r, { x: at.x + (Math.random() - 0.5) * 0.5, z: at.z - Math.random() * 0.3 });
    this.interior = { room: kind, carry: false };
    this.jumpY = this.jumpV = 0;
    this.keys.clear();
    this.eye.set(p.x, ROOM_Y + EYE_HEIGHT, p.z);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(p.x, this.eye.y, p.z - 1); // 面向房間前面（瞄準鏡、舵輪那邊）
  }

  /** 從房間的出口回甲板入口旁（船沉了另外處理）。 */
  private leaveRoom() {
    const it = this.interior;
    const port = this.port;
    if (!it || !port) return;
    this.interior = null;
    this.atHelm = false;
    this.seaCombat?.stop();
    const d = DOORS[it.room];
    const p = shipWorld(port.ship, d.x, d.z + 0.6); // 門前往船尾一點
    this.eye.set(p.x, port.ship.deckY + EYE_HEIGHT, p.z);
    this.keys.clear();
  }

  private roomSpot(): Fixture | null {
    const it = this.interior;
    return it ? spotAt(ROOMS[it.room], this.eye) : null;
  }

  private roomHint(): CarHint {
    const it = this.interior!;
    const spot = this.roomSpot();
    if (spot === 'exit') return 'room-exit';
    if (spot === 'helm') return 'room-helm';
    if (spot === 'sight') return 'room-sight';
    if (spot === 'rack') return it.carry ? 'room-carry' : 'room-rack';
    if (spot === 'breech') return 'room-breech';
    return it.carry ? 'room-carry' : 'room';
  }

  /** 砲塔室按 E（按下那一下）：彈藥架取一顆、砲尾有彈殼就退掉（送彈要按住，見 updateLoading）。 */
  private roomUse() {
    const it = this.interior;
    const w = this.warship;
    if (!it || !w) return;
    const spot = this.roomSpot();
    if (spot === 'rack' && !it.carry) it.carry = true;
    else if (spot === 'breech' && w.casing) {
      this.warshipReq = { ...this.warshipReq, eject: this.warshipReq.eject + 1 };
      this.casingHold = { casing: false, until: performance.now() / 1000 + 2 };
      this.flashWarshipHud('退出彈殼 · 可以送彈了');
    }
  }
  private casingHold: { casing: boolean; until: number } | null = null;
  private warshipCasing() {
    return this.casingHold && performance.now() / 1000 < this.casingHold.until ? this.casingHold.casing : !!this.warship?.casing;
  }

  private warshipAmmo(): number {
    return this.ammoHold?.ammo ?? this.warship?.ammo ?? 0;
  }

  /**
   * 砲尾動畫（照送彈進度，自己或隊友誰在送都一樣畫）：砲彈放上托架 → 推彈桿把砲彈推進砲膛 → 推彈桿退回、砲閂關上。
   * 平常：砲膛有彈砲閂關著；空的或留著彈殼砲閂開著（有彈殼就看得到彈殼卡在砲膛口）。
   */
  private animateBreech() {
    const b = this.breech;
    if (!b || !this.roomMeshes) return;
    let k = this.loadHold / LOAD_SECONDS;
    for (const p of this.warshipPeers.values()) if (p.req.act === 'load') k = Math.max(k, p.req.prog);
    const ease = (a: number, z: number) => { const t = Math.min(1, Math.max(0, (k - a) / (z - a))); return t * t * (3 - 2 * t); };
    const loading = k > 0;
    const open = loading ? 1 - ease(0.9, 1) : this.warshipAmmo() ? 0 : 1; // 推彈桿退完（0.88）才關，不會夾到
    b.door.rotation.y = open * Math.PI * 0.55;
    b.casing.visible = !loading && this.warshipCasing();
    // 砲彈：先從上面放進托架（0～0.25），再推進砲膛（0.3～0.75），進去了就不畫
    const TRAY = 1.43, IN = 2.05; // 托架上砲彈尾巴離推彈桿頭留一點縫
    const sx = TRAY + (IN - TRAY) * ease(0.3, 0.75);
    b.round.visible = loading && k < 0.75;
    b.round.position.set(sx, 0.75 + 0.25 * (1 - ease(0, 0.25)), 0);
    // 推彈桿：頂在砲彈尾巴推，推到砲膛口外（STOP）就停、砲彈自己滑進去；推完退回缸裡
    const back = 1.2, STOP = 1.58;
    const reach = k < 0.75 ? Math.min(STOP, Math.max(back, sx - 0.205)) : back + (STOP - back) * (1 - ease(0.75, 0.88));
    b.pusher.position.x = reach;
    b.rod.scale.y = Math.max(0.01, reach - back + 0.05);
    b.rod.position.x = (reach + back - 0.05) / 2;
  }

  /** 砲尾抱著砲彈按住 E：滿 LOAD_SECONDS 送進去，自動發「已裝填」。 */
  private updateLoading(dt: number, now: number) {
    const it = this.interior;
    if (this.loadKey && it?.carry && this.roomSpot() === 'breech' && this.warshipAmmo() < 1 && !this.warshipCasing()) {
      this.loadHold += dt;
      if (this.loadHold < LOAD_SECONDS) return;
      this.loadHold = 0;
      it.carry = false;
      const q = this.warshipReq;
      this.warshipReq = { ...q, load: q.load + 1, sig: q.sig + 1, sigKind: 'ready' };
      this.ammoHold = { ammo: 1, until: now + 2 };
    } else this.loadHold = 0;
  }

  /** G（CityView 先問這裡）：坐在瞄準鏡發「需要裝填」、在砲尾發「已裝填」；都不是回 false（照舊是標記問號）。 */
  warshipSignalKey(): boolean {
    if (!this.warship) return false;
    const kind: SignalKind | null = this.seaCombat?.active && this.interior ? 'need' : this.roomSpot() === 'breech' ? 'ready' : null;
    if (!kind) return false;
    this.warshipReq = { ...this.warshipReq, sig: this.warshipReq.sig + 1, sigKind: kind };
    return true;
  }

  /** 房間裡走路：第一人稱、照視線方向，擋設備與牆；抱著砲彈走一半速度，砲彈畫在鏡頭前。 */
  private walkRoom(dt: number) {
    const it = this.interior!;
    const { bounds, boxes } = roomWalk(ROOMS[it.room], PLAYER_RADIUS);
    const dir = this.roomStep(bounds, boxes, ROOM_Y + ROOM_H, it.carry ? CARRY_SLOW : 1, dt);
    const shell = this.carryMesh;
    if (shell) {
      shell.visible = it.carry && this.loadHold === 0; // 送彈中的砲彈畫在托架上（animateBreech）
      if (shell.visible) {
        const h = this.avatar?.root.rotation.y ?? Math.atan2(dir.x, dir.z);
        // 抱在胸前（第三人稱看得到；第一人稱在視線下方）
        shell.position.set(this.eye.x + Math.sin(h) * 0.07, this.eye.y - 0.17, this.eye.z + Math.cos(h) * 0.07);
        shell.rotation.set(0, h, Math.PI / 2, 'YXZ');
      }
    }
  }

  /** 地圖底下的房間裡走一步（軍艦砲塔室、OFFICE 共用）：照視線走、擋牆與設備、房間裡人擋人、第三人稱鏡頭夾在房間裡；回傳水平視線方向。 */
  private roomStep(bounds: Box, boxes: Box[], ceil: number, slow: number, dt: number): THREE.Vector3 {
    const [fw, st] = this.paused ? [0, 0] : this.stagger(moveInput(this.keys));
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
    dir.normalize();
    const run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = WALK_SPEED * (run ? RUN_FACTOR : 1) * slow;
    const len = Math.hypot(fw, st) || 1;
    const dx = ((dir.x * fw - dir.z * st) / len) * speed * dt;
    const dz = ((dir.z * fw + dir.x * st) / len) * speed * dt;
    // 同一間房的隊友互相擋（不然穿過去時鏡頭插進對方頭裡）
    const mates = [...this.peers.values()].filter((q) => q.state.level === ROOM_Y && q.state.mode === 'walk').map((q) => ({ x: q.shown.x, z: q.shown.z }));
    const p = stopAtPeople({ x: this.eye.x, z: this.eye.z }, moveWithin({ x: this.eye.x, z: this.eye.z }, dx, dz, boxes, bounds), mates, 2 * PLAYER_RADIUS);
    this.eye.set(p.x, ROOM_Y + EYE_HEIGHT, p.z);
    this.myPose = fw || st ? (run ? 'sprint' : 'walk') : 'idle';
    // 第三人稱（V，同外面）：鏡頭在身後、夾在房間裡不穿牆，看得到自己在做什麼
    if (this.thirdPerson) {
      // 身後斜上方；碰到牆就沿著這條線往人拉近（照比例縮，不是各軸各自夾，角色才一直在畫面中間）
      const inset = 0.05;
      const lo = { x: bounds.minX - PLAYER_RADIUS + inset, z: bounds.minZ - PLAYER_RADIUS + inset };
      const hi = { x: bounds.maxX + PLAYER_RADIUS - inset, z: bounds.maxZ + PLAYER_RADIUS - inset };
      let k = 1;
      const bx = -dir.x * 0.9;
      const bz = -dir.z * 0.9;
      if (bx) k = Math.min(k, ((bx > 0 ? hi.x : lo.x) - this.eye.x) / bx);
      if (bz) k = Math.min(k, ((bz > 0 ? hi.z : lo.z) - this.eye.z) / bz);
      k = Math.max(0, k);
      this.camera.position.set(this.eye.x + bx * k, Math.min(this.eye.y + 0.25 * k, ceil - inset), this.eye.z + bz * k);
    } else this.camera.position.copy(this.eye);
    this.updateAvatar(fw || st ? { x: dx, z: dz } : null, dt);
    // 背貼牆時鏡頭被擠到頭旁邊：不畫自己（不然整個畫面是自己的後腦勺）
    if (this.avatar && Math.hypot(this.camera.position.x - this.eye.x, this.camera.position.z - this.eye.z) < 0.45) this.avatar.root.visible = false;
    return dir;
  }

  /** 畫砲塔室（第一次進去才建；在地圖底下照不到光：用 matcap 材質做出受光的樣子，不另外加燈——加燈全部材質要重新編譯）。 */
  private buildRooms() {
    if (this.roomMeshes) return;
    let g = new THREE.Group();
    const matcap = roomMatcap();
    const mats = new Map<string, THREE.Material>();
    const mat = (color: string) => mats.get(color) ?? (mats.set(color, matcap ? new THREE.MeshMatcapMaterial({ color, matcap }) : new THREE.MeshBasicMaterial({ color })), mats.get(color)!);
    const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat(color));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };
    const glow = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z);
      g.add(m);
    };
    // 管線：沿 x 或 z 的一段圓管（a、b 是房間座標的兩端）
    const pipe = (r: number, color: string, ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      const len = Math.hypot(bx - ax, by - ay, bz - az);
      const m = add(new THREE.CylinderGeometry(r, r, len, 10), color, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(bx - ax, by - ay, bz - az).normalize());
      return m;
    };
    // 艦砲彈（2026-11-17 使用者：要像砲彈）：沿 +y，底在 −0.19、引信尖在 +0.19（設計尺寸）；黃銅彈殼加底緣、銅彈帶、灰綠彈體、黃色識別環、尖拱彈頭、鋼引信
    const lathe = (pts: [number, number][], color: string) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 14), mat(color));
    const ROUND_CASE: [number, number][] = [[0, -0.19], [0.068, -0.19], [0.068, -0.178], [0.062, -0.174], [0.062, -0.03], [0.058, -0.015], [0, -0.015]];
    const makeRound = (caseOnly = false) => {
      const o = new THREE.Group();
      o.add(lathe(ROUND_CASE, '#c9a24a'));
      if (caseOnly) {
        o.add(lathe([[0, -0.016], [0.05, -0.016]], '#3a2e18')); // 空彈殼口
        return o;
      }
      o.add(lathe([[0, -0.015], [0.061, -0.015], [0.061, 0], [0, 0]], '#b5653a')); // 彈帶
      o.add(lathe([[0, 0], [0.058, 0], [0.058, 0.06], [0, 0.06]], '#5d6650'));
      o.add(lathe([[0, 0.035], [0.059, 0.035], [0.059, 0.048], [0, 0.048]], '#e2b62a'));
      o.add(lathe([[0, 0.06], [0.058, 0.06], [0.055, 0.09], [0.046, 0.12], [0.032, 0.148], [0.016, 0.168], [0, 0.168]], '#5d6650')); // 尖拱
      o.add(lathe([[0, 0.168], [0.016, 0.168], [0.008, 0.188], [0, 0.19]], '#aab0b6')); // 引信
      return o;
    };
    const world = g;
    for (const r of Object.values(ROOMS)) {
      // 每間一個群組：照設計尺寸擺（原點在房間地板中心），整組放到房間位置、乘 ROOM_SCALE
      const room = new THREE.Group();
      room.position.set(r.center.x, ROOM_Y, r.center.z);
      room.scale.setScalar(ROOM_SCALE);
      world.add(room);
      g = room;
      const ROOM_H = ROOM_DESIGN_H;
      const cx = 0;
      const cz = 0;
      const W = r.half.x * 2;
      const D = r.half.z * 2;
      const Y = 0;
      const X = (x: number) => x;
      const Z = (z: number) => z;
      add(new THREE.BoxGeometry(W, 0.05, D), '#3a3f44', cx, Y - 0.025, cz); // 地板
      for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.02, 0.01, D), '#2c3034', X(i), Y + 0.005, cz); // 地板鋼板接縫
      add(new THREE.BoxGeometry(W, 0.05, D), '#2a2e33', cx, Y + ROOM_H, cz); // 天花板
      for (const [w2, d2, x, z, c] of [[W, 0.1, cx, Z(-r.half.z), '#5a6068'], [W, 0.1, cx, Z(r.half.z), '#535960'], [0.1, D, X(-r.half.x), cz, '#4e545b'], [0.1, D, X(r.half.x), cz, '#4e545b']] as const)
        add(new THREE.BoxGeometry(w2, ROOM_H, d2), c, x, Y + ROOM_H / 2, z);
      // 牆上一圈鉚釘帶（腰帶）與天花板的樑
      const hl = HELM_HATCH_X - HELM_HATCH_W / 2 - 0.1, hr = HELM_HATCH_X + HELM_HATCH_W / 2 + 0.1; // 南牆腰帶在艙門那段斷開
      for (const [w2, d2, x, z] of [[W, 0.04, cx, Z(-r.half.z + 0.06)], [hl + r.half.x, 0.04, X((hl - r.half.x) / 2), Z(r.half.z - 0.06)], [r.half.x - hr, 0.04, X((hr + r.half.x) / 2), Z(r.half.z - 0.06)], [0.04, D, X(-r.half.x + 0.06), cz], [0.04, D, X(r.half.x - 0.06), cz]] as const)
        add(new THREE.BoxGeometry(w2, 0.08, d2), '#6b7279', x, Y + 1.05, z);
      for (const x of [-1.5, 0, 1.5]) add(new THREE.BoxGeometry(0.12, 0.14, D), '#3b4046', X(x), Y + ROOM_H - 0.08, cz);
      glow(new THREE.BoxGeometry(0.5, 0.05, 0.5), '#ffe9a8', cx, Y + ROOM_H - 0.04, cz); // 頂燈
      glow(new THREE.SphereGeometry(0.06, 8, 6), '#ff3b2f', X(1.9), Y + 1.9, Z(-0.9)); // 砲尾上方紅色警示燈
      for (const sd of r.solids) {
        if (sd.fixture === 'rack' || sd.fixture === 'breech') continue; // 彈藥架、砲尾另外畫（下面），整塊畫會把架上的砲彈、托架包住
        const b = sd.box;
        add(new THREE.BoxGeometry(b.maxX - b.minX, sd.h, b.maxZ - b.minZ), sd.color, X((b.minX + b.maxX) / 2), Y + sd.h / 2, Z((b.minZ + b.maxZ) / 2));
      }
      const exit = r.spots.find((s) => s.fixture === 'exit')!.at;
      // 出口梯子：兩根直桿＋橫檔，上面一個艙口
      for (const dx of [-0.2, 0.2]) pipe(0.025, '#8a8f95', X(exit.x + dx), Y, Z(exit.z + 0.33), X(exit.x + dx), Y + ROOM_H, Z(exit.z + 0.33));
      for (let k = 1; k <= 6; k++) pipe(0.018, '#8a8f95', X(exit.x - 0.2), Y + k * 0.32, Z(exit.z + 0.33), X(exit.x + 0.2), Y + k * 0.32, Z(exit.z + 0.33));
      add(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16), '#6f767c', X(exit.x), Y + ROOM_H - 0.02, Z(exit.z + 0.2));
      // 彈藥架上兩排砲彈、架子的橫板
      add(new THREE.BoxGeometry(0.05, 1.6, 2.4), '#5b5f52', X(-2.47), Y + 0.8, cz); // 背板
      for (const z of [-1.2, 1.2]) add(new THREE.BoxGeometry(0.36, 1.6, 0.04), '#5b5f52', X(-2.33), Y + 0.8, Z(z)); // 兩側立板
      for (const y of [0.2, 0.8, 1.4]) add(new THREE.BoxGeometry(0.36, 0.03, 2.4), '#6a6e62', X(-2.33), Y + y, cz);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) {
        const rd = makeRound(); // 躺在層板上、彈頭朝房間北邊
        rd.position.set(X(-2.3), Y + 0.215 + 0.068 + k * 0.6, Z(-0.9 + i * 0.6));
        rd.rotation.x = -Math.PI / 2;
        g.add(rd);
      }
      // 砲尾（2026-11-17 使用者：不要方塊＋百分比，要真的砲架、砲彈放上去、裝填動畫送進砲膛）：
      // 砲管從東牆穿出去、砲尾閂室（西面一個黑色砲膛口）、往外擺開的砲閂、前面的裝填托架與推彈桿；動畫見 animateBreech
      add(new THREE.CylinderGeometry(0.16, 0.2, 1.4, 14), '#2f3337', X(2.4), Y + 0.75, cz, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.31, 0.31, 0.36, 24), '#555b61', X(1.86), Y + 0.75, cz, 0, 0, Math.PI / 2); // 閂室（圓筒，2026-11-17 使用者：砲膛要是圓的）
      for (const x of [1.72, 2.0]) add(new THREE.CylinderGeometry(0.325, 0.325, 0.04, 24), '#646b72', X(x), Y + 0.75, cz, 0, 0, Math.PI / 2); // 箍環
      add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), '#6b7279', X(1.66), Y + 0.75, cz, 0, 0, Math.PI / 2); // 砲膛口外圈
      add(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 14), '#0b0c0d', X(1.65), Y + 0.75, cz, 0, 0, Math.PI / 2); // 砲膛口
      add(new THREE.BoxGeometry(0.5, 0.3, 0.5), '#3d4247', X(1.86), Y + 0.15, cz); // 閂室底座
      pipe(0.05, '#3d4247', X(1.86), Y + 0.3, cz, X(1.86), Y + 0.44, cz);
      const door = new THREE.Group(); // 砲閂：鉸鏈在南邊，關上時貼住砲膛口，打開往西擺出來
      door.position.set(X(1.6), Y + 0.75, Z(0.22));
      g.add(door);
      for (const [geo, c, x, y, z, rx, ry, rz] of [
        [new THREE.CylinderGeometry(0.19, 0.19, 0.07, 20), '#646b72', 0, 0, -0.22, 0, 0, Math.PI / 2], // 圓形砲閂
        [new THREE.BoxGeometry(0.04, 0.08, 0.06), '#3a3f44', 0, 0, -0.03, 0, 0, 0], // 鉸鏈臂
        [new THREE.CylinderGeometry(0.035, 0.035, 0.4, 8), '#3a3f44', 0, 0, 0, 0, 0, 0], // 鉸鏈軸
        [new THREE.BoxGeometry(0.05, 0.05, 0.16), '#b8402a', -0.06, 0.13, -0.27, 0, 0, 0] // 把手（在托架上方，關上時不碰托架）
      ] as const) {
        const m = new THREE.Mesh(geo, mat(c));
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, rz);
        door.add(m);
      }
      // 裝填托架：一根立柱撐著的槽，砲彈放上去剛好對準砲膛中心線（y 0.75）；兩側護欄內緣留過彈殼底緣
      add(new THREE.BoxGeometry(0.36, 0.03, 0.17), '#7b8288', X(1.37), Y + 0.665, cz); // 槽底（頂面 0.68；尾端停在 1.55，關上的砲閂在 1.565 以後）
      for (const s2 of [-1, 1]) add(new THREE.BoxGeometry(0.36, 0.05, 0.02), '#7b8288', X(1.37), Y + 0.705, Z(s2 * 0.085)); // 護欄
      pipe(0.04, '#3d4247', X(1.4), Y, cz, X(1.4), Y + 0.65, cz);
      add(new THREE.BoxGeometry(0.3, 0.04, 0.3), '#3d4247', X(1.4), Y + 0.02, cz);
      // 推彈桿裝在托架北側（砲閂在南側擺開，兩邊不打架）：桿子沿托架伸縮，L 形推頭從護欄上方橫過來頂砲彈尾巴，只推到砲膛口外
      add(new THREE.BoxGeometry(0.12, 0.1, 0.1), '#4f5a64', X(1.14), Y + 0.8, Z(-0.17)); // 推彈桿缸
      const rod = add(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), '#c8cdd2', X(1.2), Y + 0.8, Z(-0.17), 0, 0, Math.PI / 2);
      const pusher = add(new THREE.BoxGeometry(0.03, 0.04, 0.2), '#e2b62a', X(1.2), Y + 0.765, Z(-0.1));
      const round = makeRound(); // 送彈中的砲彈：彈頭朝砲膛（+y 轉成 +x）
      round.rotation.z = -Math.PI / 2;
      g.add(round);
      const casing = makeRound(true); // 開完砲留在砲膛口的彈殼：底朝外
      casing.position.set(X(1.62), Y + 0.75, cz);
      casing.rotation.z = -Math.PI / 2;
      g.add(casing);
      this.breech = { door, rod, pusher, round, casing };
      for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.12, 0.012, 0.9), k % 2 ? '#1f1f1f' : '#e2b62a', X(0.9 - k * 0.12), Y + 0.006, cz);
      // 瞄準鏡座：潛望鏡管、兩個握把、座椅
      pipe(0.06, '#2f3337', X(0.5), Y + 0.9, Z(-1.75), X(0.5), Y + ROOM_H, Z(-1.75));
      for (const dx of [-0.18, 0.18]) pipe(0.025, '#202326', X(0.5 + dx), Y + 1.2, Z(-1.68), X(0.5 + dx * 1.6), Y + 1.2, Z(-1.5));
      add(new THREE.BoxGeometry(0.4, 0.06, 0.4), '#6b4f33', X(0.5), Y + 0.5, Z(-1.0));
      pipe(0.03, '#555b61', X(0.5), Y, Z(-1.0), X(0.5), Y + 0.47, Z(-1.0));
      // 管線：沿北牆與南牆上方的粗管（紅、灰、綠）、沿天花板往砲尾的電纜束，幾個閥門與壓力表
      pipe(0.06, '#9b3b2e', X(-2.4), Y + 1.75, Z(-1.88), X(2.4), Y + 1.75, Z(-1.88));
      pipe(0.045, '#7b8288', X(-2.4), Y + 1.55, Z(-1.9), X(2.4), Y + 1.55, Z(-1.9));
      pipe(0.05, '#3f6b4a', X(-2.4), Y + 1.9, Z(1.88), X(2.4), Y + 1.9, Z(1.88));
      // 南牆低處的管線在艙門那段斷開（不然橫過門口）
      for (const [a, b] of [[-2.4, HELM_HATCH_X - HELM_HATCH_W / 2 - 0.1], [HELM_HATCH_X + HELM_HATCH_W / 2 + 0.1, 2.4]] as const) pipe(0.035, '#7b8288', X(a), Y + 0.35, Z(1.9), X(b), Y + 0.35, Z(1.9));
      // 通艦橋的艙門（南牆，2026-11-17 使用者：不用回甲板就能去掌舵）：門框、門板、圓窗、轉輪、門上藍燈與錨標
      {
        const hx = HELM_HATCH_X, hw = HELM_HATCH_W, hh = 1.7, wz = r.half.z - 0.06;
        for (const dx of [-1, 1]) add(new THREE.BoxGeometry(0.08, hh + 0.08, 0.08), '#3b4046', X(hx + dx * (hw / 2 + 0.04)), Y + (hh + 0.08) / 2, Z(wz));
        add(new THREE.BoxGeometry(hw + 0.16, 0.08, 0.08), '#3b4046', X(hx), Y + hh + 0.04, Z(wz));
        add(new THREE.BoxGeometry(hw, hh, 0.04), '#5d6c7a', X(hx), Y + hh / 2, Z(wz + 0.01));
        add(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 16), '#2b3a48', X(hx), Y + 1.25, Z(wz - 0.01), Math.PI / 2); // 圓窗
        glow(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16).rotateX(Math.PI / 2), '#7fc8ff', X(hx), Y + 1.25, Z(wz - 0.04));
        add(new THREE.TorusGeometry(0.1, 0.015, 6, 14), '#b8402a', X(hx), Y + 0.85, Z(wz - 0.04)); // 轉輪
        glow(new THREE.BoxGeometry(hw * 0.6, 0.06, 0.02), '#4fb6ff', X(hx), Y + 1.52, Z(wz - 0.02)); // 門板上的藍燈（同甲板掌舵光圈的藍；門框上方有綠色管線）
        for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.12, 0.012, 0.5), k % 2 ? '#1f1f1f' : '#4fb6ff', X(hx - 0.3 + k * 0.12), Y + 0.006, Z(wz - 0.35)); // 地上藍黑警示線
      }
      pipe(0.045, '#9b3b2e', X(2.4), Y + 1.75, Z(-1.88), X(2.4), Y + 1.75, Z(-0.6)); // 拐進東牆往砲尾
      pipe(0.045, '#9b3b2e', X(2.4), Y + 1.75, Z(-0.6), X(2.4), Y + 1.1, Z(-0.6));
      for (const dz of [-0.06, 0, 0.06]) pipe(0.022, '#1e2124', X(-2.3), Y + ROOM_H - 0.2, Z(0.4 + dz), X(1.9), Y + ROOM_H - 0.2, Z(0.4 + dz)); // 電纜束
      for (const x of [-1.6, -0.2, 1.2]) add(new THREE.BoxGeometry(0.06, 0.06, 0.2), '#3b4046', X(x), Y + ROOM_H - 0.13, Z(0.4)); // 電纜吊架
      for (const [x, z] of [[-1.2, -1.82], [0.9, -1.82], [-0.4, 1.82]] as const) add(new THREE.TorusGeometry(0.09, 0.02, 6, 12), '#c23b2b', X(x), z < 0 ? Y + 1.75 : Y + 1.9, Z(z + (z < 0 ? 0.08 : -0.08)), 0, 0, 0); // 閥門手輪
      for (const [x, z] of [[-0.6, -1.94], [1.5, -1.94], [0.4, 1.94]] as const) {
        add(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), '#d9d6c8', X(x), Y + 1.3, Z(z), Math.PI / 2); // 壓力表
        add(new THREE.BoxGeometry(0.01, 0.07, 0.01), '#1e1e1e', X(x), Y + 1.32, Z(z + (z < 0 ? 0.02 : -0.02)));
      }
      // 配電箱與彈藥升降機（西北角，連到彈藥架）
      add(new THREE.BoxGeometry(0.5, 0.7, 0.12), '#59615a', X(-1.0), Y + 1.0, Z(1.9));
      glow(new THREE.BoxGeometry(0.05, 0.05, 0.02), '#5cff7a', X(-0.85), Y + 1.25, Z(1.83));
      add(new THREE.BoxGeometry(0.4, ROOM_H, 0.4), '#474d53', X(-2.25), Y + ROOM_H / 2, Z(-1.75));
      for (const y of [0.4, 1.0, 1.6]) add(new THREE.BoxGeometry(0.42, 0.04, 0.42), '#e2b62a', X(-2.25), Y + y, Z(-1.75));
    }
    this.scene.add(world);
    this.roomMeshes = world;
    const shell = makeRound(); // 抱在手上的（世界大小：約 0.7 公尺長）
    shell.scale.setScalar(ROOM_SCALE);
    shell.visible = false;
    this.scene.add(shell);
    this.carryMesh = shell;
  }

  private hintHost: HTMLElement | null = null;
  /** CityView 左下小地圖上方放場景自己畫的提示（軍艦狀態列）的地方；要在第一次顯示前給。 */
  setHintHost(el: HTMLElement | null) {
    this.hintHost = el;
  }
  private warshipFlash: { text: string; until: number } | null = null;
  private flashWarshipHud(text: string) {
    this.warshipFlash = { text, until: performance.now() / 1000 + 3 };
  }
  /** 船上的人看得到的狀態列：血量、砲彈、裝填進度、剛發生的事。 */
  private updateWarshipHud(show: boolean, w: WarshipState, now: number) {
    if (!this.warshipHud) {
      const d = document.createElement('div');
      d.dataset.testid = 'warship-hud';
      // 放在 CityView 左下小地圖上方的提示區（setHintHost；2026-11-17 使用者：提示不要在畫面中間），沒有才退回下方中間
      d.style.cssText = this.hintHost
        ? 'display:none;padding:8px 14px;background:#101820e8;color:#fff;border:1px solid #ffffff40;border-radius:8px;pointer-events:none;font-size:14px;line-height:1.6;text-align:left;white-space:pre-line'
        : 'display:none;position:absolute;left:50%;bottom:120px;transform:translateX(-50%);padding:8px 16px;background:#101820e8;color:#fff;border:1px solid #ffffff40;border-radius:8px;pointer-events:none;z-index:3;font-size:14px;line-height:1.6;text-align:center;white-space:pre-line';
      (this.hintHost ?? this.container).append(d);
      this.warshipHud = d;
    }
    const flash = this.warshipFlash && now < this.warshipFlash.until ? this.warshipFlash.text : '';
    const on = (show && w.sunk === null) || !!flash;
    this.warshipHud.style.display = on ? 'block' : 'none';
    if (!on) return;
    const ammo = this.warshipAmmo();
    const loading = this.loadHold > 0 ? ' · 送彈中' : '';
    const lines = show && w.sunk === null ? [`軍艦 · 血量 ${Math.ceil(w.hp)}/${WARSHIP_HP} · 砲膛 ${ammo ? '有彈' : this.warshipCasing() ? '彈殼（要退）' : '空'}${this.interior?.carry ? ' · 抱著砲彈' : ''}${loading}${w.helm === null ? ' · 沒人掌舵' : ''}`] : [];
    if (flash) lines.push(flash);
    const text = lines.join('\n');
    if (this.warshipHud.textContent !== text) this.warshipHud.textContent = text;
  }

  // 海上的砲照準心瞄（同坦克，2026-11-16 使用者覺得 Z/X 蓄力、W/S 仰角太複雜）：3D 是畫面中間那條線打到海面的點，2D 是游標
  // 準心對到的海面：3D 是畫面中間那條線打到海面的點，往上看（打不到海面）就當作看向很遠；2D 是游標
  private seaCrosshair(): Point | null {
    if (this.pixelOn) return this.pixelPoint();
    const o = this.camera.position, dir = this.camera.getWorldDirection(new THREE.Vector3());
    const t = dir.y < -1e-3 ? (SHELL_SEA_Y - o.y) / dir.y : 1000 / (Math.hypot(dir.x, dir.z) || 1);
    return { x: o.x + dir.x * t, z: o.z + dir.z * t };
  }

  // 海上按上上下下左左右右：自己變成海怪（S145，Shift 是利維坦），在船上就丟下船；海怪同一時間只有一隻是人在操控
  private startSeaPilot() {
    const life = this.seaLife, b = this.suburbs?.beach;
    if (!life || !b || this.seaPilot || this.mode !== 'walk' || this.dead !== null || this.seaCombat?.active) return;
    if (life.pilotBusy) return this.events.kaijuBusy?.();
    const at = this.boating?.state ?? this.eye;
    const kind: SeaMonsterKind = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 'leviathan' : 'kraken';
    this.stopAiming();
    this.boating = null; // 船留在原地，沒人開會自己滑回碼頭（S139）
    const pose = { ...keepSea(b, at, 12), heading: Math.atan2(b.out.x, b.out.z) };
    this.seaPilot = { kind, pose, since: performance.now() / 1000, confirmed: false, dying: false, killer: null };
    this.heliLook = { yaw: 0, pitch: 0.2 };
    this.keys.clear();
    life.transform(kind, pose);
  }

  // 操控自己變的海怪：W／S 前後、A／D 轉向（同開船），鏡頭在後上方、滑鼠繞著看
  private driveSeaPilot(dt: number) {
    const sp = this.seaPilot!, b = this.suburbs?.beach;
    if (!b) return;
    const [fw, st] = this.paused ? [0, 0] : moveInput(this.keys);
    const p = sp.pose;
    p.heading -= Math.sign(st) * 1.4 * dt;
    const step = Math.sign(fw) * PILOT_SPEED[sp.kind] * dt;
    Object.assign(p, keepSea(b, { x: p.x + Math.sin(p.heading) * step, z: p.z + Math.cos(p.heading) * step }, 12));
    this.seaLife?.steer(p);
    this.followHeli({ ...p, y: SEA_Y + 2 }, dt, { distance: sp.kind === 'kraken' ? 22 : 26, height: 9, floor: 0.4, ahead: 8, lookY: 2 });
  }

  // 變身結束：主機收掉（時間到、被打死、斷線）或自己回俯瞰。被打死就陣亡，其他回到碼頭
  private endSeaPilot(fromHost: boolean) {
    const sp = this.seaPilot;
    if (!sp) return;
    this.seaPilot = null;
    this.seaLife?.release();
    if (!fromHost || this.mode !== 'walk') return;
    if (sp.dying) { this.eye.set(sp.pose.x, SEA_Y + EYE_HEIGHT, sp.pose.z); this.die('hit', { by: sp.killer, how: 'blast' }); return; }
    const root = this.pier?.root;
    if (root) this.eye.set(root.x, this.groundAt(root) + EYE_HEIGHT, root.z);
  }

  private watchSeaPilot() {
    const sp = this.seaPilot, life = this.seaLife;
    if (!sp || !life) return;
    const m = life.piloted(this.connId ?? 0);
    if (m) { sp.confirmed = true; if (m.phase === 'dying') { sp.dying = true; sp.killer = m.killer; } return; }
    // 主機還沒生出來先等；3 秒都沒有（別人搶先變了）就取消
    if (sp.confirmed || performance.now() / 1000 - sp.since > 3) this.endSeaPilot(true);
  }

  private seaAim(): { from: ShellPoint; to: Point; boat: boolean } | null {
    const combat = this.seaCombat;
    if (!combat || this.mode !== 'walk' || this.dead !== null || this.paused) return null;
    // 落點視角（V）：鏡頭從上面看著落點，畫面中間永遠對到同一點，改成滑鼠拖的落點（onDriveLook）；第一次照上一格瞄的地方
    if (combat.farView && combat.active) {
      this.farAim ??= combat.focus() ?? null;
      return this.farAim ? { from: combat.origin(), to: this.farAim, boat: false } : null;
    }
    this.farAim = null;
    const b = this.boating;
    if (!combat.active && !b) return null;
    const to = this.seaCrosshair();
    if (!to) return null;
    if (combat.active) return { from: combat.origin(), to, boat: false };
    // 開船：從靠目標那側的船舷打
    const s = b!.state, d = Math.hypot(to.x - s.x, to.z - s.z) || 1, r = BOATS[b!.kind].body.w + 0.3;
    return { from: { x: s.x + (to.x - s.x) / d * r, y: SEA_Y + 0.6, z: s.z + (to.z - s.z) / d * r }, to, boat: true };
  }

  private seaShellHit(arc: ShellArc) {
    const p = arc.to;
    this.seaLife?.hit(p,300,SHELL_BLAST); // 海怪（S145）：落點不管在哪都先算
    if (this.inWarship({ x: p.x, y: SEA_Y, z: p.z }, SHELL_BLAST)) this.hurtWarship(SHIP_SEA_SHELL); // 小船的砲打軍艦（2026-11-17）
    // 落在陸地（S146 起打得到）：照一般爆炸，炸得到人、車、直升機飛機，算開火的人
    if (!(this.suburbs?.beach && shellInWater(this.suburbs.beach, p))) {
      this.explode(new THREE.Vector3(p.x, p.y, p.z), 'rocket');
      return;
    }
    this.boom(p);
    this.myBooms.push([p.x,p.y,p.z]);
    // 落在海上：打海上的船與泡在海裡的人
    for (const b of this.boats) if (b.wreck === null && !this.peerBoat(b.dock.slot) && toBoat(p,b.state,BOATS[b.kind].body) < SHELL_BLAST) this.sinkBoat(b,{by:null,how:'rocket'});
    for (const [id,peer] of this.peers) if (peer.boat && toBoat(p,peer.shown,BOATS[peer.boat.kind].body)<SHELL_BLAST) this.hits.push({to:id,w:'rocket'});
    for (const [id,peer] of this.fighters()) if (peer.state.mode === 'walk' && this.suburbs && inSea(this.suburbs,peer.shown) && Math.hypot(peer.shown.x-p.x,peer.shown.z-p.z)<SHELL_BLAST) this.hits.push({to:id,w:'rocket'});
    if (this.mode === 'walk' && this.suburbs && inSea(this.suburbs,this.eye) && Math.hypot(this.eye.x-p.x,this.eye.z-p.z)<SHELL_BLAST) this.takeHit(this.connId ?? -1,'rocket',false,undefined,'shell');
  }

  private placePier() {
    if (this.pierView) dropModel(this.scene, this.pierView.group);
    this.pierView = null;
    this.placeBikeProps();
    const s = this.suburbs;
    const lay = PLAY && s ? seaLayout(s) : null;
    this.pier = lay && s?.beach ? makePier(lay, beachY(s.beach, lay.pier.root) ?? SEA_Y) : null;
    const pier = this.pier;
    if (!pier) return this.dropBoats();
    if (!this.boatKit) return;
    this.pierView = drawPier(this.boatKit, pier);
    this.pierView.group.traverse((o) => (o.castShadow = false));
    this.scene.add(this.pierView.group);
    if (!this.wake) this.scene.add((this.wake = new Wake()).mesh);
    const key = pier.docks.map((d) => `${d.x},${d.z}`).join(';');
    const moved = key !== this.dockKey;
    this.dockKey = key;
    pier.docks.forEach((dock, i) => {
      let b = this.boats.find((x) => x.dock.slot === dock.slot);
      if (!b) {
        b = { kind: dock.kind, view: makeBoatView(this.boatKit!, dock.kind, i * 2.3), state: this.docked(dock), dock, wreck: null, idle: 0 };
        this.boats.push(b);
        this.scene.add(b.view.obj);
      }
      b.dock = dock;
      if (moved && b !== this.boating) b.state = this.docked(dock);
    });
  }

  // 觀海平台、長椅、租車站看板（S158）：平台用碼頭的 ramp，船與長椅的模型都載好才畫
  private placeBikeProps() {
    if (this.bikeProps) dropModel(this.scene, this.bikeProps);
    this.bikeProps = null;
    const w = PLAY ? this.suburbs?.bikeway : null;
    if (!w || !this.boatKit || !this.bikeKit) return;
    this.bikeProps = drawBikewayProps({ ramp: this.boatKit.ramp, ...this.bikeKit }, w);
    this.scene.add(this.bikeProps);
  }

  // 夜店的門與 OFFICE 招牌（S162；S185 起在市政大樓後方那棟的北牆，建築本體跟市政大樓一起畫）；不在城市群組，自己收
  private placeOffice(layout: CityLayout) {
    if (this.officeSign) dropOfficeObject(this.scene, this.officeSign);
    this.officeSign = null;
    const prevSite = this.officeAt;
    this.officeAt = officeSite(layout);
    const same = prevSite && this.officeAt && prevSite.at.x === this.officeAt.at.x && prevSite.at.z === this.officeAt.at.z;
    if (!same) this.dropBouncers();
    if (!this.officeAt) return;
    this.officeSign = makeOfficeSign(this.officeAt, this.groundAt(officeDoorOutside(this.officeAt), 0));
    this.scene.add(this.officeSign);
  }

  // OFFICE 的房間：第一次進去才建（同砲塔室，matcap 材質：地圖底下照不到光）；家具載好後重建一次
  private buildOffice(rebuild = false) {
    if (this.officeRoom && !rebuild) return;
    if (this.officeRoom) dropOfficeObject(this.scene, this.officeRoom);
    const matcap = roomMatcap();
    const mats = new Map<string, THREE.Material>();
    const mat = (color: THREE.Color | string, map?: THREE.Texture | null) => {
      const c = new THREE.Color(color);
      const key = `${c.getHexString()}|${map?.uuid ?? ''}`;
      if (!mats.has(key)) mats.set(key, matcap ? new THREE.MeshMatcapMaterial({ color: c, matcap, map: map ?? null }) : new THREE.MeshBasicMaterial({ color: c, map: map ?? null }));
      return mats.get(key)!;
    };
    this.officeRoom = buildOfficeRoom(this.officeKit, mat);
    this.scene.add(this.officeRoom);
  }

  /** 子母畫面（S185，2026-11-24 使用者）：遊戲畫布的影像串流。只有 3D 畫面——名牌、HUD、電視的 YouTube 是網頁元素，不在裡面。 */
  pipStream(fps = 30): MediaStream {
    return this.renderer.domElement.captureStream(fps);
  }

  /** 喝醉走路不穩（S185）：方向鍵照醉的程度忽左忽右偏。 */
  private stagger(input: [number, number]): [number, number] {
    const now = performance.now() / 1000;
    return stagger(input, drunkAt(this.drunk, now), now);
  }

  /** 吧檯的 Bartender（S185）：居民同一套角色，第一次在房間裡看到時建（角色模型晚載好也補得上）；點酒時倒酒動作一次。 */
  private ensureBartender() {
    if (this.bartender || !this.resKit) return;
    const kit = this.resKit[4]!;
    const root = cloneSkinned(kit.scene);
    root.scale.setScalar(kit.scale);
    const at = fromOffice(BAR.tender);
    root.position.set(at.x, ROOM_Y, at.z);
    root.rotation.y = BAR.tender.heading;
    const mixer = new THREE.AnimationMixer(root);
    const idle = mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, 'idle')!);
    const pour = mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, 'interact-right')!);
    pour.setLoop(THREE.LoopOnce, 1);
    mixer.addEventListener('finished', () => idle.reset().fadeIn(0.2).play());
    idle.play();
    this.scene.add(root);
    this.bartender = { root, mixer, idle, pour };
  }

  /** 吧檯點一杯（S185）：喝到 BLACKOUT_AT 杯就斷片。 */
  private orderDrink(): boolean {
    if (this.blackoutAt !== null || this.lying()) return false;
    const now = performance.now() / 1000;
    this.drunk = addDrink(this.drunk, now);
    const n = Math.round(drunkAt(this.drunk, now));
    if (this.bartender) {
      this.bartender.idle.fadeOut(0.2);
      this.bartender.pour.reset().fadeIn(0.2).play();
    }
    this.events.drink?.(n, DRINKS[(n - 1 + DRINKS.length) % DRINKS.length]!);
    if (blackedOut(drunkAt(this.drunk, now))) {
      this.blackoutAt = now;
      this.stopAiming();
      this.keys.clear();
      this.events.blackout?.(true);
    }
    return true;
  }

  /** 斷片倒地 BLACKOUT_SECONDS 秒後：酒醒、離開夜店、躺回住家二樓床上（沒有住家就站到夜店門外）。 */
  private updateBlackout(now: number) {
    if (this.blackoutAt === null || now - this.blackoutAt < BLACKOUT_SECONDS) return;
    this.blackoutAt = null;
    this.drunk = SOBER;
    if (this.home) {
      this.leaveOffice(true);
      this.lieOnBed();
    } else this.leaveOffice();
    this.events.blackout?.(false);
  }

  /** E：側門前進 OFFICE、房間出口出來（S162）。有做事回 true。 */
  private officeDoorE(): boolean {
    if (this.mode !== 'walk' || this.driving || this.inVehicle || this.dead !== null || this.flight || this.tower) return false;
    if (this.inOfficeRoom) {
      if (atBar(this.eye)) return this.orderDrink();
      if (atClubSwitch(this.eye)) {
        this.toggleClubScreen(); // 銀幕開關（S185）：CityView 每次送狀態帶 cs
        return true;
      }
      if (!atOfficeExit(this.eye) || this.lying()) return false;
      this.leaveOffice();
      return true;
    }
    if (!atOfficeDoor(this.officeAt, this.eye)) return false;
    return this.officeGate();
  }

  // ===== 夜店門口的保鏢與年齡確認（S195） =====

  // 地上積雪與濕地（S196，見 weatherSurface.ts）：城市與郊區群組的材質每秒補一次（新建的物件、換的車款也補到）；
  // 遮蔽＝住家、車庫、好市多（照 weatherShelter，屋頂下 0.15 以下）與城外地標（聖地、基地建築等，外框裡高度 6 成以下：室內地板不積）
  private weatherPatchAt = 0;
  private updateWeatherSurface(dt: number, shelters: ReadonlyArray<{ box: Box; roof: number }>) {
    this.weatherPatchAt -= dt;
    if (this.weatherPatchAt <= 0) {
      this.weatherPatchAt = 1;
      patchWeatherTree(this.city);
      if (this.suburbGroup) patchWeatherTree(this.suburbGroup);
    }
    const g = this.weatherFx.ground();
    const k = this.pixelOn ? 0 : this.timeMix;
    const list = shelters.map((s) => ({ box: s.box, cut: s.roof - 0.15 }));
    for (const l of this.landmarks.values()) if (list.length < MAX_SHELTERS) list.push({ box: l.box, cut: l.y + l.top * 0.6 });
    setWeatherSurface(g.snow * k, g.wet * k, this.dimSky, list);
  }

  /** CityView 照帳號給（/me 的 age_gate、手機設定改了也給）；只影響下一次要進門。 */
  setAgeGate(g: AgeGate) {
    this.ageGate = g;
  }

  /** 門口按 E：已滿 18 直接進；未滿 18 被推出去；還沒確認問一次（CityView 跳視窗）。剛被推過、還沒離開門口就先擋著。 */
  private officeGate(): boolean {
    if (this.shove) return true;
    if (!this.shoveArmed || performance.now() / 1000 < this.shoveRearm) return true;
    if (this.ageGate === 'adult') this.enterOffice();
    else if (this.ageGate === 'minor') this.startShove();
    else {
      this.keys.clear();
      this.stopAiming();
      this.events.ageGate?.();
    }
    return true;
  }

  /** 年齡確認的回答（CityView）：adult 直接接著進門（不用再按 E），minor 被保鏢推倒，null（關掉視窗）什麼都不做。人已經離開門口就不做。 */
  answerAgeGate(g: 'adult' | 'minor' | null) {
    if (!g) return;
    this.ageGate = g;
    if (this.mode !== 'walk' || this.inOfficeRoom || this.shove || this.dead !== null || this.driving || this.inVehicle || !atOfficeDoor(this.officeAt, this.eye)) return;
    if (g === 'adult') this.enterOffice();
    else this.startShove();
  }

  private bouncersBusy(): Set<number> {
    const busy = new Set<number>();
    for (const peer of this.peers.values()) if (peer.state.shove) busy.add(peer.state.shove.side);
    return busy;
  }

  private startShove() {
    const site = this.officeAt;
    if (!site) return;
    const side = pickBouncer(bouncerPosts(site), this.eye, this.bouncersBusy());
    if (side === null) {
      this.events.bouncer?.('busy'); // 兩個保鏢都在推別人：先擋著，等一下再按
      return;
    }
    this.stopAiming();
    this.keys.clear();
    this.jumpY = this.jumpV = 0;
    const now = performance.now() / 1000;
    this.shove = { start: now, side, from: { x: this.eye.x, z: this.eye.z }, dir: { x: site.out.x, z: site.out.z } };
    this.bouncers[side]?.say(bouncerLine(Math.random() * 1000), now);
    this.events.bouncer?.('shoved');
  }

  /** 被推的那段取代 walk()：照時間軸往後退（照牆與東西擋）、踉蹌、跌坐、爬起來；鏡頭從門外斜前方拍保鏢與自己。 */
  private updateShove(dt: number) {
    const sh = this.shove!;
    const now = performance.now() / 1000;
    const age = now - sh.start;
    const st = pushAt(age);
    const want = { x: sh.from.x + sh.dir.x * PUSH_BACK * st.back, z: sh.from.z + sh.dir.z * PUSH_BACK * st.back };
    const p = this.keep(moveWithin({ x: this.eye.x, z: this.eye.z }, want.x - this.eye.x, want.z - this.eye.z, this.walkBoxes, this.walkArea!), PLAYER_RADIUS, true, this.feet(), this.eye);
    const ground = this.groundAt(p, 0);
    this.eye.set(p.x, ground + EYE_HEIGHT, p.z);
    this.myPose = st.pose;
    // 臉朝門（被推的人背對外面往後倒）
    if (this.avatar) this.avatar.root.rotation.y = Math.atan2(-sh.dir.x, -sh.dir.z);
    const post = this.officeAt ? bouncerPosts(this.officeAt)[sh.side] : null;
    const side = post ? { x: post.x - sh.from.x, z: post.z - sh.from.z } : { x: 0, z: 0 };
    const mid = { x: (p.x + (post?.x ?? p.x)) / 2, z: (p.z + (post?.z ?? p.z)) / 2 };
    // 門外 2.6、往保鏢那側偏 1：看得到保鏢的手與往後倒的人；不低於地面
    const cam = { x: mid.x + sh.dir.x * 2.6 + side.x * 1.2, z: mid.z + sh.dir.z * 2.6 + side.z * 1.2 };
    this.camera.position.set(cam.x, ground + 1.15, cam.z);
    this.camera.lookAt(mid.x, ground + 0.45, mid.z);
    this.updateAvatar(null, dt);
    if (age >= PUSH_SECONDS) {
      this.shove = null;
      this.myPose = 'idle';
      this.shoveRearm = now + PUSH_REARM;
      this.shoveArmed = false;
      // 鏡頭回到人身上、面向門
      this.camera.position.copy(this.eye);
      this.camera.lookAt(this.eye.x - sh.dir.x, this.eye.y, this.eye.z - sh.dir.z);
      this.events.bouncer?.('up');
    }
  }

  /** 每格：第一次有門口與角色模型就建兩個保鏢；照自己與別人的「被推」播動作；離開門口才重新上膛。 */
  private updateBouncers(dt: number) {
    const site = this.officeAt;
    if (!site || !PLAY) return;
    if (!this.bouncers.length) {
      if (!this.resKit) return;
      const kits = [this.resKit[AVATARS.indexOf('male-b')], this.resKit[AVATARS.indexOf('male-d')]];
      if (!kits[0] || !kits[1]) return;
      this.bouncers = bouncerPosts(site).map((post, i) => new BouncerView(kits[i]!, post, i as 0 | 1));
      for (const b of this.bouncers) this.scene.add(b.root);
      this.updateWalkBoxes();
    }
    if (!this.shoveArmed && !atOfficeDoor(this.officeAt, this.eye)) this.shoveArmed = true;
    const now = performance.now() / 1000;
    const y = this.groundAt(officeDoorOutside(site), 0);
    const pushes = new Map<number, { age: number; at: Point }>();
    if (this.shove) pushes.set(this.shove.side, { age: now - this.shove.start, at: this.shove.from });
    for (const peer of this.peers.values()) {
      const s = peer.state.shove;
      if (s && !pushes.has(s.side)) pushes.set(s.side, { age: s.age + (now - peer.at), at: peer.shown });
    }
    const me = this.mode === 'walk' && !this.inOfficeRoom ? { x: this.eye.x, z: this.eye.z } : null;
    for (const b of this.bouncers) b.update(now, dt, y, me, pushes.get(b.side) ?? null);
  }

  /** 保鏢站的地方擋人（S195）：兩個小方框，門口中間留給人進出。 */
  private bouncerBoxes(radius: number): Box[] {
    if (!this.officeAt || !PLAY) return [];
    const half = 0.14 + radius;
    return bouncerPosts(this.officeAt).map((p) => ({ minX: p.x - half, maxX: p.x + half, minZ: p.z - half, maxZ: p.z + half }));
  }

  private dropBouncers() {
    for (const b of this.bouncers) b.dispose();
    this.bouncers = [];
  }

  private enterOffice() {
    this.holster();
    this.buildOffice();
    const p = fromOffice({ x: OFFICE.spawn.x + (Math.random() - 0.5) * 0.6, z: OFFICE.spawn.z - Math.random() * 0.3 }); // 同時進來的人錯開
    this.inOfficeRoom = true;
    this.events.office?.(true);
    if (this.hovered !== null) this.setHovered(null); // 外面準心對到的那棟（審查截圖：浮框留在房間裡）
    this.jumpY = this.jumpV = 0;
    this.keys.clear();
    this.eye.set(p.x, ROOM_Y + EYE_HEIGHT, p.z);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(p.x, this.eye.y, p.z - 1); // 面向舞台（房間北邊）
  }

  /** 回到側門外（面向外）；quiet：死掉、回俯瞰、前往時只清狀態，位置由呼叫的人決定。 */
  private leaveOffice(quiet = false) {
    if (!this.inOfficeRoom) return;
    this.inOfficeRoom = false;
    this.events.office?.(false);
    if (this.rite) this.rite = null;
    if (quiet || !this.officeAt) return;
    const p = officeDoorOutside(this.officeAt);
    this.eye.set(p.x, this.groundAt(p, 0) + EYE_HEIGHT, p.z);
    this.keys.clear();
    this.camera.position.copy(this.eye);
    this.camera.lookAt(p.x + Math.sin(p.heading), this.eye.y, p.z + Math.cos(p.heading));
  }

  // OFFICE 裡騎辦公椅（S163）：照 drive.ts 開（CHAIR 幾乎能原地轉、抓地弱），擋的是房間的牆與家具、別的辦公椅；
  // 撞到東西照力道打轉、鏡頭晃一下（可愛的回彈）；鏡頭在身後、夾在房間裡（同 roomStep）
  private driveChair(dt: number) {
    const d = this.driving!;
    const tr = this.traffic!.state;
    let throttle = 0;
    let steer = 0;
    for (const k of this.keys) {
      const m = MOVE_KEYS[k];
      if (!m) continue;
      throttle += m[0];
      steer -= m[1];
    }
    if (this.paused) throttle = steer = 0;
    const { bounds, boxes } = officeWalk(0);
    const area = { minX: bounds.minX + CHAIR.body.len, maxX: bounds.maxX - CHAIR.body.len, minZ: bounds.minZ + CHAIR.body.len, maxZ: bounds.maxZ - CHAIR.body.len };
    const poses = [...tr.cars.filter((c) => c !== d.car && isChair(c.variant) && c.free).map((c) => carPose(tr, c)), ...this.peerPoses('drive', ROOM_Y)];
    const input = { throttle, steer, handbrake: this.keys.has('Space'), t: performance.now() / 1000 };
    const steps = Math.ceil(dt / DRIVE_STEP);
    let bump = 0;
    for (let i = 0; i < steps; i++) {
      const r = drive(d.state, input, dt / steps, boxes, area, poses, CHAIR);
      bump = Math.max(bump, r.impact);
      d.state = { x: r.x, z: r.z, heading: r.heading, speed: r.speed, slip: r.slip, drift: r.drift, spin: r.spin };
    }
    if (bump > 0.25) {
      // 撞到：照力道往一邊打轉（drive 的 spin 會慢慢收掉）、鏡頭震一下
      d.state = { ...d.state, spin: (d.state.spin ?? 0) + (Math.random() < 0.5 ? -1 : 1) * Math.min(CHAIR_SPIN, bump * CHAIR_SPIN) };
      this.shake = Math.max(this.shake, Math.min(SHAKE, bump * CRASH_SHAKE * 0.5));
    }
    d.car.free = { x: d.state.x, z: d.state.z, heading: d.state.heading };
    d.lean = 0;
    this.eye.set(d.state.x, ROOM_Y + EYE_HEIGHT, d.state.z);
    // 鏡頭：車頭方向加滑鼠繞看（d.yaw），身後斜上方，碰牆沿線拉近
    const h = d.state.heading + d.yaw;
    const back = { x: -Math.sin(h), z: -Math.cos(h) };
    const { bounds: room } = officeWalk(0.05);
    let k = 1;
    const reach = 0.9;
    if (back.x) k = Math.min(k, ((back.x > 0 ? room.maxX : room.minX) - d.state.x) / (back.x * reach));
    if (back.z) k = Math.min(k, ((back.z > 0 ? room.maxZ : room.minZ) - d.state.z) / (back.z * reach));
    k = Math.max(0.2, Math.min(1, k));
    const camY = Math.min(ROOM_Y + 0.6 * k + 0.2, ROOM_Y + OFFICE_H * ROOM_SCALE - 0.05);
    this.camera.position.set(d.state.x + back.x * reach * k, camY, d.state.z + back.z * reach * k);
    this.camera.lookAt(d.state.x - back.x * 0.6, ROOM_Y + 0.15 - d.pitch * 0.5, d.state.z - back.z * 0.6);
    this.seatAvatar(d.state, ROOM_Y, 0, 'pillion', 0, dt, CHAIR_SEAT);
  }

  // OFFICE 裡走路（S162）：同砲塔室（roomStep）；坐在沙發上照躺椅那套第一人稱，動了就起身
  private walkOffice(dt: number) {
    this.ensureBartender();
    this.bartender?.mixer.update(dt);
    if (this.blackoutAt !== null) {
      // 斷片：倒在原地，鏡頭跟著慢慢往地上倒
      const k = Math.min(1, (performance.now() / 1000 - this.blackoutAt) / 1.2);
      this.myPose = 'die';
      this.thirdPerson = false;
      this.camera.position.set(this.eye.x, this.eye.y - k * (EYE_HEIGHT - 0.08), this.eye.z);
      this.updateAvatar(null, dt);
      return;
    }
    if (this.lying()) {
      const [fw, st] = this.paused ? [0, 0] : moveInput(this.keys);
      if (fw || st) this.rite = null;
      this.firstPerson = true;
      this.lieEye(this.camera.position);
      this.myPose = 'idle';
      this.updateAvatar(null, dt);
      return;
    }
    this.firstPerson = false;
    const { bounds, boxes } = officeWalk(PLAYER_RADIUS);
    this.roomStep(bounds, boxes, ROOM_Y + OFFICE_H * ROOM_SCALE, 1, dt);
  }

  private docked(d: Dock): BoatState {
    return { x: d.x, z: d.z, heading: d.heading, speed: 0, slip: 0 };
  }

  private dropBoats() {
    if (this.boating) this.leaveBoat(true);
    for (const b of this.boats) dropModel(this.scene, b.view.obj);
    this.boats = [];
    this.dockKey = '';
    if (this.pierView) dropModel(this.scene, this.pierView.group);
    this.pierView = null;
  }

  // 別人在開這一種船（每個人城裡各一艘，別人開走時自己那艘藏起來、不能上）
  private peerBoat(slot: number): Peer | null {
    for (const p of this.peers.values()) if (p.state.mode === 'boat' && p.state.variant === slot) return p;
    return null;
  }

  // 碼頭或水中可登上附近沒人駕駛、夠慢的船。
  private nearBoat() {
    const pier = this.pier;
    if (!pier || this.boating || this.aboard || this.driving || this.dead !== null || this.flight || this.tower || this.kaiju) return null;
    if (!onPier(pier, this.eye, -0.3) && !this.swimmingAt(this.eye, this.feet())) return null;
    let best: CityScene['boats'][number] | null = null;
    let bestD = BOAT_REACH;
    for (const b of this.boats) {
      if (b.wreck !== null || Math.abs(b.state.speed) > BOARD_SPEED || this.peerBoat(b.dock.slot)) continue;
      const d = toBoat(this.eye, b.state, BOATS[b.kind].body);
      if (d < bestD) [best, bestD] = [b, d];
    }
    return best;
  }

  private boardBoat(b: CityScene['boats'][number]) {
    this.stopAiming();
    this.boating = b;
    this.swimState = freshSwim();
    this.navyDents = 0;
    b.idle = 0;
    this.heliLook = { yaw: 0, pitch: 0 };
    this.keys.clear();
    this.jumpY = this.jumpV = 0;
    if (this.hovered !== null) this.setHovered(null);
  }

  // 靠碼頭正常下船；外海跳到船側並停船，方便游回來。force 用於重建。
  private leaveBoat(force = false) {
    const b = this.boating;
    const pier = this.pier;
    if (!b) return;
    const body = BOATS[b.kind].body;
    const close = !!pier && boatToPier(pier, { ...b.state, len: body.len, w: body.w }) < BOAT_REACH && Math.abs(b.state.speed) <= BOARD_SPEED;

    this.boating = null;
    this.keys.clear();
    b.idle = 0;
    const side = body.w + PLAYER_RADIUS + 0.25;
    const out = { x: b.state.x + Math.cos(b.state.heading) * side, z: b.state.z - Math.sin(b.state.heading) * side };
    const p = (close || force) && pier ? landingOnPier(pier, b.state, PLAYER_RADIUS) : force && this.suburbs ? keepAshore(this.suburbs, b.state, PLAYER_RADIUS, true) : out;
    if (!close && !force) b.state = { ...b.state, speed: 0, slip: 0 };
    this.jumpY = this.jumpV = 0;
    this.eye.set(p.x, this.groundAt(p) + EYE_HEIGHT, p.z);
    this.avatar?.root.rotation.set(0, b.state.heading, 0);
  }

  // 這艘船這格開一下（自己開、沒人開滑行共用）：切小步，擋船的是碼頭、別艘船，範圍是海上
  private moveBoat(b: CityScene['boats'][number], input: BoatInput, dt: number) {
    const beach = this.suburbs?.beach;
    const area = this.walkArea;
    if (!beach || !area) return;
    const h = BOATS[b.kind];
    const others: Pose[] = [];
    for (const o of this.boats) if (o !== b && o.wreck === null && !this.peerBoat(o.dock.slot)) others.push({ ...o.state, body: BOATS[o.kind].body });
    for (const p of this.peers.values()) if (p.boat) others.push({ ...p.shown, body: BOATS[p.boat.kind].body });
    const navalStart=others.length;
    others.push(...(this.seaLife?.colliders()??[]));
    const port = this.suburbs ? portOf(this.suburbs) : null;
    const military = port ? portBoatBoxes(port) : [];
    const boxes = [...(this.pier ? pierBoxes(this.pier) : []), ...military];
    const env = { boxes, bounds: boatBounds(area, beach), others, afloat: (p: Point, heading: number, body: Body) => keepAfloat(beach, p, heading, body) };
    for (let left = dt; left > 1e-6; left -= BOAT_STEP) {
      const step = Math.min(left, BOAT_STEP);
      const before = b.state;
      const r = stepBoat(before, input, step, h, env);
      if (b === this.boating && r.impact > 0.6 && performance.now() / 1000 - this.navalHitAt > 2) {
        const trial = { x: before.x + Math.sin(before.heading) * before.speed * step * 2, z: before.z + Math.cos(before.heading) * before.speed * step * 2, heading: before.heading, body: h.body };
        if ((r.hit !== null && r.hit >= navalStart) || military.some(box => carsOverlap(trial, { x: (box.minX+box.maxX)/2, z: (box.minZ+box.maxZ)/2, heading: 0, body: {w:(box.maxX-box.minX)/2,len:(box.maxZ-box.minZ)/2} }))) {
          this.navalHitAt = performance.now()/1000; this.crime('navalCollision');
        }
      }
      b.state = { x: r.x, z: r.z, heading: r.heading, speed: r.speed, slip: r.slip };
      if (r.impact > 1 && b === this.boating) this.shake = Math.max(this.shake, Math.min(SHAKE * 2, r.impact * CRASH_SHAKE));
    }
  }

  // 開船：W／S 油門、A／D 轉向、空白鍵急轉（同開車）；鏡頭在船尾後上方、滑鼠繞著看（同直升機、飛機）。看面板、手機時放開油門照樣滑
  private driveBoat(dt: number) {
    const b = this.boating!;
    const [fw, st] = this.paused ? [0, 0] : moveInput(this.keys);
    this.moveBoat(b, { throttle: Math.sign(fw), steer: -Math.sign(st), sharp: !this.paused && this.keys.has('Space') }, dt);
    this.followHeli({ ...b.state, y: SEA_Y + 0.3 }, dt, BOAT_CAM[b.kind]);
    if (this.boatFirstPerson) {
      const s = b.state, yaw = s.heading + this.heliLook.yaw;
      this.camera.position.set(s.x + Math.sin(s.heading)*BOATS[b.kind].body.len*0.55, SEA_Y + (b.kind === 'cruiser' ? BOAT_TOP.cruiser + 0.2 : 0.65), s.z + Math.cos(s.heading)*BOATS[b.kind].body.len*0.55);
      this.camera.lookAt(s.x + Math.sin(yaw) * 20, this.camera.position.y - Math.sin(this.heliLook.pitch) * 20, s.z + Math.cos(yaw) * 20);
    }
  }

  /** 船被打爆（S139）：爆炸、燒黑往下沉，BOAT_RESPAWN 秒後碼頭換一艘新的；自己在開就陣亡。 */
  private sinkBoat(b: CityScene['boats'][number], kill: Kill | null) {
    if (b.wreck !== null) return;
    const s = b.state;
    this.boom(new THREE.Vector3(s.x, SEA_Y + BOAT_TOP[b.kind] / 2, s.z));
    b.wreck = BOAT_RESPAWN;
    b.state = { ...s, speed: 0, slip: 0 };
    burn(b.view.obj);
    if (b !== this.boating) return;
    this.boating = null;
    this.eye.set(s.x, SEA_Y + EYE_HEIGHT, s.z);
    this.die('hit', kill ?? { by: null, how: 'crash' });
  }

  // 每格：沉了的往下沉、倒數完換新的；別人在開那一種時藏起來；沒人開的照速度滑、離開碼頭太久開回去；起伏、尾浪、浮標
  private updateBoats(dt: number) {
    const t = Date.now() / 1000;
    for (const b of this.boats) {
      if (b.wreck !== null) {
        b.wreck -= dt;
        if (b.wreck <= 0) {
          dropModel(this.scene, b.view.obj);
          b.view = makeBoatView(this.boatKit!, b.kind, b.view.seed);
          this.scene.add(b.view.obj);
          [b.wreck, b.idle, b.state] = [null, 0, this.docked(b.dock)];
        }
      }
      const other = b !== this.boating && this.peerBoat(b.dock.slot);
      b.view.obj.visible = !other && (b.wreck === null || b.wreck > BOAT_RESPAWN - 8); // 沉下去 8 秒後藏起來
      if (other) continue;
      if (b !== this.boating && b.wreck === null) {
        if (b.state.speed || b.state.slip) this.moveBoat(b, { throttle: 0, steer: 0 }, dt);
        const away = Math.hypot(b.state.x - b.dock.x, b.state.z - b.dock.z) > 1;
        const swimmers = [ ...(this.mode === 'walk' && !this.inVehicle ? [this.eye] : []), ...[...this.peers.values()].filter(p => p.state.mode === 'walk').map(p => p.shown) ];
        const nearby = swimmers.some(p => Math.hypot(p.x - b.state.x, p.z - b.state.z) < 12);
        b.idle = away && !nearby && Math.abs(b.state.speed) < 0.3 ? b.idle + dt : 0;
        if (b.idle > BOAT_RETURN) [b.idle, b.state] = [0, this.docked(b.dock)];
      }
      placeBoatView(b.view, b.state, t, b.wreck === null ? 0 : Math.min(3, (BOAT_RESPAWN - b.wreck) * 0.6));
      if (b.kind === 'speedboat' && b.wreck === null) this.wake?.emit(b, sternOf(b.kind, b.state), b.state.speed, BOATS.speedboat.top, dt);
    }
    this.wake?.update(dt, this.nightness());
    if (this.pierView) bobBuoys(this.pierView.buoys, t);
  }

  // 別人不開船了：自己城裡那一種搬到他畫出來的最後位置，照他的速度滑一段
  private takeBoatFrom(p: Peer) {
    const b = this.boats.find((x) => x.dock.slot === p.state.variant);
    if (!b || b === this.boating || b.wreck !== null) return;
    b.state = { x: p.shown.x, z: p.shown.z, heading: p.shown.heading, speed: p.state.speed, slip: 0 };
    b.idle = 0;
  }

  // 別人在開的直升機（S35：同時只有一台，有人在開時自己城裡那台藏起來）
  private peerPilot(): [number, Peer] | null {
    for (const e of this.peers) if (e[1].state.mode === 'heli') return e;
    return null;
  }

  // 別人開的直升機畫出來的狀態（乘客跟著它）
  private peerHeliState(p: Peer): HeliState {
    return { x: p.shown.x, z: p.shown.z, y: this.groundAt(p.shown) + p.lift, heading: p.shown.heading, vx: 0, vz: 0, vy: 0, spin: 0, roll: 0 };
  }

  // 走到別人開著、已經著陸的直升機旁邊，而且還有空位：回駕駛與空的座位
  private nearPeerHeli(): { pilot: number; seat: number } | null {
    if (this.aboard || this.driving || this.dead !== null || this.flight || (this.tower && this.tower.phase !== 'roof')) return null;
    const e = this.peerPilot();
    if (!e) return null;
    const [pilot, p] = e;
    const s = this.peerHeliState(p);
    if (Math.hypot(s.x - this.eye.x, s.z - this.eye.z) > HELI_ENTER || Math.abs(s.y - this.heliFloor(s)) > 0.08) return null;
    const taken = new Set([...this.peers.values()].filter((o) => o.state.mode === 'ride' && o.state.ride === pilot).map((o) => o.state.seat));
    for (let seat = 1; seat <= HELI_SEATS; seat++) if (!taken.has(seat)) return { pilot, seat };
    return null;
  }

  private boardRide(kind: 'heli' | 'car' | 'plane', pilot: number, seat: number) {
    const p = this.peers.get(pilot);
    if (!p) return;
    this.stopAiming();
    this.tower = null;
    this.sync = null;
    this.riding = { kind, pilot, seat, last: kind === 'heli' ? this.peerHeliState(p) : kind === 'plane' ? this.peerPlaneState(p) : this.peerCarState(p) };
    this.heliLook = { yaw: 0, pitch: 0 };
    this.keys.clear();
    this.jumpY = this.jumpV = 0;
    if (this.hovered !== null) this.setHovered(null);
  }

  // 乘客下車：汽車站到車的左邊；直升機、飛機著陸時站到旁邊、在空中就跳機
  private leaveRide() {
    const ride = this.riding!;
    const s = ride.last;
    this.riding = null;
    this.cancelGrenade(); // 乘客下車也取消蓄力（S96）
    if (ride.kind === 'car') return this.standBesideCar(s);
    if (ride.kind === 'plane') {
      if (s.y - this.groundAt(s, s.y) > 0.05) return this.bailOut(s);
      return this.standBesidePlane(s);
    }
    if (s.y - this.heliFloor(s) > 0.08) return this.bailOut(s);
    this.standBesideHeli(s);
  }

  // 別人開的小飛機（S64，乘客跟著它）：高度照他送的那層加離地高度；在空中時帶著約最慢飛行速度往機頭方向（跳機用，速度沒同步）
  private peerPlaneState(p: Peer): HeliState {
    const y = this.groundAt(p.shown, p.state.level ?? undefined) + p.lift;
    const v = p.lift > 0.05 ? PLANE_BAIL_SPEED : 0;
    return { x: p.shown.x, z: p.shown.z, y, heading: p.shown.heading, vx: Math.sin(p.shown.heading) * v, vz: Math.cos(p.shown.heading) * v, vy: 0, spin: 0, roll: 0 };
  }

  // 走到別人開著、停在地上的小飛機旁邊，而且還有空位（S64，PLANE_SEATS 個）：回駕駛與空的座位
  private nearPeerPlane(): { pilot: number; seat: number } | null {
    if (this.aboard || this.driving || this.dead !== null || this.flight || this.tower) return null;
    for (const [pilot, p] of this.peers) {
      if (p.state.mode !== 'plane' || p.lift > 0.05 || Math.hypot(p.shown.x - this.eye.x, p.shown.z - this.eye.z) > PLANE_ENTER) continue;
      const taken = new Set([...this.peers.values()].filter((o) => o.state.mode === 'planeride' && o.state.ride === pilot).map((o) => o.state.seat));
      for (let seat = 1; seat <= PLANE_SEATS; seat++) if (!taken.has(seat)) return { pilot, seat };
    }
    return null;
  }

  // 乘客在地上下飛機：站到機身左邊（同駕駛 leavePlane），推回路面
  private standBesidePlane(s: HeliState) {
    this.keys.clear();
    let p = landingSpot({ x: s.x + Math.cos(s.heading) * PLANE_EXIT, z: s.z - Math.sin(s.heading) * PLANE_EXIT }, this.walkBoxes, this.walkArea!);
    if (this.highway) p = keepOnRoad(this.highway, p, PLAYER_RADIUS, s.y);
    this.eye.set(p.x, this.groundAt(p, s.y) + EYE_HEIGHT, p.z);
    this.avatar?.root.rotation.set(0, s.heading, 0);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.eye.x + Math.sin(s.heading), this.eye.y, this.eye.z + Math.cos(s.heading));
  }

  // 別人開的車畫出來的狀態（乘客跟著它；高度是地面）
  private peerCarState(p: Peer): HeliState {
    return { ...this.peerHeliState(p), y: p.lift }; // 開車的 lift 是他送的路面高度（S39：橫貫線底下的街道不會跑到橋面上）
  }

  // 下車站到車的左邊（同自己下車 getOut），被擋就推出去
  private standBesideCar(s: HeliState) {
    this.keys.clear();
    const out = { x: s.x + Math.cos(s.heading) * EXIT_SIDE, z: s.z - Math.sin(s.heading) * EXIT_SIDE };
    let p = landingSpot(out, this.walkBoxes, this.walkArea!);
    if (this.highway) p = keepOnRoad(this.highway, p, PLAYER_RADIUS, s.y);
    this.eye.set(p.x, this.groundAt(p, s.y) + EYE_HEIGHT, p.z);
    this.avatar?.root.rotation.set(0, s.heading, 0);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.eye.x + Math.sin(s.heading), this.eye.y, this.eye.z + Math.cos(s.heading));
  }

  // 別人開著、停下來的車旁邊，而且還有空位：回駕駛與空的座位（使用者要汽車也能載人）
  private nearPeerCar(): { pilot: number; seat: number } | null {
    if (this.aboard || this.driving || this.dead !== null || this.flight || this.tower) return null;
    for (const [pilot, p] of this.peers) {
      if (p.state.mode !== 'drive' || p.state.speed > CAR_BOARD_SPEED || Math.hypot(p.shown.x - this.eye.x, p.shown.z - this.eye.z) > ENTER_RANGE) continue;
      const taken = new Set([...this.peers.values()].filter((o) => o.state.mode === 'carride' && o.state.ride === pilot).map((o) => o.state.seat));
      const seats = isPedaled(p.state.variant) ? 0 : isMotorcycle(p.state.variant) ? MOTO_SEATS : HELI_SEATS; // 腳踏車、滑板車（S158）不載人
      for (let seat = 1; seat <= seats; seat++) if (!taken.has(seat)) return { pilot, seat };
    }
    return null;
  }

  // 當乘客每格：
  // 汽車跟著駕駛畫出來的位置，他下車（不開了、斷線）就留在原地等自己按 F 下車；
  // 直升機跟著現在在開的人（換人開就跟新的），沒人在開時跟著自己城裡那台（駕駛跳機後會往下掉，使用者要乘客自己按 F 跳機，來不及就跟著墜毀）
  private rideHeli(dt: number) {
    const ride = this.riding!;
    // 小飛機（S64）：跟著駕駛；他不開了（跳機、斷線）就跟著自己城裡那台（takePlaneFrom 搬過來、沒人開往下滑），要自己按 F 跳機
    if (ride.kind === 'plane') {
      const p = this.peers.get(ride.pilot);
      const pl = this.plane;
      if (p?.state.mode === 'plane') ride.last = this.peerPlaneState(p);
      else if (pl) {
        ride.pilot = -1;
        const v = pl.state.speed;
        ride.last = { ...ride.last, x: pl.state.x, y: pl.state.y, z: pl.state.z, heading: pl.state.heading, vx: Math.sin(pl.state.heading) * v, vz: Math.cos(pl.state.heading) * v };
      }
      return this.followHeli(ride.last, dt, PLANE_CAM);
    }
    if (ride.kind === 'car') {
      const p = this.peers.get(ride.pilot);
      // 駕駛不開了（下車、撞死、斷線）：乘客跟著下車站到旁邊（2026-11-06 使用者回報機車騎士撞死，後座的人消失：
      // 沒了騎士就沒有車可以坐，別人畫不出後座、自己也懸在原地）；機車騎士死了，後座跟著摔死（同日使用者要求）
      if (p?.state.mode !== 'drive') {
        if (!ride.moto || p?.state.pose !== 'die') return this.leaveRide();
        this.riding = null;
        this.eye.set(ride.last.x, ride.last.y + EYE_HEIGHT, ride.last.z);
        return this.die('hit', { by: null, how: 'crash' });
      }
      ride.last = this.peerCarState(p);
      ride.moto = isMotorcycle(p.car?.variant);
      // 坐摩托車後座（S43）：看得到自己坐在騎士後面
      if (p?.car && isMotorcycle(p.car.variant)) this.seatAvatar(ride.last, ride.last.y, p.car.lean, 'pillion', PILLION_BACK, dt);
      return this.followHeli(ride.last, dt);
    }
    const e = this.peerPilot();
    if (e) {
      ride.pilot = e[0];
      ride.last = this.peerHeliState(e[1]);
    } else if (this.heli) {
      ride.pilot = -1;
      ride.last = { ...this.heli.state };
    }
    this.followHeli(ride.last, dt);
  }

  // 鏡頭在機尾後上方跟著（開直升機、坐直升機共用），滑鼠繞著看
  private followHeli(s: { x: number; y: number; z: number; heading: number }, dt: number, cam: typeof HELI_CAM & { near?: number } = HELI_CAM) {
    this.eye.set(s.x, s.y + EYE_HEIGHT, s.z);
    const l = this.heliLook; // 不自己轉回機尾後（2026-11-13 使用者要求所有載具都關掉）
    const f = new THREE.Vector3(Math.sin(s.heading + l.yaw), 0, Math.cos(s.heading + l.yaw));
    const want = new THREE.Vector3(s.x, s.y + cam.height + cam.distance * Math.sin(l.pitch), s.z).addScaledVector(f, -cam.distance * Math.cos(l.pitch));
    want.y = Math.max(want.y, this.heliFloor(want) + cam.floor); // 往上看時鏡頭不鑽進地面、屋頂
    this.camera.position.lerp(want, Math.min(1, dt * CHASE_FOLLOW));
    // 滑鼠往上推（pitch 負）：鏡頭壓低之外，看的點也往上抬（2026-11-06 使用者要求乘客打得到頭上的直升機；子彈照準心）
    const up = Math.tan(Math.min(LOOK_UP_MAX, Math.max(0, -l.pitch) * 2)) * cam.ahead;
    const down = Math.min(1, Math.max(0, l.pitch) / HELI_PITCH[1]); // 往下拉多少（0～1）
    // 坦克（near）：看的點往車前地面拉近（瞄準用）；其他（飛機、直升機、船…）：看的點收回到載具身上，繞著它往下看，載具留在畫面中間
    // （2026-11-17 使用者回報開飛機往下看時飛機跑出畫面：鏡頭升到後上方、看的點還在機頭前 6）
    const ahead = cam.ahead * (1 - down * (1 - (cam.near ?? 0)));
    const lookY = cam.near === undefined ? cam.lookY * (1 - down) + EYE_HEIGHT * down : cam.lookY * (1 - down);
    this.camera.lookAt(s.x + f.x * ahead, s.y + lookY + up, s.z + f.z * ahead);
    this.updateSigns();
  }

  /** 車流主機送的直升機狀態（S35）：[x, y, z, heading, 是不是殘骸]；給晚進城的人、沒人在開時對齊。 */
  heliSync(): [number, number, number, number, 0 | 1] | null {
    const s = this.heli?.state;
    if (!s) return null;
    const r2 = (n: number) => Math.round(n * 100) / 100;
    return [r2(s.x), r2(s.y), r2(s.z), r2(s.heading), this.heli!.wreck === null ? 0 : 1];
  }

  /** 不是主機：照主機的直升機狀態（自己或別人在開時不理，那時以開的人為準）。 */
  applyHeli(data: unknown) {
    const h = this.heli;
    if (!h || this.aboard || this.peerPilot() || !Array.isArray(data) || data.length !== 5) return;
    if (!data.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000)) return;
    const [x, y, z, heading, wreck] = data as number[];
    if (!wreck && h.wreck !== null) {
      const pad = this.layout && helipadBuilding(this.layout);
      if (pad) this.spawnHeli(pad);
    } else if (wreck && h.wreck === null) this.shootDownHeli();
    Object.assign(this.heli!.state, { x, y, z, heading });
  }

  // F：開直升機時下機；直升機旁邊上機；其他照舊上下車（頂樓、空中不能上車）
  private pressF() {
    if (this.odm) return; // 盪在空中不能上車（S188）
    if (this.seaCombat?.active) { this.seaCombat.stop(); return; }
    if (!this.warship && this.seaCombat?.near(this.eye, this.feet()) && !this.inVehicle) { this.stopAiming(); this.seaCombat.toggle(); this.heliLook = { yaw: this.seaCombat.heading, pitch: 0.15 }; this.keys.clear(); return; }
    // 軍艦舵位（S147）：F 掌舵／離開舵位（離開就放掉油門，船慢慢漂）
    if (this.aaGun) { this.aaGun = false; this.aaFiring = false; this.keys.clear(); return; } // 離開防空砲
    if (this.atDoor('aa')) { // 後甲板紫色光圈：當防空砲手（2D 看不到天上，要 3D）
      if (this.pixelOn) { this.flashWarshipHud('防空砲要切到 3D 才看得到天上'); return; }
      this.stopAiming();
      this.aaGun = true;
      const d = this.camera.getWorldDirection(new THREE.Vector3());
      this.heliLook = { yaw: Math.atan2(d.x, d.z), pitch: -0.5 };
      this.keys.clear();
      return;
    }
    if (this.atHelm) {
      this.atHelm = false;
      this.keys.clear();
      if (this.helmFromRoom) { this.helmFromRoom = false; this.enterRoom('turret', 'helm'); } // 從艙門來的回砲塔室
      return;
    }
    // 軍艦的房間（S147 第 2 版）：房間裡照站的互動點；甲板上的入口按 F 進去
    if (this.interior) {
      const spot = this.roomSpot();
      if (spot === 'exit') this.leaveRoom();
      else if (spot === 'helm') { // 艙門：直接去掌舵（人照舊站在艦橋的門口跟著船；離開舵輪回這裡）
        this.leaveRoom();
        this.stopAiming();
        this.atHelm = true;
        this.helmFromRoom = true;
        this.heliLook = { yaw: 0, pitch: 0 };
      }
      else if (spot === 'sight' && this.seaCombat) { this.seaCombat.toggle(); this.heliLook = { yaw: this.seaCombat.heading, pitch: 0.15 }; this.keys.clear(); }
      return;
    }
    if (this.atDoor('helm')) { this.stopAiming(); this.atHelm = true; this.helmFromRoom = false; this.heliLook = { yaw: 0, pitch: 0 }; this.keys.clear(); return; } // 艦橋的門：直接掌舵（人留在門口，跟著船）
    if (this.atDoor('turret')) return this.enterRoom('turret');
    if (this.armyRide) return this.leaveArmy();
    if (this.gondolaWalk) return this.gondolaF(); // 車廂內優先處理纜車上下車
    const unit = this.nearArmyUnit();
    if (unit) return this.boardArmy(unit);
    if (this.flying) return this.leavePlane();
    if (this.nearPlane()) return this.boardPlane();
    if (this.boating) return this.leaveBoat();
    const boat = this.nearBoat();
    if (boat) return this.boardBoat(boat);
    if (this.piloting) return this.leaveHeli();
    if (this.riding) return this.leaveRide();
    if (this.nearHeli()) return this.boardHeli();
    const ride = this.nearPeerHeli();
    if (ride) return this.boardRide('heli', ride.pilot, ride.seat);
    const seat = this.nearPeerPlane();
    if (seat) return this.boardRide('plane', seat.pilot, seat.seat);
    const car = this.nearPeerCar();
    if (car) return this.boardRide('car', car.pilot, car.seat);
    if (this.railWalk) return this.railF();
    if (this.boardGondola()) return;
    const st = this.nearStation();
    if (st && !this.nearestCar() && !this.driving) return this.enterPlatform(st.r, st.i);
    if (!this.tower) this.toggleCar();
  }

  // 捷運一鍵進站、上下車（使用者要求，2D 走樓梯、對準車門很難）：地面在哪條線哪一站的樓梯口附近，沒有是 null
  private nearStation(): { r: Rail; i: number } | null {
    if (this.railWalk || this.inVehicle || this.feet() > 0.5) return null;
    for (const r of this.railways) {
      const i = r.stations.findIndex((st) => {
        const p = this.stationPoint(st, st.foot, (PLAT_OUT + STAIR_OUT) / 2);
        return Math.hypot(p.x - this.eye.x, p.z - this.eye.z) < STATION_NEAR;
      });
      if (i >= 0) return { r, i };
    }
    return null;
  }

  // 直接站到月台中間、靠列車那側（walkRail 下一格照月台高度擺好）
  private enterPlatform(r: Rail, i: number) {
    this.stopAiming();
    this.railLine = r === this.branch ? 'branch' : 'ring';
    this.railWalk = { kind: 'station', st: i, a: 0, b: PLAT_IN + PLAYER_RADIUS + 0.05 };
    this.jumpY = this.jumpV = 0;
    if (this.hovered !== null) this.setHovered(null);
  }

  // 轉乘站樓梯頂的指示牌（S125，使用者要求）：面向上樓的人，左右寫哪邊是哪條線（照兩條軌道實際在哪側決定）
  private addTransferSign(st: Station) {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 224;
    const g = canvas.getContext('2d');
    if (!g) return;
    // 上樓是往 −dir 走；面向 −dir 的右手邊 = (dir.z, −dir.x)。支線軌道在 side 那側
    const branchRight = st.dir.z * st.side.x - st.dir.x * st.side.z > 0;
    const ring = { name: '環狀線', to: '往各站・機場' };
    const branch = { name: '八卦山支線', to: '往八卦山站' };
    const [left, right] = branchRight ? [ring, branch] : [branch, ring];
    // 樓梯口夾在兩邊月台中間，牌子要跟樓梯一樣窄（太寬兩端的箭頭會被月台擋住，使用者截圖看到）：上下兩行，左邊那條在上
    g.fillStyle = '#1f3b57';
    g.fillRect(0, 0, 384, 224);
    g.fillStyle = '#ffffff';
    g.fillRect(16, 111, 352, 2);
    const row = (y: number, l: { name: string; to: string }, arrowLeft: boolean) => {
      g.fillStyle = '#ffffff';
      g.textBaseline = 'middle';
      g.font = 'bold 40px sans-serif';
      g.textAlign = arrowLeft ? 'left' : 'right';
      g.fillText(arrowLeft ? `← ${l.name}` : `${l.name} →`, arrowLeft ? 16 : 368, y);
      g.font = '24px sans-serif';
      g.fillStyle = '#c9d8e6';
      g.fillText(l.to, arrowLeft ? 66 : 318, y + 34);
    };
    row(38, left, true);
    row(150, right, false);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.385), new THREE.MeshBasicMaterial({ map: tex }));
    // 樓梯頂端、兩線月台中間的上方，吊在雨棚下
    const b = (PLAT_OUT + STAIR_OUT) / 2;
    sign.position.set(st.center.x + st.dir.x * (st.top - 0.1) + st.side.x * b, st.floor + 1.0, st.center.z + st.dir.z * (st.top - 0.1) + st.side.z * b);
    sign.rotation.y = Math.atan2(st.dir.x, st.dir.z); // 正面朝 +dir（樓梯那頭，上樓的人看得到）
    sign.userData.disposeMap = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.03), new THREE.MeshLambertMaterial({ color: '#2a3138' }));
    back.position.set(0, 0, -0.02);
    sign.add(back);
    for (const x of [-0.25, 0.25]) {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.02), new THREE.MeshLambertMaterial({ color: '#8a9096' }));
      rod.position.set(x, 0.26, -0.02);
      sign.add(rod);
    }
    this.addHigh(sign);
  }

  // 轉乘站（S125）：按 E 換到另一條線的月台（兩站同方向、只差在 side，站座標 a 一樣）；不在轉乘站的月台回 false
  private transferLine() {
    const w = this.railWalk;
    const p = this.transferPartner();
    if (!w || w.kind !== 'station' || !p) return false;
    this.railLine = p.rail === this.branch ? 'branch' : 'ring';
    this.railWalk = { kind: 'station', st: p.i, a: w.a, b: PLAT_IN + PLAYER_RADIUS + 0.05 };
    return true;
  }

  // 站在轉乘站時，另一條線的那一站（同名、也標了 transfer）；不在轉乘站是 null
  private transferPartner(): { rail: Rail; i: number; st: Station } | null {
    const w = this.railWalk;
    const here = w?.kind === 'station' ? this.activeRail?.stations[w.st] : null;
    if (!here?.transfer) return null;
    const rail = this.railLine === 'branch' ? this.rail : this.branch;
    const i = rail?.stations.findIndex((st) => st.transfer && st.name === here.name) ?? -1;
    return rail && i >= 0 ? { rail, i, st: rail.stations[i]! } : null;
  }

  // 在月台：車門開著就上車（站到最近的車門裡面），沒車就出站回樓梯口；在車廂：停站開門就在這站下車
  private railF() {
    const w = this.railWalk!;
    const r = this.activeRail!;
    if (w.kind === 'station') {
      const k = this.openTrainAt(w.st);
      if (k !== null) {
        const car = this.activeTrains[k]?.[0]?.g;
        this.railWalk = { kind: 'train', k, a: this.nearestDoor(TRAIN_LEN_ALL / 2 - w.a), x: 0, h: car?.rotation.y ?? 0 };
        return;
      }
      const st = r.stations[w.st]!;
      const p = this.stationPoint(st, st.foot + 0.5, (PLAT_OUT + STAIR_OUT) / 2);
      this.railWalk = null;
      this.eye.set(p.x, this.groundAt(p, 0) + EYE_HEIGHT, p.z);
      return;
    }
    if (w.kind === 'train') {
      const t = trainsAt(r, this.railClock())[w.k];
      if (!t || t.stop == null || doorsOpen(t) <= 0) return;
      this.railWalk = { kind: 'station', st: t.stop, a: TRAIN_LEN_ALL / 2 - w.a, b: PLAT_IN + PLAYER_RADIUS + 0.3 };
    }
  }

  // 開直升機（S35）：W／S 前後、A／D 轉向、空白鍵上升、Shift 下降；鏡頭在機尾後上方跟著
  private flyHeli(dt: number) {
    const h = this.heli!;
    const [fw, st] = moveInput(this.keys);
    const lift = (this.keys.has('Space') ? 1 : 0) - (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1 : 0);
    const step = stepHeli(h.state, { throttle: Math.sign(fw), yaw: -Math.sign(st), lift }, dt, this.heliFloor, this.heliBlocked, this.walkArea!);
    h.state = step.state;
    const s = h.state;
    if (step.hit > 0.5) this.heliImpact(step.hit);
    this.followHeli(s, dt);
  }

  // 開著的車被炸：車變成燒黑的殘骸留在原地（主機照被撞開的車倒數消失；不是主機的話停車事件帶著燒黑，主機那邊停一台燒黑的），人倒在車旁
  // 當乘客時載具被炸：人落在載具上一格的位置陣亡
  private dieRiding(kill: Kill) {
    const s = this.riding!.last;
    this.riding = null;
    this.eye.set(s.x, this.heliFloor(s) + EYE_HEIGHT, s.z);
    this.die('hit', kill);
  }

  private dieInCar(kill: Kill) {
    const car = this.driving!.car;
    if (this.race) this.race.variant = car.variant; // 重生換同款（raceRespawn）
    car.burnt = true;
    car.flats = 15;
    this.getOut(false, false);
    if (this.trafficHost) this.wrecks.set(car, WRECK_SECONDS);
    this.die('hit', kill);
  }

  // 撞到東西：撞的地方冒火花、鏡頭震（越快越大）
  private heliImpact(speed: number) {
    const s = this.heli!.state;
    this.impact(new THREE.Vector3(s.x + Math.sin(s.heading) * 0.8, s.y + 0.4, s.z + Math.cos(s.heading) * 0.8), new THREE.Vector3(0, 1, 0), 'metal');
    this.shake = Math.max(this.shake, Math.min(SHAKE, speed * 0.004));
  }

  // 每格：沒人開的直升機受重力往下掉（掉太快撞地就墜毀爆炸）；旋翼在飛時轉、停了慢慢停；往前飛時機頭往下壓、被撞時晃；殘骸倒數完換新的
  private updateHeli(dt: number) {
    const h = this.heli;
    if (!h) return;
    if (h.wreck !== null) {
      h.wreck -= dt;
      const pad = this.layout && helipadBuilding(this.layout);
      if (h.wreck <= 0 && pad) return this.spawnHeli(pad);
    }
    // 別人在開：同時只有一台，自己城裡這台藏起來、不動也不擋（他不開了再搬到他最後的位置，見 setPeer）
    const hidden = !this.piloting && !!this.peerPilot();
    h.obj.visible = !hidden;
    if (hidden) {
      if (h.parked) {
        h.parked = false;
        this.updateWalkBoxes();
      }
      return;
    }
    if (!this.piloting && this.walkArea) {
      const step = stepHeli(h.state, null, dt, this.heliFloor, this.heliBlocked, this.walkArea);
      h.state = step.state;
      // 墜毀：爆炸、變成殘骸（每個人城裡各自算，不送給別人，不然會炸好幾次）
      if (step.crashed && h.wreck === null) {
        this.boom(new THREE.Vector3(h.state.x, h.state.y + HELI_TOP / 2, h.state.z));
        this.shootDownHeli();
        // 還坐在上面沒跳機的乘客跟著陣亡（使用者要求）
        if (this.riding?.kind === 'heli') {
          this.riding = null;
          this.eye.set(h.state.x, this.heliFloor(h.state) + EYE_HEIGHT, h.state.z);
          this.die('hit', { by: null, how: 'crash' });
        }
      }
    }
    const s = h.state;
    const parked = !this.piloting && grounded(s, this.heliFloor);
    if (parked !== h.parked) {
      h.parked = parked;
      this.updateWalkBoxes();
    }
    const flying = h.wreck === null && !parked;
    h.spin += ((flying ? ROTOR_SPEED : 0) - h.spin) * Math.min(1, dt * (flying ? 1.5 : 0.5));
    h.rotor.rotation.y += h.spin * dt;
    h.tail.rotation.x += h.spin * 1.5 * dt;
    h.obj.position.set(s.x, s.y, s.z);
    const forward = s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading);
    h.obj.rotation.set((forward / HELI_SPEED) * HELI_TILT, s.heading, s.roll);
  }

  /** 走路站在哪座聖地的平台上（S38-2 起有儀式的才算）。 */
  private nearTemple(): SiteKind | null {
    if (!this.suburbs || this.mode !== 'walk' || this.driving || this.aboard || this.tower || this.flight || this.dead !== null) return null;
    const z = plazaAt(this.suburbs, this.eye);
    if (!z || !RITE_SITES.includes(z.kind)) return null;
    const c = siteCenter(z);
    const { w, d } = SITE_SIZE[z.kind];
    return Math.hypot(this.eye.x - c.x, this.eye.z - c.z) <= Math.max(w, d) / 2 + RITE_RANGE ? z.kind : null;
  }

  /** 站在哪個參拜定點上（S38，rites.ts 的 RITE_SPOTS）：世界座標與面向；不在定點上回 null。 */
  private riteSpot(): (RiteSpot & { wx: number; wz: number; heading: number }) | null {
    const kind = this.nearTemple();
    const z = kind && plazaAt(this.suburbs!, this.eye);
    if (!z) return null;
    for (const s of RITE_SPOTS[kind] ?? []) {
      const w = spotWorld(s, siteCenter(z), z.rotY);
      if (Math.hypot(this.eye.x - w.x, this.eye.z - w.z) <= SPOT_RANGE) return { ...s, wx: w.x, wz: w.z, heading: w.heading };
    }
    return null;
  }

  /**
   * 參拜動作（S38）：站在聖地平台上走路時才做，面向那座建築（定點上的站到定點中間）；別人照 myState 的 rt 看得到。
   * 面板按鈕（CityView）也呼叫；seed 是擲筊的結果（面板先用 jiaoOf 算好），移動、跳就停。
   */
  startRite(kind: RiteKind, seed = newSeed(), n = 1, plant = false) {
    if (this.later(() => this.startRite(kind, seed, n, plant))) return; // 還在走過去，到了再做
    if (!this.nearTemple()) return;
    const z = plazaAt(this.suburbs!, this.eye)!;
    const c = siteCenter(z);
    const atSpot = this.spotAt && Math.hypot(this.spotAt.x - this.eye.x, this.spotAt.z - this.eye.z) < 0.05;
    const heading = atSpot && this.avatar ? this.avatar.root.rotation.y : Math.atan2(c.x - this.eye.x, c.z - this.eye.z);
    this.faceRite(heading);
    this.beginRite({ kind, at: Date.now() / 1000, seed, n, plant });
  }

  private beginRite(r: Rite & { plant: boolean }) {
    this.rite = r;
    this.sayJiao(null, r);
  }

  // 擲筊落定時頭上冒結果（聖筊／笑筊／陰筊）；id 是別人的連線編號、null 是自己
  private sayJiao(id: number | null, r: Rite) {
    if (r.kind !== 'jiao') return;
    const wait = (r.at + JIAO_LANDED) * 1000 - Date.now();
    if (wait <= -1000) return;
    window.setTimeout(() => {
      if (this.disposed) return;
      this.say(id, JIAO_LABELS[jiaoOf(r.seed).jiao]);
      if (id === null) this.events.jiaoLanded();
    }, Math.max(0, wait));
  }

  /**
   * 聖地面板開著時（S38，使用者回報面板擋住人物、看不到自己的動作）：鏡頭移到人物前側方看著人物，
   * 人物落在畫面左半邊（面板靠右）；關掉時鏡頭回到人物面向的方向。CityView 照 templeOpen 呼叫。
   */
  setRiteView(on: boolean) {
    if (this.riteView === on) return;
    this.riteView = on;
    this.riteCam = null; // 打開時直接放好，不從上次的位置飄過來
    this.riteYaw = 0;
    this.riteZoom = 1;
    this.riteDrag = false;
    if (!on) this.immersive = false;
    if (on || !this.avatar) return;
    const h = this.avatar.root.rotation.y;
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.eye.x + Math.sin(h), this.eye.y, this.eye.z + Math.cos(h));
  }

  /** 臨場模式（S38）：聖地面板開著時改成第一人稱。關面板時 CityView 會一起關掉。 */
  setImmersive(on: boolean) {
    this.immersive = on;
    this.riteYaw = 0;
    this.ritePitch = 0;
    this.riteCam = null;
  }

  // 第一人稱：鏡頭在人物眼睛（坐著放低），看人物面對的方向加上拖曳轉的；很慢地上下起伏像呼吸
  private immersiveCamera() {
    this.riteCam = null; // 切回第三人稱特寫時直接放好，不從很久以前的位置飄過來
    const h = (this.avatar?.root.rotation.y ?? 0) + this.riteYaw;
    const feet = this.eye.y - EYE_HEIGHT - this.jumpY;
    // 跟著動作的姿勢：跪下、坐下胯往下沉，鞠躬時頭繞著胯往前彎、低頭往下看（照 ritePose 的角度，跟角色一樣）
    const r = this.rite;
    const pose = r ? ritePose(r, Date.now() / 1000 - r.at) : null;
    const w = pose?.weight ?? 0;
    const bend = ((pose?.torso ?? 0) + 0) * w;
    const drop = HIP_H * ((pose?.kneel ?? 0) * 0.32 + (pose?.sit ?? 0) * (pose?.seat ?? 0)) * w;
    const up = EYE_HEIGHT - HIP_H; // 胯到眼睛
    const hf = Math.sin(bend) * up; // 頭往前多少
    const hy = HIP_H - drop + Math.cos(bend) * up;
    const breath = Math.sin((performance.now() / 1000 / IMMERSIVE_BREATH) * Math.PI * 2) * IMMERSIVE_SWAY;
    const y = feet + hy + breath;
    const fx = Math.sin(h - this.riteYaw); // 頭往前彎的方向是人物面對的方向（不跟著拖曳轉頭）
    const fz = Math.cos(h - this.riteYaw);
    this.camera.position.set(this.eye.x + fx * hf, y, this.eye.z + fz * hf);
    const p = this.ritePitch - 0.08 - bend - (pose?.head ?? 0) * w;
    const c = this.camera.position;
    this.camera.lookAt(c.x + Math.sin(h) * Math.cos(p), c.y + Math.sin(p), c.z + Math.cos(h) * Math.cos(p));
  }

  private riteCamera(dt: number) {
    const h = this.avatar?.root.rotation.y ?? 0;
    const f = { x: Math.sin(h), z: Math.cos(h) };
    const feet = this.eye.y - EYE_HEIGHT - this.jumpY;
    // 鏡頭在人物側邊稍微偏後（使用者截圖：放在前方會被天公爐、金爐、燈架、牆擋住），看著人物前方一點——
    // 人物和他面前的東西（燭台、香爐、擲出去的筊）都在畫面裡。記住用哪一邊（使用者回報走路時鏡頭跳來跳去），
    // 那邊被擋掉一半以上、另一邊比較空才換邊；位置與看的點都平滑跟過去
    // 自動放的位置避開牆與擋人的東西（天公爐、燈架）；使用者拖曳轉的只避牆——教堂裡滿是長椅，避長椅的話一轉就被拉回人旁邊（使用者回報卡住）
    const boxes = [...this.camBoxes, ...this.walkBoxes];
    const walls = this.camBoxes;
    // 坐著的動作（打坐、念珠、木魚、長椅）從人物前側方拍，看得到臉和手上的東西（使用者回報山寺只看到背影）；前面被擋就退回側後方。
    // 跪拜不算：往前趴下，從前面只看得到帽子頂（使用者截圖），從側邊才看得出叩拜
    const SITTING: RiteKind[] = ['sit', 'pew', 'moktak', 'beads'];
    const fwd = this.rite && SITTING.includes(this.rite.kind) ? RITE_CAM.front : -RITE_CAM.back;
    let ahead = fwd;
    const at = (ss: number) => ({ x: this.eye.x + f.z * RITE_CAM.side * ss + f.x * ahead, z: this.eye.z - f.x * RITE_CAM.side * ss + f.z * ahead });
    let full = Math.hypot(RITE_CAM.side, ahead);
    const room = (ss: number) => clearDistance(this.eye, at(ss), boxes);
    if (fwd > 0 && Math.max(room(1), room(-1)) < full * 0.6) {
      ahead = -RITE_CAM.back;
      full = Math.hypot(RITE_CAM.side, ahead);
    }
    let d = room(this.riteSide);
    if (d < full * 0.5) {
      const other = room(-this.riteSide);
      if (other > d + 0.1) {
        this.riteSide = -this.riteSide;
        d = other;
      }
    }
    const p = at(this.riteSide);
    const k = Math.max(0.25, Math.min(1, (d - 0.08) / full));
    const want = new THREE.Vector3(this.eye.x + (p.x - this.eye.x) * k, feet + RITE_CAM.up, this.eye.z + (p.z - this.eye.z) * k);
    // 從前面拍時看著人（坐著比較低），從側後方拍時看人物前方一點
    const lookAhead = ahead > 0 ? 0.05 : RITE_CAM.ahead;
    const look = new THREE.Vector3(this.eye.x + f.x * lookAhead, feet + AVATAR_HEIGHT * (ahead > 0 ? 0.3 : 0.45), this.eye.z + f.z * lookAhead);
    // 擲筊（使用者要特寫地上的筊）：筊離手後鏡頭切到落點旁邊、低低地看著地上的兩片，停穩後再停一會兒才回到人物
    const r = this.rite;
    const tj = r?.kind === 'jiao' ? Date.now() / 1000 - r.at : -1;
    let follow = RITE_CAM.follow;
    if (r && tj > JIAO_RELEASE - 0.15 && tj < JIAO_LANDED + JIAO_HOLD) {
      const cups = jiaoCups(r.seed, JIAO_LANDED); // 人物本地、場景單位：+z 是面對的方向，+x 是左手邊
      const lx = (cups[0].x + cups[1].x) / 2;
      const lz = (cups[0].z + cups[1].z) / 2;
      const land = { x: this.eye.x + lx * Math.cos(h) + lz * Math.sin(h), z: this.eye.z - lx * Math.sin(h) + lz * Math.cos(h) };
      // 從落點往人物左手邊斜後方退一點、低低地往下看
      want.set(land.x + (f.z * 0.8 - f.x * 0.5) * JIAO_CAM.dist, feet + JIAO_CAM.up, land.z + (-f.x * 0.8 - f.z * 0.5) * JIAO_CAM.dist);
      look.set(land.x, feet + 0.02, land.z);
      follow = JIAO_CAM.follow;
    }
    // 燒金紙（使用者要看得到手上那疊金紙和一張一張飛進爐口）：從人物右側面、稍微靠前拍側臉，看手和爐口中間——
    // 一邊是捧著的金紙、往前是爐口，紙飛過去的路線整條在畫面裡；最後一張進爐後再停一下
    const tp = r?.kind === 'paper' ? Date.now() / 1000 - r.at : -1;
    if (r && tp >= 0 && tp < PAPER_LAST + 1) {
      want.set(this.eye.x - f.x * PAPER_CAM.back - f.z * PAPER_CAM.side, feet + PAPER_CAM.up, this.eye.z - f.z * PAPER_CAM.back + f.x * PAPER_CAM.side);
      look.set(this.eye.x + f.x * PAPER_CAM.ahead, feet + PAPER_CAM.look, this.eye.z + f.z * PAPER_CAM.ahead);
      follow = JIAO_CAM.follow;
    }
    // 使用者拖曳、滾輪：把鏡頭繞人物轉 riteYaw、離人物的距離乘 riteZoom（擲筊特寫時不套用）
    if (follow === RITE_CAM.follow && (this.riteYaw || this.riteZoom !== 1)) {
      const ox = (want.x - this.eye.x) * this.riteZoom;
      const oz = (want.z - this.eye.z) * this.riteZoom;
      const c = Math.cos(this.riteYaw);
      const sn = Math.sin(this.riteYaw);
      want.set(this.eye.x + ox * c + oz * sn, feet + (want.y - feet) * this.riteZoom, this.eye.z - ox * sn + oz * c);
      // 轉過去、拉遠之後一樣不穿牆：被擋就拉到牆前
      const reach = Math.hypot(want.x - this.eye.x, want.z - this.eye.z);
      const free = clearDistance(this.eye, want, walls);
      if (reach > 1e-6 && free < reach) {
        const k2 = Math.max(0.2, free - 0.08) / reach;
        want.set(this.eye.x + (want.x - this.eye.x) * k2, want.y, this.eye.z + (want.z - this.eye.z) * k2);
      }
    }
    const fresh = !this.riteCam;
    const s = fresh ? 1 : Math.min(1, dt * follow);
    this.riteCam ??= { pos: want.clone(), look: look.clone() };
    this.riteCam.pos.lerp(want, s);
    this.riteCam.look.lerp(look, s);
    this.camera.position.copy(this.riteCam.pos);
    this.camera.lookAt(this.riteCam.look);
    // 往旁邊轉一點讓人物落在畫面左半邊（面板靠右）；從前面拍時左右是反的（截圖：打坐時人物被面板蓋住）。特寫筊、金紙時不偏
    if (follow === RITE_CAM.follow) this.camera.rotateY(-RITE_CAM.shift * this.riteSide * (ahead > 0 ? -1 : 1));
  }



  // 轉向建築：角色與鏡頭（第三人稱鏡頭在角色背後）
  // 沙灘躺椅（S132）躺著、咖啡廳坐墊（S133）坐著的時候
  private lying() {
    return (this.rite?.kind === 'lie' || this.rite?.kind === 'cushion' || this.rite?.kind === 'bench') && !riteOver(this.rite, Date.now() / 1000);
  }

  // 走路站在躺椅旁、上面沒人：可以按 E 躺下
  private loungerHere() {
    if (this.mode !== 'walk' || this.kaiju || this.flight || this.sweeping || this.driving || this.inVehicle || this.tower || this.railWalk || this.dead !== null || this.lying()) return null;
    const others = [...this.peers.values()].filter((p) => p.state.mode === 'walk').map((p) => p.shown);
    const l = nearLounger(this.suburbs?.beach ?? null, this.eye, others) ?? nearHomeLounger(this.home, this.eye, others); // 住家後院躺椅（2026-11-20）
    if (l) return { ...l, kind: 'lie' as const };
    const c = nearSeat(this.leisure?.cafe, this.eye, others);
    if (c) return { ...c, pitch: 0, kind: 'cushion' as const };
    const o = this.inOfficeRoom ? nearOfficeSeat(this.eye, others) : null; // OFFICE 的沙發、單人椅、高腳椅（S162）
    if (o) return { ...o, pitch: 0, kind: 'bench' as const };
    const b = nearBench(this.suburbs?.bikeway ?? null, this.eye, others); // 觀海平台的長椅（S158）
    return b && { ...b, pitch: 0, kind: 'bench' as const };
  }

  /** E：躺上旁邊的躺椅、面向海（之後滑鼠看四周、移動或再按 E 起身）；已經躺著就起身。 */
  private lieDown() {
    if (this.lying()) {
      this.stopRite();
      return true;
    }
    const l = this.loungerHere();
    if (!l) return false;
    this.stopAiming();
    this.eye.x = l.x;
    this.eye.z = l.z;
    this.faceRite(l.heading);
    // 躺著眼睛低，平視的話海只剩地平線一條：一開始稍微往下看浪打上來的地方（之後滑鼠自己轉）
    this.camera.rotateX(-0.12);
    this.beginRite({ kind: l.kind, at: Date.now() / 1000, seed: newSeed(), n: 1, plant: false });
    return true;
  }

  // 躺著時眼睛在哪：照 lie 的姿勢從胯往後仰（同 immersiveCamera 的算法）
  private lieEye(into: THREE.Vector3) {
    const h = this.avatar?.root.rotation.y ?? 0;
    const pose = ritePose(this.rite!, Date.now() / 1000 - this.rite!.at);
    const bend = pose.torso * pose.weight;
    const up = EYE_HEIGHT - HIP_H;
    // 臉在上半身前面：沿著臉朝的方向（上半身的法線）往外 LIE_FACE，不然眼睛剛好落在椅背面上、整個畫面是椅背（截圖抓到）
    const hy = HIP_H - HIP_H * pose.sit * pose.seat * pose.weight + Math.cos(bend) * up - Math.sin(bend) * LIE_FACE;
    const hf = Math.sin(bend) * up + Math.cos(bend) * LIE_FACE;
    const feet = this.eye.y - EYE_HEIGHT - this.jumpY;
    return into.set(this.eye.x + Math.sin(h) * hf, feet + hy, this.eye.z + Math.cos(h) * hf);
  }

  private faceRite(heading: number) {
    if (this.avatar) this.avatar.root.rotation.y = heading;
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.eye.x + Math.sin(heading), this.eye.y, this.eye.z + Math.cos(heading));
  }

  // 每格（walk）：移動、跳就停；播完時天公爐前持香拜完的插香
  private updateRite(move: Point | null) {
    const r = this.rite;
    if (!r) return;
    const over = riteOver(r, Date.now() / 1000);
    if (!move && !this.jumpY && !over) return;
    if (over && r.plant) this.offerIncense();
    this.stopRite();
  }

  // E 在定點上：站到定點中間、面向建築，做那個定點的動作
  private riteAtSpot() {
    const s = this.riteSpot();
    if (!s) return false;
    if (this.rite) return true; // 做到一半再按不重來
    this.eye.x = s.wx;
    this.eye.z = s.wz;
    this.faceRite(s.heading);
    this.beginRite({ kind: s.kind, at: Date.now() / 1000, seed: newSeed(), n: s.n, plant: s.id === 'censer' });
    return true;
  }

  /** 插香（S38-2）：天公爐多一把三支的香，燒 INCENSE_LIFE 秒；自己看得到。 */
  offerIncense() {
    if (this.later(() => this.offerIncense())) return; // 還在走過去，到了再做
    const now = performance.now() / 1000;
    this.incense = [...this.incense.filter((t) => t > now), now + INCENSE_LIFE].slice(-INCENSE_MAX);
    this.drawIncense();
  }

  private drawIncense() {
    const m = this.mazu;
    if (this.incenseGroup) {
      this.incenseGroup.removeFromParent();
      this.incenseGroup.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
      this.incenseGroup = null;
    }
    if (!m || !this.incense.length) return;
    const g = new THREE.Group();
    const stick = new THREE.MeshLambertMaterial({ color: '#b5462b' });
    const tip = new THREE.MeshBasicMaterial({ color: '#ff6a2a' });
    this.incense.forEach((_, i) => {
      for (let k = -1; k <= 1; k++) {
        const a = i * 2.4 + k * 0.12;
        const r = 0.08 + (i % 4) * 0.07;
        const x = m.censer.x + Math.sin(a) * r;
        const z = m.censer.z + Math.cos(a) * r;
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), stick);
        s.position.set(x, m.censer.y + 0.25, z);
        g.add(s);
        const t = new THREE.Mesh(new THREE.SphereGeometry(0.02, 4, 3), tip);
        t.position.set(x, m.censer.y + 0.5, z);
        g.add(t);
      }
    });
    m.root.add(g);
    this.incenseGroup = g;
  }

  /** 神社（S38-4）：搖鈴、投賽錢、籤架多綁一張御神籤；只有自己看得到。 */
  shrineRite(act: 'bell' | 'coin' | 'tie') {
    if (this.later(() => this.shrineRite(act))) return; // 還在走過去，到了再做
    const m = this.shrine;
    this.pixel?.shrine.act(act);
    if (act === 'bell') m?.ring();
    else if (act === 'coin') m?.toss();
    else m?.tie();
  }

  /** 繪馬架掛幾塊（S38-4，自己這週掛的；CityView 照 localStorage 給）。 */
  setEma(n: number) {
    this.emaHung = n;
    this.shrine?.setEma(n);
    this.pixel?.shrine.setEma(n);
  }

  /** 金字塔墓室推開石棺蓋（S38-5）。 */
  openTomb() {
    if (this.later(() => this.openTomb())) return; // 還在走過去，到了再做
    this.pyramid?.openLid();
  }

  /**
   * 走到聖地裡某個動作的點位（S38，sacredSpots.ts）：站上去、面向那個東西（例如燭台、賽錢箱、金爐）。
   * 不在那座聖地、或點位不認得回 false。面板做動作前呼叫，接著做的動作（startRite）就在那裡做。
   */
  goToSpot(kind: SiteKind, id: string): boolean {
    const z = this.suburbs?.plazas.find((p) => p.kind === kind);
    const s = SACRED_SPOTS[kind][id];
    if (!z || !s || this.nearTemple() !== kind) return false;
    const p = siteToWorld(z, s);
    const look = siteToWorld(z, s.look);
    this.spotAt = p;
    const dir = new THREE.Vector3(look.x - p.x, 0, look.z - p.z).normalize();
    const local = this.toSite(z, this.eye);
    this.walkTo(spotPath(kind, local, s).map((q) => siteToWorld(z, q)), dir);
    return true;
  }

  // 世界座標換到建築自己的座標（siteToWorld 的反函數）
  private toSite(z: Plaza, p: Point): Point {
    const c = siteCenter(z);
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const cos = Math.cos(z.rotY);
    const sin = Math.sin(z.rotY);
    return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
  }

  // 沿 path 走過去、到了面向 dir；已經站在終點就直接轉向。走的速度照全程長度，最多約 AUTO_WALK_SECONDS 秒走完
  private walkTo(path: Point[], dir: THREE.Vector3) {
    const end = path[path.length - 1]!;
    let len = 0;
    let from: Point = this.eye;
    for (const q of path) {
      len += Math.hypot(q.x - from.x, q.z - from.z);
      from = q;
    }
    this.spotAt = end;
    if (len < 0.05) {
      if (this.avatar) this.avatar.root.rotation.y = Math.atan2(dir.x, dir.z);
      this.autoWalk = null;
      return;
    }
    this.rite = null; // 換位置就不再做原本的動作
    this.flushWalk(); // 換了目的地：上一趟排著的動作先就地做掉
    this.autoWalk = { path: [...path], dir, speed: Math.max(WALK_SPEED * 2, len / AUTO_WALK_SECONDS), since: performance.now() / 1000, then: [] };
  }

  // 不走了（自己按方向鍵、換了目的地）：排著的動作就地做掉——丟掉的話擲筊永遠不落地，面板卡在「擲出去了」（審查抓到）
  private flushWalk() {
    const aw = this.autoWalk;
    if (!aw) return;
    this.autoWalk = null;
    for (const fn of aw.then) fn();
  }

  // 走到點位途中呼叫的動作先排著，到了才做；回 true 是排進去了
  private later(fn: () => void) {
    if (!this.autoWalk) return false;
    this.autoWalk.then.push(fn);
    return true;
  }

  // 每格（walk）：往下一個點直直走（不看碰撞），到了換下一個；全部到了面向 dir、做排著的動作。回傳這格的移動方向
  private stepAutoWalk(dt: number): Point | null {
    const aw = this.autoWalk!;
    const pos = this.eye;
    let left = aw.speed * dt;
    let move: Point | null = null;
    const stuck = performance.now() / 1000 - aw.since > AUTO_WALK_GIVEUP;
    while (left > 0 && aw.path.length) {
      const t = aw.path[0]!;
      const d = Math.hypot(t.x - pos.x, t.z - pos.z);
      if (d <= left || stuck) {
        pos.x = t.x;
        pos.z = t.z;
        left -= d;
        aw.path.shift();
        // 走太久（被擋住、畫面卡）：直接站到終點，不是停在下一個點（門口）
        if (stuck && aw.path.length) {
          const end = aw.path[aw.path.length - 1]!;
          pos.x = end.x;
          pos.z = end.z;
          aw.path.length = 0;
        }
        continue;
      }
      // 不擋：沿牆滑會被天公爐、燈架卡住走不到（截圖抓到）；進出建築的路線已經經過門口
      move = { x: (t.x - pos.x) / d, z: (t.z - pos.z) / d };
      pos.x += move.x * left;
      pos.z += move.z * left;
      left = 0;
    }
    if (aw.path.length) return move;
    this.autoWalk = null;
    if (this.avatar) this.avatar.root.rotation.y = Math.atan2(aw.dir.x, aw.dir.z);
    for (const fn of aw.then) fn();
    return null;
  }

  /** 敲一下木魚、撥一顆念珠（S38）：沒在坐著做這個就先坐下（離開過再回來也會重新坐下，審查抓到），手的動作照這個時間擺；還在走過去就到了再做。 */
  tapRite(kind: 'moktak' | 'beads') {
    if (this.later(() => this.tapRite(kind))) return;
    if (!this.rite || this.rite.kind !== kind || riteOver(this.rite, Date.now() / 1000)) this.startRite(kind);
    this.riteTap = { at: Date.now() / 1000, count: this.riteTap.count + 1 };
  }

  /** 從教堂長椅起身（S38）：人退到中間走道（長椅整片是擋人的方框，原地起身會卡在裡面）。 */
  standFromPew() {
    this.rite = null;
    const z = this.suburbs?.plazas.find((p) => p.kind === 'church');
    if (!z) return;
    const local = this.toSite(z, this.eye);
    if (Math.abs(local.x) < 0.3) return;
    const aisle = siteToWorld(z, { x: 0, z: local.z });
    const h = this.avatar?.root.rotation.y ?? 0;
    this.walkTo([aisle], new THREE.Vector3(Math.sin(h), 0, Math.cos(h)));
  }

  /** 結束正在做的動作（S38：打坐、坐長椅起身）。 */
  stopRite() {
    this.rite = null;
    this.homeBathSeat = null;
    if (this.homeUseState.tub) {
      this.homeUseState = { ...this.homeUseState, tub: false };
      this.homeView?.setHomeUse(this.homeUseState);
    }
  }

  /** 教堂放鴿子（S38-3）：從人前方飛起、往面對的方向越飛越高，DOVE_SECONDS 後消失；只有自己看得到（煩惱不送出）。 */
  releaseDove() {
    if (this.later(() => this.releaseDove())) return; // 還在走過去，到了再做
    const h = this.avatar?.root.rotation.y ?? 0;
    const dir = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
    const from = new THREE.Vector3(this.eye.x, this.eye.y - EYE_HEIGHT * 0.3, this.eye.z).addScaledVector(dir, 0.2);
    const obj = new THREE.Group();
    const white = new THREE.MeshLambertMaterial({ color: '#f4f4ef', side: THREE.DoubleSide });
    obj.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6).scale(1, 0.8, 1.6), white));
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.07).translate((side * 0.16) / 2, 0, 0), white);
      wing.rotation.x = -Math.PI / 2;
      wing.name = side < 0 ? 'wingL' : 'wingR';
      obj.add(wing);
    }
    obj.position.copy(from);
    obj.rotation.y = h;
    this.scene.add(obj);
    this.doves.push({ obj, at: performance.now() / 1000, from, dir });
  }

  private updateDoves() {
    const now = performance.now() / 1000;
    this.doves = this.doves.filter((d) => {
      const t = now - d.at;
      if (t > DOVE_SECONDS) {
        dropModel(this.scene, d.obj);
        return false;
      }
      d.obj.position.copy(d.from).addScaledVector(d.dir, t * 1.6).setY(d.from.y + t * t * 0.35 + t * 0.4);
      const flap = Math.sin(t * 22) * 0.9;
      d.obj.getObjectByName('wingL')!.rotation.z = flap;
      d.obj.getObjectByName('wingR')!.rotation.z = -flap;
      return true;
    });
  }

  /** 金爐燒金紙（S38-2）：爐口冒火 PAPER_BURN 秒。 */
  burnPaper() {
    if (this.later(() => this.burnPaper())) return; // 還在走過去，到了再做
    // 人物捧金紙送進爐口（rite 'paper'），金紙進爐那一刻火才冒起來（使用者回報燒金紙沒有互動）
    this.startRite('paper');
    const at = performance.now() / 1000 + PAPER_IN;
    window.setTimeout(() => {
      if (this.disposed) return;
      this.fireUntil = performance.now() / 1000 + PAPER_BURN;
      this.events.paperIn();
    }, (at - performance.now() / 1000) * 1000);
  }

  /** 光明燈亮幾盞（S38-2，CityView 照主機廣播的清單給）。 */
  setLamps(lit: number) {
    this.lampsLit = Math.min(lit, MAX_LAMPS);
    if (this.mazu) lightLamps(this.mazu.lamps, this.lampsLit);
  }

  private updateMazu() {
    const now = performance.now() / 1000;
    if (this.incense.some((t) => t <= now)) {
      this.incense = this.incense.filter((t) => t > now);
      this.drawIncense();
    }
    const fire = this.mazu?.fire;
    if (!fire) return;
    fire.visible = now < this.fireUntil;
    if (fire.visible) fire.scale.set(1, 0.8 + Math.sin(now * 23) * 0.15 + Math.sin(now * 37) * 0.1, 1);
  }

  /** 獻燭台亮幾根（S38-3，CityView 照主機廣播的清單給）。 */
  setCandles(lit: number) {
    this.candlesLit = Math.min(lit, MAX_CANDLES);
    if (this.church) lightCandles(this.church, this.candlesLit);
  }

  /** 坐到教堂最近的空長椅（S38-3）：人移到座位、面向祭壇；不在教堂平台上或坐滿了回 false。 */
  sitPew(): boolean {
    const z = this.suburbs?.plazas.find((p) => p.kind === 'church');
    if (!z || this.nearTemple() !== 'church') return false;
    const seat = nearestSeat(PEW_SEATS.map((p) => siteToWorld(z, p)), this.eye, [...this.peers.values()].map((p) => p.shown));
    if (!seat) return false;
    // 面向祭壇那面牆（建築的 −z），不是斜看祭壇中間
    // 走到座位（從門外先經過門口），面向祭壇；坐下的動作照這個方向，不轉向建築中心
    const local = (q: Point) => this.toSite(z, q);
    this.walkTo(spotPath('church', local(this.eye), local(seat)).map((q) => siteToWorld(z, q)), new THREE.Vector3(-Math.sin(z.rotY), 0, -Math.cos(z.rotY)));
    return true;
  }

  /**
   * 在聖地完成一次參拜（S38-6，各聖地的面板共用）：站在那座的平台上、沒有冷卻、沒滿血就補滿並開始冷卻 BLESS_COOLDOWN 秒。
   * 回傳補了多少（0 是沒補：滿血、冷卻中或不在那座）與還要等幾秒；滿血時不耗冷卻。
   */
  blessed(kind: SiteKind): { healed: number; left: number } {
    const now = Date.now() / 1000;
    const left = blessLeft(this.blessedAt[kind], now);
    const here = this.mode === 'walk' && this.dead === null && !!this.suburbs && plazaAt(this.suburbs, this.eye)?.kind === kind;
    if (!here || left || this.hp >= MAX_HP) return { healed: 0, left };
    const healed = MAX_HP - this.hp;
    this.hp = MAX_HP;
    this.blessedAt[kind] = now;
    this.events.hp(this.hp, false);
    return { healed, left: blessLeft(now, now) };
  }

  /** 那座聖地還要等幾秒才能再補血（0 是可以）。 */
  blessCooldown(kind: SiteKind) {
    return blessLeft(this.blessedAt[kind], Date.now() / 1000);
  }

  // 走進、開進聖地的平台時收起武器（使用者要求：聖地裡不能拿槍，updateHeld、myState 照 inSanctuary 不畫不送），有變才發 sanctuary
  private updateSanctuary() {
    const bc = this.suburbs?.beach;
    const near = this.mode === 'walk' && !!bc && this.eye.x * bc.out.x + this.eye.z * bc.out.z > bc.sand - 15; // 沙灘內緣再往陸地 15 就聽得到海浪
    if (near !== this.nearBeach) this.events.beach((this.nearBeach = near));
    const home = this.mode === 'walk' && this.inHome() && this.feet() < HOME_H;
    if (home && !this.wasInHome) this.holster();
    this.wasInHome = home;
    const kind = this.mode === 'walk' && this.suburbs ? (plazaAt(this.suburbs, this.eye)?.kind ?? null) : null;
    if (kind === this.sanctuaryKind) return;
    this.sanctuaryKind = kind;
    if (kind) this.stopAiming();
    this.events.sanctuary(kind);
  }

  // 子彈打得到的細東西（射擊回饋）：紅綠燈桿、路燈桿、樹幹、花台
  private placeShotProps(layout: CityLayout) {
    const box = (x: number, z: number, r: number) => ({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
    this.shotProps = [
      ...layout.signals.map((p) => ({ box: box(p.x, p.z, POLE_HIT.r), top: POLE_HIT.signal, kind: 'metal' as const })),
      ...lampPosts(layout).map((l) => ({ box: box(l.x, l.z, POLE_HIT.r), top: POLE_HIT.lamp, kind: 'metal' as const })),
      ...decorSpots(layout).map((d) =>
        d.kind === 'planter'
          ? { box: box(d.x, d.z, PLANTER_HIT.r), top: PLANTER_HIT.top, kind: 'concrete' as const }
          : { box: box(d.x, d.z, TREE_HIT.r), top: TREE_HIT.top, kind: 'tree' as const }
      ),
      ...vendBoxes(this.vends, 0).map((b) => ({ box: b, top: VEND_HEIGHT, kind: 'metal' as const }))
    ];
  }

  // 走進城市（S73 起）：七種武器一直都有、子彈無限（使用者決定，拿掉武器店），第一次進來彈匣裝滿、手上拿步槍（原本的 city-config.json 也拿掉了）
  private giveStarter() {
    if (Object.keys(this.ammo).length) return;
    this.ammo = fullMags();
    this.weapon = 'rifle';
    this.emitWeapon();
  }

  private emitWeapon() {
    this.events.weapon(this.weapon, { ...this.ammo }, this.reloading !== null);
  }

  // 換彈匣（R，或彈匣打空時自動）：RELOAD 秒後補滿（備彈無限，S73），期間不能開槍
  private startReload() {
    const gun = this.weapon;
    if (!isGun(gun) || this.reloading || !this.canShoot() || (this.ammo[gun] ?? 0) >= MAG[gun]) return;
    this.cancelGrenade();
    this.reloading = { gun, done: performance.now() / 1000 + RELOAD[gun] };
    this.emitWeapon();
  }

  // 每格：換彈匣時間到就補滿；手上那把彈匣空了就自動換
  private updateReload() {
    const r = this.reloading;
    if (!r) {
      if (isGun(this.weapon) && !this.ammo[this.weapon]) this.startReload();
      return;
    }
    if (performance.now() / 1000 < r.done) return;
    this.ammo[r.gun] = MAG[r.gun];
    this.reloading = null;
    this.emitWeapon();
  }

  private revive() {
    this.dead = null;
    this.swimState = freshSwim();
    this.myPose = 'idle';
    this.hp = MAX_HP;
    this.events.death(null);
    this.events.hp(this.hp, false);
  }

  // 能打人、被打的狀態：走路中（不是開車、飛行、看面板、死掉）
  // 搭電梯、空中（S36）不能打也不會被打；頂樓可以（2026-11-03 使用者要求：頂樓也能跑跳、開槍）
  private canFight() {
    return !this.kaiju && this.mode === 'walk' && !this.driving && !this.inVehicle && !this.flight && !this.paused && this.dead === null && (!this.tower || this.tower.phase === 'roof') && !this.inSanctuary() && !this.inOfficeRoom; // OFFICE（S162）全年齡：裡面不能打、也不會被打
  }

  // 能開槍、換槍、換彈匣：能打的時候，或在汽車機車上（被打照舊只看 canFight：車上只怕打得爛車的武器）
  private canShoot() {
    if (this.seaCombat?.active || this.boating || this.seaPilot || this.racing() || this.kaiju) return false; // 比賽中不能開槍（S88-4）；怪獸用吐息（S126）
    return this.canFight() || (this.inCar && this.mode === 'walk' && !this.flight && !this.paused && this.dead === null && !this.inSanctuary());
  }

  // 站在郊區平台上（S38）：安全區，不能打、不會受傷、車撞不到
  // 被通緝時躲進聖地園區（S50）：回那座園區的門口，不在園區裡是 null
  private refuge(): Point | null {
    if (!this.suburbs || this.mode !== 'walk') return null;
    const p = this.driving ? this.driving.state : this.eye;
    const site = leisureAt(this.leisure, p);
    return (site?.kind === 'spring' ? site.entry : null) ?? plazaAt(this.suburbs, p)?.gate ?? null;
  }

  // 在自己家（電玩小屋）裡：警察打不到（2026-11-19 使用者：住家裡不該被警察攻擊）
  private inHome() {
    const h = this.home;
    if (!h) return false;
    const b = h.box;
    // 車庫（主屋西翼）也算屋裡：鏡頭壓在天花板下、屋內照畫（2026-11-20 使用者截圖：車庫裡鏡頭穿出屋頂、門外看得到草地）
    const g = h.garage;
    return (this.eye.x > b.minX && this.eye.x < b.maxX && this.eye.z > b.minZ && this.eye.z < b.maxZ) || (this.eye.x > g.minX && this.eye.x < g.maxX && this.eye.z > g.minZ && this.eye.z < g.maxZ);
  }

  private inSanctuary() {
    if (this.gondolaWalk) return false; // 纜車不是聖地，即使路線經過園區上空也照常攻擊
    return leisureAt(this.leisure, this.eye)?.kind === 'spring' || (!!this.suburbs && !!plazaAt(this.suburbs, this.eye));
  }

  // 能走、能開的地方（城市、高架與匝道、郊區平台；開車多郊區公路），出去了推回最近的一塊；m 是人或車的半寬
  private keep(p: Point, m: number, walking: boolean, y: number, prev?: Point): Point {
    const s = this.suburbs;
    // 走在軍艦舷梯、甲板上（S140）：海上，不照 keepAshore 拉回岸邊；只能留在上面或從舷梯岸上那頭走下去
    const aboard = walking && prev ? keepAboard(this.port, p, prev, m, y) : null;
    if (aboard) return aboard;
    if (walking && s && inSea(s,p) && y < SEA_Y+0.5) {
      p=slideSeaBodies(prev??p,p,this.seaLife?.swimBodies()??[],m);
    }
    // 行人可入海游泳；車輛仍擋在海岸線。
    if (s && !walking && !onQuay(this.port,p)) p = keepAshore(s, p, m, false);
    const c = this.cityArea!;
    // 溫泉（S122）：池子走得進去，池緣與石頭那一圈只有入口通道過得去；被擋時沿軸滑（同 moveWithin）
    if (walking && prev && springBlocked(this.leisure, p, m)) {
      const slide = [{ x: p.x, z: prev.z }, { x: prev.x, z: p.z }].find((q) => !springBlocked(this.leisure, q, m));
      return slide ?? { x: prev.x, z: prev.z };
    }
    if (this.leisure && prev && insideBox(this.leisure.mountain, prev) && !insideBox(this.leisure.mountain, p) && (leisureHeight(this.leisure, prev) ?? 0) > 0.5) return { x: prev.x, z: prev.z };
    // 八卦山的草坡也能開（S125 使用者要求開放，原本只走山路）：照郊區草地限速（paved 只認山路、停車場），護欄、樹不擋
    // 山寺的山壁、賽道土堤（S88）從側面上不去：不擋的話一步被墊上去，車被拋飛好幾十秒動不了（2026-11-05 使用者回報）
    if (s?.costco && prev && costcoStepBlocked(s.costco, p, y)) return { x: prev.x, z: prev.z };
    if (s && prev && tooSteep(s, p, y) && !(walking && this.swimmingAt(prev, y) && inSea(s, p))) return { x: prev.x, z: prev.z };
    // 地面那層不限範圍（2026-11-03 使用者要求：開放、只要不超出地圖最大範圍，走路開車都一樣；範圍由 moveWithin／drive 的 walkArea 夾）。
    // 在高架、匝道上（腳下是架高的路面）照 keepOnRoad，不然會從橋面邊開出去；地面那層只擋上面太低、鑽不過去的匝道
    const hw = this.highway;
    // 剛才在架高的路面上也算（只看新位置的話，從橋面、匝道沒有擋牆的邊開出去那一步腳下已經沒路面，會被放行掉到地面）
    const raised = !!hw && y > RAISED && (highwayHeight(hw, p, y) != null || (!!prev && highwayHeight(hw, prev, y) != null));
    if (!raised && onHome(this.home, p, m)) return p;
    if (s && !raised && (!(hw && underLowDeck(hw, p, m)) || onSuburb(s, p, m, walking))) return p;
    const base = this.highway
      ? keepOnRoad(this.highway, p, m, y, prev)
      : { x: Math.min(Math.max(p.x, c.minX + m), c.maxX - m), z: Math.min(Math.max(p.z, c.minZ + m), c.maxZ - m) };
    if (!s || raised || (base.x === p.x && base.z === p.z)) return base; // 在橋面上時底下的草地不算（不然開出橋面邊就掉下去）
    const alt = pushOntoSuburb(s, p, m, walking);
    return Math.hypot(alt.x - p.x, alt.z - p.z) < Math.hypot(base.x - p.x, base.z - p.z) ? alt : base;
  }

  // 車輪底下的郊外地面：郊區照 groundUnder；八卦山在郊區範圍外（groundUnder 回 null，原本被當成碎石不減速，使用者回報），山路以外都是草地
  private wheelGround(p: Point): keyof typeof GROUND_FX | null {
    if (costcoDeckY(this.suburbs?.costco ?? null, p, this.feet()) !== null) return null;
    const g = this.suburbs && groundUnder(this.suburbs, p);
    if (g) return g;
    if (!this.leisure || !insideBox(this.leisure.mountain, p) || mountainGround(this.leisure.hill, p) === null) return null;
    return this.suburbs && suburbHeight(this.suburbs, p) !== null ? null : 'grass'; // 接外環的連接路伸進山區那一小段是柏油
  }

  // 車輪壓在高架、匝道、交流道道路上（柏油，底下的草地不算；2026-11-03 使用者回報高架上被當草地限速）。
  // highwayHeight 在全都比腳高時回最低那層，所以要確定是腳下這層，不然高架底下的草地也被當成柏油
  private paved(p: Point, y: number) {
    if (costcoDeckY(this.suburbs?.costco ?? null, p, y) !== null) return true;
    if (this.leisure && insideBox(this.leisure.mountain, p) && mountainPaved(this.leisure.hill, p)) return true;
    const h = this.highway && highwayHeight(this.highway, p, y);
    return h != null && h <= y + DECK_LEVEL / 2;
  }

  // 開在郊區公路上（不在平台、城市、高架）：不能下車，下了就困在公路上
  private onSuburbRoad() {
    const d = this.driving;
    if (!d || !this.suburbs || !this.cityArea) return false;
    if (this.highway && highwayHeight(this.highway, d.state) != null) return false;
    // 腳踏車、滑板車（S158）哪裡都下得了車；任何車停在海邊自行車道上也下得了（郊區其他地方照舊不行）
    if (isPedaled(d.car.variant) || onBikeway(this.suburbs.bikeway, this.suburbs.beach, d.state)) return false;
    return onSuburbRoad(this.suburbs, d.state, this.cityArea);
  }

  // 左鍵：拿拳頭出拳、拿槍開槍
  private attack() {
    if (this.lying()) return; // 躺椅上（S132）不出手；照樣打得到你，起身才能還手
    if (this.rushAttack()) return; // PS5 搶購賽（S180）：手上有道具就用道具
    if (this.inCar) {
      if (isGun(this.weapon)) this.shoot(this.weapon); // 車上只能開槍，拳頭小刀不理
      return;
    }
    if (!this.canFight()) {
      this.slapNpc();
      return;
    }
    if (isGun(this.weapon)) this.shoot(this.weapon);
    else this.melee(this.weapon);
  }

  // 換武器（選盤、1～4）：身上沒有的槍不理
  private equip(w: Weapon) {
    if (!this.canShoot() || this.odmGear()) return; // 有巨人時只有刀（S188）
    if (this.rushFists() && !this.rushWeaponOk(w)) return; // PS5 搶購賽（S180）：比賽中只能用拳頭，拿著 PS5 的人多了步槍、手榴彈、火箭筒
    if (w !== this.weapon) { this.cancelGrenade(); this.reloading = null; }
    this.weapon = w;
    if (w !== 'sniper') this.setScope(false);
    this.emitWeapon();
  }

  /** 進住家、OFFICE 預設收起武器（換回拳頭，2026-11-24 使用者）；之後要用再自己換。 */
  private holster() {
    this.stopAiming();
    if (this.weapon === 'punch') return;
    this.reloading = null;
    this.weapon = 'punch';
    this.emitWeapon();
  }

  private setScope(on: boolean) {
    on &&= this.weapon === 'sniper' && this.canFight();
    if (on === this.scoped) return;
    this.scoped = on;
    // 開鏡時視角窄很多，轉頭也要跟著變慢
    this.look.pointerSpeed = on ? 0.25 : 1;
    // 關鏡時視角馬上放回來：只有 walk() 會寫 fov，不放的話死亡鏡頭、開車整段都停在 12 度（審查抓到）
    if (!on && this.mode === 'walk' && !this.flight) {
      this.camera.fov = walkFov(this.camera.aspect);
      this.camera.updateProjectionMatrix();
    }
    this.events.scope(on);
  }

  // 開槍（S35-3）：沿準心（鏡頭中央）射，被建築擋住就打不到；打中記進 hits（扣血由對方算）；彈匣、備彈都打完那把就沒了
  private shoot(gun: Gun, power = 0) {
    const now = performance.now() / 1000;
    const left = this.ammo[gun] ?? 0;
    if (!this.canShoot() || left <= 0 || this.reloading || now - this.attackAt < WEAPONS[gun].cooldown) return;
    this.attackAt = now;
    if (this.avatar?.pose === 'shoot') this.avatar.actions.shoot.reset().play();
    if (!this.rushHolding()) this.crime(this.suburbs && inSea(this.suburbs, this.eye) ? 'seaAttack' : 'gunfire'); // 在街上開槍、丟手榴彈就被通緝（S56）；PS5 搶購賽拿著 PS5 開槍不算（S180）
    if (gun === 'grenade') {
      this.throwGrenade(power);
      return this.spend(gun, left);
    }
    this.resThreats.push({ x: this.eye.x, z: this.eye.z, r: SCARE.shot }); // 槍聲嚇到附近的居民（S53）
    const { range } = WEAPONS[gun];
    const { origin, dir } = this.aimRay();
    // 最先打到什麼：建築（three 的射線，順便拿到那一面的方向留彈孔）、人、車、細東西、地面
    this.raycaster.set(origin, dir);
    this.raycaster.far = range;
    const wallHit = this.raycaster.intersectObjects(this.solidMeshes(), false)[0];
    this.raycaster.far = Infinity;
    const baseHit = this.baseHit(origin, dir, range); // 基地的圍牆、瞭望塔、建築（S128）也擋子彈
    const wall = Math.min(wallHit?.distance ?? Infinity, baseHit?.dist ?? Infinity);
    if (gun === 'rifle') this.rushZapRay(origin, dir, Math.min(range, wall)); // PS5 搶購賽（S180）生存模式：打 NPC
    // car：打到的是哪台車（車流的 Car 或別人開的車的連線編號），看是不是打在輪胎上
    type Target = { car: Car } | { peer: number };
    // wreck：火神機砲打到這台載具時做的事（S74：累積傷害，夠了才打爆；其他槍不用）
    let hit: { dist: number; kind: Impact; normal?: THREE.Vector3; car?: Target & { pose: Pose }; wreck?: () => void } = { dist: range, kind: 'ground' };
    const consider = (dist: number | null | undefined, kind: Impact, normal?: THREE.Vector3, car?: Target & { pose: Pose }, wreck?: () => void) => {
      if (dist != null && dist < hit.dist) hit = { dist, kind, normal, car, wreck };
    };
    // 火神機砲打到載具：累積夠了才打爆（key 認哪一台、hp 是 VEHICLE_HP 哪一種）
    // shortcut: 傷害只記在開槍的人這邊，兩個人一起打不會合併；要合併得改成由載具主人記血量
    const chew = (key: unknown, hp: number, go: () => void) => () => {
      if (wearDown(this.wear, key, hp, WEAPONS.minigun.damage, now)) go();
    };
    const hitPeer = (id: number, hp: number) => chew(`p${id}`, hp, () => this.hits.push({ to: id, w: gun })); // 別人開的載具：打給他，他自己的分頁打爆（takeHit）
    if (wallHit) consider(wallHit.distance, 'concrete', faceNormal(wallHit));
    if (baseHit) consider(baseHit.dist, 'concrete', baseHit.normal);
    const people = this.fighters().map(([id, p]) => ({ id, x: p.shown.x, y: this.groundAt(p.shown, p.state.level ?? undefined) + p.state.jump, z: p.shown.z }));
    const to = shotTarget(origin, dir, people, range, wall);
    if (to !== null) {
      // 火箭不直接算打中：飛到了才爆炸，那時候範圍內的人才算
      if (gun !== 'rocket') {
        this.hits.push({ to, w: gun });
        this.markHit(to);
      }
      const p = this.peers.get(to)!.shown;
      // 射線上水平走到那個人的那一點（dir 有仰角，水平距離要換算回沿射線的距離）
      consider(Math.hypot(p.x - origin.x, p.z - origin.z) / Math.hypot(dir.x, dir.z), 'person');
    }
    // 居民（S53）：最先打到的是他才倒（火箭照爆炸範圍算）
    const residents = this.residentTargets();
    const rid = shotTarget(origin, dir, residents, range, wall);
    let resDist = Infinity;
    if (rid !== null) {
      const q = residents.find((t) => t.id === rid)!;
      resDist = Math.hypot(q.x - origin.x, q.z - origin.z) / Math.hypot(dir.x, dir.z);
      consider(resDist, 'person');
    }
    // 警察（S56-2）：下了車的人、警車（子彈打不爛，擋子彈）
    const cops = this.copTargets();
    const cid = shotTarget(origin, dir, cops, range, wall);
    let copDist = Infinity;
    if (cid !== null) {
      const q = cops.find((t) => t.id === cid)!;
      copDist = Math.hypot(q.x - origin.x, q.z - origin.z) / Math.hypot(dir.x, dir.z);
      consider(copDist, 'person');
    }
    // 別人的警察、警車（2026-11-03）：打中送給他
    const pcops = this.peerCopTargets();
    const pcid = shotTarget(origin, dir, pcops.map((t, id) => ({ ...t, id })), range, wall);
    let pcDist = Infinity;
    if (pcid !== null) {
      const q = pcops[pcid]!;
      pcDist = Math.hypot(q.x - origin.x, q.z - origin.z) / Math.hypot(dir.x, dir.z);
      consider(pcDist, 'person');
    }
    for (const c of this.police.cruisers) consider(rayCar(origin, dir, c.state), 'metal', undefined, undefined, chew(c, VEHICLE_HP.car, () => this.blowCruiser(c, true)));
    for (const [owner, p] of this.peerPolice) {
      for (const c of p.view.cars) consider(rayCar(origin, dir, c), 'metal', undefined, undefined, c.burnt || c.id < 0 ? undefined : chew(`pc${owner}:${c.id}`, VEHICLE_HP.car, () => this.hitPeerPolice(owner, 'car', c.id, gun)));
    }
    const tr = this.traffic?.state;
    for (const c of tr?.cars ?? []) {
      if (c === this.driving?.car) continue;
      const pose = carPose(tr!, c);
      consider(rayCar(origin, dir, pose), 'metal', undefined, { car: c, pose }, c.burnt ? undefined : chew(c, VEHICLE_HP.car, () => this.wreckCar(c, dir)));
    }
    for (const [id, p] of this.peers) {
      if (p.state.mode !== 'drive' || (this.riding?.kind === 'car' && id === this.riding.pilot)) continue; // 自己坐的那台不算
      const pose = this.peerCarPose(p);
      consider(rayCar(origin, dir, pose), 'metal', undefined, { peer: id, pose }, hitPeer(id, VEHICLE_HP.car));
    }
    // 直升機（S35）：自己城裡那台、別人在開的；機身方框墊高到直升機的高度再算
    // S74 起也算警用直升機（自己的、別人的）與小飛機（自己城裡那台、別人在開的），火神機砲打得爆
    const helis: { x: number; y: number; z: number; heading: number; wreck?: () => void }[] = [];
    const own = this.heli;
    if (own) helis.push({ ...own.state, wreck: own.wreck === null ? chew(own, VEHICLE_HP.air, () => this.shootDownHeli()) : undefined });
    for (const [id, p] of this.peers) if (p.state.mode === 'heli') helis.push({ ...p.shown, y: this.groundAt(p.shown) + p.lift, wreck: hitPeer(id, VEHICLE_HP.air) });
    const cp = this.copter;
    if (cp && cp.wreck === null) helis.push({ x: cp.x, y: cp.y, z: cp.z, heading: cp.heading, wreck: chew(cp, VEHICLE_HP.air, () => { cp.wreck = 0; this.crime('police'); }) });
    for (const [owner, p] of this.peerPolice) {
      const h = p.view.heli;
      if (h && !h.wreck) helis.push({ x: h.x, y: h.y, z: h.z, heading: h.heading, wreck: chew(`ph${owner}`, VEHICLE_HP.air, () => this.hitPeerPolice(owner, 'heli', 0, gun)) });
    }
    for (const hs of helis) {
      const r = rayBox({ x: origin.x, y: origin.y - hs.y, z: origin.z }, dir, heliBox(hs, 0), HELI_TOP);
      if (r) consider(r.dist, 'metal', new THREE.Vector3(r.normal.x, r.normal.y, r.normal.z), undefined, hs.wreck);
    }
    const planes: { x: number; y: number; z: number; wreck: () => void }[] = [];
    const pl = this.plane;
    if (pl && pl.wreck === null && !this.flying && !this.peerPlane()) planes.push({ ...pl.state, wreck: chew(pl, VEHICLE_HP.air, () => this.crashPlane({ by: null, how: gun })) });
    for (const [id, p] of this.peers) if (p.state.mode === 'plane') planes.push({ x: p.shown.x, y: this.groundAt(p.shown, p.state.level ?? undefined) + p.lift, z: p.shown.z, wreck: hitPeer(id, VEHICLE_HP.air) });
    for (const q of planes) {
      const box = { minX: q.x - PLANE_BODY.w, maxX: q.x + PLANE_BODY.w, minZ: q.z - PLANE_BODY.w, maxZ: q.z + PLANE_BODY.w }; // 機身不分方向，當成方的
      const r = rayBox({ x: origin.x, y: origin.y - q.y, z: origin.z }, dir, box, PLANE_TOP);
      if (r) consider(r.dist, 'metal', new THREE.Vector3(r.normal.x, r.normal.y, r.normal.z), undefined, q.wreck);
    }
    // 船（S139）：自己城裡的（沒人開、沒沉、沒被別人開走）、別人在開的；船身照朝向的軸對齊外框，高 BOAT_TOP
    const boatHits: { kind: BoatKind; pose: Pose; wreck?: () => void }[] = [];
    for (const b of this.boats) if (b.wreck === null && b !== this.boating && !this.peerBoat(b.dock.slot)) boatHits.push({ kind: b.kind, pose: b.state, wreck: chew(b, BOATS[b.kind].hp, () => this.sinkBoat(b, { by: null, how: gun })) });
    for (const [id, p] of this.peers) if (p.boat) boatHits.push({ kind: p.boat.kind, pose: p.shown, wreck: hitPeer(id, BOATS[p.boat.kind].hp) });
    for (const q of boatHits) {
      const e = carExtent(q.pose.heading, BOATS[q.kind].body);
      const r = rayBox({ x: origin.x, y: origin.y - SEA_Y, z: origin.z }, dir, { minX: q.pose.x - e.x, maxX: q.pose.x + e.x, minZ: q.pose.z - e.z, maxZ: q.pose.z + e.z }, BOAT_TOP[q.kind]);
      if (r) consider(r.dist, 'metal', new THREE.Vector3(r.normal.x, r.normal.y, r.normal.z), undefined, q.wreck);
    }
    const shipDist = this.rayWarship(origin, dir); // 軍艦（2026-11-17）：打中照武器傷害的 SHIP_GUN 成扣
    consider(shipDist, 'metal');
    for (const s of this.shotProps) {
      const r = rayBox(origin, dir, s.box, s.top);
      if (r) consider(r.dist, s.kind, new THREE.Vector3(r.normal.x, r.normal.y, r.normal.z));
    }
    // 別人變的怪獸（S126）：身體當一個大方盒，打中就打給他（他自己照 kaijuDamage 扣血）
    let kaijuId: number | null = null;
    let kaijuDist = Infinity;
    for (const [id, p] of this.peers) {
      if (!p.kaiju) continue;
      const d = rayKaiju(origin, dir, { ...p.shown, y: this.groundAt(p.shown, 0) });
      if (d !== null && d < kaijuDist) [kaijuId, kaijuDist] = [id, d];
    }
    if (kaijuId !== null) consider(kaijuDist, 'metal');
    const seaDist = this.seaLife?.ray(origin,dir,Math.min(range,wall)) ?? null;
    consider(seaDist,'metal');
    consider(this.rayFloor(origin, dir), 'ground', new THREE.Vector3(0, 1, 0));
    if (kaijuId !== null && gun !== 'rocket' && hit.dist === kaijuDist) {
      this.hitKaiju(kaijuId, gun);
      this.markHit(kaijuId);
    }
    if (rid !== null && gun !== 'rocket' && hit.dist === resDist) this.hitResident(rid);
    if (cid !== null && gun !== 'rocket' && hit.dist === copDist) this.hitCop(cid, WEAPONS[gun].damage);
    if (pcid !== null && gun !== 'rocket' && hit.dist === pcDist) this.hitPeerPolice(pcops[pcid]!.owner, 'cop', pcops[pcid]!.cop, gun);
    const end = origin.clone().addScaledVector(dir, hit.dist);
    if (seaDist !== null && hit.dist === seaDist && gun !== 'rocket') this.seaLife?.hit(end,WEAPONS[gun].damage,0.3);
    if (gun === 'rocket') this.launch(this.muzzle(), end, false, false, false, this.lockShot()); // 鎖上天上的戰鬥機就追（2026-11-12）
    else {
      if (gun === 'minigun' && hit.wreck) hit.wreck();
      if (shipDist !== null && hit.dist === shipDist) this.hurtWarship(WEAPONS[gun].damage * SHIP_GUN);
      else if (hit.car) this.shootTire(hit.car, carTire(origin, dir, hit.dist, hit.car.pose), gun);
      if (hit.dist < range) this.impact(end, hit.normal ?? dir.clone().negate(), hit.kind);
    }
    this.kick(RECOIL[gun]);
    this.flash.position.copy(this.muzzle());
    this.flash.visible = true;
    this.flashAge = 0;
    if (gun !== 'rocket') this.addTracer(this.muzzle(), end);
    this.spend(gun, left);
  }

  // 準心的射線：走路是畫面正中央，車上是 CAR_AIM
  private aimRay() {
    if (this.pixelOn) {
      // 2D（S125 第 3 段）：從胸口往游標打；游標指著直升機、飛機就往它打，不然水平打
      const origin = this.eye.clone().setY(this.eye.y - 0.15);
      const cursor = this.pixelPoint() ?? { x: origin.x, z: origin.z - 1 };
      const to = aimPoint(origin, cursor, this.aimTargets());
      const dir = new THREE.Vector3(to.x - origin.x, to.y - origin.y, to.z - origin.z);
      if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
      return { origin, dir: dir.normalize() };
    }
    this.raycaster.setFromCamera(this.inCar ? CAR_AIM : SCREEN_CENTER, this.camera);
    return { origin: this.raycaster.ray.origin.clone(), dir: this.raycaster.ray.direction.clone() };
  }

  // 用掉一發（備彈無限，S73）：彈匣空了 updateReload 會自動換
  private spend(gun: Gun, left: number) {
    this.ammo[gun] = left - 1;
    this.emitWeapon();
  }

  // 火箭爆炸（S35，使用者要求）：射程盡頭也會炸；範圍內的別人倒地、自己在範圍內也會被炸死，
  // 車流、停著的車轟爆（燒黑、輪胎全爆、往外炸飛，倒數後消失），別人開的車輪胎全爆
  // 丟手榴彈（S35，使用者要求）：從鏡頭前往準心方向拋出去（往上一點），照拋物線飛、碰到地面與建築會彈，GRENADE_FUSE 秒後爆炸
  // shortcut: 不會被人、車擋下來；別人照起點與初速畫一份（myShots），兩邊各自算彈跳，落點可能差一點
  private throwGrenade(power: number) {
    const launch = grenadeLaunch(power);
    const { origin, dir } = this.aimRay();
    const pos = origin.addScaledVector(dir, 0.2);
    const cursor = this.pixelOn ? this.pixelPoint() : null;
    // 2D：落在游標，蓄力只決定最遠到哪（lob）
    const vel = cursor ? new THREE.Vector3().copy(lob(cursor.x - pos.x, cursor.z - pos.z, power, GRENADE_GRAVITY)) : dir.multiplyScalar(launch.speed).add(new THREE.Vector3(0, launch.up, 0));
    this.spawnGrenade(pos, vel, false);
    this.myShots.push([1, ...r2v(pos), ...r2v(vel)]);
  }

  private spawnGrenade(pos: THREE.Vector3, vel: THREE.Vector3, ghost: boolean) {
    const obj = gunModel('grenade', 1.5);
    obj.position.copy(pos);
    this.scene.add(obj);
    this.grenades.push({ obj, pos, vel, fuse: GRENADE_FUSE, ghost });
  }

  /** 別人的火箭、手榴彈（S35）：照他送的彈道畫一份，只有畫面。 */
  ghostShot(s: Shot) {
    const v = (p: { x: number; y: number; z: number }) => new THREE.Vector3(p.x, p.y, p.z);
    if (s.kind === 'grenade') this.spawnGrenade(v(s.from), v(s.vel), true);
    else this.launch(v(s.from), v(s.to), true, false, s.kind === 'shell');
  }

  /** 自己剛發射、丟出去的（CityView 放進狀態的 sh）。 */
  takeShots() {
    const s = this.myShots;
    this.myShots = [];
    return s;
  }

  private updateGrenades(dt: number) {
    this.grenades = this.grenades.filter((g) => {
      g.fuse -= dt;
      if (g.fuse <= 0) {
        dropModel(this.scene, g.obj);
        if (!g.ghost) this.explode(g.pos.clone().setY(g.pos.y + 0.05), 'grenade');
        return false;
      }
      g.vel.y -= GRENADE_GRAVITY * dt;
      const next = g.pos.clone().addScaledVector(g.vel, dt);
      const floor = this.heliFloor({ x: next.x, z: next.z, y: g.pos.y }); // 照這格開始的高度選層：一格掉超過一層時才不會穿過橋面
      if (next.y < floor) {
        if (g.pos.y >= floor - 0.01) {
          // 從上面落下：彈起來、滾慢
          next.y = floor;
          g.vel.set(g.vel.x * 0.6, -g.vel.y * GRENADE_BOUNCE, g.vel.z * 0.6);
        } else {
          // 撞到建築側面（或人行道緣）：水平彈回來，高度照原地的地面擋（只彈水平的話會一直往下掉，實測抓到）
          const here = this.heliFloor(g.pos);
          next.set(g.pos.x, Math.max(next.y, here), g.pos.z);
          g.vel.set(-g.vel.x * GRENADE_BOUNCE, next.y === here ? -g.vel.y * GRENADE_BOUNCE : g.vel.y, -g.vel.z * GRENADE_BOUNCE);
        }
      }
      g.pos.copy(next);
      g.obj.position.copy(next);
      g.obj.rotation.x += dt * 8;
      return true;
    });
  }

  // 發射火箭（使用者要有飛行時間）：從槍口直線飛向開火時算好的終點，ROCKET_SPEED 飛到才爆炸。
  // shortcut: 終點在開火時決定，飛行途中走進路線的人、車不會擋下飛彈（只有警用直升機每格檢查，見 rockets 那段）；要更真實再改成每格做碰撞。
  // ghost 是別人的（照他送的起點終點畫，飛到不爆炸，爆炸照他送的 bm）
  // 直升機火箭（S125）：機頭下方左右兩側輪流發射，冷卻 HELI_ROCKET_COOLDOWN；目標 3D 是畫面中央準心對到的建築或地面，
  // 2D 是游標下的目標（人、車、天上的，見 targetAt）或游標那點的地面。爆炸、傷害、同步給別人都照一般火箭（launch）
  private heliFire() {
    const h = this.heli;
    const now = performance.now() / 1000;
    if (!h || this.dead !== null || now - this.heliRocketAt < HELI_ROCKET_COOLDOWN) return;
    this.heliRocketAt = now;
    const st = h.state;
    const f = { x: Math.sin(st.heading), z: Math.cos(st.heading) };
    this.heliPod = -this.heliPod;
    const from = new THREE.Vector3(st.x + f.x * 0.6 + f.z * 0.35 * this.heliPod, st.y + 0.25, st.z + f.z * 0.6 - f.x * 0.35 * this.heliPod);
    this.crime('gunfire'); // 在城裡開火照樣被通緝
    this.launch(from, this.rocketTarget(from, st.heading));
  }

  // 載具發射的火箭打哪（直升機 S125、軍隊的車 S126）：3D 是準心對到的建築、怪獸或地面，2D 是游標下的目標；從發射點過去碰到建築就炸在牆上
  private rocketTarget(from: THREE.Vector3, heading: number): THREE.Vector3 {
    const f = { x: Math.sin(heading), z: Math.cos(heading) };
    let to: THREE.Vector3;
    if (this.pixelOn) {
      const c = this.pixelPoint() ?? { x: from.x + f.x * 10, z: from.z + f.z * 10 };
      const t = targetAt(c, this.aimTargets());
      to = t ? new THREE.Vector3(t.at.x, t.at.y, t.at.z) : new THREE.Vector3(c.x, this.groundAt(c, 0), c.z);
    } else {
      this.raycaster.setFromCamera(SCREEN_CENTER, this.camera);
      this.raycaster.far = HELI_ROCKET_RANGE;
      const wall = this.raycaster.intersectObjects(this.solidMeshes(), false)[0];
      this.raycaster.far = Infinity;
      const { origin, direction } = this.raycaster.ray;
      const ground = this.rayFloor(origin, direction);
      let d = Math.min(wall?.distance ?? Infinity, ground ?? Infinity, HELI_ROCKET_RANGE);
      for (const p of this.peers.values()) if (p.kaiju) d = Math.min(d, rayKaiju(origin, direction, { ...p.shown, y: this.groundAt(p.shown, 0) }) ?? Infinity);
      to = origin.clone().addScaledVector(direction, d);
    }
    // 從機身飛到目標的路上碰到建築就炸在牆上（使用者回報 2D 瞄哪打哪、穿牆；3D 準心射線起點是鏡頭不是機身，一樣會漏）
    const dir = to.clone().sub(from);
    const len = dir.length();
    if (len > 1e-6) {
      this.raycaster.set(from, dir.divideScalar(len));
      this.raycaster.far = len;
      const block = this.raycaster.intersectObjects(this.solidMeshes(), false)[0];
      this.raycaster.far = Infinity;
      if (block) to = block.point.clone();
    }
    return to;
  }

  // shell：坦克砲彈（S128）——發亮的彈頭拖一道短曳光、砲口噴一團煙，飛 SHELL_SPEED、沿路不冒煙、不追直升機，落地照樣爆炸
  // 射線最先碰到基地實體的距離與那一面朝外（far 以內；起點在實體裡的不算）
  private baseHit(origin: THREE.Vector3, dir: THREE.Vector3, far: number): { dist: number; normal: THREE.Vector3 } | null {
    let best: { dist: number; normal: THREE.Vector3 } | null = null;
    for (const { box, top } of baseSolids(this.suburbs?.base ?? null)) {
      const h = rayBox(origin, dir, box, top);
      if (h && h.dist > 0.05 && h.dist < far && (!best || h.dist < best.dist)) best = { dist: h.dist, normal: new THREE.Vector3(h.normal.x, h.normal.y, h.normal.z) };
    }
    return best;
  }

  // lock：鎖上的目標（lockOn.ts），飛彈照 MISSILE_SPEED 追著它轉、每秒最多轉 MISSILE_TURN，最遠 MISSILE_RANGE
  // 彈道沿路每 TERRAIN_STEP 量一次腳下地面（groundAt 照彈的高度選層：高架底下飛過不會被橋面擋），鑽進地面的第一點就是落點
  private terrainStop(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 {
    const len = from.distanceTo(to);
    const p = new THREE.Vector3();
    // 先要在地面上方過，之後鑽進地面才算：地下道下層（groundAt 回上面那層）、砲口貼著坡開火時起點本來就在「地面」下，不能一出膛就炸
    let above = from.y >= this.groundAt(from, from.y) - 0.02;
    for (let d = TERRAIN_STEP; d < len; d += TERRAIN_STEP) {
      p.lerpVectors(from, to, d / len);
      const under = p.y < this.groundAt(p, p.y) - 0.02;
      if (under && above) return p;
      if (!under) above = true;
    }
    return to;
  }

  private launch(from: THREE.Vector3, to: THREE.Vector3, ghost = false, police = false, shell = false, lock?: { key: string; air: boolean; miss?: THREE.Vector3 }, how: BlastCause | 'rocket' = shell ? 'shell' : 'rocket') {
    // 路上碰到基地的圍牆、瞭望塔、建築就炸在那裡（S128；城裡的建築由各自的瞄準先截過）。別人的照他送的終點，不再截
    if (!ghost) {
      const len = from.distanceTo(to);
      const dir = to.clone().sub(from).divideScalar(len || 1);
      const h = len > 0 ? this.baseHit(from, dir, len) : null;
      if (h) to = from.clone().addScaledVector(dir, h.dist);
      to = this.terrainStop(from, to); // 八卦山、沙灘坡這種地形擋下來（S143：原本只看 y = 0，砲彈穿過整座山）
    }
    if (shell) {
      const obj = new THREE.Group();
      const glow = (r: number, len: number, color: string, opacity: number) =>
        new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.4, len, 6).rotateX(Math.PI / 2).translate(0, 0, -len / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      obj.add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6).scale(1, 1, 1.8), new THREE.MeshBasicMaterial({ color: '#fff3c4' })), glow(0.03, 0.9, '#ffb347', 0.6));
      obj.position.copy(from);
      obj.lookAt(to);
      this.scene.add(obj);
      for (let i = 0; i < 4; i++) this.addPuff(from, 0.08 + Math.random() * 0.06, PUFF_SECONDS * 1.5, '#8f8a82'); // 砲口的煙
      this.rockets.push({ obj, from: from.clone(), to: to.clone(), t: 0, len: from.distanceTo(to), puffAt: Infinity, ghost, police, shell, how });
      if (!ghost) this.myShots.push([2, ...r2v(from), ...r2v(to)]);
      return;
    }
    const obj = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.13), new THREE.MeshLambertMaterial({ color: '#4a5a3a' }));
    // 尾焰：橘色火錐包著黃色焰心，尖端朝後（錐預設朝 +y，繞 x 轉 −90° 變朝 −z）
    const cone = (r: number, len: number, color: string) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color }));
      m.position.z = -0.065 - len / 2;
      return m;
    };
    obj.add(body, cone(0.045, 0.26, '#ff7a1a'), cone(0.025, 0.14, '#fff09a'));
    obj.position.copy(from);
    obj.lookAt(to); // Object3D 的 lookAt 讓 +z 朝目標：彈頭朝前、尾焰在後
    this.scene.add(obj);
    // 開火時準心對著警用直升機（HOMING_ANGLE 內）：火箭追著它飛（2026-11-03 使用者要求要打得下來；直升機繞著你飛很快，直線打不到）
    // 別人的警用直升機也一樣（2026-11-03，打中送給他）
    const aim = to.clone().sub(from);
    const homing = !lock && !ghost && !police && this.copterCenters().some((c) => aim.angleTo(c.sub(from)) < HOMING_ANGLE);
    const locked = lock && { ...lock, dir: aim.lengthSq() > 1e-9 ? aim.clone().normalize() : new THREE.Vector3(0, 0, 1) };
    this.rockets.push({ obj, from: from.clone(), to: to.clone(), t: 0, len: locked ? MISSILE_RANGE : from.distanceTo(to), puffAt: 0, ghost, police, homing, lock: locked, how });
    if (!ghost) this.myShots.push([0, ...r2v(from), ...r2v(to)]);
  }

  // 鎖定的飛彈飛一格（2026-11-12）：先直直飛 MISSILE_BOOST 再往目標轉、往前飛；碰到目標、撞到東西（建築、基地圍牆瞭望塔、
  // 路燈樹木、地面，使用者：撞到實體要被擋下、不能無條件命中）、飛完射程就炸。回傳還在不在飛。
  // shortcut: 別人看到的是開火時照準心的直線（sh 沒帶鎖定），要同步再加欄位；高架橋面只照 groundAt 擋（從底下往上鑽會穿過去）
  private flyLocked(r: (typeof this.rockets)[number], dt: number): boolean {
    const lk = r.lock!;
    const p = r.obj.position;
    const target = this.lockAt(lk.key, lk.air)?.add(lk.miss ?? new THREE.Vector3()) ?? null; // 打偏的（S179）追目標旁邊那一點
    const now = performance.now();
    if (target && r.t >= MISSILE_BOOST) {
      // 瞄目標等一下會到的地方（速度照真實時間量——別人、軍隊的位置照真實時間動，dt 在掉格時被夾住會把速度量大好幾倍；
      // 乘上飛過去要的時間，最多 1 秒），不然橫著飛的目標會被繞圈追不到（瀏覽器實測）
      const gap = lk.prev ? (now - lk.prev.t) / 1000 : 0;
      const ahead = lk.prev && gap > 0.005 ? target.clone().addScaledVector(target.clone().sub(lk.prev.at), Math.min(1, p.distanceTo(target) / MISSILE_SPEED) / gap) : target;
      const d = steer(lk.dir, p, ahead, dt);
      lk.dir.set(d.x, d.y, d.z);
    }
    lk.prev = target ? { at: target, t: now } : undefined;
    const step = MISSILE_SPEED * dt;
    const wall = this.missileWall(p, lk.dir, step);
    const hit = target ? fuse(p, lk.dir, wall ?? step, target) : null; // 撞牆前擦過目標就在那裡炸
    if (hit !== null || wall !== null) {
      const at = p.clone().addScaledVector(lk.dir, hit ?? wall!);
      dropModel(this.scene, r.obj);
      if (!r.ghost) this.explode(at, 'rocket', r.police, BLAST_RADIUS, r.how === 'rocket' ? (r.police ? 'missile' : undefined) : r.how); // 警方戰鬥機的飛彈照警察的爆炸算（S179）
      return false;
    }
    r.t += step;
    p.addScaledVector(lk.dir, step);
    r.obj.lookAt(p.clone().add(lk.dir));
    // 鎖怪獸的：碰到身體就炸（身體很大，瞄的是中段，等飛到中心點會先穿進身體裡）；飛進船、軍艦的船身也炸
    const kz = lk.key.startsWith('z') ? this.peers.get(Number(lk.key.slice(1))) : undefined;
    if ((kz?.kaiju && kaijuDistance(p, { ...kz.shown, y: this.groundAt(kz.shown, 0) }) < 0.3) || (!r.ghost && r.t > 1.5 && (this.inWarship(p) || this.inBoat(p) || !!this.seaLife?.inBody(p)))) {
      const at = p.clone();
      dropModel(this.scene, r.obj);
      if (!r.ghost) this.explode(at);
      return false;
    }
    // 飛得比火箭快將近三倍，煙照四倍間隔留（同樣間隔一秒五百團）
    for (; r.puffAt + PUFF_GAP * 4 <= r.t; r.puffAt += PUFF_GAP * 4) this.addPuff(p.clone().addScaledVector(lk.dir, r.puffAt - r.t));
    if (r.t >= r.len || p.y <= this.groundAt(p, p.y)) {
      const at = p.clone();
      dropModel(this.scene, r.obj);
      if (!r.ghost) this.explode(at, 'rocket', r.police, BLAST_RADIUS, r.how === 'rocket' ? (r.police ? 'missile' : undefined) : r.how);
      return false;
    }
    const flicker = 0.7 + Math.random() * 0.6;
    r.obj.children[1]!.scale.set(flicker, flicker, flicker * (0.8 + Math.random() * 0.5));
    r.obj.children[2]!.scale.setScalar(flicker);
    return true;
  }

  // 從 from 往 dir（單位向量）far 以內最先撞到的實體（建築、基地圍牆瞭望塔、路燈樹木花台）的距離；沒有是 null
  // 擋子彈、飛彈的建築：點得到的那些扣掉藍圖樓層
  private solidMeshes() {
    return this.layers.filter((l) => l.pickable && !l.ghost).map((l) => l.mesh);
  }

  private missileWall(from: THREE.Vector3, dir: THREE.Vector3, far: number): number | null {
    this.raycaster.set(from, dir);
    this.raycaster.far = far;
    let d = this.raycaster.intersectObjects(this.solidMeshes(), false)[0]?.distance ?? Infinity;
    this.raycaster.far = Infinity;
    d = Math.min(d, this.baseHit(from, dir, far)?.dist ?? Infinity);
    for (const s of this.shotProps) {
      const h = rayBox(from, dir, s.box, s.top);
      if (h && h.dist > 0.05) d = Math.min(d, h.dist); // 起點在方框裡的不算（槍口貼著樹幹、路燈出手）
    }
    return d < far ? d : null;
  }

  // 飛彈的一團煙（剛冒出來偏白，散開時是灰的）
  private addPuff(at: THREE.Vector3, size = 0.035 + Math.random() * 0.025, life = PUFF_SECONDS, color = '#b9b4ad') {
    if (!this.puffs.mesh.parent) this.scene.add(this.puffs.mesh);
    this.puffs.add(at, size, life, color);
  }

  // police（S73，使用者要求警用直升機的飛彈什麼都炸得到）：警察的火箭——炸到的不算自己犯罪、不算自己打中（命中標記、擊殺），
  // 別人收到的打擊帶 cop（擊殺通知沒有兇手）；不炸警用直升機自己、不炸別人的警察（他的警察追他、跟這架無關）
  private explode(at: THREE.Vector3, w: 'rocket' | 'grenade' = 'rocket', police = false, r = BLAST_RADIUS, how?: BlastCause) {
    this.boom(at);
    if (!police) this.rushZapBlast(at); // PS5 搶購賽（S180）生存模式：炸 NPC
    if (!police && this.inWarship(at, r)) this.hurtWarship(SHIP_BLAST[w]); // 炸到軍艦（2026-11-17）
    this.seaLife?.hit(at,WEAPONS[w].damage,r);
    this.myBooms.push([Math.round(at.x * 100) / 100, Math.round(at.y * 100) / 100, Math.round(at.z * 100) / 100]);
    const k = how ? { k: how } : {}; // 擊殺通知寫什麼炸的（光束、砲彈、巨人爆炸…）
    const hit = (to: number) => {
      this.hits.push(police ? { to, w, cop: 1, ...k } : { to, w, ...k });
      if (!police) this.markHit(to);
    };
    const people = this.fighters().map(([id, p]) => ({ id, x: p.shown.x, z: p.shown.z }));
    for (const id of blastTargets(at, people, r)) hit(id);
    // 別人變的怪獸（S126）：爆炸碰到身體就算；警察、軍隊的火箭不算（打不痛）
    if (!police) for (const [id, p] of this.peers) if (p.kaiju && kaijuDistance(at, { ...p.shown, y: this.groundAt(p.shown, 0) }) < r + 0.5) id === this.npc?.id ? this.hitNpcKaiju(w) : hit(id);
    for (const id of blastTargets(at, this.residentTargets(), r)) this.hitResident(id, !police);
    if (!police) for (const t of this.lockTargets(true)) if (Math.hypot(t.at.x - at.x, t.at.y - at.y, t.at.z - at.z) < r + MISSILE_HIT) this.hitJet(t.key!, w); // 天上的戰鬥機（2026-11-12）
    this.blastPolice(at, w, police, r);
    // 警用直升機（S56-3）：火箭、手榴彈炸到機身就擊落（同擊落直升機的範圍）
    const cp = this.copter;
    const inBlast = (c: { x: number; y: number; z: number }) => Math.hypot(c.x - at.x, c.y + HELI_TOP / 2 - at.y, c.z - at.z) < r + HELI_HIT;
    if (!police && cp && cp.wreck === null && inBlast(cp)) {
      cp.wreck = 0;
      this.crime('police');
    }
    if (!police) for (const [owner, p] of this.peerPolice) if (p.view.heli && !p.view.heli.wreck && inBlast(p.view.heli)) this.hitPeerPolice(owner, 'heli', 0, w);
    const tr = this.traffic?.state;
    const near = (p: Point) => Math.hypot(p.x - at.x, p.z - at.z) < r + CAR_HALF_LEN;
    for (const c of tr?.cars ?? []) {
      const pose = carPose(tr!, c);
      if (c === this.driving?.car || c.burnt || !near(pose)) continue;
      const d = Math.hypot(pose.x - at.x, pose.z - at.z) || 1;
      const v = { vx: ((pose.x - at.x) / d) * BLAST_PUSH, vz: ((pose.z - at.z) / d) * BLAST_PUSH, spin: (Math.random() - 0.5) * 6 };
      if (this.trafficHost) this.blowUp(c, v);
      else if (c.id !== undefined) this.trafficEvents.push({ k: 'blast', i: c.id, ...v });
    }
    // 別人開的車、坐在車上的人（S35，使用者要求：載具爆炸時人還在裡面就陣亡）：打給他，他自己的分頁判定
    for (const [id, p] of this.peers) if ((p.state.mode === 'drive' || p.state.mode === 'carride') && near(p.shown)) this.hits.push(police ? { to: id, w, cop: 1, ...k } : { to: id, w, ...k });
    // 直升機（S35）：爆炸碰到機身就擊落——別人在開的打給他（他自己的分頁擊落、他陣亡），自己城裡沒人開的直接擊落
    const hitsHeli = (x: number, y: number, z: number) => Math.hypot(x - at.x, y + HELI_TOP / 2 - at.y, z - at.z) < r + HELI_HIT;
    for (const [id, p] of this.peers) {
      if ((p.state.mode !== 'heli' && p.state.mode !== 'ride' && p.state.mode !== 'plane' && p.state.mode !== 'planeride') || !hitsHeli(p.shown.x, this.groundAt(p.shown) + p.lift, p.shown.z)) continue;
      hit(id);
    }
    const hs = this.heli?.state;
    if (hs && !this.piloting && hitsHeli(hs.x, hs.y, hs.z)) this.shootDownHeli();
    // 船（S139）：別人在開的打給他；自己城裡的（含自己在開的）直接沉
    const nearBoat = (pose: Pose, kind: BoatKind) => toBoat(at, pose, BOATS[kind].body) < r && at.y < SEA_Y + BOAT_TOP[kind] + r;
    for (const [id, p] of this.peers) if (p.boat && nearBoat(p.shown, p.boat.kind)) hit(id);
    for (const b of this.boats) if (b.wreck === null && !this.peerBoat(b.dock.slot) && nearBoat(b.state, b.kind)) this.sinkBoat(b, { by: null, how: w });
    const ps = this.plane?.state; // 沒人開（或自己開）的小飛機（S40-3）：自己在開的話算自己炸到自己
    if (ps && !this.peerPlane() && hitsHeli(ps.x, ps.y, ps.z)) this.crashPlane({ by: null, how: w }); // 別人在開時自己這台藏著，不算
    if (police) return this.policeHitMe(at, how);
    // 在車上開火箭、丟手榴彈炸到自己的車：跟別人炸的一樣，人陣亡（車上能開槍後才有，2026-11-05）
    if (this.inCar && near(this.eye)) return this.driving ? this.dieInCar({ by: null, how: how ?? w }) : this.dieRiding({ by: null, how: how ?? w });
    if (this.canFight() && Math.hypot(this.eye.x - at.x, this.eye.z - at.z) < r) {
      this.hp = 0;
      this.events.hp(0, true);
      this.die('hit', { by: null, how: how ?? w }); // 自己的火箭、手榴彈炸到自己
    }
  }

  /** 畫一個爆炸（自己的火箭，或 CityView 收到別人的）：火球膨脹變紅淡掉、黑煙往上飄散、火花；人在附近鏡頭震一下。 */
  boom(at: { x: number; y: number; z: number }, r = BLAST_RADIUS) {
    const p = new THREE.Vector3(at.x, at.y, at.z);
    if (this.anyKaiju()) this.scarBelow(p); // 怪獸在城裡時爆炸會把路炸壞（S126）
    this.resThreats.push({ x: p.x, z: p.z, r: SCARE.blast }); // 自己與別人的爆炸都嚇人（S53）
    this.impact(p, new THREE.Vector3(0, 1, 0), 'blast');
    const ball = (color: THREE.Color | string, blending: THREE.Blending) =>
      new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending }));
    const group = new THREE.Group();
    // 火球不用疊加發光：白天天空很亮，疊加的火球幾乎看不到（截圖抓到）
    group.add(ball(FIRE_HOT.clone(), THREE.NormalBlending), ball('#2b2724', THREE.NormalBlending));
    group.position.copy(p);
    group.children.forEach((m) => m.scale.setScalar(0.01));
    this.scene.add(group);
    this.booms.push({ group, y: p.y, age: 0, r, life: r > BLAST_RADIUS ? BOOM_SECONDS * 2.5 : BOOM_SECONDS });
    const d = Math.hypot(this.eye.x - p.x, this.eye.z - p.z);
    if (this.mode === 'walk' && d < SHAKE_RANGE) this.shake = Math.max(this.shake, SHAKE * (1 - d / SHAKE_RANGE));
  }

  /** 自己炸的爆炸位置，交給 CityView 放進狀態的 bm。 */
  takeBooms() {
    const b = this.myBooms;
    this.myBooms = [];
    return b;
  }

  // 主機：轟爆一台車（燒黑、輪胎全爆，照被撞開的車滑出去、倒數後消失）
  // 火神機砲打爆車流、停著的車（S74）：主機直接轟爆、往子彈方向推一點；不是主機送 blast 事件（同火箭炸車）
  private wreckCar(c: Car, dir: THREE.Vector3) {
    const v = { vx: dir.x * BLAST_PUSH * 0.5, vz: dir.z * BLAST_PUSH * 0.5, spin: (Math.random() - 0.5) * 3 };
    if (this.trafficHost) this.blowUp(c, v);
    else if (c.id !== undefined) this.trafficEvents.push({ k: 'blast', i: c.id, ...v });
  }

  private blowUp(car: Car, v: Slide) {
    car.burnt = true;
    car.flats = 15;
    this.knockAway(car, v);
    this.updateWalkBoxes();
  }

  // 爆胎（S35）：車流、停著的車記在 Car 上（主機改、別人送事件），別人開的車打給他（他自己的分頁改）
  private shootTire(target: ({ car: Car } | { peer: number }), tire: number, gun: Gun) {
    if (!tire) return;
    if ('peer' in target) {
      this.hits.push({ to: target.peer, w: gun, t: tire });
      return;
    }
    const { car } = target;
    if ((car.flats ?? 0) & tire) return;
    if (this.trafficHost) car.flats = (car.flats ?? 0) | tire;
    else if (car.id !== undefined) this.trafficEvents.push({ k: 'tire', i: car.id, t: tire });
  }

  /** 別人射爆自己正在開的車的輪胎。 */
  flatTires(tires: number) {
    const car = this.driving?.car;
    if (car) car.flats = (car.flats ?? 0) | tires;
  }

  // 槍口大概在哪（彈道線的起點）：手上那把槍的前端
  private muzzle() {
    return this.held ? this.held.obj.localToWorld(new THREE.Vector3(0.15, 0, 0)) : this.eye.clone();
  }

  private addTracer(from: THREE.Vector3, to: THREE.Vector3) {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([from, to]),
      new THREE.LineBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.9 })
    );
    this.scene.add(line);
    this.tracers.push({ line, age: 0 });
  }

  // 打到東西：噴一小團碎屑（人紅、建築水泥灰白、車與桿子火花、地面土色、樹綠），打到建築留彈孔
  private impact(at: THREE.Vector3, normal: THREE.Vector3, kind: Impact) {
    const blast = kind === 'blast';
    const count = blast ? BLAST_COUNT : BURST_COUNT;
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      at.toArray(pos, i * 3);
      const v = normal.clone().multiplyScalar(0.6 + Math.random() * 0.6);
      if (blast) v.set((Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3);
      v.x += (Math.random() - 0.5) * 0.8;
      v.y += Math.random() * 0.6;
      v.z += (Math.random() - 0.5) * 0.8;
      v.toArray(vel, i * 3);
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: IMPACT_COLOR[kind], size: blast ? 0.08 : kind === 'metal' ? 0.025 : 0.035, transparent: true, depthWrite: false,
      blending: kind === 'metal' || blast ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.bursts.push({ pts, vel, age: 0 });
    if (kind !== 'concrete') return;
    // 平面正面（+z）朝外：lookAt(法線, 原點) 讓 z 軸等於法線；法線朝上下時 up 不能跟它平行
    const up = Math.abs(normal.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const m = new THREE.Matrix4().lookAt(normal, new THREE.Vector3(), up);
    m.setPosition(at.clone().addScaledVector(normal, 0.003));
    this.holes.setMatrixAt(this.holeNext, m);
    this.holes.instanceMatrix.needsUpdate = true;
    this.holeAge[this.holeNext] = 0;
    this.holeNext = (this.holeNext + 1) % HOLE_MAX;
  }

  // 後座力：鏡頭往上跳一點（PointerLockControls 下次轉頭時從鏡頭目前的角度接著算）
  private kick(amount: number) {
    const e = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    e.x = Math.min(e.x + amount, Math.PI / 2 - 0.1);
    this.camera.quaternion.setFromEuler(e);
  }

  // 打中人：準心閃命中標記；記下時間，一秒內看到他倒地就換成大的
  private markHit(to: number) {
    this.recentHits.set(to, performance.now() / 1000);
    this.events.hitMarker(false);
  }

  // 每格：碎屑飛散掉落淡出、彈孔到時間藏起來、槍口閃光只亮一下
  private updateEffects(dt: number) {
    this.bursts = this.bursts.filter((b) => {
      b.age += dt;
      if (b.age >= BURST_SECONDS) {
        dropModel(this.scene, b.pts);
        return false;
      }
      const pos = b.pts.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        b.vel[i * 3 + 1]! -= BURST_GRAVITY * dt;
        pos.setXYZ(i, pos.getX(i) + b.vel[i * 3]! * dt, pos.getY(i) + b.vel[i * 3 + 1]! * dt, pos.getZ(i) + b.vel[i * 3 + 2]! * dt);
      }
      pos.needsUpdate = true;
      (b.pts.material as THREE.PointsMaterial).opacity = 1 - b.age / BURST_SECONDS;
      return true;
    });
    let changed = false;
    this.holeAge.forEach((age, i) => {
      if (age === Infinity) return;
      this.holeAge[i] = age + dt;
      if (age + dt < HOLE_SECONDS) return;
      this.holeAge[i] = Infinity;
      this.holes.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
      changed = true;
    });
    if (changed) this.holes.instanceMatrix.needsUpdate = true;
    this.flashAge += dt;
    this.flash.visible = this.flashAge < FLASH_SECONDS;
    this.rockets = this.rockets.filter((r) => {
      if (r.lock) return this.flyLocked(r, dt);
      r.t += (r.shell ? SHELL_SPEED : ROCKET_SPEED) * dt;
      const copters = r.police || r.ghost ? [] : this.copterCenters();
      const nearest = copters.length ? copters.reduce((a, b) => (a.distanceTo(r.obj.position) < b.distanceTo(r.obj.position) ? a : b)) : null;
      if (r.homing) {
        const p = r.obj.position;
        if (nearest && r.t < r.len) {
          // 追著警用直升機（最近那架）：每格往機身中心飛 ROCKET_SPEED（射程照開火時的 len）
          const target = nearest;
          p.lerp(target, Math.min(1, (ROCKET_SPEED * dt) / Math.max(1e-6, p.distanceTo(target))));
          r.obj.lookAt(target);
          for (; r.puffAt + PUFF_GAP <= r.t; r.puffAt += PUFF_GAP) this.addPuff(p.clone());
        } else {
          // 直升機炸了、不見了：照現在的方向直線飛完（換成一條假想的直線，下面照常內插）
          const dir = r.obj.getWorldDirection(new THREE.Vector3());
          r.from.copy(p).addScaledVector(dir, -r.t);
          r.to.copy(r.from).addScaledVector(dir, r.len);
          r.homing = false;
        }
      }
      // 沿路留煙：每 PUFF_GAP 一團（照距離，不照幀數，慢的機器煙一樣密）
      if (!r.homing) for (; r.puffAt + PUFF_GAP <= Math.min(r.t, r.len); r.puffAt += PUFF_GAP) this.addPuff(new THREE.Vector3().lerpVectors(r.from, r.to, r.puffAt / r.len));
      if (r.t < r.len) {
        if (!r.homing) r.obj.position.lerpVectors(r.from, r.to, r.t / r.len);
        // 飛行途中碰到警用直升機就在那裡爆炸：終點是開火時照準心算的、射線不算直升機，只看終點的話火箭從旁邊飛過去、在遠處落地才炸
        // 飛進軍艦、船的船身（2026-11-17）：在那裡炸（終點是照準心射線算的、不一定含船）；剛出手的不算（甲板上開火）
        if ((nearest && r.obj.position.distanceTo(nearest) < HELI_HIT + BLAST_RADIUS / 2) || (!r.police && !r.ghost && r.t > 1.5 && (this.inWarship(r.obj.position) || this.inBoat(r.obj.position) || !!this.seaLife?.inBody(r.obj.position)))) {
          const at = r.obj.position.clone();
          dropModel(this.scene, r.obj);
          this.explode(at);
          return false;
        }
        if (r.shell) return true;
        const flicker = 0.7 + Math.random() * 0.6; // 尾焰閃
        r.obj.children[1]!.scale.set(flicker, flicker, flicker * (0.8 + Math.random() * 0.5));
        r.obj.children[2]!.scale.setScalar(flicker);
        return true;
      }
      dropModel(this.scene, r.obj);
      if (r.police) this.policeBlast(r.to, r.how === 'rocket' ? 'missile' : r.how);
      else if (!r.ghost) this.explode(r.to, 'rocket', false, BLAST_RADIUS, r.how === 'rocket' ? undefined : r.how);
      return false;
    });
    this.puffs.update(dt);
    this.bolts = this.bolts.filter((b) => {
      b.age += dt;
      if (stepBolt(b.group, b.age)) return true;
      disposeBolt(b.group);
      return false;
    });
    this.booms = this.booms.filter((b) => {
      b.age += dt;
      if (b.age >= b.life) {
        dropModel(this.scene, b.group);
        return false;
      }
      const [fire, smoke] = b.group.children as [THREE.Mesh, THREE.Mesh];
      // 火球：很快漲到爆炸半徑（先快後慢），由黃白轉紅橘再淡掉
      const slow = b.life / BOOM_SECONDS; // 大爆炸照比例放慢
      const g = Math.min(1, b.age / (FIRE_GROW * slow));
      fire.scale.setScalar(b.r * (0.15 + 0.95 * (1 - (1 - g) ** 3)));
      const fm = fire.material as THREE.MeshBasicMaterial;
      fm.color.copy(FIRE_HOT).lerp(FIRE_COOL, Math.min(1, b.age / (FIRE_SECONDS * slow)));
      fm.opacity = Math.min(1, 1.6 * Math.max(0, 1 - b.age / (FIRE_SECONDS * slow))); // 前段不透明、後段才淡
      fire.visible = fm.opacity > 0;
      // 黑煙：火球後面慢慢變大、往上飄、淡掉
      const s = b.age / b.life;
      smoke.scale.setScalar(b.r * (0.5 + 0.9 * s));
      b.group.position.y = b.y;
      smoke.position.y = b.r * 1.2 * s;
      (smoke.material as THREE.MeshBasicMaterial).opacity = 0.9 * Math.min(1, b.age / 0.2) * (1 - s);
      return true;
    });
    // 鏡頭震：每格隨機偏一點，很快衰減
    if (this.kaiju) this.shake = 0; // 變身怪獸時鏡頭不震（使用者回報太晃）
    if (this.shake > 1e-4 && this.mode === 'walk') {
      const e = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
      e.x = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, e.x + (Math.random() - 0.5) * 2 * this.shake));
      e.y += (Math.random() - 0.5) * 2 * this.shake;
      this.camera.quaternion.setFromEuler(e);
    }
    this.shake *= Math.max(0, 1 - 6 * dt);
  }

  private fadeTracers(dt: number) {
    this.tracers = this.tracers.filter((t) => {
      t.age += dt;
      if (t.age < TRACER_SECONDS) return true;
      dropModel(this.scene, t.line);
      return false;
    });
  }

  // 手上的槍：換槍時換模型；第一人稱在鏡頭右下角、第三人稱在角色右手附近；開車、死掉、狙擊鏡開著時不畫
  /** 坐在自家沙發或電競椅上（2026-11-19 使用者：坐沙發的視角要修正）：預設朝電視或螢幕，滑鼠可轉頭、V 切換第一／第三人稱。 */
  private homeSeated(): 'sofa' | 'chair' | null {
    const h = this.home;
    if (!h || this.rite?.kind !== 'pew' || riteOver(this.rite, Date.now() / 1000)) return null;
    if (h.sofaSeats.some((st) => Math.hypot(this.eye.x - st.x, this.eye.z - st.z) < 0.08)) return 'sofa';
    if (Math.hypot(this.eye.x - h.chairSpot.x, this.eye.z - h.chairSpot.z) < 0.35) return 'chair';
    return null;
  }

  private seatFov: number | null = null;
  private lastPromptLabel: string | null = null;
  private seatAimed: boolean | null = null; // 對準過時是不是第三人稱（切 V 時重新對準一次）
  private homeSeatCam(): boolean {
    const where = this.homeSeated();
    const h = this.home;
    this.seatFov = null;
    if (!where || !h) {
      this.seatAimed = null;
      return false;
    }
    const target = where === 'sofa' ? { x: h.sofaSpot.x, y: HOME_TV.y, z: h.box.maxZ - 0.135 } : { x: h.deskSpot.x, y: 0.39, z: h.deskSpot.z - 0.1 };
    const first = !this.thirdPerson;
    const eyeY = first ? (where === 'sofa' ? 0.36 : 0.41) : where === 'sofa' ? 0.82 : 0.72;
    // 剛坐下時對準電視／螢幕一次，之後滑鼠照常轉頭（2026-11-19 使用者：坐在沙發也要能轉視角）
    if (this.seatAimed !== this.thirdPerson) {
      this.camera.position.set(this.eye.x, eyeY, this.eye.z);
      this.camera.lookAt(target.x, target.y, target.z);
      this.seatAimed = this.thirdPerson;
    }
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    dir.normalize();
    if (first) {
      // 第一人稱坐沙發：視角收窄到電視約佔畫面寬的六成（使用者先要整個電視、收到剛好塞滿後又說視線範圍太小）
      this.camera.position.set(this.eye.x, eyeY, this.eye.z);
      if (where === 'chair') return true; // 電腦使用正常視角，不套用電視的收窄 FOV
      const dist = Math.hypot(target.x - this.eye.x, target.z - this.eye.z, target.y - eyeY);
      const halfH = Math.max(HOME_TV.h / 2, HOME_TV.w / 2 / this.camera.aspect) * 1.7;
      this.seatFov = Math.min(walkFov(this.camera.aspect), (2 * Math.atan(halfH / dist) * 180) / Math.PI);
      return true;
    }
    // 第三人稱：從右肩後方斜看（2026-11-19 使用者：正後方時頭擋在畫面正中間）
    const back = where === 'sofa' ? 0.5 : 0.65;
    const side = where === 'sofa' ? 0.3 : 0.5;
    this.camera.position.set(this.eye.x - dir.x * back - dir.z * side, where === 'sofa' ? 0.78 : eyeY, this.eye.z - dir.z * back + dir.x * side);
    // 往後退到夾層底下時壓在樓板下（不然鏡頭卡進夾層樓板裡，整個畫面是樓板側面）
    this.camera.position.y = Math.min(this.camera.position.y, homeCeiling(h, this.camera.position, this.feet()));
    return true;
  }

  private updateHeld() {
    if (this.cookCam.t > 0) { if (this.held) this.held.obj.visible = false; return; } // 料理鏡頭不拿槍（S186）
    const gun = this.homeSeated() || this.weapon === 'punch' || this.seaCombat?.active || this.seaPilot || this.kaiju || this.mode !== 'walk' || this.driving || this.inVehicle || this.dead !== null || this.inSanctuary() || this.lying() || this.inOfficeRoom || this.rebuildPlay ? null : this.weapon; // OFFICE（S162）不拿武器
    const h = (this.held = swapHeld(this.scene, this.held, gun));
    const fx = this.odmFx;
    if (fx) for (const b of fx.blades) b.visible = false;
    if (!h) return;
    h.obj.visible = !this.scoped && !this.flight;
    if (fx && gun === 'knife' && this.odmGear()) return this.placeBlades(h.obj, fx.blades); // 鉤索時是雙刀（S188）
    if (!this.thirdPerson) {
      h.obj.position.copy(VIEW_OFFSET).applyQuaternion(this.camera.quaternion).add(this.camera.position);
      h.obj.quaternion.copy(this.camera.quaternion).multiply(BARREL_FORWARD);
      h.obj.scale.setScalar(VIEW_SCALE * (VIEW_SHRINK[gun!] ?? 1));
    } else if (this.avatar) {
      placeHeld(h.obj, this.avatar.root);
      h.obj.scale.setScalar(1);
    }
    this.animateReload(h);
    this.animateStab(h);
  }

  // 雙刀（S188，使用者：像美工刀那樣）：兩手各一把，第一人稱貼在鏡頭左右下角、第三人稱在角色兩側；揮刀時兩把往前上揮
  private placeBlades(knife: THREE.Object3D, blades: THREE.Group[]) {
    knife.visible = false;
    const t = (performance.now() / 1000 - this.attackAt) / STAB_SECONDS;
    const swing = t >= 0 && t < 1 ? Math.sin(Math.PI * t) : 0;
    blades.forEach((b, i) => {
      const side = i ? -1 : 1;
      b.visible = true;
      if (!this.thirdPerson) {
        b.position.copy(new THREE.Vector3(VIEW_OFFSET.x * side * 1.4, VIEW_OFFSET.y, VIEW_OFFSET.z)).applyQuaternion(this.camera.quaternion).add(this.camera.position);
        b.quaternion.copy(this.camera.quaternion).multiply(BARREL_FORWARD);
        b.rotateY(side * 0.25);
        b.scale.setScalar(VIEW_SCALE);
      } else if (this.avatar) {
        const r = this.avatar.root;
        b.position.copy(new THREE.Vector3(HELD_OFFSET.x * side, HELD_OFFSET.y, HELD_OFFSET.z)).applyAxisAngle(UP, r.rotation.y).add(r.position);
        b.rotation.set(0, r.rotation.y - Math.PI / 2, 0);
        b.scale.setScalar(1);
      }
      b.rotateZ(0.45 - swing * 1.3); // 平常刀尖往上翹（2026-11-25 使用者：往下怪怪的），揮刀往前下劈
    });
  }

  // 小刀刺擊（S35，使用者問有沒有攻擊動畫）：出手後 STAB_SECONDS 內往前刺出去再收回、刀尖往下壓一點；
  // 第一人稱沿鏡頭前方、第三人稱沿角色面對的方向（刀沒綁在手臂骨架上，不刺的話第三人稱只有手在揮）
  private animateStab(h: Held) {
    const t = (performance.now() / 1000 - this.attackAt) / STAB_SECONDS;
    if (h.gun !== 'knife' || t < 0 || t >= 1) return;
    const k = Math.sin(Math.PI * t);
    const ahead = this.thirdPerson && this.avatar
      ? new THREE.Vector3(Math.sin(this.avatar.root.rotation.y), 0, Math.cos(this.avatar.root.rotation.y))
      : this.camera.getWorldDirection(new THREE.Vector3());
    h.obj.position.addScaledVector(ahead, k * STAB_REACH * (this.thirdPerson ? 2 : 1));
    h.obj.rotateZ(-k * STAB_TILT);
  }

  // 換彈匣動畫：槍沿槍管翻到側邊、往下沉，彈匣掉出去再推回來（跟 RELOAD 秒數同步）
  private animateReload(h: Held) {
    const r = this.reloading;
    const mag = h.obj.getObjectByName('mag');
    const baseY: number = mag?.userData.y0 ?? 0;
    const pose = r?.gun === h.gun ? reloadPose(1 - (r.done - performance.now() / 1000) / RELOAD[h.gun]) : { tilt: 0, mag: 0, magVisible: true };
    if (mag) {
      mag.position.y = baseY - pose.mag * MAG_DROP;
      mag.visible = pose.magVisible;
    }
    if (!pose.tilt) return;
    h.obj.rotateZ(pose.tilt * RELOAD_RAISE);
    h.obj.rotateX(-pose.tilt * RELOAD_TILT);
    if (!this.thirdPerson) h.obj.position.add(RELOAD_SHIFT.clone().multiplyScalar(pose.tilt).applyQuaternion(this.camera.quaternion));
  }

  // 左鍵出拳、刺小刀（S35）：冷卻中不理；打到面前最近的玩家就記下來，CityView 送給他（扣血由他自己算）
  private melee(w: 'punch' | 'knife') {
    const now = performance.now() / 1000;
    if (!this.canFight() || now - this.attackAt < WEAPONS[w].cooldown) return;
    this.attackAt = now;
    // 連續出拳時動作從頭播
    if (this.avatar?.pose === 'punch') this.avatar.actions.punch.reset().play();
    const look = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const others = this.fighters().map(([id, p]) => ({ id, ...p.shown }));
    this.resThreats.push({ x: this.eye.x, z: this.eye.z, r: SCARE.melee }); // 打人嚇到旁邊的居民（S53）
    // 巨人的後頸（S188）：刀砍得到就一刀斃命（巨人那邊照距離再驗一次）
    for (const [id, p] of this.peers) {
      if (w !== 'knife' || !p.kaiju?.titan || p.state.kaijuHp <= 0 || this.napeOf(p.kaiju).distanceTo(this.eye) > NAPE_REACH) continue;
      this.hitKaiju(id, w); // 自己叫的電腦巨人直接扣
      this.markHit(id);
      for (let i = 0; i < 12; i++) this.addPuff(this.napeOf(p.kaiju).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)), 0.15, 1.5, '#f2efea');
      return;
    }
    if (w === 'knife' && this.hookNape()) return; // 對著後頸但太遠：射繩拉過去（S188）
    const to = punchTarget(this.eye, { x: look.x, z: look.z }, others, WEAPONS[w].range);
    if (to !== null) {
      this.hits.push({ to, w });
      this.markHit(to);
      return;
    }
    const ct = punchTarget(this.eye, { x: look.x, z: look.z }, this.copTargets(), WEAPONS[w].range);
    if (ct !== null) return this.hitCop(ct, WEAPONS[w].damage);
    const pcops = this.peerCopTargets();
    const pt = punchTarget(this.eye, { x: look.x, z: look.z }, pcops.map((t, id) => ({ ...t, id })), WEAPONS[w].range);
    if (pt !== null) return this.hitPeerPolice(pcops[pt]!.owner, 'cop', pcops[pt]!.cop, w);
    const rt = punchTarget(this.eye, { x: look.x, z: look.z }, this.residentTargets(), WEAPONS[w].range);
    if (rt !== null) return this.hitResident(rt);
    // 沒打到人才看販賣機（S37，使用者：只有拳頭算）：每拳都晃，掉不掉由主機決定
    if (w !== 'punch') return;
    const v = punchTarget(this.eye, { x: look.x, z: look.z }, this.vends.map((s, id) => ({ id, ...s })));
    if (v === null) return;
    this.vendShake.set(v, now);
    if (this.trafficHost) this.vendHit(v);
    else this.trafficEvents.push({ k: 'vend', i: v });
  }

  // 主機：販賣機被打一拳，不在冷卻就有 VEND_CHANCE 機率從正面掉一樣出來
  private vendHit(i: number) {
    const now = Date.now() / 1000;
    const spot = this.vends[i];
    if (!spot || (this.vendCool.get(i) ?? 0) > now || Math.random() >= VEND_CHANCE) return;
    this.vendCool.set(i, now + VEND_COOLDOWN);
    const at = vendOut(spot);
    this.addSnack(at.x, at.z, VEND_SNACKS[Math.floor(Math.random() * VEND_SNACKS.length)]!);
  }

  // 佈局變了或模型載好了重新擺販賣機：不在 city 群組，自己釋放；模型還沒載好先畫紅色方塊
  private placeVends() {
    for (const o of this.vendProps) dropModel(this.scene, o);
    this.vendProps = this.vends.map((s) => {
      const g = new THREE.Group();
      if (this.vendKit) {
        for (const km of this.vendKit) g.add(new THREE.Mesh(km.geo.clone(), new THREE.MeshLambertMaterial({ map: km.map, color: km.color })));
        g.scale.setScalar(VEND_SCALE);
      } else {
        const box = new THREE.Mesh(new THREE.BoxGeometry(VEND_HALF * 2, VEND_HEIGHT, VEND_HALF * 2), new THREE.MeshLambertMaterial({ color: '#d8312f' }));
        box.position.y = VEND_HEIGHT / 2;
        g.add(box);
      }
      g.position.set(s.x, this.groundAt(s), s.z);
      g.rotation.y = s.rotY;
      this.scene.add(g);
      return g;
    });
  }

  // 森林（樹幹加兩層圓錐的針葉樹）、竹林（帶竹節與分層細葉的竹叢）：每座固定種子撒點，InstancedMesh，只是畫的不擋人車
  private plants(s: Suburbs, z: Plaza, kind: 'forest' | 'bamboo', night: boolean): THREE.Group {
    const out = new THREE.Group();
    const forest = kind === 'forest';
    const spots = plantSpots(s, z, ...PLANT_ARGS[kind]); // 2D 的像素樹照同一份（pixel/treesPixel.ts）
    const yAt = (p: Point) => (s.hill && z.y ? slopeY(s.hill, p) : z.y);
    const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });
    const parts: { geo: THREE.BufferGeometry; mat: THREE.Material; y: number; per: number; spread: number }[] = forest
      ? [
          { geo: new THREE.CylinderGeometry(0.06, 0.08, 0.6, 6), mat: lambert(night ? '#3b2c1f' : '#6b4a2e'), y: 0.3, per: 1, spread: 0 },
          { geo: new THREE.ConeGeometry(0.55, 1.1, 7), mat: lambert(this.tone(night ? '#1f3a24' : '#2f6b3a', 'conifer')), y: 1.0, per: 1, spread: 0 },
          { geo: new THREE.ConeGeometry(0.4, 0.9, 7), mat: lambert(this.tone(night ? '#244429' : '#3a7d45', 'conifer')), y: 1.5, per: 1, spread: 0 }
        ]
      : [
          { geo: bambooGeometry(false), mat: lambert(this.tone(night ? '#4d5f2c' : '#8fae4a', 'conifer')), y: 0, per: 1, spread: 0 },
          { geo: bambooGeometry(true), mat: lambert(this.tone(night ? '#2d4a24' : '#5f9a3e', 'conifer')), y: 0, per: 1, spread: 0 }
        ];
    let r = 7;
    const rand = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    const m4 = new THREE.Matrix4();
    for (const part of parts) {
      const mesh = new THREE.InstancedMesh(part.geo, part.mat, spots.length * part.per);
      let i = 0;
      for (const p of spots) {
        const k = 0.8 + ((p.x * 7.3 + p.z * 3.1) % 1 + 1) % 1 * 0.5; // 每棵大小不同（照位置算，各部位一致）
        for (let n = 0; n < part.per; n++) {
          const dx = part.spread ? (rand() - 0.5) * 2 * part.spread : 0;
          const dz = part.spread ? (rand() - 0.5) * 2 * part.spread : 0;
          const q = { x: p.x + dx, z: p.z + dz };
          m4.makeScale(k, k, k).setPosition(q.x, yAt(q) + part.y * k, q.z);
          mesh.setMatrixAt(i++, m4);
        }
      }
      mesh.castShadow = true;
      markTreeInstances(mesh, spots);
      out.add(mesh);
    }
    return markPixelTree(out); // 2D 改畫像素樹（pixel/treesPixel.ts），這份藏起來
  }

  private dropSuburbs() {
    this.pixelFlat = null;
    this.strollers?.dispose();
    this.strollers = null;
    for (const npc of this.npcs.values()) {
      npc.mixer.stopAllAction();
      npc.root.parent?.remove(npc.root);
      npc.root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
        if (o.name.startsWith('head-mesh')) return; // 頭的幾何、材質與居民模板共用
        o.geometry.dispose();
        releaseCanvasMaps(o.material);
      });
      clearTimeout(this.bubbleTimers.get(npc.bubble));
      this.bubbleTimers.delete(npc.bubble);
    }
    this.npcs.clear();
    // 纜車車廂裡的人不趕下車（S122）：重建後同一台車廂照時刻表在同一個位置，walkGondola 接著算；沒有八卦山了才放掉
    this.gondolaModel = null; this.gondola = null;
    this.leisureModel?.dropPeople();
    this.leisureModel = null;
    this.dropDirt();
    if (this.sweeping) {
      this.sweeping = null;
      if (this.rite?.kind === 'sweep') this.rite = null;
    }
    this.mazu = null;
    this.church = null;
    this.shrine = null;
    this.pyramid?.dispose();
    this.pyramid = null;
    this.beachView = null;
    this.portView = null;
    this.costcoView = null;
    this.costcoShoppers.clear();
    this.costcoStaff = [];
    this.fwAt = null;
    if (!this.suburbGroup) return;
    // CSS2D 名牌的 DOM 不會跟著物件拿掉
    this.suburbGroup.traverse((o) => {
      if (o instanceof CSS2DObject) o.element.remove();
    });
    dropModel(this.scene, this.suburbGroup);
    this.suburbGroup = null;
  }

  // 郊區（S38）：草地、公路（帶子，照路面高度）、平台（山寺在山上）、五座建築與名牌；不在 city 群組，自己釋放
  private placeSuburbs() {
    this.dropSuburbs();
    const s = this.suburbs;
    if (!s || !this.walkArea) return;
    const g = new THREE.Group();
    const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });
    const night = this.palette === NIGHT;
    const a = this.walkArea;
    // 城市範圍挖掉：城裡本來就是地面，地下道的坑道是挖空的，整片鋪過去會從坑道口看到一片草（使用者截圖）
    const out = { minX: a.minX - 200, maxX: a.maxX + 200, minZ: a.minZ - 200, maxZ: a.maxZ + 200 };
    // 草地加大片的明暗色塊（S125 地面變化，使用者回報整片同一種綠、區塊分得太明顯）：頂點色照兩層雜訊
    const grassBase = new THREE.Color(this.tone(night ? '#33452b' : '#86a95f', 'grass'));
    const dry = new THREE.Color(this.tone(night ? '#3b4229' : '#a8a865', 'grass'));
    const grassAt = (x: number, z: number, into = new THREE.Color()) => {
      const k = 0.86 + 0.24 * valueNoise(x, z, 38, 40);
      return into.copy(grassBase).lerp(dry, valueNoise(x, z, 70, 41) * 0.45).multiplyScalar(k);
    };
    const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    // 沙灘那一邊（S132）沙灘內緣以外不鋪草，由 drawBeach 鋪沙與海
    const bc = s.beach;
    // 草地只鋪到沙灘內緣最靠陸地的地方（sandAt 的最小值）：鋪到最靠海的話，內緣彎進去那段的平草地蓋在已經下坡的沙上，人車照坡走就陷進草裡（2026-11-17 使用者截圖）；
    // 那段由沙灘網格往陸地多伸出來、用草地色接上
    const edge = bc && bc.sand;
    const seaSide = bc && edge && (bc.out.x > 0 ? { ...out, minX: edge } : bc.out.x < 0 ? { ...out, maxX: -edge } : bc.out.z > 0 ? { ...out, minZ: edge } : { ...out, maxZ: -edge });
    for (const b of boxMinus(out, [...(this.cityArea ? [this.cityArea] : []), ...(this.rail?.cuts ?? []), ...(seaSide ? [seaSide] : [])])) {
      const w = b.maxX - b.minX;
      const d = b.maxZ - b.minZ;
      const geo = new THREE.PlaneGeometry(w, d, Math.min(120, Math.max(1, Math.ceil(w / 6))), Math.min(120, Math.max(1, Math.ceil(d / 6))));
      const pos = geo.getAttribute('position');
      const colors = new Float32Array(pos.count * 3);
      const c = new THREE.Color();
      const cx = (b.minX + b.maxX) / 2;
      const cz = (b.minZ + b.maxZ) / 2;
      for (let i = 0; i < pos.count; i++) {
        grassAt(cx + pos.getX(i), cz - pos.getY(i), c); // 平面轉成地面後 y 是 −z
        colors.set([c.r, c.g, c.b], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const grass = new THREE.Mesh(geo, grassMat);
      grass.rotation.x = -Math.PI / 2;
      grass.position.set(cx, -0.02, cz);
      grass.receiveShadow = true;
      g.add(grass);
    }
    if (bc) this.beachView = drawBeach(g, bc, a, night, (hex) => this.tone(hex, 'ground'), (x, z) => grassAt(x, z));
    if (bc && s.bikeway) drawBikewayPath(g, s.bikeway, bc, night); // 海邊自行車道（S158）
    if (bc) {
      // 煙火在外海、對著八卦山咖啡廳（沒有就對著城市中間）沿岸的位置，從咖啡廳、沙灘都看得到
      const lat = beachLat(bc);
      const from = this.leisure?.cafe.origin ?? { x: (s.city.minX + s.city.maxX) / 2, z: (s.city.minZ + s.city.maxZ) / 2 };
      this.fwAt = { origin: beachWorld(bc, from.x * lat.x + from.z * lat.z, bc.shore + FIREWORK_OFFSHORE), lat, y: WATER_Y };
    }
    this.placePier();
    // 園區地墊外緣的漸層帶（S125 邊緣柔化）：內圈是地墊色、外圈是那裡的草地色，外緣不規則
    const feather = (poly: Point[], inner: THREE.Color, y: number) => {
      const { inner: a, outer: o } = featherRing(poly, FEATHER, 1.5, 0.7);
      const posArr: number[] = [];
      const colArr: number[] = [];
      const oc = new THREE.Color();
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        const quad = [[a[i]!, inner], [o[i]!, grassAt(o[i]!.x, o[i]!.z, oc.clone())], [a[j]!, inner], [o[j]!, grassAt(o[j]!.x, o[j]!.z, oc.clone())]] as const;
        for (const k of [0, 1, 2, 2, 1, 3]) {
          const [p, col] = quad[k]!;
          posArr.push(p.x, y, p.z);
          colArr.push(col.r, col.g, col.b);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      m.receiveShadow = true;
      g.add(m);
    };
    // 稜堡腹地照聖地換地面（使用者選 SITE_GROUND）；山寺那座不另外鋪：整座山就是那個地面色，往四周緩坡漸變成草地（S125，方形地墊邊緣太硬）
    const groundMat = (k: SiteKind) => lambert(this.tone((night ? GROUND_NIGHT : GROUND_DAY)[SITE_GROUND[k]], SITE_GROUND[k] === 'desert' || SITE_GROUND[k] === 'gravel' ? 'ground' : 'grass'));
    if (s.hill) g.add(markPixelGround(this.hillMesh(s.hill, groundMat('sansa').color.clone(), (x, z) => grassAt(x, z)), 'hill')); // 2D 換成 PixelHill
    const pave = (poly: Point[], y: number, mat: THREE.Material) => {
      if (poly.length < 3) return;
      const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z)))).rotateX(-Math.PI / 2), mat);
      m.position.y = y + 0.005;
      m.receiveShadow = true;
      g.add(m);
    };
    for (const z of s.plazas) {
      const mat = groundMat(z.kind);
      if (!z.y) feather(z.area, (mat as THREE.MeshLambertMaterial).color, -0.008); // 草地 −0.02 與地墊 +0.005 中間
      if (!z.y || !s.hill) pave(z.area, z.y, mat);
      const campusStart = g.children.length;
      drawCampus(g, z, night, (hex, kind, variant) => this.tone(hex, kind, variant)); // 進園道路的裝飾（S50，各聖地自己畫）
      if (z.kind !== 'shrine') for (const o of g.children.slice(campusStart)) if (!o.userData.pixelTree) markScenery(o, 'campus');
      const ground = SITE_GROUND[z.kind];
      if (ground === 'forest' || ground === 'bamboo') g.add(this.plants(s, z, ground, night));
    }
    for (const road of s.roads) {
      // 山坡上的路緣照山坡高度（路面跟著坡面斜，上坡那側才不會埋進山裡）
      const ey = (c: Point, y: number) => (s.hill && slopeY(s.hill, c) > 0 ? slopeY(s.hill, c) : y) + 0.02;
      // 從平地爬上山坡的那段（一頭坡高 0、一頭 > 0）切成 0.25 一點：只有兩頭的話中間直線內插，比坡面浮高約 0.08，車輪陷進路面
      const band = road.pts.flatMap((p, k) => {
        const q = road.pts[k + 1];
        if (!q || !s.hill || (slopeY(s.hill, p) > 0) === (slopeY(s.hill, q) > 0)) return [p];
        const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.25);
        return Array.from({ length: n }, (_, i) => ({ x: p.x + ((q.x - p.x) * i) / n, z: p.z + ((q.z - p.z) * i) / n, y: p.y + ((q.y - p.y) * i) / n }));
      });
      const before = g.children.length;
      paintSubRoad(g, road, { ey, band, others: s.roads }); // 柏油、邊線、虛線、護欄（subRoadModel.ts，八卦山山路共用）
      // 山寺的山路：2D 畫在 PixelHill 的像素地形上，3D 那份不畫
      if (s.hill && road.pts.some((p) => slopeY(s.hill!, p) > 0)) for (const c of g.children.slice(before)) markPixelGround(c, 'hill');
      for (const c of g.children.slice(before)) markScenery(c, 'roads');
    }
    const trackStart = g.children.length;
    for (const t of s.tracks) drawTrack(g, t, night, (hex, kind, variant) => this.tone(hex, kind, variant));
    for (const o of g.children.slice(trackStart)) markScenery(o, 'tracks'); // 賽道的土堤、拱門、終點線（S88）
    this.landmarks.clear();
    const landmark = (key: string, obj: THREE.Object3D, y: number) => {
      obj.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(obj);
      const box = { minX: bb.min.x, maxX: bb.max.x, minZ: bb.min.z, maxZ: bb.max.z };
      this.landmarks.set(key, { obj, x: (box.minX + box.maxX) / 2, y, z: (box.minZ + box.maxZ) / 2, r: Math.max(box.maxX - box.minX, box.maxZ - box.minZ) / 2, box, top: bb.max.y - y });
    };
    // 軍事基地（S128）：停著的載具與衛兵由 drawArmy 畫；瞭望塔、建築怪獸拆得倒
    const baseStart = g.children.length;
    if (s.base) for (const p of drawBase(g, s.base, night)) landmark(p.key, p.obj, 0);
    for (const o of g.children.slice(baseStart)) markScenery(o, 'base');
    // 好市多大賣場（S160）：倉儲賣場、PS5 與《GTA 6》限量棧板、收銀結帳台與防盜感應門
    if (s.costco) {
      this.costcoState ??= createCostcoState(s.costco);
      this.costcoView = makeCostcoView(s.costco);
      g.add(this.costcoView.root);
      landmark('costco', this.costcoView.root, 0);
    }
    // 高級實驗室（S193）：門口按 E 開實驗室課程；玻璃與燈條照夜色發光
    if (s.lab) {
      const v = makeLab();
      v.root.position.set(s.lab.center.x, 0, s.lab.center.z);
      v.root.rotation.y = s.lab.rotY;
      g.add(v.root);
      this.nightFx.push(v.night);
      v.night(this.nightShown);
      landmark('lab', v.root, 0);
    }
    // 軍港（S140）：模型非同步載入，載好要重算一次陰影；探照燈登記進 nightFx
    const port = this.port;
    if (port) this.portView = drawPort(g, port, (fx) => { this.nightFx.push(fx); fx(this.nightShown); }, () => { this.shadowDirty = true; });
    for (const z of s.plazas) {
      const plaza = new THREE.Mesh(new THREE.BoxGeometry(PLAZA, 0.1, PLAZA), lambert(this.tone(night ? '#5f5a52' : '#d4cdbd', 'ground')));
      plaza.position.set(z.center.x, z.y - 0.04, z.center.z);
      plaza.receiveShadow = true;
      g.add(z.kind === 'shrine' ? markShrine(plaza) : markPixelGround(plaza, z.y ? 'hill' : 'plaza')); // 2D 換成像素地磚（平地）或山上的石板（PixelHill）
      const lw = z.lot.maxX - z.lot.minX;
      const ld = z.lot.maxZ - z.lot.minZ;
      const lot = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.02, ld), lambert(KR.asphalt));
      lot.position.set((z.lot.minX + z.lot.maxX) / 2, z.y + 0.02, (z.lot.minZ + z.lot.maxZ) / 2);
      lot.receiveShadow = true;
      g.add(z.y ? markPixelGround(lot, 'hill') : lot);
      const alongX = lw > ld;
      for (let i = 0; i <= z.slots.length; i++) {
        const k = i / z.slots.length - 0.5;
        const line = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.05 : lw * 0.8, 0.01, alongX ? ld * 0.8 : 0.05), lambert('#e8e4da'));
        line.position.set(lot.position.x + (alongX ? k * lw : 0), z.y + 0.035, lot.position.z + (alongX ? 0 : k * ld));
        g.add(z.y ? markPixelGround(line, 'hill') : line);
      }
      const c = siteCenter(z);
      const site = new THREE.Group();
      if (z.kind === 'mazu') {
        const m = makeMazu(MAX_LAMPS);
        this.mazu = m;
        lightLamps(m.lamps, this.lampsLit);
        site.add(m.root);
        this.drawIncense();
      }
      else if (z.kind === 'sansa') site.add(makeSansa());
      else if (z.kind === 'church') {
        const m = makeChurch(MAX_CANDLES);
        this.church = m;
        lightCandles(m, this.candlesLit);
        site.add(m.root);
      }
      else if (z.kind === 'shrine') {
        this.shrine = makeShrine(this.emaHung);
        site.add(this.shrine.root);
      } else if (z.kind === 'pyramid') {
        this.pyramid = makePyramid();
        site.add(this.pyramid.root);
      } else {
        const { w, d } = SITE_SIZE[z.kind];
        const ph = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d), lambert('#bfb39a'));
        ph.position.y = 1;
        site.add(ph);
      }
      addRiteMats(site, z.kind);
      site.position.set(c.x, z.y, c.z);
      site.rotation.y = z.rotY;
      landmark(`site:${z.kind}`, site, z.y); // 怪獸拆得倒
      // 聖地頭上的名牌拿掉了（2026-11-04 使用者要求）
      g.add(z.kind === 'shrine' ? markShrine(site) : markSite(site, z.kind)); // 2D 有像素版本（神社 ShrinePixel、其他四座 SitePixel）
    }
    this.scene.add(g);
    if (this.leisure) {
      this.leisureModel = new LeisureModel(this.leisure, (x, z) => grassAt(x, z));
      this.leisureModel.setCount(this.gossipCount);
      g.add(this.leisureModel.root);
      this.placeLeisurePeople();
      this.gondola = gondolaFor(this.leisure, s.roads);
      this.gondolaModel = new GondolaModel(this.gondola, this.gondolaKit);
      g.add(markScenery(this.gondolaModel.root, 'gondola'));
      // 景觀咖啡廳（S133）與纜車山頂站走過去的步道：柱子照山的地形（不是咖啡廳地板）
      const L = this.leisure;
      const terrain = (x: number, z: number) => mountainSurface(L.hill, { x, z }) ?? 0;
      drawCafe(g, L.cafe, terrain, night);
      const top = this.gondola.stops.reduce((a, b) => (Math.hypot(b.x - L.hill.summit.x, b.z - L.hill.summit.z) < Math.hypot(a.x - L.hill.summit.x, a.z - L.hill.summit.z) ? b : a));
      drawCafePath(g, cafePath(L.cafe, L.hill.summit, top.exit, L.hill.summitSlots), terrain, night);
    }
    this.suburbGroup = g;
    this.shadowDirty = true;
    this.placeNpcs();
    this.placeStrollers();
    this.placeCostcoShoppers();
    // 城市重建可能移動園區；保留打掃進度，但把髒東西重放在新廣場。
    for (const [kind] of this.cleanings) {
      const plaza = s.plazas.find((p) => p.kind === kind);
      if (plaza) this.makeDirt(kind, dirtSpots(plaza), plaza.y);
      else this.cleanings.delete(kind);
    }
  }

  // 溫泉大姐與吃瓜群眾（S122）：居民模板、西瓜、景點模型都在了才放（各自載好時都呼叫一次）
  private placeLeisurePeople() {
    // 大姐用 female-c（灰髮、Q 版短髮盤起）
    this.leisureModel?.attachPeople(this.resKit, this.melon, AVATARS.indexOf('female-e')); // 溫泉大姐：黑髮（2026-11-12 從 female-c 換）
  }

  // 自行車道上散步的人（S159）：角色模板與車道都有才放（兩個任一個先好都會呼叫）
  private placeStrollers() {
    const w = PLAY ? this.suburbs?.bikeway : null;
    const b = this.suburbs?.beach;
    if (this.strollers || !w || !b || !this.resKit) return;
    this.strollers = new StrollerView(w, b, this.resKit);
    this.scene.add(this.strollers.root);
  }

  private placeNpcs() {
    if (!this.suburbGroup || !this.suburbs || !this.resKit || this.npcs.size) return;
    // 底用哪個角色（AVATARS 的索引）：頭部不換色，挑髮型合適的——僧人 male-b 本來就光頭、神父 male-d 穿黑西裝、巫女 female-e 黑髮白衣（使用者截圖後換）
    const models: Record<SiteKind, number> = { mazu: 0, sansa: 1, church: 3, shrine: 10, pyramid: 5 };
    for (const plaza of this.suburbs.plazas) {
      const kit = this.resKit[models[plaza.kind]]!;
      const root = cloneSkinned(kit.scene);
      root.scale.setScalar(kit.scale);
      dressNpc(root, plaza.kind);
      const at = npcPlacement(plaza);
      root.position.set(at.x, at.y, at.z);
      root.rotation.y = at.heading;
      const mixer = new THREE.AnimationMixer(root);
      mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, 'idle')!).play();
      const el = document.createElement('div');
      el.className = 'city-bubble-anchor';
      const bubble = document.createElement('div');
      bubble.className = 'city-bubble';
      bubble.hidden = true;
      // 表情（S50-7）：固定在頭上、跟對話泡泡分開，講話時也看得到
      const mood = document.createElement('div');
      mood.className = 'city-npc-mood';
      mood.hidden = true;
      // NPC 頭上的名牌拿掉了（2026-11-04 使用者要求；S50 起原本一直顯示是誰）
      el.append(bubble, mood);
      const tag = new CSS2DObject(el);
      tag.position.set(at.x, at.y + AVATAR_HEIGHT + PEER_TAG_GAP, at.z);
      // 打掃用具（S50-7）：靠在 NPC 右手邊的掃帚，有髒東西、還沒領走時才看得到
      const broom = makeBroom();
      broom.scale.setScalar(BROOM_SHOW);
      broom.rotation.order = 'YXZ';
      broom.visible = false;
      this.suburbGroup.add(root, tag, broom);
      const npc = { root, mixer, bubble, mood, tag, broom, x: at.x, z: at.z, heading: at.heading, lastGreeting: -Infinity, turn: 0 };
      this.placeNpc(npc);
      this.npcs.set(plaza.kind, npc);
    }
  }

  /** 在好市多賣場內放置 10 位逛街與排隊結帳民眾 NPC + 5 位站收銀櫃檯的收銀員 NPC + 1 位熟食部店員 NPC（S160，頭上不掛對話框）。 */
  private placeCostcoShoppers() {
    const costco = this.suburbs?.costco;
    if (!this.suburbGroup || !costco || !this.costcoState) return;
    // 若先前先用簡易方塊建立過、現在 resKit 載好了，就替換成 3D 骨架角色
    if (this.costcoShoppers.size > 0) {
      const hasMixer = [...this.costcoShoppers.values()].some((v) => !!v.mixer);
      if (hasMixer || !this.resKit) return;
      for (const v of this.costcoShoppers.values()) {
        this.suburbGroup.remove(v.root);
      }
      for (const st of this.costcoStaff) {
        this.suburbGroup.remove(st.root);
      }
      this.costcoShoppers.clear();
      this.costcoStaff = [];
    }

    // 1. 當 resKit 角色載入完成後，用會呼吸待機的 3D 骨架角色取代收銀台與熟食部的內建靜態店員（未載入前由 makeCostcoView 的 builtInStaff 顯示）
    if (this.resKit) {
      for (const m of this.costcoView?.builtInStaff ?? []) m.visible = false;
      const staffSpots = [...costco.checkout.cashiers, costco.foodStaff];
      const staffAvatars = [1, 4, 9, 12, 15, 5];
      staffSpots.forEach((sp, idx) => {
        const root = new THREE.Group();
        root.position.set(sp.x, 0, sp.z);
        root.rotation.y = sp.heading;
        const kit = this.resKit![staffAvatars[idx % staffAvatars.length]! % this.resKit!.length]!;
        const model = cloneSkinned(kit.scene);
        model.scale.setScalar(kit.scale);
        root.add(model);
        const mixer = new THREE.AnimationMixer(model);
        const idleClip = THREE.AnimationClip.findByName(kit.clips, 'idle') ?? THREE.AnimationClip.findByName(kit.clips, 'walk');
        if (idleClip) mixer.clipAction(idleClip).play();
        // 好市多收銀員紅背心與名牌識別（配合人物 0.48 比例）
        const vest = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.15, 0.12),
          new THREE.MeshLambertMaterial({ color: '#e31837' })
        );
        vest.position.set(0, 0.25, 0);
        const badge = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, 0.028, 0.015),
          new THREE.MeshBasicMaterial({ color: '#f8fafc' })
        );
        badge.position.set(0.045, 0.29, 0.062);
        root.add(vest, badge);
        this.suburbGroup!.add(root);
        this.costcoStaff.push({ root, mixer });
      });
    }

    // 2. 放置 10 位逛貨架與排隊結帳的顧客 NPC
    const avatarIndices = [2, 6, 8, 11, 14, 3, 7, 10, 13, 0];
    for (const [idx, s] of this.costcoState.shoppers.entries()) {
      const root = new THREE.Group();
      root.position.set(s.x, 0, s.z);
      root.rotation.y = s.heading;
      let mixer: THREE.AnimationMixer | undefined;
      let idleAct: THREE.AnimationAction | undefined;
      let walkAct: THREE.AnimationAction | undefined;
      if (this.resKit) {
        const kit = this.resKit[avatarIndices[idx % avatarIndices.length]! % this.resKit.length]!;
        const model = cloneSkinned(kit.scene);
        model.scale.setScalar(kit.scale);
        root.add(model);
        mixer = new THREE.AnimationMixer(model);
        const walkClip = THREE.AnimationClip.findByName(kit.clips, 'walk') ?? THREE.AnimationClip.findByName(kit.clips, 'sprint');
        const idleClip = THREE.AnimationClip.findByName(kit.clips, 'idle') ?? walkClip;
        walkAct = walkClip ? mixer.clipAction(walkClip) : undefined;
        idleAct = idleClip ? mixer.clipAction(idleClip) : undefined;
        walkAct?.play();
      } else {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.46, 0.16),
          new THREE.MeshLambertMaterial({ color: idx % 2 === 0 ? '#2563eb' : '#d97706' })
        );
        body.position.y = 0.23;
        root.add(body);
      }
      const ps5 = makeLootBox('ps5');
      ps5.scale.setScalar(0.8);
      ps5.position.set(0, 0.26, 0.16);
      ps5.visible = s.carrying === 'ps5';
      const gta6 = makeLootBox('gta6');
      gta6.scale.setScalar(0.8);
      gta6.position.set(0, 0.26, 0.16);
      gta6.visible = s.carrying === 'gta6';
      root.add(ps5, gta6);

      this.suburbGroup.add(root);
      this.costcoShoppers.set(s.id, { root, mixer, idleAct, walkAct, moving: true, ps5, gta6 });
    }
  }

  /** 每格更新好市多棧板庫存、收銀員與顧客 NPC、以及玩家手抱戰利品模型（S160）。 */
  private updateCostco(dt: number) {
    const now = performance.now();
    const ease = (cur: number, until: number) => cur + ((now < until ? 1 : 0) - cur) * Math.min(1, dt * 7);
    this.homeDoorT = ease(this.homeDoorT, this.homeDoorUntil);
    this.costcoDoorT = ease(this.costcoDoorT, this.costcoDoorUntil);
    if (this.paused) this.homeUiPaused = true;
    else if (this.homeUiPaused) {
      this.homeUiPaused = false;
      this.homePcOn = false;
    }
    this.homeView?.setDoor(this.homeDoorT);
    // 住家外觀（Kenney 住宅）：鏡頭在小屋裡畫原本的牆、在外面畫 Kenney 模型（第三人稱鏡頭可能在牆外，照鏡頭判斷）
    if (this.home) {
      const home = this.home;
      let occupied = this.mode === 'walk' && this.dead === null && nearGarageGate(home, { x: this.eye.x, z: this.eye.z, y: this.feet(), radius: this.driving ? 0.8 : PLAYER_RADIUS });
      if (!occupied) for (const p of this.peers.values()) {
        if ((p.state.mode === 'walk' || p.state.mode === 'drive' || p.state.mode === 'carride') && nearGarageGate(home, { x: p.shown.x, z: p.shown.z, y: p.state.level ?? 0, radius: p.state.mode === 'drive' ? 0.8 : PLAYER_RADIUS })) { occupied = true; break; }
      }
      // 停在門洞的車也會擋住感應器，避免人下車後門穿過車身。
      if (!occupied && this.traffic) occupied = this.traffic.state.cars.some(car => car.free && nearGarageGate(home, { ...car.free, y: this.carLevelOf(car), radius: 0.8 }));
      this.homeGarage = stepGarage(this.homeGarage, occupied, dt);
      this.homeView?.setGarage(this.homeGarage.open);
      const c = this.camera.position;
      const b = this.home.box;
      const g = this.home.garage;
      const inBoxXZ = (q: { minX: number; maxX: number; minZ: number; maxZ: number }) => c.x > q.minX && c.x < q.maxX && c.z > q.minZ && c.z < q.maxZ;
      // 人在屋裡（含車庫）就一定畫屋內，不只看鏡頭（第三人稱鏡頭被牆擠到外框外時，屋裡會整個變空、只剩草地，2026-11-20 使用者截圖）
      this.homeView?.setInside(((inBoxXZ(b) || inBoxXZ(g)) && c.y < HOME_H + 0.3) || (this.mode === 'walk' && this.inHome() && this.feet() < HOME_H));
      // 後院空躺椅上的貓（2026-11-20 使用者）：照時間挑一張，有人躺（自己或別人）就不放那張
      const others: { x: number; z: number }[] = [...this.peers.values()].filter((q) => q.state.rite?.kind === 'lie').map((q) => q.shown);
      if (this.lying()) others.push(this.eye);
      const taken = HOME_LOUNGERS.map((l, i) => (others.some((o) => Math.hypot(o.x - this.home!.center.x - l.x, o.z - this.home!.center.z - l.z) < 0.2) ? i : -1)).filter((i) => i >= 0);
      const catAt = homeCatLounger(Date.now(), taken, others.length > 0);
      this.homeView?.setCat(catAt, homeCatPattern(Date.now()));
    }
    this.homeView?.setTv(this.homeTvChannel, now / 1000, this.homePs5);
    this.homeView?.setComputer(this.homePcOn);
    if (this.homeUseState.toaster === 'toasting' && now >= this.homeToastReadyAt) this.updateHomeUse({ toaster: 'ready' });
    if (this.homeUseState.toiletFlush && now >= this.homeFlushUntil) this.updateHomeUse({ toiletFlush: false });
    if (this.homeUseState.stove && this.homeUseState.food === 'raw' && this.homeCookedAt && now >= this.homeCookedAt) {
      this.homeCookedAt += 5000;
      this.homeCookRemaining = Math.max(0, this.homeCookedAt - now);
      this.updateHomeUse({ food: 'cooked' });
    }
    if (this.homeUseState.stove && this.homeUseState.food === 'cooked' && this.homeCookedAt && now >= this.homeCookedAt) {
      this.homeCookedAt = 0;
      this.homeCookRemaining = 0;
      this.updateHomeUse({ food: 'burnt' });
    }
    const cookingPosition = this.homeCookingPosition();
    const cooking = this.homeCooking;
    if (cooking.active) {
      if (!this.cookingRemote) {
        cooking.game.tick(dt);
        if (cooking.game.phase === 'finished') cooking.active = false;
      }
      const station = cookingPosition && cooking.station(cookingPosition);
      if (station && this.keys.has('Space')) {
        if (this.cookingRemote) this.cookingRemote('Space', dt);
        else cooking.hold(station.id, dt);
      }
    }
    cooking.facing = this.avatar?.root.rotation.y ?? null; // v2.18 stationFocus：工作站照距離加面向挑
    const game = cooking.game;
    const audible = !!cookingPosition && cooking.active && game.phase === 'playing';
    this.cookingAudio.setCookingActive(audible && !!game.pan && game.pan.stage !== 'burnt');
    this.cookingAudio.setWashingActive(audible && game.washing && this.keys.has('Space') && cooking.station(cookingPosition!)?.id === 'sink');
    // v2.18 feedback 照搬：每則新訊息（messageSerial）依內容出聲——失敗 error、放入水槽 wash、洗好 wash-complete、接住 catch、
    // 出餐 order-complete、組裝完成 assemble、加入餐盤 plate-clink、切好 complete、熟了 cooked、拿 pickup、其他 place（投擲、落地不出聲）
    if (audible && game.messageSerial !== this.cookingAudioSerial) {
      this.cookingAudioSerial = game.messageSerial;
      const m = game.lastMessage;
      if (!game.lastOk) this.cookingAudio.play('error');
      else if (m.includes('髒盤已放入水槽')) this.cookingAudio.play('wash', 0.12);
      else if (m.includes('洗乾淨了')) this.cookingAudio.play('wash-complete');
      else if (m.includes('接住')) this.cookingAudio.play('catch');
      else if (!m.includes('投擲') && !m.includes('投進') && !m.includes('落地')) {
        const sound = m.includes('出餐') || m.includes('上桌') ? 'order-complete' : m.includes('完成！按 E 端起') ? 'assemble' : m.includes('加入餐盤') ? 'plate-clink'
          : m.includes('切好') ? 'complete' : m.includes('熟了') ? 'cooked' : m.includes('拿') || m.includes('取得') ? 'pickup' : 'place';
        this.cookingAudio.play(sound, sound === 'plate-clink' ? 0.14 : sound === 'cooked' ? -0.45 : 0);
      }
    }
    // 切菜每 1/4 進度一聲刀（v2.18 chop）；煎鍋快熟、快焦警告、焦了（lastPanAlert）
    const chopStep = Math.floor(game.chopping * 4);
    if (audible && chopStep > this.cookingChopStep) this.cookingAudio.play('chop', -0.1);
    this.cookingChopStep = chopStep;
    const pan = game.pan;
    const panAlert = !pan ? '' : pan.stage === 'burnt' ? 'burnt' : pan.stage === 'cooked' && game.frying >= ingredients[pan.kind].seconds + game.burnGraceSeconds * 0.72 ? 'burn-soon'
      : pan.stage === 'cooked' ? 'ready' : game.frying >= ingredients[pan.kind].seconds * 0.8 ? 'soon' : '';
    if (audible && panAlert !== this.cookingPanAlert) {
      if (panAlert === 'soon' || panAlert === 'burn-soon') this.cookingAudio.play('warning');
      if (panAlert === 'burnt') this.cookingAudio.play('burnt');
    }
    this.cookingPanAlert = panAlert;
    this.homeView?.updateCooking(cookingPosition, cooking, now / 1000);
    this.homeView?.setPoolDoor(this.homePoolDoorOpen);
    this.homeView?.setHomeUse(cooking.active ? {
      ...this.homeUseState,
      kitchenTap: this.homeUseState.kitchenTap || game.washing,
      stove: !!game.pan && game.pan.stage !== 'burnt',
      food: null
    } : this.homeUseState);
    this.homeView?.updateTime(now / 1000);
    const c = this.suburbs?.costco;
    const st = this.costcoState;
    // PS5 搶購賽期間（S180，2026-11-23 使用者）：一般顧客、店員都藏起來、顧客不走動，不干擾比賽
    const racing = this.rushActive();
    for (const staff of this.costcoStaff) staff.root.visible = !racing;
    for (const v of this.costcoShoppers.values()) v.root.visible = !racing;
    if (c && st) {
      if (!racing) stepCostco(st, c, dt);
      this.costcoView?.update(st, now / 1000, this.costcoDoorT);
      const lift = this.costcoLift;
      const liftY = lift
        ? lift.y0 + (lift.y1 - lift.y0) * Math.min(1, (now - lift.t0) / lift.dur)
        : this.feet() > COSTCO_WALL_H - 0.8 ? COSTCO_WALL_H : 0;
      this.costcoView?.setLift(liftY);
      for (const staff of this.costcoStaff) {
        staff.mixer?.update(this.animDt(staff, staff.root.position, dt));
      }
      for (const s of st.shoppers) {
        const view = this.costcoShoppers.get(s.id);
        if (!view) continue;
        const moved = Math.hypot(s.x - view.root.position.x, s.z - view.root.position.z) > 0.002;
        view.root.position.set(s.x, 0, s.z);
        view.root.rotation.y = s.heading;
        view.ps5.visible = s.carrying === 'ps5';
        view.gta6.visible = s.carrying === 'gta6';
        if (view.idleAct && view.walkAct && moved !== view.moving) {
          view.moving = moved;
          if (moved) {
            view.idleAct.stop();
            view.walkAct.reset().play();
          } else {
            view.walkAct.stop();
            view.idleAct.reset().play();
          }
        }
        view.mixer?.update(dt);
      }
    }
    this.updatePlayerLootMesh();
  }

  // ---- PS5 開賣搶購賽（S180，規則見 ps5Rush.ts）：車流主機跑 NPC 與道具，自己的身體自己算（擺錘、掃桿、搶 PS5），撞倒照主機排的 knocks ----
  private get rushMe() {
    return this.connId ?? RUSH_SOLO;
  }

  /** 開發用（?rush=秒）：下一場在幾秒後開跑。 */
  setRushTest(seconds: number) {
    this.setRushAt(Date.now() / 1000 + seconds);
  }

  /** 下一場改在電腦時間 at（秒）開跑，之後照樣每 RUSH_EVERY 一場（開賣鈴：按的人送給大家）。 */
  setRushAt(at: number) {
    this.rushOffset = Math.round(((at % RUSH_EVERY) + RUSH_EVERY) % RUSH_EVERY); // 整數：場次編號要是整數，parseRush 才收
  }

  private nearRushBell() {
    const c = this.rushStore;
    if (!c || !this.inRush()) return false;
    const l = costcoLocal(c, this.eye);
    return Math.hypot(l.u - BELL.u, l.s - BELL.s) < BELL.r;
  }

  /** 按開賣鈴：沒在比的時候，BELL_DELAY 秒後開搶，發 rushBell 給 CityView 送給大家。 */
  private ringRushBell(): boolean {
    if (!this.rush || rushPhase(this.rushNow().t, this.rush.wonAt) !== 'idle') return true;
    const at = Math.round(Date.now() / 1000 + BELL_DELAY);
    this.setRushAt(at);
    this.events.rushBell?.(at);
    return true;
  }

  private rushNow() {
    return rushClock(Date.now() / 1000, this.rushOffset);
  }

  /** 自己在賣場一樓裡走路（比賽只算賣場裡的人）。 */
  private inRush(): boolean {
    const c = this.rushStore;
    return !!c && this.mode === 'walk' && !this.driving && !this.inVehicle && this.dead === null && !this.tower && inCostcoBuilding(c, this.eye) && this.feet() < COSTCO_WALL_H - 0.8;
  }

  private updateRush(dt: number) {
    const c = PLAY ? (this.suburbs?.costco ?? null) : null;
    if (c !== this.rushStore) {
      this.rushView?.dispose();
      this.rushView = null;
      this.rushStore = c;
      this.rushLocalBoxes = c ? rushBoxes(c) : [];
    }
    if (!c) {
      this.rush = null;
      return this.emitRush(null);
    }
    const { id, t } = this.rushNow();
    if (this.rush?.id !== id) {
      this.rush = createRush(id);
      this.rushKnockSeen = 0;
      this.rushLastT = t;
      this.rushSimT = 0;
      this.rushFinal = null;
    }
    const st = this.rush;
    const phase = rushPhase(t, st.wonAt);
    const near = this.mode === 'walk' && inCostcoBuilding(c, this.eye, -8); // 只有在賣場附近（外擴 8）才畫（全城到處畫 600 個 instance 太浪費）
    if (this.rushView && !this.rushView.baked && this.resKit) { // 角色載好了：方塊人換成真的角色
      this.rushView.dispose();
      this.rushView = null;
    }
    if (near && !this.rushView) {
      this.rushView = new RushView(c, st.npcs.length, this.resKit);
      this.scene.add(this.rushView.root);
    }
    const inside = this.inRush();
    const me = this.rushMe;
    // 開跑那一刻在賣場裡、卻不在起跑區的人帶回起跑區（不然從側邊走道先跑到前面）
    if (this.rushLastT < 0 && t >= 0 && t < 1 && inside) { // t < 1：分頁從背景切回來時不算
      const l = costcoLocal(c, this.eye);
      if (l.s > PEN.s1 || l.u < PEN.u0 || l.u > PEN.u1) this.rushToPen();
    }
    this.rushLastT = t;
    const holding = this.rushHolding();
    if (holding !== this.rushWasHolding) { // 剛拿到 PS5：換步槍（生存模式）
      this.rushWasHolding = holding;
      if (holding) {
        this.stopAiming();
        this.reloading = null;
        this.ammo.rifle = MAG.rifle;
        this.weapon = 'rifle';
        this.emitWeapon();
      }
    }
    if (this.rushFists() && !this.rushWeaponOk(this.weapon)) { // 比賽中只能用拳頭（2026-11-23 使用者）
      this.stopAiming();
      this.reloading = null;
      this.weapon = 'punch';
      this.emitWeapon();
    }
    if (!this.trafficHost) this.rushWasHost = false;
    if (phase === 'run' || phase === 'done') {
      if (this.trafficHost) {
        const players: RushPlayer[] = [];
        if (inside) players.push({ id: me, ...costcoLocal(c, this.eye), down: !!this.tumble });
        for (const [cid, p] of this.rushPeers(c)) players.push({ id: cid, ...costcoLocal(c, p.shown), down: p.state.pose === 'fall' || p.state.pose === 'die' });
        if (!this.rushWasHost) st.knockSeq += 1000; // 剛接手主機：序號往前跳，別人才不會把新的撞倒當成看過
        this.rushWasHost = true;
        this.rushLive = players.length > 0;
        // 賣場裡沒人就不跑、不送（比賽只算賣場裡的人；NPC 停在原地等人進來）
        if (!this.rushLive) this.rushSimT = t;
        // 照真實時間分小步跑（主機卡的時候 dt 被夾在 0.1，NPC 會變慢動作、跟每個人照電腦時間算的擺錘對不上）
        let at = Math.max(this.rushSimT, Math.max(0, t - 0.5));
        while (t - at > 1e-3) {
          const h = Math.min(0.1, t - at);
          stepRush(st, at, h, this.rushLocalBoxes, players);
          at += h;
        }
        this.rushSimT = at;
        for (const k of st.knocks) if (k.to === me && k.n > this.rushKnockSeen) {
          this.rushKnockSeen = k.n;
          if (inside) this.rushKnock(k.c);
        }
      }
      if (inside && phase === 'run' && !this.paused) {
        const l = costcoLocal(c, this.eye);
        if (!this.tumble && st.holder !== me) { // 拿著 PS5 的人不會被擺錘旋轉桿傳回去（扣血由主機算 NPC 的；自己的這種就算了）
          const hit = obstacleHit(t, l.u, l.s, stagePendulums(st, t)); // 第二階段沒有擺錘
          if (hit) this.rushKnock(hit.c); // 被擺錘、旋轉桿打到也傳回起點
        }
        if (st.winner === null && st.holder === null && Math.hypot(l.u - GOAL.u, l.s - GOAL.s) < GRAB_R && performance.now() - this.rushGrabSent > 500) {
          this.rushGrabSent = performance.now();
          this.rushAct({ k: 'grab', ...l });
        }
      }
    }
    const holdPlayers = [...(inside ? [{ id: me, ...costcoLocal(c, this.eye) }] : []), ...[...this.peers].map(([id, p]) => ({ id, ...costcoLocal(c, p.shown) }))];
    this.rushView?.update(st, near ? phase : 'idle', t, dt, performance.now() / 1000, holderAt(st, holdPlayers));
    if (!inside || phase === 'idle') return this.emitRush(null);
    const others = this.rushPeers(c).filter(([cid]) => cid !== st.winner).map(([, p]) => costcoLocal(c, p.shown)); // 搶到的人另外算第一
    const l = costcoLocal(c, this.eye);
    // 有人搶到後名次停在那一刻（之後走動不再變）
    const r = phase === 'call' ? null : (this.rushFinal ?? rankOf(st, l, others, st.winner === me));
    if (st.winner !== null && !this.rushFinal) this.rushFinal = r;
    const item = st.holders.get(me);
    this.emitRush({
      phase,
      left: Math.max(0, Math.ceil(phase === 'call' ? -t : RUSH_MAX - t)),
      item: item ? ITEM_LABELS[item] : null,
      rank: r?.rank ?? null,
      total: r?.total ?? st.npcs.length + others.length + 1,
      winner: st.winner,
      holder: st.holder,
      holderHp: st.holderHp,
      holdLeft: Math.max(0, Math.ceil(HOLD_TO_WIN - st.holdT)),
      me,
      dist: Math.round(Math.hypot(l.u - GOAL.u, l.s - GOAL.s) * METERS_PER_UNIT)
    });
  }

  /** 在賣場一樓裡走路的別人（站在屋頂停車場、變身怪獸的不算）。 */
  private rushPeers(c: Costco) {
    return [...this.peers].filter(([cid, p]) => cid >= 0 && p.state.mode === 'walk' && !p.kaiju && (p.state.level ?? 0) < COSTCO_WALL_H - 0.8 && inCostcoBuilding(c, p.shown));
  }

  private emitRush(info: RushHud | null) {
    const key = info ? JSON.stringify(info) : '';
    if (key === this.rushHudKey) return;
    this.rushHudKey = key;
    this.events.rush?.(info);
  }

  /** 被打中（擊倒、道具、擺錘旋轉桿）：一律傳回起點（2026-11-23 使用者），發 rushHit 讓畫面跳是被什麼打的。 */
  private rushKnock(cause: KnockCause) {
    if (!this.rushStore || this.dead !== null) return;
    this.rushToPen();
    this.events.rushHit?.(cause); // 畫面跳是被什麼打回來的
  }

  /** 自己拿著 PS5（生存模式）。 */
  private rushHolding(): boolean {
    const st = this.rush;
    return !!st && st.holder === this.rushMe && this.inRush() && rushPhase(this.rushNow().t, st.wonAt) === 'run';
  }

  private rushWeaponOk(w: Weapon): boolean {
    return w === 'punch' || (this.rushHolding() && (w === 'rifle' || w === 'grenade' || w === 'rocket'));
  }

  /** 拿著 PS5 的人開步槍：沿準心最先打到的 NPC 送給主機（傳回起點）。 */
  private rushZapRay(origin: THREE.Vector3, dir: THREE.Vector3, range: number) {
    const st = this.rush;
    const c = this.rushStore;
    if (!st || !c || !this.rushHolding()) return;
    const people = st.npcs.map((n, id) => ({ id, ...rushWorld(c, n.u, n.s), y: 0 })).filter((p) => st.npcs[p.id]!.st !== 1);
    const id = shotTarget(origin, dir, people, range, range);
    if (id !== null) this.rushAct({ k: 'zap', npc: id });
  }

  /** 拿著 PS5 的人的手榴彈、火箭炸到的 NPC。 */
  private rushZapBlast(at: THREE.Vector3) {
    const st = this.rush;
    const c = this.rushStore;
    if (!st || !c || !this.rushHolding()) return;
    st.npcs.forEach((n, id) => {
      const w = rushWorld(c, n.u, n.s);
      if (n.st !== 1 && Math.hypot(w.x - at.x, w.z - at.z) < BLAST_RADIUS) this.rushAct({ k: 'zap', npc: id });
    });
  }

  /** 被拿著 PS5 的人用步槍、手榴彈、火箭打到：不扣血，傳回起點（回 true 表示處理掉了）。 */
  private rushGunHit(from: number, w: Weapon): boolean {
    const st = this.rush;
    if (!st || !this.inRush() || st.holder !== from || from === this.rushMe || rushPhase(this.rushNow().t, st.wonAt) !== 'run') return false;
    if (w !== 'rifle' && w !== 'grenade' && w !== 'rocket') return false;
    this.rushKnock(w);
    return true;
  }

  /** 搶購賽第二階段（有人拿著 PS5）、在賣場裡：from 跟自己都不是持有者就是盟友（2026-11-24 使用者）。 */
  private rushAlly(from: number): boolean {
    const st = this.rush;
    return !!st && this.inRush() && rushPhase(this.rushNow().t, st.wonAt) === 'run' && allied(st, from, this.rushMe);
  }

  /** 這一場在集合、比賽或結果中（不論自己在不在賣場）。 */
  private rushActive(): boolean {
    return !!this.rush && rushPhase(this.rushNow().t, this.rush.wonAt) !== 'idle';
  }

  /** 在賣場裡、集合或比賽中：只能用拳頭。 */
  private rushFists(): boolean {
    const st = this.rush;
    if (!st || !this.inRush()) return false;
    const ph = rushPhase(this.rushNow().t, st.wonAt);
    return ph === 'call' || ph === 'run';
  }

  /** 瞬移到起跑區（開跑時不在起跑區、被退貨單送回來）。 */
  private rushToPen() {
    const c = this.rushStore;
    if (!c) return;
    const p = penSpot(Math.random);
    const w = rushWorld(c, p.u, p.s);
    this.eye.x = w.x;
    this.eye.z = w.z;
    this.tumble = null;
  }

  private rushAct(ev: RushEvent) {
    if (this.trafficHost) this.applyRushEvent(this.rushMe, ev);
    else this.rushEvents.push(ev);
  }

  private applyRushEvent(from: number, ev: RushEvent) {
    const st = this.rush;
    const c = this.rushStore;
    if (!st || !c) return;
    const { t } = this.rushNow();
    if (rushPhase(t, st.wonAt) !== 'run') return;
    if (ev.k === 'use') playerUse(st, from, ev.u, ev.s, ev.du, ev.ds);
    else if (ev.k === 'grab') playerGrab(st, from, ev.u, ev.s, t);
    else if (ev.k === 'zap') playerZap(st, from, ev.npc);
    else {
      const at = from === this.rushMe ? this.eye : this.peers.get(from)?.shown;
      if (!at) return;
      const l = costcoLocal(c, at);
      if (ev.k === 'hitHolder') {
        const h = st.holder === null ? null : st.holder === this.rushMe ? this.eye : this.peers.get(st.holder)?.shown;
        if (h && Math.hypot(...((p) => [p.u - l.u, p.s - l.s])(costcoLocal(c, h))) < 1.2) playerHitHolder(st, from, t); // 網路延遲多給一點
        return;
      }
      const n = st.npcs[ev.npc];
      if (n && Math.hypot(l.u - n.u, l.s - n.s) < 1.2) playerShove(st, ev.npc, ev.du, ev.ds, from, t); // 網路延遲多給一點
    }
  }

  /** 比賽中左鍵：手上有道具就用掉（回 true，不出手）；沒有的話順便推倒面前的 NPC（照常出拳）。 */
  private rushAttack(): boolean {
    const st = this.rush;
    const c = this.rushStore;
    if (!st || !c || !this.inRush() || this.tumble || rushPhase(this.rushNow().t, st.wonAt) !== 'run') return false;
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    const h = this.pixelOn ? (this.avatar?.root.rotation.y ?? 0) : Math.atan2(look.x, look.z);
    const dx = Math.sin(h);
    const dz = Math.cos(h);
    const du = dx * c.right.x + dz * c.right.z;
    const ds = dx * c.out.x + dz * c.out.z;
    const l = costcoLocal(c, this.eye);
    const item = st.holders.get(this.rushMe);
    if (item) {
      this.attackAt = performance.now() / 1000;
      if (item === 'dog') this.rushBoostUntil = performance.now() / 1000 + BOOST.seconds;
      this.rushAct({ k: 'use', u: l.u, s: l.s, du, ds });
      st.holders.delete(this.rushMe); // 不是主機的話先藏起來，主機下一包會確認
      return true;
    }
    let best = -1;
    let bd = 0.6;
    st.npcs.forEach((n, i) => {
      if (n.st === 1) return;
      const ou = n.u - l.u;
      const os = n.s - l.s;
      const d = Math.hypot(ou, os);
      if (d < bd && ou * du + os * ds > 0) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0) this.rushAct({ k: 'shove', npc: best, du, ds });
    // 生存模式：拿著 PS5 的是別的玩家，打得到就扣他的血（主機算）
    const who = st.holder;
    const hp = who !== null && who >= 0 && who !== this.rushMe ? this.peers.get(who)?.shown : null;
    if (hp) {
      const hl = costcoLocal(c, hp);
      const ou = hl.u - l.u;
      const os = hl.s - l.s;
      if (Math.hypot(ou, os) < 0.6 && ou * du + os * ds > 0) this.rushAct({ k: 'hitHolder' });
    }
    return false;
  }

  /** 走路速度倍率：擠在 NPC 堆裡會被拖慢、吃了熱狗加速。 */
  private rushSlow(): number {
    const st = this.rush;
    const c = this.rushStore;
    if (!st || !c || !this.inRush()) return 1;
    const boost = performance.now() / 1000 < this.rushBoostUntil ? BOOST.factor : 1;
    if (rushPhase(this.rushNow().t, st.wonAt) !== 'run') return boost;
    const phase = phaseSpeed(st, this.rushMe); // 第二階段：拿著 PS5 −10%、其他人 +10%
    const l = costcoLocal(c, this.eye);
    let n = 0;
    for (const r of st.npcs) if (r.st !== 1 && Math.abs(r.u - l.u) < 0.32 && Math.abs(r.s - l.s) < 0.32) n++;
    return boost * phase * Math.max(0.35, 1 - 0.18 * n);
  }

  /** 比賽期間擋人的：紙箱牆（集合、比賽、結果），集合時再加起跑線封鎖帶。 */
  private rushBlockers(radius: number): Box[] {
    const c = this.rushStore;
    if (!c || !this.rush) return [];
    const { t } = this.rushNow();
    if (rushPhase(t, this.rush.wonAt) === 'idle') return [];
    const local = [...wallBoxes()];
    if (t < 0) local.push({ minX: -LANE_HW, maxX: LANE_HW, minZ: START_S - 0.03, maxZ: START_S + 0.03 });
    return local.map((l) => {
      const a = rushWorld(c, l.minX, l.minZ);
      const b = rushWorld(c, l.maxX, l.maxZ);
      return { minX: Math.min(a.x, b.x) - radius, maxX: Math.max(a.x, b.x) + radius, minZ: Math.min(a.z, b.z) - radius, maxZ: Math.max(a.z, b.z) + radius };
    });
  }

  /** 主機要廣播的比賽狀態（開跑後才送；集合時大家照場次自己建，一樣）。 */
  rushSnapshot() {
    const st = this.rush;
    if (!st || !this.trafficHost) return null;
    const { t } = this.rushNow();
    if (t < 0 || !this.rushLive || rushPhase(t, st.wonAt) === 'idle') return null;
    return packRush(st);
  }

  /** 不是主機時累積的用道具、搶 PS5、推 NPC，交給 CityView 送出。 */
  takeRushEvents() {
    if (!this.rush || !this.rushEvents.length) return null;
    const w = packRushEvents(this.rush.id, this.rushEvents);
    this.rushEvents = [];
    return w;
  }

  /** 不是主機：照主機的比賽狀態整份換掉，打給自己的撞倒照做。 */
  applyRush(data: unknown) {
    if (this.trafficHost || !this.rush || data === undefined) return;
    const w = parseRush(data);
    if (!w || w.i !== this.rush.id) return;
    for (const k of applyRush(this.rush, w, this.rushMe, this.rushKnockSeen)) {
      this.rushKnockSeen = Math.max(this.rushKnockSeen, k.n);
      if (this.inRush()) this.rushKnock(k.c);
    }
  }

  /** 主機收別人的比賽事件。 */
  applyRushEvents(from: number, data: unknown) {
    if (!this.trafficHost || !this.rush || data === undefined) return;
    for (const ev of parseRushEvents(data, this.rush.id)) this.applyRushEvent(from, ev);
  }

  private updatePlayerLootMesh() {
    const show = this.mode === 'walk' && !this.driving && !this.inVehicle && this.dead === null && this.lootBag.unpaid;
    if (!show) {
      if (this.playerLootMesh) this.playerLootMesh.group.visible = false;
      return;
    }
    if (!this.playerLootMesh) {
      const group = new THREE.Group();
      const ps5 = makeLootBox('ps5');
      ps5.scale.setScalar(0.75);
      const gta6 = makeLootBox('gta6');
      gta6.scale.setScalar(0.75);
      gta6.position.set(0.18, 0.04, 0.04);
      group.add(ps5, gta6);
      this.scene.add(group);
      this.playerLootMesh = { group, ps5, gta6 };
    }
    const m = this.playerLootMesh;
    m.group.visible = true;
    m.ps5.visible = this.lootBag.ps5;
    m.gta6.visible = this.lootBag.gta6;
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    const h = this.avatar?.root.rotation.y ?? Math.atan2(look.x, look.z);
    m.group.position.set(this.eye.x + Math.sin(h) * 0.24, this.eye.y - 0.16, this.eye.z + Math.cos(h) * 0.24);
    m.group.rotation.set(0, h, 0);
  }

  private checkZeroDollarWalk(prev: Point, curr: Point) {
    const zero = checkZeroDollarExit(this.suburbs?.costco ?? null, this.costcoState, prev, curr, this.lootBag, this.ownedLoot);
    if (!zero.triggered) return;
    this.lootBag = zero.bag;
    this.ownedLoot = zero.owned;
    this.homeView?.update(this.lootBag, this.ownedLoot);
    this.crime('police');
    this.crime('police');
    this.flashWarshipHud(zero.message);
    this.events.loot?.(this.lootBag, this.ownedLoot, zero.message);
  }

  private costcoOrHomeHint(): CarHint {
    const p = this.homeCookingPosition();
    if (p && !this.homeCooking.active && this.homeCooking.atStart(p)) return 'home-use'; // 料理中提示都在料理 HUD（S186）
    if (this.driving || this.inVehicle || this.flight || this.tower || this.dead !== null) return null;
    const feet = this.feet();
    if (nearHomeDoor(this.home, this.eye, feet)) return 'home-door';
    if (nearCostcoLift(this.suburbs?.costco ?? null, this.eye, feet)) return 'costco-lift';
    if (this.nearRushBell()) return 'rush-bell';
    if (nearCostcoDoor(this.suburbs?.costco ?? null, this.eye)) return 'costco-door';
    if (this.homeUseAt(feet)) return 'home-use';
    if (nearHomeBed(this.home, this.eye, feet)) return 'home-bed';
    if (nearHomeChair(this.home, this.eye, feet)) return 'home-chair';
    if (nearHomeDesk(this.home, this.eye, feet)) return 'home-desk';
    if (nearHomeNotebook(this.home, this.eye, feet)) return 'home-notebook';
    if (nearHomeConsole(this.home, this.eye, feet)) return 'home-console';
    const prompt = this.rushActive() ? null : costcoPromptAt(this.suburbs?.costco ?? null, this.costcoState, this.lootBag, this.ownedLoot, this.eye); // 比賽期間不搶顧客、不結帳（S180）
    if (!prompt) return null;
    if (prompt.kind === 'snatch') return 'costco-snatch';
    if (prompt.kind === 'grab') return prompt.item === 'ps5' ? 'costco-ps5' : 'costco-gta6';
    if (prompt.kind === 'checkout') return 'costco-checkout';
    if (prompt.kind === 'hotdog') return 'costco-hotdog';
    return null;
  }

  /** 取得好市多／電玩小屋目前的動態互動提示文字（S160）。 */
  costcoPromptLabel(): string | null {
    const cookingPosition = this.homeCookingPosition();
    const cookingLabel = cookingPosition && this.homeCooking.label(cookingPosition);
    if (cookingLabel) return cookingLabel;
    const feet = this.feet();
    const homeSide = nearHomeDoor(this.home, this.eye, feet);
    if (homeSide) return homeSide === 'out' ? '住家門口 · 按 E 進門' : '住家門口 · 按 E 出門';
    const lift = nearCostcoLift(this.suburbs?.costco ?? null, this.eye, feet);
    if (lift) return lift === 'down' ? '屋頂電梯 · 按 E 搭進賣場' : '賣場電梯 · 按 E 搭回屋頂';
    const costcoSide = nearCostcoDoor(this.suburbs?.costco ?? null, this.eye);
    if (costcoSide) return costcoSide === 'out' ? '好市多入口 · 按 E 進門' : '好市多入口 · 按 E 出門';
    if (this.nearRushBell()) return this.rush && rushPhase(this.rushNow().t, this.rush.wonAt) !== 'idle' ? '開賣鈴 · 搶購進行中' : `開賣鈴 · 按 E ${BELL_DELAY} 秒後開搶 PS5`;
    const homeUse = this.homeUseAt(feet);
    if (homeUse) return this.homeUseLabel(homeUse);
    if (nearHomeBed(this.home, this.eye, feet)) {
      const lying = this.rite?.kind === 'bed' && !riteOver(this.rite, Date.now() / 1000);
      return lying ? '正躺在床上 · WASD 或 E 起身' : '床 · 按 E 躺下';
    }
    if (nearHomeChair(this.home, this.eye, feet)) {
      const sitting = this.rite?.kind === 'pew' && !riteOver(this.rite, Date.now() / 1000);
      return sitting ? '正坐在電腦前 · 按 E 打開電腦 · WASD 起身' : '椅子 · 按 E 坐下';
    }
    if (nearHomeDesk(this.home, this.eye, feet)) return '書桌 · 按 E 打開電腦';
    if (nearHomeConsole(this.home, this.eye, feet)) {
      const sitting = this.rite?.kind === 'pew' && !riteOver(this.rite, Date.now() / 1000);
      if (sitting) {
        if (this.homePs5) return 'PS5 · 遊戲畫面 · 按 P 關閉 · 按 I 看電視 · WASD 起身';
        const now = this.homeTvChannel >= 0 ? homeTvLabel(this.homeTvChannel) : '';
        return now ? `電視 · ${now} · 按 I 換台 · 按 P 開 PS5 · WASD 起身` : '正坐在沙發上 · 按 I 打開電視 · 按 P 開 PS5 · WASD 起身';
      }
      return '沙發 · 按 E 坐下';
    }
    const prompt = this.rushActive() ? null : costcoPromptAt(this.suburbs?.costco ?? null, this.costcoState, this.lootBag, this.ownedLoot, this.eye); // 比賽期間不搶顧客、不結帳（S180）
    return prompt?.label ?? null;
  }

  /** 關門的住家或好市多：按 E 傳送到門的另一側。離開好市多仍會檢查零元購。 */
  private passDoor(kind: 'home' | 'costco', side: 'in' | 'out'): boolean {
    if (kind === 'costco' && this.rushHolding()) { // 拿著 PS5 不能跑出賣場（S180）
      this.flashWarshipHud('拿著 PS5 不能離開賣場，撐滿 60 秒吧！');
      return true;
    }
    const prev = { x: this.eye.x, z: this.eye.z };
    const c = this.suburbs?.costco ?? null;
    const spot = kind === 'home' && this.home ? homeDoorSpot(this.home, side) : c ? costcoDoorSpot(c, side) : null;
    if (!spot) return false;
    // 進住家（2026-11-19 使用者：要面向客廳、看得到全貌）：面向客廳中間偏電視那側
    const look = kind === 'home'
      ? side === 'in' && this.home ? { x: this.home.center.x + 0.5, z: this.home.center.z + 1.3 } : { x: spot.x, z: spot.z + (side === 'in' ? 1 : -1) }
      : { x: spot.x + (side === 'in' ? c!.out.x : -c!.out.x), z: spot.z + (side === 'in' ? c!.out.z : -c!.out.z) };
    this.eye.x = spot.x;
    this.eye.z = spot.z;
    this.camera.lookAt(look.x, this.eye.y - (kind === 'home' && side === 'in' ? 0.35 : 0), look.z); // 進住家時視線稍微朝下，看得到地板上的家具
    if (this.avatar) this.avatar.root.rotation.y = Math.atan2(look.x - spot.x, look.z - spot.z);
    if (kind === 'home') {
      this.homeDoorUntil = performance.now() + 1100;
      if (side === 'in') this.clearWanted(); // 逃回家就安全了（2026-11-19 使用者要求）
    }
    else this.costcoDoorUntil = performance.now() + 1100;
    this.checkZeroDollarWalk(prev, spot);
    return true;
  }

  /** 坐在自家沙發上才操作客廳電視。要在按鍵當下叫 setTv，影片的 play() 才算使用者操作。 */
  private atHomeSofa(): boolean {
    if (!this.home || !nearHomeConsole(this.home, this.eye, this.feet())) return false;
    return this.rite?.kind === 'pew' && !riteOver(this.rite, Date.now() / 1000);
  }

  private showHomeScreen() {
    this.homeView?.setTv(this.homeTvChannel, performance.now() / 1000, this.homePs5);
  }

  /** 坐在自家沙發上按 I：電視直接開在客廳螢幕上，再按換台，換完關掉。正在看 PS5 時先回到電視。 */
  private cycleHomeTv(): boolean {
    if (!this.atHomeSofa()) return false;
    if (this.homePs5) {
      this.homePs5 = false;
      if (this.homeTvChannel < 0) this.homeTvChannel = 0;
    } else {
      this.homeTvChannel = this.homeTvChannel < 0 ? 0 : this.homeTvChannel + 1;
      if (this.homeTvChannel >= HOME_TV_COUNT) this.homeTvChannel = -1;
    }
    this.showHomeScreen();
    return true;
  }

  /** 坐在自家沙發上按 P：打開 PS5，電視改顯示靜態遊戲畫面。再按一次關掉。 */
  private toggleHomePs5(): boolean {
    if (!this.atHomeSofa()) return false;
    this.homePs5 = !this.homePs5;
    this.showHomeScreen();
    return true;
  }

  /** 二樓床上按 E：平躺；已經躺著就起身。 */
  private lieOnBed(): boolean {
    if (!this.home) return false;
    if (this.rite?.kind === 'bed' && !riteOver(this.rite, Date.now() / 1000)) {
      this.stopRite();
      return true;
    }
    this.stopAiming();
    this.keys.clear();
    this.eye.x = this.home.bedSpot.x;
    this.eye.z = this.home.bedSpot.z;
    this.eye.y = HOME_STORY + EYE_HEIGHT;
    this.jumpY = this.jumpV = 0;
    this.faceRite(this.home.bedHeading);
    this.thirdPerson = true;
    this.beginRite({ kind: 'bed', at: Date.now() / 1000, seed: newSeed(), n: 1, plant: false });
    return true;
  }

  /** 一樓遊戲室椅子按 E：坐下；已經坐著就打開電腦。 */
  private sitOnChair(): boolean {
    if (!this.home) return false;
    const sitting = this.rite?.kind === 'pew' && !riteOver(this.rite, Date.now() / 1000);
    if (sitting) return this.openHomeComputer();
    this.stopAiming();
    this.keys.clear();
    this.eye.x = this.home.chairSpot.x;
    this.eye.z = this.home.chairSpot.z;
    this.eye.y = EYE_HEIGHT;
    this.jumpY = this.jumpV = 0;
    this.faceRite(this.home.chairHeading);
    this.thirdPerson = false;
    this.seatAimed = null;
    this.beginRite({ kind: 'pew', at: Date.now() / 1000, seed: newSeed(), n: 1, plant: false });
    return true;
  }

  /** 一樓遊戲室書桌按 E：打開電腦，畫面是快逃.jpg。 */
  private openHomeComputer(): boolean {
    this.look.unlock();
    this.homePcOn = true;
    this.events.work?.();
    return true;
  }

  /** 好市多電梯：人站進廂裡，約 1.6 秒升到屋頂或降到賣場。 */
  private rideCostcoLift(dir: 'up' | 'down'): boolean {
    const c = this.suburbs?.costco;
    if (!c || this.costcoLift) return false;
    const spot = costcoLiftSpot(c);
    const y0 = dir === 'down' ? COSTCO_WALL_H : 0;
    const y1 = dir === 'down' ? 0 : COSTCO_WALL_H;
    this.jumpY = 0;
    this.jumpV = 0;
    this.eye.x = spot.x;
    this.eye.z = spot.z;
    this.eye.y = y0 + EYE_HEIGHT;
    this.costcoLift = { x: spot.x, z: spot.z, y0, y1, t0: performance.now(), dur: 1600 };
    return true;
  }

  private homeUseLabel(id: HomeUseId): string {
    const s = this.homeUseState;
    switch (id) {
      case 'kitchen-tap': return `廚房水龍頭 · 按 E ${s.kitchenTap ? '關水' : '開水'}`;
      case 'bath-tap': return `浴室水龍頭 · 按 E ${s.bathTap ? '關水' : '開水'}`;
      case 'shower': return `淋浴間 · 按 E ${s.shower ? '關水' : '開水'}${s.shower ? '' : '；南側可走入淋浴盤'}`;
      case 'tub': return this.homeBathSeat === 'tub' ? '泡澡中 · 按 E 起身' : '浴缸 · 按 E 泡澡（有泡泡與小鴨）';
      case 'toilet': return this.homeBathSeat === 'toilet' ? '馬桶 · 按 E 沖水 · WASD 起身' : '馬桶 · 按 E 坐下';
      case 'stove': return `煎台 · 按 E ${s.stove ? '關火' : '開火'}${s.food === 'burnt' ? ' · 食物燒焦了' : s.food === 'cooked' ? ' · 食物已熟' : ''}`;
      case 'toaster': return s.toaster === 'off' ? '吐司機 · 按 E 烤吐司' : s.toaster === 'toasting' ? '吐司烘烤中…' : '吐司好了 · 按 E 收取';
      case 'fridge': return s.fridgeOpen ? `冰箱已開 · 按 E 拿${s.drink === 'cola' ? '啤酒' : '可樂'}` : '冰箱 · 按 E 開門';
      case 'pool-door': return `落地窗 · 按 E ${this.homePoolDoorOpen ? '關閉' : '打開'}通往泳池`;
      case 'disco': return `舞廳燈（目前${DISCO_LABEL[this.homeDisco]}）· 按 E 切到${DISCO_LABEL[DISCO_NEXT[this.homeDisco]]}`;
    }
  }

  private updateHomeUse(next: Partial<HomeUseState>) {
    this.homeUseState = { ...this.homeUseState, ...next };
    this.homeView?.setHomeUse(this.homeUseState);
  }

  private sitAtHomeBath(kind: 'tub' | 'toilet') {
    if (!this.home) return;
    this.stopAiming();
    this.keys.clear();
    const local = kind === 'tub' ? { x: 2.85, z: -2.0, heading: Math.PI } : { x: 2.94, z: -1.43, heading: -Math.PI / 2 };
    this.eye.x = this.home.center.x + local.x;
    this.eye.z = this.home.center.z + local.z;
    this.eye.y = HOME_STORY + EYE_HEIGHT;
    this.jumpY = this.jumpV = 0;
    this.faceRite(local.heading);
    this.thirdPerson = true;
    this.homeBathSeat = kind;
    this.beginRite({ kind: 'sit', at: Date.now() / 1000, seed: newSeed(), n: 1, plant: false });
  }

  private interactHomeUse(id: HomeUseId): boolean {
    const s = this.homeUseState;
    switch (id) {
      case 'disco':
        this.setHomeDisco({ mode: DISCO_NEXT[this.homeDisco], t: Math.max(Date.now(), this.homeDiscoAt + 1) });
        this.events.disco?.(this.homeDisco);
        return true;
      case 'pool-door':
        this.homePoolDoorOpen = !this.homePoolDoorOpen;
        this.homeView?.setPoolDoor(this.homePoolDoorOpen);
        this.updateWalkBoxes();
        return true;
      case 'kitchen-tap': this.updateHomeUse({ kitchenTap: !s.kitchenTap }); return true;
      case 'bath-tap': this.updateHomeUse({ bathTap: !s.bathTap }); return true;
      case 'shower': this.updateHomeUse({ shower: !s.shower }); return true;
      case 'tub':
        if (this.homeBathSeat === 'tub') { this.stopRite(); return true; }
        this.updateHomeUse({ tub: true });
        this.sitAtHomeBath('tub');
        return true;
      case 'toilet':
        if (this.homeBathSeat === 'toilet') {
          this.updateHomeUse({ toiletFlush: true });
          this.homeFlushUntil = performance.now() + 1300;
        } else this.sitAtHomeBath('toilet');
        return true;
      case 'stove':
        if (!s.food || s.food === 'burnt') {
          this.homeCookedAt = performance.now() + 3500;
          this.updateHomeUse({ food: 'raw', stove: true });
        } else {
          const stove = !s.stove;
          if (stove) this.homeCookedAt = performance.now() + (this.homeCookRemaining || (s.food === 'raw' ? 3500 : 5000));
          else {
            this.homeCookRemaining = Math.max(0, this.homeCookedAt - performance.now());
            this.homeCookedAt = 0;
          }
          this.updateHomeUse({ stove });
        }
        return true;
      case 'toaster':
        if (s.toaster === 'off') {
          this.homeToastReadyAt = performance.now() + 1400;
          this.updateHomeUse({ toaster: 'toasting' });
        }
        else if (s.toaster === 'ready') this.updateHomeUse({ toaster: 'off' });
        return true;
      case 'fridge':
        if (!s.fridgeOpen) this.updateHomeUse({ fridgeOpen: true });
        else this.updateHomeUse({ fridgeOpen: false, drink: s.drink === 'cola' ? 'beer' : 'cola' });
        return true;
    }
  }

  private interactCostcoOrHome(): boolean {
    if (this.paused || this.driving || this.inVehicle || this.flight || this.tower || this.dead !== null) return false;
    const feet = this.feet();
    const homeSide = nearHomeDoor(this.home, this.eye, feet);
    if (homeSide) return this.passDoor('home', homeSide === 'out' ? 'in' : 'out');
    const lift = nearCostcoLift(this.suburbs?.costco ?? null, this.eye, feet);
    if (lift) return this.rideCostcoLift(lift === 'down' ? 'down' : 'up');
    const costcoSide = nearCostcoDoor(this.suburbs?.costco ?? null, this.eye);
    if (costcoSide) return this.passDoor('costco', costcoSide === 'out' ? 'in' : 'out');
    if (this.nearRushBell()) return this.ringRushBell();
    const homeUse = this.homeUseAt(feet);
    if (homeUse) return this.interactHomeUse(homeUse);
    if (nearHomeBed(this.home, this.eye, feet)) return this.lieOnBed();
    if (nearHomeChair(this.home, this.eye, feet)) return this.sitOnChair();
    if (nearHomeDesk(this.home, this.eye, feet)) return this.openHomeComputer();
    if (nearHomeNotebook(this.home, this.eye, feet)) {
      this.look.unlock();
      this.events.notebook?.();
      return true;
    }
    if (nearHomeConsole(this.home, this.eye, feet) && this.home) {
      const sitting = this.rite?.kind === 'pew' && !riteOver(this.rite, Date.now() / 1000);
      if (sitting) return false;
      if (this.lootBag.ps5 || this.lootBag.gta6) {
        this.ownedLoot = {
          ps5: this.ownedLoot.ps5 || this.lootBag.ps5,
          gta6: this.ownedLoot.gta6 || this.lootBag.gta6,
          method: this.ownedLoot.method ?? 'zero-dollar'
        };
        this.lootBag = { ps5: false, gta6: false, unpaid: false };
        this.homeView?.update(this.lootBag, this.ownedLoot);
        this.events.loot?.(this.lootBag, this.ownedLoot);
      }
      this.stopAiming();
      this.keys.clear();
      // 真正坐到客廳紅沙發上（面向南牆 85 吋大電視，切第三人稱看得到自己坐在沙發上；WASD 或空白鍵可隨時起身）
      // 挑離自己最近、沒人坐的位子（2026-11-19 使用者：沙發要能更多人坐）；都有人就坐 sofaSpot
      const taken = [...this.peers.values()].filter((p) => p.state.mode === 'walk').map((p) => p.shown);
      const free = this.home.sofaSeats.filter((st) => !taken.some((q) => Math.hypot(q.x - st.x, q.z - st.z) < 0.08));
      const seat = free.sort((a, b) => Math.hypot(a.x - this.eye.x, a.z - this.eye.z) - Math.hypot(b.x - this.eye.x, b.z - this.eye.z))[0] ?? { ...this.home.sofaSpot, heading: this.home.sofaHeading };
      this.eye.x = seat.x;
      this.eye.z = seat.z;
      this.faceRite(seat.heading);
      this.thirdPerson = true;
      this.beginRite({ kind: 'pew', at: Date.now() / 1000, seed: newSeed(), n: 1, plant: false }); // 不放開游標：坐著也能用滑鼠轉頭
      return true;
    }
    const c = this.suburbs?.costco;
    const st = this.costcoState;
    if (!c || !st || this.rushActive()) return false;
    const res = interactCostco(c, st, this.lootBag, this.ownedLoot, this.eye);
    if (!res.handled) return false;
    this.lootBag = res.bag;
    this.ownedLoot = res.owned;
    this.homeView?.update(this.lootBag, this.ownedLoot);
    if (res.heal) {
      this.hp = MAX_HP;
      this.events.hp(this.hp, false);
    }
    this.flashWarshipHud(res.message);
    this.events.loot?.(this.lootBag, this.ownedLoot, res.message);
    return true;
  }

  /** 清空手上的 PS5／GTA6；zeroOnly 時已擁有的只清零元購來的。 */
  private resetLoot(zeroOnly: boolean) {
    this.lootBag = { ps5: false, gta6: false, unpaid: false };
    if (!zeroOnly || this.ownedLoot.method === 'zero-dollar') this.ownedLoot = { ps5: false, gta6: false, method: null };
    this.homeView?.update(this.lootBag, this.ownedLoot);
    this.events.loot?.(this.lootBag, this.ownedLoot);
  }

  getLootState(): { bag: LootBag; owned: OwnedLoot } {
    return { bag: { ...this.lootBag }, owned: { ...this.ownedLoot } };
  }

  /** 直接傳送到郊區好市多（Costco）賣場大門口（S160）。 */
  goToCostco() {
    const c = this.suburbs?.costco;
    if (!c) return;
    if (this.driving) this.getOut(false);
    const spot = { x: c.door.x - c.out.x * 1.8, z: c.door.z - c.out.z * 1.8 };
    if (this.mode !== 'walk') {
      this.enterWalk(spot);
    } else {
      this.eye.set(spot.x, EYE_HEIGHT, spot.z);
      this.camera.position.copy(this.eye);
      this.camera.lookAt(c.door.x + c.out.x * 4, EYE_HEIGHT, c.door.z + c.out.z * 4);
    }
  }

  /** 直接傳送到城市東南邊陲的我的住家（電玩小屋）門口（S160）。 */
  goToHome() {
    const h = this.home;
    if (!h) return;
    if (this.driving) this.getOut(false);
    const spot = { x: h.door.x, z: h.door.z - 0.4 };
    if (this.mode !== 'walk') {
      this.enterWalk(spot);
    } else {
      this.eye.set(spot.x, EYE_HEIGHT, spot.z);
      this.camera.position.copy(this.eye);
      this.camera.lookAt(h.center.x, EYE_HEIGHT, h.center.z + 1);
    }
  }

  /** 提供全螢幕地圖（M）與小地圖標示「我的住家（電玩小屋）」與「好市多（Costco）」座標（S160）。 */
  specialSpots(): { home: Point | null; costco: Point | null; office: Point | null } {
    return {
      home: this.home ? { ...this.home.center } : null,
      costco: this.suburbs?.costco ? { ...this.suburbs.costco.center } : null,
      office: this.officeAt ? { ...this.officeAt.at } : null // OFFICE 側門（S162；大地圖只畫一個不寫字的小霓虹圈）
    };
  }

  // 在聖地打掃（S50-7）：每座各自一份。被通緝時進園區照星數開（掃完消通緝），平常也有髒東西（使用者決定，掃完 NPC 開心道謝），
  // 掃完的那座過 CLEAN_AGAIN 秒才再髒
  private cleanings = new Map<SiteKind, Cleaning>();
  // 賽道計時（S88-3）：哪條賽道、檢查點、這趟的圈速；prev 是上一格車的位置（量這一格經過了哪些檢查點）
  private practice: { track: number; gates: Gate[]; lap: Lap; best: number | null } | null = null;
  private lapPrev: Point | null = null;
  private gatesCache: { s: Suburbs; gates: Gate[][] } | null = null; // 照郊區算一次（重建城市會換郊區）
  // 多人競賽（S88-4）：車是自己開來的那台；goAt 開跑時間（performance.now 毫秒）、laps 要跑幾圈、finish 跑完的總時間
  private race: { track: number; goAt: number; laps: number; lap: Lap | null; finish: number | null; variant?: number } | null = null;

  private trackGates(s: Suburbs) {
    if (this.gatesCache?.s !== s) this.gatesCache = { s, gates: s.tracks.map(gatesOf) };
    return this.gatesCache.gates;
  }

  // 比賽中、還沒跑完：不能開槍、下車、「前往」
  private racing() {
    return !!this.race && this.race.finish === null;
  }

  /** 每條賽道是汽車還是越野（S88-4，手機發起比賽、畫面顯示賽道名）。 */
  trackKinds(): TrackKind[] {
    return this.suburbs?.tracks.map((t) => t.kind) ?? [];
  }

  /** 自己是不是開著車在第 track 條賽道上（S88-4：報名時回報，開始時在賽道上的人才上起跑格）。 */
  raceAt(track: number): boolean {
    const t = this.suburbs?.tracks[track];
    const d = this.driving;
    // S134 起只剩一條賽道，汽車、機車都能跑（原本越野只能騎機車、汽車賽道只能開汽車）
    return !!t && !!d && !d.air?.air && inPolygon(t.area, d.state);
  }

  /** 開始比賽（S88-4）：開著車在那條賽道上才行；車移到第 slot 格停住，goAt（performance.now 毫秒）開跑，跑 laps 圈。 */
  raceStart(track: number, slot: number, goAt: number, laps: number): boolean {
    const g = this.suburbs?.tracks[track]?.grid[slot];
    const d = this.driving;
    if (!g || !d || !this.raceAt(track)) return false;
    d.state = { ...d.state, x: g.x, z: g.z, heading: g.heading, speed: 0, slip: 0 };
    d.air = undefined;
    this.eye.x = g.x;
    this.eye.z = g.z;
    this.stopAiming();
    if (this.practice) this.events.lapTimer((this.practice = null));
    this.lapPrev = null; // 移過去那一步不算經過檢查點
    this.race = { track, goAt, laps, lap: null, finish: null };
    return true;
  }

  /** 比賽進度：跑完幾圈、這圈過了幾個檢查點、跑完的總時間（毫秒，還沒跑完是 null）。沒在比賽是 null。 */
  raceProgress(): { laps: number; gate: number; finish: number | null } | null {
    const r = this.race;
    if (!r) return null;
    return { laps: Math.min(r.lap?.laps.length ?? 0, r.laps), gate: r.lap ? Math.max(0, (r.lap.next || GATES) - 1) : 0, finish: r.finish };
  }

  // 比賽中死掉（2026-11-06 使用者要求）：不回城裡，在最後過的檢查點換一台同款的車接著跑
  private raceRespawn() {
    const r = this.race;
    const tr = this.traffic?.state;
    if (!r || r.finish !== null || !tr || !this.suburbs) return false;
    // 同款才行（機車不在車流裡，要拿路邊停著的；換成別種車就不能參賽了）；車流的優先，不搶別人停著的車
    const cars = tr.cars.filter((c) => !c.burnt && c.variant === r.variant);
    const car = cars.find((c) => !c.free) ?? cars[0];
    if (!car) return false;
    const gates = this.trackGates(this.suburbs)[r.track]!;
    const g = gates[r.lap ? (r.lap.next + GATES - 1) % GATES : 0]!;
    this.takeCar(tr, car, g);
    this.eye.y = this.groundAt(g, 0) + EYE_HEIGHT;
    this.lapPrev = null; // 移過去那一步不算經過檢查點
    return true;
  }

  /** 比賽結束或退出（S88-4）：收掉比賽狀態，車留在原地。 */
  raceEnd() {
    this.race = null;
    this.lapPrev = null;
  }

  // 比賽中每格：開跑後依序過檢查點（同單人計時 race.ts），跑完 laps 圈記下總時間
  private updateRace(prev: Point | null, pos: Point | null, now: number) {
    const r = this.race!;
    const s = this.suburbs;
    if (!s || now < r.goAt || r.finish !== null) return;
    const gates = this.trackGates(s)[r.track]!;
    r.lap ??= { next: 1, lap: 1, start: r.goAt, laps: [] };
    if (prev && pos) r.lap = stepLap(gates, r.lap, prev, pos, now);
    if (r.lap.laps.length >= r.laps) r.finish = r.lap.laps.slice(0, r.laps).reduce((a, b) => a + b, 0);
  }

  // 下一個要過的檢查點立一座發亮的拱門（2026-11-06 使用者回報看不出有沒有通過）：比賽開跑後、單人計時中才有，過了就移到下一個；
  // 下一個是終點線換綠色。拱門不擋車，在 scene 不在 city 群組（重建城市不清）
  private gateMark: { obj: THREE.Group; mats: THREE.MeshBasicMaterial[] } | null = null;
  private updateGateMark(now: number) {
    const s = this.suburbs;
    const r = this.race;
    const p = this.practice;
    const at = r ? (r.finish === null && now >= r.goAt ? { track: r.track, next: r.lap?.next ?? 1 } : null) : p && { track: p.track, next: p.lap.next };
    const g = s && at ? this.trackGates(s)[at.track]?.[at.next] : undefined;
    if (!g) {
      if (this.gateMark) this.gateMark.obj.visible = false;
      return;
    }
    if (!this.gateMark) {
      const obj = new THREE.Group();
      const mats = [0, 1].map((k) => new THREE.MeshBasicMaterial({ transparent: true, opacity: k ? 0.3 : 0.95, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      const half = TRACK_ROAD_W / 2 + 0.25;
      const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, 0);
        obj.add(m);
      };
      for (const x of [-half, half]) part(new THREE.BoxGeometry(0.18, GATE_MARK_H, 0.18), mats[0]!, x, GATE_MARK_H / 2);
      part(new THREE.BoxGeometry(half * 2 + 0.18, 0.3, 0.18), mats[0]!, 0, GATE_MARK_H);
      part(new THREE.PlaneGeometry(half * 2, GATE_MARK_H), mats[1]!, 0, GATE_MARK_H / 2); // 半透明的門面，遠遠就看得到
      this.scene.add(obj);
      this.gateMark = { obj, mats };
    }
    const m = this.gateMark;
    m.obj.visible = true;
    m.obj.position.set(g.x, g.y, g.z);
    m.obj.rotation.y = g.heading; // 門面（本地 xy 平面）朝行進方向
    const color = at!.next === 0 ? '#3ddc84' : '#ffc61a';
    const pulse = 0.2 + 0.15 * Math.sin(now / 200); // 門面一閃一閃
    m.mats[0]!.color.set(color);
    m.mats[1]!.color.set(color);
    m.mats[1]!.opacity = pulse;
  }

  // 開車順著方向衝過哪條賽道的終點線就開始計時；過完全部檢查點回到終點線記一圈；開出賽道範圍或下車就結束
  private updateLapTimer() {
    const s = this.suburbs;
    const d = this.driving;
    const now = performance.now();
    const pos = d ? { x: d.state.x, z: d.state.z } : null;
    const prev = this.lapPrev;
    this.lapPrev = pos;
    if (this.race) return this.updateRace(prev, pos, now); // 比賽中不跑單人計時
    if (!s?.tracks.length || !pos || !prev) {
      if (this.practice) this.events.lapTimer((this.practice = null));
      return;
    }
    const gates = this.trackGates(s);
    let p = this.practice;
    if (p && !inPolygon(s.tracks[p.track]!.area, pos)) p = null;
    if (p) {
      const lap = stepLap(p.gates, p.lap, prev, pos, now);
      const done = lap.laps.length > p.lap.laps.length ? lap.laps[lap.laps.length - 1]! : null;
      p = { ...p, lap, best: done !== null && (p.best === null || done < p.best) ? done : p.best };
    } else {
      const i = gates.findIndex((g) => startLap(g, prev, pos, now));
      if (i >= 0) p = { track: i, gates: gates[i]!, lap: startLap(gates[i]!, prev, pos, now)!, best: null };
    }
    this.practice = p;
    this.events.lapTimer(p && { kind: s.tracks[p.track]!.kind, lap: p.lap.lap, time: now - p.lap.start, gate: (p.lap.next || p.gates.length) - 1, gates: p.gates.length - 1, last: p.lap.laps[p.lap.laps.length - 1] ?? null, best: p.best });
  }
  private dirt = new Map<SiteKind, { group: THREE.Group; piles: THREE.Object3D[]; spots: Point[] }>();
  private cleanedAt = new Map<SiteKind, number>();
  private sweeping: { kind: SiteKind; i: number } | null = null;
  private cleanLeft = new Set<SiteKind>(); // 掃到一半跑出園區（NPC 已經抱怨過了）
  private npcFeel = new Map<SiteKind, { mood: Mood; until: number }>(); // 暫時的表情（掃完 😊、被打、被推），蓋過打掃的表情
  private npcHits = new Map<SiteKind, number[]>(); // 最近被打的時間（連打變 😡）
  private npcPushedAt = new Map<SiteKind, number>();

  // 現在所在的園區與那座的打掃
  private campusHere(): { kind: SiteKind; c: Cleaning | undefined } | null {
    if (!this.suburbs || this.mode !== 'walk') return null;
    const z = plazaAt(this.suburbs, this.driving ? this.driving.state : this.eye);
    return z ? { kind: z.kind, c: this.cleanings.get(z.kind) } : null;
  }

  private cleanHint(): CarHint {
    const here = this.campusHere();
    const c = here?.c;
    const d = here && this.dirt.get(here.kind);
    if (!c || !d || this.driving || this.sweeping) return null;
    const npc = this.npcs.get(c.kind);
    if (!c.tool) return npc && Math.hypot(this.eye.x - npc.x, this.eye.z - npc.z) <= TOOL_REACH ? 'tool' : null;
    return pileNear(d.spots, c, this.eye) >= 0 ? 'sweep' : null;
  }

  // E：在 NPC 旁邊領用具、在髒東西旁邊開始掃那一堆（按一下就開始，走開會中斷、進度保留）；做了回 true
  private cleanAction(): boolean {
    const hint = this.cleanHint();
    const here = this.campusHere();
    const c = here?.c;
    const d = here && this.dirt.get(here.kind);
    if (!hint || !c || !d) return false;
    if (hint === 'tool') {
      this.cleanings.set(c.kind, { ...c, tool: true });
      this.say(c.kind, cleaningLine(c.kind, c.wanted ? 'tool' : 'help'));
      return true;
    }
    const i = pileNear(d.spots, c, this.eye);
    const p = d.spots[i]!;
    this.sweeping = { kind: c.kind, i };
    this.faceRite(Math.atan2(p.x - this.eye.x, p.z - this.eye.z));
    this.beginRite({ kind: 'sweep', at: Date.now() / 1000, seed: 0, n: 1, plant: false });
    return true;
  }

  private dropDirt(kind?: SiteKind) {
    for (const [k, d] of this.dirt) {
      if (kind && k !== kind) continue;
      dropModel(this.scene, d.group);
      this.dirt.delete(k);
    }
  }

  // 一堆髒東西：幾片落葉、灰塵（照聖地換顏色），掃的時候跟著剩下多少縮小
  private makeDirt(kind: SiteKind, spots: Point[], y: number) {
    const group = new THREE.Group();
    const colors = kind === 'pyramid' ? ['#c9a86a', '#b8945a'] : kind === 'church' ? ['#8d8a80', '#a5a197'] : ['#7a5a2e', '#9a7a3a', '#5f7a35'];
    const piles = spots.map((p, i) => {
      const pile = new THREE.Group();
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2 + i;
        const r = 0.08 + (k % 3) * 0.07;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02 + (k % 2) * 0.015, 0.06), new THREE.MeshLambertMaterial({ color: colors[k % colors.length] }));
        m.position.set(Math.cos(a) * r, 0.012, Math.sin(a) * r);
        m.rotation.y = a * 1.7;
        pile.add(m);
      }
      pile.position.set(p.x, y, p.z);
      group.add(pile);
      return pile;
    });
    this.scene.add(group);
    this.dirt.set(kind, { group, piles, spots });
  }

  // 打、推 NPC（使用者 2026-11-03 解除限制：聖地裡可以，只換表情與台詞，不會受傷）
  private feel(kind: SiteKind, mood: Mood, seconds: number) {
    this.npcFeel.set(kind, { mood, until: performance.now() + seconds * 1000 });
  }

  private hitNpc(kind: SiteKind) {
    const now = performance.now();
    const hits = [...(this.npcHits.get(kind) ?? []).filter((t) => now - t < NPC_HIT_WINDOW * 1000), now];
    this.npcHits.set(kind, hits);
    const angry = hits.length >= 3;
    this.feel(kind, angry ? 'rage' : 'dizzy', angry ? 6 : 1.2);
    if (!angry) window.setTimeout(() => {
      if (!this.disposed && this.npcHits.get(kind) === hits && this.npcFeel.get(kind)?.mood === 'dizzy') this.feel(kind, 'fume', 5);
    }, 1200);
    this.say(kind, cleaningLine(kind, angry ? 'hit3' : 'hit'));
    const npc = this.npcs.get(kind);
    if (npc) this.nudgeNpc(npc, NPC_HIT_PUSH);
  }

  // NPC 被推開一點（離原本站的地方最多 NPC_LEASH），之後慢慢走回去
  private nudgeNpc(npc: { x: number; z: number; root: THREE.Object3D; tag: CSS2DObject; broom: THREE.Object3D; home?: Point }, dist: number) {
    npc.home ??= { x: npc.x, z: npc.z };
    const dx = npc.x - this.eye.x;
    const dz = npc.z - this.eye.z;
    const l = Math.hypot(dx, dz) || 1;
    let x = npc.x + (dx / l) * dist;
    let z = npc.z + (dz / l) * dist;
    const ox = x - npc.home.x;
    const oz = z - npc.home.z;
    const ol = Math.hypot(ox, oz);
    if (ol > NPC_LEASH) {
      x = npc.home.x + (ox / ol) * NPC_LEASH;
      z = npc.home.z + (oz / ol) * NPC_LEASH;
    }
    npc.x = x;
    npc.z = z;
    this.placeNpc(npc);
  }

  private placeNpc(npc: { x: number; z: number; root: THREE.Object3D; tag: CSS2DObject; broom: THREE.Object3D }) {
    npc.root.position.x = npc.tag.position.x = npc.x;
    npc.root.position.z = npc.tag.position.z = npc.z;
    // 掃帚立在 NPC 右手邊（模型正面 +z，右手是 −x），柄頭稍微靠向他
    const h = npc.root.rotation.y;
    const rx = -Math.cos(h);
    const rz = Math.sin(h);
    npc.broom.position.set(npc.x + rx * BROOM_SIDE, npc.root.position.y + 0.3 * BROOM_SHOW, npc.z + rz * BROOM_SIDE);
    npc.broom.rotation.set(0, h, 0.12);
  }

  // 聖地裡左鍵（canFight 是 false）：出拳動作、打到面前的 NPC 就換表情，冷卻同拳頭
  private slapNpc() {
    const now = performance.now() / 1000;
    if (this.mode !== 'walk' || this.driving || this.aboard || this.tower || this.dead !== null || this.paused || now - this.attackAt < WEAPONS.punch.cooldown) return;
    if (!this.campusHere()) return;
    this.attackAt = now;
    if (this.avatar?.pose === 'punch') this.avatar.actions.punch.reset().play();
    this.punchNpc();
  }

  // 出拳打到面前的 NPC（聖地裡不能打人，只有這個）；打到回 true
  private punchNpc(): boolean {
    const here = this.campusHere();
    if (!here || this.driving) return false;
    const npc = this.npcs.get(here.kind);
    if (!npc) return false;
    const look = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const to = punchTarget(this.eye, { x: look.x, z: look.z }, [{ id: 0, x: npc.x, z: npc.z }], WEAPONS.punch.range * 2);
    if (to === null) return false;
    this.hitNpc(here.kind);
    return true;
  }

  private updateCleaning(dt: number) {
    const now = performance.now();
    const here = this.campusHere();
    // 進了園區：被通緝照星數開一份（覆蓋平常那份）；平常沒有、也過了 CLEAN_AGAIN 就開一份平常的
    if (here) {
      const k = here.kind;
      const z = this.suburbs!.plazas.find((p) => p.kind === k)!;
      const wanted = this.wanted.stars > 0;
      if (wanted && !here.c?.wanted) {
        this.cleanings.set(k, startCleaning(k, this.wanted.stars));
        this.dropDirt(k);
        this.makeDirt(k, dirtSpots(z), z.y);
        this.say(k, cleaningLine(k, 'enter'));
      } else if (!here.c && now - (this.cleanedAt.get(k) ?? -Infinity) > CLEAN_AGAIN * 1000) {
        this.cleanings.set(k, startCleaning(k, 0));
        this.makeDirt(k, dirtSpots(z), z.y);
      }
    }
    // 通緝別的方式沒了（死掉）：被通緝開的那份收掉
    for (const [k, c] of this.cleanings) {
      if (c.wanted && this.wanted.stars === 0) {
        this.cleanings.delete(k);
        this.dropDirt(k);
        if (this.sweeping?.kind === k) this.sweeping = null;
      }
    }
    for (const [k, c0] of this.cleanings) {
      let c = c0;
      const inside = here?.kind === k;
      if (!inside && c.tool && progress(c) > 0 && progress(c) < 1 && !this.cleanLeft.has(k)) {
        this.cleanLeft.add(k);
        this.say(k, cleaningLine(k, 'quit'));
      }
      if (inside) this.cleanLeft.delete(k);
      const sw = this.sweeping;
      if (sw?.kind === k) {
        if (this.rite?.kind !== 'sweep' || !inside) this.sweeping = null; // 走開、跳就停（進度保留）
        else {
          const half = progress(c) < 0.5;
          const r = sweep(c, sw.i, dt);
          c = r.c;
          this.cleanings.set(k, c);
          if (half && progress(c) >= 0.5) this.say(k, cleaningLine(k, 'half'));
          if (r.pileDone) {
            this.sweeping = null;
            this.rite = null;
          }
        }
      }
      this.dirt.get(k)?.piles.forEach((pile, i) => {
        const left = 1 - Math.min(1, (c.swept[i] ?? 0) / c.need);
        pile.visible = left > 0.02;
        pile.scale.setScalar(Math.max(0.05, left));
      });
      if (finished(c)) {
        this.say(k, cleaningLine(k, c.wanted ? 'done' : 'thanks'));
        this.feel(k, 'happy', CLEAN_HAPPY);
        window.setTimeout(() => !this.disposed && this.npcFeel.get(k)?.mood === 'happy' && this.feel(k, 'pray', CLEAN_PRAY), CLEAN_HAPPY * 1000);
        if (c.wanted) this.clearWanted();
        this.cleanings.delete(k);
        this.cleanedAt.set(k, now);
        if (this.sweeping?.kind === k) this.sweeping = null;
        if (this.rite?.kind === 'sweep') this.rite = null; // 收起掃帚
        this.dropDirt(k);
      }
    }
    const mine = here ? this.cleanings.get(here.kind) : undefined;
    this.events.cleaning(mine && (mine.tool || mine.wanted) ? { progress: progress(mine), left: pilesLeft(mine), tool: mine.tool, sweeping: !!this.sweeping, wanted: mine.wanted } : null);
    // NPC：推擠（走路撞上去）與表情
    for (const [kind, npc] of this.npcs) {
      if (this.mode === 'walk' && !this.driving && here?.kind === kind && Math.hypot(this.eye.x - npc.x, this.eye.z - npc.z) < NPC_BUMP && now - (this.npcPushedAt.get(kind) ?? -Infinity) > 250) {
        this.npcPushedAt.set(kind, now);
        this.nudgeNpc(npc, NPC_PUSH);
        if (!this.npcFeel.get(kind) || this.npcFeel.get(kind)!.until < now) {
          this.feel(kind, 'ouch', 1.5);
          this.say(kind, cleaningLine(kind, 'push'));
        }
      }
      // 被推開的慢慢走回原位
      const n = npc as typeof npc & { home?: Point };
      if (n.home && Math.hypot(this.eye.x - npc.x, this.eye.z - npc.z) > NPC_BUMP * 2) {
        const k = Math.min(1, dt * 0.8);
        npc.x += (n.home.x - npc.x) * k;
        npc.z += (n.home.z - npc.z) * k;
        this.placeNpc(npc);
      }
      const f = this.npcFeel.get(kind);
      const c = this.cleanings.get(kind);
      npc.broom.visible = !!c && !c.tool;
      if (npc.broom.visible) this.placeNpc(npc); // NPC 轉頭招呼時跟著轉
      let mood: Mood | null = f && f.until > now ? f.mood : null;
      if (!mood) mood = c ? (this.cleanLeft.has(kind) ? 'meh' : cleaningMood(c)) : null;
      npc.mood.hidden = !mood;
      if (mood && npc.mood.textContent !== MOOD_EMOJI[mood]) npc.mood.textContent = MOOD_EMOJI[mood];
    }
  }

  npcReact(kind: SiteKind, event: NpcEvent) {
    const npc = this.npcs.get(kind);
    if (!npc) return;
    const line = npcReaction(kind, event, npc.turn++);
    if (line) {
      this.say(kind, line);
      npc.lastGreeting = performance.now();
    }
  }

  private updateNpcs(dt: number) {
    for (const [kind, npc] of this.npcs) {
      npc.mixer.update(this.animDt(npc, npc.root.position, dt));
      if (this.mode !== 'walk' || this.dead !== null || this.driving || this.piloting || this.flying) continue;
      const dx = this.eye.x - npc.x;
      const dz = this.eye.z - npc.z;
      if (dx * dx + dz * dz > 9) continue;
      const target = Math.atan2(dx, dz);
      npc.root.rotation.y += Math.atan2(Math.sin(target - npc.root.rotation.y), Math.cos(target - npc.root.rotation.y)) * Math.min(1, dt * 4);
      const now = performance.now();
      if (now - npc.lastGreeting >= 20000) {
        this.say(kind, npcGreeting(kind, npc.turn++));
        npc.lastGreeting = now;
      }
    }
  }

  // 夜店兩旁的停車場（S185）：廣場局部座標換世界，跟聖地停車場一樣由 updateLots 停車、補車
  private clubLots() {
    const civic = this.layout?.districts.find((d) => d.civic);
    if (!civic) return [];
    const cx = civic.x + civic.width / 2;
    const cz = civic.z + civic.depth / 2;
    return CLUB_LOTS.map((l, i) => ({
      kind: `club-${i}`,
      slots: CLUB_SLOTS.filter((p) => p.x > l.minX && p.x < l.maxX).map((p) => ({ x: cx + p.x, z: cz + p.z, heading: p.heading })),
      lot: { minX: cx + l.minX, maxX: cx + l.maxX, minZ: cz + l.minZ, maxZ: cz + l.maxZ },
      parked: LOT_PARKED,
      variant: () => Math.floor(Math.random() * (MOTO_VARIANT + 1))
    }));
  }

  // 主機：郊區停車場第一次見到時停 LOT_PARKED 台（其他格留給開車來的人）；整個停車場空了、附近 LOT_NEAR 內沒人，過 LOT_REFILL 秒補一台（才回得了城）
  private updateLots() {
    const tr = this.traffic?.state;
    if (!this.trafficHost || !tr || !this.suburbs) return;
    const now = performance.now() / 1000;
    const cars = tr.cars.filter((c) => c.free && !c.burnt && c !== this.driving?.car).map((c) => c.free!);
    const people = [this.eye, ...[...this.peers.values()].map((p) => p.state)];
    const taken = (p: Point) => cars.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 0.9);
    let added = false;
    // 聖地停車場平常停 LOT_PARKED 台、隨機車款；汽車賽道入口的停車場（S88）停滿、都是跑車（使用者：各放四台該賽道的車）
    const lots = [
      ...this.suburbs.plazas.map((z) => ({ kind: z.kind as string, slots: z.slots, lot: z.lot, parked: LOT_PARKED, variant: () => Math.floor(Math.random() * (MOTO_VARIANT + 1)) })),
      ...this.suburbs.tracks.map((t) => ({ kind: 'track-car', slots: t.slots.slice(0, TRACK_CARS), lot: t.lot, parked: TRACK_CARS, variant: () => RACE_CARS[Math.floor(Math.random() * RACE_CARS.length)]! })),
      ...(this.suburbs.costco ? [{ kind: 'costco', slots: this.suburbs.costco.slots, lot: this.suburbs.costco.lot, parked: LOT_PARKED, variant: () => Math.floor(Math.random() * (MOTO_VARIANT + 1)) }] : []),
      ...this.clubLots()
    ];
    if (this.leisure) {
      // 山腳、山頂各備 AE86 與 NSR；每格獨立補車，沿用多人主機同步。
      for (const [area, slots] of [['base', this.leisure.hill.slots], ['summit', this.leisure.hill.summitSlots]] as const) {
        for (const [index, variant] of [AE86_VARIANT, NSR_VARIANT].entries()) {
          const slot = slots[index]!;
          lots.push({ kind: `mountain-${area}-${variant}`, slots: [slot], lot: { minX: slot.x - 1.1, maxX: slot.x + 1.1, minZ: slot.z - 1.1, maxZ: slot.z + 1.1 }, parked: 1, variant: () => variant });
        }
      }
    }
    for (const z of lots) {
      const empty = z.slots.filter((p) => !taken(p));
      let add = this.lotsFilled ? [] : empty.slice(0, Math.max(0, z.parked - (z.slots.length - empty.length)));
      if (this.lotsFilled && empty.length === z.slots.length) {
        const c = { x: (z.lot.minX + z.lot.maxX) / 2, z: (z.lot.minZ + z.lot.maxZ) / 2 };
        const near = people.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < LOT_NEAR);
        if (near) this.lotEmpty.delete(z.kind);
        else if (!this.lotEmpty.has(z.kind)) this.lotEmpty.set(z.kind, now);
        else if (now - this.lotEmpty.get(z.kind)! >= LOT_REFILL) add = [empty[0]!];
      }
      for (const p of add) {
        tr.cars.push({ id: tr.nextId++, lane: 0, s: 0, turn: null, variant: z.variant(), free: { ...p } });
        this.lotEmpty.delete(z.kind);
        added = true;
      }
    }
    this.lotsFilled = true;
    if (added) {
      this.redrawCars();
      this.updateWalkBoxes();
    }
  }

  // 被打的販賣機左右晃一下
  private updateVends() {
    const now = performance.now() / 1000;
    for (const [i, at] of this.vendShake) {
      const o = this.vendProps[i];
      const t = now - at;
      if (!o || t > VEND_SHAKE) {
        if (o) o.rotation.z = 0;
        this.vendShake.delete(i);
        continue;
      }
      o.rotation.z = Math.sin(t * 60) * 0.06 * (1 - t / VEND_SHAKE);
    }
  }

  /** 這段時間打中的人（CityView 送出後清掉）。 */
  /** 死亡筆記（S171）：死神現身。id 是被寫的人的連線編號、null 是自己：別人的出現在他背後，自己的出現在眼前（才看得到）。 */
  reap(id: number | null) {
    const peer = id === null ? null : this.peers.get(id);
    if (id !== null && !peer) return;
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    const h = peer ? peer.shown.heading : Math.atan2(dir.x, dir.z);
    const back = peer ? -0.3 : 0.8; // 正數是往面對的方向
    const at = { x: (peer?.shown.x ?? this.eye.x) + Math.sin(h) * back, z: (peer?.shown.z ?? this.eye.z) + Math.cos(h) * back };
    const g = makeReaper();
    g.userData.y0 = peer ? this.groundAt(peer.shown) + peer.lift : this.feet();
    g.position.set(at.x, g.userData.y0, at.z);
    g.rotation.y = peer ? h : h + Math.PI; // 別人的跟他同方向、自己的轉過來面對你
    this.scene.add(g);
    this.reapers.push({ g, at: performance.now() / 1000 });
  }

  /** 死亡筆記（S171）：被 by 寫了名字，死神帶走。開什麼載具都一樣，變身怪獸照舊無敵（die 擋）。 */
  dieByDeathNote(by: number) {
    if (!this.walkArea || this.dead !== null) return;
    const kill: Kill = { by, how: 'deathnote' };
    if (this.flying) return this.crashPlane(kill);
    if (this.boating) return this.sinkBoat(this.boating, kill);
    if (this.piloting) return this.shootDownHeli(kill);
    if (this.armyRide) return this.crashArmy(kill);
    if (this.driving) return this.dieInCar(kill);
    if (this.riding) return this.dieRiding(kill);
    this.hp = 0;
    this.events.hp(0, true);
    this.die('hit', kill);
  }

  private updateReapers() {
    if (!this.reapers.length) return;
    const now = performance.now() / 1000;
    this.reapers = this.reapers.filter((r) => {
      const t = now - r.at;
      if (t <= REAPER_SECONDS) return poseReaper(r.g, t), true;
      this.scene.remove(r.g);
      disposeObject(r.g);
      return false;
    });
  }

  takeHits() {
    const h = this.hits;
    this.hits = [];
    return h;
  }

  /** 被 from 這條連線的人用 weapon 打中（CityView 驗過頻率）：扣血、往後退、畫面閃紅，血歸零就倒地（同被車撞死）。 */
  takeHit(from: number, weapon: Weapon, cop = false, damage?: number, how?: BlastCause) {
    if (!cop && this.rushGunHit(from, weapon)) return; // PS5 搶購賽（S180）：拿著 PS5 的人打中你就傳回起點
    if (!cop && this.rushAlly(from)) return; // 第二階段：除了持有者以外都是盟友，盟友打不到你
    // 變身怪獸（S126）：只有玩家打得痛（NPC、警察的火箭不算），照 kaijuDamage 扣怪獸的血，打光就倒
    const kz = this.kaiju;
    if (kz) {
      if (cop || kz.dying !== null) return;
      if (kz.titan) {
        // 巨人（S188）：只有刀砍在後頸才算，一刀就倒；打的人照他畫出來的位置量（網路延遲多留一點）
        const p = this.peers.get(from);
        if (weapon !== 'knife' || !p) return;
        const at = new THREE.Vector3(p.shown.x, this.groundAt(p.shown, p.state.level ?? undefined) + p.lift + EYE_HEIGHT, p.shown.z);
        if (this.napeOf(kz.rig).distanceTo(at) > NAPE_REACH + 3) return;
        [kz.hp, kz.dying, kz.killer, kz.killHow] = [0, 0, from, 'nape'];
        return;
      }
      kz.hp = Math.max(0, kz.hp - kaijuDamage(weapon, WEAPONS[weapon].damage));
      kz.hurtAt = performance.now() / 1000;
      if (!kz.hp) [kz.dying, kz.killer, kz.killHow] = [0, from, how ?? weapon];
      return;
    }
    // 開直升機時被火箭打中就被擊落、坐在上面的人陣亡（S35）；其他武器打不動直升機
    const kill: Kill = { by: cop ? null : from, how: how ?? weapon }; // how：爆炸是什麼炸的（光束、砲彈…）；cop：追他的警用直升機的飛彈（S73），擊殺通知沒有兇手
    // 開飛機、直升機、開車時只有打得爛載具的打得到（爆炸物，S74 加上火神機砲）
    if (this.flying) return breaksVehicles(weapon) ? this.crashPlane(kill) : undefined;
    if (this.boating) return breaksVehicles(weapon) ? this.sinkBoat(this.boating, kill) : undefined; // 開船（S139）同開飛機
    if (this.piloting) return breaksVehicles(weapon) ? this.shootDownHeli(kill) : undefined;
    // 開戰鬥機被火箭筒、追蹤彈炸到就墜機陣亡（2026-11-12 使用者要地面鎖得到天上的戰鬥機；坦克飛彈車照舊打不動）
    if (this.armyRide?.plane) return breaksVehicles(weapon) ? this.crashArmy(kill) : undefined;
    // 開車時車被炸到（S35）：車燒黑、輪胎全爆變殘骸，人陣亡
    if (this.driving) return breaksVehicles(weapon) ? this.dieInCar(kill) : undefined;
    if (this.riding) return breaksVehicles(weapon) ? this.dieRiding(kill) : undefined;
    if (!this.canFight() || !this.walkArea) return;
    this.hp = damage === undefined ? hurt(this.hp, weapon) : Math.max(0, this.hp - damage);
    this.hurtAt = performance.now() / 1000;
    this.events.hp(this.hp, true);
    if (!this.hp) return this.die('hit', kill);
    const by = this.peers.get(from)?.shown;
    const d = by ? Math.hypot(this.eye.x - by.x, this.eye.z - by.z) : 0;
    // 頂樓、空中（S36）不擊退：landingSpot 是照街上的牆算的
    if (d > 1e-6 && !this.tower) {
      const p = landingSpot({ x: this.eye.x + ((this.eye.x - by!.x) / d) * KNOCKBACK, z: this.eye.z + ((this.eye.z - by!.z) / d) * KNOCKBACK }, this.walkBoxes, this.walkArea);
      this.eye.x = p.x;
      this.eye.z = p.z;
    }
  }

  // 回血：整數變了才通知（每格都算）
  private updateHp(dt: number) {
    if (this.dead !== null || this.hp >= MAX_HP) return;
    const before = Math.floor(this.hp);
    this.hp = regen(this.hp, performance.now() / 1000 - this.hurtAt, dt);
    if (Math.floor(this.hp) !== before) this.events.hp(this.hp, false);
  }

  // 滑停的被撞車倒數，到了就移出車流並重畫車
  private clearWrecks(tr: Traffic, dt: number) {
    let gone = false;
    for (const [car, left] of this.wrecks) {
      if (this.slides.has(car)) continue;
      if (left > dt) {
        this.wrecks.set(car, left - dt);
        continue;
      }
      this.wrecks.delete(car);
      const i = tr.cars.indexOf(car);
      if (i >= 0) tr.cars.splice(i, 1);
      gone = true;
    }
    if (gone) {
      this.redrawCars();
      this.updateWalkBoxes();
    }
  }

  private fly(to: THREE.Vector3, fromLook: THREE.Vector3, toLook: THREE.Vector3, toFov: number, done = () => {}) {
    this.stopHopCrashCamera();
    if (this.pixelOn) {
      // 2D 沒有鏡頭動畫：3D 鏡頭直接擺到終點（切回 3D 時是對的），馬上落地
      this.camera.position.copy(to);
      this.camera.lookAt(toLook);
      this.camera.fov = toFov;
      this.camera.updateProjectionMatrix();
      return done();
    }
    this.flight = {
      from: this.camera.position.clone(), to: to.clone(), fromLook, toLook: toLook.clone(),
      fromFov: this.camera.fov, toFov, start: performance.now(), done
    };
  }

  private updateFlight(now: number) {
    const f = this.flight!;
    const t = Math.min((now - f.start) / 1000 / FLY_SECONDS, 1);
    const k = t * t * (3 - 2 * t); // 頭尾放慢
    this.camera.position.lerpVectors(f.from, f.to, k);
    this.camera.lookAt(new THREE.Vector3().lerpVectors(f.fromLook, f.toLook, k));
    this.camera.fov = f.fromFov + (f.toFov - f.fromFov) * k;
    this.camera.updateProjectionMatrix();
    if (t < 1) return;
    this.flight = null;
    f.done();
  }

  // 每格依按著的鍵走一步：方向跟著視線（只取水平），撞牆沿牆滑；腳下是街區（墊高的人行道）時眼睛跟著抬高
  // 怪獸血條與倒數（S126）：自己變的優先，不然是別人變的那隻；整數有變才發
  private emitKaijuHud() {
    const k = this.kaiju;
    let s: { left: number; hp: number; mine: boolean; name: string; energy: number; npc: boolean; titan: boolean; cool: number } | null = null;
    if (k) s = { left: kaijuLeft(k.until, Date.now()), hp: k.hp, mine: true, name: '', energy: k.energy, npc: false, titan: k.titan, cool: k.titan ? Math.ceil(k.vent) : 0 }; // cool：蒸氣爆發還要冷卻幾秒（S188）
    else for (const [id, p] of this.peers) if (p.kaiju && p.state.kaiju > 0) s = { left: p.state.kaiju, hp: p.state.kaijuHp, mine: false, name: p.name.textContent ?? '', energy: 0, npc: npcKaijuOwner(id) !== null, titan: p.state.titan, cool: 0 };
    const key = s ? `${Math.ceil(s.left)}|${Math.round(s.hp)}|${s.mine}|${s.name}|${Math.round(s.energy * 50)}|${s.npc}|${s.titan}|${s.cool}` : '';
    if (key === this.kaijuHudSent) return;
    this.kaijuHudSent = key;
    this.events.kaiju?.(s);
  }

  // 秘技變身（S126）：走路、活著、不在載具、車站、纜車、頂樓、聖地面板時才行；模型還沒載好不理
  private startKaiju(titan = false) {
    if(!titan&&this.suburbs&&(this.boating||inSea(this.suburbs,this.eye))){this.startSeaPilot();return;} // 海上變成海怪（S145；巨人的秘技不算）
    const kit = this.kaijuKit;
    if (!kit || this.kaiju || this.mode !== 'walk' || this.flight || this.driving || this.inVehicle || this.railWalk || this.gondolaWalk || this.tower || this.dead !== null || this.riteView) return;
    if ([...this.peers.values()].some((p) => p.state.kaiju > 0)) return this.events.kaijuBusy?.(); // 同時只能一個人變身
    this.stopAiming();
    this.tumble = null;
    this.jumpY = this.jumpV = 0;
    if (titan && !this.titanKit) return; // 巨人模型還沒載好
    const rig = titan ? makeTitan(this.titanKit!) : makeKaiju(kit);
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    const heading = this.pixelOn ? Math.PI : Math.atan2(look.x, look.z);
    const beam = makeBeam();
    this.kaiju = { until: Date.now() + KAIJU_SECONDS * 1000, rig, heading, breath: false, beam, tick: 0, boom: 0, to: null, hp: KAIJU_HP, hurtAt: 0, dying: null, killer: null, energy: titan ? 0 : 1, held: false, drained: false, stomp: 0, foot: 1, titan, vent: 0, show: 0, killHow: 'rocket' };
    this.scene.add(rig.root, beam);
    const base = this.suburbs?.base;
    const ap = this.highway?.airport;
    const stands = ap ? JET_STANDS.map((v) => ({ ...ap.world(ap.u0 + 13, v), heading: ap.stand.heading })) : [];
    // 軍隊從軍事基地出動（S128）；機場停三架戰鬥機給別人開（S126；使用者 2026-11-12 要留在機場、打爆馬上補）
    // 巨人（S197，使用者 2026-11-26）：不派軍隊與現代載具，改由身邊冒出來的鉤索兵（updateScouts）在牠四周飛
    this.army = titan ? null : spawnArmy({ x: this.eye.x, z: this.eye.z, height: KAIJU_HEIGHT }, Math.random, stands, base?.stands ?? []);
    setKaijuPose(rig, 'roar');
    if (this.hovered !== null) this.setHovered(null);
    if (titan) {
      // 變身那一刻：落雷劈下來、以變身點為中心大爆炸（倒樓、人車照爆炸算）；別人看到他變成巨人時自己畫落雷（titanArrival）
      const at = new THREE.Vector3(this.eye.x, this.groundAt(this.eye, 0), this.eye.z);
      this.titanArrival(at, rig);
      this.titanBlast(at, TITAN_ARRIVAL_R);
    }
  }

  // 巨人登場的樣子（S188）：落雷、一圈火球、蒸氣，巨人從地上長出來（scale 由 0.1 漲回 1，walkKaiju／updatePeers 照 rig.root.userData.born）
  private titanArrival(at: THREE.Vector3, rig: KaijuRig) {
    const bolt = makeBolt(at);
    this.scene.add(bolt);
    this.bolts.push({ group: bolt, age: 0 });
    this.boom(at.clone().setY(at.y + 1), TITAN_ARRIVAL_R); // 火球蓋滿整個爆炸範圍（使用者：以變身點為中心涵蓋大範圍）
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const d = i % 2 ? TITAN_ARRIVAL_R * 0.4 : TITAN_ARRIVAL_R * 0.8;
      this.boom(new THREE.Vector3(at.x + Math.cos(a) * d, at.y + 0.5, at.z + Math.sin(a) * d), 3);
    }
    this.titanSteam(at, 40, 6);
    rig.root.userData.born = performance.now();
  }

  // 巨人變身的音樂（使用者 2026-11-26）：只給在城裡走動的人。城裡出現一個還沒播過的活巨人（自己變身、別人變身、電腦巨人）就從頭播；
  // 巨人都消失或被打倒（倒地動畫中也算）就淡出 TITAN_FADE 秒再停；自己離開城市（回俯瞰）直接停。
  // 不綁在 titanArrival：那裡只在別人剛變身 3 秒內收到才觸發，畫面卡一點就漏掉。
  // 別人的巨人一時沒收到狀態（網路抖、分頁卡）等 TITAN_GONE_MS 才算消失，不然會淡出又當成新的巨人從頭播（實測抓到）；被打倒馬上算
  private titanHeard = new Map<string, number>(); // 巨人 → 最後一次看到它活著（performance.now）
  private updateTitanTheme() {
    const now = performance.now(), k = this.kaiju;
    const seen = new Map<string, boolean>(); // 這格看到的巨人 → 活著
    for (const [id, p] of this.peers) if (p.state.kaiju > 0 && p.state.titan) seen.set(String(id), p.state.kaijuHp > 0);
    if (k?.titan) seen.set(`me:${k.until}`, k.dying === null && k.hp > 0);
    const fresh: string[] = [];
    for (const [key, alive] of seen) {
      if (!alive) this.titanHeard.delete(key);
      else { if (!this.titanHeard.has(key)) fresh.push(key); this.titanHeard.set(key, now); }
    }
    for (const [key, at] of this.titanHeard) if (!seen.has(key) && now - at > TITAN_GONE_MS) this.titanHeard.delete(key);
    if (this.mode !== 'walk') return stopTitanTheme();
    if (fresh.length) playTitanTheme();
    else if (!this.titanHeard.size && titanThemePlaying()) fadeOutTitanTheme();
  }

  // ── 鉤索兵（S197，使用者 2026-11-26）：城裡有巨人時，從玩家身邊冒出一隊穿披風的 NPC，用鉤索在巨人身上與四周建築之間來回盪；
  // 不攻擊巨人，巨人的爆炸（變身、蒸氣爆發，自己的與別人的）炸得死，死了一陣子從玩家身邊補。只是畫面，每台電腦各自算。
  // shortcut：不同步（大家看到的位置不一樣）、穿得過建築、打不到也不擋人車、2D 不畫
  private squads = new Map<string, { scouts: Scout[]; views: Map<number, ScoutView>; spots: { x: number; y: number; z: number }[]; spotsIn: number }>();
  private nextScout = 1;

  private titanFrames(): [string, TitanFrame][] {
    const frame = (rig: KaijuRig): TitanFrame => {
      const s = rig.root.scale.x, p = rig.root.position;
      return { x: p.x, y: p.y, z: p.z, height: KAIJU_HEIGHT * s, radius: TITAN_BODY_R * s };
    };
    const out: [string, TitanFrame][] = this.liveTitans().map(([id, p]) => [String(id), frame(p.kaiju)]);
    const k = this.kaiju;
    if (k?.titan && k.hp > 0 && k.dying === null) out.push([`me:${k.until}`, frame(k.rig)]);
    return out;
  }

  private updateScouts(dt: number) {
    const titans = PLAY && this.resKit && this.mode === 'walk' && !this.pixelOn ? this.titanFrames() : [];
    this.updateUniforms(titans.length > 0);
    const live = new Set(titans.map(([key]) => key));
    for (const key of [...this.squads.keys()]) if (!live.has(key)) this.dropSquad(key);
    for (const [key, t] of titans) {
      // 從玩家身邊冒出來；自己就是巨人時從牠腳邊旁一段距離
      const from = this.kaiju ? { x: t.x + 18, y: t.y, z: t.z } : { x: this.eye.x, y: this.feet(), z: this.eye.z };
      let sq = this.squads.get(key);
      if (!sq) {
        sq = { scouts: spawnScouts(from, t, SCOUT_COUNT, this.nextScout, Math.random), views: new Map(), spots: [], spotsIn: 0 };
        this.nextScout += SCOUT_COUNT;
        this.squads.set(key, sq);
      }
      if ((sq.spotsIn -= dt) <= 0) { sq.spots = this.scoutSpots(t); sq.spotsIn = 1; }
      for (let i = 0; i < sq.scouts.length; i++) {
        let s = sq.scouts[i]!;
        if (s.dead !== null && s.dead > SCOUT_RESPAWN) {
          const old = sq.views.get(s.id);
          if (old) { this.dropScoutView(old); sq.views.delete(s.id); }
          s = sq.scouts[i] = spawnScout(from, t, this.nextScout++, Math.random);
        }
        if (!this.paused) stepScout(s, t, sq.spots, this.groundAt(s.pos, s.pos.y) + AVATAR_HEIGHT * 0.5, dt, Math.random);
        let v = sq.views.get(s.id);
        if (!v) {
          const made = this.makeScoutView(s.id);
          if (!made) continue;
          sq.views.set(s.id, (v = made));
        }
        this.placeScout(s, t, v, dt);
      }
    }
  }

  // 附近建築朝巨人那面、四分之三高的點（倒了的不算）
  private scoutSpots(t: TitanFrame) {
    const out: { x: number; y: number; z: number }[] = [];
    for (const b of this.layout?.buildings ?? []) {
      if (b.floors <= 0 || this.collapses.has(b.key)) continue;
      const dx = t.x - b.x, dz = t.z - b.z, d = Math.hypot(dx, dz);
      if (d > SCOUT_AREA || d < 1e-6) continue;
      const k = (b.size / 2 + 0.3) / d;
      out.push({ x: b.x + dx * k, y: this.groundAt(b) + b.floors * FLOOR_HEIGHT * 0.75, z: b.z + dz * k });
    }
    return out;
  }

  // 居民同一套 Kenney 角色換成鉤索兵的衣服（dressNpc 'scout'）；飛的時候播 fall、死了播 die 一次
  private makeScoutView(id: number): ScoutView | null {
    const kit = this.resKit?.[id % this.resKit.length];
    if (!kit) return null;
    const root = cloneSkinned(kit.scene);
    root.scale.setScalar(kit.scale);
    root.rotation.order = 'YXZ';
    dressNpc(root, 'scout');
    const mixer = new THREE.AnimationMixer(root);
    const clip = (name: string) => mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, name)!);
    clip('fall').play();
    const die = clip('die');
    die.setLoop(THREE.LoopOnce, 1);
    die.clampWhenFinished = true;
    const rope = scoutRope();
    this.scene.add(root, rope);
    return { root, mixer, die, rope, gas: Math.random() * 0.1, dead: false };
  }

  private placeScout(s: Scout, t: TitanFrame, v: ScoutView, dt: number) {
    v.root.position.set(s.pos.x, s.pos.y - AVATAR_HEIGHT * 0.5, s.pos.z);
    const flat = Math.hypot(s.vel.x, s.vel.z);
    if (s.dead === null) {
      if (flat > 0.3) v.root.rotation.y = Math.atan2(s.vel.x, s.vel.z);
      v.root.rotation.x = Math.min(1, Math.hypot(flat, s.vel.y) / ODM_MAX_SPEED) * 0.9; // 飛越快身體越往前趴
    } else if (!v.dead) {
      v.dead = true;
      v.root.rotation.x = 0;
      v.mixer.stopAllAction();
      v.die.play();
    }
    v.root.visible = s.dead === null || s.dead < SCOUT_DEAD_KEEP;
    v.mixer.update(dt);
    const at = s.dead === null ? hookPoint(s, t) : null;
    v.rope.visible = !!at;
    if (at) aimRope(v.rope, new THREE.Vector3(s.pos.x, s.pos.y, s.pos.z), new THREE.Vector3(at.x, at.y, at.z));
    // 腰後噴瓦斯（同玩家的 odmGasJets，量少一點）
    if (s.dead === null && flat > 3 && (v.gas -= dt) <= 0) {
      v.gas = 0.12;
      this.addPuff(new THREE.Vector3(s.pos.x - s.vel.x * 0.03, s.pos.y, s.pos.z - s.vel.z * 0.03), 0.05, 0.6, '#f4f2ee');
    }
  }

  private blastScoutsAt(at: { x: number; y: number; z: number }, r: number) {
    for (const sq of this.squads.values()) blastScouts(sq.scouts, at, r);
  }

  private dropScoutView(v: ScoutView) {
    v.mixer.stopAllAction();
    this.scene.remove(v.root, v.rope);
    v.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      if (o.name.startsWith('head-mesh')) return; // 頭的幾何、材質與居民模板共用（同郊區 NPC）
      o.geometry.dispose();
      if (o.userData.sharedMap) return void (o.material as THREE.Material).dispose(); // 徽章貼圖整頁共用，只放材質
      releaseCanvasMaps(o.material);
    });
  }

  private dropSquad(key: string) {
    const sq = this.squads.get(key);
    if (!sq) return;
    for (const v of sq.views.values()) this.dropScoutView(v);
    this.squads.delete(key);
  }

  private clearScouts() {
    for (const key of [...this.squads.keys()]) this.dropSquad(key);
    this.updateUniforms(false);
  }

  // 玩家也換上鉤索兵的衣服（S197，使用者 2026-11-26）：城裡有巨人時，自己與別人走路的角色（巨人本人除外）換裝，巨人都不見了換回來。
  // 每台電腦照自己看到的巨人換，不用另外同步。角色被丟掉前（dropAvatar／dropPeerRig）先換回來，原本的身體才跟著釋放（審查抓到：不然每上下車漏一份）
  private uniforms = new Map<THREE.Object3D, () => void>();
  private updateUniforms(on: boolean) {
    const want = new Set<THREE.Object3D>();
    if (on) {
      if (!this.kaiju && this.avatar) want.add(this.avatar.root);
      for (const p of this.peers.values()) if (!p.kaiju && p.rig) want.add(p.rig.root);
    }
    for (const [root, undo] of this.uniforms) if (!want.has(root)) { undo(); this.uniforms.delete(root); }
    for (const root of want) if (!this.uniforms.has(root)) this.uniforms.set(root, wearOutfit(root, 'scout'));
  }

  private takeOffUniform(root: THREE.Object3D) {
    this.uniforms.get(root)?.();
    this.uniforms.delete(root);
  }

  // 巨人長大：變身後 TITAN_GROW 秒從 0.1 長到原大（先快後慢）
  private titanGrow(rig: KaijuRig) {
    const born = rig.root.userData.born as number | undefined;
    if (born === undefined) return;
    const t = Math.min(1, (performance.now() - born) / 1000 / TITAN_GROW);
    rig.root.scale.setScalar(0.1 + 0.9 * (1 - (1 - t) ** 3));
    if (t >= 1) delete rig.root.userData.born;
  }

  // 蒸氣爆發的樣子（自己與別人共用）：照半徑的大火球加一圈蒸氣
  private ventFx(at: THREE.Vector3, r: number) {
    this.blastScoutsAt(at, r); // 別人的巨人爆發：自己這邊的鉤索兵也炸得到（S197）
    this.boom(at.clone().setY(at.y + 1), r);
    this.titanSteam(at, 30, r);
  }

  // 冒蒸氣：在 at 四周 n 團白煙，散到 spread 那麼開
  private titanSteam(at: { x: number; y: number; z: number }, n: number, spread: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * spread;
      this.addPuff(new THREE.Vector3(at.x + Math.cos(a) * d, at.y + 0.5 + Math.random() * KAIJU_HEIGHT * 0.6, at.z + Math.sin(a) * d), 0.2 + Math.random() * 0.25, 2.5, '#f2efea');
    }
  }

  // 以 at 為中心、半徑 r 的大爆炸（S188：變身、蒸氣爆發）：範圍內的建築與城外地標往外倒，人車照爆炸算（explode 帶半徑；
  // 自己是巨人不會被炸），軍隊炸爛；同步：倒樓走 cl、中心的火球走 bm
  private titanBlast(at: THREE.Vector3, r: number, npc = false) {
    const away = (x: number, z: number) => Math.atan2(x - at.x, z - at.z);
    for (const b of this.layout?.buildings ?? []) {
      if (b.floors <= 0 || this.collapses.has(b.key)) continue;
      if (Math.hypot(b.x - at.x, b.z - at.z) < r + b.size / 2) this.collapse(b.key, null, true, away(b.x, b.z));
    }
    for (const [key, lm] of this.landmarks) if (!this.collapses.has(key) && Math.hypot(lm.x - at.x, lm.z - at.z) < r + lm.r) this.collapse(key, null, true, away(lm.x, lm.z));
    if (npc) { // 電腦巨人：不算誰的、不傷玩家（使用者要拿鉤索去砍牠），居民照倒
      this.boom(at.clone().setY(at.y + 0.5));
      for (const id of blastTargets(at, this.residentTargets(), r)) this.hitResident(id, false);
    } else this.explode(at.clone().setY(at.y + 0.5), 'rocket', false, r, 'titan');
    this.blastGround(at, r);
    this.blastScoutsAt(at, r);
    if (this.army) for (const u of blastUnits(this.army, { x: at.x, y: 0, z: at.z }, r)) this.boom(new THREE.Vector3(u.x, this.groundAt(u, 0) + u.y + 0.5, u.z));
    this.shake = Math.max(this.shake, SHAKE);
  }

  // 爆炸範圍裡全部毀掉（S188 使用者：以自己為中心、範圍內全部破壞，不是部分）：工單大樓由 titanBlast 推倒，其他離地的東西
  // （高架、鐵路、市政大樓、夜店、住家、樹、路燈）用兩個跟爆炸一樣大的破洞整片挖掉（holes.ts：離地 0.3 以上、上下各 3，
  // 兩個疊起來挖到離地約 12），地面整片燒黑，撒一堆碎塊；城裡沒有怪獸了一起補回來（同光束打的洞）
  private blastGround(at: THREE.Vector3, r: number) {
    this.patchCityHoles();
    const g = this.groundAt(at, 0);
    for (const y of [3.3, 9.3]) addHole({ x: at.x, y: g + y, z: at.z }, r);
    this.addScar(new THREE.Vector3(at.x, g + PLATE_TOP + 0.02, at.z), new THREE.Vector3(0, 1, 0), r);
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * r;
      const p = new THREE.Vector3(at.x + Math.cos(a) * d, g + 1 + Math.random() * 5, at.z + Math.sin(a) * d);
      const v = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(2 + Math.random() * 4).setY(2 + Math.random() * 4);
      this.debris.push({ p, v, s: 0.3 + Math.random() * 0.5, spin: new THREE.Euler(Math.random() * 3, Math.random() * 3, 0), rest: false });
    }
  }

  // ── 鉤索裝置（S188，使用者：有人變巨人時大家的武器變成鉤索、砍後頸一刀斃命）──
  // 有沒有：自己不是巨人、城裡有活著的別人變的巨人、走路、不在載具裡、不是 2D
  private odmGear() {
    return !this.kaiju && !this.pixelOn && this.mode === 'walk' && !this.inVehicle && !this.driving && this.dead === null && this.liveTitans().length > 0;
  }

  private liveTitans() {
    return [...this.peers].filter(([, p]) => p.kaiju?.titan && p.state.kaijuHp > 0) as [number, Peer & { kaiju: KaijuRig }][];
  }

  // 巨人後頸：頭骨頭（脖子底）往後、往上一點
  private napeOf(rig: KaijuRig) {
    rig.root.updateMatrixWorld(true);
    const h = rig.root.rotation.y;
    const s = rig.root.scale.x;
    return rig.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(-Math.sin(h) * 1.2 * s, 0.6 * s, -Math.cos(h) * 1.2 * s));
  }

  // 繩子、釘點、落點提示、後頸標記、雙刀：第一次用到才建（不受霧、畫在最上層，遠處也看得清楚）
  private odmView() {
    if (this.odmFx) return this.odmFx;
    const glow = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });
    const ropeGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    ropeGeo.translate(0, 0.5, 0);
    ropeGeo.rotateX(Math.PI / 2); // 沿 +z 長，lookAt 對準釘點
    const steel = new THREE.MeshLambertMaterial({ color: '#3d4147' }); // 鋼索：深灰、一般受光（2026-11-25 使用者：太粗、像光）
    const rope = new THREE.Mesh(ropeGeo, steel);
    const ball = new THREE.SphereGeometry(1, 12, 8);
    const tip = new THREE.Mesh(ball, steel);
    const aim = new THREE.Mesh(ball, glow('#5cff7a', 0.85));
    for (const m of [rope, tip, aim]) {
      m.frustumCulled = false;
      if (m === aim) m.renderOrder = 5;
      m.visible = false;
      this.scene.add(m);
    }
    this.odmFx = { rope, tip, aim, napes: [], blades: [makeBlade(), makeBlade()], aimAt: 0 };
    for (const b of this.odmFx.blades) this.scene.add(b);
    return this.odmFx;
  }

  private dropOdmView() {
    const fx = this.odmFx;
    if (!fx) return;
    for (const o of [fx.rope, fx.tip, fx.aim, ...fx.napes, ...fx.blades]) dropModel(this.scene, o);
    this.odmFx = null;
  }

  // 每格：有巨人時手上換成刀，巨人不見了換回原本的；畫落點提示、後頸標記
  private updateOdmGear() {
    const on = this.odmGear();
    if (on && this.weapon !== 'knife') {
      this.stopAiming();
      this.odmPrevWeapon = this.weapon;
      this.reloading = null;
      this.weapon = 'knife';
      this.emitWeapon();
    } else if (!on && this.odmPrevWeapon !== null) {
      if (this.weapon === 'knife') this.weapon = this.odmPrevWeapon;
      this.odmPrevWeapon = null;
      this.emitWeapon();
    }
    if (!on && !this.odm) {
      if (this.odmFx) this.dropOdmView();
      return;
    }
    const fx = this.odmView();
    // 後頸：每隻活著的巨人一顆會跳的紅點
    const titans = this.liveTitans();
    while (fx.napes.length < titans.length) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff3b2f', transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
      m.frustumCulled = false;
      m.renderOrder = 5;
      this.scene.add(m);
      fx.napes.push(m);
    }
    const pulse = 0.7 + Math.sin(performance.now() / 150) * 0.2;
    fx.napes.forEach((m, i) => {
      const t = titans[i];
      m.visible = !!t;
      if (t) m.position.copy(this.napeOf(t[1].kaiju));
      m.scale.setScalar(pulse);
    });
    // 落點提示：準心射線每 0.1 秒算一次，綠＝射得到、紅＝太遠
    const now = performance.now();
    if (now - fx.aimAt > 100) {
      fx.aimAt = now;
      const t = on && this.look.isLocked && !this.paused ? this.hookTarget(ODM_RANGE * 2) : null;
      fx.aim.visible = !!t;
      if (t) {
        fx.aim.position.copy(t.at);
        (fx.aim.material as THREE.MeshBasicMaterial).color.set(t.at.distanceTo(this.eye) <= ODM_RANGE ? '#5cff7a' : '#ff5a4a');
      }
    }
    if (fx.aim.visible) fx.aim.scale.setScalar(Math.max(0.15, fx.aim.position.distanceTo(this.camera.position) * 0.008)); // 遠近看起來一樣大
  }

  // 準心射線打到哪：建築、高架、地面（city、郊區群組）與巨人身上，最近的那個
  private hookTarget(range: number): { at: THREE.Vector3; on: { id: number; off: THREE.Vector3 } | null } | null {
    this.raycaster.setFromCamera(SCREEN_CENTER, this.camera);
    const { origin, direction } = this.raycaster.ray;
    this.raycaster.far = range + THIRD_DISTANCE;
    const hit = this.raycaster.intersectObjects(this.suburbGroup ? [this.city, this.suburbGroup] : [this.city], true).find((h) => h.object.visible && !(h.object instanceof THREE.Sprite));
    this.raycaster.far = Infinity;
    let best: { at: THREE.Vector3; on: { id: number; off: THREE.Vector3 } | null } | null = hit ? { at: hit.point, on: null } : null;
    let near = hit?.distance ?? Infinity;
    for (const [id, p] of this.liveTitans()) {
      const d = rayKaiju(origin, direction, { ...p.shown, y: this.groundAt(p.shown, 0) });
      if (d === null || d >= near) continue;
      near = d;
      const at = origin.clone().addScaledVector(direction, d);
      best = { at, on: { id, off: p.kaiju.root.worldToLocal(at.clone()) } };
    }
    return best;
  }

  private startOdm() {
    this.odm ??= { vel: new THREE.Vector3(0, 0, 0), anchor: null, rope: 0, on: null, slash: null };
    this.jumpY = this.jumpV = 0;
    return this.odm;
  }

  // 右鍵射釘：射中就以那點為圓心，當下的距離是繩長；站在地上（或屋頂）射的話先往釘點拉一下，直接盪起來
  private fireHook() {
    if (!this.odmGear() || this.tower || !this.look.isLocked) return;
    const t = this.hookTarget(ODM_RANGE);
    if (!t || t.at.distanceTo(this.eye) > ODM_RANGE) return;
    const grounded = !this.odm || this.odm.vel.lengthSq() < 0.01;
    const o = this.startOdm();
    o.anchor = t.at;
    o.on = t.on;
    o.slash = null;
    o.rope = t.at.distanceTo(this.eye);
    if (grounded) o.vel.copy(t.at).sub(this.eye).normalize().multiplyScalar(HOOK_YANK);
  }

  // 放開右鍵：繩子收掉，照當下的速度（切線）飛出去
  private releaseHook() {
    if (!this.odm || this.odm.slash) return; // 往後頸拉的那條是左鍵射的，放開右鍵不影響
    this.odm.anchor = null;
    this.odm.on = null;
  }

  // 空中擋人的立體方塊：每棟建築照總樓層高（藍圖樓層也擋；倒塌中照瓦礫高）、市政大樓、夜店、住家（外框記起來）、城外地標
  private odmStatic = new WeakMap<THREE.Object3D, { box: Box; bottom: number; top: number }>();
  private odmSolids() {
    const r = PLAYER_RADIUS;
    const out: { box: Box; bottom: number; top: number }[] = [];
    for (const b of this.layout?.buildings ?? []) {
      if (b.floors <= 0) continue;
      const g = this.groundAt(b, 0) + PLATE_TOP;
      const top = this.collapses.has(b.key) ? this.roofTop(b) : g + b.floors * FLOOR_HEIGHT;
      const h = b.size / 2 + r;
      out.push({ box: { minX: b.x - h, maxX: b.x + h, minZ: b.z - h, maxZ: b.z + h }, bottom: -Infinity, top });
    }
    for (const o of [this.hallObj, this.clubObj, this.homeView?.root]) {
      if (!o) continue;
      let s = this.odmStatic.get(o);
      if (!s) {
        const bb = new THREE.Box3().setFromObject(o);
        this.odmStatic.set(o, (s = { box: { minX: bb.min.x - r, maxX: bb.max.x + r, minZ: bb.min.z - r, maxZ: bb.max.z + r }, bottom: -Infinity, top: bb.max.y }));
      }
      out.push(s);
    }
    for (const [key, lm] of this.landmarks) if (!this.collapses.has(key)) out.push({ box: grow([lm.box], { x: r, z: r })[0]!, bottom: -Infinity, top: lm.y + lm.top });
    return out;
  }

  // 腳在 (x, y, z) 時身體（腳到頭 EYE_HEIGHT）碰不碰到；起點本來就在裡面的不算（被推進去、剛重建，免得卡死）
  private odmBlocked(solids: { box: Box; bottom: number; top: number }[], x: number, y: number, z: number) {
    const e = this.eye;
    const feet = e.y - EYE_HEIGHT;
    const inside = (s: { box: Box; bottom: number; top: number }, px: number, py: number, pz: number) =>
      px > s.box.minX && px < s.box.maxX && pz > s.box.minZ && pz < s.box.maxZ && py < s.top && py + EYE_HEIGHT > s.bottom;
    return solids.some((s) => inside(s, x, y, z) && !inside(s, e.x, feet, e.z));
  }

  // 巨人身體當一根直立圓柱（TITAN_BODY_R，到身高八成）：碰到就推到圓柱外、往內的速度消掉
  private pushOffTitans(pos: THREE.Vector3, vel: THREE.Vector3, feet: number) {
    for (const [, p] of this.liveTitans()) {
      const c = p.kaiju.root.position;
      if (feet > c.y + KAIJU_HEIGHT * 0.8) continue;
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d >= TITAN_BODY_R || d < 1e-6) continue;
      pos.x = c.x + (dx / d) * TITAN_BODY_R;
      pos.z = c.z + (dz / d) * TITAN_BODY_R;
      const inward = (vel.x * dx + vel.z * dz) / d;
      if (inward < 0) {
        vel.x -= (dx / d) * inward;
        vel.z -= (dz / d) * inward;
      }
    }
  }

  // 左鍵對著後頸：往後頸射一條新的繩子，快速收繩拉過去，到了自動砍（flyOdm）。
  // 是盪過去之後的最後一擊（2026-11-25 使用者：在地上就能瞄準後頸拉過去殺掉太怪）：要已經在空中、離後頸 NAPE_HOOK 內、
  // 在巨人背後 NAPE_BACK 內、準心對準 NAPE_AIM 內
  private hookNape(): boolean {
    if (!this.odmGear() || !this.look.isLocked || !this.odm || this.odm.vel.lengthSq() < 0.01) return false;
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    for (const [id, p] of this.liveTitans()) {
      const nape = this.napeOf(p.kaiju);
      const h = p.kaiju.root.rotation.y;
      const back = new THREE.Vector3(-Math.sin(h), 0, -Math.cos(h));
      const fromNape = this.eye.clone().sub(nape).setY(0);
      if (nape.distanceTo(this.eye) > NAPE_HOOK || back.angleTo(fromNape) > NAPE_BACK || look.angleTo(nape.clone().sub(this.camera.position)) > NAPE_AIM) continue;
      const o = this.startOdm();
      o.anchor = nape;
      o.on = { id, off: p.kaiju.root.worldToLocal(nape.clone()) };
      o.rope = nape.distanceTo(this.eye);
      o.slash = { id, left: 5 };
      return true;
    }
    return false;
  }

  private dropOdm() {
    this.odm = null;
    if (this.odmFx) this.odmFx.rope.visible = this.odmFx.tip.visible = false;
  }

  // 空中：stepOdm（右鍵往釘點拉、Shift 往視線噴氣）；水平撞比自己高的建築就停那個方向，
  // 落到地面結束（落到屋頂停著，等下一次射釘或空白鍵跳下）
  private flyOdm(dt: number) {
    const o = this.odm!;
    if (o.on) {
      const p = this.peers.get(o.on.id);
      if (p?.kaiju?.titan) o.anchor = p.kaiju.root.localToWorld(o.on.off.clone()); // 釘在巨人身上：跟著他動
      else [o.anchor, o.on] = [null, null];
    }
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    const [fw, st] = moveInput(this.keys);
    const steer = (fw || st) && !this.paused ? moveDir(look, fw, st) : null;
    const pos = this.eye;
    const feet = pos.y - EYE_HEIGHT;
    const floor = this.heliFloor({ x: pos.x, z: pos.z, y: feet });
    if (o.slash) {
      const t = this.peers.get(o.slash.id)?.kaiju;
      if (!t || !o.anchor || (o.slash.left -= dt) <= 0) o.slash = null;
      else if (this.napeOf(t).distanceTo(pos) <= NAPE_REACH) {
        // 拉到了：砍下去、繩子放開、往後彈開
        this.hitKaiju(o.slash.id, 'knife');
        this.markHit(o.slash.id);
        this.attackAt = performance.now() / 1000;
        for (let i = 0; i < 16; i++) this.addPuff(this.napeOf(t).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)), 0.15, 1.5, '#f2efea');
        o.vel.copy(this.napeOf(t).sub(pos).normalize()).multiplyScalar(-3).setY(4);
        [o.anchor, o.on, o.slash] = [null, null, null];
      }
    }
    const solids = this.odmSolids();
    let gasOn = false; // 這格有沒有在噴氣、收繩（噴的瓦斯多一點）
    const perched = !o.anchor && o.vel.lengthSq() < 1e-6 && (feet - floor < 0.05 || this.odmBlocked(solids, pos.x, feet - 0.05, pos.z));
    if (perched && this.keys.has('Space')) o.vel.set(look.x * 4, 6, look.z * 4); // 屋頂上空白鍵跳下去
    if (!this.paused && !(perched && !o.vel.lengthSq())) {
      const gas = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? look : null;
      gasOn = !!gas || (!!o.anchor && this.keys.has('Space'));
      // 往後頸那條（左鍵射的）：沿繩子直直拉過去，不擺盪（2026-11-25 使用者：瞄到就直接拉過去，不要再被盪走）
      const zip = o.slash && o.anchor ? o.vel.copy(o.anchor).sub(pos).normalize().multiplyScalar(ZIP_SPEED) : null;
      const r = zip
        ? { pos: { x: pos.x + zip.x * dt, y: feet + zip.y * dt, z: pos.z + zip.z * dt }, vel: zip, rope: o.rope }
        : stepOdm({ x: pos.x, y: feet, z: pos.z }, o.vel, o.anchor && { x: o.anchor.x, y: o.anchor.y - EYE_HEIGHT, z: o.anchor.z }, o.rope, { steer, reel: !!o.anchor && (this.keys.has('Space') || !!o.slash), gas }, dt);
      o.rope = r.rope;
      o.vel.set(r.vel.x, r.vel.y, r.vel.z);
      // 立體碰撞（2026-11-25 使用者：會穿過巨人與所有建築）：x、z、y 分開試，擋住的那個方向不動、速度歸零＝沿表面滑；
      // 從上面落到頂上就停在頂上（y 被擋、往下的速度歸零）
      const a = this.walkArea!;
      const nx = THREE.MathUtils.clamp(r.pos.x, a.minX, a.maxX);
      const nz = THREE.MathUtils.clamp(r.pos.z, a.minZ, a.maxZ);
      if (!this.odmBlocked(solids, nx, feet, pos.z)) pos.x = nx;
      else o.vel.x = 0;
      if (!this.odmBlocked(solids, pos.x, feet, nz)) pos.z = nz;
      else o.vel.z = 0;
      let y = r.pos.y;
      if (this.odmBlocked(solids, pos.x, y, pos.z)) {
        y = feet;
        o.vel.y = 0;
      }
      this.pushOffTitans(pos, o.vel, y);
      const ground = this.heliFloor({ x: pos.x, z: pos.z, y: feet });
      if (y <= ground) {
        y = ground;
        o.vel.y = Math.max(0, o.vel.y);
        if (!o.anchor) {
          o.vel.set(0, 0, 0);
          // 落地：回到一般走路；落在高架路面上也是（2026-11-25 使用者回報掉到高架上卡住：原本當成屋頂停著，只能射釘或跳下去）
          if (ground - this.groundAt(pos, 0) < 0.5 || this.onDeck(ground, pos)) {
            pos.y = ground + EYE_HEIGHT;
            this.dropOdm();
          }
        }
      }
      if (this.odm) pos.y = y + EYE_HEIGHT;
    }
    this.odmGasJets(dt, !!gasOn);
    // 繩子：從腰拉到釘點，有粗細、發亮
    const fx = this.odmView();
    const anchor = this.odm?.anchor ?? null;
    fx.rope.visible = fx.tip.visible = !!anchor;
    if (anchor) {
      const from = pos.clone().setY(pos.y - EYE_HEIGHT * 0.5);
      fx.rope.position.copy(from);
      fx.rope.lookAt(anchor);
      const w = Math.max(0.022, from.distanceTo(this.camera.position) * 0.0012); // 約 8 公分，離鏡頭遠才稍微粗一點免得看不見
      fx.rope.scale.set(w, w, from.distanceTo(anchor));
      fx.tip.position.copy(anchor);
      fx.tip.scale.setScalar(0.12);
    }
    this.firstPerson = false;
    this.camera.position.copy(this.viewpoint(look, this.airBoxes(this.feet())));
    const fov = walkFov(this.camera.aspect) * 1.1; // 空中視角寬一點
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const v = this.odm?.vel;
    this.myPose = performance.now() / 1000 - this.attackAt < PUNCH_SECONDS ? 'punch' : this.odm ? 'fall' : 'idle';
    this.updateAvatar(v && Math.hypot(v.x, v.z) > 0.5 ? { x: v.x, z: v.z } : null, dt);
    this.updateSigns();
  }

  // 立體機動裝置噴瓦斯（2026-11-25 使用者：飛的時候後方要像進擊的巨人那樣噴瓦斯前進）：腰後兩管往飛行反方向噴白氣，
  // Shift 噴氣、空白鍵收繩時噴得多又大；停在屋頂上不噴。shortcut：只有自己看得到（別人那邊沒同步）
  private odmGasT = 0;
  private odmGasJets(dt: number, boost: boolean) {
    const o = this.odm;
    if (!o || this.paused) return;
    const speed = o.vel.length();
    if (speed < 1.5 && !boost) return;
    this.odmGasT -= dt;
    if (this.odmGasT > 0) return;
    this.odmGasT = boost ? 0.02 : 0.05;
    const back = speed > 0.1 ? o.vel.clone().normalize().negate() : this.camera.getWorldDirection(new THREE.Vector3()).negate();
    const side = new THREE.Vector3(-back.z, 0, back.x).normalize();
    const waist = this.eye.clone().setY(this.eye.y - EYE_HEIGHT * 0.45);
    for (const s of [-1, 1]) {
      const at = waist.clone().addScaledVector(back, 0.2).addScaledVector(side, s * 0.07);
      // 每團往後拉開一點，連起來像一道噴流
      for (let k = 0; k < (boost ? 3 : 2); k++) {
        const p = at.clone().addScaledVector(back, k * 0.12 + Math.random() * 0.06);
        this.addPuff(p, (boost ? 0.06 : 0.04) + k * 0.02, boost ? 0.9 : 0.6, '#f4f2ee');
      }
    }
  }

  // 蒸氣爆發（S188，巨人的左鍵）：按住蓄力（energy 0→1，VENT_CHARGE 秒蓄滿、全身發紅冒煙），放開照蓄力的半徑在腳下 titanBlast；
  // 爆發後 VENT_COOLDOWN 秒才能再蓄，VENT_SHOW 秒內 to 帶爆發中心（kb）讓別人畫蒸氣
  private ventTitan(dt: number) {
    const k = this.kaiju!;
    const r = k.rig;
    k.vent = Math.max(0, k.vent - dt);
    k.show = Math.max(0, k.show - dt);
    if (!k.show) k.to = null;
    const charging = k.held && !this.paused && k.vent <= 0;
    if (charging) {
      k.energy = Math.min(1, k.energy + dt / VENT_CHARGE);
      if (Math.random() < dt * 20) this.titanSteam(r.root.position, 1, 3);
    } else if (k.energy > 0) {
      if (k.energy >= VENT_MIN && !this.paused) {
        const at = r.root.position.clone();
        this.titanBlast(at, ventRadius(k.energy));
        this.ventFx(at, ventRadius(k.energy));
        k.to = at;
        k.show = VENT_SHOW;
        k.vent = VENT_COOLDOWN;
      }
      k.energy = 0;
    }
    k.breath = charging && k.energy > 0;
    r.glow.emissiveIntensity = k.energy * (0.8 + Math.sin(performance.now() / 60) * 0.2) + (k.show ? 0.6 : 0);
  }

  // 變回人（時間到、回俯瞰）：站在怪獸腳下，推出建築
  private endKaiju() {
    const k = this.kaiju;
    if (!k) return;
    dropKaiju(k.rig);
    disposeBeam(k.beam);
    this.kaiju = null;
    this.army = null; // 軍隊撤退（畫的東西由 drawArmy 收掉）
    if (this.hp <= 0) { // 保險：變身中人形的血不該被扣（被打死變回人的那條路在呼叫之後才設 0）
      this.hp = MAX_HP;
      this.events.hp(this.hp, false);
    }
    if (this.mode === 'walk') this.settle();
  }

  // ── 電腦控制的怪獸（S129，使用者要求：反過來的秘技叫出一隻，無差別隨機攻擊建築、行人、軍隊、玩家）──
  // 召喚的人的分頁算（跟變身時的軍隊一樣），狀態併在自己的狀態裡送 nk；每個人（含自己）在 peers 放一位編號 npcKaijuId 的假怪獸，
  // 畫面、射擊、爆炸、鎖定、拆樓的 hold、血條都照「別人變的怪獸」那套走；打牠的打擊照這個編號送給召喚的人（CityView → hitNpcKaiju）

  // 走路、活著時才叫得出來；城裡已經有怪獸（自己變的、別人變的、別人叫的）不行
  private summonKaiju(titan = false) {
    if (!titan && this.mode === 'walk' && this.dead === null && this.nearBeach && this.seaLife) { this.seaLife.request(this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 'leviathan' : 'kraken'); return; }
    if (!this.kaijuKit || (titan && !this.titanKit) || this.npc || this.anyKaiju() || this.mode !== 'walk' || this.dead !== null || !this.walkArea) return;
    if ([...this.peers.values()].some((p) => p.state.kaiju > 0)) return this.events.kaijuBusy?.();
    const look = this.pixelOn ? new THREE.Vector3(0, 0, -1) : this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const a = this.walkArea;
    // 在面前 45（約 170 公尺）出現、面向召喚的人
    const raw = {x:THREE.MathUtils.clamp(this.eye.x + look.x * 45, a.minX, a.maxX),z:THREE.MathUtils.clamp(this.eye.z + look.z * 45, a.minZ, a.maxZ)};
    const {x,z}=this.suburbs?keepAshore(this.suburbs,raw,3,false):raw;
    this.npc = {
      id: npcKaijuId(this.connId ?? 0), until: Date.now() + KAIJU_SECONDS * 1000, x, z, heading: Math.atan2(this.eye.x - x, this.eye.z - z),
      hp: KAIJU_HP, hurtAt: 0, dying: null, energy: 1, breath: false, drained: false, to: null, tick: 0, boom: 0, stomp: 0, foot: 1, prey: null, focus: 0, sent: 0,
      titan, vent: NPC_VENT_EVERY,
    };
    const ap = this.highway?.airport;
    const stands = ap ? JET_STANDS.map((v) => ({ ...ap.world(ap.u0 + 13, v), heading: ap.stand.heading })) : [];
    this.army = titan ? null : spawnArmy({ x, z, height: KAIJU_HEIGHT }, Math.random, stands, this.suburbs?.base?.stands ?? []); // 軍隊照樣出動打牠（巨人不派，S197）
    // 電腦巨人登場的爆炸也要破壞（2026-11-25 使用者）：同自己變身的 titanBlast，照電腦巨人的規則不傷玩家；
    // 落雷火球由 updatePeers 看到牠剛出現時畫（召喚的人自己也是），倒樓照 cl 送給別人
    if (titan) this.titanBlast(new THREE.Vector3(x, this.groundAt({ x, z }, 0), z), TITAN_ARRIVAL_R, true);
  }

  private endNpc() {
    const n = this.npc;
    if (!n) return;
    this.npc = null;
    this.removePeer(n.id);
    if (!this.kaiju) this.army = null;
  }

  private npcWire(): NpcKaiju {
    const n = this.npc!;
    return { x: n.x, z: n.z, heading: n.heading, left: kaijuLeft(n.until, Date.now()), hp: n.hp, breath: n.to, titan: n.titan };
  }

  // 收到的（或自己算的）電腦怪獸換成一位假的在線怪獸的狀態：照別人變身時送的格式組好再走一次 parsePeer
  private npcPeerState(k: NpcKaiju): PeerState | null {
    const b = k.breath;
    return parsePeer({ m: 'walk', x: k.x, z: k.z, h: k.heading, kj: Math.max(k.left, 0.01), kh: k.hp, kb: b ? [b.x, b.y, b.z] : undefined, kt: k.titan ? 1 : undefined }, CAR_VARIANTS);
  }

  // 打到電腦怪獸（自己叫的直接扣、別人叫的送給他；S129）
  private hitKaiju(id: number, w: Weapon) {
    if (id === this.npc?.id) this.hitNpcKaiju(w);
    else this.hits.push({ to: id, w });
  }

  /** 自己召喚的電腦怪獸被打（S129，CityView 收別人的打擊也走這裡）：同變身怪獸只有玩家打得痛，打光就倒。 */
  hitNpcKaiju(w: Weapon, cop = false) {
    const n = this.npc;
    if (!n || cop || n.dying !== null) return;
    if (n.titan) { // 巨人（S188）：只有刀（砍後頸，距離由砍的人那邊量）一刀就倒，其他打不痛
      if (w === 'knife') [n.hp, n.dying] = [0, 0];
      return;
    }
    n.hp = Math.max(0, n.hp - kaijuDamage(w, WEAPONS[w].damage));
    n.hurtAt = performance.now() / 1000;
    if (!n.hp) n.dying = 0;
  }

  // 那個人變的怪獸（他自己）或他叫的電腦怪獸的編號；都沒有是 undefined（倒樓的 hold 用）
  private kaijuOf(owner: number): number | undefined {
    if ((this.peers.get(owner)?.state.kaiju ?? 0) > 0) return owner;
    return this.peers.get(npcKaijuId(owner))?.kaiju ? npcKaijuId(owner) : undefined;
  }

  // 這個人送的軍隊還算不算數：他在變身或他叫了電腦怪獸
  private armyHost(owner: number) {
    if (owner === (this.connId ?? 0) && this.npc) return !!this.army; // 自己叫的
    return !!(this.peers.get(owner)?.kaiju || this.peers.get(npcKaijuId(owner))?.kaiju);
  }

  // 每格：時間到或被打死就收掉；沒目標或盯太久就換一個，離太遠走過去（一路踩壞），夠近就停下來噴（能量規則同玩家，用光要等充滿）
  private stepNpc(dt: number) {
    const n = this.npc!;
    if (kaijuLeft(n.until, Date.now()) <= 0) return this.endNpc();
    const ground = this.groundAt(n, 0);
    if (n.dying !== null) {
      [n.breath, n.to] = [false, null];
      if ((n.dying += dt) >= KAIJU_DEATH) {
        this.explode(new THREE.Vector3(n.x, ground + 2, n.z), 'rocket', true, BLAST_RADIUS, 'blast');
        return this.endNpc();
      }
    } else {
      if (performance.now() / 1000 - n.hurtAt > KAIJU_REGEN_DELAY) n.hp = Math.min(KAIJU_HP, n.hp + KAIJU_REGEN * dt);
      let aim = n.prey?.at() ?? null;
      if (!aim || (n.focus -= dt) <= 0) {
        n.prey = this.pickNpcPrey(n);
        n.focus = NPC_KAIJU_FOCUS;
        aim = n.prey?.at() ?? null;
      }
      const dx = aim ? aim.x - n.x : 0;
      const dz = aim ? aim.z - n.z : 0;
      const dist = Math.hypot(dx, dz);
      const reach = n.titan ? NPC_TITAN_REACH : NPC_KAIJU_REACH; // 巨人不噴，要走到旁邊踩、爆發
      const near = !!aim && dist < reach;
      if (aim) {
        const turn = Math.atan2(dx, dz) - n.heading;
        n.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 3);
      }
      if (aim && !near && this.walkArea) {
        const a = this.walkArea;
        const step = Math.min((n.titan ? TITAN_WALK : KAIJU_WALK) * dt, dist - reach);
        n.x = THREE.MathUtils.clamp(n.x + (dx / dist) * step, a.minX, a.maxX);
        n.z = THREE.MathUtils.clamp(n.z + (dz / dist) * step, a.minZ, a.maxZ);
        if (this.suburbs) Object.assign(n, keepAshore(this.suburbs,n,3,false));
        this.trample(n, n, dt, false);
      }
      if (n.titan) {
        // 電腦巨人（S188）：走到目標旁就蒸氣爆發（拆樓、炸居民與軍隊，不傷玩家），冷卻 NPC_VENT_EVERY；爆發後 VENT_SHOW 秒 to 帶中心，大家照它畫
        n.vent -= dt;
        if (n.to && n.vent < NPC_VENT_EVERY - VENT_SHOW) n.to = null;
        if (aim && dist < NPC_VENT_RANGE && n.vent <= 0) { // 走近就放（只等走到 reach 的話，身體先把目標樓踩倒、換下一個，永遠放不出來）
          const at = new THREE.Vector3(n.x, ground, n.z);
          this.titanBlast(at, NPC_VENT_R, true);
          n.to = at;
          n.vent = NPC_VENT_EVERY;
        }
      }
      n.breath = !n.titan && near && !n.drained && n.energy >= BREATH_MIN; // 巨人不噴
      n.energy = stepEnergy(n.energy, n.breath, dt);
      if (n.breath && n.energy <= 0) [n.breath, n.drained] = [false, true];
      if (n.drained && n.energy >= 1) n.drained = false;
      if (n.breath && aim) {
        // 從嘴巴噴：模型在的話照頭的位置（同變身怪獸），不然抓身高八成五
        const rig = this.peers.get(n.id)?.kaiju;
        const fwd = new THREE.Vector3(Math.sin(n.heading), 0, Math.cos(n.heading));
        let mouth = new THREE.Vector3(n.x, ground + KAIJU_HEIGHT * 0.85, n.z);
        if (rig) {
          rig.root.updateMatrixWorld(true);
          mouth = rig.head.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, KAIJU_HEIGHT * 0.12);
        }
        const dir = aim.clone().sub(mouth).normalize();
        const len = Math.min(rayGround(mouth, dir) ?? Infinity, BREATH_RANGE);
        n.to = mouth.clone().addScaledVector(dir, len);
        this.beamFx(n, mouth, dir, len, n.to, dt, true);
      } else if (!n.titan) n.to = null;
      if (this.army && !this.kaiju) this.fireArmy(stepArmy(this.army, { x: n.x, z: n.z, height: KAIJU_HEIGHT }, dt), ground);
      this.armyGround({ x: n.x, z: n.z });
    }
    // 跟收到別人的一樣每 SEND_EVERY 更新一次那位假怪獸（approach 平滑、motionOf 量走路速度）
    if ((n.sent -= dt) > 0) return;
    n.sent = SEND_EVERY;
    const st = this.npcPeerState(this.npcWire());
    if (st) this.setPeer(n.id, NPC_KAIJU_NAME, AVATARS[0]!, st);
  }

  // 無差別：建築（含城外地標）、行人（居民群眾）、軍隊、玩家（走路、開車的別人與自己）各一類，pickPrey 先挑類別再挑近的
  private pickNpcPrey(from: { x: number; z: number }) {
    type Prey = { x: number; z: number; at: () => THREE.Vector3 | null };
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const blocks: Prey[] = (this.layout?.buildings ?? [])
      .filter((b) => b.floors > 0 && !this.collapses.has(b.key)) // 藍圖樓層也算（S188 起踩得倒；原本只算蓋好的，測試庫幾乎沒有，常挑到玩家）
      .map((b) => ({ x: b.x, z: b.z, at: () => (this.collapses.has(b.key) ? null : v(b.x, this.groundAt(b, 0) + 1, b.z)) }));
    for (const [key, lm] of this.landmarks) if (!this.collapses.has(key)) blocks.push({ x: lm.x, z: lm.z, at: () => (this.collapses.has(key) ? null : v(lm.x, lm.y + 1, lm.z)) });
    const walkers: Prey[] = this.residentTargets().map((r) => ({
      x: r.x, z: r.z,
      at: () => {
        const t = this.residentTargets().find((q) => q.id === r.id);
        return t ? v(t.x, t.y + 0.3, t.z) : null;
      },
    }));
    const units: Prey[] = (this.army?.units ?? []).filter((u) => u.dead === null).map((u) => ({
      x: u.x, z: u.z,
      at: () => {
        const w = this.army?.units.find((q) => q.id === u.id && q.dead === null);
        return w ? v(w.x, this.groundAt(w, 0) + w.y + 0.5, w.z) : null;
      },
    }));
    const players: Prey[] = [...this.peers].filter(([id, p]) => id >= 0 && (p.state.mode === 'walk' || p.state.mode === 'drive') && !p.kaiju && p.state.pose !== 'die').map(([id, p]) => ({
      x: p.shown.x, z: p.shown.z,
      at: () => {
        const q = this.peers.get(id);
        return q && (q.state.mode === 'walk' || q.state.mode === 'drive') && q.state.pose !== 'die' ? v(q.shown.x, this.groundAt(q.shown, 0) + 0.3, q.shown.z) : null;
      },
    }));
    const meOk = () => this.mode === 'walk' && this.dead === null && !this.aboard;
    if (meOk()) players.push({ x: this.eye.x, z: this.eye.z, at: () => (meOk() ? v(this.eye.x, this.feet() + 0.3, this.eye.z) : null) });
    // 玩家只有 NPC_PLAYER_CHANCE 的機率被挑（2026-11-25 使用者：不能以我為優先，不然一直面對我）
    return pickPrey<Prey>(Math.random() < NPC_PLAYER_CHANCE ? [blocks, walkers, units, players] : [blocks, walkers, units], from, Math.random);
  }

  // 變身中：WASD 走（3D 照視線、2D 往北），Shift 跑；不被建築、人車擋（50 公尺），範圍照走路；鏡頭在背後高處
  private walkKaiju(dt: number) {
    const k = this.kaiju!;
    const left = kaijuLeft(k.until, Date.now());
    if (left <= 0) return this.endKaiju();
    // 兩個人幾乎同時變身（還沒收到對方的狀態）：晚變身的（剩比較多秒）讓，一樣多連線編號大的讓
    const me = this.connId ?? 0;
    if ([...this.peers].some(([id, p]) => p.state.kaiju > 0 && (p.state.kaiju < left - 1 || (Math.abs(p.state.kaiju - left) <= 1 && id < me)))) {
      this.endKaiju();
      return this.events.kaijuBusy?.();
    }
    // 被玩家打死（S126）：播倒地動畫 KAIJU_DEATH 秒，變回人倒地（照一般死亡、復活；擊殺算打最後一下的人）
    if (k.dying !== null) {
      k.dying += dt;
      k.breath = false;
      k.beam.visible = false;
      k.to = null;
      setKaijuPose(k.rig, 'death');
      k.rig.mixer.update(dt);
      if (k.dying < KAIJU_DEATH) return;
      const by = k.killer;
      this.endKaiju();
      this.hp = 0;
      this.events.hp(0, true);
      return this.die('hit', { by, how: k.killHow });
    }
    if (performance.now() / 1000 - k.hurtAt > KAIJU_REGEN_DELAY) k.hp = Math.min(KAIJU_HP, k.hp + KAIJU_REGEN * dt);
    const [fw, st] = moveInput(this.keys);
    const look = this.pixelOn ? new THREE.Vector3(0, 0, -1) : this.camera.getWorldDirection(new THREE.Vector3());
    const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const pos = this.eye;
    const moving = (fw || st) && !this.paused && !!this.walkArea;
    if (moving) {
      const m = moveDir(look, fw, st);
      const a = this.walkArea!;
      const step = (k.titan ? (running ? TITAN_RUN : TITAN_WALK) : running ? KAIJU_RUN : KAIJU_WALK) * dt;
      pos.x = THREE.MathUtils.clamp(pos.x + m.x * step, a.minX, a.maxX);
      pos.z = THREE.MathUtils.clamp(pos.z + m.z * step, a.minZ, a.maxZ);
      if (this.suburbs) { const shore = keepAshore(this.suburbs,pos,3,false); pos.x=shore.x;pos.z=shore.z; }
      const turn = Math.atan2(m.x, m.z) - k.heading;
      k.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * (k.titan ? 1.5 : 4)); // 巨人轉身也慢
    }
    const ground = this.groundAt(pos, 0);
    pos.y = ground + EYE_HEIGHT;
    const r = k.rig;
    r.root.position.set(pos.x, ground, pos.z);
    r.root.rotation.set(0, k.heading, 0);
    // 剛變身先吼一聲（攻擊動作播完一次）才走；噴光束時張嘴（停在攻擊動作最後一格）
    const roaring = r.pose === 'roar' && r.actions.roar.time < r.actions.roar.getClip().duration * 0.95;
    if (k.breath && !this.paused) setKaijuPose(r, 'roar');
    else if (!roaring) setKaijuPose(r, moving ? (running ? 'run' : 'walk') : 'idle');
    r.mixer.update(dt);
    this.titanGrow(r);
    if (moving) this.trample(k, this.eye, dt, running);
    if (k.titan) this.ventTitan(dt);
    else this.breathe(dt);
    if (this.army && !this.paused) this.fireArmy(stepArmy(this.army, { x: pos.x, z: pos.z, height: KAIJU_HEIGHT }, dt), ground);
    this.armyGround({ x: pos.x, z: pos.z });
    if (!this.pixelOn) {
      const kc = k.titan ? TITAN_CAM : KAIJU_CAM;
      const head = new THREE.Vector3(pos.x, ground + KAIJU_HEIGHT * kc.look, pos.z);
      const flat = new THREE.Vector3(look.x, 0, look.z).normalize();
      const cam = head.clone().addScaledVector(flat, -kc.back);
      cam.y = Math.max(head.y + kc.up - look.y * kc.back, this.groundAt(cam, 0) + 1);
      this.camera.position.copy(cam);
      const fov = walkFov(this.camera.aspect);
      if (this.camera.fov !== fov) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
    }
    this.myPose = 'idle';
    this.updateSigns();
  }

  // 走過去就踩壞（S126 使用者要求）：身體碰到的建築倒塌，每一步在腳下留焦坑，踩到高架、軌道、車站就踩穿（addScar → breakDeck）
  private trample(k: { stomp: number; foot: number; heading: number; titan?: boolean }, pos: { x: number; z: number }, dt: number, running: boolean) {
    if ((k.stomp -= dt) > 0) return;
    k.stomp = (running ? 0.25 : 0.45) * (k.titan ? 2.2 : 1); // 一步多久（巨人步子慢，S188）
    const at = { x: pos.x, y: this.groundAt(pos, 0), z: pos.z, heading: k.heading };
    for (const b of this.layout?.buildings ?? []) {
      if (b.floors <= 0 || this.collapses.has(b.key)) continue;
      if (kaijuDistance({ x: b.x, y: at.y + 1, z: b.z }, at) < b.size / 2) this.collapse(b.key, null, true, k.heading);
    }
    // 城外地標（聖地、基地）：身體碰到就倒
    for (const [key, lm] of this.landmarks) if (!this.collapses.has(key) && kaijuDistance({ x: lm.x, y: at.y + 1, z: lm.z }, at) < lm.r) this.collapse(key, null, true, k.heading);
    // 左右腳輪流：身體中段往兩側
    k.foot = -k.foot;
    const side = { x: Math.cos(k.heading) * 1.6 * k.foot, z: -Math.sin(k.heading) * 1.6 * k.foot };
    const fwd = { x: Math.sin(k.heading) * 1.5, z: Math.cos(k.heading) * 1.5 };
    this.scarBelow(new THREE.Vector3(at.x + side.x + fwd.x, at.y + 5, at.z + side.z + fwd.z));
  }

  // 光束吐息（S126）：從頭往準心（3D）或游標（2D）噴；沿線打到的建築全倒（倒到變回人才長回來，見 collapse 的 hold），
  // 終點每 BREATH_BOOM 秒炸一次（人、車、警察照火箭算）；面向噴的方向
  private breathe(dt: number) {
    const k = this.kaiju!;
    const r = k.rig;
    // 能量（S126）：按著而且有能量才噴；用光就停，要放開充到 BREATH_MIN 才能再噴
    if (!k.held || this.paused) k.breath = false;
    else if (!k.breath && k.energy >= BREATH_MIN && !k.drained) k.breath = true;
    if (!k.held) k.drained = false;
    // 噴的時候扣；放開才充（用光後一直按著不會充，也不會自己再噴）
    if (k.breath || !k.held) k.energy = stepEnergy(k.energy, k.breath, dt);
    if (k.breath && k.energy <= 0) [k.breath, k.drained] = [false, true];
    r.glow.emissiveIntensity = k.breath ? 1.6 + Math.sin(performance.now() / 40) * 0.4 : 0.6;
    if (!k.breath || this.paused) {
      k.beam.visible = false;
      k.to = null;
      return;
    }
    r.root.updateMatrixWorld(true);
    const mouth = this.pixelOn
      ? new THREE.Vector3().copy(kaijuMouth({ ...r.root.position, heading: k.heading }))
      : r.head.getWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3(Math.sin(k.heading), 0, Math.cos(k.heading));
    if (!this.pixelOn) mouth.addScaledVector(fwd, KAIJU_HEIGHT * 0.12);
    // 瞄哪：3D 是畫面中央準心對到的建築、地面或遠方；2D 是游標的地面
    let aim: THREE.Vector3;
    // 準心（游標）對到軍隊的車、飛機就瞄那台的中心（2026-11-12 使用者回報：只看建築、地面的話瞄的是飛機後面的地面，
    // 光束從嘴巴出去有視差、要掃過去才打得到）
    if (this.pixelOn) {
      const cursor = this.pixelPoint();
      const u = cursor && this.armyNear(cursor);
      const c = cursor && pixelSurfacePoint(cursor, p => this.pixelHeight(p, this.groundAt(p, 0)));
      aim = u ?? (c ? new THREE.Vector3(c.x, this.groundAt(c, 0), c.z) : mouth.clone().addScaledVector(fwd, 30).setY(r.root.position.y));
    } else {
      this.raycaster.setFromCamera(SCREEN_CENTER, this.camera);
      const { origin, direction } = this.raycaster.ray;
      const hit = this.raycaster.intersectObjects(this.layers.filter((l) => l.pickable).map((l) => l.mesh), false)[0];
      const g = rayGround(origin, direction);
      const d = Math.min(hit?.distance ?? Infinity, g ?? Infinity, BREATH_RANGE + KAIJU_CAM.back);
      aim = this.armyOnRay(origin, direction, d) ?? origin.clone().addScaledVector(direction, d);
    }
    const dir = aim.clone().sub(mouth);
    const turn = Math.atan2(dir.x, dir.z) - k.heading;
    k.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 3);
    if (this.pixelOn) {
      // 轉向後重新取嘴部：像素圖、命中射線與光束都採相同方向格，沒有一格的骨架落差。
      r.root.rotation.y = k.heading;
      mouth.copy(kaijuMouth({ ...r.root.position, heading: k.heading }));
      dir.copy(aim).sub(mouth);
    }
    dir.normalize();
    // 光束一路穿過建築，停在地面或最遠距離
    const g = this.pixelOn ? rayTerrain(mouth, dir, BREATH_RANGE, p => this.groundAt(p, 0)) : rayGround(mouth, dir);
    const len = Math.min(g ?? Infinity, BREATH_RANGE);
    const end = mouth.clone().addScaledVector(dir, len);
    k.to = end;
    placeBeam(k.beam, mouth, end, performance.now() / 1000);
    this.beamFx(k, mouth, dir, len, end, dt);
  }

  // 光束打到的東西（S126；S129 電腦怪獸也用，npc 時終點的爆炸照警察的火箭算：不算誰的、擊殺沒有兇手）：
  // 沿線的建築、城外地標倒，穿過的路面燒壞，軍隊被打爆，終點每 BREATH_BOOM 秒炸一次
  private beamFx(k: { tick: number; boom: number; heading: number }, mouth: THREE.Vector3, dir: THREE.Vector3, len: number, end: THREE.Vector3, dt: number, npc = false) {
    if ((k.tick -= dt) <= 0) {
      k.tick = BREATH_TICK;
      this.raycaster.set(mouth, dir);
      this.raycaster.far = len;
      const pickable = this.layers.filter((l) => l.pickable);
      for (const h of this.raycaster.intersectObjects(pickable.map((l) => l.mesh), false)) {
        const b = h.instanceId !== undefined ? pickable.find((l) => l.mesh === h.object)?.owners[h.instanceId] : undefined;
        if (b) this.collapse(b.key, null, true, k.heading);
      }
      // 城外地標（聖地、基地）：光束穿過外框就倒
      for (const [key, lm] of this.landmarks) {
        const h = !this.collapses.has(key) && rayBox({ x: mouth.x, y: mouth.y - lm.y, z: mouth.z }, dir, lm.box, lm.top);
        if (h && h.dist < len) this.collapse(key, null, true, k.heading);
      }
      // 光束穿過的高架橋面、軌道、路面也燒壞（建築以外的）
      for (const h of this.raycaster.intersectObject(this.city, true).slice(0, 6)) {
        const n = this.scarFace(h);
        if (n) this.addScar(h.point, n);
      }
      this.raycaster.far = Infinity;
    }
    if (this.army) {
      const g0 = this.groundAt(mouth, 0);
      for (const u of beamHits(this.army, { x: mouth.x, y: mouth.y - g0, z: mouth.z }, dir, len, 2)) this.boom(new THREE.Vector3(u.x, g0 + u.y + 0.5, u.z));
    }
    if ((k.boom -= dt) <= 0) {
      k.boom = BREATH_BOOM;
      this.explode(end, 'rocket', npc, BLAST_RADIUS, 'beam');
      if (this.army) for (const u of blastUnits(this.army, { x: end.x, y: end.y - this.groundAt(end, 0), z: end.z }, 4)) this.boom(new THREE.Vector3(u.x, this.groundAt(u, 0) + u.y + 0.5, u.z));
    }
  }

  // 軍隊開火（S126）：砲彈、飛彈走警用火箭（爆炸照樣炸到旁邊的人車、不算誰犯罪、同步給別人看），步槍只畫彈道
  private fireArmy(shots: ReturnType<typeof stepArmy>, ground: number) {
    for (const s of shots) {
      const g = this.groundAt(s.from, 0);
      const from = new THREE.Vector3(s.from.x, g + s.from.y, s.from.z);
      const to = new THREE.Vector3(s.to.x, ground + s.to.y, s.to.z);
      if (s.kind === 'bullet') {
        this.addTracer(from, to);
        if (Math.random() < 0.3) this.impact(to, from.clone().sub(to).normalize(), 'metal');
      } else this.launch(from, to, false, true, s.kind === 'shell'); // 坦克打砲彈、飛彈車與飛機打飛彈
    }
  }

  /** 自己變身時打自己的軍隊，CityView 放進狀態的 ar（別人照著畫）；沒變身是 null。 */
  armySnapshot(): ArmyWire | null {
    return this.army ? packArmy(this.army) : null;
  }

  /** 別人變身時打他的軍隊（S126）：照他送的畫；null 是沒有（收掉）。 */
  setPeerArmy(id: number, units: UnitView[] | null) {
    if (units) this.peerArmies.set(id, units);
    else this.peerArmies.delete(id);
  }

  /** 自己變身時，別人開走自己軍隊裡的車（S126）：他送的 av 由 driveUnit 驗（先到先得、要在旁邊才搶得到）。 */
  armyDrive(from: number, av: unknown) {
    if (this.army && av !== undefined) driveUnit(this.army, from, av);
    // 平常開走基地的車（S128）：編號 BASE_RIDE 起；不是就收掉（下車、變身打仗時）
    const slots = this.baseSlots();
    const ok = Array.isArray(av) && (av.length === 6 || av.length === 7) && av.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e4);
    const slot = ok ? (av[0] as number) - BASE_RIDE : -1;
    if (ok && !(av as number[])[5] && Number.isInteger(slot) && DRIVABLE.includes(slots[slot]?.kind as UnitKind)) { // 墜毀的最後一則不畫（不然墜毀點留一架完好的）
      const [, x, lift, z, heading, , turret = heading] = av as number[];
      this.peerBaseRides.set(from, { slot, x: x!, lift: Math.max(0, lift!), z: z!, heading: heading!, turret: turret! });
    } else this.peerBaseRides.delete(from);
  }

  // 基地停車位（S128）：出動的軍隊停的加上給玩家開的戰鬥機，索引同 drawArmy 的 base:i、平常開走的 BASE_RIDE + i
  private baseSlots() {
    const b = this.suburbs?.base;
    return b ? [...b.stands, ...b.parkedJets] : [];
  }

  // 基地停著的載具（沒人開走、沒人變身時才在）擋人擋車（S128）；停車位都朝大門（軸向），外框照朝向換長寬
  private baseParkedBoxes(radius: number): Box[] {
    if (this.anyKaiju()) return [];
    return this.baseSlots().flatMap((st, i) => {
      if (this.baseSlotTaken(i)) return [];
      const [l, w] = PARKED_HALF[st.kind];
      const ns = Math.abs(Math.cos(st.heading)) > 0.5;
      const hx = (ns ? w : l) + radius;
      const hz = (ns ? l : w) + radius;
      return [{ minX: st.x - hx, maxX: st.x + hx, minZ: st.z - hz, maxZ: st.z + hz }];
    });
  }
  private baseParkedSig = '';

  // 停車位 i 有人開走了（自己或別人）
  private baseSlotTaken(i: number) {
    const r = this.armyRide;
    return (r?.owner === BASE_OWNER && r.id === BASE_RIDE + i) || [...this.peerBaseRides.values()].some((v) => v.slot === i);
  }

  // 走路時旁邊能開的軍隊的車（S126）：別人變身時他軍隊裡的坦克、飛彈車、機場停著的戰鬥機，沒人開、沒被打爆
  private nearArmyUnit(): { owner: number; u: UnitView } | null {
    if (this.mode !== 'walk' || this.kaiju || this.driving || this.inVehicle || this.railWalk || this.gondolaWalk || this.tower || this.dead !== null) return null;
    let best: { owner: number; u: UnitView } | null = null;
    let bestDist = ARMY_ENTER;
    // 平常：基地停著的坦克、飛彈車、戰鬥機（S128；有人變身時這些變成出動的軍隊，照下面那套）
    if (!this.anyKaiju())
      this.baseSlots().forEach((st, i) => {
        const d = Math.hypot(st.x - this.eye.x, st.z - this.eye.z);
        if (!DRIVABLE.includes(st.kind) || d >= bestDist || this.baseSlotTaken(i)) return;
        [best, bestDist] = [{ owner: BASE_OWNER, u: { id: BASE_RIDE + i, kind: st.kind, x: st.x, y: 0, z: st.z, heading: st.heading, dead: false, driver: null, parked: true } }, d];
      });
    // 自己召喚的電腦怪獸（S129）的軍隊也開得到（2026-11-13 使用者回報機場的戰鬥機開不了）
    const own: [number, UnitView[]][] = this.npc && this.army ? [[this.connId ?? 0, parseArmy(packArmy(this.army)) ?? []]] : [];
    for (const [owner, list] of [...this.peerArmies, ...own]) {
      if (!this.armyHost(owner)) continue;
      for (const u of list) {
        if (u.dead || u.driver !== null || !DRIVABLE.includes(u.kind) || (u.kind === 'jet' && !u.parked)) continue;
        const d = Math.hypot(u.x - this.eye.x, u.z - this.eye.z);
        if (d < bestDist) [best, bestDist] = [{ owner, u }, d];
      }
    }
    return best;
  }

  // 上去開（S126）：先自己開起來，同時送 av 給變身的人；別人先搶到的話 rideArmy 會讓自己下來
  private boardArmy({ owner, u }: { owner: number; u: UnitView }) {
    this.stopAiming();
    const kind = u.kind as 'tank' | 'missile' | 'jet';
    const g = this.groundAt(u, 0);
    this.armyRide = {
      owner, id: u.id, kind, cool: 0, since: performance.now() / 1000, gone: 0,
      ...(kind === 'jet' ? { plane: { x: u.x, y: g, z: u.z, heading: u.heading, pitch: 0, roll: 0, speed: 0 } } : { drive: { x: u.x, z: u.z, heading: u.heading, speed: 0, slip: 0 } })
    };
    this.heliLook = { yaw: 0, pitch: 0 };
    this.keys.clear();
    this.tumble = null;
    this.jumpY = this.jumpV = 0;
    if (this.hovered !== null) this.setHovered(null);
  }

  // 下來：戰鬥機在空中是跳傘（同小飛機），其他站到車左邊；那台不再送位置，變身的人那邊過 DRIVER_TIMEOUT 交還給電腦
  private leaveArmy() {
    const r = this.armyRide!;
    this.armyRide = null;
    const p = r.plane;
    if (p && p.y - this.groundAt(p, p.y) > 0.05) return this.bailOut({ ...p, vx: Math.sin(p.heading) * p.speed, vz: Math.cos(p.heading) * p.speed } as unknown as HeliState);
    const s = p ?? r.drive!;
    this.keys.clear();
    const side = r.kind === 'jet' ? 2 : 1;
    const at = landingSpot({ x: s.x + Math.cos(s.heading) * side, z: s.z - Math.sin(s.heading) * side }, this.walkBoxes, this.walkArea!);
    this.eye.set(at.x, this.groundAt(at, 0) + EYE_HEIGHT, at.z);
    this.avatar?.root.rotation.set(0, s.heading, 0);
  }

  // 開軍隊的車（S126）：變身結束、變身的人不見了、被別人搶先（確認期過了還不是自己）就當場下來（使用者決定）；被怪獸打爆就陣亡
  private rideArmy(dt: number) {
    const r = this.armyRide!;
    if (r.owner === BASE_OWNER) {
      // 平常開基地的車（S128）：有人變身（基地的車變成出動的軍隊）、別人同時搶同一台而且連線編號比較小就下來
      const me = this.connId ?? Infinity;
      if (this.anyKaiju() || [...this.peerBaseRides].some(([id, v]) => BASE_RIDE + v.slot === r.id && id < me)) return this.leaveArmy();
    }
    const me = this.connId ?? 0;
    const own = r.owner === me && this.npc && this.army; // 開自己召喚的怪獸的軍隊（S129）：直接改自己的 army，不用送
    if (own) {
      const av = this.stateWire().av;
      if (av) driveUnit(this.army!, me, av);
    }
    const list = own ? parseArmy(packArmy(this.army!)) ?? undefined : this.peerArmies.get(r.owner);
    const u = list?.find((v) => v.id === r.id);
    const mine = u?.driver === me;
    if (u?.dead && mine) {
      const s = r.plane ?? { ...r.drive!, y: this.groundAt(r.drive!, 0) };
      this.boom(new THREE.Vector3(s.x, s.y + 0.5, s.z));
      this.armyRide = null;
      return this.die('hit', { by: r.owner, how: 'blast' }); // 開的軍隊載具被打爆
    }
    // 軍隊、怪獸不見了等一下再下來（變身的人卡一下沒送狀態、被當成離線時軍隊會暫時清掉）
    r.gone = r.owner !== BASE_OWNER && (!list || !this.armyHost(r.owner) || !u) ? r.gone + dt : 0;
    // 被別人搶先（變身的人記的是別人）就下來；一直沒確認（變身的人判太遠沒收）等久一點，網路慢的時候確認會晚到
    const lost = r.owner !== BASE_OWNER && u && !mine && (u.driver !== null || performance.now() / 1000 - r.since > ARMY_CLAIM_WAIT);
    if (r.gone > ARMY_GONE_WAIT || u?.dead || lost) return this.leaveArmy();
    if (this.paused) return; // 看面板、手機時停住（同開飛機）
    const [fw, st] = moveInput(this.keys);
    if (r.plane) {
      const climb = (this.keys.has('Space') ? 1 : 0) - (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1 : 0);
      const w = this.walkArea!;
      const bounds = { minX: w.minX - PLANE_ROAM, maxX: w.maxX + PLANE_ROAM, minZ: w.minZ - PLANE_ROAM, maxZ: w.maxZ + PLANE_ROAM };
      this.planeHit = null;
      const step = stepPlane(r.plane, { throttle: Math.sign(fw), turn: -Math.sign(st), climb }, dt, (p, y) => this.heliFloor({ ...p, y }), this.planeBlocked, bounds);
      r.plane = step.state;
      if (step.crashed) {
        const hit = this.planeHit as Building | null;
        if (hit) this.collapse(hit.key, null, true, step.state.heading);
        return this.crashArmy({ by: null, how: 'crash' });
      }
      return this.followHeli(r.plane, dt, JET_CAM);
    }
    // 坦克、飛彈車：跟開車同一套物理（carStep），只在地面那層；車流、別人的車擋（只停不撞開）
    const tr = this.traffic?.state;
    const poses = [...(tr ? tr.cars.map((c) => carPose(tr, c)) : []), ...this.peerPoses('drive', 0)];
    const input: DriveInput = { throttle: Math.sign(fw), steer: -Math.sign(st), handbrake: this.keys.has('Space'), t: performance.now() / 1000 };
    const handling = r.kind === 'tank' ? TANK_DRIVE : MISSILE_DRIVE;
    const steps = Math.ceil(dt / DRIVE_STEP);
    for (let i = 0; i < steps; i++) {
      const { hit, state } = this.carStep(r.drive!, input, dt / steps, 0, false, poses, handling, this.suburbs?.base?.barrier);
      r.drive = state;
      if (hit !== null) break;
    }
    const d = r.drive!;
    this.followHeli({ ...d, y: this.groundAt(d, 0) }, dt, TANK_CAM);
    if (r.kind === 'tank') {
      // 砲塔朝準心（3D 是鏡頭水平方向、2D 是游標）；每秒最多轉 TURRET_RATE，不會瞬間甩過去
      const look = this.camera.getWorldDirection(new THREE.Vector3());
      const c = this.pixelOn ? this.pixelPoint() : null;
      const want = c ? Math.atan2(c.x - d.x, c.z - d.z) : Math.atan2(look.x, look.z);
      const cur = r.turret ?? d.heading;
      const diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
      r.turret = cur + Math.sign(diff) * Math.min(Math.abs(diff), TURRET_RATE * dt);
    }
  }

  // 開的戰鬥機墜毀（撞到、被炸）：爆炸、送最後一則 av 讓變身的人記成打爆，人陣亡
  private crashArmy(kill: Kill) {
    const r = this.armyRide!;
    const s = r.plane!;
    this.boom(new THREE.Vector3(s.x, s.y + 0.3, s.z));
    this.myBooms.push([Math.round(s.x * 100) / 100, Math.round((s.y + 0.3) * 100) / 100, Math.round(s.z * 100) / 100]);
    const crash = [r.id, s.x, Math.max(0, s.y - this.groundAt(s, 0)), s.z, s.heading, 1];
    if (r.owner === (this.connId ?? 0) && this.npc && this.army) driveUnit(this.army, r.owner, crash); // 自己召喚的怪獸的軍隊直接記墜毀（S129）
    else this.armyCrash = crash;
    this.armyRide = null;
    this.die('hit', kill);
  }

  // 自己軍隊裡的單位中心（世界座標）與瞄得到的半徑：飛的大一點（遠、小、在動）
  private armyCenters() {
    return (this.army?.units ?? []).filter((u) => u.dead === null).map((u) => ({
      at: new THREE.Vector3(u.x, this.groundAt(u, 0) + u.y + 0.5, u.z),
      r: u.kind === 'jet' ? 3 : u.kind === 'heli' ? 2.5 : 1.5
    }));
  }

  /** 準心射線（far 以內、比建築地面近）最先對到的軍隊單位中心；沒有是 null。 */
  private armyOnRay(origin: THREE.Vector3, dir: THREE.Vector3, far: number): THREE.Vector3 | null {
    let best: THREE.Vector3 | null = null;
    let bestT = far;
    for (const { at, r } of this.armyCenters()) {
      const t = at.clone().sub(origin).dot(dir);
      if (t <= 0 || t >= bestT || origin.clone().addScaledVector(dir, t).distanceTo(at) > r) continue;
      [best, bestT] = [at, t];
    }
    return best;
  }

  /** 2D：比對游標與載具「畫出來」的位置，飛行高度／山地不能當成平地。 */
  private armyNear(c: { x: number; z: number }): THREE.Vector3 | null {
    let best: THREE.Vector3 | null = null;
    let bestD = Infinity;
    for (const { at, r } of this.armyCenters()) {
      const p = shown(at, this.pixelHeight(at, at.y));
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < r && d < bestD) [best, bestD] = [at, d];
    }
    return best;
  }

  // 開軍隊的車開火（S126，使用者選左鍵發爆炸彈）：坦克一發砲彈、飛彈車兩發、戰鬥機一發，都走玩家的火箭（打怪獸全額、爆炸波及旁邊）
  private armyFire() {
    const r = this.armyRide!;
    const now = performance.now() / 1000;
    if (this.dead !== null || now < r.cool) return;
    r.cool = now + ARMY_FIRE[r.kind];
    if (r.owner === BASE_OWNER) this.crime('gunfire'); // 平常開基地的車開砲算開槍（S128；有怪獸時 crime 本來就不算）
    const s = r.plane ?? { ...r.drive!, y: this.groundAt(r.drive!, 0) };
    const aim = r.kind === 'tank' && r.turret != null ? r.turret : s.heading; // 坦克從砲塔指的方向出砲（S128）
    const f = { x: Math.sin(aim), z: Math.cos(aim) };
    const ahead = r.kind === 'jet' ? 2.6 : 1.4;
    // 坦克、飛彈車的砲口高照砲口那一點的地面（S143 審查：照車身中間的話往上坡開火砲口在坡裡面，同電腦開的 fireArmy）
    const muzzle = { x: s.x + f.x * ahead, z: s.z + f.z * ahead };
    const from = new THREE.Vector3(muzzle.x, (r.plane ? s.y : this.groundAt(muzzle, 0)) + (r.kind === 'tank' ? 0.55 : r.kind === 'missile' ? 0.8 : 0.1), muzzle.z);
    const lock = r.kind === 'jet' ? this.lockShot() : undefined;
    // 戰鬥機鎖上了：飛彈順著機頭（含仰角）出去，飛一段再轉向目標（2026-11-12）；沒鎖照準心直線
    const pitch = r.plane?.pitch ?? 0;
    const nose = new THREE.Vector3(f.x * Math.cos(pitch), Math.sin(pitch), f.z * Math.cos(pitch));
    const to = lock ? from.clone().addScaledVector(nose, 50) : this.rocketTarget(from, s.heading);
    this.launch(from, to, false, false, r.kind === 'tank', lock, r.kind === 'tank' ? 'shell' : 'missile'); // 坦克是砲彈（S128）；飛彈車、戰鬥機是飛彈
    if (r.kind === 'missile') this.launch(from.clone().setY(from.y + 0.3), to.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)), false, false, false, undefined, 'missile');
  }

  // 每格照自己的軍隊與別人的軍隊增減、擺好畫的東西（坦克、士兵、飛彈車、直升機、戰鬥機）
  private drawArmy(dt: number) {
    const want = new Map<string, { kind: UnitKind; x: number; y: number; z: number; heading: number; dead: boolean; driver: number | null; turret?: number }>();
    for (const u of this.army?.units ?? []) want.set(`-1:${u.id}`, { ...u, dead: u.dead !== null });
    for (const [owner, list] of this.peerArmies) {
      if (!this.armyHost(owner)) continue;
      for (const u of list) want.set(`${owner}:${u.id}`, u);
    }
    // 軍事基地（S128）：沒人變身時停著的坦克、飛彈車、直升機、戰鬥機（有人變身就換成出動的軍隊）；衛兵一直站崗，有人闖入就轉向他
    const base = this.suburbs?.base;
    if (base) {
      if (!this.anyKaiju()) this.baseSlots().forEach((st, i) => !this.baseSlotTaken(i) && want.set(`base:${i}`, { kind: st.kind, x: st.x, y: 0, z: st.z, heading: st.heading, dead: false, driver: null }));
      const sig = [...want.keys()].filter((k) => k.startsWith('base:')).join(); // 只看停著的：打怪獸時補兵、殘骸不用重算擋人方框
      if (sig !== this.baseParkedSig) {
        this.baseParkedSig = sig;
        if (this.walkArea) this.updateWalkBoxes(); // 停著的車被開走、開回來、變身打仗：擋人的方框跟著變
      }
      // 平常開走的（S128）：別人的照他送的 av、自己的照下面 mine
      const slots = this.baseSlots();
      for (const [id, v] of this.peerBaseRides) if (this.peers.has(id) && slots[v.slot]) want.set(`pb:${id}`, { kind: slots[v.slot]!.kind, x: v.x, y: v.lift, z: v.z, heading: v.heading, dead: false, driver: id, turret: v.turret });
      const own = this.armyRide;
      if (own?.owner === BASE_OWNER) want.set(`${BASE_OWNER}:${own.id}`, { kind: own.kind, x: 0, y: 0, z: 0, heading: 0, dead: false, driver: this.connId });
      const t = this.guardTarget;
      base.guards.forEach((gd, i) => {
        const st = this.guards[i];
        const dead = st?.down != null;
        // 換新的衛兵（gen 變了）換一個 key：倒地的那個收掉、新的重建（燒黑、倒地姿勢不會留著）
        want.set(`guard:${i}:${st?.gen ?? 0}`, { kind: 'soldier', x: gd.x, y: gd.y, z: gd.z, heading: t && !dead ? Math.atan2(t.x - gd.x, t.z - gd.z) : gd.heading, dead, driver: null });
      });
    }
    const r = this.armyRide;
    const mineKey = r && `${r.owner}:${r.id}`;
    const mine = r && (r.plane ?? { ...r.drive!, y: this.groundAt(r.drive!, 0) });
    if (mineKey && mine && want.has(mineKey)) want.set(mineKey, { ...want.get(mineKey)!, x: mine.x, y: mine.y - this.groundAt(mine, 0), z: mine.z, heading: mine.heading, dead: false });
    for (const [key, v] of this.armyViews) {
      if (want.has(key)) continue;
      this.dropArmyView(v);
      this.armyViews.delete(key);
    }
    for (const [key, u] of want) {
      let v = this.armyViews.get(key);
      // 模型還沒載好時畫的方塊（基地的平常就在，常比模型早建），載好了換掉
      if (v?.fallback && !this.armyKitMissing(v.kind)) {
        this.dropArmyView(v);
        v = undefined;
      }
      if (!v) this.armyViews.set(key, (v = this.makeArmyView(u.kind)));
      const g = this.groundAt(u, 0);
      // 別人的、別人在開的往收到的位置靠（每秒只收十則）；自己算的、自己開的直接放
      const still = key.startsWith('base:') || key.startsWith('guard:');
      const k = still || key === mineKey || (key.startsWith('-1:') && u.driver === null) ? 1 : Math.min(1, dt * 10);
      v.obj.position.x += (u.x - v.obj.position.x) * k;
      v.obj.position.z += (u.z - v.obj.position.z) * k;
      v.obj.position.y = g + u.y;
      v.obj.rotation.order = 'YXZ';
      if (key === mineKey && r?.plane) v.obj.rotation.set(-r.plane.pitch, r.plane.heading, -r.plane.roll);
      else if (u.kind === 'tank' || u.kind === 'missile') {
        // 坦克、飛彈車貼著地形（S143：原本一律水平，上坡車頭插進山裡、車尾懸空）：車頭車尾、左右兩側各量一點，換成抬頭與側傾
        const [fx, fz] = [Math.sin(u.heading), Math.cos(u.heading)];
        const at = (a: number, b: number) => this.groundAt({ x: u.x + fx * a + fz * b, z: u.z + fz * a - fx * b }, 0); // b 往車左側（cos h, −sin h）
        const pitch = Math.atan2(at(ARMY_TILT.len, 0) - at(-ARMY_TILT.len, 0), 2 * ARMY_TILT.len);
        const roll = Math.atan2(at(0, ARMY_TILT.w) - at(0, -ARMY_TILT.w), 2 * ARMY_TILT.w);
        v.obj.rotation.set(-pitch, u.heading, roll);
      } else v.obj.rotation.set(0, u.heading, 0);
      // 砲塔（S128）：自己開的照準心方向轉；別人開的照他 av 送的砲塔方向（2026-11-17 使用者：看得到別人砲塔轉），跟位置一樣平滑跟上；電腦開的、停著的朝車頭
      if (v.turret) {
        const want = key === mineKey && r?.turret != null ? r.turret - u.heading : u.driver !== null && u.turret != null ? u.turret - u.heading : 0; // 沒人開了（電腦接手）不留舊的砲塔方向
        const cur = v.turret.rotation.y;
        v.turret.rotation.y = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * k;
      }
      if (v.rotor && !still) v.rotor.rotation.y += ROTOR_SPEED * dt;
      stepGear(v.gear, u.y, dt); // 戰鬥機離地就收輪
      if (u.dead && !v.burnt) {
        v.burnt = true;
        if (v.rig) setCopPose(v.rig, 'down');
        else v.obj.traverse((o) => o instanceof THREE.Mesh && (o.material as THREE.MeshLambertMaterial).color?.copy(BURNT));
      }
      if (v.rig) {
        if (!u.dead) setCopPose(v.rig, 'aim');
        v.rig.mixer.update(this.animDt(v.rig, v.rig.root.position, dt));
      }
    }
  }

  // 這種軍隊的模型還沒載好（makeArmyView 會畫替代品）
  private armyKitMissing(kind: UnitKind) {
    return { tank: !this.tankKit, soldier: !this.soldierKit, missile: !this.carKit?.van, heli: !this.aircraft?.heli, jet: !this.jetKit }[kind];
  }

  private makeArmyView(kind: UnitKind): { kind: UnitKind; obj: THREE.Object3D; rig?: CopRig; rotor?: THREE.Object3D; gear?: THREE.Object3D; turret?: THREE.Object3D; burnt: boolean; fallback: boolean } {
    const fallback = this.armyKitMissing(kind);
    const olive = (m: THREE.Object3D, mix = 0.65) => m.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const old = o.material as THREE.MeshLambertMaterial;
      const n = old.clone();
      n.color.lerp(OLIVE, mix);
      o.material = n;
      old.dispose();
    });
    let obj: THREE.Object3D;
    let rig: CopRig | undefined;
    let rotor: THREE.Object3D | undefined;
    let gear: THREE.Object3D | undefined;
    let turret: THREE.Object3D | undefined;
    if (kind === 'tank' && this.tankKit) {
      // 車身與砲塔分開（S128）：砲塔那幾塊移到以砲塔座中心為原點的群組，繞 y 轉
      const tint = (c: THREE.Color) => c.clone().lerp(OLIVE, 0.4);
      const ring = this.tankKit.find((m) => m.name === 'Box011');
      const pivot = ring ? (ring.geo.computeBoundingBox(), ring.geo.boundingBox!.getCenter(new THREE.Vector3())) : new THREE.Vector3();
      const top = partsObject(this.tankKit.filter((m) => TANK_TURRET.has(m.name ?? '')), tint);
      for (const m of top.children) (m as THREE.Mesh).geometry.translate(-pivot.x, 0, -pivot.z);
      top.position.set(pivot.x, 0, pivot.z);
      obj = new THREE.Group().add(partsObject(this.tankKit.filter((m) => !TANK_TURRET.has(m.name ?? '')), tint), top);
      turret = top;
    }
    else if (kind === 'soldier' && this.soldierKit) {
      rig = makeCopRig(this.soldierKit[Math.floor(Math.random() * this.soldierKit.length)]!);
      obj = rig.root;
    } else if (kind === 'missile' && this.carKit?.van) {
      // 飛彈車：皮卡（照車流的縮放）加車斗上斜斜朝前的四管發射架
      obj = new THREE.Group();
      // 車的顏色在貼圖上，乘顏色換不掉：拿掉貼圖整台軍綠，車窗（偏暗的那塊）留深色
      const truck = partsObject(this.carKit.van.map((m) => ({ ...m, map: null, color: m.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.2 ? new THREE.Color('#222') : OLIVE })));
      truck.scale.setScalar(CAR_SCALE);
      truck.position.y = carLift(this.carKit.van) * CAR_SCALE;
      const rack = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({ color: '#3d4a22' });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.6), mat);
      rack.add(base);
      for (let i = 0; i < 4; i++) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.75, 8).rotateX(Math.PI / 2), mat.clone());
        tube.position.set(-0.13 + (i % 2) * 0.26, 0.14 + Math.floor(i / 2) * 0.19, 0);
        rack.add(tube);
      }
      rack.rotation.x = -0.45; // 往上仰
      rack.position.set(0, 0.45, -0.35); // 皮卡車斗（車尾 −z）
      obj.add(truck, rack);
    } else if (kind === 'heli') {
      const h = makeHeli(this.aircraft?.heli);
      olive(h.obj);
      obj = h.obj;
      rotor = h.rotor;
    } else if (kind === 'jet' && this.jetKit) ({ obj, gear } = jetObject(this.jetKit));
    else if (kind === 'jet') {
      const j = makeSmallPlane(this.aircraft?.plane);
      j.obj.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const old = o.material as THREE.MeshLambertMaterial;
        const n = old.clone();
        n.color.lerp(new THREE.Color('#7d8794'), 0.7); // 戰鬥機灰
        o.material = n;
        old.dispose();
      });
      j.obj.scale.setScalar(1.4);
      obj = j.obj;
    } else {
      // 模型還沒載好：方塊
      const size = kind === 'soldier' ? [0.2, 0.45, 0.2] : [0.9, 0.5, TANK_LENGTH];
      obj = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]).translate(0, size[1]! / 2, 0), new THREE.MeshLambertMaterial({ color: OLIVE }));
    }
    // 不會動的零件照材質合併（2026-11-12 效能：27 台、274 塊零件，每塊一次繪製呼叫、陰影再一次）；旋翼、起落架、砲塔、士兵骨架不動
    if (!rig) mergeStatic(obj, [rotor, gear, turret]);
    obj.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
    this.scene.add(obj);
    return { kind, obj, rig, rotor, gear, turret, burnt: false, fallback };
  }

  private dropArmyView(v: { obj: THREE.Object3D; rig?: CopRig }) {
    if (v.rig) {
      // 士兵的幾何、身體材質是模板的（同警察），只放骨架
      v.rig.mixer.stopAllAction();
      this.scene.remove(v.rig.root);
      v.rig.root.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
    } else dropModel(this.scene, v.obj);
  }

  // 爆炸點正下方（往下 6 內）最先碰到的路面、橋面、軌道留一個焦坑
  private scarBelow(p: THREE.Vector3) {
    this.raycaster.set(p.clone().setY(p.y + 1), new THREE.Vector3(0, -1, 0));
    this.raycaster.far = 7;
    const hit = this.raycaster.intersectObject(this.city, true).find((h) => this.scarFace(h));
    this.raycaster.far = Infinity;
    if (hit) this.addScar(hit.point, this.scarFace(hit)!);
  }

  // 能留焦坑的面：朝上的路面、橋面、軌道、地面（建築另外倒塌，不算）；回那一面朝外的方向
  private scarFace(h: THREE.Intersection): THREE.Vector3 | null {
    if (!h.face || this.layers.some((l) => l.mesh === h.object)) return null;
    const n = h.face.normal.clone();
    if (h.object instanceof THREE.InstancedMesh && h.instanceId !== undefined) {
      const m = new THREE.Matrix4();
      h.object.getMatrixAt(h.instanceId, m);
      n.transformDirection(m);
    }
    n.transformDirection(h.object.matrixWorld);
    // 雙面的帶狀路面（橫貫線、匝道：照取樣點拼的，三角形繞的方向看路線走向，法線可能朝下）：翻成朝上再判斷
    // （S128 使用者回報橫貫線打不壞；原本只認 n.y > 0.5，朝下的那幾條整條略過）
    if (n.y < 0 && (h.object as THREE.Mesh).material && ((h.object as THREE.Mesh).material as THREE.Material).side === THREE.DoubleSide) n.negate();
    return n.y > 0.5 ? n : null;
  }

  // 焦坑：貼在那一面上的黑色圓（大小隨機）加幾塊往上翹的碎塊；在橋面、軌道、高架車站上（離地夠高）就直接打出破洞、碎塊往下掉
  private addScar(at: THREE.Vector3, normal: THREE.Vector3, size?: number) {
    if (at.y - this.groundAt(at, 0) > 0.6) return this.breakDeck(at);
    const MAX = 300;
    if (!this.scars) {
      const pit = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12), new THREE.MeshLambertMaterial({ color: '#1d1b19', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), MAX);
      const rubble = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#5b5650' }), MAX * 4);
      pit.count = rubble.count = 0;
      rubble.castShadow = true;
      pit.frustumCulled = rubble.frustumCulled = false;
      this.scene.add(pit, rubble);
      this.scars = { pit, rubble, next: 0 };
    }
    const sc = this.scars;
    const i = sc.next++ % MAX;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.normalize());
    const r = size ?? 1.2 + Math.random() * 1.3; // size：巨人爆炸整片燒黑（S188）
    this.pixelScarMarks.set(i, { id: i, x: at.x, y: at.y, z: at.z, radius: r, seed: sc.next });
    sc.pit.setMatrixAt(i, new THREE.Matrix4().compose(at.clone().addScaledVector(normal, 0.02), q, new THREE.Vector3(r, r, 1)));
    sc.pit.count = Math.max(sc.pit.count, i + 1);
    sc.pit.instanceMatrix.needsUpdate = true;
    const up = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    for (let k = 0; k < 4; k++) {
      const a = Math.random() * Math.PI * 2;
      const off = new THREE.Vector3(Math.cos(a) * r * 0.8, 0.05, Math.sin(a) * r * 0.8).applyQuaternion(up);
      const size = 0.15 + Math.random() * 0.25;
      const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() - 0.5, a, Math.random() - 0.5)).premultiply(up);
      sc.rubble.setMatrixAt(i * 4 + k, new THREE.Matrix4().compose(at.clone().add(off), tilt, new THREE.Vector3(size * 1.6, size, size)));
    }
    sc.rubble.count = Math.max(sc.rubble.count, i * 4 + 4);
    sc.rubble.instanceMatrix.needsUpdate = true;
  }

  // 打穿橋面（S126）：city 裡的材質第一次用到時改成會被挖洞，開一個洞，往下掉一堆碎塊
  private breakDeck(at: THREE.Vector3) {
    this.patchCityHoles();
    addHole(at, 1.6 + Math.random() * 0.8);
    for (let i = 0; i < 6; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3);
      this.debris.push({ p: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)), v, s: 0.3 + Math.random() * 0.4, spin: new THREE.Euler(Math.random() * 3, Math.random() * 3, 0), rest: false });
    }
  }

  // city 裡的材質改成會被挖洞（工單建築另外倒塌，不挖）
  private patchCityHoles() {
    this.city.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || this.layers.some((l) => l.mesh === o)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshBasicMaterial) patchHoles(m);
    });
  }

  // 掉下去的碎塊：照重力落到地面停住（一個 InstancedMesh），城裡沒有怪獸了一起清掉
  private debris: { p: THREE.Vector3; v: THREE.Vector3; s: number; spin: THREE.Euler; rest: boolean }[] = [];
  private debrisMesh: THREE.InstancedMesh | null = null;
  private updateDebris(dt: number) {
    if (!this.debris.length) return;
    const MAX = 400;
    if (this.debris.length > MAX) this.debris.splice(0, this.debris.length - MAX);
    if (!this.debrisMesh) {
      this.debrisMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.5, 0.8), new THREE.MeshLambertMaterial({ color: '#6f7480' }), MAX);
      this.debrisMesh.castShadow = true;
      this.debrisMesh.frustumCulled = false;
      this.scene.add(this.debrisMesh);
    }
    const m = new THREE.Matrix4();
    this.debris.forEach((d, i) => {
      if (!d.rest) {
        d.v.y -= 9 * dt;
        d.p.addScaledVector(d.v, dt);
        d.spin.x += dt * 3;
        const g = this.groundAt(d.p, 0) + d.s * 0.25;
        if (d.p.y <= g) {
          d.p.y = g;
          d.rest = true;
        }
      }
      m.compose(d.p, new THREE.Quaternion().setFromEuler(d.spin), new THREE.Vector3(d.s, d.s, d.s));
      this.debrisMesh!.setMatrixAt(i, m);
    });
    this.debrisMesh.count = this.debris.length;
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  // 城裡沒有怪獸了：焦坑、碎塊全部清掉（路修好）
  private clearScars() {
    this.pixelScarMarks.clear();
    this.debris = [];
    if (this.debrisMesh) {
      this.scene.remove(this.debrisMesh);
      this.debrisMesh.geometry.dispose();
      (this.debrisMesh.material as THREE.Material).dispose();
      this.debrisMesh.dispose();
      this.debrisMesh = null;
    }
    const sc = this.scars;
    if (!sc) return;
    this.scene.remove(sc.pit, sc.rubble);
    sc.pit.geometry.dispose();
    (sc.pit.material as THREE.Material).dispose();
    sc.pit.dispose();
    sc.rubble.geometry.dispose();
    (sc.rubble.material as THREE.Material).dispose();
    sc.rubble.dispose();
    this.scars = null;
  }

  private walk(dt: number) {
    const [fw, st] = this.stagger(moveInput(this.keys));
    const pos = this.eye;
    // 2D 的「前方」固定是畫面上方（北），W 往上、D 往右
    const look = this.pixelOn ? new THREE.Vector3(0, 0, -1) : this.cookLook() ?? this.camera.getWorldDirection(new THREE.Vector3());
    // 自動走到點位走得快時用跑的動畫
    const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || (this.autoWalk?.speed ?? 0) > WALK_SPEED * 2.5;
    let move: Point | null = null;
    const riding = this.costcoLift;
    if (riding) {
      pos.x = riding.x;
      pos.z = riding.z;
    } else {
    if (this.autoWalk && (fw || st) && !this.paused) this.flushWalk(); // 自己按方向鍵就不自動走了（排著的動作就地做）
    if (this.tumble && this.walkArea && !this.paused) {
      // 跳車往前滾（S55）：滾完才能自己走
      const tb = this.tumble;
      const sp = Math.hypot(tb.vx, tb.vz);
      const k = sp > 0 ? Math.max(0, sp - TUMBLE_FRICTION * dt) / sp : 0; // 躺著（until）時速度會到 0
      tb.vx *= k;
      tb.vz *= k;
      const p = this.keep(moveWithin({ x: pos.x, z: pos.z }, tb.vx * dt, tb.vz * dt, this.walkBoxes, this.walkArea), PLAYER_RADIUS, true, this.feet(), pos);
      pos.x = p.x;
      pos.z = p.z;
      if (sp * k < 0.05 && !(tb.until && performance.now() / 1000 < tb.until)) this.tumble = null; // until：被腳踏車撞倒躺到這時候（S159）
    } else if (this.autoWalk && this.walkArea) move = this.stepAutoWalk(dt);
    else if ((fw || st) && this.walkArea && !this.paused) {
      move = moveDir(look, fw, st);
      const speed = WALK_SPEED * (running ? RUN_FACTOR : 1) * (this.floatingAt(pos, this.feet()) ? swimSpeed(this.swimState) : 1) * (this.lootBag.unpaid ? CARRY_LOOT_SLOW : 1) * this.rushSlow() * dt;
      // 在高架上（S39）：底下的建築、路燈、車流都不擋，只有同一層停著的車
      const feet = this.feet();
      const tr = this.traffic?.state;
      const deck = this.onDeck(feet, pos);
      const boxes = this.costcoMoveBoxes(!deck ? [...(this.walkUnder ? this.walkBoxesUnder : this.walkBoxes), ...homeLevelBoxes(this.home, feet, PLAYER_RADIUS)] : (tr?.cars ?? []).filter((c) => c.free && c !== this.driving?.car && this.sameLevel(this.carLevelOf(c), feet)).map((c) => carBox(carPose(tr!, c), PLAYER_RADIUS)), feet, PLAYER_RADIUS);
      let p = moveWithin({ x: pos.x, z: pos.z }, move.x * speed, move.z * speed, boxes, this.warshipArea() ?? this.walkArea);
      // 車流的車擋人（停著的車已經在 walkBoxes 裡）
      if (tr && !deck) p = stopAtCars(pos, p, tr.cars.filter((c) => !c.free && carUnder(tr, c) === this.walkUnder).map((c) => carPose(tr, c)));
      // 別人的車和人也擋（S32）
      p = stopAtCars(pos, p, this.peerPoses('drive', feet));
      if (!deck) p = stopAtCars(pos, p, [...this.police.cruisers.map((c) => c.state), ...this.peerCruisers()]); // 警車擋人（S56；別人的也擋，2026-11-03）
      const host = this.leisureModel?.hostSpot();
      p = stopAtPeople(pos, p, host ? [...this.peerPoses('walk', feet, this.cookingView()), host] : this.peerPoses('walk', feet, this.cookingView()), 2 * PLAYER_RADIUS);
      // 高架（S35）、郊區平台（S38）：走出能走的地方就推回同一層的路面（郊區公路不能走）
      p = this.keep(p, PLAYER_RADIUS, true, feet, pos);
      const prevPt = { x: pos.x, z: pos.z };
      if (homeStepBlocked(this.home, p, feet)) p = prevPt;
      pos.x = p.x;
      pos.z = p.z;
      this.checkZeroDollarWalk(prevPt, p);
    }
    }
    if (inTrench(this.unders, pos)) this.walkUnder = true;
    else if (!inUnderNode(this.unders, pos)) this.walkUnder = false;
    // 腳下高度（走上下人行道）平滑跟著變，跳躍的離地高度另外疊上去
    const base = pos.y - this.jumpY;
    const feet = this.feet();
    if (this.jumpV || this.jumpY) {
      this.jumpV -= GRAVITY * dt;
      this.jumpY = Math.max(0, this.jumpY + this.jumpV * dt);
      if (!this.jumpY) this.jumpV = 0;
    }
    const floating = this.floatingAt(pos, feet);
    const floor = this.walkGround(pos, feet);
    pos.y = (floating ? floor + EYE_HEIGHT : base + (floor + EYE_HEIGHT - base) * Math.min(1, dt * 12)) + this.jumpY;
    if (riding) {
      const k = Math.min(1, (performance.now() - riding.t0) / riding.dur);
      const ease = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
      pos.y = riding.y0 + (riding.y1 - riding.y0) * ease + EYE_HEIGHT;
      if (k >= 1) this.costcoLift = null;
    }
    // 狙擊鏡：從眼睛看出去（第三人稱也是）、視角拉窄；聖地面板開著時鏡頭在人物前側方（riteCamera）
    // 臨場模式只在靜下來時用第一人稱（祈禱、打坐、坐長椅、沒在做動作）；擲筊、燒金紙、拜、敲木魚這些看得到動作才有臨場感，
    // 照樣用第三人稱特寫（使用者回報有些動作在臨場模式反而沒有臨場感：第一人稱看不到人物和道具），做完再回第一人稱
    if (this.riteView) {
      this.firstPerson = this.immersive && !this.autoWalk && (!this.rite || IMMERSIVE_RITES.includes(this.rite.kind) || riteOver(this.rite, Date.now() / 1000));
      if (this.firstPerson) this.immersiveCamera();
      else this.riteCamera(dt);
    } else if (this.lying()) {
      // 躺椅上（S132）：第一人稱、眼睛照躺姿，滑鼠照常轉頭（PointerLockControls 只轉方向）
      this.firstPerson = true;
      this.lieEye(this.camera.position);
    } else if (this.homeSeatCam()) {
      this.firstPerson = !this.thirdPerson;
    } else {
      this.seatFov = null;
      this.firstPerson = false;
      this.camera.position.copy(this.scoped ? this.eye : this.viewpoint(look));
    }
    const fov = this.scoped ? SCOPE_FOV : this.seatFov ?? walkFov(this.camera.aspect);
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const since = performance.now() / 1000 - this.attackAt;
    const attacking = !isGun(this.weapon) || !this.canFight() ? since < PUNCH_SECONDS && 'punch' : since < SHOOT_SECONDS && 'shoot';
    this.myPose = floating && this.swimState.drowning > 0 ? 'chute' : this.tumble ? 'fall' : attacking || (this.jumpY ? 'jump' : !move ? 'idle' : running ? 'sprint' : 'walk');
    this.updateRite(move);
    if (floating && !this.paused) {
      if (move) this.splashFeet(dt, running ? WALK_SPEED*RUN_FACTOR : WALK_SPEED);
      this.swimRipple += dt;
      if (this.swimRipple >= (move ? 0.35 : 1)) {
        this.swimRipple = 0;
        this.beachTrails.ripple(this.eye,seaSurfaceAt(this.suburbs!.beach!,this.eye,Date.now()/1000));
      }
    }
    if (move && !floating && !this.paused && this.suburbs?.beach && this.feet() < WATER_Y+0.25 && !(this.pier && onPier(this.pier,this.eye)) && shipFloor(this.port,this.eye,this.feet()) === null && shoreIsWet(this.suburbs.beach,this.eye,this.groundAt(this.eye,this.feet()),Date.now()/1000)) {
      this.splashFeet(dt, running ? WALK_SPEED : WALK_SPEED*0.6);
      this.swimRipple += dt;
      if (this.swimRipple>0.3) { this.swimRipple=0; this.beachTrails.ripple(this.eye,seaSurfaceAt(this.suburbs.beach,this.eye,Date.now()/1000)); }
    }
    this.sandSteps(move, running, dt);
    this.poolSplash(move, running, dt);
    // 聖地面板開著時走離那座聖地就收起面板（面板不暫停，人可以走動）
    if (this.riteView && !this.autoWalk && !this.nearTemple()) this.events.templeAway();
    this.updateAvatar(move, dt);
    this.updateSigns();
    this.updateTarget();
  }

  // 住家泳池（2026-11-20 使用者：進得去、跳進去有水花）：從水面上方掉進池裡噴一大圈水花，在池裡走動有小水花
  private poolFeetPrev = 0;
  private poolSplash(move: Point | null, running: boolean, dt: number) {
    const feet = this.feet();
    const prev = this.poolFeetPrev;
    this.poolFeetPrev = feet;
    if (this.paused || !inHomePool(this.home, this.eye)) return;
    if (prev > HOME_WATER_Y + 0.02 && feet <= HOME_WATER_Y) {
      const big = Math.min(3, 1 + (prev - feet) * 6);
      for (let i = 0; i < 6; i++) this.splashFeet(0.1, 12, false, HOME_WATER_Y, big);
      return;
    }
    if (move && feet < HOME_WATER_Y) this.splashFeet(dt, running ? WALK_SPEED * 2 : WALK_SPEED, false, HOME_WATER_Y);
  }

  private sandSteps(move: Point | null, running: boolean, dt: number) {
    const p = this.eye, s = this.suburbs;
    const previous = this.beachPrev;
    this.beachPrev = { x:p.x,z:p.z };
    if (!move || this.paused || !s?.beach || !onSand(s,p) || this.jumpY > 0 || this.pier && onPier(this.pier,p) || Math.abs(this.feet()-this.groundAt(p,this.feet()))>0.12) { this.beachStep=0; return; }
    const distance = previous ? Math.hypot(p.x-previous.x,p.z-previous.z) : 0;
    if (distance > 1) { this.beachStep=0; return; }
    this.beachStep += distance;
    if (running) this.splashFeet(dt, WALK_SPEED*0.4, true);
    if (this.beachStep < (running?0.24:0.18)) return;
    this.beachStep=0; this.beachFoot *= -1;
    const heading = Math.atan2(move.x,move.z);
    const at = { x:p.x+Math.cos(heading)*this.beachFoot*0.055, z:p.z-Math.sin(heading)*this.beachFoot*0.055 };
    const ground = (q:Point) => this.groundAt(q,this.feet());
    const dx = (ground({x:at.x+0.03,z:at.z})-ground({x:at.x-0.03,z:at.z}))/0.06;
    const dz = (ground({x:at.x,z:at.z+0.03})-ground({x:at.x,z:at.z-0.03}))/0.06;
    this.beachTrails.footprint(at,ground(at),heading,ground(at)<WATER_Y+0.2,new THREE.Vector3(-dx,1,-dz).normalize());
  }

  // —— 客廳電視播 YouTube（2026-11-20 使用者：手機控制、多人一起看）——
  // YouTube 嵌入播放器疊在電視螢幕上（CSS3DRenderer，iframe 照 3D 位置變形）；只有人在屋內觀看時載入，出門卸載 iframe、回來照共用進度重建。
  // 狀態由 CityView 同步（homeTv.ts），這裡照狀態換片、播放暫停、對進度。shortcut：iframe 不會被 3D 物件擋住（只在屋裡畫）
  private tvLayer: CSS3DRenderer | null = null;
  private tvScene = new THREE.Scene();
  /** 電視螢幕位置的透明板：照深度測試畫、把畫布那裡寫成全透明，後面的 YouTube 疊層才露出來；前面有牆就畫不到，自然被擋住。 */
  private tvHole = (() => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1), // 照螢幕大小 scale（客廳電視、夜店銀幕共用）
      new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: true, blending: THREE.NoBlending, fog: false, toneMapped: false, side: THREE.DoubleSide })
    );
    m.visible = false;
    m.userData.mover = true; // 不投影子
    return m;
  })();
  private tvObj: CSS3DObject | null = null;
  private tvFrame: HTMLIFrameElement | null = null;
  private tvState: HomeTvState = TV_OFF;
  // 夜店超大銀幕（S185，2026-11-24 使用者：跟住家一樣手機點歌）：同一個播放器，人在哪裡就播哪一台的狀態
  private clubTv: HomeTvState = TV_OFF;
  private clubScreen: ScreenState = SCREEN_DEFAULT;
  private tvWhere: 'home' | 'club' | null = null; // 播放器現在載的是哪一台
  private tvLoaded: string | null = null;
  private tvShown = false;
  private tvVolume = -1; // 上次送給播放器的音量；-1 = 靜音中
  private tvPlayerIdx = -1; // 播放器回報目前在歌單第幾首（S184）；-1 = 還沒回報或不是歌單
  /** 播放器的 infoDelivery（要先送 listening 才會回報）：歌單換到下一首時發 tv 事件同步給大家（S184）。 */
  private onTvMessage = (e: MessageEvent) => {
    if (!this.tvFrame || e.source !== this.tvFrame.contentWindow || typeof e.data !== 'string') return;
    let d: { event?: string; info?: { playlistIndex?: unknown; currentTime?: unknown } | null };
    try { d = JSON.parse(e.data); } catch { return; }
    const idx = d.event === 'infoDelivery' ? d.info?.playlistIndex : undefined;
    if (typeof idx !== 'number') return;
    this.tvPlayerIdx = idx;
    const sec = typeof d.info?.currentTime === 'number' ? d.info.currentTime : 0;
    const where = this.tvWhere;
    const next = where && tvAdvance(this.tvOf(where), idx, sec, Date.now());
    if (!next) return;
    if (where === 'club') {
      this.clubTv = next;
      this.events.clubTv?.(next); // 夜店的歌單換首（S185）
    } else {
      this.tvState = next;
      this.events.tv?.(next);
    }
  };

  /** 人在住家（含車庫、二樓、後院平台與泳池）裡、走路中：電視聲音聽得到，手機的電視分頁才能操作。 */
  inHomeNow() {
    if (this.mode !== 'walk') return false;
    return (this.inHome() && this.feet() < HOME_H) || homeYardY(this.home, this.eye) !== null; // 後院（2026-11-23 使用者：二樓、泳池也算住家）
  }

  /** 舞廳燈開關：自己切的、或別人送來比較新的（CityView 收狀態 dc）。 */
  setHomeDisco(s: DiscoState) {
    if (s.t <= this.homeDiscoAt) return;
    this.homeDisco = s.mode;
    this.homeDiscoAt = s.t;
    if (!this.cookCam.on) this.homeView?.setDisco(s.mode);
  }

  discoState(): DiscoState {
    return { mode: this.homeDisco, t: this.homeDiscoAt };
  }

  /** 舞廳燈跟著分享分頁音訊的節拍（CityView 的電視分頁開關）；null 回到固定節奏。 */
  setHomeBeat(read: (() => BeatLevel) | null) {
    this.homeBeat = read;
    this.homeView?.setBeat(read);
  }

  setHomeTv(s: HomeTvState) {
    const prev = this.tvState;
    this.tvState = s;
    this.applyTv('home', prev, s);
  }

  /** 夜店點歌（S185）：狀態由 CityView 同步，同客廳電視。 */
  setClubTv(s: HomeTvState) {
    const prev = this.clubTv;
    this.clubTv = s;
    this.applyTv('club', prev, s);
  }

  /** 人在夜店房間裡、走路中：手機的夜店點歌才能操作。 */
  inClubNow() {
    return this.mode === 'walk' && this.inOfficeRoom;
  }

  /** 銀幕開關：自己切的、或別人送來比較新的（CityView 收狀態 cs）。關掉只是不挖洞（看到黑幕），歌照放。 */
  setClubScreen(s: ScreenState) {
    if (s.t <= this.clubScreen.t) return;
    this.clubScreen = s;
    this.events.clubScreen?.(s.on);
  }

  /** 自己切開關：時間至少比現在的新 1，別人電腦時鐘快的時候才不會被當成舊的丟掉。 */
  toggleClubScreen() {
    this.setClubScreen({ on: !this.clubScreen.on, t: Math.max(Date.now(), this.clubScreen.t + 1) });
  }

  clubScreenState(): ScreenState {
    return this.clubScreen;
  }

  /** 人在哪一台旁邊：住家（含後院）、夜店房間；2D 不播。 */
  private tvSpot(): 'home' | 'club' | null {
    if (this.pixelOn) return null;
    if (this.following) return this.followSpot(); // 跟隨時聽他那邊的
    if (this.home && this.inHomeNow()) return 'home';
    return this.inClubNow() ? 'club' : null;
  }

  private tvOf(where: 'home' | 'club') {
    return where === 'home' ? this.tvState : this.clubTv;
  }

  private applyTv(where: 'home' | 'club', prev: HomeTvState, s: HomeTvState) {
    if (this.tvWhere !== where) return; // 沒在看這台：renderTv 依實際觀看位置建立，只保留同步狀態
    if (!tvOn(s) || tvKey(s) !== this.tvLoaded) {
      this.releaseTv();
      return;
    }
    if (!this.tvFrame) return;
    // 歌單換了一首、自己的播放器不在那首（別人先換、或慢半拍）：照共用進度載那一首；已經在那首就只對進度
    if (s.list && s.idx >= 0 && s.idx !== prev.idx && s.idx !== this.tvPlayerIdx) {
      this.tvSeekList(s);
      return;
    }
    // 自己的播放器也剛換到同一首（屋裡每台都會回報，取到別台的 base 只差回報延遲）：不 seek，不然每換一首都卡一下
    const sameTrack = s.list && s.idx >= 0 && s.idx === this.tvPlayerIdx && s.playing && prev.playing && Math.abs(s.base - prev.base) < 1500;
    if (sameTrack) return;
    if (s.playing !== prev.playing || s.base !== prev.base || s.pos !== prev.pos) {
      this.tvCommand('seekTo', [tvPosition(s, Date.now()), true]);
      this.tvCommand(s.playing ? 'playVideo' : 'pauseVideo', []);
    }
  }

  /** 真正移除 iframe 才會停止網路與解碼；只隱藏／靜音不會釋放播放器。 */
  private releaseTv() {
    if (this.tvFrame) {
      this.tvFrame.src = 'about:blank';
      this.tvFrame.remove();
    }
    this.tvObj?.element.remove();
    this.tvObj?.removeFromParent();
    this.tvObj = null;
    this.tvFrame = null;
    this.tvLoaded = null;
    this.tvPlayerIdx = -1;
    this.tvWhere = null;
    this.tvShown = false;
    this.tvVolume = -1;
    this.tvHole.removeFromParent();
    this.tvHole.visible = false;
    if (this.tvLayer) this.tvLayer.domElement.style.display = 'none';
  }

  private tvCommand(func: string, args: unknown[]) {
    this.tvFrame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  }

  /** 歌單跳到共用狀態的那一首、那一秒；暫停的只載不播。不用 playVideoAt：它會沿用上次的起始秒數（S184 實測）。 */
  private tvSeekList(s: HomeTvState) {
    const arg = { list: s.list, listType: 'playlist', index: s.idx, startSeconds: tvPosition(s, Date.now()) };
    this.tvCommand(s.playing ? 'loadPlaylist' : 'cuePlaylist', [arg]);
  }

  private loadTv(s: HomeTvState, where: 'home' | 'club') {
    const home = this.home;
    if (where === 'home' && !home) return;
    if (!this.tvLayer) {
      this.tvLayer = new CSS3DRenderer();
      const el = this.tvLayer.domElement;
      el.style.position = 'absolute';
      el.style.inset = '0';
      el.style.pointerEvents = 'none';
      this.container.insertBefore(el, this.renderer.domElement); // 在畫布後面，從 tvHole 挖的洞看出去
      this.tvLayer.setSize(this.container.clientWidth, this.container.clientHeight);
      window.addEventListener('message', this.onTvMessage);
    }
    this.releaseTv();
    // 螢幕在哪、多大：客廳電視在沙發對面牆上（朝 −z）；夜店銀幕在房間北牆（朝 +z，房間座標 × ROOM_SCALE）
    const at = new THREE.Vector3();
    let rotY = Math.PI;
    let sw = HOME_TV.w;
    let sh = HOME_TV.h;
    if (where === 'home') at.set(home!.sofaSpot.x, HOME_TV.y, home!.center.z + HOME_D / 2 - 0.09 - 0.045);
    else {
      const p = fromOffice({ x: 0, z: CLUB_SCREEN.z });
      at.set(p.x, ROOM_Y + CLUB_SCREEN.y * ROOM_SCALE, p.z);
      rotY = 0;
      sw = CLUB_SCREEN.w * ROOM_SCALE;
      sh = CLUB_SCREEN.h * ROOM_SCALE;
    }
    const PX = 960;
    const box = document.createElement('div');
    box.style.width = `${PX}px`;
    box.style.height = `${(PX * sh) / sw}px`;
    box.style.background = '#000';
    box.style.pointerEvents = 'none';
    const frame = document.createElement('iframe');
    const start = Math.floor(tvPosition(s, Date.now()));
    // 歌單（S184）：沒指定影片用 videoseries；從某支開始（idx −1）就嵌那支帶 list，播放器自己知道是第幾首
    const list = s.list ? `list=${s.list}&` : '';
    frame.src = `https://www.youtube.com/embed/${s.id ?? 'videoseries'}?${list}autoplay=${s.playing ? 1 : 0}&controls=0&rel=0&playsinline=1&enablejsapi=1&start=${start}`;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allow = 'autoplay; encrypted-media';
    frame.style.cssText = 'width:100%;height:100%;border:0;pointer-events:none';
    frame.addEventListener('load', () => {
      if (this.tvFrame !== frame) return; // 舊 iframe 的延遲 load 不可操作新播放器
      // 播放器準備好後再對一次進度（載入要時間）；暫停的停在那一秒
      const now = this.tvOf(where);
      frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); // 要播放器回報歌單第幾首
      if (now.list && now.idx >= 0) this.tvSeekList(now);
      else {
        this.tvCommand('seekTo', [tvPosition(now, Date.now()), true]);
        this.tvCommand(now.playing ? 'playVideo' : 'pauseVideo', []);
      }
      this.tvCommand('mute', []);
      this.tvVolume = -1; // 下一幀 renderTv 依距離設音量並解除靜音
    });
    box.appendChild(frame);
    const obj = new CSS3DObject(box);
    obj.position.copy(at);
    obj.rotation.y = rotY;
    obj.scale.setScalar(sw / PX);
    this.tvScene.add(obj);
    this.tvHole.position.copy(obj.position);
    this.tvHole.rotation.copy(obj.rotation);
    this.tvHole.scale.set(sw, sh, 1);
    this.tvHole.visible = false;
    this.scene.add(this.tvHole);
    this.tvObj = obj;
    this.tvFrame = frame;
    this.tvLoaded = tvKey(s);
    this.tvWhere = where;
    this.tvShown = false;
    this.tvVolume = -1;
  }

  private renderTv(camera: THREE.Camera) {
    const where = this.tvSpot();
    const s = where ? this.tvOf(where) : null;
    if (!where || !s || !tvOn(s)) {
      if (this.tvFrame) this.releaseTv();
      return;
    }
    if (!this.tvFrame || this.tvWhere !== where) this.loadTv(s, where);
    if (!this.tvLayer || !this.tvObj) return;
    const c = camera.position;
    const b = this.home?.box;
    // 夜店：人在房間裡就看得到（牆、家具照深度擋），銀幕關掉不挖洞
    const show = where === 'club' ? this.clubScreen.on : !!b && c.x > b.minX && c.x < b.maxX && c.z > b.minZ && c.z < b.maxZ && c.y < HOME_H;
    // 疊層在畫布後面，看不看得到只靠 tvHole 挖不挖洞；疊層本身一直顯示——2026-11-23 使用者回報走出落地窗到平台聲音就不見：
    // 原本鏡頭出了主屋就把疊層設成 display:none，Chrome 會讓藏起來的嵌入影片停掉或靜音（無頭測試量不到，播放器回報照播）
    if (!this.tvShown) {
      this.tvShown = true;
      this.tvLayer.domElement.style.display = '';
    }
    this.tvHole.visible = show;
    // 離電視越遠越小聲（2026-11-23 使用者）；同日使用者要再大聲：3 內全音量（整個客廳），之後與距離成反比、最低 35。YouTube 上限就是 100
    const full = where === 'club' ? 100 : Math.round(100 * Math.min(1, Math.max(0.35, 3 / (this.following ? c : this.eye).distanceTo(this.tvObj.position)))); // 夜店整間都全音量
    const vol = (this.homeCooking.active || this.homeCooking.showResult) && where !== 'club' ? 0 : full; // S186：自己料理中（含結算）聽不到客廳電視（2026-11-24 使用者：料理模式直接忽略客廳燈光跟音樂），只影響自己，結束就恢復
    if (this.tvVolume < 0 || Math.abs(vol - this.tvVolume) >= 3) {
      this.tvCommand('setVolume', [vol]);
      if (this.tvVolume < 0) this.tvCommand('unMute', []);
      this.tvVolume = vol;
    }
    this.tvLayer.render(this.tvScene, camera);
  }

  private renderLabels(camera: THREE.Camera) {
    this.renderTv(camera);
    const hidden: THREE.Object3D[] = [];
    const home = (this.mode === 'walk' && this.inHome()) || this.followSpot() === 'home' ? this.home : null; // 跟隨住家裡的人也一樣：屋外的招牌不穿牆
    if (home) {
      const p = new THREE.Vector3();
      this.scene.traverse(o => {
        if (!(o instanceof CSS2DObject) || !o.visible) return;
        o.getWorldPosition(p);
        if (p.x <= home.box.minX || p.x >= home.box.maxX || p.z <= home.box.minZ || p.z >= home.box.maxZ || p.y < 0 || p.y > HOME_STORY * 2 + 0.1) {
          o.visible = false;
          hidden.push(o);
        }
      });
    }
    try { this.labels.render(this.scene, camera); }
    finally { for (const o of hidden) o.visible = true; }
  }

  private stationTags: CSS2DObject[] = [];
  private updateSigns() {
    // 在住家（含車庫）裡：外面的路牌、站名不畫（CSS2D 標籤不會被牆擋，原本透進屋裡疊在牆上，2026-11-19 使用者截圖）
    const h = this.home;
    const indoors = !!h && this.eye.x > h.garage.minX && this.eye.x < h.box.maxX && this.eye.z > h.box.minZ && this.eye.z < h.box.maxZ && this.feet() < HOME_H;
    for (const t of this.stationTags) t.visible = !indoors;
    for (const s of this.signs) {
      s.visible = !indoors && Math.hypot(s.position.x - this.eye.x, s.position.z - this.eye.z) < SIGN_RANGE;
      s.position.y = WALK_SIGN_Y;
    }
  }

  // 鏡頭該在哪：第一人稱就是眼睛；第三人稱在視線反方向、往右偏一點，被建築擋住就拉近（只看 2D 方框，跟碰撞一致），不鑽到地下
  private viewpoint(dir: THREE.Vector3, boxes = this.camBoxes, distance = THIRD_DISTANCE) {
    const eye = this.eye;
    if (!this.thirdPerson && !this.rite) return eye.clone(); // 參拜（S38）時暫時第三人稱，看得到自己的動作
    // 住家裡（2026-11-19 使用者：第三人稱視角會跑掉）：屋裡窄，照外面的距離會一直被牆拉到頭旁邊、角色消失；改近一點、從肩膀上方往下看
    const homeIn = !!this.home && this.inHome();
    if (homeIn) distance = Math.min(distance, HOME_THIRD);
    const right = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    const want = eye.clone().addScaledVector(dir, -distance).addScaledVector(right, homeIn ? THIRD_SHOULDER * 0.5 : THIRD_SHOULDER);
    if (homeIn) want.y += HOME_THIRD_UP;
    const full = Math.hypot(want.x - eye.x, want.z - eye.z);
    if (full > 1e-6) {
      const roomWalls = homeIn && this.home ? grow(this.home.partitions.filter(p => p.level === (this.feet() > HOME_STORY * 0.45 ? HOME_STORY : 0)).map(p => p.box), { x: PLAYER_RADIUS, z: PLAYER_RADIUS }) : [];
      const k = clearDistance(eye, want, [...boxes, ...roomWalls, ...garageGateBoxes(this.home, this.homeGarage.open, PLAYER_RADIUS)]) / full;
      if (k < 1) want.lerpVectors(eye, want, k);
    }
    // 住家裡鏡頭不穿出天花板：夾層底下壓在夾層樓板下、挑高客廳與二樓壓在屋頂下（照鏡頭那一點算，原本照人在哪一層一律壓低，上樓梯時鏡頭卡在夾層底下）
    if (this.home && this.inHome()) want.y = Math.min(want.y, homeCeiling(this.home, want, this.feet()));
    want.y = Math.max(want.y, this.walkGround(want, this.feet()) + 0.1);
    // 溫泉池上（S122）：鏡頭不沉到水面下（池底比水面低，只照地面的話會從水裡往上看）
    if (inSpringWater(this.leisure, want)) want.y = Math.max(want.y, SPRING.water + 0.08);
    // 在地下道路口下面：鏡頭不穿出天花板（不然只看得到上層的路面）
    if (this.walkUnder && inUnderNode(this.unders, want)) want.y = Math.min(want.y, -0.2);
    return want;
  }

  // 第三人稱的角色：站在人的位置、轉向移動方向，依移動與否、有沒有按 Shift 換站／走／跑
  private updateAvatar(move: Point | null, dt: number) {
    const a = this.avatar;
    if (!a) return;
    const cam = this.camera.position;
    a.root.visible = !this.firstPerson && (this.thirdPerson || !!this.rite || this.riteView || !!this.shove) && Math.hypot(cam.x - this.eye.x, cam.z - this.eye.z) > AVATAR_HIDE_WITHIN;
    a.root.position.set(this.eye.x, this.eye.y - EYE_HEIGHT, this.eye.z);
    setSwimRing(a.root, this.swimmingAt(this.eye, this.feet()) && this.dead === null, this.swimState.ring, this.swimState.breakAge);
    a.root.rotation.z = this.swimState.drowning > 0 ? Math.sin(Date.now()/160)*0.1 : 0; // 坐摩托車時跟著車傾斜過（S43），坐後座被炸死復活後不會一直斜著
    if (move) {
      const turn = Math.atan2(move.x, move.z) - a.root.rotation.y;
      a.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
    }
    clearSwimPose(a.root);
    setPose(a, this.floatingAt(this.eye, this.feet()) ? 'idle' : this.myPose);
    a.mixer.update(dt);
    if (this.floatingAt(this.eye, this.feet())) applySwimPose(a.root, !!move, this.swimState.drowning > 0, Date.now()/1000);
    setSwimRing(a.root, this.swimmingAt(this.eye, this.feet()) && this.dead === null, this.swimState.ring, this.swimState.breakAge);
    poseRite(a.root, this.rite, Date.now() / 1000, this.riteTap, !!this.campusHere()?.c?.tool);
    const cooking = this.homeCooking.game;
    if (this.homeCooking.active && this.keys.has('Space')) {
      const position = this.homeCookingPosition();
      const station = position && this.homeCooking.station(position)?.id;
      this.poseCookingArm(a.root, station === 'prep' && cooking.prep ? 'chop' :
        station === 'sink' && cooking.washing ? 'wash' : station === 'plate' && cooking.ingredientsReady ? 'assemble' : undefined);
    }
    const cookingModel = !this.homeCooking.active ? null : cooking.hand
      ? `${cooking.hand.kind}_${cooking.hand.stage === 'burnt' ? 'cooked' : cooking.hand.stage}`
      : cooking.plateHeld ? cooking.order.finalModel : cooking.dirtyPlateHeld ? 'plate-dinner' : null;
    this.homeView?.setCookingCarry(a.root, cookingModel);
    setHomeDrink(a.root, cookingModel ? null : this.homeUseState.drink);
    if (this.rite?.kind === 'pew') this.alignHomeSeat(a.root, this.eye);
    if (this.rite?.kind === 'sit' && this.homeBathSeat) this.alignHomeBathSeat(a.root);
    if (this.rite?.kind === 'bed' && this.home && Math.hypot(this.eye.x - this.home.bedSpot.x, this.eye.z - this.home.bedSpot.z) < 0.4) {
      a.root.position.y = HOME_STORY + HOME_BED_TOP; // 床墊頂面（master-bed.glb 縮到高 0.26 時實測約 0.17；原本 0.22 躺上去懸空）
      a.root.rotation.z = 0;
    }
  }

  /** 自己與其他玩家使用同一個坐墊高度，避免本機正常、別人看起來懸空。 */
  private alignHomeSeat(root: THREE.Object3D, at: Point) {
    const home = this.home;
    if (!home || root.position.y > HOME_STORY * 0.45) return;
    const chair = Math.hypot(at.x - home.chairSpot.x, at.z - home.chairSpot.z) < 0.35;
    const sofa = home.sofaSeats.some(st => Math.hypot(at.x - st.x, at.z - st.z) < 0.08);
    const bones = (root.userData as { rite?: { bones: { root: THREE.Object3D; torso: THREE.Object3D } | null } }).rite?.bones;
    if (!bones || (!chair && !sofa)) return;
    root.updateWorldMatrix(true, true);
    const hip = new THREE.Vector3();
    const chest = new THREE.Vector3();
    bones.root.getWorldPosition(hip);
    bones.torso.getWorldPosition(chest);
    const seat = hip.y + Math.max(0, chest.y - hip.y) * 0.35;
    root.position.y += (chair ? HOME_CHAIR_SEAT_Y : 0.13) - seat;
  }

  /** 浴缸與馬桶使用實際座面高度，讓坐姿不穿過器具。 */
  private alignHomeBathSeat(root: THREE.Object3D) {
    if (!this.home || !this.homeBathSeat) return;
    const bones = (root.userData as { rite?: { bones: { root: THREE.Object3D; torso: THREE.Object3D } | null } }).rite?.bones;
    if (!bones) return;
    root.updateWorldMatrix(true, true);
    const hip = new THREE.Vector3();
    const chest = new THREE.Vector3();
    bones.root.getWorldPosition(hip);
    bones.torso.getWorldPosition(chest);
    const bodySeat = hip.y + Math.max(0, chest.y - hip.y) * 0.35;
    const fixtureSeat = HOME_STORY + (this.homeBathSeat === 'toilet' ? 0.18 : 0.13);
    root.position.y += fixtureSeat - bodySeat;
    root.rotation.z = 0;
  }

  // 準心（畫面中央）對準的建築：跟俯瞰的 hover 一樣變亮、給浮框，浮框放在準心旁
  private updateTarget() {
    if (this.pixelOn) {
      const w = this.pixelPoint();
      const b = w && Math.hypot(w.x - this.eye.x, w.z - this.eye.z) <= TARGET_RANGE ? this.pixelBuilding(w, true) : null;
      if ((b?.key ?? null) !== this.hovered) this.setHovered(b);
      return;
    }
    this.pointer.set(0, 0);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.raycaster.far = TARGET_RANGE;
    // 變淡的建築也擋準心（使用者決定）：跟碰撞一致，不會隔著牆對到後面那棟
    const b = this.firstHit(true)?.b ?? null;
    this.raycaster.far = Infinity;
    if ((b?.key ?? null) !== this.hovered) this.setHovered(b);
  }

  private setHovered(b: Building | null) {
    this.hovered = b?.key ?? null;
    this.paint();
    this.pixel?.setHover(this.pixelOn ? b : null);
    const at = this.pixelOn && this.pointerAt ? this.pointerAt : { x: this.container.clientWidth / 2, y: this.container.clientHeight / 2 };
    this.events.hover(b, at.x, at.y);
  }

  // 2D：游標指到的地面點；游標不在畫面上是 null
  private pixelPoint() {
    return this.pixel && this.pointerAt ? this.pixel.toWorld(this.pointerAt.x, this.pointerAt.y) : null;
  }

  // 2D：這點上的建築。dimmedBlocks 同 firstHit：true 時篩掉的那棟擋住（回 null），false 時穿過去
  private pixelBuilding(p: { x: number; z: number }, dimmedBlocks: boolean): Building | null {
    const list = this.layout?.buildings ?? [];
    const b = buildingAt(list, p.x, p.z);
    if (!b || !this.dimmed.has(b.key)) return b;
    return dimmedBlocks ? null : buildingAt(list, p.x, p.z, this.dimmed);
  }

  // 自己腳下現在多高（眼高扣掉跳躍）：高架上下兩層時判斷在哪一層
  // 走路腳下的路面：地下道路口那格照在哪一層（groundAt 那格一律回地面）
  private walkGround(p: Point, y: number) {
    if (this.floatingAt(p, y)) return seaSurfaceAt(this.suburbs!.beach!, p, Date.now()/1000) - 0.08 - swimSink(this.swimState);
    return this.walkUnder && inUnderNode(this.unders, p) ? -UNDER_DEPTH : this.groundAt(p, y);
  }

  private floatingAt(p: Point, y: number) {
    return this.swimmingAt(p, y) && !!this.suburbs && !inShallow(this.suburbs, p);
  }

  private swimmingAt(p: Point, y: number) {
    return !!this.suburbs && inSea(this.suburbs, p) && y < SEA_Y + 0.5
      && !onQuay(this.port,p) && !(this.pier && onPier(this.pier, p)) && shipFloor(this.port, p, y) === null;
  }

  private feet() {
    return this.eye.y - EYE_HEIGHT - this.jumpY;
  }

  // 在不在高架、橫貫線上（S39，使用者回報開在高速公路上會撞到底下的車）：上面只跟同一層的人車碰，街上的建築、路燈、車流都在底下
  // 只看高度會把郊區山寺那座山（S38，高 HILL）也當成高架，山上的建築、停著的車都不擋，所以要那一點真的有高架路面
  private onDeck(y = this.feet(), p: Point = this.eye) {
    return y > DECK_LEVEL && !!this.highway && highwayHeight(this.highway, p, y) != null;
  }

  // 兩個高度是不是同一層（地下道往下的都當地面，那邊另外照 under 分）
  private sameLevel(a: number, b: number) {
    return Math.abs(Math.max(0, a) - Math.max(0, b)) < DECK_LEVEL;
  }

  // 車流裡這台車在哪一層：停著的照停的那層，其他都在地面
  private carLevelOf(c: Car) {
    return c.free ? (c.level ?? 0) : 0;
  }

  // 車的路面高度（S35）：高架、匝道、地下道（under 是在不在下層）、郊區（S38），其他地方 0（車照舊畫在 lift 高度，街區人行道那 19 公分不抬）；y 是腳下現在多高（選層）
  private roadY(p: Point, under = false, y?: number) {
    if (y !== undefined && y < ROOM_Y + 20 && inOffice(p)) return ROOM_Y; // OFFICE 的辦公椅（S163，地圖底下）
    return leisureHeight(this.leisure, p) ?? this.deckAt(p, y) ?? (this.suburbs && suburbHeight(this.suburbs, p)) ?? underpassHeight(this.unders, p, under) ?? 0;
  }

  // 高架路面高度（highwayHeight），但上面的路面比腳高一層時不算（人車在地面）（2026-11-03 起高架底下開得過去：
  // 只有橋面一層的地方 highwayHeight 會取它，車一鑽進橋面底下就被當成在橋面上、卡住）
  private deckAt(p: Point, y?: number) {
    const h = this.highway && highwayHeight(this.highway, p, y);
    // 地面那層到處都能去：上面的路面都比腳高一層時就是站在地上
    return h == null || y === undefined || h - y < DECK_LEVEL ? h : null;
  }

  // 這台車在不在地下道下層：自己開的照 driving.under，車流照車道，停著的在坑道裡算
  private carIsUnder(c: Car, p: Point) {
    if (c === this.driving?.car) return this.driving.under;
    const tr = this.traffic?.state;
    return (!!tr && carUnder(tr, c)) || inTrench(this.unders, p);
  }

  // 軍港（S140；照沙灘快取，郊區換了自己跟著換）
  private get port() {
    return this.suburbs ? portOf(this.suburbs) : null;
  }

  /** 開上好市多屋頂後，一樓的牆和貨架讓開，改由女兒牆擋住，車道缺口可以上下。 */
  private costcoMoveBoxes(boxes: Box[], feet: number, radius: number): Box[] {
    const gate = garageGateBoxes(this.home, this.homeGarage.open, radius);
    if (gate.length) boxes = [...boxes, ...gate];
    const rb = this.rushBlockers(radius);
    if (rb.length) boxes = [...boxes, ...rb];
    const c = this.suburbs?.costco;
    if (!c || feet < COSTCO_WALL_H - 0.8) return boxes;
    return [...boxes.filter((b) => !costcoGroundBox(c, b)), ...costcoRoofBoxes(c, radius)];
  }

  // y：腳下現在多高（S39 高架下有交流道道路，同一個位置有兩層，取不高過腳下的那層）；沒給是最高那層（從上面掉下來的東西）
  private groundAt(p: Point, y?: number) {
    const homeY = homeFloorY(this.home, p, y);
    if (homeY !== null) return homeY;
    const yardY = homeYardY(this.home, p); // 後院架高木平台、泳池池底（2026-11-20）
    if (yardY !== null) return yardY;
    const deck = costcoDeckY(this.suburbs?.costco ?? null, p, y);
    if (deck !== null) return deck;
    if (y !== undefined && y < ROOM_Y + 20 && (roomAt(p) || inOffice(p))) return ROOM_Y; // 軍艦的房間（地圖底下，S147）、OFFICE（S162）
    const ship = shipFloor(this.port, p, y); // 軍艦舷梯、甲板（S140）：腳下夠高才站上去，底下涉水的照水底
    if (ship != null) return ship;
    const hw = this.deckAt(p, y);
    if (hw != null) return hw;
    const pier = this.pier && pierY(this.pier, p); // 碼頭棧板（S139）
    if (pier != null) return pier;
    if (deckOn(this.suburbs?.bikeway ?? null, p)) return DECK_Y; // 觀海平台（S158）：前段懸在沙灘坡上
    const quay = quayFloor(this.port, p); // 軍港水泥碼頭（S146）：蓋過底下的沙灘坡
    if (quay != null) return quay;
    const stop = this.gondola?.stops.find(s => Math.hypot(s.x - p.x, s.z - p.z) < 2.8);
    if (stop) return stop.y + 0.12;
    const leisure = leisureHeight(this.leisure, p);
    if (leisure !== null) return leisure;
    const sub = this.suburbs && suburbHeight(this.suburbs, p);
    if (sub != null) return sub;
    // 地下道坑道（S35；路口那格回地面，下層要另外照 roadY 算）
    const dip = underpassHeight(this.unders, p, false);
    if (dip != null) return dip;
    return this.onDistrict(p) ? PLATE_TOP : 0;
  }

  private onDistrict(p: Point) {
    return !!this.layout?.districts.some((d) => p.x > d.x && p.x < d.x + d.width && p.z > d.z && p.z < d.z + d.depth);
  }

  private applyView(v: View) {
    this.camera.near = v.near;
    this.camera.far = v.far;
    this.camera.updateProjectionMatrix();
    const fog = this.scene.fog as THREE.Fog;
    fog.near = v.fogNear;
    fog.far = v.fogFar;
  }

  private setMode(mode: CityMode) {
    this.mode = mode;
    if (this.pixelOn) this.pixel?.setWalking(mode === 'walk');
    this.setTimeDriven(PLAY && mode === 'walk'); // 遊玩模式照遊戲時間，俯瞰（含選落點）照深淺色
    if (this.hovered !== null) this.setHovered(null);
    this.labels.domElement.style.cursor = mode === 'orbit' ? 'grab' : mode === 'choose' || this.pixelOn ? 'crosshair' : 'default'; // 2D 走路時游標就是準心
    this.emitMode();
  }

  private emitMode(locked = this.look.isLocked) {
    this.events.mode(this.mode, locked);
  }

  setGossipCount(count: number) {
    this.gossipCount = Math.max(0, count);
    this.leisureModel?.setCount(this.gossipCount);
  }

  private leisureHere() {
    if (this.mode !== 'walk' || this.driving || this.inVehicle || this.flight || this.tower || this.dead !== null) return null;
    const site = leisureAt(this.leisure, this.eye);
    return site && canInteractLeisure(site, this.eye, this.eye.y - EYE_HEIGHT) ? site : null;
  }

  /** 景點入口可從城市工具列前往，走路時才開放。 */
  travelLeisure(kind: LeisureKind) {
    if (this.mode !== 'walk' || this.driving || this.inVehicle || this.flight || this.tower || this.dead !== null) return false;
    const site = this.leisure?.sites.find(s => s.kind === kind);
    if (!site) return false;
    this.stopAiming(); this.rite = null; this.autoWalk = null;
    this.keys.clear(); this.jumpY = this.jumpV = 0;
    this.eye.set(site.entry.x, EYE_HEIGHT, site.entry.z);
    this.walkUnder = false;
    this.camera.position.copy(this.eye);
    this.camera.lookAt(site.center.x, EYE_HEIGHT, site.center.z);
    return true;
  }

  private nearbyGondolaStop(): 0 | 1 | null {
    if (!this.gondola || this.mode !== 'walk' || this.driving || this.inVehicle || this.flight || this.tower || this.dead !== null || this.railWalk || this.gondolaWalk) return null;
    const i = this.gondola.stops.findIndex(s => Math.hypot(s.x - this.eye.x, s.z - this.eye.z) < 3.3 && Math.abs(this.feet() - s.y) < 0.7);
    return i < 0 ? null : i as 0 | 1;
  }

  // 纜車提示（S122）：車廂裡看車門開了沒；月台上看有沒有車廂停著開門
  private gondolaHint(): CarHint {
    if (!this.gondola || this.mode !== 'walk' || this.dead !== null) return null;
    const now = Date.now() / 1000;
    const w = this.gondolaWalk;
    if (w) {
      const c = cabinAt(this.gondola, now, w.id);
      return c.stop !== null && c.doors >= DOOR_PASS ? 'gondola-exit' : 'gondola-ride';
    }
    const stop = this.nearbyGondolaStop();
    if (stop === null) return null;
    return openCabinAt(this.gondola, now, stop) !== null ? 'gondola-board' : 'gondola-wait';
  }

  /**
   * 月台旁的軌道區（S122，gondola.ts 的 fenceAt）：一般走路走進去時，剛好是停著、開著門的車廂門口就換成在車廂裡走（不用按鍵），
   * 不然退回這一步前的位置（車廂進出站、繞迴轉輪的地方人不能站）；本來就在裡面（傳送、復活）推到最近的邊外。
   */
  private gondolaGate(prev: Point) {
    const g = this.gondola;
    if (!g || this.gondolaWalk || this.mode !== 'walk' || this.flight || this.driving || this.inVehicle || this.tower || this.railWalk || this.dead !== null) return;
    const i = fenceAt(g, this.eye);
    if (i === null) return;
    const board = boardAt(g, Date.now() / 1000, this.eye);
    if (board) {
      this.gondolaWalk = { id: board.id, ...board.l };
      this.jumpY = this.jumpV = 0;
      if (this.hovered !== null) this.setHovered(null);
      return;
    }
    const p = fenceAt(g, prev) === null ? prev : fenceOut(g, i, this.eye);
    this.eye.x = p.x;
    this.eye.z = p.z;
  }

  // 纜車按 F 上下車（2026-11-12 使用者要求比照捷運；走進走出照樣可以）：月台上有車廂停著、門開著就站進車門裡
  private boardGondola() {
    const g = this.gondola;
    const i = this.nearbyGondolaStop();
    if (!g || i === null) return false;
    const id = openCabinAt(g, Date.now() / 1000, i);
    if (id === null) return false;
    this.stopAiming();
    this.gondolaWalk = { id, ...BOARD_POINT };
    this.jumpY = this.jumpV = 0;
    if (this.hovered !== null) this.setHovered(null);
    return true;
  }

  // 車廂裡按 F：到站、門開著就下到那站的出口（站外月台）；行進中不理
  private gondolaF() {
    const g = this.gondola!;
    const c = cabinAt(g, Date.now() / 1000, this.gondolaWalk!.id);
    if (c.stop === null || c.doors < DOOR_PASS) return;
    const p = g.stops[c.stop].exit;
    this.gondolaWalk = null;
    this.eye.set(p.x, this.groundAt(p) + EYE_HEIGHT, p.z);
    this.camera.position.copy(this.eye);
  }

  /** Q 回俯瞰：不在車廂裡了（人留在原地，之後由各自的流程放位置） */
  private leaveGondola() {
    this.gondolaWalk = null;
  }

  /**
   * 在纜車車廂裡走（S122，使用者要求跟一般走路同一套操作：WASD、Shift、V 第一／第三人稱、滑鼠轉頭）：
   * 人用車廂局部座標記（gondola.ts 的 cabinStep），每格照車廂位置換回世界、跟著車廂走（同環狀線車廂 railWalk 的 train）；
   * 車門關著時被牆擋住，停站車門開了從門口走出去就回到月台一般走路。
   */
  private walkGondola(dt: number) {
    const g = this.gondola;
    const w = this.gondolaWalk!;
    if (!g) {
      this.gondolaWalk = null;
      return this.settle();
    }
    const c = cabinAt(g, Date.now() / 1000, w.id);
    const [fw, stf] = moveInput(this.keys);
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const step = (fw || stf) && !this.paused ? WALK_SPEED * (running ? RUN_FACTOR : 1) * dt : 0;
    const move = step ? moveDir(look, fw, stf) : null;
    // 世界的位移換到車廂局部（車廂只平移不轉向）
    const d = move ? toCabin({ x: 0, z: 0, heading: c.heading }, { x: move.x * step, z: move.z * step }) : { x: 0, z: 0 };
    const r = cabinStep(w, d, c.stop !== null && c.doors >= DOOR_PASS);
    w.x = r.l.x;
    w.z = r.l.z;
    const p = fromCabin(c, r.l);
    if (r.out) {
      // 從開著的車門走出去：回到月台一般走路
      this.gondolaWalk = null;
      this.eye.set(p.x, this.groundAt(p) + EYE_HEIGHT, p.z);
      this.camera.position.copy(this.eye);
      return;
    }
    this.eye.set(p.x, c.y + EYE_HEIGHT, p.z);
    // 第三人稱：在身後近一點、夾在車廂裡（車廂很小，照一般的 THIRD_DISTANCE 鏡頭會在車外、被車身擋住）
    const cam = this.eye.clone();
    if (this.thirdPerson && !this.scoped) {
      const right = new THREE.Vector3(-look.z, 0, look.x).normalize();
      cam.addScaledVector(look, -0.9).addScaledVector(right, 0.08);
      const l = toCabin(c, cam);
      const q = fromCabin(c, { x: Math.max(-CABIN.inner + 0.05, Math.min(CABIN.inner - 0.05, l.x)), z: Math.max(CABIN.back + 0.05, Math.min(CABIN.front - 0.05, l.z)) });
      cam.set(q.x, Math.max(c.y + 0.1, Math.min(c.y + CABIN.roof - 0.16, cam.y)), q.z);
    }
    this.camera.position.copy(cam);
    const fov = this.scoped ? SCOPE_FOV : walkFov(this.camera.aspect);
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.firstPerson = !this.thirdPerson;
    const since = performance.now() / 1000 - this.attackAt;
    const attacking = isGun(this.weapon) ? since < SHOOT_SECONDS && 'shoot' : since < PUNCH_SECONDS && 'punch';
    this.myPose = attacking || (!move ? 'idle' : running ? 'sprint' : 'walk');
    this.updateAvatar(move, dt);
  }

  private nearSpringBoard() {
    const b = this.leisure?.board;
    return !!b && this.mode === 'walk' && !this.driving && !this.inVehicle && !this.tower && !this.flight && this.dead === null && Math.hypot(this.eye.x - b.x, this.eye.z - b.z) < 1.8;
  }

  /** 泡在溫泉裡（S122）：腳在池裡、走路中（不在載具、塔上、車站）。同步給別人的 rest 'soak' 照它。 */
  private soaking() {
    return this.mode === 'walk' && !this.driving && !this.inVehicle && !this.tower && !this.railWalk && !this.gondolaWalk && inSpringWater(this.leisure, this.eye);
  }

  /**
   * 告示牌掃描轉場（S122）：把人放進池裡就好，之後照常走（WASD、V、滑鼠轉頭、跳都沿用 walk()）。
   * 挑離別人（含大姐）最遠的位置，多人同時掃描也不會疊在一起；面向池心。
   */
  soakFromBoard() {
    const site = this.leisure?.sites.find(s => s.kind === 'spring');
    if (!site || this.mode !== 'walk' || this.dead !== null || this.driving || this.inVehicle || this.flight || this.tower) return false;
    this.stopAiming(); this.rite = null; this.autoWalk = null;
    this.keys.clear(); this.jumpY = this.jumpV = 0; this.walkUnder = false;
    const others = [...[...this.peers.values()].filter((p) => p.state.mode === 'walk').map((p) => p.shown), ...(this.leisureModel?.hostSpot() ? [this.leisureModel.hostSpot()!] : [])];
    const entrance = Math.atan2(site.entry.z - site.center.z, site.entry.x - site.center.x);
    let best = { x: site.center.x, z: site.center.z }, room = -1;
    // 優先站在大姐左右兩側、跟她一樣靠在池緣內側（2026-11-12 使用者要求）：從最近的開始左右輪流，被別人站了（SOAK_GAP 內）才往外
    const host = this.leisureModel?.hostSpot();
    if (host) {
      const ha = Math.atan2(host.z - site.center.z, host.x - site.center.x);
      const hr = Math.hypot(host.x - site.center.x, host.z - site.center.z);
      for (const k of [1, -1, 2, -2, 3, -3]) {
        const a = ha + k * SOAK_STEP;
        const p = { x: site.center.x + Math.cos(a) * hr, z: site.center.z + Math.sin(a) * hr };
        if (others.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > SOAK_GAP)) {
          best = p;
          room = Infinity;
          break;
        }
      }
    }
    if (room < 0) for (const r of [2, 3.6, 4.8]) for (let i = 0; i < 12; i++) {
      const a = entrance + Math.PI / 12 + i / 12 * Math.PI * 2;
      const p = { x: site.center.x + Math.cos(a) * r, z: site.center.z + Math.sin(a) * r };
      const d = others.reduce((m, o) => Math.min(m, Math.hypot(o.x - p.x, o.z - p.z)), 99) - (r === 3.6 ? 0 : 0.01); // 一樣空時挑中間那圈
      if (d > room) { room = d; best = p; }
    }
    this.eye.set(best.x, SPRING.floor + EYE_HEIGHT, best.z);
    // 3D 掃描入池預設用第一人稱，直接站在大姊身旁；2D 保留自己的像素鏡頭。
    if (!this.pixelOn) this.thirdPerson = false;
    else if (this.pixel) {
      // 入池後保留近景；轉場期間看完整池邊，回到操作時再接回人物跟隨。
      const width = this.container.clientWidth;
      this.pixel.zoom = width < 600 ? 3 : 4;
      this.springReveal = { center: host ? { x: (best.x + host.x) / 2, z: (best.z + host.z) / 2 } : { ...best }, until: performance.now() + 2400 };
    }
    this.camera.position.copy(this.eye);
    // 站在大姐旁邊時鏡頭直接面對她（使用者要求），不然面向池心
    const face = host && room === Infinity ? host : site.center;
    this.camera.lookAt(face.x, this.eye.y, face.z);
    return true;
  }

  /** 走路站在市政大樓大門口（S130）。 */
  private nearCityHall() {
    if (!this.layout || this.mode !== 'walk' || this.driving || this.inVehicle || this.flight || this.tower || this.dead !== null) return false;
    return this.eye.y - EYE_HEIGHT < 0.5 && !!cityHallDoorAt(this.layout.districts, this.eye);
  }

  /** 站在實驗室門口（S193）：走路、地面、不在載具或頂樓。 */
  private nearLab() {
    if (!this.suburbs?.lab || this.mode !== 'walk' || this.driving || this.inVehicle || this.flight || this.tower || this.dead !== null) return false;
    return this.eye.y - EYE_HEIGHT < 0.5 && atLabDoor(this.suburbs.lab, this.eye);
  }

  private openLab() {
    if (this.paused || !this.events.lab || !this.nearLab()) return false;
    this.stopAiming(); this.keys.clear(); this.look.unlock();
    this.events.lab();
    return true;
  }

  private openCivic() {
    if (this.paused || !this.events.civic || !this.nearCityHall()) return false;
    this.stopAiming(); this.keys.clear(); this.look.unlock();
    this.events.civic();
    return true;
  }

  private interactLeisure() {
    if (this.paused) return false;
    if (this.nearSpringBoard()) { this.keys.clear(); this.look.unlock(); this.events.springBoard?.(); return true; }
    const site = this.leisureHere();
    if (!site) return false;
    this.stopAiming(); this.rite = null; this.autoWalk = null;
    // 溫泉直接走進池子（S122），只剩八卦山按 E 開留言
    if (site.kind === 'gossip') {
      this.keys.clear(); this.look.unlock(); this.events.gossip?.();
    }
    return true;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    // 組合鍵（Ctrl+S、Ctrl+D…）是瀏覽器或面板的快捷鍵，不算走路
    if (isEditable(e.target)) return;
    if(this.hopRecoverLeft>0&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))this.hopRecoverLeft=0;
    if(this.hopCrashCamera&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyT','KeyE','KeyV','KeyQ','Escape'].includes(e.code))this.stopHopCrashCamera();
    // 標記輪盤：按住 Alt（像 LOL），位置是按下那刻準心對到的；preventDefault 讓瀏覽器不把焦點移到選單
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      if (this.mode !== 'walk') return;
      e.preventDefault();
      if (!e.repeat) this.openPingWheel();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.mode === 'choose' && e.code === 'Escape') this.cancelChoose();
    if(this.mode==='walk'&&e.code==='KeyE'&&!e.repeat&&this.hopInteract()){e.preventDefault();return;}
    if (this.mode !== 'walk' || this.paused) return;
    if(this.hopRiding&&e.code!=='KeyT'&&e.code!=='Escape'){e.preventDefault();return;}
    // 擺盪重蓋（S189）：空白鍵鬆鉤、Esc 放棄，其他鍵不理
    if (this.rebuildPlay) {
      if (e.code === 'Space' || e.code === 'Escape') e.preventDefault();
      if (e.code === 'Escape') this.endRebuild(true);
      else if (e.code === 'Space' && !e.repeat) release(this.rebuildPlay.g);
      return;
    }
    if (e.code === 'KeyK' && !e.repeat && this.startRebuild()) {
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyL' && !e.repeat && this.hovered && this.rebuilds.has(this.hovered) && this.events.resetRebuild) {
      this.look.unlock(); // 要點確認視窗
      this.events.resetRebuild(this.hovered);
      return;
    }
    if (this.homeCookingKey(e)) {
      e.preventDefault();
      if (!e.repeat && e.code === 'KeyF') this.cookingAudio.play('throw');
      return;
    }
    updateShiftKeys(this.keys, e, true);
    if (this.seaCombat?.active && e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.fireCannon(); return; }
    // 同步點的繞圈鏡頭（S36）：按任何鍵跳過（Q 照樣回俯瞰）
    if (this.sync && e.code !== 'KeyQ') {
      e.preventDefault();
      return this.endSync();
    }
    // 秘技（S126）：上上下下左左右右變身怪獸；方向鍵照樣會走一下
    if (!e.repeat && KONAMI.includes(e.code) && konami(this.konamiBuf, e.code, performance.now() / 1000)) this.startKaiju();
    // 反過來（右右左左下下上上）召喚一隻電腦控制的怪獸（S129）
    if (!e.repeat && KONAMI.includes(e.code) && konami(this.summonBuf, e.code, performance.now() / 1000, KONAMI_REVERSE)) this.summonKaiju();
    if (!e.repeat && KONAMI.includes(e.code) && konami(this.titanBuf, e.code, performance.now() / 1000, TITAN_CODE)) this.startKaiju(true);
    if (!e.repeat && KONAMI.includes(e.code) && konami(this.titanSummonBuf, e.code, performance.now() / 1000, TITAN_CODE_REVERSE)) this.summonKaiju(true);
    // 變身中只認移動、Shift、Q（不能上車、開單、換槍、跳）
    if ((this.kaiju || this.seaPilot) && e.code !== 'KeyQ' && !MOVE_KEYS[e.code] && !e.code.startsWith('Shift')) {
      if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
      return;
    }
    // 按住不放時系統會連發 keydown：切換類的鍵只認第一下，不然 F 會上車下車一直切
    if (e.repeat && ['KeyQ', 'KeyV', 'KeyF', 'KeyR', 'KeyI', 'KeyP'].includes(e.code)) return;
    if (e.code === 'KeyQ') this.exitWalk();
    // 死掉期間只能 Q 回俯瞰
    else if (this.dead !== null) return;
    // 飛行中不切：飛行目的地是起飛時照視角算好的，落地會跳一下
    else if (e.code === 'KeyV' && !this.flight) {
      if (this.seaCombat?.active) { this.seaCombat.farView = !this.seaCombat.farView; return; }
      if (this.boating) { this.boatFirstPerson = !this.boatFirstPerson; return; }
      if (this.driving) this.carFirstPerson = !this.carFirstPerson; // 開車時切追車／駕駛座，走路的視角不變
      else this.thirdPerson = !this.thirdPerson;
    }
    else if (e.code === 'KeyF' && !this.flight) this.pressF();
    else if (e.code === 'KeyC' && !e.repeat && !this.flight) this.openSummonWheel(); // 按住 C 開叫車輪盤（S144；S131 原本按一下叫車）
    // 搭電梯（S36）：E 是 S35 的開單，使用者決定電梯改按 R；不在門口、頂樓的電梯口時 R 是換彈匣
    else if (e.code === 'KeyR' && !this.flight && this.inCar) this.startReload();
    else if (e.code === 'KeyR' && !this.flight && !this.driving && !this.inVehicle) {
      if (!this.useElevator()) this.startReload();
    }
    // 換武器（S35-3）：按住 Tab 開選盤（鏡頭不轉，滑鼠移動是選格子）；1～4 快捷鍵使用者要拿掉，統一用選盤
    // 沒鎖游標時不攔 Tab：用鍵盤的人要能切到「回到俯瞰」等按鈕
    else if (e.code === 'Tab' && (this.look.isLocked || this.pixelOn)) { // 2D 不鎖游標，走路時 Tab 一律是換武器
      e.preventDefault();
      if (!e.repeat && !this.wheel && !this.pingWheel && !this.summonWheel && this.canShoot()) {
        this.cancelGrenade();
        this.wheel = { dx: 0, dy: 0 };
        this.look.enabled = false;
        this.firing = false;
        this.events.wheel(true, null);
      }
    }
    // 軍艦砲塔室（S147 第 2 版）：彈藥架 E 取彈；砲尾 E 退彈殼、抱著砲彈按住 E 送彈（放開就重來）
    else if (e.code === 'KeyI' && this.cycleHomeTv()) e.preventDefault();
    else if (e.code === 'KeyP' && this.toggleHomePs5()) e.preventDefault();
    else if (e.code === 'KeyE' && this.interior?.room === 'turret' && !this.seaCombat?.active) { e.preventDefault(); if (!e.repeat) this.roomUse(); this.loadKey = true; }
    // 準心對到的建築開單（S35 前是左鍵；開面板要用滑鼠，所以放開游標）
    else if (e.code === 'KeyE' && !e.repeat && this.officeDoorE()) e.preventDefault(); // OFFICE 側門、出口（S162）：排在開工單前，只在門前一小塊有效
    else if (e.code === 'KeyE' && !e.repeat && this.interactCostcoOrHome()) e.preventDefault();
    else if (e.code === 'KeyE' && !e.repeat && this.openCivic()) e.preventDefault();
    else if (e.code === 'KeyE' && !e.repeat && this.openLab()) e.preventDefault();
    else if (e.code === 'KeyE' && !e.repeat && this.interactLeisure()) e.preventDefault();
    else if (e.code === 'KeyE' && !e.repeat && this.transferLine()) e.preventDefault();
    else if (e.code === 'KeyE' && !e.repeat && !this.riteView && this.cleanAction()) e.preventDefault();
    else if (e.code === 'KeyE' && !e.repeat && !this.riteView && this.lieDown()) e.preventDefault();
    else if (e.code === 'KeyE' && this.riteView) return; // 聖地面板開著（不暫停）時 E 是 CityView 關面板，場景不再開一次
    else if (e.code === 'KeyE' && !e.repeat && this.riteAtSpot()) e.preventDefault();
    else if (e.code === 'KeyE' && !e.repeat && this.nearTemple()) {
      this.look.unlock();
      this.events.temple(this.nearTemple()!);
    }
    else if (e.code === 'KeyE' && !e.repeat && this.hovered && !this.driving && !this.flight) {
      this.look.unlock();
      this.events.pick(this.hovered);
    }
    else if (e.code === 'Space') {
      // 開車時按住是手煞車；走路、頂樓是跳（只能從腳下起跳，按住不放不連跳）；空中是開傘（S36）
      e.preventDefault(); // 不要捲動頁面
      const t = this.tower;
      if (this.driving || this.piloting || this.flying || this.armyRide || this.boating) this.keys.add(e.code); // 開車、坦克是手煞車、開直升機是上升、開飛機、戰鬥機是拉起
      else if (e.repeat || this.flight) return;
      else if (t?.phase === 'air') t.fall.chute = !t.fall.chute; // 再按一次收傘（使用者決定，可以再開）
      else if ((!t || t.phase === 'roof') && !this.jumpY) this.jumpV = JUMP_SPEED; // 頂樓也是跳（跳著衝出邊緣才跳傘，見 walkRoof）
    } else if (e.code === 'KeyH' && this.driving) {
      this.keys.add(e.code); // 按住閃大燈，放開就熄（driveCar 照它擺）
      // 人力車的鈴（S159）：lt 只亮 BELL_FLASH，連按時別人才收得到一下一下的鈴（每 0.1 秒送一次）
      if (!e.repeat) this.flashUntil = performance.now() / 1000 + (isPedaled(this.driving.car.variant) ? BELL_FLASH : FLASH_MIN);
      if (!e.repeat && isPedaled(this.driving.car.variant)) {
        this.events.bell(0);
        this.ringBell(-1, { x: this.eye.x, z: this.eye.z, heading: this.driving.state.heading });
      } // 腳踏車（S158）：H 按鈴；別人照 lt 從無到有聽到
    } else if (MOVE_KEYS[e.code] || e.code.startsWith('Shift')) {
      this.keys.add(e.code);
      e.preventDefault(); // 方向鍵不要捲動頁面
    }
  };

  // 自己 requestPointerLock 才接得到 promise：Esc 後一秒內再鎖 Chrome 會拒絕，沒接住會變成 Uncaught (in promise)；
  // 被拒時「點一下繼續走」維持顯示，再點一次就好
  private lockPointer() {
    if (this.pixelOn || this.cookCam.on) return; // 2D、料理鏡頭不鎖游標
    const req = this.labels.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
    req?.catch(() => {});
  }

  private onKeyUp = (e: KeyboardEvent) => {
    updateShiftKeys(this.keys, e, false);
    this.keys.delete(e.code);
    if (e.code === 'KeyE') this.loadKey = false;
    if (e.code === 'Tab') this.closeWheel(true);
    if (e.code === 'KeyC') this.closeSummonWheel(true);
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault();
      this.closePingWheel(true);
    }
  };

  // 開車時滑鼠繞著車看（PointerLockControls 轉的會被追車鏡頭的 lookAt 蓋掉）；靈敏度跟它一樣 0.002
  private onDriveLook = (e: MouseEvent) => {
    if(this.hopCrashCamera&&this.look.isLocked&&(e.movementX||e.movementY))this.stopHopCrashCamera();
    // 開直升機也一樣（S35，使用者要求），上下看的範圍大一點
    const d = this.driving ?? (this.aboard || this.seaCombat?.active || this.seaPilot || this.aaGun ? this.heliLook : null); // 艦砲（S145）也用 heliLook，yaw 是絕對方向
    if (!d || !this.look.isLocked || this.paused || this.wheel || this.pingWheel || this.summonWheel) return; // 選盤開著時滑鼠是選格子
    // 艦砲的落點視角（V）：滑鼠拖落點——左右往側邊、上下拉遠拉近（使用者回報從高空看落點時不能移動）
    const c = this.seaCombat;
    if (c?.active && c.farView && this.farAim) {
      const h = c.farYaw ?? c.heading; // 跟鏡頭同一個固定朝向，拖的方向才不會跟著轉
      const k = FAR_AIM_PER_PX;
      const x = this.farAim.x - Math.cos(h) * e.movementX * k + Math.sin(h) * -e.movementY * k;
      const z = this.farAim.z + Math.sin(h) * e.movementX * k + Math.cos(h) * -e.movementY * k;
      const o = c.origin();
      const dist = Math.hypot(x - o.x, z - o.z);
      const max = SHELL_MAX_RANGE;
      this.farAim = dist > max ? { x: o.x + ((x - o.x) / dist) * max, z: o.z + ((z - o.z) / dist) * max } : { x, z };
      return;
    }
    d.yaw -= e.movementX * 0.002;
    const [lo, hi] = this.aaGun ? AA_PITCH : this.riding ? RIDE_PITCH : this.aboard || this.seaCombat?.active || this.seaPilot ? HELI_PITCH : CHASE_PITCH;
    d.pitch = THREE.MathUtils.clamp(d.pitch + e.movementY * 0.002, lo, hi);
  };

  // 選盤開著時累計滑鼠移動（游標鎖著時 PointerLockControls 已停，鏡頭不轉）
  private onWheelMove = (e: MouseEvent) => {
    const pw = this.pingWheel;
    if (pw) {
      pw.dx += e.movementX;
      pw.dy += e.movementY;
      this.events.pingWheel?.(true, pingSlot(pw.dx, pw.dy));
    }
    const sw = this.summonWheel;
    if (sw) {
      sw.dx += e.movementX;
      sw.dy += e.movementY;
      this.events.summonWheel?.(true, summonSlot(sw.dx, sw.dy));
    }
    if (!this.wheel) return;
    this.wheel.dx += e.movementX;
    this.wheel.dy += e.movementY;
    this.events.wheel(true, wheelSlot(this.wheel.dx, this.wheel.dy));
  };

  // 關選盤：choose 為 true 時換成指到的那格
  private closeWheel(choose: boolean) {
    if (!this.wheel) return;
    const slot = wheelSlot(this.wheel.dx, this.wheel.dy);
    this.wheel = null;
    if (!this.summonWheel && !this.pingWheel) this.look.enabled = true;
    this.events.wheel(false, null);
    if (choose && slot) this.equip(slot);
  }

  // 標記輪盤：準心對到天空、太遠（pingPoint 是 null）就不開；開著時鏡頭不轉、不開槍，世界不放慢
  private openPingWheel() {
    const at = this.pingPoint();
    if (!at || this.pingWheel || this.wheel) return;
    this.cancelGrenade();
    this.pingWheel = { dx: 0, dy: 0, at };
    this.look.enabled = false;
    this.firing = false;
    this.events.pingWheel?.(true, null);
  }

  // 關標記輪盤：choose 為 true 而且指到一格就標
  private closePingWheel(choose: boolean) {
    const pw = this.pingWheel;
    if (!pw) return;
    this.pingWheel = null;
    if (!this.wheel && !this.summonWheel) this.look.enabled = true;
    this.events.pingWheel?.(false, null);
    const slot = pingSlot(pw.dx, pw.dy);
    if (choose && slot) this.events.ping?.(slot, pw.at);
  }

  // 切到別的視窗時放開的鍵收不到 keyup，全部當成放開，不然會一直走
  private onBlur = () => {
    this.keys.clear();
    this.loadKey = false;
    this.stopAiming();
  };

  // 指標被系統收走只取消瞄準與蓄力，不像失焦那樣放開 WASD（S96）
  private onPointerCancel = () => this.stopAiming();

  // 停止連發、關狙擊鏡與選盤（失焦、暫停、回俯瞰、死掉、游標被放開）
  private stopAiming() {
    this.cancelGrenade();
    this.firing = false;
    this.aaFiring = false;
    this.setScope(false);
    this.closeWheel(false);
    this.closePingWheel(false);
    this.closeSummonWheel(false);
  }

  // 游標鎖被放開（Esc）：PointerLockControls 在選盤時關著、不會處理，這裡收掉
  private onLockChange = () => {
    if (!document.pointerLockElement) this.stopAiming();
  };

  // ---- 通緝（S56，見 wanted.ts）----

  // 自己犯了罪
  private crime(c: Crime) {
    if (this.mode !== 'walk' || (this.anyKaiju() && c !== 'seaAttack' && c !== 'navalCollision')) return; // 變身怪獸不算犯罪（S126 使用者決定）
    this.wanted = commit(this.wanted, c);
    this.emitWanted();
  }

  // 每格：警察看不看得到你（S56-2 起有警察；現在還沒有，就一直是看不到）
  // 城裡有沒有人變身怪獸（自己或別人）
  private anyKaiju() {
    return !!this.kaiju || [...this.peers.values()].some((p) => p.state.kaiju > 0);
  }

  private updateWanted(dt: number) {
    // 有人變身怪獸時通緝全部作廢（S126 使用者決定：警察都去打怪獸）
    if (this.anyKaiju() && !(this.suburbs && inSea(this.suburbs, this.eye))) {
      if (this.wanted.stars) {
        this.wanted = WANTED_NONE;
        this.emitWanted();
      }
      return;
    }
    if (this.mode === 'walk' && this.dead === null) {
      const w = shareStars(this.wanted, this.crewStars(), this.crewSeen);
      if (w !== this.wanted) {
        this.wanted = w;
        this.emitWanted();
      }
    }
    if (!this.wanted.stars) return;
    // 躲在聖地園區裡（警察沒看到）通緝不會自己退掉（S50-7，使用者決定）：要找 NPC 領用具、把髒東西掃乾淨才清掉（updateCleaning）；
    // 警察追進園區看到你就照常算（2026-11-04 使用者決定）
    const hiding = this.wanted.stars > 0 && !!this.refuge() && !this.policeSeen;
    this.wanted = this.mode === 'walk' && this.dead === null ? (hiding ? this.wanted : tickWanted(this.wanted, dt, this.policeSeen)) : WANTED_NONE;
    this.emitWanted();
  }

  // 同一台載具上的人（連線編號 → 通緝幾顆星）：當乘客是駕駛加同車的其他乘客；自己開就是坐自己車的乘客
  private crewStars() {
    const crew = new Map<number, number>();
    const ride = this.riding;
    const mode = ride ? { heli: 'ride', car: 'carride', plane: 'planeride' }[ride.kind] : this.driving ? 'carride' : this.piloting ? 'ride' : this.flying ? 'planeride' : null;
    const pilot = ride ? ride.pilot : this.connId;
    if (!mode || pilot === null || pilot < 0) return crew;
    for (const [id, p] of this.peers) {
      if (id === pilot && ride) crew.set(id, p.state.stars);
      else if (p.state.mode === mode && p.state.ride === pilot) crew.set(id, p.state.stars);
    }
    return crew;
  }

  private clearWanted() {
    this.wanted = WANTED_NONE;
    this.emitWanted();
  }

  private emitWanted() {
    const key = `${this.wanted.stars}|${evading(this.wanted)}`;
    if (key === this.wantedShown) return;
    this.wantedShown = key;
    this.events.wanted(this.wanted.stars, evading(this.wanted));
  }

  // ---- 警察（S56-2，見 police.ts）----

  // 被追的人在哪（走路是眼睛、開車是車、在直升機飛機上是機身）；不在城裡或死了是 null
  private policeTarget(): (Point & { onFoot: boolean }) | null {
    if (this.mode !== 'walk' || this.flight || this.dead !== null) return null;
    if (this.suburbs && inSea(this.suburbs, this.eye)) return null; // 陸上警力不出海；保留共用星數，上岸後接手
    // 聖地園區裡照常追（2026-11-04 使用者要求；S50 原本警察只開到園區門口等，追到一半卡在外面）
    if (this.driving) return { x: this.driving.state.x, z: this.driving.state.z, onFoot: false };
    if (this.aboard) return { x: this.eye.x, z: this.eye.z, onFoot: false };
    return { x: this.eye.x, z: this.eye.z, onFoot: true };
  }

  // 從 a 看得到 b（沒被建築擋住）
  private lineOfSight(a: Point, b: Point) {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    return clearDistance(a, b, this.buildingBoxes) >= d - 0.3;
  }

  private spawnCruiser(target: Point) {
    const layout = this.layout;
    if (!layout) return;
    const at = spawnSpot(layout.intersections, target, Math.random);
    if (!at) return;
    const P = this.police;
    const id = P.nextId++;
    P.cruisers.push({ id, state: { x: at.x, z: at.z, heading: Math.atan2(target.x - at.x, target.z - at.z), speed: 0, slip: 0 }, stuck: 0, reverse: 0, burnt: false });
    for (let i = 0; i < CREW; i++) P.cops.push({ id: P.nextId++, car: id, x: at.x, z: at.z, heading: 0, hp: COP_HP, state: 'aboard', t: 0 });
  }

  // 叫車流裡離你最近的一台警車來追：從它現在的位置、車速接著開（只叫地面那層的；地下道下面的留著）。
  // 不是主機時送 cop 事件請主機移出車流，ids 記在 taken，主機那包還沒拿掉前別把它畫回來。沒有叫得來的回 false
  private recruitPatrol(target: Point): boolean {
    const tr = this.traffic?.state;
    if (!tr) return false;
    const P = this.police;
    const d = (c: Car) => {
      const p = carPose(tr, c);
      return Math.hypot(p.x - target.x, p.z - target.z);
    };
    const car = tr.cars.filter((c) => c.variant === POLICE_VARIANT && !c.free && !c.burnt && !carUnder(tr, c)).reduce<Car | null>((a, c) => (!a || d(c) < d(a) ? c : a), null);
    if (!car) return false;
    const pose = carPose(tr, car);
    const id = P.nextId++;
    P.cruisers.push({ id, state: { x: pose.x, z: pose.z, heading: pose.heading, speed: car.v ?? 0, slip: 0 }, stuck: 0, reverse: 0, burnt: false });
    for (let i = 0; i < CREW; i++) P.cops.push({ id: P.nextId++, car: id, x: pose.x, z: pose.z, heading: 0, hp: COP_HP, state: 'aboard', t: 0 });
    tr.cars.splice(tr.cars.indexOf(car), 1);
    if (!this.trafficHost && car.id !== undefined) {
      this.trafficEvents.push({ k: 'cop', i: car.id });
      P.taken.set(car.id, performance.now() / 1000);
    }
    this.redrawCars();
    return true;
  }

  // 全城超過上限時放掉一台（連同車上、下了車的警察）
  private releaseCruiser(c: Cruiser) {
    const P = this.police;
    P.cruisers = P.cruisers.filter((x) => x !== c);
    P.gone.delete(c.id);
    this.dropCruiserView(c.id);
    P.cops = P.cops.filter((p) => p.car !== c.id || (this.dropCopRig(p.id), false));
  }

  // 主機：沒有人在被追（自己沒有警察、別人也沒送警車來）時，每 PATROL_REFILL 秒補一台警車回車流，補到 PATROLS 台。
  // 叫走的不用一台一台還：被追的人中途離開、警車被打爛，車流都會自己補回來
  private refillPatrols(dt: number) {
    const tr = this.traffic?.state;
    const chased = this.police.cruisers.length > 0 || [...this.peerPolice.values()].some((p) => p.view.cars.length > 0);
    if (!tr || chased || tr.cars.filter((c) => c.variant === POLICE_VARIANT && !c.free).length >= PATROLS) {
      this.patrolRefill = PATROL_REFILL;
      return;
    }
    if ((this.patrolRefill -= dt) > 0) return;
    this.patrolRefill = PATROL_REFILL;
    if (addCar(tr, POLICE_VARIANT)) this.redrawCars();
  }

  // 收掉全部警察（星星沒了、離開城市）
  private clearPolice() {
    for (const id of [...this.copRigs.keys()]) this.dropCopRig(id);
    for (const id of [...this.cruiserViews.keys()]) this.dropCruiserView(id);
    this.police = { cruisers: [], cops: [], nextId: this.police.nextId, respawn: 0, gone: new Map(), goals: new Map(), knocked: new Map(), taken: this.police.taken };
    this.policeSeen = false;
    this.dropCopter();
    this.copterRespawn = 0;
  }

  private inCity(p: Point) {
    const c = this.cityArea;
    return !!c && p.x >= c.minX && p.x <= c.maxX && p.z >= c.minZ && p.z <= c.maxZ;
  }

  // 一台警車還能不能追（沒被炸爛、還有沒倒的警察）
  private cruiserActive(c: Cruiser) {
    return !c.burnt && this.police.cops.some((p) => p.car === c.id && p.state !== 'down');
  }

  private updatePolice(dt: number) {
    const target = this.policeTarget();
    const stars = this.kaiju ? (this.kaiju.titan ? 0 : MAX_STARS) : this.wanted.stars; // 變身怪獸（S126）：全部警力（警車、警察、直升機）都來打你；巨人一個都不派（S197，變身前的星數也不追）
    if (!stars || !target || !this.walkArea) {
      if (this.police.cruisers.length || this.police.cops.length) this.clearPolice();
      this.policeSeen = false; // 不然警方戰鬥機（S179）設過一次 true 就一直留著、通緝不退（審查抓到：飛到海上時）
      return;
    }
    const P = this.police;
    // 全城警車只有 PATROLS 台、直升機一架（2026-11-03 使用者決定：不管幾個通緝犯，先被通緝的先拿，打掉再補）：
    // 別人在追的扣掉；同時拿到超過的（連線延遲），連線編號大的放掉最後一台
    const peerCars = [...this.peerPolice].map(([id, p]) => ({ id, n: p.view.cars.filter((c) => !c.burnt).length }));
    const taken = peerCars.reduce((a, p) => a + p.n, 0);
    const active = P.cruisers.filter((c) => this.cruiserActive(c));
    if (active.length && active.length + taken > PATROLS && peerCars.some((p) => p.n > 0 && this.connId !== null && p.id < this.connId)) this.releaseCruiser(active[active.length - 1]!);
    // 能追的不夠幾顆星的台數：先叫車流裡最近的警車（使用者要求：不要憑空生；照星數叫最近的，使用者選），車流裡沒有了才憑空派新的
    if (active.length < Math.min(cruisersFor(stars), PATROLS - taken) && !this.recruitPatrol(target)) {
      P.respawn -= dt;
      if (P.respawn <= 0) {
        this.spawnCruiser(target);
        P.respawn = POLICE_RESPAWN;
      }
    } else P.respawn = Math.min(P.respawn, 1);
    // 倒地的警察、沒人的爛車過一陣子收掉
    for (const c of P.cops) if (c.state === 'down') c.t += dt;
    P.cops = P.cops.filter((c) => {
      if (c.state === 'down' && c.t > COP_REMOVE) return this.dropCopRig(c.id), false;
      return true;
    });
    for (const c of P.cruisers) if (!this.cruiserActive(c)) P.gone.set(c.id, (P.gone.get(c.id) ?? 0) + dt);
    P.cruisers = P.cruisers.filter((c) => {
      if ((P.gone.get(c.id) ?? 0) <= WRECK_REMOVE) return true;
      P.gone.delete(c.id);
      this.dropCruiserView(c.id);
      P.cops = P.cops.filter((p) => p.car !== c.id || (this.dropCopRig(p.id), false));
      return false;
    });
    const tr = this.traffic?.state;
    const myCar = this.driving ? { ...this.driving.state, body: handlingOf(this.driving.car.variant).body } : null;
    let seen = false;
    for (const c of P.cruisers) {
      const crew = P.cops.filter((p) => p.car === c.id && p.state !== 'down');
      const aboard = crew.length > 0 && crew.every((p) => p.state === 'aboard');
      const s = c.state;
      const dist = Math.hypot(target.x - s.x, target.z - s.z);
      if (!c.burnt && aboard && dist < SEE_RANGE && this.lineOfSight(s, target)) seen = true;
      // 開車：全員在車上才追；其他時候（有人下車、全倒、炸爛）放開油門慢慢停
      // 要開去哪：一律沿路網開（每 0.5 秒重算）
      let goal = P.goals.get(c.id);
      if (!goal || (goal.t -= dt) <= 0) {
        // 追捕時跟你一樣不限路面（使用者要求）：在城外、或直線過去沒被建築、樹、桿子、橋墩擋（留車寬）就直接開向你；
        // 不然照路網繞（城裡直直切過街區會被樹、路燈卡住）。你在高架上時照舊走路網
        // 你在城外時，路網只是出城的路：開到離你最近的路上那點（城市邊的外圍道路）就直接往你開出去，不在那裡停
        const deck = this.onDeck();
        let free = !deck && (!this.inCity(s) || lineClear(s, target, this.driveBoxes, CLEAR_PAD));
        let road = free ? null : waypoint(s, target, this.layout?.roads ?? [], goal?.passed ?? null);
        if (road?.final && !deck && !this.inCity(target)) {
          if (Math.hypot(road.p.x - s.x, road.p.z - s.z) < EXIT_REACH) [free, road] = [true, null];
          else road = { ...road, final: false };
        }
        goal = free || !road ? { p: target, final: true, t: 0.5 } : { ...road, t: 0.5 };
        P.goals.set(c.id, goal);
      }
      // 開到你旁邊那條路上了（不是在繞路）就煞車、停下來讓警察下車
      const toTarget = goal.final;
      // 沿路網繞時靠右開（沿那段路往右偏 LANE_OFFSET）：路口在路中間，沿路中心線開會撞上橫貫線立在分隔島下的橋墩（瀏覽器實測卡住）
      const aim = !toTarget && goal.along ? laneAim(s, goal.p, goal.along, LANE_OFFSET) : goal.p;
      const input = !c.burnt && aboard ? chaseInput(c, aim, target.onFoot && toTarget, !toTarget && Math.hypot(goal.p.x - s.x, goal.p.z - s.z) < cornerRange(s.speed)) : { throttle: 0, steer: 0 };
      // 只算地面那層的車流（高架上、地下道下面的不擋，也不會被撞飛，審查抓到）
      // 鳴笛讓路中（頂太久）不算車流，直接穿過去
      c.ghost = Math.max(0, (c.ghost ?? 0) - dt);
      const traffic = c.ghost ? [] : (tr?.cars ?? []).filter((x) => this.sameLevel(this.carLevelOf(x), 0) && !carUnder(tr!, x));
      // 別人開的車也擋（2026-11-11 使用者回報：追 A 的警車在我畫面上直接穿過我的車）；位置由他的分頁決定，撞到只停不推
      const others: Pose[] = [...traffic.map((x) => carPose(tr!, x)), ...P.cruisers.filter((o) => o !== c).map((o) => o.state), ...this.peerPoses('drive', 0)];
      const me = myCar ? others.push(myCar) - 1 : -1;
      const before = { x: s.x, z: s.z };
      // 切成小步（同自己開車）：低 FPS 一步 0.1 秒、全速走 0.74，會穿過細的桿子
      // 物理同自己開車（carStep：坡度、草地限速、推回路面）；警車只在地面那層
      let r = { ...s, hit: null as number | null };
      let level = this.groundAt(s, 0);
      for (let i = 0, n = Math.ceil(dt / DRIVE_STEP); i < n; i++) {
        const { hit, state: st } = this.carStep(r, input, dt / n, level, false, others, POLICE_CAR);
        r = { x: st.x, z: st.z, heading: st.heading, speed: st.speed, slip: st.slip, hit };
        level = this.groundAt(st, level);
        if (hit !== null) break;
      }
      c.state = { x: r.x, z: r.z, heading: r.heading, speed: r.speed, slip: r.slip };
      Object.assign(c, updateStuck(c, input, Math.hypot(r.x - before.x, r.z - before.z), dt));
      const jammed = r.hit !== null && r.hit < traffic.length;
      c.jam = jammed ? (c.jam ?? 0) + dt : 0;
      if (c.jam > JAM_SECONDS) [c.jam, c.ghost] = [0, GHOST_SECONDS];
      // 撞到車流的車就撞開（同你開車撞；不然停在車道上的車會讓警車一直撞、倒車、再撞，瀏覽器實測卡住）
      // 不是主機時同一台 KNOCK_REPEAT 內只送一次（頂著車每格都撞到，原本每格都送、塞爆事件佇列，審查抓到）
      if (r.hit !== null && r.hit < traffic.length && Math.abs(input.throttle) > 0) {
        const other = traffic[r.hit]!;
        const now = performance.now() / 1000;
        if (other !== this.driving?.car && (this.trafficHost || now - (P.knocked.get(other.id ?? -1) ?? 0) > KNOCK_REPEAT)) {
          const v = knock({ ...s, speed: Math.max(Math.abs(s.speed), 2) * Math.sign(s.speed || 1) }, carPose(tr!, other));
          if (this.trafficHost) this.knockAway(other, v);
          else if (other.id !== undefined) {
            P.knocked.set(other.id, now);
            this.trafficEvents.push({ k: 'knock', i: other.id, ...v });
          }
        }
      }
      // 撞到你的車（S56：警察要置你於死地）：你的車被頂開、鏡頭震
      // 照相對速度把你的車推開、撞得打轉（rammed），警車自己被 drive 停下
      if (r.hit === me && this.driving && Math.abs(s.speed) > 1) {
        const was = this.driving.state;
        const now = rammed(was, s);
        this.driving.state = now;
        this.shake = Math.max(this.shake, Math.min(SHAKE * 2, Math.hypot(now.speed - was.speed, now.slip - was.slip) * CRASH_SHAKE * 2));
      }
      // 你在走路、開到附近停下來就下車（被前面的警車擋住、停在減速區裡、停在離你最近的路上但你站得比較遠也下車）
      if (aboard && target.onFoot && (dist < SLOW_DOWN || (toTarget && Math.hypot(c.state.x - goal.p.x, c.state.z - goal.p.z) < DISMOUNT)) && Math.abs(c.state.speed) < (dist < DISMOUNT ? 1.2 : 0.3)) dismount(P.cops, c);
    }
    // 下了車的警察：跑、瞄、開槍、跑回車上
    for (const cop of P.cops) {
      if (cop.state === 'aboard' || cop.state === 'down') continue;
      const car = P.cruisers.find((c) => c.id === cop.car);
      const wrecked = !car || car.burnt;
      const dist = Math.hypot(target.x - cop.x, target.z - cop.z);
      // 你在屋頂、高架上（高過地面一層）時看不到也打不到你
      const canSee = dist < SEE_RANGE && Math.abs(this.feet() - this.groundAt(cop, 0)) < 1.5 && this.lineOfSight(cop, target);
      if (canSee) seen = true;
      // 車被炸爛了回不去：一直當你在走路（不然跑回原地就算上車、人不見了，審查抓到）
      const act = copThink(cop, target, target.onFoot || wrecked, wrecked ? cop : car.state, canSee, dt);
      if (act.run) {
        const step = COP_RUN * dt;
        const q = moveWithin(cop, act.run.x * step, act.run.z * step, this.walkBoxes, this.walkArea);
        cop.x = q.x;
        cop.z = q.z;
      }
      if (act.fire) this.copFire(cop, dist);
    }
    if (this.updateCopter(dt, target, stars)) seen = true;
    this.policeSeen = seen;
    this.drawPolice(dt);
  }

  // 警察開一槍：彈道從他手上到你（沒中就偏一點），中了扣血
  private copFire(cop: Cop, dist: number) {
    const from = new THREE.Vector3(cop.x + Math.cos(cop.heading) * -0.08, this.groundAt(cop, 0) + AVATAR_HEIGHT * 0.6, cop.z - Math.sin(cop.heading) * -0.08);
    const hit = Math.random() < hitChance(dist);
    const aim = this.kaiju ? new THREE.Vector3(this.eye.x, this.eye.y - EYE_HEIGHT + KAIJU_HEIGHT * (0.3 + Math.random() * 0.4), this.eye.z) : this.driving ? new THREE.Vector3(this.driving.state.x, this.eye.y - EYE_HEIGHT + 0.25, this.driving.state.z) : new THREE.Vector3(this.eye.x, this.eye.y - 0.15, this.eye.z);
    if (!hit) aim.add(new THREE.Vector3((Math.random() - 0.5) * 1.2, (Math.random() - 0.3) * 0.6, (Math.random() - 0.5) * 1.2));
    this.addTracer(from, aim);
    this.resThreats.push({ x: cop.x, z: cop.z, r: SCARE.shot });
    if (hit) this.copHurt();
  }

  // 軍事基地的衛兵（S128）：自己闖進圍牆裡就加通緝，看得到的衛兵（範圍內、沒被城裡建築與基地建築擋）輪流開槍。
  // 有人變身怪獸時不打（大家要進去開戰鬥機打怪獸）。shortcut：衛兵每個分頁各自算、只打自己；打不倒、子彈不同步給別人
  // 衛兵被打（S128）：血同警察，倒地 GUARD_RESPAWN 秒後換一個新的站上去；被打（含在圍牆外打）之後 GUARD_ALERT 秒內圍牆外也開槍
  private guards: { hp: number; down: number | null; gen: number }[] = [];
  private guardAlert = 0;
  private hitGuard(i: number, damage: number, mine: boolean) {
    const g = (this.guards[i] ??= { hp: COP_HP, down: null, gen: 0 });
    if (g.down !== null) return;
    g.hp -= damage;
    if (mine) {
      this.crime('copHit');
      this.guardAlert = performance.now() / 1000 + GUARD_ALERT;
    }
    if (g.hp > 0) return;
    g.down = performance.now() / 1000;
    if (mine) this.crime('police');
  }

  private guardTarget: Point | null = null;
  private guardCool: number[] = [];
  private updateGuards(dt: number) {
    const base = this.suburbs?.base;
    this.guardTarget = null;
    if (!base) return;
    const now = performance.now() / 1000;
    for (const g of this.guards) if (g?.down != null && now - g.down > GUARD_RESPAWN) Object.assign(g, { hp: COP_HP, down: null, gen: g.gen + 1 });
    if (this.mode !== 'walk' || this.dead !== null || this.anyKaiju()) return;
    const me = { x: this.eye.x, z: this.eye.z };
    if (this.eye.y - EYE_HEIGHT - this.groundAt(me, 0) > GUARD_CEILING) return; // 高空飛過不算（開直升機、飛機時 eye 跟著機身）
    const intruding = inBase(base, me) || (!!this.port?.merged && inPort(this.port, me)); // 跟軍港合併（S146）：闖進軍港也算
    if (!intruding && now > this.guardAlert) return;
    this.guardTarget = me;
    if (intruding) this.crime('trespass');
    const walls = [...base.walls, ...base.buildings.map((q) => q.box)]; // 圍牆也擋視線（門口的衛兵隔著前牆打不到裡面）
    base.guards.forEach((gd, i) => {
      if (this.guards[i]?.down != null) return;
      const cool = (this.guardCool[i] ?? Math.random() * GUARD_FIRE) - dt;
      this.guardCool[i] = cool;
      const d = Math.hypot(gd.x - me.x, gd.z - me.z);
      if (cool > 0 || d > GUARD_RANGE || !this.lineOfSight(gd, me) || clearDistance(gd, me, walls) < d - 0.3) return;
      this.guardCool[i] = GUARD_FIRE * (0.8 + Math.random() * 0.4);
      const from = new THREE.Vector3(gd.x, this.groundAt(gd, 0) + gd.y + AVATAR_HEIGHT * 0.6, gd.z);
      const hit = Math.random() < hitChance(d);
      const aim = this.driving ? new THREE.Vector3(this.driving.state.x, this.eye.y - EYE_HEIGHT + 0.25, this.driving.state.z) : new THREE.Vector3(this.eye.x, this.eye.y - 0.15, this.eye.z);
      if (!hit) aim.add(new THREE.Vector3((Math.random() - 0.5) * 1.2, (Math.random() - 0.3) * 0.6, (Math.random() - 0.5) * 1.2));
      this.addTracer(from, aim);
      if (hit) this.copHurt(GUARD_DAMAGE, 'rifle');
    });
  }

  // 被警察（S56）、基地衛兵（S128）打中：扣到 0 就死
  private copHurt(damage = COP_DAMAGE, how: 'pistol' | 'rifle' = 'pistol') {
    // 開車、騎車、開直升機、飛機、當乘客時手槍打不到（同 takeHit；死在載具上不會復活，審查抓到）；看面板、手機時也不算（同 canFight）
    if (this.kaiju || this.dead !== null || this.tower || this.inSanctuary() || this.flight || this.aboard || this.driving || this.paused || this.inHome()) return; // 住家裡（2026-11-19 使用者）打不到
    this.hp = Math.max(0, this.hp - damage);
    this.hurtAt = performance.now() / 1000;
    this.events.hp(this.hp, true);
    if (this.hp) return;
    this.die('hit', { by: null, how });
  }

  // 還站著（下了車）的警察，打得到的
  private copTargets() {
    const cops = this.police.cops.filter((c) => c.state !== 'aboard' && c.state !== 'down').map((c) => ({ id: c.id, x: c.x, y: this.groundAt(c, 0), z: c.z }));
    // 軍事基地的衛兵（S128 使用者要求殺得掉）：編號 GUARD_ID − i，打法同警察（子彈、近戰、爆炸、車撞），hitCop 轉給 hitGuard
    const guards = (this.suburbs?.base?.guards ?? []).flatMap((g, i) => (this.guards[i]?.down != null ? [] : [{ id: GUARD_ID - i, x: g.x, y: this.groundAt(g, 0) + g.y, z: g.z }]));
    return [...cops, ...guards];
  }

  // 打到警察：扣血、倒地；每次都算攻擊警察（加星）
  // mine：自己打的（算犯罪）；別人打的照扣，不算自己犯罪
  private hitCop(id: number, damage: number, mine = true) {
    if (id <= GUARD_ID) return this.hitGuard(GUARD_ID - id, damage, mine);
    const cop = this.police.cops.find((c) => c.id === id);
    if (!cop || cop.state === 'down') return;
    cop.hp -= damage;
    // 打中至少 2 星，打倒才再加一顆（使用者決定，原本每一槍都加、步槍擦到就 3 星）
    if (mine) this.crime('copHit');
    if (cop.hp <= 0) {
      Object.assign(cop, { hp: 0, state: 'down', t: 0 });
      if (mine) this.crime('police');
    }
    this.resThreats.push({ x: cop.x, z: cop.z, r: SCARE.down });
  }

  // 爆炸：範圍內的警察倒地、警車炸爛（車上的人一起）
  private blastPolice(at: Point, w: Weapon, police = false, r = BLAST_RADIUS) {
    for (const c of this.copTargets()) if (Math.hypot(c.x - at.x, c.z - at.z) < r) this.hitCop(c.id, COP_HP, !police);
    for (const c of this.police.cruisers) {
      if (c.burnt || Math.hypot(c.state.x - at.x, c.state.z - at.z) > r + CAR_HALF_LEN) continue;
      this.blowCruiser(c, !police);
    }
    if (police) return; // 警察的火箭不炸別人的警察（S73）
    // 別人的（2026-11-03）：送給他
    for (const c of this.peerCopTargets()) if (Math.hypot(c.x - at.x, c.z - at.z) < r) this.hitPeerPolice(c.owner, 'cop', c.cop, w);
    for (const [owner, p] of this.peerPolice) {
      for (const c of p.view.cars) if (!c.burnt && c.id >= 0 && Math.hypot(c.x - at.x, c.z - at.z) <= r + CAR_HALF_LEN) this.hitPeerPolice(owner, 'car', c.id, w);
    }
  }

  // 警車炸爛、車上的人一起倒；mine 同 hitCop
  private blowCruiser(c: Cruiser, mine: boolean) {
    if (c.burnt) return;
    c.burnt = true;
    for (const p of this.police.cops) if (p.car === c.id && p.state === 'aboard') Object.assign(p, { state: 'down', hp: 0, t: 0, x: c.state.x, z: c.state.z });
    if (mine) this.crime('police');
  }

  // 騎腳踏車、滑板車撞到人（S158，使用者決定）：對方只被推開（各自那邊照 soft 推），撞上去夠快（KILL_SPEED）自己摔車、車倒在原地
  private pedalCrash(d: NonNullable<typeof this.driving>): boolean {
    if (Math.abs(d.state.speed) <= PEDAL_FALL) return false;
    const pose = { ...d.state, body: handlingOf(d.car.variant).body };
    const vel = { x: Math.sin(d.state.heading) * d.state.speed, z: Math.cos(d.state.heading) * d.state.speed };
    const feet = this.feet();
    const hard = (p: Point) => (runOver(p, pose, vel, true)?.toward ?? 0) > PEDAL_FALL;
    const level = (y: number) => Math.abs(y - feet) < 0.5;
    // 被撞的人跌倒再站起來（S159 使用者決定，不受傷、不會死）：散步的人、居民在自己這邊畫跌倒；玩家由他自己那邊照 soft 撞擊跌倒（checkRunOver）；警察衛兵只推開
    const strollers = (this.strollers?.positions() ?? []).flatMap((p, i) => (hard(p) ? [i] : []));
    const residents = this.residentTargets().filter((p) => p.id >= 0 && level(p.y) && hard(p));
    const others = [...this.fighters().map(([, p]) => p.shown), ...this.copTargets().filter((p) => level(p.y))].filter(hard);
    if (!strollers.length && !residents.length && !others.length) return false;
    const now = performance.now() / 1000;
    for (const i of strollers) this.strollers!.knock(i);
    for (const r of residents) {
      const shown = this.resRigs.get(r.id)?.shown ?? r;
      this.resStun.set(r.id, { at: now, x: shown.x, z: shown.z, heading: 'heading' in shown ? shown.heading : 0 });
    }
    this.crime('resident'); // 撞倒人會被通緝（使用者決定；同打倒居民 +1 星）
    this.fallen.add(d.car);
    this.getOut(true, false); // 照車速摔出去（跳車那套：時速 20 以上照比例扣血），車留在撞到的地方
    return true;
  }

  // 自己開的車撞到下了車的警察（夠快撞倒、慢的推開）
  private runOverCops() {
    const d = this.driving;
    if (!d || Math.abs(d.state.speed) < 0.3) return;
    const pose = { ...d.state, body: handlingOf(d.car.variant).body };
    const vel = { x: Math.sin(d.state.heading) * d.state.speed, z: Math.cos(d.state.heading) * d.state.speed };
    const soft = isPedaled(d.car.variant); // 腳踏車、滑板車（S158）撞不倒，只推開
    for (const c of this.copTargets()) {
      const hit = runOver(c, pose, vel, soft);
      if (!hit) continue;
      if (hit.kill) this.hitCop(c.id, COP_HP);
      else { const cop = this.police.cops.find((p) => p.id === c.id); if (cop) Object.assign(cop, hit.push); } // 衛兵（S128）推不動
    }
    // 別人的警察只撞得倒（推開由他那邊算不到，先不推）
    const now = performance.now() / 1000;
    for (const c of this.peerCopTargets()) {
      const key = `${c.owner}:${c.cop}`;
      if (now - (this.peerRunOver.get(key) ?? -Infinity) < 1 || !runOver(c, pose, vel, soft)?.kill) continue; // 他那邊倒地傳回來之前每格都撞得到，一秒只送一次
      this.peerRunOver.set(key, now);
      this.hitPeerPolice(c.owner, 'cop', c.cop, 'car');
    }
  }

  private drawPolice(dt: number) {
    const blink = Math.floor(performance.now() / 250) % 2;
    for (const c of this.police.cruisers) {
      let v = this.cruiserViews.get(c.id);
      if (!v) {
        const made = this.makeCruiserView();
        if (!made) continue;
        this.cruiserViews.set(c.id, (v = made));
      }
      this.placeCruiserView(v, c.state, c.burnt, blink);
    }
    const kit = this.copKit;
    if (!kit) return;
    for (const cop of this.police.cops) {
      let rig = this.copRigs.get(cop.id);
      if (cop.state === 'aboard') {
        if (rig) rig.root.visible = false;
        continue;
      }
      if (!rig) {
        rig = makeCopRig(kit[cop.id % kit.length]!);
        this.scene.add(rig.root);
        this.copRigs.set(cop.id, rig);
      }
      rig.root.visible = true;
      const pose: CopClip = cop.state === 'down' ? 'down' : cop.state === 'aim' ? 'aim' : 'run';
      if (pose !== rig.pose) {
        rig.actions[pose].reset().play().crossFadeFrom(rig.actions[rig.pose], 0.15, false);
        rig.pose = pose;
      }
      rig.root.position.set(cop.x, this.groundAt(cop, 0), cop.z);
      rig.root.rotation.y = cop.heading;
      rig.mixer.update(this.animDt(rig, cop, dt));
    }
  }

  // 一台警車的樣子：車款 police 加紅藍閃燈（自己的、別人的警察共用）
  private makeCruiserView(variant = POLICE_VARIANT, colors: readonly string[] = ['#ff2a2a', '#2a6bff'], sirenY = 0.42): CruiserView | null {
    const car = this.makePeerCar(variant);
    if (!car) return null;
    if (car.lights) car.lights.visible = false;
    const siren = colors.map((color, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowMap, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.scale.setScalar(0.35);
      sp.position.set(i ? -0.12 : 0.12, sirenY, 0);
      car.obj.add(sp);
      return sp;
    });
    return { obj: car.obj, lights: car.lights ?? null, lift: car.lift, siren };
  }

  private placeCruiserView(v: CruiserView, p: { x: number; z: number; heading: number }, burnt: boolean, blink: number) {
    v.obj.position.set(p.x, this.groundAt(p, 0) + v.lift * CAR_SCALE, p.z);
    v.obj.rotation.set(0, p.heading, 0);
    this.paintCruiserView(v, burnt, blink);
  }

  // 閃燈輪流亮；炸爛的燒黑、不閃
  private paintCruiserView(v: CruiserView, burnt: boolean, blink: number) {
    v.siren[0]!.visible = !burnt && blink === 0;
    v.siren[1]!.visible = !burnt && blink === 1;
    if (burnt && !v.burnt) v.obj.traverse((o) => o instanceof THREE.Mesh && (o.material as THREE.MeshLambertMaterial).color.copy(BURNT));
    v.burnt ||= burnt;
  }

  private freeCruiserView(v: CruiserView) {
    // 幾何、貼圖是車款原件共用的（同 dropPeerCar），只放自己建的材質
    this.scene.remove(v.obj);
    if (v.lights) this.scene.remove(v.lights);
    v.obj.traverse((o) => (o instanceof THREE.Mesh || o instanceof THREE.Sprite) && (o.material as THREE.Material).dispose());
  }

  // 警用直升機的樣子：機身往深藍混、旋翼不動
  private makeCopterModel(): HeliModel {
    const model = makeHeli(this.aircraft?.heli);
    model.obj.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || model.rotor === o || model.rotor.children.includes(o)) return;
      const old = o.material as THREE.MeshLambertMaterial;
      const m = old.clone();
      m.color.lerp(NAVY, 0.6);
      o.material = m;
      old.dispose();
    });
    return model;
  }

  private dropCopRig(id: number) {
    const rig = this.copRigs.get(id);
    if (!rig) return;
    rig.mixer.stopAllAction();
    this.scene.remove(rig.root);
    rig.root.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
    this.copRigs.delete(id);
  }

  private dropCruiserView(id: number) {
    const v = this.cruiserViews.get(id);
    if (!v) return;
    this.freeCruiserView(v);
    this.cruiserViews.delete(id);
  }

  // 警用直升機（S56-3）：3 星才有，繞著你飛、發火箭；回傳看不看得到你
  // 自己開的戰鬥機在天上時機身中心（S179：警方戰鬥機追它、飛彈鎖它）；沒在開、停在地上是 null
  private myJetAt(): THREE.Vector3 | null {
    const s = this.armyRide?.plane;
    if (!s || this.dead !== null || this.mode !== 'walk' || s.y - this.groundAt(s, 0) < 0.5) return null;
    return new THREE.Vector3(s.x, s.y + 0.3, s.z);
  }

  // 警方戰鬥機的樣子：軍隊戰鬥機、收起落架（一直在天上）
  private makePoliceJetView() {
    const v = this.makeArmyView('jet');
    if (v.gear) v.gear.visible = false;
    return v;
  }

  private dropPoliceJets(resetWait = true) {
    for (const p of this.policeJets) this.dropArmyView(p.view);
    this.policeJets = [];
    if (resetWait) this.jetWait = [];
  }

  // 警方戰鬥機（S179，使用者要求）：通緝 3 星而且在天上開戰鬥機才追；全城共用 JET_COUNT 架（先被通緝的先拿，同警車、警用直升機）；
  // 不追了（下機、落地、掉星、死掉）就飛走；打下來的墜毀、JET_RESPAWN 秒後補。回傳看不看得到你
  private updatePoliceJets(dt: number): boolean {
    if (this.mode !== 'walk') {
      if (this.policeJets.length) this.dropPoliceJets(false); // 補機倒數留著，切回來不會馬上補（審查抓到）
      this.setJetLock(0);
      return false;
    }
    const me = this.myJetAt();
    const chase = me !== null && !this.kaiju && this.wanted.stars >= 3;
    const peers = [...this.peerPolice].map(([id, p]) => ({ id, n: p.view.jets.filter((j) => !j.wreck && !j.leaving).length }));
    const taken = peers.reduce((a, p) => a + p.n, 0);
    const alive = this.policeJets.filter((p) => p.jet.wreck === null && !p.jet.leaving);
    // 同時拿到超過的（連線延遲）：連線編號大的放掉最後一架
    if (alive.length && alive.length + taken > JET_COUNT && peers.some((p) => p.n > 0 && this.connId !== null && p.id < this.connId)) alive[alive.length - 1]!.jet.leaving = true;
    this.jetWait = this.jetWait.map((t) => t - dt).filter((t) => t > 0);
    // 墜毀中的也佔一個名額（墜毀完才開始 JET_RESPAWN 倒數），不然打下一架馬上補
    const falling = this.policeJets.filter((p) => p.jet.wreck !== null).length;
    if (chase && alive.length + falling + this.jetWait.length < JET_COUNT - taken) {
      const jet = spawnJet(this.nextJetId, me, Math.random() * Math.PI * 2);
      this.nextJetId = (this.nextJetId + 1) % 1000; // 線上格式擋 10000 以上的數字（審查抓到：玩很久會整包 po 被丟掉）
      jet.y = Math.max(jet.y, this.heliFloor(jet) + 3); // 別生在山裡、大樓裡
      this.policeJets.push({ jet, view: this.makePoliceJetView(), boomed: false });
    }
    let seen = false;
    let lock: LockWarn = 0;
    for (const p of [...this.policeJets]) {
      const j = p.jet;
      if (j.wreck !== null) {
        // 被打下來：打轉往下掉，落地爆炸燒黑，8 秒後收掉、開始補一架的倒數
        j.wreck += dt;
        j.heading += dt * 4;
        const ground = this.groundAt(j, j.y);
        j.y = Math.max(ground, j.y - dt * (4 + j.wreck * 8));
        if (!p.boomed && (j.wreck < dt * 1.5 || j.y <= ground + 0.01)) {
          p.boomed = true;
          this.boom(new THREE.Vector3(j.x, j.y + 0.3, j.z));
          this.myBooms.push([Math.round(j.x * 100) / 100, Math.round((j.y + 0.3) * 100) / 100, Math.round(j.z * 100) / 100]);
          burn(p.view.obj);
        }
        if (j.wreck > 8) {
          this.dropArmyView(p.view);
          this.policeJets.splice(this.policeJets.indexOf(p), 1);
          this.jetWait.push(JET_RESPAWN);
          continue;
        }
      } else if (!chase || j.leaving) {
        if (leaveJet(j, this.eye, dt)) {
          this.dropArmyView(p.view);
          this.policeJets.splice(this.policeJets.indexOf(p), 1);
          continue;
        }
      } else {
        const r = stepJet(j, me, this.heliFloor(j) + 3, dt); // 不低於腳下的地面、屋頂、山 3 以上
        if (r.lock > lock) lock = r.lock;
        if (Math.hypot(j.x - me.x, j.y - me.y, j.z - me.z) < JET_SEE) seen = true;
        if (r.fire) {
          const from = new THREE.Vector3(j.x + Math.sin(j.heading) * 1.2, j.y - 0.1, j.z + Math.cos(j.heading) * 1.2);
          const off = missOffset(Math.random);
          this.launch(from, me.clone(), false, true, false, { key: 'me', air: true, miss: off ? new THREE.Vector3(off.x, off.y, off.z) : undefined });
        }
      }
      const o = p.view.obj;
      o.position.set(j.x, j.y, j.z);
      o.rotation.set(0, j.heading, j.wreck !== null ? j.wreck * 3 : 0);
    }
    if (me && this.rockets.some((r) => !r.ghost && r.police && r.lock?.key === 'me')) lock = 3; // 死了、下機之後還在飛的不算
    this.setJetLock(lock);
    return seen;
  }

  private setJetLock(lv: LockWarn) {
    if (lv === this.jetLock) return;
    this.jetLock = lv;
    this.events.policeLock?.(lv);
  }

  private updateCopter(dt: number, target: Point & { onFoot: boolean }, stars: number): boolean {
    let c = this.copter;
    if (stars < 3) {
      this.dropCopter();
      this.copterRespawn = 0;
      return false;
    }
    // 全城只有一架（2026-11-03 使用者決定）：別人的還在飛就不派；同時都有的話連線編號大的收掉
    const peerHeli = [...this.peerPolice].filter(([, p]) => p.view.heli && !p.view.heli.wreck).map(([id]) => id);
    if (c && c.wreck === null && this.connId !== null && peerHeli.some((id) => id < this.connId!)) {
      this.dropCopter();
      c = null;
    }
    if (!c) {
      this.copterRespawn -= dt;
      if (this.copterRespawn > 0 || peerHeli.length) return false;
      const model = this.makeCopterModel();
      const a = Math.random() * Math.PI * 2;
      c = this.copter = { model, x: target.x + Math.sin(a) * 40, y: COPTER_ALT + 4, z: target.z + Math.cos(a) * 40, heading: 0, fire: COPTER_FIRE, wreck: null, boomed: false };
      this.scene.add(model.obj);
    }
    const ground = this.groundAt(c, 0);
    if (c.wreck !== null) {
      // 被擊落：打轉往下掉，落地爆炸，過一陣子收掉、COPTER_RESPAWN 秒後再派
      c.wreck += dt;
      c.heading += dt * 6;
      c.y = Math.max(ground, c.y - dt * (2 + c.wreck * 6));
      if (c.y <= ground + 0.01 && !c.boomed) {
        c.boomed = true;
        this.boom({ x: c.x, y: c.y + 0.3, z: c.z });
        this.myBooms.push([Math.round(c.x * 100) / 100, Math.round((c.y + 0.3) * 100) / 100, Math.round(c.z * 100) / 100]);
        burn(c.model.obj);
      }
      if (c.wreck > 8) {
        this.dropCopter();
        this.copterRespawn = COPTER_RESPAWN;
        return false;
      }
    } else {
      // 繞著你飛：目標點每秒轉一點，平滑飛過去；機頭朝你
      const t = performance.now() / 1000;
      const goal = { x: target.x + Math.sin(t * 0.25) * COPTER_ORBIT, z: target.z + Math.cos(t * 0.25) * COPTER_ORBIT };
      const dx = goal.x - c.x;
      const dz = goal.z - c.z;
      const d = Math.hypot(dx, dz);
      const step = Math.min(d, COPTER_SPEED * dt);
      if (d > 1e-6) {
        c.x += (dx / d) * step;
        c.z += (dz / d) * step;
      }
      c.y += (this.groundAt(target, 0) + COPTER_ALT - c.y) * Math.min(1, dt);
      c.heading = Math.atan2(target.x - c.x, target.z - c.z);
      const dist = Math.hypot(target.x - c.x, target.z - c.z);
      c.fire -= dt;
      if (c.fire <= 0 && dist < COPTER_RANGE) {
        c.fire = COPTER_FIRE;
        const from = new THREE.Vector3(c.x + Math.sin(c.heading) * 0.8, c.y - 0.1, c.z + Math.cos(c.heading) * 0.8);
        // 稍微瞄不準（走路的人有機會躲開）
        const to = new THREE.Vector3(target.x + (Math.random() - 0.5) * 1.2, this.groundAt(target, 0) + 0.05, target.z + (Math.random() - 0.5) * 1.2);
        this.launch(from, to, false, true);
        this.resThreats.push({ x: target.x, z: target.z, r: SCARE.shot });
      }
    }
    const m = c.model;
    m.obj.position.set(c.x, c.y, c.z);
    m.obj.rotation.set(0, c.heading, 0);
    if (c.wreck === null) m.rotor.rotation.y += dt * 25;
    return c.wreck === null && Math.hypot(target.x - c.x, target.z - c.z) < COPTER_SEE;
  }

  // 還在飛的警用直升機（自己的、別人的）機身中心：火箭追蹤、碰撞用
  // 2D 瞄準時游標指得到的空中目標：警用直升機、自己這邊的直升機與小飛機（沒墜毀的）
  private airTargets() {
    const list = this.copterCenters().map((v) => ({ x: v.x, y: v.y, z: v.z }));
    for (const a of [this.heli, this.plane]) if (a && a.wreck === null && a.state.y > 0.5) list.push({ x: a.state.x, y: a.state.y, z: a.state.z });
    return list;
  }

  private copterCenters() {
    const all = [this.copter?.wreck === null ? this.copter : null, ...[...this.peerPolice.values()].map((p) => (p.view.heli && !p.view.heli.wreck ? p.view.heli : null))];
    return all.filter((c) => !!c).map((c) => new THREE.Vector3(c.x, c.y + HELI_TOP / 2, c.z));
  }

  // ---- 別人的警察（2026-11-03 使用者要求：對別人是實體、別人可以幫忙打）----

  // 別人的警車（擋車、擋人、擋子彈；燒黑的也擋）
  private peerCruisers() {
    return [...this.peerPolice.values()].flatMap((p) => p.view.cars.map((c) => ({ x: c.x, z: c.z, heading: c.heading })));
  }

  // 別人的、站著的警察（打得到的；舊版沒送編號的不算）
  private peerCopTargets() {
    return [...this.peerPolice].flatMap(([owner, p]) => p.view.cops.filter((c) => c.pose !== 'down' && c.id >= 0).map((c) => ({ owner, cop: c.id, x: c.x, y: this.groundAt(c, 0), z: c.z })));
  }

  // 打到別人的警察：送給他（由他扣血、炸車、擊落），自己照打警察算通緝（使用者決定：幫忙打也會被通緝）
  private hitPeerPolice(owner: number, k: PoliceHit['k'], i: number, w: PoliceHit['w']) {
    this.policeHits.push({ to: owner, k, i, w });
    this.crime(k === 'cop' ? 'copHit' : 'police');
  }

  /** 這段時間打到別人的警察（CityView 放進狀態的 ph，送出後清掉）。 */
  takePoliceHits() {
    const h = this.policeHits;
    this.policeHits = [];
    return h;
  }

  /** 別人打到自己的警察（CityView 驗過頻率）：要真的在打得到的距離內；扣血、炸車、擊落，不算自己犯罪。 */
  takePoliceHit(from: number, h: Omit<PoliceHit, 'to'>) {
    const by = this.peers.get(from)?.state;
    if (!by) return;
    const blast = h.w === 'car' || isExplosive(h.w);
    const reach = h.w === 'car' ? 3 : WEAPONS[h.w].range + (blast ? BLAST_RADIUS : 0) + 2; // 容許位置延遲
    const close = (p: Point) => Math.hypot(p.x - by.x, p.z - by.z) <= reach;
    const breaks = h.w === 'car' || breaksVehicles(h.w); // 打得爛警車、直升機的（S74 火神機砲也算）
    if (h.k === 'cop') {
      const cop = this.police.cops.find((c) => c.id === h.i);
      if (cop && close(cop)) this.hitCop(h.i, blast ? COP_HP : WEAPONS[h.w as Weapon].damage, false);
    } else if (h.k === 'car') {
      const car = this.police.cruisers.find((c) => c.id === h.i);
      if (car && breaks && close(car.state)) this.blowCruiser(car, false);
    } else if (h.k === 'army') {
      // 別人打下自己軍隊裡電腦開的戰鬥機（2026-11-12）：追蹤彈追得遠，距離照鎖定飛彈的射程算
      const u = this.army?.units.find((v) => v.id === h.i && v.kind === 'jet' && v.dead === null && v.driver === null);
      if (u && breaks && Math.hypot(u.x - by.x, u.z - by.z) <= MISSILE_RANGE + BLAST_RADIUS + 2) {
        u.dead = 0;
        this.boom(new THREE.Vector3(u.x, this.groundAt(u, 0) + u.y + 0.5, u.z));
      }
    } else if (h.k === 'jet') {
      // 別人打下追自己的警方戰鬥機（S179）：追蹤彈追得遠，距離照鎖定飛彈的射程算
      const j = this.policeJets.find((p) => p.jet.id === h.i && p.jet.wreck === null)?.jet;
      if (j && breaks && Math.hypot(j.x - by.x, j.z - by.z) <= MISSILE_RANGE + BLAST_RADIUS + 2) j.wreck = 0;
    } else {
      const cp = this.copter;
      if (cp && cp.wreck === null && h.w !== 'car' && breaks && close(cp)) cp.wreck = 0;
    }
  }

  private dropCopter() {
    if (!this.copter) return;
    dropModel(this.scene, this.copter.model.obj);
    this.copter = null;
  }

  // 警用直升機的火箭落地（S56-3）：只炸被通緝的你（不算你犯罪）；居民被炸倒、別人看得到爆炸（bm）
  private policeBlast(at: THREE.Vector3, how: BlastCause = 'missile') {
    this.explode(at, 'rocket', true, BLAST_RADIUS, how); // S73：跟自己的火箭一樣什麼都炸（居民、警車警察、車流、別人、直升機飛機），最後才判自己
  }

  // 警察的火箭炸到自己：開車連車一起、走路照高度（在屋頂、高架上時炸在底下的打不到）；載具上、頂樓不算
  private policeHitMe(at: THREE.Vector3, how: BlastCause = 'missile') {
    if (this.dead !== null || this.mode !== 'walk' || this.inSanctuary() || this.paused || this.inHome()) return;
    // 開戰鬥機（S179）：炸在機身附近就墜毀陣亡
    const jet = this.myJetAt();
    if (jet) {
      if (jet.distanceTo(at) < BLAST_RADIUS + MISSILE_HIT) this.crashArmy({ by: null, how });
      return;
    }
    const me = this.driving ? this.driving.state : this.eye;
    if (Math.hypot(me.x - at.x, me.z - at.z) >= BLAST_RADIUS || Math.abs(this.feet() - at.y) > BLAST_RADIUS) return; // 在屋頂、高架上時炸在底下的打不到
    const kill: Kill = { by: null, how };
    if (this.driving) return this.dieInCar(kill);
    if (this.aboard || this.tower) return;
    this.hp = 0;
    this.events.hp(0, true);
    this.die('hit', kill);
  }

  /** 自己的警察（S56-4），CityView 放進狀態的 po；沒有警察回 null。 */
  policeSnapshot(): PoliceWire | null {
    const P = this.police;
    if (!P.cruisers.length && !P.cops.length && !this.copter && !this.policeJets.length) return null;
    return packPolice(P.cruisers, P.cops, this.copter, this.policeJets.map((p) => p.jet));
  }

  /** 別人的警察（S56-4，CityView 照他的 po 給；沒有是 null）：只畫出來。 */
  setPeerPolice(id: number, view: PoliceView | null) {
    const cur = this.peerPolice.get(id);
    if (!view) {
      if (cur) this.dropPeerPolice(id);
      return;
    }
    if (cur) cur.view = view;
    else this.peerPolice.set(id, { view, cars: [], cops: [], heli: null, jets: new Map() });
  }

  private dropPeerPolice(id: number) {
    const p = this.peerPolice.get(id);
    if (!p) return;
    for (const v of p.cars) this.freeCruiserView(v);
    for (const r of p.cops) {
      r.mixer.stopAllAction();
      this.scene.remove(r.root);
      r.root.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
    }
    if (p.heli) dropModel(this.scene, p.heli.obj);
    for (const o of p.jets.values()) dropModel(this.scene, o);
    this.peerPolice.delete(id);
  }

  // 每格畫別人的警察：數量照他送的增減，位置往收到的靠（每秒 10 倍，跟別人一樣）
  private drawPeerPolice(dt: number) {
    const blink = Math.floor(performance.now() / 250) % 2;
    const k = Math.min(1, dt * 10);
    const near = (o: THREE.Object3D, x: number, y: number, z: number, h: number) => {
      if (o.position.distanceTo(new THREE.Vector3(x, y, z)) > 3) o.position.set(x, y, z);
      else o.position.lerp(new THREE.Vector3(x, y, z), k);
      o.rotation.y += Math.atan2(Math.sin(h - o.rotation.y), Math.cos(h - o.rotation.y)) * k;
    };
    for (const p of this.peerPolice.values()) {
      const v = p.view;
      while (p.cars.length > v.cars.length) this.freeCruiserView(p.cars.pop()!);
      while (p.cars.length < v.cars.length) {
        const made = this.makeCruiserView();
        if (!made) break;
        p.cars.push(made);
      }
      p.cars.forEach((cv, i) => {
        const c = v.cars[i]!;
        // 這格是一台燒黑過的、現在要畫活的（數量變了位置錯開）：重建，顏色回不去
        if (cv.burnt && !c.burnt) {
          const fresh = this.makeCruiserView();
          if (fresh) {
            this.freeCruiserView(cv);
            p.cars[i] = cv = fresh;
          }
        }
        if (!cv.obj.position.lengthSq()) this.placeCruiserView(cv, c, c.burnt, blink); // 剛出現：直接放上去
        near(cv.obj, c.x, this.groundAt(c, 0) + cv.lift * CAR_SCALE, c.z, c.heading);
        this.paintCruiserView(cv, c.burnt, blink);
      });
      const kit = this.copKit;
      while (p.cops.length > v.cops.length) {
        const r = p.cops.pop()!;
        this.scene.remove(r.root);
        r.root.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
      }
      while (kit && p.cops.length < v.cops.length) {
        const r = makeCopRig(kit[p.cops.length % kit.length]!);
        this.scene.add(r.root);
        p.cops.push(r);
      }
      p.cops.forEach((r, i) => {
        const c = v.cops[i]!;
        const pose: CopClip = c.pose === 'down' ? 'down' : c.pose === 'aim' ? 'aim' : 'run';
        if (pose !== r.pose) {
          r.actions[pose].reset().play().crossFadeFrom(r.actions[r.pose], 0.15, false);
          r.pose = pose;
        }
        near(r.root, c.x, this.groundAt(c, 0), c.z, c.heading);
        r.mixer.update(this.animDt(r, c, dt));
      });
      if (v.heli && !p.heli) {
        p.heli = this.makeCopterModel();
        this.scene.add(p.heli.obj);
      } else if (!v.heli && p.heli) {
        dropModel(this.scene, p.heli.obj);
        p.heli = null;
      }
      if (v.heli && p.heli) {
        near(p.heli.obj, v.heli.x, v.heli.y, v.heli.z, v.heli.heading);
        if (!v.heli.wreck) p.heli.rotor.rotation.y += dt * 25;
      }
      // 警方戰鬥機（S179）：照編號增減，墜毀中的燒黑
      for (const [jid, o] of p.jets) if (!v.jets.some((j) => j.id === jid)) {
        dropModel(this.scene, o);
        p.jets.delete(jid);
      }
      for (const j of v.jets) {
        let o = p.jets.get(j.id);
        if (!o) {
          o = this.makePoliceJetView().obj;
          o.position.set(j.x, j.y, j.z);
          p.jets.set(j.id, o);
        }
        if (j.wreck && !o.userData.burnt) {
          burn(o);
          o.userData.burnt = true;
        }
        near(o, j.x, j.y, j.z, j.heading);
      }
    }
  }

  // ---- 城市居民（S53，見 residents.ts）----

  /** 主機的居民（跟車流一起廣播 rs）。 */
  residentSnapshot(): ResidentWire[] | null {
    return this.residents ? packResidents(this.residents) : null;
  }

  /** 不是主機：照主機的 rs 整份換掉（壞資料不換）。 */
  applyResidents(data: unknown) {
    const r = this.residents;
    if (!r || !applyResidents(r, data)) return;
    // 主機那包可能是在收到自己的 npc 之前送的：自己剛打倒的先維持倒地，免得站起來又倒一次
    const now = performance.now();
    for (const [id, at] of this.resDowned) {
      if (now - at > RES_DOWN_GRACE) this.resDowned.delete(id);
      else knockDown(r, id);
    }
  }

  // 還站著的居民（打得到的）
  private residentTargets() {
    return [...(this.residents?.list ?? []).filter((p) => p.state !== 'down').map((p) => ({ id: p.id, x: p.x, y: this.groundAt(p, 0), z: p.z })), ...(this.leisureModel?.crowdTargets() ?? [])];
  }

  gossipSnapshot() { return this.leisureModel?.crowdSnapshot() ?? []; }
  applyGossipCrowd(data: unknown) { this.leisureModel?.applyCrowd(data); }

  // 打倒一個居民：自己這邊馬上倒（手感），不是主機另外送事件給主機定案（主機的下一包會蓋過來）
  private hitResident(id: number, mine = true) {
    if (id < 0) { if (this.leisureModel?.hitCrowd(id) && mine) this.crime('resident'); return; }
    if (!this.residents) return;
    const th = knockDown(this.residents, id);
    if (th) this.resThreats.push(th);
    if (th && mine) this.crime('resident'); // 自己打倒的才算（S56；主機替別人、車流撞的不算）
    if (this.trafficHost) return;
    this.trafficEvents.push({ k: 'npc', i: id });
    this.resDowned.set(id, performance.now());
  }

  // 主機：在動的車撞到居民（車流、滑行中、自己開的、別人開的），夠快就撞倒、慢的推開
  private residentCars() {
    const r = this.residents;
    const tr = this.traffic?.state;
    if (!r || !tr) return;
    const forward = (h: number, v: number) => ({ x: Math.sin(h) * v, z: Math.cos(h) * v });
    const cars: { pose: Pose; vel: Point; mine?: true; soft?: boolean }[] = [];
    // 居民都在地面那層：高架上（S39）、地下道下面的車撞不到
    for (const c of tr.cars) {
      if (c === this.driving?.car || carUnder(tr, c) || !this.sameLevel(this.carLevelOf(c), 0)) continue;
      const sl = this.slides.get(c);
      const pose = carPose(tr, c);
      if (sl) cars.push({ pose, vel: { x: sl.vx, z: sl.vz }, soft: isPedaled(c.variant) });
      else if (!c.free && c.v) cars.push({ pose, vel: forward(pose.heading, c.v) });
    }
    const d = this.driving;
    if (d && !d.under && this.sameLevel(this.feet(), 0) && Math.abs(d.state.speed) > 0.01) cars.push({ pose: { ...d.state, body: handlingOf(d.car.variant).body }, vel: forward(d.state.heading, d.state.speed), mine: true, soft: isPedaled(d.car.variant) });
    for (const p of this.peers.values()) if (p.state.mode === 'drive' && p.state.speed && p.lift > -0.05 && this.sameLevel(p.lift, 0)) cars.push({ pose: this.peerCarPose(p), vel: forward(p.shown.heading, p.state.speed), soft: isPedaled(p.car?.variant ?? p.state.variant) });
    const planes = this.planeSweeps.filter((h) => h.y - this.groundAt(h.to, 0) < PLANE_HIT_LOW); // 低飛、滑行的小飛機（S65）
    for (const p of r.list) {
      if (p.state === 'down') continue;
      const ph = planes.map((h) => ({ h, hit: planeSweep(p, h.from, h.to, h.speed) })).find((x) => x.hit);
      if (ph) {
        if (ph.hit!.kill) this.hitResident(p.id, !!ph.h.mine);
        else Object.assign(p, ph.hit!.push);
        continue;
      }
      for (const { pose, vel, mine, soft } of cars) {
        const hit = runOver(p, pose, vel, soft);
        if (!hit) continue;
        if (hit.kill) this.hitResident(p.id, !!mine);
        else Object.assign(p, hit.push);
        break;
      }
    }
  }

  // 每格：收這格的嚇人事件、主機判斷車撞人、走一步、畫出來
  private updateResidents(dt: number) {
    const r = this.residents;
    if (!r || !this.cityArea) {
      this.resThreats = [];
      return;
    }
    if (this.trafficHost) this.residentCars();
    scare(r, this.resThreats);
    this.resThreats = [];
    const players: Point[] = [...this.peers.values()].map((p) => p.shown);
    if (this.mode === 'walk') players.push(this.eye);
    stepResidents(r, dt, this.buildingBoxes, this.cityArea, this.trafficHost, players);
    this.drawResidents(dt);
  }

  // 畫出來的位置往狀態靠（主機的那包每 0.1 秒把位置拉過去，直接照畫會一頓一頓）；不在清單的收掉
  private drawResidents(dt: number) {
    const kit = this.resKit;
    const r = this.residents;
    if (!kit || !r) return;
    const alive = new Set<number>();
    const k = Math.min(1, dt * 10);
    for (const p of r.list) {
      alive.add(p.id);
      let rig = this.resRigs.get(p.id);
      if (rig && rig.model !== p.model) {
        this.dropResRig(p.id);
        rig = undefined;
      }
      if (!rig) {
        rig = makeResRig(kit[p.model % RESIDENT_MODELS]!, p.model, p);
        this.scene.add(rig.root);
        this.resRigs.set(p.id, rig);
      }
      const s = rig.shown;
      const stun = this.resStun.get(p.id);
      const stunned = stun !== undefined && performance.now() / 1000 - stun.at < STUN_SECONDS && p.state !== 'down';
      if (stun && !stunned) this.resStun.delete(p.id);
      // 被撞倒（S159）：躺在倒下的那一點（審查抓到原本照主機的位置繼續滑），站起來再照下面的 lerp／跳回主機的位置
      if (stunned) Object.assign(s, { x: stun.x, z: stun.z, heading: stun.heading });
      else if (Math.hypot(p.x - s.x, p.z - s.z) > 2) Object.assign(s, { x: p.x, z: p.z });
      else Object.assign(s, { x: s.x + (p.x - s.x) * k, z: s.z + (p.z - s.z) * k });
      if (!stunned) s.heading += Math.atan2(Math.sin(p.heading - s.heading), Math.cos(p.heading - s.heading)) * k;
      const pose = stunned ? 'death' : RES_POSE[p.state]; // 跌倒用倒地的動作，站起來交叉淡回原本的動作
      if (pose !== rig.pose) {
        rig.actions[pose].reset().play().crossFadeFrom(rig.actions[rig.pose], 0.2, false);
        rig.pose = pose;
      }
      rig.root.position.set(s.x, this.groundAt(s, 0), s.z); // 居民都在地面那層（高架底下的街道不會畫到橋面上）
      rig.root.rotation.y = s.heading;
      rig.mixer.update(this.animDt(rig, s, dt));
      // 被連按鈴嚇到（S159）：頭轉向按鈴的人（最多 HEAD_TURN），身體照走
      const look = this.resLook.get(p.id);
      const head = look && rig.root.getObjectByName('head');
      if (look && head) {
        const rel = Math.atan2(look.from.x - s.x, look.from.z - s.z) - s.heading;
        head.rotateY(Math.max(-HEAD_TURN, Math.min(HEAD_TURN, Math.atan2(Math.sin(rel), Math.cos(rel)))));
      }
    }
    for (const id of [...this.resRigs.keys()]) if (!alive.has(id)) this.dropResRig(id);
  }

  // 自行車道散步的人與驚嘆號（S159）：每格照排程走、看按鈴的人；驚嘆號跟著頭
  private updateStrollers(dt: number) {
    const now = performance.now() / 1000;
    // 散步的人的排程、反應都照 Date.now（每台電腦一樣）；驚嘆號、按鈴計數照 performance.now。兩個不能混用（混用時反應一記上去就被當成早就結束，使用者截圖：冒了驚嘆號卻沒轉頭）
    const clock = Date.now() / 1000;
    this.strollers?.update(clock, dt, (p) => this.groundAt(p, 0), (o, at, d) => this.animDt(o, at, d));
    this.bumpStrollers();
    for (const [id, l] of this.resLook) if (now - l.at > LOOK_SECONDS) this.resLook.delete(id);
    this.exclaim?.update(now, this.camera, (key) => {
      const n = Number(key.slice(2));
      if (key[0] === 's') return this.strollers?.head(n, EXCLAIM_TOP) ?? null;
      const rig = this.resRigs.get(n);
      return rig && this.resLook.has(n) ? new THREE.Vector3(rig.shown.x, rig.root.position.y + EXCLAIM_TOP, rig.shown.z) : null;
    });
  }

  // 車撞到散步的人（S159，使用者回報撞不開）：自己開的、別人開的車都只推開（runOver soft），推開的人停一下再走回車道
  private bumpStrollers() {
    const v = this.strollers;
    if (!v) return;
    const forward = (h: number, sp: number) => ({ x: Math.sin(h) * sp, z: Math.cos(h) * sp });
    const cars: { pose: Pose; vel: Point }[] = [];
    const d = this.driving;
    if (d && Math.abs(d.state.speed) > 0.01) cars.push({ pose: { ...d.state, body: handlingOf(d.car.variant).body }, vel: forward(d.state.heading, d.state.speed) });
    for (const p of this.peers.values()) if (p.state.mode === 'drive' && p.state.speed) cars.push({ pose: this.peerCarPose(p), vel: forward(p.shown.heading, p.state.speed) });
    if (!cars.length) return;
    v.positions().forEach((p, i) => {
      for (const { pose, vel } of cars) {
        const hit = runOver(p, pose, vel, true);
        if (hit?.push) return v.bump(i, hit.push);
      }
    });
  }

  // 有人按腳踏車、滑板車的鈴（S159）：id 自己是 −1；BELL_WINDOW 內連按 BELL_STREAK 下，附近散步的人、居民轉頭看、頭上冒驚嘆號
  private ringBell(id: number, from: Point & { heading: number }) {
    const now = performance.now() / 1000;
    const times = [...(this.bellTimes.get(id) ?? []).filter((t) => now - t < 5), now];
    this.bellTimes.set(id, times);
    this.strollers?.dodge(from); // 按一下：前方的人讓出車道（使用者回報按鈴不閃開）
    if (!isStreak(times, now)) return;
    for (const i of this.strollers?.startle(from) ?? []) this.exclaim?.pop(`s:${i}`, now);
    for (const r of this.residents?.list ?? []) {
      if (r.state === 'down' || Math.hypot(r.x - from.x, r.z - from.z) > REACT_RANGE) continue;
      this.resLook.set(r.id, { at: now, from: { x: from.x, z: from.z } });
      this.exclaim?.pop(`r:${r.id}`, now);
    }
  }

  // 幾何、材質是模板共用的，只移出場景
  private dropResRig(id: number) {
    const rig = this.resRigs.get(id);
    if (!rig) return;
    rig.mixer.stopAllAction();
    this.scene.remove(rig.root);
    // 骨架是複製出來的（骨頭貼圖各自一張），要自己放
    rig.root.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
    this.resRigs.delete(id);
  }

  dispose() {
    stopTitanTheme();
    this.clearScouts();
    this.dropBouncers();
    this.clearHopCars();
    this.drunkFx?.dispose();
    this.cookingAudio.dispose();
    this.rushView?.dispose();
    this.tvLayer?.domElement.remove();
    window.removeEventListener('message', this.onTvMessage);
    this.dropPoliceJets();
    for (const r of this.reapers) disposeObject(r.g);
    for (const sh of this.aaShells) this.scene.remove(sh.mesh);
    this.aaShellGeo.dispose();
    this.aaShellMat.dispose();
    this.warshipHud?.remove();
    this.seaCombat?.dispose();
    this.seaLife?.dispose();
    this.disposed = true;
    this.blobs.dispose();
    this.clearScars();
    if (this.kaiju) {
      dropKaiju(this.kaiju.rig);
      disposeBeam(this.kaiju.beam);
    }
    this.pixel?.dispose();
    this.pixelTrees?.dispose();
    this.pixelHill?.dispose();
    this.pixelMountain?.dispose();
    this.scene.remove(this.weatherFx.group);
    this.weatherFx.dispose();
    this.skyBodies.dispose();
    this.fireworks.dispose();
    this.endRebuild(false); // 拆城不重建
    for (const c of this.celebrations) c.view.dispose();
    for (const parts of this.sliceCache.values()) for (const p of parts) p.geo.dispose();
    this.sliceCache.clear();
    this.celebrations = [];
    if (this.models) disposeModels(this.models);
    if (this.decorKit) disposeKit(this.decorKit);
    if (this.snackKit) disposeKit(this.snackKit);
    if (this.melon) disposeKit({ m: [this.melon] });
    if (this.vendKit) disposeKit({ v: this.vendKit });
    this.dropSuburbs();
    for (const o of this.vendProps) dropModel(this.scene, o);
    if (this.carKit) disposeKit(this.carKit);
    disposeKit(gunKit);
    gunKit = {};
    if (this.roadKit) disposeKit(this.roadKit);
    if (this.aircraft) disposeAircraft(this.aircraft);
    if (this.gondolaKit) disposeGondolaKit(this.gondolaKit);
    this.dropAvatar();
    for (const id of [...this.resRigs.keys()]) this.dropResRig(id);
    this.clearPolice();
    for (const id of [...this.peerPolice.keys()]) this.dropPeerPolice(id);
    for (const k of this.copKit ?? []) disposeObject(k.scene);
    for (const k of this.resKit ?? []) disposeObject(k.scene);
    for (const id of [...this.peers.keys()]) this.removePeer(id);
    for (const t of this.bubbleTimers.values()) clearTimeout(t);
    for (const id of [...this.pings.keys()]) this.dropPing(id);
    if (this.lockMark) {
      this.scene.remove(this.lockMark);
      this.lockMark.element.remove();
    }
    this.selfBubble.element.remove();
    if (this.heli) dropModel(this.scene, this.heli.obj);
    if (this.plane) dropModel(this.scene, this.plane.obj);
    this.dropBoats();
    this.wake?.dispose();
    if (this.boatKit) Object.values(this.boatKit).forEach(disposeParts);
    if (this.bikeKit) disposeParts(this.bikeKit.bench); // 看板原件是 leisureModel 共用的快取，不放
    this.strollers?.dispose();
    this.exclaim?.dispose();
    if (this.officeSign) dropOfficeObject(this.scene, this.officeSign);
    if (this.officeRoom) dropOfficeObject(this.scene, this.officeRoom);
    if (this.officeKit) Object.values(this.officeKit).forEach(disposeParts);
    if (this.bikeProps) dropModel(this.scene, this.bikeProps);
    cancelAnimationFrame(this.frame);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('mousemove', this.onWheelMove);
    document.removeEventListener('mousemove', this.onDriveLook);
    document.removeEventListener('pointerlockchange', this.onLockChange);
    this.stopAiming();
    if (this.held) dropModel(this.scene, this.held.obj);
    for (const t of this.tracers) dropModel(this.scene, t.line);
    for (const b of this.bursts) dropModel(this.scene, b.pts);
    for (const b of this.booms) dropModel(this.scene, b.group);
    for (const b of this.bolts) disposeBolt(b.group);
    this.bolts = [];
    for (const r of this.rockets) dropModel(this.scene, r.obj);
    for (const g of this.grenades) dropModel(this.scene, g.obj);
    this.puffs.dispose();
    this.beachTrails.dispose();
    this.holes.geometry.dispose();
    (this.holes.material as THREE.Material).dispose();
    this.holes.dispose();
    this.flash.material.dispose();
    this.look.dispose();
    this.resizeObserver.disconnect();
    const el = this.labels.domElement;
    el.removeEventListener('pointermove', this.onMove);
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('wheel', this.onRiteWheel);
    el.removeEventListener('contextmenu', this.onContextMenu);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onPointerCancel);
    el.removeEventListener('pointerleave', this.onLeave);
    this.clearCity();
    disposeCanopy(this.canopy);
    this.clearSnackFx();
    for (const p of this.snackProps.values()) dropModel(this.scene, p.obj);
    this.leaves.geometry.dispose();
    (this.leaves.material as THREE.Material).dispose();
    this.skids.geometry.dispose();
    (this.skids.material as THREE.Material).dispose();
    this.skids.dispose();
    this.mud.geometry.dispose();
    (this.mud.material as THREE.Material).dispose();
    this.mud.dispose();
    this.controls.dispose();
    this.glowMap.dispose();
    this.headlightMat.dispose();
    this.releaseTv();
    this.tvLayer?.domElement.remove();
    this.tvLayer = null;
    flushStaleMaterials();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    el.remove();
  }

  private addDistrict(d: District) {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(d.width, PLATE_TOP, d.depth),
      new THREE.MeshLambertMaterial({ color: this.palette.district[d.status ?? 'none'] })
    );
    plate.position.set(d.x + d.width / 2, PLATE_TOP / 2, d.z + d.depth / 2);
    plate.receiveShadow = true;
    this.city.add(plate);

    // 市政廣場（市中心）：市政大樓（S130 起開放，俯瞰點它開市政功能選單），路牌只寫名稱
    if (d.civic) {
      const hall = makeCityHall();
      hall.position.set(d.x + d.width / 2, PLATE_TOP, d.z + d.depth / 2);
      this.city.add(hall);
      this.hallObj = hall;
      // 大樓後方的夜店（S185）：用城裡同一包商業大樓模型（色票的點綴格是白的），擋人在 cityHall.ts 的 cityHallBodies
      const parts = this.models?.meshes[CLUB.model];
      const club = makeClubBuilding(parts ? parts.map((m) => ({ ...m, map: this.models!.accents.commercial })) : null, MODELS[CLUB.model]!);
      club.position.copy(hall.position);
      this.city.add(club);
      this.clubObj = club;
    }
    // 路牌：街區北緣中間，名稱加棟數
    const sign = document.createElement('div');
    // 未分類用灰底；還沒有工單的街區用小一號的半透明路牌，免得一排空街區的路牌疊在一起
    let signClass = 'city-sign';
    if (!d.key) signClass += ' city-sign--none';
    else if (d.buildingCount === 0 && !d.civic) signClass += ' city-sign--empty';
    sign.className = signClass;
    if (d.civic) sign.textContent = d.name;
    else sign.textContent = d.buildingCount === 0 ? `${d.name}（尚無工單）` : `${d.name} · ${d.buildingCount} 棟`;
    const label = new CSS2DObject(sign);
    label.position.set(d.x + d.width / 2, SIGN_Y, d.z);
    this.city.add(label);
    this.signs.push(label);
  }

  /** 道路與街道家具：人行道、中心虛線、斑馬線、紅綠燈、路燈。不能點、篩選時也不變淡（是環境不是單）。 */
  // 車行地下道的樣子（S35）：路口兩側斜下去的路面、路口下面的隧道底與天花板（從下面看得到）、坑道兩側的牆（高出地面一截當護欄）、
  // 隧道兩側的牆、路口邊洞口上方的護欄；都在 city 群組
  private addUnderpasses(ups: Underpass[]) {
    const D = UNDER_DEPTH;
    const L = TRENCH_LEN;
    const H = ROAD / 2;
    const T = 0.1;
    const PARAPET = 0.12;
    const asphalt = KR.asphalt;
    const concrete = KR.side;
    const slope = Math.atan2(D, L);
    const hyp = Math.hypot(D, L);
    // 路面鋪城裡同一套 Kenney 直路零件（2026-11-04 使用者要求；包裡沒有斜坡零件，直路順著坡斜放）：沿父層的 a 方向拉成 len 長、ROAD 寬，柏油面在 y
    // 幾何要 clone：clearCity 會釋放 city 群組的幾何
    const tile = (parent: THREE.Object3D, ew: boolean, len: number, y: number) => {
      if (!this.roadKit) return;
      const o = new THREE.Group();
      o.position.y = y + TILE_Y;
      o.rotation.y = ew ? 0 : Math.PI / 2;
      o.scale.set(len, 1, ROAD);
      for (const km of this.roadKit.straight) {
        const m = new THREE.Mesh(km.geo.clone(), new THREE.MeshLambertMaterial({ map: km.map, color: km.color }));
        m.receiveShadow = true;
        o.add(m);
      }
      parent.add(o);
    };
    for (const u of ups) {
      const ew = u.axis === 'ew';
      // 地下道座標（a 沿下沉方向、b 橫向）→ 世界；尺寸 (沿 a, 高, 沿 b)
      const add = (la: number, h: number, lb: number, a: number, y: number, b: number, color: string, parent: THREE.Object3D = this.city) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(ew ? la : lb, h, ew ? lb : la), new THREE.MeshLambertMaterial({ color }));
        m.position.set(ew ? u.x + a : u.x + b, y, ew ? u.z + b : u.z + a);
        m.receiveShadow = true;
        parent.add(m);
        return m;
      };
      for (const side of [-1, 1]) {
        // 斜坡路面：從路口邊（深 D）到坑道口（地面），繞橫軸轉 slope
        const g = new THREE.Group();
        const mid = side * (H + L / 2);
        g.position.set(ew ? u.x + mid : u.x, -D / 2 - T / 2, ew ? u.z : u.z + mid);
        // 遠離路口那端比較高：沿 +x 那側繞 z 轉正角（+x 端往上），沿 +z 那側繞 x 轉負角（+z 端往上）
        if (ew) g.rotation.z = side * slope;
        else g.rotation.x = -side * slope;
        g.add(new THREE.Mesh(new THREE.BoxGeometry(ew ? hyp : ROAD, T, ew ? ROAD : hyp), new THREE.MeshLambertMaterial({ color: asphalt })));
        (g.children[0] as THREE.Mesh).receiveShadow = true;
        tile(g, ew, hyp, T / 2);
        this.city.add(g);
        // 坑道兩側的牆：從隧道底到地面上 PARAPET
        for (const b of [-1, 1]) add(L, D + PARAPET, 0.1, mid, (PARAPET - D) / 2, b * (H + 0.05), concrete);
        // 路口邊的洞口：上層看得到的護欄
        add(0.1, PARAPET, ROAD, side * (H + 0.05), PARAPET / 2, 0, concrete);
      }
      add(ROAD, T, ROAD, 0, -D - T / 2, 0, asphalt); // 隧道底
      const floor = new THREE.Group();
      floor.position.set(u.x, -D, u.z);
      tile(floor, ew, ROAD, 0);
      this.city.add(floor);
      add(ROAD + 0.2, 0.14, ROAD, 0, -0.08, 0, KR.ceiling); // 隧道天花板（地面從下面看不到，要另外一層）
      for (const b of [-1, 1]) add(ROAD, D, 0.1, 0, -D / 2, b * (H + 0.05), concrete); // 隧道兩側的牆
    }
  }

  // 環城高架的樣子（S35）：圓角矩形的橋面（擠出一個環，上下是柏油、側面是水泥）、中央分隔島、兩側護欄（匝道併進來的地方留開口，S39）、橋墩；
  // 環城高架的樣子（S35）：圓角矩形的橋面（擠出一個環，上下是柏油、側面是水泥）、中央分隔島、兩側護欄（匝道併進來的地方留開口，S39）、橋墩；
  // 匝道沿中心線取樣做成一條帶子（路面、兩側擋牆兼護欄、橋墩）；城市以外鋪草地；都在 city 群組，重建時一起清
  private addHighway(hw: Highway) {
    const H = HIGHWAY_HEIGHT;
    const T = 0.15; // 橋面厚度
    const concrete = KR.side;
    const lambert = (color: string | THREE.Color, side: THREE.Side = THREE.FrontSide) => new THREE.MeshLambertMaterial({ color, side });
    // 圓角矩形（中心線半寬 a、半深 b、圓角 r）往外 e 的輪廓
    const rounded = (path: THREE.Path, e: number) => {
      const a = hw.hx + e;
      const b = hw.hz + e;
      const r = CORNER + e;
      path.moveTo(-a + r, -b);
      path.lineTo(a - r, -b);
      path.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false);
      path.lineTo(a, b - r);
      path.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
      path.lineTo(-a + r, b);
      path.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false);
      path.lineTo(-a, -b + r);
      path.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false);
      return path;
    };
    // 中心線往外 e0 到 e1 的環，擠出 h 高、底在 y0；形狀在 xy 平面，轉成水平（y → −z，圓角矩形對稱，正負不影響）
    const ring = (e0: number, e1: number, h: number, y0: number, mats: THREE.Material | THREE.Material[]) => {
      const shape = rounded(new THREE.Shape(), e1) as THREE.Shape;
      shape.holes.push(rounded(new THREE.Path(), e0));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mats);
      m.position.y = y0;
      m.receiveShadow = true;
      this.addHigh(markSwap(m)); // 2D 由 pixel/highwayPixel.ts 畫（markSwap 的都是）
      return m;
    };
    const half = DECK_WIDTH / 2;
    ring(-half, half, T, H - T, [lambert(KR.asphalt), lambert(concrete)]).castShadow = true; // 橋面
    ring(-MEDIAN / 2, MEDIAN / 2, 0.12, H, lambert(KR.curb)).castShadow = true; // 中央分隔島（S39）
    // 車道邊線（S44-2）：兩側護欄內、分隔島旁各一條
    const line = lambert(KR.line);
    for (const e of [half - 0.21, -half + 0.15, MEDIAN / 2 + 0.1, -MEDIAN / 2 - 0.16]) ring(e, e + 0.06, 0.004, H, line);
    // 每個方向兩線（2026-11-12 使用者要求）：那個方向正中間一條虛線（每 LANE_DASH_EVERY 一段 LANE_DASH 長）
    const dashes: Decor[] = [];
    for (const e of [MEDIAN / 2 + LANE_WIDTH / 2, -MEDIAN / 2 - LANE_WIDTH / 2]) {
      const path = rounded(new THREE.Path(), e);
      const n = Math.floor(path.getLength() / LANE_DASH_EVERY);
      for (let i = 0; i < n; i++) {
        const a = path.getPointAt(i / n);
        const b = path.getPointAt(Math.min(1, (i + LANE_DASH / LANE_DASH_EVERY) / n));
        dashes.push({ x: (a.x + b.x) / 2, y: H + 0.002, z: (a.y + b.y) / 2, sx: 0.06, sy: 0.004, sz: Math.hypot(b.x - a.x, b.y - a.y), ry: Math.atan2(b.x - a.x, b.y - a.y) });
      }
    }
    markSwap(this.addDecor(new THREE.BoxGeometry(1, 1, 1), line, dashes, false));
    const crosses = hw.ribbons.filter((r) => r.kind === 'cross' || r.kind === 'link');
    const onCross = (p: Point) => crosses.some((c) => {
      const [a, b] = c.pts as [Point, Point];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const f = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(p.x - a.x - dx * f, p.z - a.z - dz * f) < c.width / 2 + 0.4;
    });
    // 兩側護欄：沿邊緣一小段一段排，外面貼著同高度的路面（加減速車道）就留開口
    const rails: Decor[] = [];
    for (const e of [-half + 0.03, half - 0.03]) {
      const probe = rounded(new THREE.Path(), e + Math.sign(e) * 0.2);
      const edge = rounded(new THREE.Path(), e);
      const pts = edge.getSpacedPoints(Math.ceil(edge.getLength() / 0.5)).map((v) => ({ x: v.x, z: v.y }));
      const outside = probe.getSpacedPoints(pts.length - 1).map((v) => ({ x: v.x, z: v.y }));
      for (let k = 0; k + 1 < pts.length; k++) {
        const a = pts[k]!;
        const b = pts[k + 1]!;
        const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
        const o = outside[k]!;
        if (Math.abs((highwayHeight(hw, o, H) ?? -1) - H) < 0.05) continue;
        rails.push({ x: mid.x, y: H + 0.06, z: mid.z, sx: 0.06, sy: 0.12, sz: Math.hypot(b.x - a.x, b.z - a.z) + 0.01, ry: Math.atan2(b.x - a.x, b.z - a.z) });
      }
    }
    markSwap(this.addDecor(new THREE.BoxGeometry(1, 1, 1), lambert(KR.curb), rails, true));
    // 橋墩：沿中心線每 PILLAR_EVERY 一根（照周長均分，轉角也有）；底下穿過交流道道路的地方不放
    const center = rounded(new THREE.Path(), 0);
    const len = center.getLength();
    // 橋墩（S44-2）：Kenney 那種上寬下窄的方柱（四邊的圓柱轉 45 度；半寬 a 的外接圓半徑是 a√2）
    const pier = (w: number, h: number) => new THREE.CylinderGeometry(w * 0.7 * Math.SQRT2, (w / 2) * Math.SQRT2, h, 4).rotateY(Math.PI / 4);
    const pillar = pier(0.4, H - T);
    const pillarMat = new THREE.MeshLambertMaterial({ color: KR.pillar, flatShading: true }); // 四邊柱共用頂點，平滑法線會打光成圓柱（審查抓到）
    for (let s = 0; s < len; s += PILLAR_EVERY) {
      const p = center.getPointAt(s / len);
      if (onCross({ x: p.x, z: p.y })) continue;
      const m = new THREE.Mesh(pillar.clone(), pillarMat.clone());
      m.position.set(p.x, (H - T) / 2, p.y);
      // 高架底下開得過去（2026-11-03 使用者要求）：橋墩擋車（底部半寬 0.2）
      this.driveBoxes.push({ minX: p.x - RING_PIER, maxX: p.x + RING_PIER, minZ: p.y - RING_PIER, maxZ: p.y + RING_PIER });
      m.castShadow = true;
      this.addHigh(markSwap(m));
    }
    // 交流道指示牌（S44-4）：每個交流道（地面道路穿過環線底下那點）沿環線往兩邊各退 SIGN_BEFORE 一座門架，跨過整個橋面
    // （柱子落在兩側護欄上，不擋車道），牌面朝外（迎著往交流道開過來的車）。帶狀路面沒記行進方向，分不出哪條匝道是出口，所以兩邊都放
    const signKit = this.roadKit?.sign;
    if (signKit) {
      const step = 0.25;
      const ring = center.getSpacedPoints(Math.ceil(len / step)).map((v) => ({ x: v.x, z: v.y }));
      ring.pop(); // 頭尾同一點
      const toSeg = (q: Point, a: Point, b: Point) => {
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const f = Math.min(1, Math.max(0, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(q.x - a.x - dx * f, q.z - a.z - dz * f);
      };
      const signs: Decor[] = [];
      for (const r of crosses) {
        const [a, b] = r.pts as [Point, Point];
        let at = 0;
        ring.forEach((q, k) => { if (toSeg(q, a, b) < toSeg(ring[at]!, a, b)) at = k; });
        if (toSeg(ring[at]!, a, b) > 1) continue; // 沒穿過環線（機場聯絡道在外面）
        const c = ring[at]!;
        for (const k of [-1, 1]) {
          const q = ring[(at + k * Math.round(SIGN_BEFORE / step) + ring.length) % ring.length]!;
          const l = Math.hypot(q.x - c.x, q.z - c.z) || 1;
          const n = { x: (q.x - c.x) / l, z: (q.z - c.z) / l };
          // 牌面（模型 −x）轉到朝 n：rotateY 把 (−1, 0) 轉到 (−cos ry, sin ry)
          signs.push({ x: q.x, y: H, z: q.z, sx: 2.2, sy: 2.2, sz: DECK_WIDTH + 0.1, ry: Math.atan2(n.z, -n.x) });
        }
      }
      this.addKit(signKit, signs);
    }
    // 城市以外鋪草地（整片地面是柏油色，不鋪的話俯瞰分不出哪裡能開）；草地與薄的面不投影子（自己投在自己身上有紋路）
    const grass = this.tone(this.palette === NIGHT ? '#33452b' : '#86a95f', 'grass');
    const g = hw.airport ? PLANE_ROAM + 30 : 6; // 有機場就鋪到飛機飛得到的範圍外（S40-3：再外面什麼都沒有，飛出去只看到天空色）
    // 有郊區時由 placeSuburbs 鋪（有明暗色塊、園區漸層帶）；這層蓋在它上面 0.024，會把那些整片蓋成單色（S125 截圖）
    if (!this.suburbs) for (const b of boxMinus({ minX: hw.outer.minX - g, maxX: hw.outer.maxX + g, minZ: hw.outer.minZ - g, maxZ: hw.outer.maxZ + g }, [hw.city, ...(this.rail?.cuts ?? [])])) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ), lambert(grass));
      m.rotation.x = -Math.PI / 2;
      m.position.set((b.minX + b.maxX) / 2, 0.004, (b.minZ + b.maxZ) / 2);
      m.receiveShadow = true;
      this.addHigh(m);
    }
    // 匝道與交流道道路：每個取樣點左右各一點，路面一條帶子；有擋牆的那側從路面下 T 到路面上 0.1
    for (const r of hw.ribbons) {
      const n = r.pts.length;
      const top: number[] = [];
      const wallL: number[] = [];
      const wallR: number[] = [];
      const lineL: number[] = [];
      const lineR: number[] = [];
      const lineC: number[] = []; // 兩線的帶狀路面（橫貫線）中間的虛線
      const cum: number[] = [0];
      const w = r.width / 2;
      for (let k = 0; k < n; k++) {
        const p = r.pts[k]!;
        const { x: nx, z: nz } = ribbonNormal(r.pts, k);
        const y = r.ys[k]! + 0.008; // 高過草地
        top.push(p.x + nx * w, y, p.z + nz * w, p.x - nx * w, y, p.z - nz * w);
        wallL.push(p.x + nx * w, Math.max(0, y - T), p.z + nz * w, p.x + nx * w, y + 0.1, p.z + nz * w);
        wallR.push(p.x - nx * w, Math.max(0, y - T), p.z - nz * w, p.x - nx * w, y + 0.1, p.z - nz * w);
        // 車道邊線（S44-2）：兩側往內 0.15～0.21
        const ly = y + 0.004;
        lineL.push(p.x + nx * (w - 0.15), ly, p.z + nz * (w - 0.15), p.x + nx * (w - 0.21), ly, p.z + nz * (w - 0.21));
        lineR.push(p.x - nx * (w - 0.21), ly, p.z - nz * (w - 0.21), p.x - nx * (w - 0.15), ly, p.z - nz * (w - 0.15));
        lineC.push(p.x + nx * 0.03, ly, p.z + nz * 0.03, p.x - nx * 0.03, ly, p.z - nz * 0.03);
        if (k) cum.push(cum[k - 1]! + Math.hypot(p.x - r.pts[k - 1]!.x, p.z - r.pts[k - 1]!.z));
      }
      // 每兩個取樣點之間兩個三角形（雙面，不用管繞的方向）；keep 給了就只畫兩端都要的那幾段
      const strip = (pos: number[], color: string, shadow: boolean, keep?: (k: number) => boolean) => {
        const idx: number[] = [];
        for (let k = 0; k + 1 < n; k++) if (!keep || (keep(k) && keep(k + 1))) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
        if (!idx.length) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, lambert(color, THREE.DoubleSide));
        m.receiveShadow = true;
        m.castShadow = shadow; // 路面不投：自己投在自己身上有紋路（截圖看到）
        this.addHigh(markSwap(m));
      };
      strip(top, KR.asphalt, false);
      strip(lineL, KR.line, false);
      strip(lineR, KR.line, false);
      if (r.width >= 2 * LANE) strip(lineC, KR.line, false, (k) => cum[k]! % LANE_DASH_EVERY < LANE_DASH + STEP_SLACK);
      strip(wallL, KR.curb, true, (k) => r.walls[k]![0]);
      strip(wallR, KR.curb, true, (k) => r.walls[k]![1]);
    }
    if (hw.airport) this.addAirport(hw.airport);
    // 橫貫線在城裡的門形橋墩橫樑（S128：柱子立在兩側人行道，橫樑橫過馬路托住橋面）
    for (const { a, b, y } of hw.portals) {
      const len = Math.hypot(b.x - a.x, b.z - a.z) + 2 * TRUNK_PIER;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, len), pillarMat.clone());
      m.position.set((a.x + b.x) / 2, y - T - 0.15, (a.z + b.z) / 2);
      m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      m.castShadow = true;
      this.addHigh(markSwap(m));
    }
    // 帶狀路面的橋墩（城裡的是橫貫線門形橋墩的柱子）
    for (const p of hw.pillars) {
      const w = p.city ? 2 * TRUNK_PIER : 0.3;
      const m = new THREE.Mesh(pier(w, p.y - T), pillarMat.clone());
      m.position.set(p.x, (p.y - T) / 2, p.z);
      m.castShadow = true;
      this.addHigh(markSwap(m));
      // 城外匝道的橋墩也擋草地上的車（城裡的在 setLayout 另外放）
      if (!p.city) this.driveBoxes.push({ minX: p.x - w / 2, maxX: p.x + w / 2, minZ: p.z - w / 2, maxZ: p.z + w / 2 });
    }
  }

  // 郊區機場（S40）：地面（停機坪、下車處是水泥，滑行道、跑道是柏油）、跑道標線、航廈（玻璃帷幕的長方塊）、塔台（柱子加玻璃塔頂）
  /**
   * 環狀線（rail.ts）：軌道（每個取樣點一段道床加兩條鋼軌，照坡度斜）、高架橋墩、接地下那段的填土、機場地下段的隧道與車站、
   * 引道兩側擋土牆、高架站（月台、雨棚、樓梯塔）、機場站地面入口、站名，以及列車（trains，每格 updateTrains 擺）；都在 city 群組。
   */
  private addRail(r: Rail) {
    const railStart = this.city.children.length;
    const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });
    const night = this.palette === NIGHT;
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const concrete: Decor[] = [];
    const rails: Decor[] = [];
    const n = r.pts.length;
    for (let i = 0; i < n; i++) {
      const a = r.pts[i]!;
      const b = r.pts[(i + 1) % n]!;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const ry = Math.atan2(b.x - a.x, b.z - a.z);
      const rx = -Math.atan2(b.y - a.y, len);
      const seg = Math.hypot(len, b.y - a.y) + 0.06;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
      concrete.push({ ...mid, y: mid.y - 0.12, sx: 1.3, sy: 0.24, sz: seg, ry, rx });
      for (const side of [-0.28, 0.28]) rails.push({ x: mid.x + Math.cos(ry) * side, y: mid.y + 0.03, z: mid.z - Math.sin(ry) * side, sx: 0.05, sy: 0.06, sz: seg, ry, rx });
      // 接地下那段（離地不到 PILLAR_MIN）：底下整段填實（整段擋人擋車，見 rail.blocks）
      if (mid.y > 0 && mid.y < 1.7) concrete.push({ ...mid, y: (mid.y - 0.24) / 2, sx: 1.2, sy: Math.max(0.01, mid.y - 0.24), sz: seg, ry });
    }
    for (const p of r.pillars) {
      concrete.push({ x: p.cx, y: (p.y - RAIL_DECK) / 2, z: p.cz, sx: RAIL_PIER, sy: p.y - RAIL_DECK, sz: RAIL_PIER });
      // 市區的柱子立在外圍道路外，伸一根橫樑到軌道底下
      const reach = Math.hypot(p.cx - p.x, p.cz - p.z);
      if (reach > 0.01) concrete.push({ x: (p.x + p.cx) / 2, y: p.y - 0.4, z: (p.z + p.cz) / 2, sx: 0.3, sy: 0.32, sz: reach + 0.3, ry: Math.atan2(p.cx - p.x, p.cz - p.z) });
    }
    // 高架軌道與貼地橋墩分批：整批混在一起會因外框碰地而漏掉 HIGH_LAYER，
    // 2D 畫高速公路時便蓋住本來應在它上面的軌道；地下段仍留在底層。
    const railBatch = (material: THREE.Material, parts: Decor[], shadow = false) => {
      const high: Decor[] = [];
      const low: Decor[] = [];
      for (const p of parts) {
        const rx = p.rx ?? 0;
        const halfHeight = (Math.abs((p.sy ?? 1) * Math.cos(rx)) + Math.abs((p.sz ?? 1) * Math.sin(rx))) / 2;
        (p.y - halfHeight >= HIGH_MIN_Y ? high : low).push(p);
      }
      this.addDecor(unit.clone(), material, low, shadow);
      const elevated = this.addDecor(unit.clone(), material.clone(), high, shadow);
      // addDecor 只加入 city，不會像 addHigh 自動標圖層。
      elevated?.layers.enable(HIGH_LAYER);
    };
    railBatch(lambert('#b8bcc2'), concrete, true);
    railBatch(lambert('#6b6f75'), rails);
    unit.dispose();
    // 機場地下段：天花板（地面從下面看不到）、兩側牆、地下車站（比較寬、月台、天花板燈）
    const slab = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, y0: number, y1: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.maxX - b.minX, y1 - y0, b.maxZ - b.minZ), mat);
      m.position.set((b.minX + b.maxX) / 2, (y0 + y1) / 2, (b.minZ + b.maxZ) / 2);
      this.addHigh(m);
      return m;
    };
    const wall = lambert('#8d9299');
    const top = -0.05;
    const low = UNDER_Y - 0.4;
    // 沿哪個軸：隧道長的那邊
    const alongX = r.tunnel.maxX - r.tunnel.minX > r.tunnel.maxZ - r.tunnel.minZ;
    const sideWalls = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, y1: number, mat: THREE.Material) => {
      const t = 0.12;
      if (alongX) {
        slab({ ...b, maxZ: b.minZ, minZ: b.minZ - t }, low, y1, mat);
        slab({ ...b, minZ: b.maxZ, maxZ: b.maxZ + t }, low, y1, mat);
      } else {
        slab({ ...b, maxX: b.minX, minX: b.minX - t }, low, y1, mat);
        slab({ ...b, minX: b.maxX, maxX: b.maxX + t }, low, y1, mat);
      }
    };
    if (!r.name) {
      slab(r.tunnel, top - 0.1, top, wall);
      const h = r.hall;
      // 隧道側牆只畫車站外面那兩段：車站裡那段會立在月台上（離中心 0.8，月台 0.65～1.85）擋住列車（2026-11-04 使用者回報）
      for (const b of boxMinus(r.tunnel, [h])) sideWalls(b, top, wall);
      const hallMat = lambert('#d9dde2');
      sideWalls(h, top, hallMat);
      // 車站兩端牆（中間留隧道口）
      const ends = alongX ? [h.minX, h.maxX] : [h.minZ, h.maxZ];
      for (const e of ends) {
        const tb = r.tunnel;
        const pieces = alongX
          ? [{ minX: e - 0.06, maxX: e + 0.06, minZ: h.minZ, maxZ: tb.minZ }, { minX: e - 0.06, maxX: e + 0.06, minZ: tb.maxZ, maxZ: h.maxZ }]
          : [{ minZ: e - 0.06, maxZ: e + 0.06, minX: h.minX, maxX: tb.minX }, { minZ: e - 0.06, maxZ: e + 0.06, minX: tb.maxX, maxX: h.maxX }];
        for (const b of pieces) if (b.maxX > b.minX && b.maxZ > b.minZ) slab(b, low, top, hallMat);
      }
    }
    const lamp = new THREE.MeshBasicMaterial({ color: '#fff7e0' });
    // 地下車站天花板：樓梯口挖開
    if (!r.name) for (const b of boxMinus(r.hall, [r.opening])) slab(b, top - 0.12, top - 0.02, lambert('#d9dde2'));
    // 引道兩側擋土牆（從軌道底一路到地面上一點）
    const cutWall = lambert('#a9adb3');
    for (const c of r.cuts.slice(0, 2)) sideWalls(c, 0.15, cutWall);
    const deckMat = lambert('#c9ccd1');
    const roofMat = lambert('#e7ebef');
    const postMat = lambert('#cfd4da');
    const green = lambert('#2f8a6e');
    const rail = lambert('#5c6670');
    const steps: Decor[] = [];
    // 車站：群組放在站中心、月台面高度，照行車方向轉；本地 z 是站座標 a、x 是 sign × b（月台那側）
    for (const st of r.stations) {
      const p = railPose(r, st.s);
      const g = new THREE.Group();
      g.position.set(p.x, st.floor, p.z);
      g.rotation.y = p.heading;
      const sign = Math.sign(st.side.x * Math.cos(p.heading) - st.side.z * Math.sin(p.heading)) || 1;
      const box = (w: number, hgt: number, d: number, b: number, y: number, a: number, mat: THREE.Material) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), mat);
        m.position.set(sign * b, y, a);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
        return m;
      };
      const L = PLATFORM_LEN / 2;
      const mid = (PLAT_IN + PLAT_OUT) / 2;
      // 轉乘站（S125）：支線那站（platform）跟環狀線共用樓梯，不畫樓梯、平台、樓梯那側的欄杆與扶手，雨棚只蓋到自己月台；
      // 環狀線那站（stairs）樓梯外側的欄杆打開，接到支線月台
      const shared = st.transfer === 'platform';
      box(PLAT_OUT - PLAT_IN, 0.25, PLATFORM_LEN, mid, -0.125, 0, deckMat);
      box(0.08, 0.005, PLATFORM_LEN, PLAT_IN + 0.1, 0.003, 0, lambert('#f2c230')); // 月台邊黃線
      // 樓梯頂端的平台（接月台那段）
      const landing = st.top + L;
      if (landing > 0 && !shared) box(STAIR_OUT - PLAT_OUT, 0.25, landing, (PLAT_OUT + STAIR_OUT) / 2, -0.125, (-L + st.top) / 2, deckMat);
      // 一階一階（實心）：高架從地面往上、地下從月台面往下墊
      const n = shared ? 0 : Math.max(4, Math.round(Math.abs(st.floor) / 0.12));
      const run = (st.foot - st.top) / Math.max(1, n);
      for (let i = 0; i < n; i++) {
        const yTop = st.floor * (1 - (i + 0.5) / n) - st.floor; // 群組本地
        const bottom = st.under ? -0.25 : -st.floor;
        const a = st.top + (i + 0.5) * run;
        const w = STAIR_OUT - PLAT_OUT;
        const at = new THREE.Vector3(sign * ((PLAT_OUT + STAIR_OUT) / 2), (yTop + bottom) / 2, a).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.heading);
        steps.push({ x: p.x + at.x, y: st.floor + at.y, z: p.z + at.z, sx: w, sy: yTop - bottom, sz: run + 0.01, ry: p.heading });
      }
      // 欄杆：月台與樓梯之間（樓梯頂端那段開著）、樓梯外側、月台兩端；地下站的樓梯口三面在地面上
      const fence = (b: number, a1: number, a2: number, y: number) => box(0.04, 0.3, a2 - a1, b, y + 0.15, (a1 + a2) / 2, rail);
      if (st.under) {
        const gy = -st.floor; // 地面（群組本地）
        fence(PLAT_OUT, st.top, st.foot, gy);
        fence(STAIR_OUT, st.top, st.foot, gy);
        box(STAIR_OUT - PLAT_OUT, 0.3, 0.04, (PLAT_OUT + STAIR_OUT) / 2, gy + 0.15, st.top, rail);
        // 樓梯口雨棚與站牌柱
        box(STAIR_OUT - PLAT_OUT + 0.3, 0.06, st.foot - st.top + 0.4, (PLAT_OUT + STAIR_OUT) / 2, gy + 0.85, (st.top + st.foot) / 2, green);
        for (const b of [PLAT_OUT - 0.1, STAIR_OUT + 0.1]) for (const a of [st.top, st.foot]) box(0.05, 0.85, 0.05, b, gy + 0.425, a, postMat);
        // 地下月台：天花板燈
        for (let k = -2; k <= 2; k++) {
          const l = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 1.2), lamp);
          l.position.set(sign * 0.9, top - 0.14 - st.floor, k * 1.8);
          g.add(l);
        }
      } else {
        fence(PLAT_OUT, st.top, L, 0);
        if (!st.transfer) fence(STAIR_OUT, -L, st.top, 0);
        box((shared ? PLAT_OUT : STAIR_OUT) - PLAT_IN, 0.3, 0.04, (PLAT_IN + (shared ? PLAT_OUT : STAIR_OUT)) / 2, 0.15, -L, rail);
        box(PLAT_OUT - PLAT_IN, 0.3, 0.04, mid, 0.15, L, rail);
        // 樓梯外側扶手照坡度斜
        if (!shared) {
          const len = Math.hypot(st.foot - st.top, st.floor);
          const hand = box(0.04, 0.04, len, STAIR_OUT, -st.floor / 2 + 0.3, (st.top + st.foot) / 2, rail);
          hand.rotation.x = Math.atan2(st.floor, st.foot - st.top);
        }
        // 雨棚蓋住軌道、月台與樓梯頂（轉乘站支線那邊只蓋到自己月台，不跟環狀線的疊在一起）
        const roofOut = shared ? PLAT_OUT : STAIR_OUT;
        const roofW = roofOut + 0.85;
        const roof = box(roofW, 0.1, PLATFORM_LEN + 0.6, (roofOut - 0.85) / 2, 1.35, 0, roofMat);
        roof.castShadow = true;
        box(roofW + 0.06, 0.06, PLATFORM_LEN + 0.66, (roofOut - 0.85) / 2, 1.42, 0, green);
        for (const a of [-L + 0.3, 0, L - 0.3]) box(0.08, 1.3, 0.08, PLAT_OUT, 0.65, a, postMat);
        // 月台底下的柱子（在外圍道路外緣外）
        for (const a of [-L + 0.4, L - 0.4]) box(0.3, st.floor, 0.3, 1.7, -st.floor / 2, a, postMat);
      }
      this.addHigh(g);
      if (st.transfer === 'stairs') this.addTransferSign(st);
      // 站名：樓梯口上方（轉乘站兩線同一個樓梯口，只掛環狀線那個、寫明轉乘）
      if (shared) continue;
      const el = document.createElement('div');
      el.className = 'city-peer-tag';
      el.textContent = st.transfer ? `${st.name}（轉乘八卦山支線）` : `${r.name ?? '環狀線'} ${st.name}`;
      const tag = new CSS2DObject(el);
      tag.position.set(st.entry.x, st.under ? 1.4 : RAIL_Y + 1.8, st.entry.z);
      this.addHigh(tag);
      this.stationTags = this.stationTags.filter((t) => t.parent); // 重建城市時舊的已經被拿掉
      this.stationTags.push(tag);
    }
    this.addDecor(new THREE.BoxGeometry(1, 1, 1), deckMat, steps, true);
    const cars = trainsAt(r, 0).map(() => Array.from({ length: TRAIN_CARS }, (_, c) => this.makeTrainCar(c === 0, c === TRAIN_CARS - 1, night)));
    for (const train of cars) for (const car of train) this.addHigh(car.g);
    for (const o of this.city.children.slice(railStart)) if (!(o instanceof CSS2DObject)) markScenery(o, 'rail');
    return cars;
  }

  /**
   * 一節車廂（本地 x 往右、z 往前、原點在軌道中心）：地板、車頂、兩側牆（窗是半透明玻璃）、每邊兩個門（左右兩片往外滑開）、
   * 長椅、車頂燈；頭尾兩節有端牆（中間的車廂相通）。同材質的幾何合併成一個 mesh。
   */
  private makeTrainCar(front: boolean, rear: boolean, night: boolean): TrainCar {
    const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });
    const part = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const L = TRAIN_CAR / 2;
    const white: THREE.BufferGeometry[] = [part(0.95, 0.13, TRAIN_CAR, 0, 0.185, 0)];
    const glass: THREE.BufferGeometry[] = [part(0.95, 0.05, TRAIN_CAR, 0, 0.775, 0)]; // 車頂是玻璃（2026-11-06 使用者要求），從上面看得到車廂裡
    const greens: THREE.BufferGeometry[] = [];
    const seats: THREE.BufferGeometry[] = [];
    const segs = [[-L, -TRAIN_DOOR_Z - TRAIN_DOOR_W / 2], [-TRAIN_DOOR_Z + TRAIN_DOOR_W / 2, TRAIN_DOOR_Z - TRAIN_DOOR_W / 2], [TRAIN_DOOR_Z + TRAIN_DOOR_W / 2, L]] as const;
    for (const sx of [-1, 1]) {
      const x = sx * TRAIN_WALL;
      for (const [z1, z2] of segs) {
        const d = z2 - z1;
        const zc = (z1 + z2) / 2;
        white.push(part(0.03, 0.2, d, x, 0.35, zc), part(0.03, 0.05, d, x, 0.725, zc));
        glass.push(part(0.02, 0.25, d, x, 0.575, zc));
        seats.push(part(0.12, 0.08, d - 0.1, sx * 0.38, 0.29, zc));
      }
      for (const z of [-TRAIN_DOOR_Z, TRAIN_DOOR_Z]) white.push(part(0.03, 0.05, TRAIN_DOOR_W, x, 0.725, z));
      greens.push(part(0.006, 0.06, TRAIN_CAR, sx * 0.478, 0.33, 0));
    }
    for (const [is, z] of [[front, L - 0.015], [rear, -L + 0.015]] as const) {
      if (!is) continue;
      white.push(part(0.95, 0.2, 0.03, 0, 0.35, z), part(0.95, 0.05, 0.03, 0, 0.725, z));
      glass.push(part(0.95, 0.25, 0.02, 0, 0.575, z));
    }
    const g = new THREE.Group();
    g.rotation.order = 'YXZ';
    const glassMat = new THREE.MeshLambertMaterial({ color: '#9fc4e0', transparent: true, opacity: 0.35, depthWrite: false });
    this.litEmissive(glassMat, '#5a5030');
    const body = new THREE.Mesh(mergeGeometries(white), lambert('#f1f3f5'));
    body.castShadow = body.receiveShadow = true;
    g.add(body, new THREE.Mesh(mergeGeometries(glass), glassMat), new THREE.Mesh(mergeGeometries(greens), lambert('#2f8a6e')), new THREE.Mesh(mergeGeometries(seats), lambert('#4f6d8a')));
    g.add(new THREE.Mesh(part(0.1, 0.01, TRAIN_CAR - 0.3, 0, 0.745, 0), new THREE.MeshBasicMaterial({ color: '#fffbe8' })));
    const leafMat = lambert('#e3e7eb');
    const leaves: TrainCar['leaves'] = [];
    for (const sx of [-1, 1]) for (const z of [-TRAIN_DOOR_Z, TRAIN_DOOR_Z]) for (const dz of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.45, TRAIN_DOOR_W / 2), leafMat);
      m.position.set(sx * (TRAIN_WALL - 0.01), 0.475, z + (dz * TRAIN_DOOR_W) / 4);
      g.add(m);
      leaves.push({ m, side: sx, z, dz });
    }
    g.userData.mover = true; // 會動：不進靜態陰影圖（S135）
    return { g, leaves };
  }

  // 列車照電腦時間擺（俯瞰、行走都跑；每個分頁一樣，不用同步）；停站時月台那側的車門滑開
  // 列車時刻（S126）：有怪獸在城裡（自己或別人變身）時電車全面停駛，時間停在怪獸出現那一刻；變回人後照時刻表接著跑（列車會跳到該在的位置）
  private railStopAt: number | null = null;
  private railClock() {
    const kaiju = this.anyKaiju();
    if (!kaiju) {
      this.railStopAt = null;
      this.clearScars(); // 路修好、橋補回來（S126）
      if (holeCount()) clearHoles();
    }
    else this.railStopAt ??= Date.now() / 1000;
    return this.railStopAt ?? Date.now() / 1000;
  }

  private updateTrains() {
    for (const r of this.railways) {
      const cars = r === this.branch ? this.branchTrains : this.trains;
      trainsAt(r, this.railClock()).forEach((t, k) => {
        const open = doorsOpen(t);
        const side = open > 0 ? this.doorSide(t.stop!, r) : 0;
        cars[k]?.forEach((car, c) => {
          const p = railPose(r, t.s - TRAIN_CAR / 2 - c * (TRAIN_CAR + TRAIN_GAP));
          car.g.position.set(p.x, p.y, p.z);
          car.g.rotation.set(-p.pitch, p.heading, 0);
          car.g.updateMatrixWorld(true);
          for (const l of car.leaves) l.m.position.z = l.z + l.dz * (TRAIN_DOOR_W / 4 + (l.side === side ? open : 0) * TRAIN_DOOR_W / 2);
        });
      });
    }
  }

  // 第 i 站的月台在車廂本地的哪一側（+1 是 +x）
  private doorSide(i: number, r = this.activeRail!) {
    const st = r.stations[i]!;
    const h = railPose(r, st.s).heading;
    return Math.sign(st.side.x * Math.cos(h) - st.side.z * Math.sin(h)) || 1;
  }

  // 站座標 → 世界
  private stationPoint(st: Station, a: number, b: number): Point {
    return { x: st.center.x + st.dir.x * a + st.side.x * b, z: st.center.z + st.dir.z * a + st.side.z * b };
  }

  // 停在第 i 站、車門開著（至少七成）的列車編號；沒有回 null
  private openTrainAt(i: number) {
    const k = trainsAt(this.activeRail!, this.railClock()).findIndex((t) => t.stop === i && doorsOpen(t) >= 0.7);
    return k < 0 ? null : k;
  }

  // 列車座標 a（從車頭往後）最近的車門中心；停站時站座標的 a 是 TRAIN_LEN_ALL / 2 − 列車的 a
  private nearestDoor(a: number) {
    let best = Infinity;
    for (let c = 0; c < TRAIN_CARS; c++) {
      const mid = TRAIN_CAR / 2 + c * (TRAIN_CAR + TRAIN_GAP);
      for (const d of [mid - TRAIN_DOOR_Z, mid + TRAIN_DOOR_Z]) if (Math.abs(d - a) < Math.abs(best - a)) best = d;
    }
    return best;
  }

  // 走路走到某站樓梯口（地面那頭）就換成在車站裡走（之後走上樓梯、月台、進車廂都由 walkRail 處理）
  private enterStation() {
    if (this.railWalk || this.feet() > 0.5 || this.jumpY) return;
    for (const r of this.railways) {
      r.stations.forEach((st, i) => {
        if (this.railWalk) return;
        const dx = this.eye.x - st.center.x;
        const dz = this.eye.z - st.center.z;
        const a = dx * st.dir.x + dz * st.dir.z;
        const b = dx * st.side.x + dz * st.side.z;
        if (b < PLAT_OUT || b > STAIR_OUT || a < st.foot - 0.35 || a > st.foot + 0.3) return;
        this.stopAiming();
        // 樓梯走得到的寬度要扣掉人的半徑（stationFloor）；貼著外側進來不夾的話腳下算沒地板、高度退回月台面，
        // 人卡在樓梯底下的實心台階裡走不動（2026-11-04 使用者回報掉到異空間）
        this.railLine = r === this.branch ? 'branch' : 'ring';
        this.railWalk = { kind: 'station', st: i, a, b: Math.min(b, STAIR_OUT - PLAYER_RADIUS) };
        this.jumpY = this.jumpV = 0;
        if (this.hovered !== null) this.setHovered(null);
      });
    }
  }

  /**
   * 在車站、車廂裡走（跟一般走路一樣照視線走、Shift 跑，V 切第一／第三人稱）：車站照站座標（樓梯、月台、欄杆，stationFloor），
   * 月台邊只有停著的列車開著門的地方走得過去（離門 DOOR_SNAP 內就順著對準門口）；車廂照列車座標（a 從車頭往後、x 往右），
   * 整列相通、人跟著列車走；開著的門口走出去就到那站月台。走下樓梯口就回到地面一般走路。
   */
  private walkRail(dt: number): void {
    const r = this.activeRail;
    const w = this.railWalk!;
    const [fw, stf] = moveInput(this.keys);
    const look = this.pixelOn ? new THREE.Vector3(0, 0, -1) : this.camera.getWorldDirection(new THREE.Vector3()); // 2D：W 往畫面上方
    const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const step = (fw || stf) && !this.paused ? WALK_SPEED * (running ? RUN_FACTOR : 1) * dt : 0;
    const move = step ? moveDir(look, fw, stf) : null;
    const dx = (move?.x ?? 0) * step;
    const dz = (move?.z ?? 0) * step;
    const R = PLAYER_RADIUS;
    const snap = TRAIN_DOOR_W / 2 - R / 2; // 走在門口時離門中心最多多遠
    if (!r) {
      this.railWalk = null;
      return this.settle();
    }
    let floor = 0;
    if (w.kind === 'station') {
      const st = r.stations[w.st];
      if (!st) {
        this.railWalk = null;
        return this.settle();
      }
      const k = this.openTrainAt(w.st);
      const now = this.railClock();
      // 跳下軌道（使用者要求）：月台邊往列車那側、月台那麼長的道床，列車在的地方跳不下去；人在道床上時列車開過來就撞死
      const bed = st.floor - FLOOR;
      const onBed = (a: number, b: number) => b >= -BED_HALF + R && b < PLAT_IN + R && Math.abs(a) <= PLATFORM_LEN / 2 - R;
      if (this.eye.y - EYE_HEIGHT < st.floor - 0.1 && onBed(w.a, w.b) && trainOver(r, st.s + w.a, now, R)) return this.die('hit', { by: null, how: 'train' });
      // 月台邊往列車那段：開著的門附近才走得過去（站座標 a ↔ 列車座標 TRAIN_LEN_ALL / 2 − a）
      const door = (a: number) => (k === null ? null : TRAIN_LEN_ALL / 2 - this.nearestDoor(TRAIN_LEN_ALL / 2 - a));
      // 轉乘站（S125）：另一條線的月台、樓梯也走得到（站座標 a 一樣、b 鏡射），不然中間有空氣牆（使用者回報）
      const partner = this.transferPartner();
      const across = (a: number, b: number) => (partner ? stationFloor(partner.st, a, TRANSFER_GAP - b, R) : null);
      const floorAt = (a: number, b: number) => {
        const f = stationFloor(st, a, b, R) ?? across(a, b);
        if (f !== null) return f;
        const d = door(a);
        if (b >= 0.3 && b < PLAT_IN + R && d !== null && Math.abs(a - d) <= DOOR_SNAP) return st.floor;
        return onBed(a, b) && !trainOver(r, st.s + a, now, R) ? bed : null;
      };
      if (floorAt(w.a, w.b) === null && w.b < PLAT_IN + R) w.b = PLAT_IN + R; // 門關了還站在月台邊：退回月台上
      const y0 = floorAt(w.a, w.b) ?? st.floor;
      const da = dx * st.dir.x + dz * st.dir.z;
      if (y0 === bed && Math.abs(w.a + da) > PLATFORM_LEN / 2 - R) {
        // 沿軌道走出月台那段：換成整條路線上走（off 用列車本地 x 的方向，同 doorSide）
        this.railWalk = { kind: 'track', s: st.s + w.a + da, off: this.doorSide(w.st) * Math.min(w.b, BED_HALF - R) };
        return this.walkRail(0);
      }
      for (const [a, b] of [[w.a + (dx * st.dir.x + dz * st.dir.z), w.b + (dx * st.side.x + dz * st.side.z)], [w.a + (dx * st.dir.x + dz * st.dir.z), w.b], [w.a, w.b + (dx * st.side.x + dz * st.side.z)]] as const) {
        const y = floorAt(a, b);
        // 月台與道床差 FLOOR（比能跨的 0.2 高）：跳下去、爬上來都行
        if (y !== null && (Math.abs(y - y0) <= 0.2 || (Math.min(y, y0) === bed && Math.abs(y - y0) <= FLOOR + 1e-9))) {
          w.a = a;
          w.b = b;
          break;
        }
      }
      const low = floorAt(w.a, w.b) === bed;
      if (w.b < PLAT_IN + R && !low) {
        const d = door(w.a)!;
        w.a = d + Math.max(-snap, Math.min(snap, w.a - d)); // 順著對準門口
      }
      if (partner && stationFloor(st, w.a, w.b, R) === null && across(w.a, w.b) !== null) {
        // 走到另一條線那邊了：換成那一站（之後月台邊、車門都照那條線）
        this.railLine = partner.rail === this.branch ? 'branch' : 'ring';
        this.railWalk = { kind: 'station', st: partner.i, a: w.a, b: TRANSFER_GAP - w.b };
        return this.walkRail(0);
      }
      const p = this.stationPoint(st, w.a, w.b);
      if (w.a > st.foot + 0.45) {
        // 走下樓梯口：回地面
        this.railWalk = null;
        this.eye.set(p.x, this.groundAt(p, 0) + EYE_HEIGHT, p.z);
        this.camera.position.copy(this.eye);
        return;
      }
      if (w.b < 0.5 && k !== null && !low) {
        // 跨進車廂（停站時列車在月台正中間、跟月台平行）
        const car = this.activeTrains[k]?.[0]?.g;
        this.railWalk = { kind: 'train', k, a: TRAIN_LEN_ALL / 2 - w.a, x: this.doorSide(w.st) * w.b, h: car?.rotation.y ?? 0 };
        return this.walkRail(0);
      }
      floor = floorAt(w.a, w.b) ?? st.floor;
      this.eye.set(p.x, floor + EYE_HEIGHT, p.z);
    } else if (w.kind === 'track') {
      // 整條軌道上走（使用者要求）：路線座標 s、往右偏 off（道床寬內），高架、引道、隧道都照軌面高；列車蓋到就撞死
      if (trainOver(r, w.s, this.railClock(), R)) return this.die('hit', { by: null, how: 'train' });
      const h0 = railPose(r, w.s).heading;
      w.s = (((w.s + dx * Math.sin(h0) + dz * Math.cos(h0)) % r.length) + r.length) % r.length;
      w.off = Math.max(-(BED_HALF - R), Math.min(BED_HALF - R, w.off + dx * Math.cos(h0) - dz * Math.sin(h0)));
      for (const [i, st] of r.stations.entries()) {
        let a = w.s - st.s;
        a -= Math.round(a / r.length) * r.length;
        if (Math.abs(a) < PLATFORM_LEN / 2 - R - 0.01) {
          // 走回某站的月台那段：換回車站（道床上，爬得上月台）
          this.railWalk = { kind: 'station', st: i, a, b: this.doorSide(i) * w.off };
          return this.walkRail(0);
        }
      }
      const p = railPose(r, w.s);
      floor = p.y;
      this.eye.set(p.x + Math.cos(p.heading) * w.off, floor + EYE_HEIGHT, p.z - Math.sin(p.heading) * w.off);
    } else {
      const cars = this.activeTrains[w.k];
      const t = trainsAt(r, this.railClock())[w.k];
      if (!cars || !t) {
        this.railWalk = null;
        return this.settle();
      }
      const carOf = (a: number) => Math.max(0, Math.min(TRAIN_CARS - 1, Math.round((a - TRAIN_CAR / 2) / (TRAIN_CAR + TRAIN_GAP))));
      const zOf = (a: number, c: number) => TRAIN_CAR / 2 - (a - c * (TRAIN_CAR + TRAIN_GAP));
      // 世界的移動換到車廂本地（車廂可能轉彎、爬坡）
      const v = new THREE.Vector3(dx, 0, dz).applyQuaternion(cars[carOf(w.a)]!.g.quaternion.clone().invert());
      const side = doorsOpen(t) >= 0.7 ? this.doorSide(t.stop!) : 0;
      const inside = 0.44 - R;
      const ok = (a: number, x: number) => a >= 0.05 + R && a <= TRAIN_LEN_ALL - 0.05 - R && (Math.abs(x) <= inside || (side !== 0 && Math.sign(x) === side && Math.abs(x) <= 0.7 && Math.abs(this.nearestDoor(a) - a) <= DOOR_SNAP));
      if (!ok(w.a, w.x)) w.x = Math.sign(w.x) * Math.min(Math.abs(w.x), inside); // 門關了：退回車廂裡
      for (const [a, x] of [[w.a - v.z, w.x + v.x], [w.a - v.z, w.x], [w.a, w.x + v.x]] as const) {
        if (ok(a, x)) {
          w.a = a;
          w.x = x;
          break;
        }
      }
      if (Math.abs(w.x) > inside) {
        const d = this.nearestDoor(w.a);
        w.a = d + Math.max(-snap, Math.min(snap, w.a - d)); // 走在門口：順著對準
      }
      const c = carOf(w.a);
      const car = cars[c]!.g;
      // 列車轉彎時視線、角色跟著轉
      const turn = Math.atan2(Math.sin(car.rotation.y - w.h), Math.cos(car.rotation.y - w.h));
      if (Math.abs(turn) > 1e-6) {
        this.camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), turn);
        if (this.avatar) this.avatar.root.rotation.y += turn;
      }
      w.h = car.rotation.y;
      if (side !== 0 && Math.abs(w.x) > 0.55) {
        // 從開著的門走出去：換成那站月台
        this.railWalk = { kind: 'station', st: t.stop!, a: TRAIN_LEN_ALL / 2 - w.a, b: Math.abs(w.x) };
        return this.walkRail(0);
      }
      this.eye.copy(car.localToWorld(new THREE.Vector3(w.x, FLOOR + EYE_HEIGHT, zOf(w.a, c))));
      floor = this.eye.y - EYE_HEIGHT;
    }
    // 鏡頭：第一人稱與狙擊鏡在眼睛；第三人稱在後面近一點（車站在雨棚、天花板底下；車廂裡夾在車廂內）
    const cam = this.eye.clone();
    if (this.thirdPerson && !this.scoped) {
      const right = new THREE.Vector3(-look.z, 0, look.x).normalize();
      cam.addScaledVector(look, w.kind === 'train' ? -1.1 : -RAIL_THIRD).addScaledVector(right, w.kind === 'train' ? 0.1 : THIRD_SHOULDER);
      if (this.railWalk?.kind === 'train') {
        const rw = this.railWalk;
        const car = this.activeTrains[rw.k]![Math.max(0, Math.min(TRAIN_CARS - 1, Math.round((rw.a - TRAIN_CAR / 2) / (TRAIN_CAR + TRAIN_GAP))))]!.g;
        const q = car.worldToLocal(cam.clone());
        const front = TRAIN_CAR / 2 + Math.round((rw.a - TRAIN_CAR / 2) / (TRAIN_CAR + TRAIN_GAP)) * (TRAIN_CAR + TRAIN_GAP);
        q.set(Math.max(-0.38, Math.min(0.38, q.x)), Math.max(FLOOR + 0.1, Math.min(0.7, q.y)), Math.max(front - TRAIN_LEN_ALL + 0.08, Math.min(front - 0.08, q.z)));
        cam.copy(car.localToWorld(q));
      } else if (this.railWalk?.kind === 'track') {
        cam.y = Math.max(Math.min(cam.y, floor + 1.2), floor + 0.1); // 隧道天花板約在軌面上 1.5
      } else {
        const st = r.stations[(this.railWalk as { st: number }).st]!;
        cam.y = Math.max(Math.min(cam.y, st.under ? -0.3 : st.floor + 1.2), floor + 0.1);
        // 地下站：鏡頭在地面下時夾回車站裡，不然走樓梯時鏡頭在人背後、落在車站外的土裡，只看到牆背面（2026-11-04 使用者回報掉到異空間）
        if (st.under && cam.y < 0) {
          const h = r.hall;
          cam.x = Math.max(h.minX + 0.15, Math.min(h.maxX - 0.15, cam.x));
          cam.z = Math.max(h.minZ + 0.15, Math.min(h.maxZ - 0.15, cam.z));
        }
        // 鏡頭在實心的樓梯、月台裡（例如人在月台上、鏡頭落在樓梯底下）就往人身上拉近
        const inside = (p: THREE.Vector3) => {
          const dx = p.x - st.center.x;
          const dz = p.z - st.center.z;
          const f = stationFloor(st, dx * st.dir.x + dz * st.dir.z, dx * st.side.x + dz * st.side.z, 0);
          return f !== null && p.y < f + 0.1;
        };
        const from = cam.clone();
        for (let t = 1; t > 0 && inside(cam); t -= 0.05) cam.lerpVectors(this.eye, from, t);
        if (inside(cam)) cam.copy(this.eye);
      }
    }
    this.camera.position.copy(cam);
    const fov = this.scoped ? SCOPE_FOV : walkFov(this.camera.aspect);
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.firstPerson = !this.thirdPerson;
    const since = performance.now() / 1000 - this.attackAt;
    const attacking = isGun(this.weapon) ? since < SHOOT_SECONDS && 'shoot' : since < PUNCH_SECONDS && 'punch';
    this.myPose = attacking || (!move ? 'idle' : running ? 'sprint' : 'walk');
    this.updateAvatar(move, dt);
  }


  private addAirport(ap: Airport) {
    const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });
    const concrete = lambert('#b9b7ae');
    const asphalt = lambert(this.palette.road);
    ap.pads.forEach((pad, i) => {
      // 環狀線機場站的樓梯口（S83）挖掉
      for (const b of boxMinus(pad, this.rail ? [this.rail.opening] : [])) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ), i >= 3 ? asphalt : concrete);
        m.rotation.x = -Math.PI / 2;
        m.position.set((b.minX + b.maxX) / 2, i === ap.pads.length - 1 ? 0.007 : 0.006, (b.minZ + b.maxZ) / 2); // 跑道疊在接駁道上面一點
        m.receiveShadow = true;
        this.city.add(m);
      }
    });
    // 跑道標線：中線虛線、兩頭的斑馬紋與邊線
    const { a, b, width } = ap.runway;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ry = Math.atan2(b.x - a.x, b.z - a.z);
    const along = (t: number, side: number) => ({ x: a.x + ((b.x - a.x) * t) / len + Math.cos(ry) * side, z: a.z + ((b.z - a.z) * t) / len - Math.sin(ry) * side });
    const marks: Decor[] = [];
    for (let t = 8; t < len - 8; t += 4) marks.push({ ...along(t, 0), y: 0.01, sx: 0.12, sy: 0.005, sz: 2, ry });
    for (const t of [2, len - 2]) for (let k = -3; k <= 3; k++) if (k) marks.push({ ...along(t, k * 0.25), y: 0.01, sx: 0.12, sy: 0.005, sz: 2.5, ry });
    for (const side of [-1, 1]) marks.push({ ...along(len / 2, side * (width / 2 - 0.1)), y: 0.01, sx: 0.08, sy: 0.005, sz: len, ry });
    this.addDecor(new THREE.BoxGeometry(1, 1, 1), lambert('#f2f2ee'), marks);
    // 航廈、塔台：方塊本體，塔台頂端一個比較寬的玻璃塔頂；夜晚玻璃亮起來
    const night = this.palette === NIGHT;
    const glass = lambert('#8fb2cf');
    this.litEmissive(glass, '#2f4f6e');
    for (const { box: q, height, kind } of ap.blocks) {
      const w = q.maxX - q.minX;
      const d = q.maxZ - q.minZ;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), kind === 'terminal' ? glass : lambert('#d8d6cf'));
      body.position.set((q.minX + q.maxX) / 2, height / 2, (q.minZ + q.maxZ) / 2);
      body.castShadow = body.receiveShadow = true;
      this.city.add(markAirport(body)); // 2D 由 pixel/airportPixel.ts 畫（markAirport 的都是）
      const cap = new THREE.Mesh(new THREE.BoxGeometry(kind === 'tower' ? w * 1.6 : w + 0.2, kind === 'tower' ? 1 : 0.15, kind === 'tower' ? d * 1.6 : d + 0.2), lambert(kind === 'tower' ? '#5f8fb4' : '#e4e2da'));
      cap.position.set(body.position.x, height + (kind === 'tower' ? 0.5 : 0.075), body.position.z);
      cap.castShadow = true;
      if (kind === 'tower') this.litEmissive(cap.material as THREE.MeshLambertMaterial, '#3a6a8f');
      this.city.add(markAirport(cap));
    }
    this.decorateAirport(ap, night);
  }

  // 機場的裝飾（2026-11-04 使用者要求，原本只有光溜溜的方塊）：都只是外觀，不擋人車、子彈
  // 機場的邊都跟軸平行：局部 u（從城市往外）、v（沿邊）的方塊換成世界座標時只要看 u 是 x 還是 z
  private decorateAirport(ap: Airport, night: boolean) {
    const o = ap.world(ap.u0, 0);
    const uOnX = Math.abs(ap.world(ap.u0 + 1, 0).x - o.x) > 0.5;
    const solid: Decor[] = [];
    const lights: Decor[] = [];
    const c = (hex: string) => new THREE.Color(hex);
    // 中心在離機場內緣 u、沿邊 v、高 y，大小 su（沿 u）× sy × sv（沿 v）
    const put = (list: Decor[], u: number, y: number, v: number, su: number, sy: number, sv: number, color?: THREE.Color) => {
      const p = ap.world(ap.u0 + u, v);
      list.push({ x: p.x, y, z: p.z, sx: uOnX ? su : sv, sy, sz: uOnX ? sv : su, color });
    };
    const white = c('#eef1f4');
    const grey = c('#8d9196');
    const dark = c('#4a4f56');
    const yellow = c('#e8c440');
    // 航廈（兩半：v −10～−1、1～10；u 3～7、高 2）
    for (const [v0, v1] of [[-10, -1], [1, 10]] as const) {
      const len = v1 - v0;
      const mid = (v0 + v1) / 2;
      for (const u of [3, 7]) {
        const out = u === 3 ? -0.02 : 0.02;
        for (let v = v0 + 0.75; v < v1 - 0.3; v += 0.75) put(solid, u + out, 1, v, 0.05, 2, 0.06, white); // 玻璃帷幕的直條窗框
        put(solid, u + out, 1.02, mid, 0.06, 0.1, len, white); // 樓層腰帶
      }
      put(solid, 5, 0.1, mid, 4.12, 0.2, len + 0.06, dark); // 底座
      put(solid, 5, 2.27, mid, 1.2, 0.25, len - 1.5, c('#b9d3e6')); // 屋頂天窗
      for (const v of [v0 + 1.8, v1 - 1.8]) put(solid, 6.1, 2.3, v, 0.7, 0.3, 0.9, grey); // 空調箱
      put(solid, 2.1, 1.25, mid, 1.8, 0.08, len, white); // 下車處的懸臂雨遮
      // 空橋：從空側伸出去的通道、末端的機門頭、底下的支柱
      for (const v of [v0 + 2.5, v1 - 2.5]) {
        put(solid, 8, 0.75, v, 2, 0.38, 0.45, c('#c9ccd1'));
        put(solid, 9.1, 0.72, v, 0.4, 0.48, 0.65, dark);
        put(solid, 8.6, 0.28, v, 0.12, 0.56, 0.12, grey);
      }
      // 行李拖車：一台拖車頭加兩節車廂，停在航廈邊（離空橋與飛機遠一點）
      const bv = mid > 0 ? 1.8 : -1.8;
      put(solid, 7.6, 0.12, bv, 0.3, 0.16, 0.22, yellow);
      for (const k of [1, 2]) put(solid, 7.6, 0.12, bv + Math.sign(bv) * k * 0.35, 0.28, 0.14, 0.28, grey);
    }
    // 停機坪與滑行道的黃色標線：滑行道中線、往停機位的引導線、停止線
    const half = RUNWAY_LENGTH / 2;
    put(solid, TAXI_U, 0.011, 0, 0.08, 0.005, 2 * half - 2, yellow);
    put(solid, 16, 0.011, 0, 6.5, 0.005, 0.08, yellow);
    put(solid, 12.2, 0.011, 0, 0.08, 0.005, 1.2, yellow);
    // 跑道邊燈（夜晚發光）與風向袋
    for (let v = -half + 1; v <= half - 1; v += 5) for (const side of [-1, 1]) put(lights, RUNWAY_U + side * (RUNWAY_WIDTH / 2 + 0.15), 0.04, v, 0.08, 0.08, 0.08, white);
    put(solid, RUNWAY_U + RUNWAY_WIDTH / 2 + 3, 0.6, half - 8, 0.05, 1.2, 0.05, white);
    const sockAt = ap.world(ap.u0 + RUNWAY_U + RUNWAY_WIDTH / 2 + 3, half - 8);
    const sock = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 8, 1, true), new THREE.MeshLambertMaterial({ color: '#ef7d2d', side: THREE.DoubleSide }));
    sock.rotation.z = -Math.PI / 2; // 寬口接在桿子上、尖端朝 +x
    sock.position.set(sockAt.x + 0.3, 1.1, sockAt.z);
    this.city.add(markAirport(sock));
    // 塔台：底座、塔身橫帶、塔頂下的走道與屋頂、天線與頂端紅燈
    const tower = ap.blocks.find((b) => b.kind === 'tower');
    if (tower) {
      const { box: q, height } = tower;
      const [x, z, w] = [(q.minX + q.maxX) / 2, (q.minZ + q.maxZ) / 2, q.maxX - q.minX];
      const ring = (y: number, size: number, sy: number, color: THREE.Color) => solid.push({ x, y, z, sx: size, sy, sz: size, color });
      ring(0.15, w + 0.4, 0.3, dark);
      for (let y = 1.2; y < height - 0.5; y += 1.2) ring(y, w + 0.06, 0.08, grey);
      ring(height + 0.04, w * 1.75, 0.08, dark);
      ring(height + 1.06, w * 1.7, 0.12, white);
      solid.push({ x, y: height + 1.12 + 0.6, z, sx: 0.05, sy: 1.2, sz: 0.05, color: grey });
      lights.push({ x, y: height + 1.12 + 1.25, z, sx: 0.12, sy: 0.12, sz: 0.12, color: c('#ff3b30') });
    }
    // 招牌「IINI 機場」：掛在下車處雨遮上方、兩半航廈中間，面向城市
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const g = canvas.getContext('2d');
    if (g) {
      g.fillStyle = '#1f3b57';
      g.fillRect(0, 0, 512, 96);
      g.fillStyle = '#ffffff';
      g.font = 'bold 60px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('IINI 機場', 256, 50);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.75), new THREE.MeshBasicMaterial({ map: tex }));
      const at = ap.world(ap.u0 + 2.96, 0);
      sign.position.set(at.x, 1.7, at.z);
      sign.rotation.y = Math.atan2(o.x - ap.world(ap.u0 + 1, 0).x, o.z - ap.world(ap.u0 + 1, 0).z); // 面向城市（−u）
      sign.userData.disposeMap = true;
      this.city.add(markAirport(sign));
    }
    markAirport(this.addDecor(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), solid, true));
    const lightMat = new THREE.MeshBasicMaterial();
    this.litColor(lightMat, '#d9d9d2', '#fff6d6', lampOn);
    markAirport(this.addDecor(new THREE.BoxGeometry(1, 1, 1), lightMat, lights));
  }

  // 山寺園區的山（S125 起含四周緩坡）：照 hillGrid 的格線取 hillY（坡頂、外框落在格線上，跟物理一致）；
  // 顏色從坡腳那點的郊區草地色漸變到山的顏色，整個三角形都在地面上的不畫（露出底下的草地）
  private hillMesh(h: Hill, top: THREE.Color, grassAt: (x: number, z: number) => THREE.Color) {
    const { us, ss, world } = hillGrid(h);
    const pos: number[] = [];
    const col: number[] = [];
    const ys: number[] = [];
    for (const sv of ss)
      for (const uv of us) {
        const p = world(uv, sv);
        const y = hillY(h, p);
        const c = grassAt(p.x, p.z).lerp(top, THREE.MathUtils.smoothstep(y, 0, 1.2));
        pos.push(p.x, y, p.z);
        col.push(c.r, c.g, c.b);
        ys.push(y);
      }
    const n = us.length;
    const index: number[] = [];
    for (let j = 0; j + 1 < ss.length; j++)
      for (let i = 0; i + 1 < n; i++) {
        const a = j * n + i;
        const quad = [a, a + 1, a + n, a + n + 1];
        if (quad.every((k) => ys[k]! < 0.005)) continue;
        index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    return m;
  }

  private addStreets(layout: CityLayout) {
    const st = this.palette.street;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });

    // 人行道：街區最外圈一條淺灰的緣，比街區略高
    const curbs: Decor[] = [];
    for (const d of layout.districts) {
      const y = PLATE_TOP + 0.01; // 比街區高約 4 公分
      const cx = d.x + d.width / 2;
      const cz = d.z + d.depth / 2;
      curbs.push(
        { x: cx, y, z: d.z + CURB_WIDTH / 2, sx: d.width, sy: 0.02, sz: CURB_WIDTH },
        { x: cx, y, z: d.z + d.depth - CURB_WIDTH / 2, sx: d.width, sy: 0.02, sz: CURB_WIDTH },
        { x: d.x + CURB_WIDTH / 2, y, z: cz, sx: CURB_WIDTH, sy: 0.02, sz: d.depth },
        { x: d.x + d.width - CURB_WIDTH / 2, y, z: cz, sx: CURB_WIDTH, sy: 0.02, sz: d.depth }
      );
    }
    this.addDecor(box, lambert(st.curb), curbs);

    // 坑道裡（S35 地下道）不放零件、不畫標線：會浮在地面高度
    const trenches = underpassesFor(layout).flatMap(trenchBoxes);
    // 街道零件（S44）：整條路面（含車道線、斑馬線、路緣）用 Kenney 的零件拼，放大成路寬
    const kit = this.roadKit;
    if (kit) {
      const byKind = new Map<TileKind, Decor[]>();
      for (const t of roadTiles(layout, trenches)) {
        const arr = byKind.get(t.kind) ?? [];
        byKind.set(t.kind, arr);
        arr.push({ x: t.x, y: TILE_Y, z: t.z, sx: t.len, sy: 1, sz: ROAD, ry: t.ry });
      }
      for (const [kind, items] of byKind) this.addKit(kit[kind], items, false);
    }
    // 還沒載好：路面標線，每段路中間一條虛線，兩端（路口外）各一道斑馬線
    const marks: Decor[] = [];
    for (const r of kit ? [] : layout.roads) {
      const ew = r.z1 === r.z2;
      const len = ew ? r.x2 - r.x1 : r.z2 - r.z1;
      // 沿路方向的位置 t（0 是起點路口中心）→ 世界座標；across 是橫跨路面的偏移
      const at = (t: number, across = 0) => (ew ? { x: r.x1 + t, z: r.z1 + across } : { x: r.x1 + across, z: r.z1 + t });
      const along = (l: number, w: number) => (ew ? { sx: l, sz: w } : { sx: w, sz: l });
      const zebraDepth = 0.7;
      const start = ROADSIDE + zebraDepth + 0.4; // 路口、斑馬線之後才開始畫虛線
      const free = len - start * 2;
      if (free < DASH) continue; // 太短的路段（兩個路口幾乎貼著）不畫標線也不放路燈
      const n = Math.floor((free + DASH_GAP) / (DASH + DASH_GAP));
      const used = n * DASH + (n - 1) * DASH_GAP;
      for (let i = 0; i < n; i++) {
        const t = start + (free - used) / 2 + i * (DASH + DASH_GAP) + DASH / 2;
        marks.push({ ...at(t), y: MARK_Y, sy: MARK_H, ...along(DASH, 0.12) });
      }
      for (const t of [ROADSIDE + zebraDepth / 2, len - ROADSIDE - zebraDepth / 2]) {
        for (let k = 0; k < ZEBRA_STRIPES; k++) {
          const across = -ROAD / 2 + (ROAD / ZEBRA_STRIPES) * (k + 0.5);
          marks.push({ ...at(t, across), y: MARK_Y, sy: MARK_H, ...along(zebraDepth, (ROAD / ZEBRA_STRIPES) * 0.55) });
        }
      }
    }
    this.addDecor(box, lambert(st.marking), marks.filter((m) => !trenches.some((b) => m.x > b.minX - 0.4 && m.x < b.maxX + 0.4 && m.z > b.minZ - 0.4 && m.z < b.maxZ + 0.4)));
    const lamps = lampPosts(layout);

    // 路燈：燈桿、往路面伸出去的橫桿、燈頭（不受光照，夜晚看起來亮著），夜晚再加一圈地上的光暈
    // S44-3：有零件時桿子與燈臂用 Kenney 的彎頭路燈（燈臂原本朝 −z，轉到 (dx, dz)），燈頭照舊貼在燈臂末端下面
    const reach = kit ? 0.5 : 0.45;
    const poleH = 2;
    const poles: Decor[] = kit ? [] : lamps.flatMap((l) => [
      { x: l.x, y: poleH / 2, z: l.z, sx: 0.07, sy: poleH, sz: 0.07 },
      { x: l.x + (l.dx * reach) / 2, y: poleH, z: l.z + (l.dz * reach) / 2, sx: l.dx ? reach : 0.05, sy: 0.05, sz: l.dz ? reach : 0.05 }
    ]);
    if (kit) this.addKit(kit.lamp, lamps.map((l) => ({ x: l.x, y: 0, z: l.z, sx: LAMP_SCALE, sy: LAMP_SCALE, sz: LAMP_SCALE, ry: Math.atan2(-l.dx, -l.dz) })));
    // 施工路障（S44-4，使用者要求）：施工中的建築門口旁邊擺一座混凝土護欄（貼著牆、平行）和兩個三角錐，不擋門口；只是裝飾、不擋人
    if (kit) {
      const barriers: Decor[] = [];
      const cones: Decor[] = [];
      for (const b of layout.buildings) {
        if (b.stage !== 'construction') continue;
        const { at, out } = door(b, layout);
        const side = { x: -out.z, z: out.x }; // 沿牆的方向
        const ry = Math.atan2(out.x, out.z); // 護欄長邊（模型 z）沿牆
        const k = PROP_SCALE;
        barriers.push({ x: at.x + out.x * 0.35 - side.x * 0.75, y: PLATE_TOP, z: at.z + out.z * 0.35 - side.z * 0.75, sx: k, sy: k, sz: k, ry: ry + Math.PI / 2 });
        for (const d of [0.4, 1.1]) cones.push({ x: at.x + out.x * 0.35 + side.x * d, y: PLATE_TOP, z: at.z + out.z * 0.35 + side.z * d, sx: k, sy: k, sz: k });
      }
      this.addKit(kit.barrier, barriers);
      this.addKit(kit.cone, cones);
    }
    const headY = kit ? 0.575 * LAMP_SCALE - 0.03 : poleH - 0.04;
    const bulb = new THREE.MeshBasicMaterial({ color: st.lamp });
    if (PLAY) this.litColor(bulb, DAY.street.lamp, NIGHT.street.lamp, lampOn); // 遊戲時間：燈泡隨夜色漸亮（俯瞰的兩態不用）
    this.addDecor(box, bulb, lamps.map((l) => (
      { x: l.x + l.dx * reach, y: headY, z: l.z + l.dz * reach, sx: kit ? 0.18 : 0.3, sy: 0.04, sz: kit ? 0.18 : 0.3 }
    )));
    if (st.glow > 0 || PLAY) {
      const glow = new THREE.MeshBasicMaterial({
        color: st.lamp, map: this.glowMap, transparent: true, opacity: st.glow, depthWrite: false, blending: THREE.AdditiveBlending
      });
      if (PLAY) {
        // 遊戲時間：光暈隨夜色漸亮（白天烤的 palette 沒有光暈，所以遊玩模式一律先建、白天不透明度是 0）
        const apply = (n: number) => { glow.opacity = NIGHT.street.glow * lampOn(n); };
        this.nightFx.push(apply);
        apply(this.nightShown);
      }
      const disc = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
      this.addDecor(disc, glow, lamps.map((l) => ({ x: l.x + l.dx * reach, y: 0.03, z: l.z + l.dz * reach, sx: 1.1, sz: 1.1 })));
    }

    // 路燈與紅綠燈的桿子同一個材質，一起畫
    poles.push(...this.addSignals(layout.signals, box, kit?.signal));
    this.addDecor(box, lambert(st.pole), poles, true);
  }

  // 紅綠燈（位置由 layout 選好）：燈頭兩面都有燈。這裡只畫燈，桿子與燈箱回傳給 addStreets 跟路燈桿一起畫
  // S44-3：有零件時桿子與燈箱用 Kenney 的紅綠燈模型（燈面原本朝 −x，轉到朝 +x 或 +z），燈照舊是自己的、從燈箱前後兩面凸出來（背面也看得到燈號）
  private addSignals(posts: SignalPost[], box: THREE.BoxGeometry, model?: KitMesh[]): Decor[] {
    if (!posts.length) return [];
    if (model) {
      const ry = (p: SignalPost) => (p.axis === 'ew' ? Math.PI : Math.PI / 2); // 把 −x 的燈面轉到 +x（東西向）或 +z（南北向）
      this.addKit(model, posts.map((p) => ({ x: p.x, y: 0, z: p.z, sx: SIGNAL_SCALE, sy: SIGNAL_SCALE, sz: SIGNAL_SCALE, ry: ry(p) })));
      const lights: { axis: 'ew' | 'ns'; color: SignalColor }[] = [];
      const heads: Decor[] = [];
      const h = SIGNAL_HEAD;
      for (const p of posts) {
        const r = ry(p);
        // 燈箱中心在模型的 (h.x, h.y, 0)：照 rotateY 轉過去
        const cx = p.x + h.x * SIGNAL_SCALE * Math.cos(r);
        const cz = p.z - h.x * SIGNAL_SCALE * Math.sin(r);
        (['red', 'yellow', 'green'] as const).forEach((color, i) => {
          lights.push({ axis: p.axis, color });
          heads.push({ x: cx, y: (h.y + (1 - i) * h.step) * SIGNAL_SCALE, z: cz, sx: h.depth * SIGNAL_SCALE + 0.02, sy: 0.06, sz: 0.06, ry: r, color: new THREE.Color(SIGNAL_OFF) });
        });
      }
      const mesh = this.addDecor(box, new THREE.MeshBasicMaterial(), heads)!;
      this.signals = { mesh, lights };
      this.signalPhase = '';
      this.updateSignals();
      return [];
    }
    // 照真實比例：桿高約 3 公尺、燈箱約 1.1 公尺、一顆燈約 26 公分
    const poleH = 0.8;
    const headH = 0.3;

    // 燈：沿著它管的方向凸出燈頭兩面
    const lights: { axis: 'ew' | 'ns'; color: SignalColor }[] = [];
    const items: Decor[] = [];
    for (const p of posts) {
      (['red', 'yellow', 'green'] as const).forEach((color, i) => {
        lights.push({ axis: p.axis, color });
        const along = p.axis === 'ew' ? { sx: 0.14, sz: 0.07 } : { sx: 0.07, sz: 0.14 };
        items.push({ x: p.x, y: poleH + headH - 0.055 - i * 0.095, z: p.z, sy: 0.07, ...along, color: new THREE.Color(SIGNAL_OFF) });
      });
    }
    const mesh = this.addDecor(box, new THREE.MeshBasicMaterial(), items)!;
    this.signals = { mesh, lights };
    this.signalPhase = '';
    this.updateSignals();
    return posts.flatMap((p) => [
      { x: p.x, y: poleH / 2, z: p.z, sx: 0.05, sy: poleH, sz: 0.05 },
      { x: p.x, y: poleH + headH / 2, z: p.z, sx: 0.11, sy: headH, sz: 0.11 }
    ]);
  }

  // 依時間（秒，跟車流同一個時鐘）決定每個方向亮哪一顆，兩個方向的燈號有變才重新上色
  private updateSignals(t = Date.now() / 1000) {
    if (!this.signals) return;
    const phase = `${signalColor('ew', t)}|${signalColor('ns', t)}`;
    if (phase === this.signalPhase) return;
    this.signalPhase = phase;
    const { mesh, lights } = this.signals;
    const c = new THREE.Color();
    lights.forEach((l, i) => mesh.setColorAt(i, c.set(signalColor(l.axis, t) === l.color ? SIGNAL_ON[l.color] : SIGNAL_OFF)));
    mesh.instanceColor!.needsUpdate = true;
  }

  // 一組 InstancedMesh 加進城市；sx/sy/sz 是三個軸的縮放（沒給是 1）。
  // 街道家具直接用它（不能點、不參與篩選）；建築走 addLayer，會另外記進 layers
  private addDecor(geo: THREE.BufferGeometry, mat: THREE.Material, items: Decor[], castShadow = false) {
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    items.forEach((it, i) => {
      q.setFromEuler(e.set(it.rx ?? 0, it.ry ?? 0, 0, 'YXZ'));
      m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1));
      mesh.setMatrixAt(i, m);
      if (it.color) mesh.setColorAt(i, it.color);
    });
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.city.add(mesh);
    return mesh;
  }

  // 模型的每個網格各一組 InstancedMesh（材質照模型自己的貼圖與顏色）
  private addKit(meshes: KitMesh[], items: Decor[], castShadow = true) {
    for (const km of meshes) this.addDecor(km.geo.clone(), new THREE.MeshLambertMaterial({ map: km.map, color: km.color }), items, castShadow);
  }

  private addBuildings(list: Building[], districts: District[]) {
    const solid: [Building, number][] = [];
    const ghost: [Building, number][] = [];
    for (const b of list) {
      for (let f = 0; f < b.floors; f++) (f < b.builtFloors ? solid : ghost).push([b, f]);
    }
    // 樓層與地基的幾何是單位寬，每棟依占地（點數）縮放
    const floorGeo = new THREE.BoxGeometry(1, FLOOR_HEIGHT - FLOOR_GAP, 1);
    const floorY = (f: number) => PLATE_TOP + f * FLOOR_HEIGHT + (FLOOR_HEIGHT - FLOOR_GAP) / 2;

    // 蓋好的樓層：整棟模型（點綴色是類型色）；模型還沒載入就畫實心方塊
    if (this.models) this.addModels(this.models, list, districts);
    else {
      this.addLayer(
        floorGeo,
        new THREE.MeshLambertMaterial(),
        solid.map(([b, f]) => ({ b, x: b.x, y: floorY(f), z: b.z, w: b.size, color: typeColor(b.type) })),
        { pickable: true, shadow: true }
      );
    }

    // 藍圖樓層（招牌）：還沒 Done 的建築整棟（樓層數＝點數，S178）畫成半透明＋藍圖線
    const ghostItems = ghost.map(([b, f]) => ({ b, x: b.x, y: floorY(f), z: b.z, w: b.size }));
    const gp = this.palette.ghost;
    this.addLayer(
      floorGeo,
      new THREE.MeshBasicMaterial({ transparent: true, opacity: gp.opacity, depthWrite: false }),
      ghostItems.map((g) => ({ ...g, color: typeColor(g.b.type).lerp(new THREE.Color(gp.tint), gp.mix) })),
      { pickable: true, ghost: true }
    );
    this.addLayer(
      floorGeo,
      new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: gp.wireOpacity }),
      ghostItems.map((g) => ({ ...g, color: new THREE.Color(gp.wire) })),
      {}
    );

    // 空地（To Do）：分區色的地基
    const pads = list.filter((b) => b.stage === 'lot');
    this.addLayer(
      new THREE.BoxGeometry(1, 0.12, 1),
      new THREE.MeshLambertMaterial(),
      pads.map((b) => ({ b, x: b.x, y: PLATE_TOP + 0.06, z: b.z, w: b.size + LOT_PAD, color: lotColor(b.type) })),
      { pickable: true }
    );

    // 鷹架（IDEA）：四個角的立柱，跟空地分得出來
    const poles: { b: Building; x: number; y: number; z: number; h: number }[] = [];
    for (const b of list.filter((x) => x.stage === 'scaffold')) {
      const off = b.size / 2 + 0.12;
      const h = b.floors * FLOOR_HEIGHT + 0.3;
      for (const [dx, dz] of [[-off, -off], [off, -off], [-off, off], [off, off]] as const) {
        poles.push({ b, x: b.x + dx, y: PLATE_TOP + h / 2, z: b.z + dz, h });
      }
    }
    this.addLayer(
      new THREE.BoxGeometry(0.1, 1, 0.1),
      new THREE.MeshLambertMaterial(),
      poles.map((p) => ({ ...p, color: new THREE.Color(SCAFFOLD) })),
      { shadow: true }
    );

    // 起重機（施工中）與驗收旗（IN REVIEW）：棟數少，一棟一組；模型高度剛好是蓋好層數 × 層高，站在最上面
    for (const b of list) {
      const top = PLATE_TOP + b.floors * FLOOR_HEIGHT;
      if (b.stage === 'construction') this.addProp(this.crane(b.size), b, top);
      if (b.stage === 'review') this.addProp(this.flag(), b, top);
    }
  }

  // 街景裝飾：是環境不是單，用 addDecor 畫、不進 layers（點不到、篩選不變淡、行走不擋路）
  private addTrees(kit: DecorKit, layout: CityLayout) {
    const byKind = new Map<DecorKind, Decor[]>();
    for (const s of decorSpots(layout)) {
      const scale = DECOR_MODELS[s.kind].scale;
      const arr = byKind.get(s.kind) ?? [];
      arr.push({ x: s.x, y: PLATE_TOP, z: s.z, ry: s.rotY, sx: scale, sy: scale, sz: scale });
      byKind.set(s.kind, arr);
    }
    // 季節（S85）：樹葉、灌木的頂點色換成這一季的顏色；秋天分三種（橘、紅、黃），每棵依位置挑一種
    const variants = this.bakedSeason && dominantSeason(this.bakedSeason) === 'autumn' ? 3 : 1;
    for (const [kind, items] of byKind) {
      for (const km of kit[kind]) {
        const mat = (vertexColors: boolean) => new THREE.MeshLambertMaterial({ map: km.map, color: km.color, vertexColors });
        const season = this.bakedSeason ? dominantSeason(this.bakedSeason) : '';
        const first = this.bakedSeason ? seasonalGeometryCached(km, `${season}:0`, (hex) => this.tone(hex, 'leaf', 0)) : null;
        if (!first) {
          this.addDecor(km.geo.clone(), mat(false), items, true); // 沒有季節、或這塊沒有綠色（樹幹、花盆）
          continue;
        }
        for (let v = 0; v < variants; v++) {
          const geo = v === 0 ? first : seasonalGeometryCached(km, `${season}:${v}`, (hex) => this.tone(hex, 'leaf', v))!;
          const mine = variants === 1 ? items : items.filter((it) => Math.abs(Math.floor(it.x * 7 + it.z * 13)) % variants === v);
          if (!this.addDecor(geo, mat(true), mine, true)) geo.dispose();
        }
      }
    }
  }

  // 每款車一組 InstancedMesh（模型的每個 mesh 一個），位置每格由 placeCars 更新；跟街道家具一樣不進 layers：點不到、篩選不變淡、不擋人
  private addCars(kit: Record<string, KitMesh[]>, layout: CityLayout) {
    const roads = JSON.stringify(layout.roads);
    if (this.traffic?.roads !== roads) {
      // 路網變了重建車流：離開車流的車（停著的、正在開的）帶過去，free 的車不看車道
      const kept = this.traffic?.state.cars.filter((c) => c.free) ?? [];
      this.traffic = { roads, state: createTraffic(layout, 1, CAR_MODELS.length, this.traffic?.state.nextId) };
      // 城裡固定 PATROLS 台警車（使用者決定，比較不吃效能）：多的換成別的車款（照順序，各分頁算出來一樣）
      let police = 0;
      for (const c of this.traffic.state.cars) if (c.variant === POLICE_VARIANT && ++police > PATROLS) c.variant = CIVIL_VARIANTS[police % CIVIL_VARIANTS.length]!;
      this.traffic.state.cars.push(...kept);
      // 摩托車停車點（S43）：新車流一開始每個點都停一台（大家照同一份佈局各自停，之後跟著主機）
      // 之後路網再變（停車點跟著變）就交給 refillBikes 照計時與上限補，不然每變一次就多一批（審查抓到）
      const first = !this.bikes;
      // 越野賽道入口的停車場（S88）也是摩托車停車點：一開始各停一台，被騎走照樣補
      this.bikes = { spots: [...bikeSpots(layout), ...this.suburbBikeSpots(this.suburbs)], empty: [] };
      if (first) for (const spot of this.bikes.spots) this.parkBike(spot);
    }
    const cars = this.traffic.state.cars;
    VEHICLES.forEach((name, v) => {
      const meshes = kit[name];
      if (!meshes) return;
      const mine = cars.filter((c) => c.variant === v);
      if (!mine.length) return;
      const lift = carLift(meshes);
      // 先給白色：第一次畫之後才建 instance 顏色的話，材質已照沒有 instance 顏色編譯（轟爆燒黑要用）
      const placeholders = mine.map(() => ({ x: 0, y: 0, z: 0, color: WHITE }));
      const group = meshes.map((km) => {
        const mesh = this.addDecor(km.geo.clone(), new THREE.MeshLambertMaterial({ map: km.map, color: km.color, vertexColors: !!km.geo.getAttribute('color') }), placeholders, true)!;
        // 車會動：InstancedMesh 的包圍球只在第一次算，不關掉視錐剔除的話開出原本範圍就看不見
        mesh.frustumCulled = false;
        return mesh;
      });
      this.carGroups.push({ meshes: group, cars: mine, lift });
    });
    this.placeCars();
  }

  // 車流要讓的：停著的車（停在車道上就一直塞，使用者決定）、行走中的人或正在開的車
  private obstacles(): Obstacle[] {
    // 車流都在地面：高架上的人車（S39）不擋
    const list: Obstacle[] = (this.traffic?.state.cars ?? [])
      .filter((c) => c.free && c !== this.driving?.car && !this.onDeck(this.carLevelOf(c), c.free!))
      .map((c) => ({ x: c.free!.x, z: c.free!.z, r: isMotorcycle(c.variant) ? handlingOf(c.variant).body.len : CAR_RADIUS }));
    if (this.mode === 'walk' && !this.flight && !this.onDeck()) {
      const d = this.driving?.state;
      // 死掉的人不擋（S33）
      if (d) list.push({ x: d.x, z: d.z, r: CAR_RADIUS, under: this.driving!.under && (inTrench(this.unders, d) || inUnderNode(this.unders, d)) });
      // 看詳細面板（暫停）時當一般障礙：車一直等，不會被撞（使用者決定）
      else if (this.dead === null && !this.aboard) list.push({ x: this.eye.x, z: this.eye.z, r: PLAYER_RADIUS, person: !this.paused&&this.hopRecoverLeft<=0, under: this.walkUnder });
    }
    for(const r of this.hop?.rides??[])if(r.pose.y<.1)list.push({x:r.pose.x,z:r.pose.z,r:CAR_RADIUS,under:r.pose.y<-.1});
    for (const p of this.peerPoses('walk', 0).filter(p=>!(this.hop?.rides??[]).some(r=>['IN_TRANSIT','ARRIVED'].includes(r.phase)&&Math.hypot(r.pose.x-p.x,r.pose.z-p.z)<1))) {
      const recovering=[...this.peers.values()].some(peer=>peer.state.mode==='walk'&&peer.state.pose==='pillion'&&Math.hypot(peer.shown.x-p.x,peer.shown.z-p.z)<.05);
      list.push({ x:p.x,z:p.z,r:PLAYER_RADIUS,person:!recovering });
    }
    for (const p of this.peers.values()) {
      if (p.state.mode === 'drive' && p.state.pose !== 'die' && !this.onDeck(p.lift, p.shown)) list.push({ x: p.shown.x, z: p.shown.z, r: CAR_RADIUS, under: p.lift < -0.05 && inUnderNode(this.unders, p.shown) || inTrench(this.unders, p.shown) });
    }
    // 停在路上的直升機（S35）：車流在前面停下來
    const hs = this.heli?.parked && this.heli.state;
    if (hs && hs.y - this.groundAt(hs) < 0.1) list.push({ x: hs.x, z: hs.z, r: HELI_HALF_LEN });
    return list;
  }

  private redrawCars() {
    if (!this.carKit || !this.layout) return;
    for (const g of this.carGroups) {
      for (const mesh of g.meshes) {
        this.city.remove(mesh);
        mesh.dispose();
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
    }
    this.carGroups = [];
    this.addCars(this.carKit, this.layout);
  }

  private placeCars() {
    if (!this.traffic) return;
    const tr = this.traffic.state;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const scale = new THREE.Vector3(CAR_SCALE, CAR_SCALE, CAR_SCALE);
    // 爆胎的那個角往下沉（模型的 +x 是車的左邊、+z 是車頭）
    const bit = (f: number, b: number) => (f & b ? 1 : 0);
    // 看不到的車不寫進 instance（count 縮小就不畫）：車的 InstancedMesh 關掉了視錐剔除（車會動），原本全城每台車每格都畫，
    // 在屋裡、背對馬路時也是（住家裡窗外的三角形大半是車）。用上一格的鏡頭、多留 CAR_CULL_PAD，轉頭時邊緣才不會閃；走路時霧外的也不畫
    const cull = !this.pixelOn;
    if (cull) this.carFrustum.setFromProjectionMatrix(this.carProj.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    const fog = this.scene.fog;
    const far = this.mode === 'walk' && fog instanceof THREE.Fog ? fog.far + CAR_CULL_PAD : Infinity;
    const cam = this.camera.position;
    const sphere = this.cullSphere;
    for (const { meshes, cars, lift } of this.carGroups) {
      let i = 0;
      cars.forEach((c) => {
        const p = carPose(tr, c);
        if (cull) {
          sphere.center.set(p.x, 0, p.z); // 高度不準沒關係：路面在 −0.9（地下道）～2.6（橫貫線），都在半徑 CAR_CULL_PAD 內
          sphere.radius = CAR_CULL_PAD;
          if (Math.hypot(p.x - cam.x, p.z - cam.z) > far || !this.carFrustum.intersectsSphere(sphere)) return;
        }
        // 四個角各沉 FLAT_SINK：中心沉平均值，前後、左右的高低差換成角度（軸距 2 × REAR_AXLE、輪距 2 × REAR_TRACK）
        const f = c.flats ?? 0;
        const [fl, fr, rl, rr] = [bit(f, 1), bit(f, 2), bit(f, 4), bit(f, 8)].map((b) => b * FLAT_SINK) as [number, number, number, number];
        // 路面高度與坡度（S35 高架匝道）：前後各取一點算車頭抬多少
        const fx = Math.sin(p.heading) * REAR_AXLE;
        const fz = Math.cos(p.heading) * REAR_AXLE;
        const under = this.carIsUnder(c, p);
        // 高架上下兩層（S39）：自己開的照自己腳下，停著的照停在哪一層（車流的車一直在地面）
        const level = c === this.driving?.car ? this.feet() : (c.level ?? 0);
        // 自己開的車在郊區可以離開路面（S50）：照車自己的高度畫，在空中時車頭照垂直速度微微抬起或往下栽
        const air = c === this.driving?.car ? this.driving.air : undefined;
        const ground = air ? air.y : this.roadY(p, under, level);
        const climb = air?.air ? Math.atan2(air.vy, Math.max(1, Math.abs(this.driving!.state.speed))) * 0.6 : Math.atan2(this.roadY({ x: p.x + fx, z: p.z + fz }, under, level) - this.roadY({ x: p.x - fx, z: p.z - fz }, under, level), 2 * REAR_AXLE);
        // 摩托車（S43）：騎著的照轉彎傾斜，停著的用側柱斜一點（不照爆胎沉，兩個輪子沒有左右）
        const tilt = !isMotorcycle(c.variant) ? (fr + rr - fl - rl) / 2 / (2 * REAR_TRACK) : c === this.driving?.car ? this.driving.lean : c.burnt || isChair(c.variant) ? 0 : this.fallen.has(c) ? FALLEN_LEAN : PARKED_LEAN;
        euler.set((fl + fr - rl - rr) / 2 / (2 * REAR_AXLE) - climb, p.heading, tilt);
        m.compose(pos.set(p.x, lift + ground - (fl + fr + rl + rr) / 4, p.z), q.setFromEuler(euler), scale);
        for (const mesh of meshes) {
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(i, c.burnt ? BURNT : WHITE);
        }
        i++;
      });
      for (const mesh of meshes) {
        mesh.count = i;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  // 每個「模型 × 類型」一組 InstancedMesh：類型不同用不同的色票（點綴色換好的），instance 色白色（篩選往天空色混）
  private addModels(set: ModelSet, list: Building[], districts: District[]) {
    const byKey = new Map(districts.map((d) => [d.key, d]));
    // 同一款模型一組（S35 前還要再分類型，因為類型色換在色票上）；屋頂顏色逐棟給（roofColor）
    const groups = new Map<string, ({ b: Building } & Omit<Decor, 'color'>)[]>();
    const rebuilt = new Map<Building, Offset[]>(); // 重蓋過的：每層離地基中心的位置
    for (const b of list) {
      const d = byKey.get(b.districtKey);
      const door = d ? doorSide(b, d) : 's';
      const p = pickModel(b, door);
      if (!p) continue;
      // 擺盪重蓋過的（S189）、正在重蓋的另外畫
      const rb = this.activeRebuild(b);
      if (rb) {
        this.addRebuilt(set, b, p, door, rb);
        rebuilt.set(b, rb);
        continue;
      }
      for (const [model, dy] of modelParts(p)) {
        const items = groups.get(model) ?? [];
        items.push({ b, x: b.x, y: PLATE_TOP + dy * p.sy, z: b.z, ry: p.rotY, sx: p.sx, sy: p.sy, sz: p.sz });
        groups.set(model, items);
      }
    }
    const white = new THREE.Color('#ffffff');
    for (const [model, items] of groups) {
      const kit = MODELS[model.split('#')[0]!]!.kit;
      const map = set.accents[kit];
      // 依位置切區塊（2026-11-24 效能）：同一款模型全城一組的話，只要一棟在畫面裡整組都畫（402 棟的城走路時建築佔七八成三角形）；
      // 每塊各一組，視錐剔除、霧外不畫才能整塊略過。點選、篩選、倒塌都照每組自己的 instance，分組不影響
      const chunks = new Map<number, typeof items>();
      for (const it of items) {
        const k = Math.floor(it.x / MODEL_CHUNK) * 1000 + Math.floor(it.z / MODEL_CHUNK);
        (chunks.get(k) ?? chunks.set(k, []).get(k)!).push(it);
      }
      const mats = set.meshes[model]!.map((km) => new THREE.MeshLambertMaterial({ map, color: km.color })); // 同一款各塊共用材質（同一個著色器程式）
      for (const part of chunks.values()) {
        const accent = { cells: ACCENT_CELLS[kit], flipY: map.flipY, colors: part.map((it) => this.roofColor(it.b)) };
        set.meshes[model]!.forEach((km, i) => {
          this.addLayer(km.geo.clone(), mats[i]!, part.map((it) => ({ ...it, color: white })), {
            pickable: true,
            dimInShader: true,
            accent
          });
        });
      }
    }

    // 影子由看不見的方塊代投（一棟一個、高到蓋好的樓層）：模型三角形多，再畫一輪影子太貴；重蓋過的每層一個、跟著錯開
    const built = list.filter((b) => b.builtFloors > 0 && !rebuilt.has(b));
    // 走 addLayer（不能點）而不是 addDecor：倒塌（S63）照 layers 壓扁，影子才跟著倒
    this.addLayer(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      built.map((b) => {
        const h = b.builtFloors * FLOOR_HEIGHT;
        return { b, x: b.x, y: PLATE_TOP + h / 2, z: b.z, sx: b.size, sy: h, sz: b.size, color: white };
      }).concat([...rebuilt].flatMap(([b, cum]) => cum.map(([cx, cz], f) => ({
        b, x: b.x + cx * b.size, y: PLATE_TOP + (f + 0.5) * FLOOR_HEIGHT, z: b.z + cz * b.size, sx: b.size, sy: FLOOR_HEIGHT, sz: b.size, color: white
      })))),
      { shadow: true }
    );
  }

  /**
   * 擺盪重蓋（S189）：CityView 給伺服器的全部紀錄。這座城裡用得上的（Done、層數對得上）變了才用同一份佈局重建。
   */
  setRebuilds(map: Map<string, Rebuild>) {
    const sig = (m: Map<string, Rebuild>) => (this.layout?.buildings ?? []).map((b) => { const r = m.get(b.key); return r && this.usable(b, r) ? `${b.key}:${r.builder}:${r.offsets.join(';')}` : ''; }).join('|');
    const before = sig(this.rebuilds);
    this.rebuilds = map;
    // 剛蓋完（遊戲結束、那棟還藏著）：跟新紀錄一起重建一次
    const unhide = this.rebuildHide.size > 0 && !this.rebuildPlay;
    if (unhide) this.rebuildHide.clear();
    if (this.layout && (unhide || sig(map) !== before)) this.setLayout(this.layout, false);
  }

  private usable = (b: Building, r: Rebuild) => b.stage === 'done' && b.floors >= MIN_FLOORS && r.offsets.length === b.floors; // 五層以下的舊紀錄照原本的畫

  /**
   * 擺盪重蓋（S189）：準心對到 Done 的大樓按 K。那棟藏起來、鏡頭拉到門那面斜前方，一層一層吊著擺、空白鍵或左鍵放下；
   * 只在 3D 走路、沒在載具、沒變身時；模型還沒載好不行。
   */
  private startRebuild(): boolean {
    const b = this.hovered && this.layout?.buildings.find((x) => x.key === this.hovered);
    if (!b || b.stage !== 'done' || b.floors < MIN_FLOORS || !this.models || !this.layout || this.pixelOn || this.driving || this.inVehicle || this.aboard || this.tower || this.kaiju || this.odm || this.seaPilot || this.seaCombat?.active || this.boating || this.interior || this.inOfficeRoom || this.cookCam.on || !this.canFight()) return false;
    const d = this.layout.districts.find((x) => x.key === b.districtKey);
    const door = d ? doorSide(b, d) : 's';
    const p = pickModel(b, door);
    if (!p) return false;
    const root = new THREE.Group();
    const floors = Array.from({ length: b.floors }, () => new THREE.Group());
    // shortcut：遊戲中的樓層屋頂是白的（負責人顏色要 instance 屬性），蓋完照城裡的畫法才上色
    // 每層的幾何移到自己的底面當原點：翻下去時以那層底面為軸，不是以地面為軸甩出去
    const slices = this.floorSlices(this.models, p, b.floors);
    const cores = floorCores(slices, b.floors);
    for (const { f, geo, mat } of slices) floors[f]!.add(new THREE.Mesh(geo.translate(0, -f * FLOOR_HEIGHT, 0), mat));
    const coreMat = new THREE.MeshLambertMaterial({ color: CORE_COLOR });
    cores.forEach((c, f) => c && slabYs(f, cores).forEach((y) => floors[f]!.add(new THREE.Mesh(new THREE.BoxGeometry(c.w, SLAB, c.d).translate(c.x, y - f * FLOOR_HEIGHT, c.z), coreMat))));
    for (const g of floors) {
      g.visible = false;
      root.add(g);
    }
    const hook = makeHook(8);
    root.add(hook);
    this.scene.add(root);
    this.stopAiming();
    this.keys.clear();
    this.look.unlock();
    // 那棟與周圍 REBUILD_CLEAR 內的建築（含藍圖樓層、起重機）都先不畫，蓋完或放棄再畫回來
    for (const o of this.layout.buildings) if (Math.hypot(o.x - b.x, o.z - b.z) <= REBUILD_CLEAR) this.rebuildHide.add(o.key);
    this.setLayout(this.layout, false);
    // 鏡頭近距離平視、從門的正面看（2026-11-25 使用者：應該從門的正面玩）：被擋才依序試斜前方、兩側、背面，射線打 city 群組沒擋到的那個方向（高架、樹還在）；擺盪方向是鏡頭的右手邊
    const dir = DOOR_DIR[door];
    const dist = REBUILD_CAM_DIST;
    const doorYaw = Math.atan2(dir.x, dir.z);
    const mid = new THREE.Vector3(b.x, PLATE_TOP + FLOOR_HEIGHT * 1.5, b.z);
    let yaw = doorYaw;
    for (const turn of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5, 1]) {
      const a = doorYaw + turn * Math.PI;
      const cam = new THREE.Vector3(b.x + Math.sin(a) * dist, mid.y + REBUILD_CAM_UP, b.z + Math.cos(a) * dist);
      this.raycaster.set(mid, cam.clone().sub(mid).normalize());
      this.raycaster.far = cam.distanceTo(mid);
      const hit = this.raycaster.intersectObject(this.city, true).length > 0;
      this.raycaster.far = Infinity;
      if (!hit) { yaw = a; break; }
    }
    const view = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    this.rebuildPlay = { b, g: startGame(b.floors, [-view.z, view.x]), root, floors, hook, cam: new THREE.Vector3(b.x + Math.sin(yaw) * dist, 0, b.z + Math.cos(yaw) * dist), snap: true, back: this.camera.quaternion.clone(), hidden: this.hideCorridor(b, yaw) };
    this.events.rebuild?.({ floor: 0, total: b.floors, flash: null });
    return true;
  }

  // 鏡頭到大樓之間的樹、路燈、花台（街景是整排一個 InstancedMesh，不在 layers）：那幾個 instance 先縮成 0，結束還原。
  // 平的（路面零件、標線）不藏；2026-11-25 原本用近裁切面切，連鏡頭前的地面一起切掉、畫面下面一條天空色
  private hideCorridor(b: Building, yaw: number) {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const len = REBUILD_CAM_DIST + 0.5;
    const hidden: { mesh: THREE.InstancedMesh; i: number; m: THREE.Matrix4 }[] = [];
    const layerMeshes = new Set(this.layers.map((l) => l.mesh));
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const o of this.city.children) {
      if (!(o instanceof THREE.InstancedMesh) || layerMeshes.has(o)) continue;
      o.geometry.computeBoundingBox();
      if (o.geometry.boundingBox!.max.y - o.geometry.boundingBox!.min.y < 0.3) continue;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        const t = (p.x - b.x) * dx + (p.z - b.z) * dz; // 沿鏡頭方向離大樓多遠
        const side = Math.abs((p.x - b.x) * dz - (p.z - b.z) * dx);
        if (t > b.size / 2 && t < len && side < b.size / 2 + 1.2) {
          hidden.push({ mesh: o, i, m: m.clone() });
          o.setMatrixAt(i, zero);
          o.instanceMatrix.needsUpdate = true;
        }
      }
    }
    return hidden;
  }

  private stepRebuild(dt: number) {
    const r = this.rebuildPlay!;
    const { b, g } = r;
    const ev = this.paused ? null : stepGame(g, dt);
    if (ev === 'done') {
      this.events.rebuilt?.(b.key, relative(g.placed));
      this.endRebuild(false);
      return;
    }
    if (ev) this.events.rebuild?.({ floor: g.placed.length, total: g.total, flash: ev === 'placed' ? null : ev });
    const n = g.placed.length;
    r.floors.forEach((grp, f) => {
      grp.visible = f <= n;
      if (f < n) {
        grp.position.set(g.placed[f]![0] * b.size + b.x, PLATE_TOP + f * FLOOR_HEIGHT, g.placed[f]![1] * b.size + b.z);
        grp.rotation.set(0, 0, 0);
      } else if (f === n) {
        grp.position.set(g.at[0] * b.size + b.x, PLATE_TOP + (f + g.lift) * FLOOR_HEIGHT, g.at[1] * b.size + b.z);
        // 翻下去：往錯開那邊倒（照離下面那層的方向）
        const below = g.placed[n - 1] ?? [0, 0];
        const ox = g.at[0] - below[0];
        const oz = g.at[1] - below[1];
        const ol = Math.hypot(ox, oz) || 1;
        grp.rotation.set((oz / ol) * g.tilt, 0, (-ox / ol) * g.tilt);
      }
    });
    // 吊鉤跟著擺盪中的那層，放開後留在原地
    r.hook.visible = g.phase !== 'fall';
    if (g.phase === 'swing') r.hook.position.set(g.at[0] * b.size + b.x, PLATE_TOP + (n + 1 + HANG) * FLOOR_HEIGHT, g.at[1] * b.size + b.z);
    // 鏡頭跟著蓋到的高度往上（剛開始那格直接跳過去）：畫面中間是剛放好那層頂到吊著那層底之間，下面看得到兩層、上面看得到吊著的
    const lookY = PLATE_TOP + (n + 0.8) * FLOOR_HEIGHT;
    r.cam.y = lookY + REBUILD_CAM_UP;
    if (r.snap) this.camera.position.copy(r.cam);
    else this.camera.position.lerp(r.cam, 1 - Math.exp(-4 * dt));
    r.snap = false;
    this.camera.lookAt(b.x, lookY, b.z);
  }

  // 結束重蓋：redraw 是放棄、馬上照原本的畫回來；蓋完（false）那棟先藏著，等 CityView 交回新紀錄（setRebuilds）時一起重建
  private endRebuild(redraw: boolean) {
    const r = this.rebuildPlay;
    if (!r) return;
    this.rebuildPlay = null;
    this.camera.quaternion.copy(r.back); // 回到按 K 之前看的方向（位置由下一格 walk 放回人身上）
    for (const h of r.hidden) if (h.mesh.parent) { h.mesh.setMatrixAt(h.i, h.m); h.mesh.instanceMatrix.needsUpdate = true; } // 城重建過的話是新的 mesh，舊的不用還
    this.scene.remove(r.root);
    const mats = new Set<THREE.Material>();
    r.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) mats.add(m);
    });
    mats.forEach((m) => m.dispose());
    if (redraw) {
      this.rebuildHide.clear();
      if (this.layout) this.setLayout(this.layout, false);
    }
    this.events.rebuild?.(null);
  }

  /** 完美重蓋（S189）：在那棟樓頂放一場煙火（約 8 秒）；CityView 在自己或別人剛蓋完美時呼叫 */
  celebrate(key: string) {
    const b = this.layout?.buildings.find((x) => x.key === key);
    if (!b || this.pixelOn) return;
    const now = performance.now() / 1000;
    const view = new FireworksView();
    this.scene.add(view.points);
    const shells: Shell[] = Array.from({ length: 10 }, (_, i) => ({
      at: now + i * 0.7,
      pattern: PATTERNS[i % PATTERNS.length]!,
      lat: Math.random() * 2 - 1,
      height: Math.random(),
      hue: Math.random(),
      seed: Math.floor(Math.random() * 1e9)
    }));
    // FireworksView 照海上煙火做的：從 y 升空、炸開在 y + 32～55、沿 lat 兩邊 45；這裡從地面升空、兩邊縮到約 7
    const at: FireworksAt = { origin: { x: b.x, z: b.z }, lat: { x: 0.15, z: 0.1 }, y: PLATE_TOP };
    this.celebrations.push({ view, at, shells, until: now + 10 * 0.7 + FIREWORK_LIFE });
  }

  private updateCelebrations() {
    if (!this.celebrations.length) return;
    const now = performance.now() / 1000;
    this.celebrations = this.celebrations.filter((c) => {
      if (now < c.until) {
        c.view.update(c.shells.filter((sh) => now >= sh.at && now < sh.at + FIREWORK_LIFE), now, c.at);
        return true;
      }
      this.scene.remove(c.view.points);
      c.view.dispose();
      return false;
    });
  }

  // 這棟要照重蓋的樣子畫：每層離地基中心的位置；沒有或對不上是 null
  private activeRebuild(b: Building): Offset[] | null {
    const r = this.rebuilds.get(b.key);
    return r && this.usable(b, r) ? cumulative(r.offsets) : null;
  }

  // 一棟的模型照樓層切片（S189）：每個零件換到「棟中心為原點、離街區面高度、世界單位」，再照每層的高度切；回 [層, 幾何, 材質（同零件共用一份）] 給畫的人
  // 切好的幾何在 sliceCache（整頁共用，換城不清：同擺法同層數結果一樣），回傳的是 clone，呼叫的人負責釋放；材質每次新建（同零件共用一份）
  private floorSlices(set: ModelSet, p: ModelPlacement, floors: number): { f: number; geo: THREE.BufferGeometry; mat: THREE.MeshLambertMaterial }[] {
    const id = `${p.model}|${p.extra}|${p.rotY}|${p.sx}|${p.sy}|${p.sz}|${floors}`;
    let parts = this.sliceCache.get(id);
    if (!parts) {
      parts = [];
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.rotY, 0, 'YXZ'));
      for (const [model, dy] of modelParts(p)) {
        const m = new THREE.Matrix4().compose(new THREE.Vector3(0, dy * p.sy, 0), q, new THREE.Vector3(p.sx, p.sy, p.sz));
        for (const km of set.meshes[model]!) {
          const whole = km.geo.clone().applyMatrix4(m);
          whole.computeBoundingBox();
          const { min, max } = whole.boundingBox!;
          for (let f = 0; f < floors; f++) {
            // 最下層、最上層不設邊（屋頂突出物、地面以下的不切掉）；零件碰不到的樓層不切
            const lo = f === 0 ? -Infinity : f * FLOOR_HEIGHT;
            const hi = f === floors - 1 ? Infinity : (f + 1) * FLOOR_HEIGHT;
            if (max.y < lo || min.y > hi) continue;
            const geo = sliceY(whole, lo, hi);
            if (geo.getAttribute('position').count) parts.push({ f, geo, km });
            else geo.dispose();
          }
          whole.dispose();
        }
      }
      this.sliceCache.set(id, parts);
    }
    const map = set.accents[MODELS[p.model]!.kit];
    const mats = new Map<KitMesh, THREE.MeshLambertMaterial>();
    return parts.map(({ f, geo, km }) => ({ f, geo: geo.clone(), mat: mats.get(km) ?? mats.set(km, new THREE.MeshLambertMaterial({ map, color: km.color })).get(km)! }));
  }

  // 重蓋過的大樓（S189）：每層一組、照累積錯開量平移，點選、篩選、倒塌都照 layers；完美度到華麗版加尖塔、探照燈、紅毯、立牌
  private addRebuilt(set: ModelSet, b: Building, p: ModelPlacement, door: Side, cum: Offset[]) {
    const kit = MODELS[p.model]!.kit;
    const map = set.accents[kit];
    const white = new THREE.Color('#ffffff');
    let top = 0;
    const slices = this.floorSlices(set, p, cum.length);
    // 每層上下各一片樓板（最下層的底不用），整棟一個 InstancedMesh
    const walls = floorCores(slices, cum.length);
    const cores = walls.flatMap((c, f) => (c ? slabYs(f, walls).map((y) => ({
      b, x: b.x + cum[f]![0] * b.size + c.x, y: PLATE_TOP + y, z: b.z + cum[f]![1] * b.size + c.z, sx: c.w, sy: SLAB, sz: c.d, color: new THREE.Color(CORE_COLOR)
    })) : []));
    if (cores.length) this.addLayer(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: CORE_COLOR }), cores, { pickable: true });
    for (const { f, geo, mat } of slices) {
      if (f === cum.length - 1) top = Math.max(top, geo.boundingBox!.max.y);
      const [cx, cz] = cum[f]!;
      this.addLayer(geo, mat, [{ b, x: b.x + cx * b.size, y: PLATE_TOP, z: b.z + cz * b.size, color: white }], {
        pickable: true,
        dimInShader: true,
        accent: { cells: ACCENT_CELLS[kit], flipY: map.flipY, colors: [this.roofColor(b)] }
      });
    }
    const r = this.rebuilds.get(b.key)!;
    if (!isGrand(r.offsets)) return;
    const [tx, tz] = cum[cum.length - 1]!;
    const spire = makeSpire(b.size);
    spire.scale.setScalar(Math.min(1, Math.max(0.3, top / 5))); // 尖塔跟著樓高縮：一層的民房上頂一座 2.7 高的塔太誇張
    this.addProp(spire, b, PLATE_TOP + top);
    spire.position.x += tx * b.size;
    spire.position.z += tz * b.size;
    const lights = makeSearchlights();
    lights.obj.traverse((o) => (o.userData.mover = true));
    this.addProp(lights.obj, b, PLATE_TOP + top + 0.3);
    lights.obj.position.x += tx * b.size;
    lights.obj.position.z += tz * b.size;
    lights.obj.traverse((o) => (o.castShadow = false));
    const shine = (night: number) => {
      lights.beams.visible = night > 0.3;
      if (lights.beams.visible) lights.sweep(Date.now() / 1000);
    };
    shine(this.nightness());
    this.nightFx.push(shine);
    // 門口：紅毯與立牌（朝門外）
    const dir = DOOR_DIR[door];
    const ry = Math.atan2(dir.x, dir.z);
    const edge = b.size / 2;
    const carpet = new THREE.Group();
    carpet.add(makeCarpet());
    carpet.rotation.y = ry;
    this.addProp(carpet, b, PLATE_TOP);
    carpet.position.x += dir.x * edge + cum[0]![0] * b.size;
    carpet.position.z += dir.z * edge + cum[0]![1] * b.size;
    const plaque = makePlaque(r.builder);
    plaque.rotation.y = ry;
    this.addProp(plaque, b, PLATE_TOP);
    const side = { x: -dir.z, z: dir.x }; // 紅毯旁邊
    plaque.position.x += dir.x * (edge + 0.5) + side.x * 0.55;
    plaque.position.z += dir.z * (edge + 0.5) + side.z * 0.55;
  }

  private addLayer(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    // w：水平縮放（寬與深），h：垂直縮放；沒給是 1。房子零件直接給三軸縮放 sx/sy/sz 與旋轉 ry
    items: ({ b: Building; color: THREE.Color; w?: number; h?: number } & Omit<Decor, 'color'>)[],
    // dimInShader：有貼圖的材質，篩選改在 shader 裡變淡（見 dimInShader）
    // accent：建築模型的點綴色格逐棟換色（S35 照負責人），colors 跟 items 一一對應
    opts: { pickable?: boolean; ghost?: boolean; shadow?: boolean; dimInShader?: boolean; accent?: { cells: [number, number][]; flipY: boolean; colors: THREE.Color[] } }
  ) {
    let dim: THREE.InstancedBufferAttribute | undefined;
    if (opts.dimInShader && items.length) {
      dim = new THREE.InstancedBufferAttribute(new Float32Array(items.length), 1);
      geo.setAttribute('instanceDim', dim);
      const a = opts.accent;
      if (a) geo.setAttribute('instanceAccent', new THREE.InstancedBufferAttribute(new Float32Array(a.colors.flatMap((c) => [c.r, c.g, c.b])), 3));
      dimInShader(mat as THREE.MeshLambertMaterial, this.dimSky, a && { cells: a.cells, flipY: a.flipY });
    }
    const mesh = this.addDecor(
      geo,
      mat,
      items.map((it) => ({ ...it, sx: it.sx ?? it.w, sy: it.sy ?? it.h, sz: it.sz ?? it.w })),
      !!opts.shadow
    );
    if (!mesh) return;
    this.layers.push({ mesh, owners: items.map((it) => it.b), base: items.map((it) => it.color.clone()), pickable: !!opts.pickable, ghost: !!opts.ghost, dim });
  }

  private addProp(obj: THREE.Object3D, b: Building, top: number) {
    obj.position.set(b.x, top, b.z);
    obj.userData.owner = b.key;
    obj.traverse((o) => (o.castShadow = true));
    this.city.add(obj);
    this.props.push(obj);
  }

  // 立柱立在屋頂角落，跟著占地內縮（占地 2 時在 0.7），小點數的建築起重機才不會懸空
  private crane(size: number) {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: CRANE });
    const c = size / 2 - 0.3;
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), mat);
    mast.position.set(c, 1.1, c);
    const jib = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), mat);
    jib.position.set(c - 0.6, 2.15, c);
    const cable = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), new THREE.MeshBasicMaterial({ color: '#444444' }));
    cable.position.set(c - 1.6, 1.65, c);
    g.add(mast, jib, cable);
    return g;
  }

  private flag() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), new THREE.MeshLambertMaterial({ color: '#f5f5f5' }));
    pole.position.y = 0.7;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.04), new THREE.MeshLambertMaterial({ color: FLAG }));
    cloth.position.set(0.39, 1.15, 0);
    g.add(pole, cloth);
    return g;
  }

  // 依篩選與 hover 重新上色：從原色算，不會越混越淡
  private paint() {
    const sky = this.dimSky; // 目前的天空色（遊戲時間模式下 palette 固定是 DAY，不能用它）
    this.paintSky.copy(sky);
    const c = new THREE.Color();
    for (const { mesh, owners, base, dim } of this.layers) {
      owners.forEach((b, i) => {
        c.copy(base[i]!);
        const off = this.dimmed.has(b.key);
        if (dim) dim.setX(i, off ? 1 : 0);
        else if (off) c.lerp(sky, DIM_MIX);
        if (!off && this.hovered === b.key) c.multiplyScalar(HOVER_GAIN);
        mesh.setColorAt(i, c);
      });
      mesh.instanceColor!.needsUpdate = true;
      if (dim) dim.needsUpdate = true;
    }
    for (const p of this.props) p.visible = !this.dimmed.has(p.userData.owner);
  }

  private clearCity() {
    this.stopHopCrashCamera();
    this.hallObj = null;
    this.clubObj = null;
    this.pixelCovered = null;
    this.pixelFlat = null;
    this.nightFx = []; // 發光件的登記跟著城市重建（舊的材質已經釋放）
    this.city.traverse((o) => {
      // InstancedMesh 的 instanceMatrix / instanceColor buffer 要靠它自己的 dispose 才會釋放
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      if (o instanceof THREE.Sprite) releaseCanvasMaps(o.material);
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        // 自己畫的貼圖（機場招牌）：material.dispose 不會連貼圖一起放
        if (o.userData.disposeMap) for (const mt of [o.material].flat()) if ('map' in mt) (mt.map as THREE.Texture | null)?.dispose();
        releaseCanvasMaps(o.material);
      }
      if (o instanceof CSS2DObject) o.element.remove();
    });
    this.city.clear();
    this.layers = [];
    this.props = [];
    this.signs = [];
    this.signals = null;
    this.carGroups = [];
  }

  private aim(e: PointerEvent) {
    const rect = this.labels.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  // 選落腳處：點到建築就用打到的那一點（landingSpot 會推到朝鏡頭那面牆外），否則是滑鼠指到的地面（y = 0）；指到天空給 null。
  // 只看地面的話，點建築的牆或屋頂時射線會穿過建築落到後面，常常隔了一條路
  private landingPoint(e: PointerEvent): Point | null {
    this.aim(e);
    const building = this.firstHit(false)?.point;
    const grounds: THREE.Object3D[] = [];
    this.suburbGroup?.traverse(o => { if (o.userData.walkSurface) grounds.push(o); });
    const scenicHit = this.raycaster.intersectObjects(grounds, false)[0];
    const scenic = scenicHit?.point;
    if (scenicHit?.object.userData.landingTarget && (!building || scenicHit.distance < this.raycaster.ray.origin.distanceTo(building))) return scenicHit.object.userData.landingTarget;
    const near = scenic && (!building || this.raycaster.ray.origin.distanceTo(scenic) < this.raycaster.ray.origin.distanceTo(building)) ? scenic : building;
    const hit = near ?? this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  private pick(e: PointerEvent): Building | null {
    this.aim(e);
    return this.firstHit(false)?.b ?? null;
  }

  // raycaster 打到的第一棟建築與打到的點。dimmedBlocks 為 false 時穿過篩掉的建築（俯瞰點擊）；
  // true 時篩掉的建築擋住射線、回傳 null（行走準心）
  private firstHit(dimmedBlocks: boolean): { b: Building; point: THREE.Vector3 } | null {
    const pickable = this.layers.filter((l) => l.pickable);
    const hits = this.raycaster.intersectObjects(pickable.map((l) => l.mesh), false);
    for (const h of hits) {
      const layer = pickable.find((l) => l.mesh === h.object);
      const b = layer && h.instanceId !== undefined ? layer.owners[h.instanceId] : undefined;
      if (!b) continue;
      if (!this.dimmed.has(b.key)) return { b, point: h.point };
      if (dimmedBlocks) return null;
    }
    return null;
  }

  // 聖地面板開著時滾輪拉近拉遠
  private onContextMenu = (e: MouseEvent) => {
    if (this.cookCam.on) e.preventDefault(); // 料理鏡頭右鍵拖曳轉，不跳選單
  };

  private onRiteWheel = (e: WheelEvent) => {
    if (this.cookCam.on && !this.paused) {
      e.preventDefault();
      this.cookCam.dist = Math.min(COOK_CAM.distMax, Math.max(COOK_CAM.distMin, this.cookCam.dist * (e.deltaY > 0 ? 1.1 : 1 / 1.1)));
      return;
    }
    if (this.pixelOn) {
      // 2D：滾輪縮放（走路最少 1 倍）
      e.preventDefault();
      this.pixel!.zoomBy(e.deltaY < 0 ? 1 : -1, this.mode === 'walk');
      return;
    }
    if (!this.riteView) return;
    e.preventDefault();
    this.riteZoom = Math.min(RITE_ZOOM[1], Math.max(RITE_ZOOM[0], this.riteZoom * (1 + e.deltaY * 0.001)));
  };

  private onMove = (e: PointerEvent) => {
    if (this.cookCam.drag) {
      const c = this.cookCam;
      c.az = Math.min(COOK_CAM.azMax, Math.max(COOK_CAM.azMin, c.az - e.movementX * COOK_CAM.drag));
      c.el = Math.min(COOK_CAM.elMax, Math.max(COOK_CAM.elMin, c.el + e.movementY * COOK_CAM.drag));
      return;
    }
    if (this.riteDrag) {
      this.riteYaw -= e.movementX * RITE_DRAG;
      if (this.immersive) this.ritePitch = Math.min(0.9, Math.max(-0.9, this.ritePitch - e.movementY * RITE_DRAG));
      return;
    }
    // 已經按著一個鍵時再按（或放開）另一個，瀏覽器不發 pointerdown／up，只發帶 button 的 pointermove：
    // 開著狙擊鏡（右鍵按著）按左鍵開槍就是這樣（使用者回報開鏡時不能開槍）
    if (e.button >= 0 && this.aiming()) this.aimButton(e.button, (e.buttons & (e.button === 2 ? 2 : 1)) !== 0);
    // 3D 走路時不讀版面：getBoundingClientRect 會逼瀏覽器重新排版（CSS2D 標籤每格都在動），游標鎖著時事件又很密，畫面會卡頓
    if (this.mode !== 'orbit' && !this.pixelOn) return;
    const rect = this.container.getBoundingClientRect();
    this.pointerAt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (this.mode !== 'orbit' && !(this.pixelOn && this.mode === 'choose')) return;
    if (this.pixelOn) {
      // 2D 俯瞰、選落腳處：按著左鍵拖曳是平移，不然是懸停（選落腳處不懸停）
      if (e.buttons & 1) {
        this.pixel!.pan(e.movementX, e.movementY);
        if (this.following) this.follow(null);
        return;
      }
      if (this.mode === 'choose') return;
      const w = this.pixelPoint();
      const b = w ? this.pixelBuilding(w, false) : null;
      if ((b?.key ?? null) !== this.hovered) this.setHovered(b);
      else this.events.hover(b, this.pointerAt.x, this.pointerAt.y);
      this.labels.domElement.style.cursor = b ? 'pointer' : 'grab';
      return;
    }
    const b = this.pick(e);
    const key = b?.key ?? null;
    if (key !== this.hovered) {
      this.hovered = key;
      this.paint();
    }
    this.labels.domElement.style.cursor = b ? 'pointer' : 'grab';
    this.events.hover(b, this.pointerAt.x, this.pointerAt.y);
  };

  private onDown = (e: PointerEvent) => {
    if (this.rebuildPlay) { // 擺盪重蓋（S189）：左鍵鬆鉤
      if (e.button === 0 && !this.paused) release(this.rebuildPlay.g);
      return;
    }
    if (this.cookCam.on && !this.paused) {
      if (e.button === 2) this.cookCam.drag = true; // 料理鏡頭：右鍵拖曳轉
      if (e.button === 0) this.clickStagingSlot(e); // v2.18：站在暫放區時左鍵點 3D 格位選格
      return; // 不鎖游標、不開槍（左鍵之後給暫放格點選）
    }
    // 聖地面板開著時：拖曳畫面繞著人物轉鏡頭（使用者要打坐、禱告時鏡頭能自由移動）
    if (this.riteView) {
      this.riteDrag = true;
      return;
    }
    this.downAt = { x: e.clientX, y: e.clientY };
    this.downLocked = this.look.isLocked;
    // 開直升機時左鍵發射火箭（S125 使用者要求）：3D 打準心、2D 打游標
    if (e.button === 0 && this.aaGun && this.mode === 'walk' && !this.paused && this.look.isLocked) { this.aaFiring = true; return; }
    if (e.button === 0 && this.piloting && this.mode === 'walk' && !this.paused && (this.look.isLocked || this.pixelOn)) return this.heliFire();
    if (e.button === 0 && this.armyRide && this.mode === 'walk' && !this.paused && (this.look.isLocked || this.pixelOn)) return this.armyFire();
    if (e.button === 0 && this.seaPilot && this.mode === 'walk' && !this.paused && (this.look.isLocked || this.pixelOn)) { const p = this.seaCrosshair(); if (p) this.seaLife?.attackAt(p); return; }
    if (e.button === 0 && (this.seaCombat?.active || this.boating) && this.mode === 'walk' && !this.paused && (this.look.isLocked || this.pixelOn)) { this.fireCannon(); return; }
    if (this.kaiju) { // 變身怪獸不用一般武器，左鍵按住噴光束（S126）
      if (e.button === 0 && !this.paused && (this.look.isLocked || this.pixelOn)) this.kaiju.held = true;
      return;
    }
    if (this.aiming()) this.aimButton(e.button, true);
  };

  // 走路鎖著游標、沒開選盤時，滑鼠鍵是攻擊與開鏡
  private aiming() {
    return this.mode === 'walk' && (this.look.isLocked || this.pixelOn) && !this.wheel && !this.pingWheel && !this.summonWheel; // 2D 不鎖游標也能打（S125 第 3 段）
  }

  // 左鍵按下就出手（拳頭、開槍；步槍按著連發），右鍵按著開狙擊鏡（setScope 會檢查手上是不是狙擊槍）（S35）
  private aimButton(button: number, down: boolean) {
    if (button === 0) {
      const wasDown = this.firing;
      this.firing = down;
      if (this.weapon === 'grenade') {
        const now = performance.now() / 1000;
        // 聖地裡等不能攻擊時照舊走 attack（拍 NPC），不蓄力
        if (down && !wasDown && !this.canShoot()) this.attack();
        else if (down && !wasDown && this.canThrowGrenade(now)) {
          this.grenadeStarted = now;
          this.events.charge?.(0);
        } else if (!down && this.grenadeStarted !== null) {
          const power = grenadePower(now - this.grenadeStarted);
          this.cancelGrenade();
          if (this.aiming()) this.shoot('grenade', power);
        }
      } else if (down) this.attack();
    } else if (button === 2 && this.odmGear()) {
      if (down) this.fireHook();
      else this.releaseHook();
    } else if (button === 2 && !this.pixelOn) this.setScope(down); // 2D 沒有狙擊鏡（俯視看不出拉近）
  }

  // 手榴彈（S96）：按下開始蓄力、放開才投；條件與 shoot 的擋法一致，免得蓄了力卻投不出去
  private canThrowGrenade(now: number) {
    return this.aiming() && this.canShoot() && !this.reloading && (this.ammo.grenade ?? 0) > 0 && now - this.attackAt >= WEAPONS.grenade.cooldown;
  }

  // 中斷蓄力（失焦、換槍、選盤、換彈、pointercancel）：只收掉蓄力，不投出
  private cancelGrenade() {
    if (this.grenadeStarted === null) return;
    this.grenadeStarted = null;
    this.firing = false;
    this.events.charge?.(null);
  }

  // 只有左鍵算點擊（右鍵是平移）；拖曳旋轉後放開也不算
  private onUp = (e: PointerEvent) => {
    if (this.rebuildPlay) return; // 重蓋中點畫面不鎖游標
    if (e.button === 2) this.cookCam.drag = false;
    if (this.kaiju && e.button === 0) this.kaiju.held = false;
    if (e.button === 0) this.aaFiring = false;
    if (this.riteDrag) {
      this.riteDrag = false;
      return;
    }
    if (e.button === 0 || e.button === 2) this.aimButton(e.button, false);
    if (e.button !== 0) return;
    if (Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) > 4) return;
    if (this.pixelOn) {
      // 2D 不鎖游標；走路時點畫面沒有作用（E 開單），選落腳處點哪站哪（點到建築由 landingSpot 推到旁邊），俯瞰點建築開工單
      const p = this.pixelPoint();
      if (this.mode === 'choose' && p) this.enterWalk(p);
      else if (this.mode === 'orbit') {
        const b = p && this.pixelBuilding(p, false);
        // 2D 沒畫市政大樓，點市政廣場地面就開選單（S130）
        if (!b && p && this.layout && this.events.civic && onCivicPlaza(this.layout.districts, p)) this.events.civic();
        else this.events.pick(b?.key ?? null);
      }
      return;
    }
    if (this.mode === 'choose') {
      const p = this.landingPoint(e);
      if (p) this.enterWalk(p);
      return;
    }
    // 行走中：沒鎖游標時點畫面是鎖定（之後移動滑鼠就是轉頭）；鎖著時點的是準心對準的建築，開面板要用滑鼠，所以放開游標
    if (this.mode === 'walk') {
      // 暫停時（手機開著，沒有遮罩擋住畫面）點城市不鎖游標也不選建築，不然會在手機上面疊開詳細面板
      if (this.flight || this.paused) return;
      // 鎖著時左鍵是攻擊（S35，使用者決定；開單改按 E），按下時已經出手
      // 按下時鎖著、放開時沒鎖＝按住中按了 Esc，不要再鎖回去（S96）
      if (!this.look.isLocked && !this.downLocked) this.lockPointer();
      return;
    }
    const b = this.pick(e);
    // 沒點到工單建築、點到市政大樓：開市政功能選單（S130；pick 已經照這次點的位置 aim 過）
    if (!b && this.hallObj && this.events.civic && this.raycaster.intersectObject(this.hallObj, true).length) return this.events.civic();
    this.events.pick(b?.key ?? null);
  };

  private onLeave = () => {
    this.riteDrag = false;
    this.pointerAt = null;
    if (this.mode !== 'orbit') return;
    if (this.hovered !== null) {
      this.hovered = null;
      this.paint();
    }
    this.events.hover(null, 0, 0);
  };

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    if (this.mode === 'walk' && !this.flight) this.camera.fov = walkFov(this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.tvLayer?.setSize(w, h);
    this.pixel?.resize(w, h);
  }

  // 高架、環狀線（S125 第 4 段）：2D 要畫在像素城市上面，標 HIGH_LAYER
  // 只標整塊離地夠高的（橋面、軌道）：同一組裡有整片郊區草地、從地面起的柱子，標了會蓋掉郊區、神社、機場（使用者回報）
  private addHigh(...objs: THREE.Object3D[]) {
    this.city.add(...objs);
    const box = new THREE.Box3();
    for (const o of objs) {
      o.updateMatrixWorld(true);
      o.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.userData.hopBridge=true;
          if(box.setFromObject(c, true).min.y >= HIGH_MIN_Y)c.layers.enable(HIGH_LAYER);
        }
      });
    }
  }

  // 2D 一格的畫法（S125）：① 3D 世界從正上方畫一次當底（城外的郊區、機場、賽道都在這層）② 像素城市蓋在上面
  // ③ 高架、環狀線、飛在天上的蓋在像素城市上面 ④ 像素的車與人 ⑤ 特效。②④ 是 pixel 的兩個 scene，①③⑤ 是同一個 3D scene 換 layer
  private renderPixel(px: PixelView) {
    const cam = px.camera;
    const { fog, background } = this.scene;
    const shadows = this.renderer.shadowMap.autoUpdate;
    // 下面暫時改掉的東西（霧、天空、藏起來的物件、陰影）一律在 finally 放回：中途拋例外時城裡整片藏著、3D 陰影凍住都很難查
    const hidden: THREE.Object3D[] = [];
    const casters: THREE.Object3D[] = [];
    const air: (readonly [THREE.Object3D, number])[] = [];
    const layered: THREE.Object3D[] = []; // 暫時多開 HIGH／AIR 圖層的（燈、飛機）：畫完關回去，切回 3D 時不留痕跡
    const added: THREE.Object3D[] = []; // 只在底層那次放進 scene 的（山寺的像素地形）
    try {
      this.scene.fog = null;
      this.scene.background = PIXEL_GRASS;
      this.skyBodies.root.visible = false;
      this.weatherFx.group.visible = false;
      // 天上的不投 3D 的太陽陰影：2D 另外在正下方畫圓影子（airShadows），兩個都畫會有兩個影子（使用者回報）
      const nativeSources = new Set([...px.movers.sources, ...px.kaiju.sources]);
      const aircraft = this.aircraftObjs().filter((a) => a.visible && !nativeSources.has(a));
      for (const a of aircraft) a.traverse((c) => {
        c.layers.enable(AIR_LAYER);
        layered.push(c);
        if (c.castShadow) {
          c.castShadow = false;
          casters.push(c);
        }
      });
      for (const l of [this.hemi, this.sun]) {
        l.layers.enable(HIGH_LAYER); // 燈也要在這兩層，不然高架、飛機沒有光、整片黑
        l.layers.enable(AIR_LAYER);
        layered.push(l);
      }
      // 陰影圖：範圍是整個世界（±130），每格重算佔底層 draw call 的八成（量過 795 次裡 666 次）；2D 每 PIXEL_SHADOW_EVERY 才在底層這次算一次，
      // 後面同一個 scene 的幾次（高架、天上、特效）一律沿用，不然一格重算三次
      this.renderer.shadowMap.autoUpdate = false;
      const now = performance.now();
      const shadowDue = now - this.pixelShadowAt >= PIXEL_SHADOW_EVERY;
      // 同 3D（S135）：這格會重算陰影圖（自己要算、或 placeSun 留下來的）就先讓會動的不投形體影子——
      // 底層那次沒畫時，後面的高架、天上那幾次照樣會把 needsUpdate 用掉（2026-11-17 使用者回報 2D 的軍艦影子很複雜）；軍艦另外畫圓影
      if (shadowDue || this.renderer.shadowMap.needsUpdate) {
        this.tagStatic(this.city);
        this.tagStatic(this.suburbGroup);
        casters.push(...this.muteMovers());
      }
      const area = px.groundArea; // 像素地面真的烤好了才省（素材圖還沒載完、載入失敗時照舊整個畫，不然整片黑或城裡破洞）
      // 畫面整個在像素地面裡就不畫底層（陰影要重算的那格照畫，不然高架上的影子一直停在進 2D 前那張）
      if (area && !shadowDue && this.pixelFillsView(cam, area)) {
        this.renderer.clear();
      } else {
        if (shadowDue) {
          this.pixelShadowAt = now;
          this.renderer.shadowMap.needsUpdate = true;
        }
        // 城外的像素地面（郊區第 1 段）：先畫，底層 3D 的建築、山、樹畫在它上面；貼地的平面（草地、公路、停機坪）已經換成像素，3D 那份不畫
        const world = px.hasWorld;
        // 郊外地面第 2 輪：山寺的山換成像素地形（暫時放進 scene，finally 拿掉）；郊外的 3D 不投影子（長斜影跟像素地面不搭）
        const hill = world ? (this.pixelHill ??= new PixelHill()).mesh(this.suburbs, this.nightShown) : null;
        if (hill) {
          this.scene.add(hill);
          added.push(hill);
        }
        if (world && px.suburbRoads.ready) { this.scene.add(px.suburbRoads.root); added.push(px.suburbRoads.root); }
        const mountain = world ? (this.pixelMountain ??= new PixelMountain()).mesh(this.leisure?.hill ?? null, this.nightShown) : null;
        if (mountain) { this.scene.add(mountain); added.push(mountain); }
        if (world && shadowDue) for (const c of shadowCasters(this.suburbGroup)) {
          c.castShadow = false;
          casters.push(c);
        }
        if (world) {
          this.renderer.render(px.world, cam);
          this.renderer.autoClear = false;
          this.renderer.clearDepth();
          this.scene.background = null;
        }
        // 底層不畫：天上的（真實高度；AIR 層照壓縮後的高度另外畫，不然有兩架）、已經畫成像素的人車（城外會 2D、3D 疊在一起，使用者回報）、
        // 被像素城市整個蓋住的城裡建築街道、（有城外像素地面時）貼地的平面
        const hide = [...aircraft, ...this.pixelDoubles(), ...(area ? this.coveredMeshes(area) : []), ...(world ? [...this.flatGround(), ...pixelGroundMeshes(this.suburbGroup, hill !== null), ...(mountain ? mountainMeshes(this.suburbGroup) : [])] : [])].filter((o) => o.visible);
        for (const o of hide) o.visible = false;
        hidden.push(...hide);
        this.renderer.render(this.scene, cam);
        for (const o of hidden.splice(0)) o.visible = true;
        for (const o of added.splice(0)) o.removeFromParent();
      }
      this.scene.background = null;
      this.renderer.autoClear = false;
      this.renderer.render(px.scene, cam);
      this.renderer.render(px.scars.scene, cam);
      this.renderer.clearDepth();
      px.syncHighway(this.highway, this.railways);
      this.renderer.render(px.highway.scene, cam);
      cam.layers.set(HIGH_LAYER);
      this.renderer.render(this.scene, cam);
      cam.layers.set(0);
      this.renderer.render(px.actors, cam);
      cam.layers.set(AIR_LAYER); // 天上的最後畫：飛過大樓上面時要蓋住大樓
      this.renderer.clearDepth();
      // 高度照 2D 建築一樣壓縮（停在 50 層屋頂的直升機才會在畫出來的屋頂上）；畫完放回去
      for (const o of aircraft) air.push([o, o.position.y]);
      for (const [o, y] of air) o.position.y = this.pixelHeight(o.position, y);
      this.renderer.render(this.scene, cam);
      cam.layers.set(0);
      this.renderFx(cam);
      this.renderer.render(px.kaiju.effects, cam);
    } finally {
      for (const o of layered) {
        o.layers.disable(HIGH_LAYER);
        o.layers.disable(AIR_LAYER);
      }
      for (const o of hidden) o.visible = true;
      for (const o of added) o.removeFromParent();
      for (const [o, y] of air) o.position.y = y;
      for (const c of casters) c.castShadow = true;
      cam.layers.set(0);
      this.renderer.shadowMap.autoUpdate = shadows;
      this.renderer.autoClear = true;
      this.scene.fog = fog;
      this.scene.background = background;
      this.skyBodies.root.visible = true;
      this.weatherFx.group.visible = true;
    }
  }

  // 像素地面有沒有蓋滿畫面（地面四角投影到 NDC；鏡頭矩陣 PixelView.frame 已經更新過）：有的話 2D 底層整個不用畫
  private pixelFillsView(cam: THREE.Camera, a: BakeArea) {
    const v = new THREE.Vector3();
    const corners = ([[a.x, a.z], [a.x + a.width, a.z], [a.x, a.z + a.depth], [a.x + a.width, a.z + a.depth]] as const).map(([x, z]) => {
      v.set(x, 0, z).project(cam);
      return { x: v.x, y: v.y };
    });
    return fillsView(corners);
  }

  // 有城外像素地面時底層不畫的貼地平面：city、郊區群組裡外框又扁（高低差 FLAT_H 內）又貼地（頂端 FLAT_TOP 以下）的東西——
  // 草地、郊區公路與標線、停車場、停機坪、高架底下的地面道路、城市整片 3D 地面。山、平台、建築、樹都有高度，照畫。
  // 清單在 clearCity、dropSuburbs 清掉，下次 2D 重算；之後才加進群組的照畫（只是多畫一點）
  private flatGround(): THREE.Object3D[] {
    if (this.pixelFlat) return this.pixelFlat;
    const list: THREE.Object3D[] = [];
    const box = new THREE.Box3();
    for (const g of [this.city, this.suburbGroup]) {
      if (!g) continue;
      g.updateMatrixWorld(true);
      g.traverse((o) => {
        if (!(o as THREE.Mesh).geometry || (o as THREE.Sprite).isSprite) return;
        if (box.setFromObject(o).isEmpty()) return;
        if (box.max.y - box.min.y < FLAT_H && box.max.y < FLAT_TOP) list.push(o);
      });
    }
    return (this.pixelFlat = list);
  }

  private mapWorldCache: { of: Suburbs; pier: Pier | null; world: MapWorld } | null = null;
  /**
   * 小地圖、全螢幕地圖的城外（2026-11-17 使用者：小地圖只有城市）：郊區地面與路（同 2D 的 worldGround）、海、環城高架、
   * 架高的匝道與橫貫線、碼頭、航廈塔台、基地建築；郊區、碼頭沒換就回同一個物件（mapDraw 照它快取底圖）。沒有郊區（俯瞰模式）是 null。
   */
  mapWorld(): MapWorld | null {
    const s = this.suburbs;
    if (!s || !this.walkArea || !this.cityArea) return null;
    const c = this.mapWorldCache;
    if (c && c.of === s && c.pier === this.pier) return c.world;
    const l = this.layout;
    const base = l ? { minX: -(l.width + CITY_GROUND_PAD) / 2, maxX: (l.width + CITY_GROUND_PAD) / 2, minZ: -(l.depth + CITY_GROUND_PAD) / 2, maxZ: (l.depth + CITY_GROUND_PAD) / 2 } : null;
    const hw = this.highway;
    const decks = (hw?.ribbons ?? []).filter((r) => r.ys.some((y) => Math.abs(y) >= 0.02)).map((r) => ({ pts: r.pts, w: r.width }));
    const pr = this.pier;
    if (pr) decks.push({ pts: [pr.root, pr.tip], w: pr.halfW * 2 });
    const world: MapWorld = {
      area: this.walkArea,
      ground: (() => {
        const g = worldGround(s, hw, this.leisure ? [this.leisure.hill.lot] : [], base);
        const extraFills = [
          ...(s.base ? [{ poly: s.base.area, tile: PLATFORM_TILE }] : []),
          ...(s.costco ? [{ poly: s.costco.area, tile: PLATFORM_TILE }] : [])
        ];
        return extraFills.length ? { ...g, fills: [...g.fills, ...extraFills] } : g; // 軍事基地與好市多的水泥地（2D 另外畫，worldGround 沒有）
      })(),
      ring: hw ? { hx: hw.hx, hz: hw.hz } : null,
      decks,
      blocks: [
        ...(hw?.airport?.blocks ?? []).map((b) => b.box),
        ...(s.base?.buildings ?? []).map((b) => b.box),
        ...(s.costco ? [s.costco.inner] : [])
      ],
      hole: this.cityArea,
    };
    this.mapWorldCache = { of: s, pier: pr, world };
    return world;
  }

  // 城外像素地面：郊區重算過（新的一份）才換，篩選、換屋頂顏色不重烤；只在 2D 時算（切回 3D 時 setView2d 丟掉）。
  // 城市整片 3D 地面（比城市大一圈、在高架底下那圈）是路面色，像素也鋪一樣的；八卦山停車場也鋪柏油
  private syncPixelWorld() {
    if (!this.pixelOn || !this.pixel || this.pixelWorldOf === this.suburbs) return;
    this.pixelWorldOf = this.suburbs;
    const l = this.layout;
    const base = l ? { minX: -(l.width + CITY_GROUND_PAD) / 2, maxX: (l.width + CITY_GROUND_PAD) / 2, minZ: -(l.depth + CITY_GROUND_PAD) / 2, maxZ: (l.depth + CITY_GROUND_PAD) / 2 } : null;
    this.pixel.setWorld(this.suburbs ? worldGround(this.suburbs, this.highway, this.leisure ? [this.leisure.hill.lot] : [], base) : null);
  }

  // 2D 底層不畫的：city 群組裡外框整個落在像素地面範圍的東西（整組被蓋住就收整組、不往下收）；高架、環狀線這種一半在城外的照畫，
  // 城裡的橫貫線在 HIGH_LAYER 那次照樣畫。清單在 clearCity 清掉；之後才加進 city 的照畫（只是少省一點）。
  // 前提：city 群組裡會動、開得出城的只有列車（排除）——之後在 city 放會動的東西要加進 moving，不然它開到城外會不見
  private coveredMeshes(area: BakeArea): THREE.Object3D[] {
    if (this.pixelCovered) return this.pixelCovered;
    const list: THREE.Object3D[] = [];
    const moving = new Set<THREE.Object3D>([...this.trains, ...this.branchTrains].flat().map((t) => t.g));
    const box = new THREE.Box3();
    this.city.updateMatrixWorld(true);
    const visit = (o: THREE.Object3D) => {
      if (moving.has(o)) return;
      if (!box.setFromObject(o).isEmpty() && coveredBy(box, area)) {
        list.push(o);
        return;
      }
      for (const c of o.children) visit(c);
    };
    for (const c of this.city.children) visit(c);
    return (this.pixelCovered = list);
  }

  // 有像素版本的 3D 人、車（renderPixel 畫底層時藏起來）：車流的車、自己與別人的角色和車、居民、警察、警車
  private pixelDoubles(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [];
    for (const g of this.carGroups) list.push(...g.meshes);
    if (this.avatar) list.push(this.avatar.root);
    if (this.held) list.push(this.held.obj);
    if (this.myLights) list.push(this.myLights);
    for (const p of this.peers.values()) {
      if (p.rig) list.push(p.rig.root);
      if (p.car) list.push(p.car.obj, p.car.lights);
      if (p.held) list.push(p.held.obj);
    }
    for (const r of this.resRigs.values()) list.push(r.root);
    for (const r of this.copRigs.values()) list.push(r.root);
    for (const v of this.cruiserViews.values()) list.push(v.obj);
    for (const p of this.peerPolice.values()) list.push(...p.cars.map((c) => c.obj), ...p.cops.map((c) => c.root));
    if (this.pixel?.shrine.ready) {
      list.push(...shrineMeshes(this.suburbGroup));
      const npc = this.npcs.get('shrine');
      if (npc) list.push(npc.root);
    }
    if (this.pixel) {
      list.push(...sceneryMeshes(this.suburbGroup, k => k === 'roads' ? this.pixel!.suburbRoads.ready : this.pixel!.scenery.ready(k) || this.pixel!.transit.ready(k)));
      list.push(...sceneryMeshes(this.city, k => this.pixel!.transit.ready(k)), ...this.pixel.movers.sources, ...this.pixel.kaiju.sources);
      const sites = this.pixel.sites;
      list.push(...siteMeshes(this.suburbGroup, (k) => sites.ready(k)));
      for (const [kind, npc] of this.npcs) if (kind !== 'shrine' && sites.ready(kind)) list.push(npc.root);
    }
    if (this.pixelTrees?.ready) list.push(...treeMeshes(this.suburbGroup)); // 載入中保留 3D 樹
    if (this.pixel?.airport.ready) list.push(...airportMeshes(this.city)); // 機場建物、裝飾、跑道燈（pixel/airportPixel.ts）
    return list;
  }

  // 天上的：自己這邊的直升機與小飛機、警用直升機、別人開的直升機與飛機
  private aircraftObjs(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [];
    if (this.heli) list.push(this.heli.obj);
    if (this.plane) list.push(this.plane.obj);
    if (this.copter) list.push(this.copter.model.obj);
    for (const p of this.peers.values()) {
      if (p.heli) list.push(p.heli.obj);
      if (p.plane) list.push(p.plane.obj);
    }
    for (const p of this.peerPolice.values()) if (p.heli) list.push(p.heli.obj);
    for (const p of this.policeJets) list.push(p.view.obj); // 警方戰鬥機（S179）
    for (const p of this.peerPolice.values()) list.push(...p.jets.values());
    // 變身的怪獸（S126）也畫在像素城市上面（50 公尺比大樓高）
    if (this.kaiju) list.push(this.kaiju.rig.root);
    for (const p of this.peers.values()) if (p.kaiju) list.push(p.kaiju.root);
    // 軍隊（S126）：天上的直升機、戰鬥機蓋在大樓上面；地面部隊沒有像素版本，也畫在這層才不會被像素城市蓋住
    for (const v of this.armyViews.values()) list.push(v.obj);
    return list;
  }

  // 2D 的特效（S125 第 3 段）：彈道、手榴彈、火箭、爆炸、煙、碎屑還是 3D 物件，用像素鏡頭疊畫在像素圖上面。
  // 只畫標了 FX_LAYER 的（每格標一次，新產生的才不會漏）；畫的時候拿掉霧和天空，不然整片蓋成天空色
  private renderFx(cam: THREE.Camera) {
    // 光束吐息、路面焦坑（S126）也疊在像素城市上面（使用者回報 2D 光束被蓋在下面）
    const kaijuFx: THREE.Object3D[] = [...(this.kaiju ? [this.kaiju.beam] : []), ...[...this.peers.values()].flatMap((p) => (p.beam ? [p.beam] : [])), ...(this.scars ? [this.scars.pit, this.scars.rubble] : []), ...(this.debrisMesh ? [this.debrisMesh] : [])];
    const fx = [this.beachTrails.root, this.mud, ...(this.seaLife ? [this.seaLife.root] : []), ...(this.seaCombat ? [this.seaCombat.root] : []), ...kaijuFx, ...this.tracers.map((t) => t.line), ...this.grenades.map((g) => g.obj), ...this.rockets.map((r) => r.obj), ...this.booms.map((b) => b.group), ...(this.puffs.size ? [this.puffs.mesh] : []), ...this.bursts.map((b) => b.pts), this.hemi, this.sun];
    if (fx.length === 2) return;
    for (const o of fx) o.traverse((c) => c.layers.enable(FX_LAYER));
    // renderPixel 已經拿掉霧與天空、關掉自動清除
    cam.layers.set(FX_LAYER);
    this.renderer.clearDepth();
    this.renderer.render(this.scene, cam);
    cam.layers.set(0);
  }

  private pixelCrowdSources() {
    return this.pixel?.charactersReady ? (this.leisureModel?.pixelFigures() ?? []).filter(f => f.kind === 'person' && f.source.visible).map(f => f.source) : [];
  }

  private updateTreeDamage() {
    if (!this.treeDamageOf || this.treeDamageOf.s !== this.suburbs || this.treeDamageOf.l !== this.leisure) {
      this.treeDamageOf = { s: this.suburbs, l: this.leisure };
      this.treeDamage.setTrees(treeSpots(this.suburbs, this.leisure));
    }
    if (!this.anyKaiju()) this.treeDamage.clear();
    else {
      const hit = (rig: KaijuRig, to: { x: number; y: number; z: number } | null, beam?: THREE.Object3D | null) => {
        const at = { ...rig.root.position, heading: rig.root.rotation.y };
        this.treeDamage.body(at);
        if (to) this.treeDamage.beam(this.pixelOn ? kaijuMouth(at) : beam?.position ?? kaijuMouth(at), to);
      };
      if (this.kaiju && this.kaiju.dying === null) hit(this.kaiju.rig, this.kaiju.titan ? null : this.kaiju.to, this.kaiju.beam);
      for (const p of this.peers.values()) if (p.kaiju && p.state.kaijuHp > 0) hit(p.kaiju, p.kaiju.titan ? null : p.state.breath ?? null, p.beam);
    }
    applyTreeDamage(this.suburbGroup, this.treeDamage.destroyed);
  }

  private pixelKaiju(): PixelKaijuState[] {
    const list: PixelKaijuState[] = [];
    const add = (id: string, rig: KaijuRig, target: { x: number; y: number; z: number } | null, beam: THREE.Object3D | null, dying?: number) => {
      const p = rig.root.position;
      list.push({ id, source: rig.root, beamSource: beam, x: p.x, z: p.z, y: this.pixelHeight(p, p.y), heading: rig.root.rotation.y,
        action: rig.pose, time: rig.actions[rig.pose].time, dying,
        target: target ? { x: target.x, z: target.z, y: this.pixelHeight(target, target.y) } : null });
    };
    if (this.kaiju) add('local', this.kaiju.rig, this.kaiju.titan ? null : this.kaiju.to, this.kaiju.beam, this.kaiju.dying ?? undefined);
    for (const [id, p] of this.peers) if (p.kaiju) add(`peer:${id}`, p.kaiju, p.kaiju.titan ? null : p.state.breath ?? null, p.beam ?? null); // 巨人（S188）沒有光束
    return list;
  }

  private pixelVehicles(): PixelMover[] {
    const list: PixelMover[] = [];
    const add = (id: string, kind: PixelMover['kind'], source: THREE.Object3D | undefined, open = false, burnt = false) => {
      if (!source || !source.visible) return;
      const p = source.position;
      list.push({ id, kind, source, x: p.x, z: p.z, y: this.pixelHeight(p, p.y), heading: source.rotation.y, open, burnt, air: (kind === 'heli' || kind === 'plane' || kind === 'jet') && p.y - this.groundAt(p,0) > 1 });
    };
    add('heli', 'heli', this.heli?.obj); add('plane', 'plane', this.plane?.obj); add('police-heli', 'heli', this.copter?.model.obj);
    for (const [id,p] of this.peers) { add(`heli:${id}`,'heli',p.heli?.obj); add(`plane:${id}`,'plane',p.plane?.obj); }
    for (const [id,p] of this.peerPolice) add(`police-heli:${id}`,'heli',p.heli?.obj);
    // 碼頭與船（S139）：碼頭的群組原點在碼頭中間、高度照棧板
    for (const b of this.boats) add(`boat:${b.dock.slot}`, b.kind, b.view.obj, false, b.wreck !== null);
    for (const [id,p] of this.peers) add(`boat:${id}`, p.boat?.kind ?? 'speedboat', p.boat?.obj);
    const pv = this.pierView?.group;
    if (pv && this.pier) list.push({ id: 'pier', kind: 'pier', source: pv, x: pv.position.x, z: pv.position.z, y: this.pixelHeight(pv.position, SEA_Y + 0.45), heading: pv.rotation.y });
    for (const [id,v] of this.armyViews) { add(`army:${id}`,v.kind,v.obj,false,v.burnt); const last=list[list.length-1]; if(last?.id===`army:${id}`) last.turret=v.turret?.rotation.y; }
    for (const f of this.leisureModel?.pixelFigures() ?? []) if (f.kind !== 'person') add(f.id, f.kind, f.source);
    for (const [ri,r] of this.railways.entries()) {
      const cars = r === this.branch ? this.branchTrains : this.trains;
      trainsAt(r,this.railClock()).forEach((train,k)=>cars[k]?.forEach((car,c)=>{
        const visible = car.g.position.y > -0.2 || this.mode === 'walk' && this.feet() < -0.3;
        if (visible) add(`train:${ri}:${k}:${c}`,'train',car.g,doorsOpen(train)>0.4 || !!this.railWalk);
      }));
    }
    if (this.gondola) for (let i=0;i<4;i++) {
      const c=cabinAt(this.gondola,Date.now()/1000,i), source=this.gondolaModel?.cabin(i);
      list.push({ id:`cabin:${i}`,kind:'cabin',source,x:c.x,z:c.z,y:this.pixelHeight(c,c.y),heading:c.heading,open:c.doors>0.4 || this.gondolaWalk?.id===i });
    }
    return list;
  }

  // 2D 要畫的人：自己（走路中、活著）與城裡的每個人；坐在車裡的（自己開、別人開、當乘客）不畫，畫車（pixelCars）
  private pixelChars(): PixelChar[] {
    const list: PixelChar[] = [];
    const at = (p: Point, y: number) => ({ x: p.x, y: this.pixelHeight(p, y), z: p.z, shade: this.underDeck(p, y) });
    if (this.mode === 'walk' && !this.kaiju && this.dead === null && !this.flight && !this.inCar && !this.inVehicle) list.push({ id: -1, ...at(this.eye, this.eye.y - EYE_HEIGHT), avatar: this.avatarName, ringVisible: this.swimmingAt(this.eye, this.feet()), ring: this.swimState.ring, breakAge: this.swimState.breakAge, struggling: this.swimState.drowning > 0, swimming: this.floatingAt(this.eye, this.feet()) });
    for (const [id, p] of this.peers) if (p.state.mode === 'walk' && !p.kaiju) list.push({ id, ...at(p.shown, this.groundAt(p.shown, p.state.level ?? undefined) + p.lift), avatar: p.rigName, ringVisible: p.state.pose !== 'die' && this.swimmingAt(p.shown, this.groundAt(p.shown, p.state.level ?? undefined) + p.lift), ring: p.state.swim?.ring, breakAge: p.state.swim?.breakAge, struggling: (p.state.swim?.drowning ?? 0) > 0, swimming: p.state.pose !== 'die' && this.floatingAt(p.shown, this.groundAt(p.shown, p.state.level ?? undefined) + p.lift) });
    // 城市居民、下了車的警察（第 3 段：打得到的都要看得到；倒地的不畫）。編號加大，不跟連線編號撞
    for (const r of this.residents?.list ?? []) if (r.state !== 'down') list.push({ id: 1e6 + r.id, ...at(r, this.groundAt(r, 0)), avatar: AVATARS[r.model % AVATARS.length]! });
    const shrineNpc = this.npcs.get('shrine');
    if (shrineNpc && this.pixel?.shrine.ready) list.push({ id: 3e6, ...at(shrineNpc, this.groundAt(shrineNpc, 0)), avatar: AVATARS[0], miko: true, heading: shrineNpc.heading });
    // 其他四座的 NPC 也畫成像素人物（同巫女：換色，見 pixel/npcSprite.ts）
    // 編號照種類固定（照 npcs 的順序的話，重建後機場換邊、聖地順序變了，PixelView 照編號快取的換色人物圖會套到別座，審查抓到）
    const NPC_ORDER: SiteKind[] = ['mazu', 'sansa', 'church', 'pyramid'];
    for (const [kind, npc] of this.npcs) {
      if (kind === 'shrine' || !this.pixel?.sites.ready(kind)) continue;
      list.push({ id: 3e6 + NPC_ORDER.indexOf(kind) + 1, ...at(npc, this.groundAt(npc, 0)), avatar: null, char: NPC_CHAR[kind], npc: kind, heading: npc.heading });
    }
    for (const c of this.police.cops) if (c.state !== 'aboard' && c.state !== 'down') list.push({ id: 2e6 + c.id, ...at(c, this.groundAt(c, 0)), avatar: null, char: COP_CHAR });
    for (const f of this.leisureModel?.pixelFigures() ?? []) if (f.kind === 'person' && f.source.visible) {
      const p = f.source.position;
      list.push({ id: f.id, ...at(p, p.y), avatar: AVATARS[(f.variant * 5) % AVATARS.length]!, heading: f.source.rotation.y, melon: true, down: f.down });
    }
    for (const c of remoteCops(this.peerPolice)) list.push({ id: c.id, ...at(c, this.groundAt(c, 0)), avatar: null, char: COP_CHAR, heading: c.heading });
    return list;
  }

  // 2D 畫的高度（S125）：地形（山、郊區平台）照真實高度、高出的部分壓縮，人車才對得上底層 3D 的路面
  private pixelHeight(p: Point, y: number) {
    const terrain = leisureHeight(this.leisure, p) ?? (this.suburbs && suburbHeight(this.suburbs, p)) ?? 0;
    return pixelY(terrain, y);
  }

  // 2D：這一點的上面有高架橋面（人車在底下，畫暗一點；使用者選照畫、變暗，不整個擋住）
  // shortcut: 只看高架，環狀線的高架段底下不算
  private underDeck(p: Point, y: number) {
    const h = this.highway && highwayHeight(this.highway, p);
    return h != null && h > y + HIGH_MIN_Y;
  }

  // 2D：天上的直升機、飛機在地上的影子（斜俯視時本體往北畫，影子是它真正的位置）
  // shortcut: 別人開的直升機、飛機沒有影子（狀態只送畫出來的位置），要的話照 p.shown 加
  private airShadows() {
    const list: { x: number; z: number; r: number }[] = [];
    // 停在屋頂、停機坪上的不畫（heliFloor 算到屋頂）
    const add = (s: { x: number; y: number; z: number }, r: number) => {
      if (s.y - this.heliFloor(s) > 0.6) list.push({ x: s.x, z: s.z, r });
    };
    // 半徑跟機身差不多（太大會像地上一灘水）
    if (this.heli && this.heli.wreck === null) add(this.heli.state, 0.5);
    if (this.plane && this.plane.wreck === null) add(this.plane.state, 0.6);
    if (this.copter && this.copter.wreck === null) add(this.copter, 0.5);
    return list;
  }

  // 2D 瞄準時游標能吸住的目標（S125）：人（別人、居民、警察）、車（車流、警車，不含自己開的）、天上的
  private aimTargets(): AimTarget[] {
    const list: AimTarget[] = [];
    const add = (key: string, kind: 'person' | 'car', p: Point, ground: number, wreck?: boolean) => list.push({ key, at: { x: p.x, y: ground + 0.3, z: p.z }, kind, ground: this.pixelHeight(p, ground), ...(wreck ? { wreck } : {}) });
    for (const [id, p] of this.fighters()) add(`p${id}`, 'person', p.shown, this.groundAt(p.shown, p.state.level ?? undefined) + p.state.jump);
    for (const r of this.residentTargets()) add(`r${r.id}`, 'person', r, r.y);
    for (const c of this.copTargets()) add(`c${c.id}`, 'person', c, c.y);
    const tr = this.traffic?.state;
    if (tr) tr.cars.forEach((c, i) => c !== this.driving?.car && add(`t${c.id ?? `i${i}`}`, 'car', carPose(tr, c), this.carLevelOf(c), c.burnt));
    for (const [id, p] of this.peers) if (p.state.mode === 'drive') add(`d${id}`, 'car', p.shown, this.groundAt(p.shown, p.state.level ?? undefined));
    for (const c of this.police.cruisers) add(`k${c.id}`, 'car', c.state, 0, c.burnt);
    for (const a of this.airTargets()) list.push({ at: a, kind: 'air', ground: this.pixelHeight(a, a.y) });
    return list;
  }

  // 每格：開戰鬥機時鎖地面的人車、拿火箭筒（能開槍時）鎖天上的戰鬥機；準心（2D 是游標）對著同一個滿 LOCK_SECONDS 才鎖上。
  // 鎖定框：鎖定中黃色、從大縮到目標上，鎖上變紅；沒在鎖藏起來
  private updateLock(dt: number) {
    const r = this.armyRide;
    const jet = r?.kind === 'jet' && !!r.plane && this.dead === null;
    const bazooka = !jet && this.mode === 'walk' && this.weapon === 'rocket' && this.canShoot();
    // 戰鬥機地面、天上都鎖（使用者回報開戰鬥機被警用直升機追時鎖不到）；火箭筒只鎖天上
    const list = jet ? [...this.lockTargets(false), ...this.lockTargets(true)] : bazooka ? this.lockTargets(true) : [];
    let key: string | null = null;
    const range = jet ? LOCK_RANGE : WEAPONS.rocket.range; // 使用者：不能無限距離鎖定；火箭筒照它的射程
    // 戰鬥機有怪獸時優先鎖怪獸（2026-11-12 使用者要求）：怪獸在範圍、準心附近就先挑它，正在鎖別的也換過去
    const kaiju = list.filter((t) => t.key?.startsWith('z'));
    const pick = (from: AimTarget[]) => {
      if (!from.length) return null;
      if (this.pixelOn) {
        const c = this.pixelPoint();
        return c ? lockNear(c, from, LOCK_NEAR_2D, LOCK_NEAR_2D * 1.7, this.lock.key, jet ? r!.plane! : this.eye, range) : null;
      }
      let ray: { origin: THREE.Vector3; dir: THREE.Vector3 };
      if (jet) {
        this.raycaster.setFromCamera(SCREEN_CENTER, this.camera); // 同 rocketTarget：戰鬥機的準心在畫面正中央
        ray = { origin: this.raycaster.ray.origin, dir: this.raycaster.ray.direction };
      } else ray = this.aimRay();
      return pickTarget(ray.origin, ray.dir, from.flatMap((t) => (t.key ? [{ key: t.key, at: t.at }] : [])), this.lock.key, range);
    };
    key = pick(kaiju) ?? pick(list);
    this.lock = stepLock(this.lock, key, dt);
    const at = key === null ? null : list.find((t) => t.key === key)!.at;
    if (!at) {
      if (this.lockMark) this.lockMark.visible = false;
      return;
    }
    if (!this.lockMark) {
      const box = document.createElement('div');
      const anchor = document.createElement('div'); // CSS2D 定位寫在外層 transform，裡層才縮放得了
      anchor.append(box);
      this.lockMark = new CSS2DObject(anchor);
      this.scene.add(this.lockMark);
    }
    const on = isLocked(this.lock);
    const box = this.lockMark.element.firstElementChild as HTMLElement;
    box.className = on ? 'city-lock city-lock--on' : 'city-lock';
    box.style.transform = `scale(${on ? 1 : 2 - Math.min(1, this.lock.t / LOCK_SECONDS)})`;
    this.lockMark.position.set(at.x, at.y, at.z);
    this.lockMark.visible = true;
  }

  // 炸到天上的戰鬥機（2026-11-12）：有人在開的打給開的人（他那邊墜機陣亡，軍隊的照 av 記成打爆）；
  // 電腦開的送給變身的人（ph 的 army，他那邊打爆、停機位的照 restock 補）
  private hitJet(key: string, w: 'rocket' | 'grenade') {
    if (key.startsWith('h')) return; // 警用直升機：explode 自己會擊落
    if (key.startsWith('j')) {
      // 警方戰鬥機（S179）：`j-1:編號` 是追自己的、`j連線編號:編號` 是追別人的；打下來算攻擊警察
      const [owner, id] = key.slice(1).split(':').map(Number) as [number, number];
      if (owner >= 0) return void this.hitPeerPolice(owner, 'jet', id, w);
      const j = this.policeJets.find((p) => p.jet.id === id)?.jet;
      if (j && j.wreck === null) {
        j.wreck = 0;
        this.crime('police');
      }
      return;
    }
    if (key.startsWith('b')) return void this.hits.push({ to: Number(key.slice(1)), w });
    const [owner, id] = key.slice(1).split(':').map(Number) as [number, number];
    const u = this.peerArmies.get(owner)?.find((v) => v.id === id);
    if (!u) return;
    if (u.driver !== null) this.hits.push({ to: u.driver, w });
    else this.policeHits.push({ to: owner, k: 'army', i: id, w });
  }

  /** 鎖定的目標現在在哪（飛彈每格追它）；不見了是 null。 */
  private lockAt(key: string, air: boolean): THREE.Vector3 | null {
    if (key === 'me') return this.myJetAt(); // 警方戰鬥機的飛彈追自己（S179）
    const t = this.lockTargets(air).find((v) => v.key === key);
    return t ? new THREE.Vector3(t.at.x, t.at.y, t.at.z) : null;
  }

  // 鎖定目標背後是哪個玩家（連線編號）：走路的人、開車的人、開基地戰鬥機的人、開軍隊戰鬥機的人；不是玩家（車流、居民、警察、電腦開的）是 null
  private lockOwner(key: string): number | null {
    if (/^[pdbzv]/.test(key)) {
      const id = Number(key.slice(1));
      return id >= 0 ? id : null; // 電腦怪獸（S129，負編號）沒有人收警告
    }
    if (!key.startsWith('a')) return null;
    const [owner, id] = key.slice(1).split(':').map(Number) as [number, number];
    return this.peerArmies.get(owner)?.find((u) => u.id === id)?.driver ?? null;
  }

  /** 被鎖定警告（2026-11-12）：自己正在鎖誰（鎖定中 1、鎖上 2）、鎖定的飛彈正在追誰（3），CityView 放進狀態的 lw。 */
  lockWire(): LockWire | null {
    const list: [number, LockWarn][] = [];
    const add = (key: string, lv: LockWarn) => {
      const to = this.lockOwner(key);
      if (to !== null && to !== this.connId) list.push([to, lv]);
    };
    if (this.lock.key !== null) add(this.lock.key, isLocked(this.lock) ? 2 : 1);
    for (const m of this.rockets) if (m.lock && !m.ghost) add(m.lock.key, 3);
    return packLockWarn(list);
  }

  /** 這次發射要不要追：鎖上了才給。 */
  private lockShot(): { key: string; air: boolean } | undefined {
    if (!isLocked(this.lock) || this.lock.key === null) return undefined;
    return { key: this.lock.key, air: AIR_KEY.test(this.lock.key) };
  }

  // 鎖得到的目標（2026-11-12 使用者要求）：開戰鬥機鎖地面的人車（同 aimTargets），拿火箭筒鎖天上的戰鬥機——
  // 軍隊的（`a連線編號:單位編號`，在開的玩家那台也在裡面）與別人平常開走的基地戰鬥機（`b連線編號`）；自己開的不算
  private lockTargets(air: boolean): AimTarget[] {
    if (!air) {
      const list = this.aimTargets().filter((t) => t.kind !== 'air' && !t.wreck); // 炸爛的車不算（使用者回報還鎖得到）
      // 別人變的怪獸（`z連線編號`）：瞄身體中段；戰鬥機優先鎖它（見 updateLock）
      for (const [id, p] of this.peers) {
        if (!p.kaiju) continue;
        const at = { x: p.shown.x, y: this.groundAt(p.shown, 0) + KAIJU_HEIGHT * 0.55, z: p.shown.z };
        list.push({ key: `z${id}`, at, kind: 'air', ground: this.pixelHeight(at, at.y) });
      }
      // 船與軍艦（2026-11-17 使用者：戰鬥機要鎖得到）：自己城裡的船 `s第幾艘`、別人在開的 `v連線編號`、軍艦 `w`；瞄船身半高
      const boat = (key: string, p: Point, top: number) => {
        const at = { x: p.x, y: SEA_Y + top / 2, z: p.z };
        list.push({ key, at, kind: 'car', ground: this.pixelHeight(at, SEA_Y) });
      };
      this.boats.forEach((b, i) => b.wreck === null && b !== this.boating && !this.peerBoat(b.dock.slot) && boat(`s${i}`, b.state, BOAT_TOP[b.kind]));
      for (const [id, p] of this.peers) if (p.boat) boat(`v${id}`, p.shown, BOAT_TOP[p.boat.kind]);
      if (this.warship && this.warship.sunk === null) boat('w', this.warship, WARSHIP_TOP * 0.6);
      for (const n of this.seaLife?.navyTargets() ?? []) if (!n.air) boat(`n${n.id}`, n, 2); // 追擊的海軍船艦（S145）：炸到照 explode 的 seaLife.hit 扣血
      // 浮出來的海怪 `m`（2026-11-17 使用者：戰鬥機鎖得到海怪）：瞄身體中心，飛進身體就炸（inBody），explode 的 seaLife.hit 扣血
      const mt = this.seaLife?.monsterTarget();
      if (mt) list.push({ key: 'm', at: mt, kind: 'air', ground: this.pixelHeight(mt, SEA_Y) });
      return list;
    }
    const list: AimTarget[] = [];
    const jet = (key: string, p: Point, lift: number) => {
      if (lift < 0.5) return; // 停在地上的不算天上
      const at = { x: p.x, y: this.groundAt(p, 0) + lift + 0.5, z: p.z };
      list.push({ key, at, kind: 'air', ground: this.pixelHeight(at, at.y) });
    };
    for (const [owner, units] of this.peerArmies) {
      if (!this.armyHost(owner)) continue;
      for (const u of units) if (u.kind === 'jet' && !u.dead && u.driver !== this.connId) jet(`a${owner}:${u.id}`, u, u.y);
    }
    const slots = this.baseSlots();
    for (const [id, v] of this.peerBaseRides) if (slots[v.slot]?.kind === 'jet') jet(`b${id}`, v, v.lift);
    // 警用直升機（使用者回報被追時鎖不到）：自己的 `h-1`、別人的 `h連線編號`；炸到照 explode 原本擊落直升機那套，不走 hitJet
    const copter = (key: string, c: { x: number; y: number; z: number }) => {
      const at = { x: c.x, y: c.y + HELI_TOP / 2, z: c.z };
      list.push({ key, at, kind: 'air', ground: this.pixelHeight(at, at.y) });
    };
    if (this.copter?.wreck === null) copter('h-1', this.copter);
    // 警方戰鬥機（S179）：自己的 `j-1:編號`、別人的 `j連線編號:編號`
    const pj = (key: string, j: { x: number; y: number; z: number }) => list.push({ key, at: { x: j.x, y: j.y + 0.5, z: j.z }, kind: 'air', ground: this.pixelHeight(j, j.y + 0.5) });
    for (const p of this.policeJets) if (p.jet.wreck === null) pj(`j-1:${p.jet.id}`, p.jet);
    for (const [owner, pp] of this.peerPolice) for (const j of pp.view.jets) if (!j.wreck) pj(`j${owner}:${j.id}`, j);
    for (const [owner, pp] of this.peerPolice) if (pp.view.heli && !pp.view.heli.wreck) copter(`h${owner}`, pp.view.heli);
    for (const b of this.seaLife?.batTargets() ?? []) list.push({ key: `hb${b.id}`, at: { x: b.x, y: b.y, z: b.z }, kind: 'air', ground: this.pixelHeight(b, b.y) }); // 怪蝠（2026-11-17）：`h` 開頭 hitJet 不理，explode 的 seaLife.hit 扣血
    for (const n of this.seaLife?.navyTargets() ?? []) if (n.air) copter(`hn${n.id}`, { x: n.x, y: SEA_Y + 9 - HELI_TOP / 2, z: n.z }); // 海軍直升機（`h` 開頭：hitJet 不理，explode 的 seaLife.hit 扣血）
    return list;
  }

  // 2D 要畫的車（S125 第 2 段）：車流（含自己開的、停著的）、別人開的、自己的與別人的警車
  /**
   * 太陽與陰影圖（S135 效能）：陰影範圍以陰影中心為準（走路以自己為中心 SHADOW_NEAR，其他整座城 SHADOW_WIDE），
   * 大陰影圖只畫靜態那層、不自動重算：重建了、人走出範圍的四分之一、太陽轉了、有樓在倒、或過了 SHADOW_EVERY 才重算。
   * 原本每格把整座城的陰影重畫一次，佔每格繪製量的一半以上（實測 2205 次裡約 1250 次）。
   */
  private placeSun(): boolean {
    const shade = 1 - THREE.MathUtils.smoothstep(this.flightLift(), HIGH_SHADOW_FROM, HIGH_SHADOW_OFF);
    this.sun.shadow.intensity = shade;
    if (shade === 0) return false; // 飛高了：陰影圖停在原地不重算，降下來離開原本範圍就會照常重算
    const near = this.mode === 'walk';
    const R = near ? SHADOW_NEAR : SHADOW_WIDE;
    const fx = near ? this.eye.x : 0;
    const fz = near ? this.eye.z : 0;
    const now = performance.now();
    this.renderer.shadowMap.autoUpdate = false;
    const due =
      this.shadowDirty ||
      R !== this.shadowR ||
      Math.hypot(fx - this.shadowFocus.x, fz - this.shadowFocus.z) > R / 4 ||
      this.shadowSun.lengthSq() === 0 ||
      this.shadowSun.angleTo(this.sunBase) > 0.01 ||
      this.collapses.size > 0 ||
      now - this.shadowAt > SHADOW_EVERY;
    if (!due) return false;
    this.shadowDirty = false;
    this.shadowAt = now;
    this.shadowR = R;
    this.shadowFocus.set(fx, 0, fz);
    this.shadowSun.copy(this.sunBase);
    this.sun.target.position.copy(this.shadowFocus);
    this.sun.target.updateMatrixWorld();
    this.sun.position.copy(this.shadowFocus).add(this.sunBase);
    const s = this.sun.shadow.camera;
    if (s.right !== R) {
      s.left = s.bottom = -R;
      s.right = s.top = R;
      s.updateProjectionMatrix();
    }
    this.tagStatic(this.city);
    this.tagStatic(this.suburbGroup);
    this.renderer.shadowMap.needsUpdate = true;
    return true;
  }

  /** 開飛的（駕駛或乘客）時鏡頭離下面地面多高；不在天上的載具回 0。 */
  private flightLift(): number {
    if (this.mode !== 'walk' || !(this.piloting || this.flying || this.armyRide?.plane || this.riding?.kind === 'heli' || this.riding?.kind === 'plane')) return 0;
    const c = this.camera.position;
    return c.y - this.groundAt(c);
  }

  // 會投影子、但沒標靜態那層的（車、人、軍隊、直升機飛機…）暫時關掉投影子，回傳要還原的。
  // three.js 的陰影圖照「畫面相機」的圖層挑物件（WebGLShadowMap 的 renderObject），不看陰影相機的圖層，只能這樣排除
  private muteMovers(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      // 光源（太陽）不能關：關了陰影圖那格沒有光源、three 不畫也不清 needsUpdate，大陰影整個消失、每格都跑這裡（2026-11-17～11-25 就是這樣）
      if (o.castShadow && !(o as THREE.Light).isLight && !o.layers.isEnabled(STATIC_SHADOW_LAYER)) {
        o.castShadow = false;
        out.push(o);
      }
    });
    return out;
  }

  /**
   * 霧外面的不畫（S135-2）：走路時霧在 fog.far 就完全是天空色，整個（包圍球）都在那外面的城裡、郊區網格這格先藏起來，畫完放回——畫面不變。
   * 量過：在城市中心走路時八卦山、松樹、園區、海這些都在霧外面，原本照畫，佔約四成三角形。
   * 不管：視錐剔除關掉的（車、特效：包圍球不準）、海（userData.beach：自己的霧比較淡）。俯瞰（霧在 460）不做。
   */
  private fogCull(): THREE.Object3D[] {
    const fog = this.scene.fog;
    if (!(fog instanceof THREE.Fog) || this.mode !== 'walk') return [];
    const far = fog.far;
    const cam = this.camera.position;
    // 名單不用每格重算（走一遍場景每格約 2.5 ms）：鏡頭動超過 FOG_CULL_MOVE、過了 FOG_CULL_EVERY 毫秒、或霧變了才重算；
    // 其他格沿用，只藏當下還看得見的（畫完照樣放回）。剛進霧裡的最多晚一點才出現，那裡是霧的盡頭、幾乎全是天空色
    const now = performance.now();
    const fc = this.fogCache;
    if (fc && now - fc.at < FOG_CULL_EVERY && fc.far === far && fc.cam.distanceTo(cam) < FOG_CULL_MOVE) {
      const hidden: THREE.Object3D[] = [];
      for (const o of fc.list) if (o.visible) { o.visible = false; hidden.push(o); }
      return hidden;
    }
    const hidden: THREE.Object3D[] = [];
    const sphere = this.cullSphere;
    const visit = (o: THREE.Object3D) => {
      const sea = o.userData.beach === 'sea-near'; // 近岸海面一段一段：照海自己的霧（beachModel：fogFar × 2 才全白）
      if (!o.visible || (o.userData.beach && !sea)) return;
      const m = o as THREE.Mesh;
      // 材質不吃霧的（夜裡的燈、發光件）在霧外面照樣看得到，不藏
      if (m.isMesh && o.frustumCulled && (sea || (m.material as THREE.Material & { fog?: boolean }).fog !== false)) {
        const inst = o as THREE.InstancedMesh;
        const local = inst.isInstancedMesh ? (inst.boundingSphere ?? (inst.computeBoundingSphere(), inst.boundingSphere)) : (m.geometry.boundingSphere ?? (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere));
        if (local) {
          sphere.copy(local).applyMatrix4(o.matrixWorld);
          if (sphere.center.distanceTo(cam) - sphere.radius > (sea ? far * 2 : far)) {
            o.visible = false;
            hidden.push(o);
            return;
          }
        }
      }
      for (const c of o.children) visit(c);
    };
    visit(this.city);
    if (this.suburbGroup) visit(this.suburbGroup);
    // 場景裡其他會動的（別的玩家、居民、警察、軍隊、直升機飛機、NPC）也照霧裁（S135-4）；城裡、郊區已經看過，天空、天氣、圓影這些視錐剔除關掉的不會被藏
    for (const c of this.scene.children) if (c !== this.city && c !== this.suburbGroup) visit(c);
    this.fogCache = { at: now, far, cam: cam.clone(), list: hidden.slice() };
    return hidden;
  }

  /**
   * 骨架動畫照離鏡頭多遠降頻（S135-4）：ANIM_NEAR 內每格更新；再遠每 ANIM_MID／ANIM_FAR 格更新一次、把累積的時間一次補上（動作速度不變）；
   * 走路時在霧外面完全不更新（看不到）。回傳這格要給 mixer.update 的秒數（0 是這格跳過）。
   */
  private animDt(owner: object, at: { x: number; z: number }, dt: number): number {
    const st = this.animLod.get(owner) ?? { acc: 0, n: 0 };
    this.animLod.set(owner, st);
    const cam = this.camera.position;
    const d = Math.hypot(at.x - cam.x, at.z - cam.z);
    const fog = this.scene.fog;
    st.acc = Math.min(1, st.acc + dt);
    if (this.mode === 'walk' && fog instanceof THREE.Fog && d > fog.far) return 0;
    const every = d < ANIM_NEAR ? 1 : d < ANIM_MID_D ? ANIM_MID : ANIM_FAR;
    if (++st.n < every) return 0;
    st.n = 0;
    const out = st.acc;
    st.acc = 0;
    return out;
  }

  // 不會動、會投影子的網格加進靜態陰影那層（會動的：骨架人物、視錐剔除關掉的 InstancedMesh〔車〕、標了 userData.mover 的整組〔列車、纜車〕不加）
  private tagStatic(root: THREE.Object3D | null) {
    if (!root) return;
    const visit = (o: THREE.Object3D) => {
      // 骨頭底下的網格跟著動畫動（Kenney 角色的頭、手是掛在骨頭上的一般網格，不是蒙皮）：郊區的 NPC、溫泉大姐、吃瓜群眾，影子會停在重算那一刻的姿勢
      if (o.userData.mover || (o as THREE.Bone).isBone) return;
      const m = o as THREE.Mesh;
      if (m.isMesh && o.castShadow && !(o as THREE.SkinnedMesh).isSkinnedMesh && !((o as THREE.InstancedMesh).isInstancedMesh && !o.frustumCulled)) o.layers.enable(STATIC_SHADOW_LAYER);
      for (const c of o.children) visit(c);
    };
    visit(root);
  }

  private warshipBlob(list: Blob[]) {
    const w = this.warship, ship = this.portView?.ship;
    if (w && w.sunk === null && ship?.visible) list.push({ x: w.x, y: WATER_Y + SEA_BLOB_LIFT, z: w.z, heading: w.heading, w: WARSHIP.body.w * 2, l: WARSHIP.body.len * 2 });
  }

  // 會動的車、人：腳下的貼地圓影（S135；不進大陰影圖）
  private updateBlobs() {
    const list: Blob[] = [];
    const car = (p: { x: number; z: number; heading: number }, y: number, moto: boolean) => list.push({ x: p.x, y, z: p.z, heading: p.heading, w: moto ? 0.42 : 0.78, l: moto ? 1.05 : 1.4 });
    const person = (p: Point, y: number) => list.push({ x: p.x, y, z: p.z, heading: 0, w: 0.32, l: 0.32 });
    const tr = this.traffic?.state;
    if (tr) for (const c of tr.cars) {
      const p = carPose(tr, c);
      car(p, c === this.driving?.car ? this.feet() : this.groundAt(p, this.carLevelOf(c)), isMotorcycle(c.variant));
    }
    for (const c of this.police.cruisers) car(c.state, this.groundAt(c.state, 0), false);
    for (const c of this.peerCruisers()) car(c, this.groundAt(c, 0), false);
    if (this.mode === 'walk' && !this.flight && !this.inCar && !this.inVehicle && !this.armyRide && this.dead === null && !this.kaiju) person(this.eye, this.feet());
    // 軍隊的地面部隊（自己的、別人的、基地停著的；直升機戰鬥機在天上不畫）
    for (const v of this.armyViews.values()) {
      if (v.kind === 'heli' || v.kind === 'jet') continue;
      const p = v.obj.position;
      if (v.kind === 'soldier') person(p, p.y);
      else list.push({ x: p.x, y: p.y, z: p.z, heading: v.obj.rotation.y, w: 1.0, l: v.kind === 'tank' ? 2.0 : 1.7 });
    }
    for (const [id, p] of this.peers) {
      const y = this.groundAt(p.shown, p.state.level ?? undefined);
      if (p.state.mode === 'walk' && !p.kaiju && !this.peerAtHelm(id)) person(p.shown, y);
      else if (p.state.mode === 'drive') car(p.shown, y, isMotorcycle(p.car?.variant ?? p.state.variant));
    }
    for (const r of this.residents?.list ?? []) if (r.state !== 'down') person(r, this.groundAt(r, 0));
    for (const c of this.police.cops) if (c.state !== 'aboard' && c.state !== 'down') person(c, this.groundAt(c, 0));
    for (const n of this.npcs.values()) person(n, this.groundAt(n, 0));
    for (const p of this.strollers?.positions() ?? []) person(p, this.groundAt(p, 0)); // 車道散步的人（S159）
    // 離地的載具（直升機、飛機、列車、纜車）：照太陽方向投到下面的地面或屋頂，越高偏越遠（大陰影圖重算時它們被關掉投影）
    // 海上投在海面（地面是海床）；浪會起伏，抬到 SEA_BLOB_LIFT，浪峰蓋過一點就當影子落在浪上
    const sub = this.suburbs;
    const floorAt = (x: number, z: number, y: number) => {
      const f = this.heliFloor({ x, z, y });
      return sub?.beach && inSea(sub, { x, z }) ? Math.max(f, WATER_Y + SEA_BLOB_LIFT) : f;
    };
    const lifted = (o: THREE.Object3D | null | undefined, w: number, l: number) => {
      if (!o) return;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return;
      const at = o.getWorldPosition(this.blobAt);
      const sea = !!sub?.beach && inSea(sub, at);
      if (!sea && at.y - this.heliFloor({ x: at.x, z: at.z, y: at.y }) < -0.1) return; // 地下（機場站的列車）；海上不看（船的原點在海面下、停在棧板旁地面會算成棧板）
      const h = Math.min(at.y - floorAt(at.x, at.z, at.y), BLOB_MAX_LIFT);
      const s = this.sunBase;
      const k = Math.max(h, 0) / Math.max(s.y, 1);
      const x = at.x - s.x * k;
      const z = at.z - s.z * k;
      const dir = o.getWorldDirection(this.blobDir);
      list.push({ x, y: floorAt(x, z, at.y), z, heading: Math.atan2(dir.x, dir.z), w, l });
    };
    const heli = (o?: THREE.Object3D | null) => lifted(o, 0.9, HELI_BLOB_LEN);
    const plane = (o?: THREE.Object3D | null) => lifted(o, 2.6, 2.3);
    heli(this.heli?.obj);
    plane(this.plane?.obj);
    heli(this.copter?.model.obj);
    for (const pp of this.peerPolice.values()) heli(pp.heli?.obj);
    for (const p of this.peers.values()) { heli(p.heli?.obj); plane(p.plane?.obj); }
    for (const v of this.armyViews.values()) {
      if (v.kind === 'heli') heli(v.obj);
      else if (v.kind === 'jet') lifted(v.obj, 1.5, JET_LENGTH);
    }
    for (const t of [...this.trains, ...this.branchTrains]) for (const c of t) lifted(c.g, TRAIN_WALL * 2, TRAIN_CAR);
    for (let i = 0, c; (c = this.gondolaModel?.cabin(i)); i++) lifted(c, CABIN.halfW * 2, CABIN.halfL * 2);
    // 船（2026-11-17 使用者：會動的全部改圓影）：自己城裡的、別人開的、軍艦、海軍；海怪 SeaLife 自己有海面影子
    const boat = (o: THREE.Object3D | null | undefined, kind: BoatKind) => lifted(o, BOATS[kind].body.w * 2, BOATS[kind].body.len * 2);
    for (const b of this.boats) if (b.wreck === null) boat(b.view.obj, b.kind);
    for (const p of this.peers.values()) if (p.boat) boat(p.boat.obj, p.boat.kind);
    this.warshipBlob(list);
    for (const n of this.seaLife?.navyRoots() ?? []) lifted(n.root, n.air ? 1.2 : 1.4, n.air ? 4 : 4.5);
    // 變身的怪獸（自己的、別人的、召喚的）
    const kaiju = (o?: THREE.Object3D | null) => lifted(o, KAIJU_BODY.halfW * 2, KAIJU_BODY.back + KAIJU_BODY.front);
    kaiju(this.kaiju?.rig.root);
    for (const p of this.peers.values()) kaiju(p.kaiju?.root);
    this.blobs.set(list, this.nightShown);
  }

  private pixelCars(): PixelCar[] {
    const list: PixelCar[] = [];
    const tr = this.traffic?.state;
    const at = (p: Point, y: number) => ({ x: p.x, y: this.pixelHeight(p, y), z: p.z, shade: this.underDeck(p, y) });
    if (tr) tr.cars.forEach((c, i) => {
      const p = carPose(tr, c);
      const y = c === this.driving?.car ? this.feet() : this.carLevelOf(c);
      list.push({ id: `t${c.id ?? `i${i}`}`, ...at(p, y), heading: p.heading, variant: c.variant, kind: isMotorcycle(c.variant) ? 'moto' : 'car', occupied: c === this.driving?.car, rider: c === this.driving?.car ? this.avatarName ?? AVATARS[0] : undefined, passenger: c === this.driving?.car ? [...this.peers.values()].find(p => p.state.mode === 'carride' && p.state.ride === this.connId)?.rigName ?? undefined : undefined, burnt: c.burnt });
    });
    for (const [id, p] of this.peers) {
      if (p.state.mode !== 'drive') continue;
      const variant = p.car?.variant ?? p.state.variant;
      list.push({ id: `d${id}`, ...at(p.shown, this.groundAt(p.shown, p.state.level ?? undefined)), heading: p.shown.heading, variant, kind: isMotorcycle(variant) ? 'moto' : 'car', occupied: true, rider: p.rigName ?? AVATARS[0], passenger: this.riding?.kind === 'car' && this.riding.pilot === id ? this.avatarName ?? AVATARS[0] : [...this.peers.values()].find(q => q.state.mode === 'carride' && q.state.ride === id)?.rigName ?? undefined });
    }
    for(const r of this.hop?.rides??[])list.push({id:r.id,...at(r.pose,r.pose.y),heading:r.pose.heading,variant:VEHICLES.indexOf(hopOptions[r.tier].model),kind:'car',occupied:true,rider:AVATARS[r.user%AVATARS.length]});
    for (const c of this.police.cruisers) list.push({ id: `p${c.id}`, ...at(c.state, 0), heading: c.state.heading, variant: 0, kind: 'police', burnt: c.burnt });
    this.peerCruisers().forEach((c, i) => list.push({ id: `q${i}`, ...at(c, 0), heading: c.heading, variant: 0, kind: 'police' }));
    return list;
  }

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min((now - this.lastFrame) / 1000, 0.1); // 分頁切回來時不要一步跨太遠
    this.lastFrame = now;
    if(this.hopSway){this.camera.rotateZ(-this.hopSway);this.hopSway=0;}
    if(this.hopCrashCamera)this.camera.quaternion.copy(this.hopCrashCamera.look);
    this.updateAtmosphere(dt);
    // 角色只在這格有跑 walk()、updateTower 時由 updateAvatar 決定顯示（飛行中、落地那格、俯瞰都不畫）；傘只在空中開傘時畫
    if (this.avatar) this.avatar.root.visible = false;
    this.canopy.visible = false;
    // 開飛機時換遠的霧（S40-3）；下機換回走路的。飛行（進出行走）中不管，那段由 enterWalk／exitWalk 自己套
    const flyView = this.mode === 'walk' && (!!this.flying || !!this.seaCombat?.active || !!this.gondolaWalk || (!!this.leisure && insideBox(this.leisure.mountain, this.eye)));
    if (flyView !== this.flyView && !this.flight) {
      this.flyView = flyView;
      if (this.mode === 'walk') this.applyView(flyView ? FLY_VIEW : WALK_VIEW);
    }
    if (this.cockpit) this.cockpit.root.visible = false; // driverView 才打開
    this.updateSwimming(dt);
    this.updateTrains(); // 列車先擺好，車廂裡的人照它算位置
    this.updateWarship(dt); // 軍艦（S147）也先動，甲板上的人跟著
    this.updateOdmGear();
    this.stepHop(dt);
    if(this.mode==='walk'&&this.hopRiding)this.rideHop(dt);
    else if (this.flight) this.updateFlight(now);
    else if (this.mode === 'walk' && this.shove) this.updateShove(dt); // 被夜店保鏢推倒（S195）：不吃按鍵
    else if (this.mode === 'walk' && this.rebuildPlay) this.stepRebuild(dt);
    else if (this.mode === 'walk' && this.kaiju) this.walkKaiju(dt);
    else if (this.mode === 'walk' && this.piloting) this.flyHeli(dt);
    else if (this.mode === 'walk' && this.seaPilot) this.driveSeaPilot(dt);
    else if (this.mode === 'walk' && this.seaCombat?.active) { this.seaCombat.view(this.camera, this.heliLook.yaw, this.heliLook.pitch, this.farAim); }
    else if (this.mode === 'walk' && this.atHelm) this.steerWarship(dt);
    else if (this.mode === 'walk' && this.aaGun) this.aimAA();
    else if (this.mode === 'walk' && this.interior) this.walkRoom(dt);
    else if (this.mode === 'walk' && this.inOfficeRoom && !this.driving) this.walkOffice(dt); // 騎辦公椅走下面的 driveCar（S163）
    else if (this.mode === 'walk' && this.boating) this.driveBoat(dt);
    else if (this.mode === 'walk' && this.flying) {
      if (!this.paused) this.flyPlane(dt); // 看詳細面板、手機時停在半空（同直升機懸停），不然沒人操作一直飛、撞了人在看面板時陣亡（審查抓到）
    }
    else if (this.mode === 'walk' && this.armyRide) this.rideArmy(dt);
    else if (this.mode === 'walk' && this.gondolaWalk) this.walkGondola(dt);
    else if (this.mode === 'walk' && this.riding) this.rideHeli(dt);
    else if (this.mode === 'walk' && this.railWalk) this.walkRail(dt);
    else if (this.mode === 'walk' && this.driving) this.driveCar(dt);
    else if (this.mode === 'walk' && this.dead !== null) this.updateDeath(dt);
    else if (this.mode === 'walk' && this.tower) this.updateTower(dt, now);
    else if (this.mode === 'walk' && this.odm) this.flyOdm(dt);
    else if (this.mode === 'walk') {
      const before = { x: this.eye.x, z: this.eye.z };
      this.restoreWalkCam();
      this.walk(dt);
      this.applyCookCam(dt);
      this.enterStation();
      this.gondolaGate(before);
    } else if (this.following) this.updateFollow(dt);
    else this.controls.update();
    // 死亡畫面慢動作（S33）：只有自己一個人在城裡時才放慢世界——有別人時車流是共用的，放慢會拖到大家（主機）或被主機的車流一直拉回去
    const slow = this.dead !== null ? DEATH_SLOWMO : this.wheel ? WHEEL_SLOWMO : 1;
    const world = this.alone ? dt * slow : dt;
    if (this.grenadeStarted !== null) {
      if (!this.aiming() || !this.canShoot() || this.reloading || this.weapon !== 'grenade') this.cancelGrenade();
      else this.events.charge?.(grenadePower(performance.now() / 1000 - this.grenadeStarted));
    }
    if (this.firing && (this.weapon === 'rifle' || this.weapon === 'minigun')) this.attack(); // 按住連發（S74 火神機砲也是）
    this.updateHeld();
    this.fadeTracers(dt);
    if (this.npc) this.stepNpc(dt);
    this.updateLock(dt);
    this.updateEffects(dt);
    this.updateReapers();
    this.updateAA(dt);
    this.updatePeers(world);
    this.updateBouncers(dt);
    this.seatHopPeers(world);
    this.placeSelfBubble();
    this.updateHp(dt);
    this.updateReload();
    this.slideCars(world);
    this.fadeSkids(dt);
    this.updateMud(dt);
    this.beachTrails.update(dt, p => this.suburbs?.beach ? seaSurfaceAt(this.suburbs.beach,p,Date.now()/1000) : WATER_Y, p => !!this.suburbs?.beach && shoreIsWet(this.suburbs.beach,p,this.groundAt(p),Date.now()/1000));
    this.updateLeaves(world);
    this.updateSnacks(dt);
    this.sweepPlanes();
    this.updateResidents(world);
    this.updateStrollers(world);
    this.updateNpcs(world);
    this.updateCostco(world);
    this.updateRush(dt);
    this.updateCleaning(world);
    this.updateLapTimer();
    this.updateGateMark(performance.now());
    this.updatePolice(world);
    if (this.updatePoliceJets(world)) this.policeSeen = true; // S179：戰鬥機看得到你也算（通緝不退）
    this.updateGuards(dt);
    this.drawPeerPolice(dt);
    this.drawArmy(dt);
    this.updateDebris(dt);
    this.updateWanted(dt);
    this.updateTitanTheme();
    this.updateScouts(dt);
    this.updateHeli(dt);
    this.updatePlane(dt);
    this.updateBoats(dt);
    this.updateSeaCombat(dt);
    this.updateSeaLife(dt);
    this.updateCollapses();
    this.updateGrenades(dt);
    this.updateVends();
    this.updateLots();
    this.updateMazu();
    (this.clubObj?.userData.update as ((t: number) => void) | undefined)?.(performance.now() / 1000); // 夜店門口雨棚的跑馬燈
    this.updateBlackout(performance.now() / 1000);
    if (this.officeRoom && (this.inOfficeRoom || this.followSpot() === 'club')) updateOfficeRoom(this.officeRoom, performance.now() / 1000); // 夜店舞廳燈常駐（S185）
    if (this.beachView) this.beachView.update(Date.now() / 1000, this.nightness(), this.seaSunNow());
    this.portView?.update(Date.now() / 1000, this.mode === 'walk' && !!this.port && (inPort(this.port, this.eye) || !!this.seaLife?.warning));
    if (this.church) flickerCandles(this.church, performance.now() / 1000);
    if (this.doves.length) this.updateDoves();
    this.gondolaModel?.update(Date.now() / 1000);
    this.leisureModel?.update(performance.now() / 1000, this.mode === 'walk' ? this.eye : undefined);
    this.shrine?.update();
    this.pyramid?.update();
    this.updateSanctuary();
    // 燈號、車流用電腦時間（S32：每個分頁的燈號要一樣，performance.now 每個分頁從開啟時算起）
    const wall = Date.now() / 1000;
    if (PLAY) {
      this.updateSignals(wall);
    }
    // 車照跑：俯瞰、行走、詳細面板開著都一樣（環境，不是單）
    if (this.traffic && this.carGroups.length) {
      stepTraffic(this.traffic.state, world, wall, this.obstacles());
      this.placeCars();
    }
    // 車這格動完才算提示，跟按 F 時看到的車位置一致
    this.checkRunOver();
    this.updateCarHint();
    const label = this.hopHint() ?? this.costcoPromptLabel();
    if (label !== this.lastPromptLabel) {
      this.lastPromptLabel = label;
      this.events.promptLabel?.(label);
    }
    this.updateHopRecovery(dt);
    this.updateHopCrashCamera(dt);
    this.hopSickLeft=Math.max(0,this.hopSickLeft-dt);
    if(this.hopSickLeft>0&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){this.hopSway=Math.sin(now/360)*.018*this.hopNausea();this.camera.rotateZ(this.hopSway);}
    this.updateTowerHint();
    this.updateTreeDamage();
    const weatherShelter = this.home ? [
      { box: this.home.box, roof: HOME_H + 0.14 },
      { box: this.home.garage, roof: HOME_STORY + 0.16 }
    ] : [];
    const store = this.suburbs?.costco;
    if (store) weatherShelter.push({ box: store.inner, roof: COSTCO_WALL_H });
    this.weatherFx.update(dt, this.camera, this.weather, this.timeMix, weatherShelter);
    this.updateWeatherSurface(dt, weatherShelter);
    this.skyBodies.update(this.camera, this.atm.bodies, this.atm.night, Math.max(this.weather.rain, this.weather.snow * 0.6), this.timeMix);
    this.updateFireworks();
    this.updateCelebrations();
    // 整個畫面被別的東西蓋住（S130 公會）：照常模擬（車流主機、多人同步），只是不畫
    if (this.covered) {
      // 不畫
    } else if (this.pixelOn && this.pixel) {
      const follow = this.mode === 'walk' ? (this.seaCombat?.focus() ?? { x: this.eye.x, y: this.pixelHeight(this.eye, this.eye.y - EYE_HEIGHT), z: this.eye.z }) : this.following ? (this.peers.get(this.following.id)?.shown ?? null) : null;
      this.pixel.syncScenery(this.suburbs, this.leisure);
      this.pixel.syncTransit(this.railways, this.gondola);
      this.pixel.transit.frame(this.nightShown, follow);
      this.pixel.movers.frame(this.pixelVehicles(), this.nightShown);
      this.pixel.kaiju.frame(this.pixelKaiju(), this.nightShown, now);
      this.pixel.scars.frame([...this.pixelScarMarks.values()].map(p => ({ ...p, y: this.pixelHeight(p, p.y) })), this.scars ? [this.scars.pit, this.scars.rubble] : [], this.nightShown);
      this.pixel.scenery.frame(this.nightShown, follow, new Set(this.collapses.keys()));
      this.pixel.suburbRoads.frame(this.nightShown);
      this.pixel.shrine.sync(this.suburbs?.plazas.find(p => p.kind === 'shrine') ?? null, this.suburbs);
      this.pixel.shrine.setEma(this.emaHung);
      this.pixel.shrine.frame(this.nightShown, this.mode === 'walk' ? this.eye : null);
      this.pixel.airport.sync(this.highway?.airport ?? null, this.rail?.opening ?? null);
      this.pixel.airport.frame(this.nightShown, follow);
      this.pixel.sea.sync(this.suburbs);
      this.pixel.sea.frame(this.atm.bodies.sun, this.nightShown, this.pixel.center, this.timeMix, Date.now() / 1000);
      this.pixel.sites.sync(this.suburbs?.plazas ?? null);
      this.pixel.sites.frame(this.nightShown, this.mode === 'walk' ? { x: this.eye.x, z: this.eye.z, y: this.pixelHeight(this.eye, this.eye.y - EYE_HEIGHT) } : null, { lamps: this.lampsLit, candles: this.candlesLit, fire: !!this.mazu?.fire.visible, incense: this.incense.length });
      const reveal = this.springReveal;
      if (reveal && now >= reveal.until) this.springReveal = null;
      const cameraFollow = this.springReveal ? { ...this.springReveal.center, y: SPRING.water } : follow;
      this.pixel.frame(dt, this.pixelChars(), this.pixelCars(), this.airShadows(), cameraFollow, this.mode === 'walk', this.nightShown);
      this.pixelTrees ??= new PixelTrees(this.pixel.actors);
      this.pixelTrees.sync(this.suburbs, this.leisure, (p, y) => this.pixelHeight(p, y));
      this.pixelTrees.frame(this.nightShown, follow, undefined, this.treeDamage.destroyed);
      this.pixel.syncHighway(this.highway, this.railways);
      const ready = (key: string) => key === 'roads' ? this.pixel!.suburbRoads.ready : this.pixel!.scenery.ready(key) || this.pixel!.transit.ready(key);
      const replacements = [...sceneryMeshes(this.city,ready), ...sceneryMeshes(this.suburbGroup,ready), ...this.pixel.movers.sources, ...this.pixel.kaiju.sources, ...this.pixel.scars.sources, ...this.pixelCrowdSources()].filter(o=>o.visible);
      const swapped = [...(this.pixel.highway.ready ? hideSwapped(this.city) : []), ...replacements];
      for (const o of replacements) o.visible=false; // 有像素版的高架、軌道：3D 那份這格不畫，畫完一定放回
      try {
        // 2D 的車、人、船、天上的有自己的像素影子；軍艦在 2D 照 3D 畫，只給它圓影
        const ship: Blob[] = [];
        this.warshipBlob(ship);
        this.blobs.set(ship, this.nightShown);
        this.placeSun();
        this.renderPixel(this.pixel);
      } finally {
        showSwapped(swapped);
      }
      this.renderLabels(this.pixel.camera); // 招牌、名字、泡泡、標記照樣用 CSS2D，換鏡頭投影
    } else {
      this.blobs.mesh.visible = true;
      const refresh = this.placeSun();
      this.updateBlobs();
      const fogged = this.fogCull();
      // 重算大陰影圖的這格：會動的（沒標靜態那層的）暫時不投影子，不然它的影子留在重算那一刻的位置（使用者回報坦克、直升機的影子沒跟上）
      // 照 needsUpdate 判斷、不照 refresh：上一格中途拋例外（placeSun 之後、render 之前）時 needsUpdate 會留到這格，
      // refresh 是 false 照樣重算，會動的就被畫進去（2026-11-17 使用者回報飛機、軍艦地上留著形體影子）
      if (refresh || this.renderer.shadowMap.needsUpdate) {
        this.tagStatic(this.city);
        this.tagStatic(this.suburbGroup);
      }
      const muted = this.renderer.shadowMap.needsUpdate ? this.muteMovers() : [];
      // 舞廳燈開著、人在屋裡：全場光線暫時調暗（屋外照常；畫完放回，updateAtmosphere 才不會越乘越暗）
      const cooking = this.cookingView();
      const dark = cooking ? 0 : this.homeView?.darkness() ?? 0;
      const tint = cooking ? null : this.homeView?.tint() ?? null;
      const lights = [this.hemi.intensity, this.sun.intensity] as const;
      const colors = [this.hemi.color.clone(), this.hemi.groundColor.clone(), this.sun.color.clone()] as const;
      this.hemi.intensity *= 1 - dark;
      this.sun.intensity *= 1 - dark;
      if (tint) {
        // 舞廳燈的顏色：暗下來的屋裡整片染上去（EDM 每拍換色、打拍白閃），還要補一點亮度才看得出顏色
        this.hemi.intensity += tint.amount * 0.5;
        for (const c of [this.hemi.color, this.hemi.groundColor, this.sun.color]) c.lerp(tint.color, Math.min(1, tint.amount * 1.2));
      }
      this.applyCookingLighting();
      // 喝醉畫面晃（S185）：這格暫時把鏡頭繞視線轉一點、點點頭，畫完放回（不然滑鼠轉頭的角度會被越轉越歪）
      const sway = this.mode === 'walk' ? swayOf(drunkAt(this.drunk, now / 1000)) : 0;
      const camQ = sway ? this.camera.quaternion.clone() : null;
      if (sway) {
        const a = swayAngles(sway, now / 1000);
        this.camera.rotateZ(a.roll);
        this.camera.rotateX(a.pitch);
      }
      try {
        // 醉了：畫面扭曲、重影、模糊（drunkFx.ts，像 GTA 喝醉）；沒醉照常直接畫
        if (sway) (this.drunkFx ??= new DrunkFx()).render(this.renderer, this.scene, this.camera, sway, now / 1000);
        else this.renderer.render(this.scene, this.camera);
      } finally {
        if (camQ) this.camera.quaternion.copy(camQ);
        [this.hemi.intensity, this.sun.intensity] = lights;
        this.hemi.color.copy(colors[0]);
        this.hemi.groundColor.copy(colors[1]);
        this.sun.color.copy(colors[2]);
        for (const o of fogged) o.visible = true;
        for (const o of muted) o.castShadow = true;
      }
      this.renderLabels(this.camera);
    }
    flushStaleMaterials(now);
    this.emitKaijuHud();
    this.frames++;
    if (now - this.fpsSince >= 1000) {
      this.fps = Math.round((this.frames * 1000) / (now - this.fpsSince));
      this.frames = 0;
      this.fpsSince = now;
    }
  };
}
