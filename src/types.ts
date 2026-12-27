/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface StarProfile {
  id: string;
  name: string;
  englishName: string;
  country: string;
  avatar: string;
  tags: string[];
  style: string;
  specs: string;
  weapon: string; // Fictional/famous racket for star
  category: "singles" | "doubles";
}

export interface RacketForm {
  style: "Attacking" | "Defensive" | "Balanced";
  strength: string;
  experience: string;
  gameType?: "Singles" | "Doubles" | "Both";
}

export interface TacticsForm {
  userStyle: string;
  userType: string; // e.g. Left-handed, right-handed
  oppStyle: string;
  oppType: string; // e.g. Tall, Short, Slow, Fast
}

export interface QnaForm {
  category: string;
  struggle: string;
}
