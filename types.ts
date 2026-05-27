
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

export interface ComponentData {
  id: number;
  name: string;
  reasoning: string;
  htmlCode: string; // The specific HTML code for THIS section only
  timestamp: number;
}

export interface VisualCritique {
  scoreA: number;
  scoreB: number;
  critiqueA: string;
  critiqueB: string;
  verdict: string;
  winner: 'A' | 'B' | 'Draw';
}

export interface CandidateState {
  buffer: string;
  data: ComponentData | null;
}
