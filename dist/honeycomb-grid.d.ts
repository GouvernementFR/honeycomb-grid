/*! honeycomb-grid | Licence Ouverte Etalab 2.0 (SPDX-License-Identifier: etalab-2.0)
 * Généré par scripts/build.mjs depuis src/honeycomb-grid.d.ts : ne pas modifier à la main. */
/** Types de honeycomb-grid.js */

export type DsfrSystemTone = 'success' | 'error' | 'warning' | 'info';
export type DsfrIllustrativeTone =
  | 'green-tilleul-verveine' | 'green-bourgeon' | 'green-emeraude' | 'green-menthe' | 'green-archipel'
  | 'blue-ecume' | 'blue-cumulus' | 'purple-glycine' | 'pink-macaron' | 'pink-tuile'
  | 'yellow-tournesol' | 'yellow-moutarde' | 'orange-terre-battue' | 'brown-cafe-creme'
  | 'brown-caramel' | 'brown-opera' | 'beige-gris-galet';
export type DsfrTone = DsfrSystemTone | 'grey' | DsfrIllustrativeTone;
export type HoneycombSymbol = 'check' | 'cross' | 'warning' | 'info' | 'dash' | 'none';

export interface HoneycombCell<TData = unknown> {
  label?: string | number;
  tone?: DsfrTone;
  /** Couleur filtrée : hex, rgb()/hsl()…, nom de couleur ou var(--…) */
  fill?: string;
  fillHover?: string;
  textColor?: string;
  /** Nom accessible complet (prioritaire sur « libellé, statut ») */
  title?: string;
  /** Statut ajouté au nom accessible (sinon dérivé du ton via toneLabels) */
  status?: string;
  tooltip?: string;
  /**
   * Lien de la cellule, filtré par allowedProtocols / allowedOrigins avant d'être posé.
   * Les écouteurs et tooltipContent reçoivent le lien filtré (absent s'il a été refusé) ;
   * getCell() rend la donnée brute : ne jamais naviguer vers getCell(i).href sans la filtrer.
   */
  href?: string;
  symbol?: HoneycombSymbol;
  data?: TData;
}

export interface HoneycombHighlight {
  scale?: number;
  hoverFill?: boolean;
  brightness?: number;
  shadow?: string | false;
  borderWidth?: number | null;
  dimOthers?: number | false;
  duration?: number;
}

export interface HoneycombOptions<TData = unknown> {
  count?: number;
  ratio?: number;
  maxColumns?: number | null;
  maxRows?: number | null;
  cellRadius?: number;
  cellWidth?: number | null;
  minCellWidth?: number;
  gap?: number;
  borderColor?: 'text' | string;
  borderWidth?: number;
  defaultTone?: DsfrTone;
  defaultFill?: string | null;
  defaultTextColor?: string | null;
  fontSize?: number | null;
  fontFamily?: string | null;
  fontWeight?: number;
  responsive?: boolean;
  wrapToContainer?: boolean;
  tooltip?: boolean | 'native';
  tooltipContent?: ((cell: HoneycombCell<TData>, index: number) => string | Node | null | undefined) | null;
  ariaLabel?: string;
  describedBy?: string | null;
  keyboardHint?: string | false;
  symbols?: boolean;
  toneLabels?: Partial<Record<DsfrTone, string>>;
  interaction?: 'auto' | 'hover' | 'tap';
  href?: ((cell: HoneycombCell<TData>, index: number) => string | null | undefined) | null;
  linkTarget?: string | null;
  allowedProtocols?: string[];
  /** 'self' et/ou origines complètes ; null = toutes */
  allowedOrigins?: string[] | null;
  /** Nombre maximal de cellules (5000 par défaut, plafonné à 20 000) */
  maxCount?: number;
  cspNonce?: string | null;
  injectStyles?: boolean;
  highlight?: HoneycombHighlight;
  cells?: HoneycombCell<TData>[];
}

export type HoneycombListener<TData = unknown> =
  (index: number | null, cell: HoneycombCell<TData> | null, event?: Event | null) => void;

export interface HoneycombConstructorOptions<TData = unknown> extends HoneycombOptions<TData> {
  onOpen?: HoneycombListener<TData>;
  onSelect?: HoneycombListener<TData>;
  onHover?: HoneycombListener<TData>;
}

export declare class HoneycombGrid<TData = unknown> {
  constructor(container: string | Element, options?: HoneycombConstructorOptions<TData>);
  static cspNonce: string | null;
  static sync(...grids: (HoneycombGrid<any> | HoneycombGrid<any>[])[]): () => void;
  readonly container: Element;
  readonly svg: SVGSVGElement;
  readonly columns: number;
  readonly rows: number;
  readonly count: number;
  readonly activeIndex: number | null;
  readonly cellWidth: number;
  setOptions(options: HoneycombOptions<TData>): this;
  setCount(n: number): this;
  setCells(cells: HoneycombCell<TData>[]): this;
  setCell(index: number, patch: Partial<HoneycombCell<TData>>): this;
  /** Données brutes de la cellule (href non filtré) */
  getCell(index: number): HoneycombCell<TData>;
  focus(index: number): this;
  highlight(index: number | null): this;
  clearHighlight(): this;
  on(type: 'hover' | 'select' | 'open', fn: HoneycombListener<TData>): () => void;
  syncWith(...others: HoneycombGrid<any>[]): () => void;
  render(): void;
  destroy(): void;
}

export declare const DSFR_SYSTEM_TONES: DsfrSystemTone[];
export declare const DSFR_ILLUSTRATIVE_TONES: DsfrIllustrativeTone[];
export declare const DSFR_TONES: DsfrTone[];
export declare const SYMBOLS: Record<Exclude<HoneycombSymbol, 'none'>, string>;
export declare const TONE_SYMBOL: Record<DsfrSystemTone | 'grey', HoneycombSymbol>;
export declare const HONEYCOMB_CSS: string;
export declare function dsfrTone(tone: DsfrTone): { fill: string; fillHover: string; text: string } | null;
export declare function computeLayout(count: number, opts?: { ratio?: number; maxColumns?: number | null; maxRows?: number | null }): { columns: number; rows: number };
export declare function safeColor(value: unknown): string | null;
export declare function safeHref(href: unknown, allowed?: string[], origins?: string[] | null): string | null;
export default HoneycombGrid;
