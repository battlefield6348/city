import type {HopTier,HopWeather} from './options';
import type { Position,Road,Route,Stop } from './roads';
import type { Destination,Phase,Quote } from './service';
export type HopView={roads:Road[];destinations:Destination[];position:Position;location:string;weather:HopWeather;available:boolean;rescuing:boolean;pending:boolean;error:string;notice:string;ride:null|{id:string;phase:Phase;destination:string;tier:HopTier;pickup:Stop;dropoff:Stop;pose:Position;route:Route;travel:number;seconds:number;reason:string;driver:string}};
export type HopQuote=Quote&{pickupSeconds:number;pickupLabel?:string};
