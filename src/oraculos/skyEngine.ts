import { Body, Ecliptic, EclipticGeoMoon, GeoVector, Illumination, MoonPhase, NextMoonQuarter, SearchMoonQuarter, SunPosition } from '../vendor/astronomy.js';

const SIGNS = ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'];
const QUARTERS = ['Lua nova', 'Quarto crescente', 'Lua cheia', 'Quarto minguante'];
const PLANETS: Array<[Body, string]> = [
  [Body.Mercury, 'Mercúrio'],
  [Body.Venus, 'Vênus'],
  [Body.Mars, 'Marte'],
  [Body.Jupiter, 'Júpiter'],
  [Body.Saturn, 'Saturno'],
];

export type MoonPhaseName = 'Lua nova' | 'Lua crescente' | 'Lua cheia' | 'Lua minguante';

export interface SkyResult {
  calculatedAt: string;
  phase: MoonPhaseName;
  /** Parte iluminada, de 0 a 100. */
  illumination: number;
  moonSign: string;
  sunSign: string;
  planets: Array<{ name: string; sign: string; retrograde: boolean }>;
  nextPhases: Array<{ name: string; date: string }>;
}

const signOf = (longitude: number) => SIGNS[Math.floor((((longitude % 360) + 360) % 360) / 30)];
const planetLongitude = (body: Body, date: Date) => Ecliptic(GeoVector(body, date, true)).elon;

export function phaseName(angle: number): MoonPhaseName {
  if (angle < 22.5 || angle >= 337.5) return 'Lua nova';
  if (angle < 157.5) return 'Lua crescente';
  if (angle < 202.5) return 'Lua cheia';
  return 'Lua minguante';
}

/** O céu de verdade no momento da consulta, por cálculo astronômico (zodíaco tropical). */
export function readSky(now: Date = new Date(), timezone = 'America/Sao_Paulo'): SkyResult {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat('pt-BR', { timeZone: timezone, dateStyle: 'short', timeStyle: 'short' });
  } catch {
    format = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  }
  const tomorrow = new Date(now.getTime() + 86_400_000);
  const nextPhases: SkyResult['nextPhases'] = [];
  for (let q = SearchMoonQuarter(now); nextPhases.length < 4; q = NextMoonQuarter(q)) {
    nextPhases.push({ name: QUARTERS[q.quarter], date: format.format(q.time.date) });
  }
  return {
    calculatedAt: now.toISOString(),
    phase: phaseName(MoonPhase(now)),
    illumination: Math.round(Illumination(Body.Moon, now).phase_fraction * 100),
    moonSign: signOf(EclipticGeoMoon(now).lon),
    sunSign: signOf(SunPosition(now).elon),
    planets: PLANETS.map(([body, name]) => {
      const today = planetLongitude(body, now);
      const step = ((planetLongitude(body, tomorrow) - today + 540) % 360) - 180;
      return { name, sign: signOf(today), retrograde: step < 0 };
    }),
    nextPhases,
  };
}
