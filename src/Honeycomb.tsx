"use client";
/**
 * <Honeycomb> — intégration React de honeycomb-grid.js pour un projet @codegouvfr/react-dsfr.
 *
 *   <Honeycomb
 *     cells={cells}                         // mémoïsez-les (useMemo) pour éviter de redessiner
 *     syncGroup="qualif"                    // même nom = survol synchronisé
 *     onNavigate={(href) => router.push(href)}
 *     renderTooltip={(cell) => <Badge severity="error" small>{cell.status}</Badge>}
 *     ariaLabel="Résultats de la qualif desktop"
 *   />
 *
 * Fonctionne en SSR (Next.js App Router ou Pages) : la grille n'est créée qu'au montage.
 */
import { useEffect, useRef, type ReactNode, type CSSProperties } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  HoneycombGrid,
  type HoneycombCell,
  type HoneycombOptions,
  type HoneycombListener,
} from "./honeycomb-grid";

export type HoneycombProps<TData = unknown> = Omit<HoneycombOptions<TData>, "tooltipContent" | "cells"> & {
  cells: HoneycombCell<TData>[];
  /** Grilles portant le même nom : survol synchronisé (plusieurs groupes possibles). */
  syncGroup?: string;
  /** Navigation applicative (router.push…) au lieu d'un rechargement de page.
   *  Ctrl/Cmd/Maj + clic et clic molette ouvrent toujours un nouvel onglet. */
  onNavigate?: (href: string, cell: HoneycombCell<TData>, index: number) => void;
  /** Contenu React de l'infobulle (composants react-dsfr acceptés). */
  renderTooltip?: (cell: HoneycombCell<TData>, index: number) => ReactNode;
  onOpen?: HoneycombListener<TData>;
  onSelect?: HoneycombListener<TData>;
  onHover?: HoneycombListener<TData>;
  /** Accès à l'instance (focus, highlight…). */
  gridRef?: (grid: HoneycombGrid<TData> | null) => void;
  className?: string;
  style?: CSSProperties;
};

/** Lit une fonction uniquement si elle est une prop propre (insensible à une pollution d'Object.prototype). */
function ownFn<F extends (...args: never[]) => unknown>(obj: object, key: string): F | undefined {
  const v = Object.prototype.hasOwnProperty.call(obj, key) ? (obj as Record<string, unknown>)[key] : undefined;
  return typeof v === "function" ? (v as F) : undefined;
}

/** Lit une valeur uniquement si elle est une prop propre. */
const ownVal = (obj: object, key: string): unknown =>
  Object.prototype.hasOwnProperty.call(obj, key) ? (obj as Record<string, unknown>)[key] : undefined;

/** Retire les valeurs undefined (une prop absente ne doit pas écraser une valeur par défaut). */
const clean = <T extends object>(o: T): Partial<T> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

// ——— Groupes de synchronisation partagés entre composants ———
const groups = new Map<string, { grids: Set<HoneycombGrid<any>>; unsync: () => void }>();

function joinGroup(name: string, grid: HoneycombGrid<any>) {
  const g = groups.get(name) ?? { grids: new Set(), unsync: () => {} };
  g.unsync();
  g.grids.add(grid);
  g.unsync = HoneycombGrid.sync([...g.grids]);
  groups.set(name, g);
}

function leaveGroup(name: string, grid: HoneycombGrid<any>) {
  const g = groups.get(name);
  if (!g) return;
  g.unsync();
  g.grids.delete(grid);
  if (g.grids.size) g.unsync = HoneycombGrid.sync([...g.grids]);
  else groups.delete(name);
}

export function Honeycomb<TData = unknown>(props: HoneycombProps<TData>) {
  const {
    cells, syncGroup: _sg, onNavigate, renderTooltip, onOpen, onSelect, onHover, gridRef,
    className, style, ...options
  } = props;
  const syncGroup = ownVal(props, "syncGroup");
  const count = ownVal(options, "count") as number | undefined;

  const hostRef = useRef<HTMLDivElement>(null);
  const gridInst = useRef<HoneycombGrid<TData> | null>(null);
  // dernières valeurs des callbacks, sans recréer la grille à chaque rendu
  const latest = useRef(props);
  latest.current = props;
  const optsRef = useRef(options);
  optsRef.current = options;

  // Création au montage, destruction au démontage (compatible StrictMode)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // infobulle rendue par React dans un conteneur détaché (texte échappé par React)
    let tipRoot: Root | null = null;
    const tipHost = document.createElement("div");

    const initial: HoneycombOptions<TData> = {
      ...clean(optsRef.current),
      cells: latest.current.cells,
      tooltipContent: (cell: HoneycombCell<TData>, index: number) => {
        const render = ownFn<NonNullable<HoneycombProps<TData>["renderTooltip"]>>(latest.current, "renderTooltip");
        if (!render) return cell.tooltip ?? cell.title ?? (cell.label != null ? String(cell.label) : null);
        tipRoot ??= createRoot(tipHost);
        flushSync(() => tipRoot!.render(render(cell, index)));
        return tipHost;
      },
    };
    const grid = new HoneycombGrid<TData>(host, initial);
    gridInst.current = grid;

    const offs = [
      grid.on("hover", (i, c, e) => ownFn<HoneycombListener<TData>>(latest.current, "onHover")?.(i, c, e)),
      grid.on("select", (i, c, e) => ownFn<HoneycombListener<TData>>(latest.current, "onSelect")?.(i, c, e)),
      grid.on("open", (i, c, e) => {
        ownFn<HoneycombListener<TData>>(latest.current, "onOpen")?.(i, c, e);
        const nav = ownFn<NonNullable<HoneycombProps<TData>["onNavigate"]>>(latest.current, "onNavigate");
        if (!nav || i === null || !c || !e || e.defaultPrevented) return;
        const me = e as MouseEvent;
        if (me.ctrlKey || me.metaKey || me.shiftKey || me.button === 1 || ownVal(optsRef.current, "linkTarget")) return;
        // URL déjà filtrée par la librairie : on relit l'attribut posé sur la cellule
        const href = host.querySelector(`.hc-cell[data-index="${i}"]`)?.getAttribute("href");
        if (!href) return;
        e.preventDefault();
        nav(href, c, i);
      }),
    ];
    ownFn<NonNullable<HoneycombProps<TData>["gridRef"]>>(latest.current, "gridRef")?.(grid);

    return () => {
      offs.forEach((off) => off());
      ownFn<NonNullable<HoneycombProps<TData>["gridRef"]>>(latest.current, "gridRef")?.(null);
      grid.destroy();
      gridInst.current = null;
      // démontage différé : React interdit de démonter une racine pendant un rendu
      const r = tipRoot;
      if (r) setTimeout(() => r.unmount(), 0);
    };
  }, []);

  // Groupe de synchronisation
  useEffect(() => {
    const grid = gridInst.current;
    if (!grid || typeof syncGroup !== "string" || !syncGroup) return;
    joinGroup(syncGroup, grid);
    return () => leaveGroup(syncGroup, grid);
  }, [syncGroup]);

  // Données des cellules
  useEffect(() => {
    gridInst.current?.setOptions(count != null ? { cells, count } : { cells });
  }, [cells, count]);

  // Options d'affichage (comparées par valeur pour ne redessiner que si elles changent)
  const optionsKey = JSON.stringify(options, (_k, v) => (typeof v === "function" ? undefined : v));
  useEffect(() => {
    if (gridInst.current) gridInst.current.setOptions(clean(options) as HoneycombOptions<TData>);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsKey]);

  return <div ref={hostRef} className={className} style={style} />;
}

export default Honeycomb;
