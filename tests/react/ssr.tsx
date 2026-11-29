// Rendu serveur avec des données hostiles : le HTML produit ne doit contenir aucune donnée.
import { renderToString } from "react-dom/server";
import { Honeycomb } from "../../src/Honeycomb";

export function render(): string {
  return renderToString(
    <Honeycomb cells={[{ label: "<img src=x onerror=alert(1)>", title: "</div><script>alert(1)</script>", href: "javascript:alert(1)" }]}
      ariaLabel={'"><script>alert(1)</script>'} />,
  );
}
