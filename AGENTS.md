<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep overview map nodes and review-queue associations in a browser-safe data module so map selection and alerts share one source of truth.
- Treat overview alerts as read-only synthetic review items, not operational commands or live tracking.
- Keep maintenance sensor-to-system review rules in a browser-safe pure TypeScript module shared by the viewer and tests; component lifetime must not be inferred from vehicle RUL.
- Keep army equipment profiles and selection resets in a browser-safe shared module; original vehicles stay unclassified while additional equipment fleets are separate illustrative fixtures, so changing categories cannot relabel source metrics. Procedural category silhouettes are not manufacturer CAD.
- Generate maintenance AI drafts only from server-owned equipment fixtures via a same-origin, rate-limited streaming route; persist gateway access blocks in a service-only table, never write maintenance data, and remount/cancel drafts on category changes to prevent stale attribution.
- Lazy-load the maintenance WebGL scene behind ClientOnly while preserving the page's SSR; use demand rendering, cloned GLB materials, and CSS-defined sRGB tokens to keep rendering isolated and economical.
- Store downloaded 3D media through Lovable Assets and keep source/license records alongside model pointers; generic model regions are illustrative rather than manufacturer geometry.
- Keep fuel inventory rules in a browser-safe pure module shared by the What-if view and tests; separate hypothetical stock/receipts from immutable source demand and cumulative-capacity comparisons to avoid presenting assumptions as measured data.
- Keep edge-network simulation in a browser-safe pure reducer shared with tests; preserve original aggregates separately, deduplicate synthetic snapshot queues, and retain comparison conflicts without performing transport or operational writes.
- Keep investigation objects, original anomaly associations and session-only review transitions in a browser-safe pure module shared by the workbench and tests; graph edges represent provenance, not causality, and review actions never write operational data.
- Keep cross-scenario coupling in a browser-safe pure module shared with tests; reuse daily inventory balances, preserve source metrics, and label all cross-domain coefficients and normalization proxies as illustrative assumptions rather than calibrated causality.
