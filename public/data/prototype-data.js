// ============================================================================
// 3D PROTOTYPE CARD — Section data for the Prototype panel
// Paste this into your SECTIONS_DATA object (or merge with your existing data.js)
// ============================================================================

const PROTOTYPE_SECTION_DATA = {
  prototype: {
    label: "Prototype · Interactive 3D",
    title: "3D Manufacturing Showcase",
    intro: "A browser-based digital twin that lets customers explore a motorcycle in 3D and see exactly which components are manufactured in-house.",
    colorClass: "panel--cyan",
    items: [
      {
        title: "Interactive Product Viewer",
        subtitle: "Exhaust / Silencer & Handlebar Manufacturing Highlights",
        status: "Prototype",
        desc: "Orbit, zoom and pan a full 3D motorcycle in any direction. Select the exhaust assembly or the handlebar and the rest of the bike fades away while the camera flies to the part, labelled as manufactured at our workshop.",
        features: [
          "Free 360° rotation with mouse, touch and trackpad",
          "One-click highlight of exhaust / silencer and handlebar assemblies",
          "Smooth camera fly-to with on-part callout labels",
          "Part search, zoom slider and reset view",
          "Runs in the browser — no plugins or app install",
          "Reusable for any CAD export (FBX / GLB)"
        ],
        tags: ["Three.js", "WebGL", "3D Visualisation", "Manufacturing", "Vanilla JS"],
        action: { id: "open-3d", text: "Launch Interactive 3D Viewer" }
      }
    ]
  }
};