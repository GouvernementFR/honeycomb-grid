// Application de test : react-dsfr + <Honeycomb>, avec des données saines et des données hostiles.
import { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { startReactDsfr } from "@codegouvfr/react-dsfr/spa";
import { useIsDark } from "@codegouvfr/react-dsfr/useIsDark";
import { Badge } from "@codegouvfr/react-dsfr/Badge";
import "@codegouvfr/react-dsfr/main.css";
import "../../src/honeycomb-grid.css";
import { Honeycomb } from "../../src/Honeycomb";
import type { HoneycombCell } from "../../src/honeycomb-grid";

startReactDsfr({ defaultColorScheme: "light", trustedTypesPolicyName: "react-dsfr" });
const w = window as unknown as { pw: number; navs: string[] };
w.pw = 0; w.navs = [];

const hostile = [
  { label: "<img src=x onerror=window.pw++>", title: "<script>window.pw++</script>", href: "javascript:window.pw++" },
  { label: 2, href: "//evil.example/phishing", fill: "url(/exfil)" },
  { label: 3, href: "data:text/html,<script>parent.pw++</script>" },
] as unknown as HoneycombCell[];

function App() {
  const { isDark, setIsDark } = useIsDark();
  const [show, setShow] = useState(true);
  const cells = useMemo<HoneycombCell[]>(() => Array.from({ length: 24 }, (_, i) => ({
    label: i + 1, tone: i === 3 ? "error" : "success", href: `/tests/${i + 1}`, title: `Test ${i + 1}`,
  })), []);
  return (
    <main className="fr-container">
      <button id="dark" onClick={() => setIsDark(!isDark)}>Thème</button>
      <button id="toggle" onClick={() => setShow(!show)}>Afficher</button>
      {show && <>
        <div id="a"><Honeycomb cells={cells} syncGroup="comparaison" injectStyles={false} ariaLabel="Desktop"
          onNavigate={(h) => w.navs.push(h)}
          renderTooltip={(c) => <Badge severity={c.tone === "error" ? "error" : "success"} small>{c.title ?? ""}</Badge>} /></div>
        <div id="b"><Honeycomb cells={cells} syncGroup="comparaison" injectStyles={false} ariaLabel="Mobile" /></div>
        <div id="c"><Honeycomb cells={cells} syncGroup="autre" injectStyles={false} ariaLabel="Autre" /></div>
        <div id="h"><Honeycomb cells={hostile} injectStyles={false} ariaLabel="Hostile" onNavigate={(h) => w.navs.push(h)}
          renderTooltip={(c) => <span className="tip">{c.title ?? String(c.label ?? "")}</span>} /></div>
      </>}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
