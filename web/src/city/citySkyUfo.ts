// 城市裡自行出沒的 UFO。駕駛 UFO 與同城多人同步由 CityScene 的駕駛流程處理。
import type { Object3D } from 'three';
import type { Highway } from './highway';
import type { HomePigPen } from './homePigPen';
import type { District } from './layout';
import type { Resident } from './residents';
import { createSkyUfo, type SkyUfoController, type UfoPlayerAbductionPose, type UfoUpdateContext } from './skyUfo';
import { VOID_UFO_CHANCE } from './voidJunkyard';
import type { Point } from './walk';

type PlayerDestination = 'void' | 'labor' | 'city';

interface CitySkyUfoContext {
  districts: readonly Pick<District, 'x' | 'z' | 'width' | 'depth'>[];
  airport: Pick<NonNullable<Highway['airport']>, 'stand' | 'runway'> | null;
  residents: readonly Pick<Resident, 'id' | 'x' | 'z' | 'state'>[];
  infected: ReadonlySet<number>;
  pigPen: Pick<HomePigPen, 'center' | 'pigs'> | null;
  playerPos: UfoUpdateContext['playerPos'];
  onlinePlayers: number;
  canAbductPlayer: boolean;
  groundAt(point: Point): number;
  pigAbducted(id: number): void;
  npcAbducted(id: number, cityPoints: readonly Point[]): void;
  playerLocked(): void;
  liftPlayer(pose: UfoPlayerAbductionPose): void;
  playerAbducted(destination: PlayerDestination): void;
}

export class CitySkyUfo {
  private controller: SkyUfoController | null = null;
  private warned = false;
  private triggered = false;

  get poses(): Pick<SkyUfoController, 'abductionPose' | 'pigAbductionPose' | 'isNpcAbducted'> | null {
    return this.controller;
  }

  update(scene: Object3D, dt: number, ctx: CitySkyUfoContext) {
    if (!this.controller) {
      this.controller = createSkyUfo();
      scene.add(this.controller.root);
    }
    const ufo = this.controller;
    const cityPoints = ctx.districts.map((d) => ({ x: d.x + d.width * 0.5, z: d.z + d.depth * 0.5 }));
    let airportSpot: UfoUpdateContext['airportSpot'] = null;
    if (ctx.airport) {
      const { stand, runway } = ctx.airport;
      const p = stand ?? { x: (runway.a.x + runway.b.x) * 0.5, z: (runway.a.z + runway.b.z) * 0.5 };
      airportSpot = { x: p.x, z: p.z, y: ctx.groundAt(p) };
    }
    const npcs = ctx.residents
      .filter((p) => p.state !== 'down' && !ctx.infected.has(p.id))
      .map((p) => ({ id: p.id, x: p.x, z: p.z, get y() { return ctx.groundAt(p); } }));
    const pen = ctx.pigPen;
    const pigs = pen ? pen.pigs.map((p) => {
      const x = pen.center.x + p.x;
      const z = pen.center.z + p.z;
      return { id: p.id, x, z, get y() { return ctx.groundAt({ x, z }) + 0.03; } };
    }) : [];
    const { playerPos, onlinePlayers, canAbductPlayer } = ctx;
    ufo.update(dt, { anchor: { x: playerPos.x, z: playerPos.z }, cityPoints, airportSpot, npcs, pigs, onlinePlayers, canAbductPlayer, playerPos });

    const pig = ufo.consumeAbductedPig();
    if (pig !== null) ctx.pigAbducted(pig);
    const npc = ufo.consumeAbductedNpc();
    if (npc !== null) ctx.npcAbducted(npc, cityPoints);

    const pose = ufo.playerAbductionPose();
    if (!pose) {
      this.warned = this.triggered = false;
      return;
    }
    if (!this.warned) {
      this.warned = true;
      ctx.playerLocked();
    }
    if (pose.stage === 'lifting') {
      ctx.liftPlayer(pose);
    } else if (pose.stage === 'done' && !this.triggered) {
      this.triggered = true;
      const r = Math.random();
      ctx.playerAbducted(r < VOID_UFO_CHANCE ? 'void' : r < 0.7 ? 'labor' : 'city');
    }
  }

  dispose() {
    this.controller?.dispose();
    this.controller = null;
    this.warned = this.triggered = false;
  }
}
