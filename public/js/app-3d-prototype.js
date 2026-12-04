// ============================================================================
// 3D PROTOTYPE CARD — App.js additions
// Paste this inside your DOMContentLoaded listener, after the cards.forEach block
// ============================================================================

// "Explore in 3D" card button → open the 3D viewer directly
const explore3dBtn = document.getElementById("explore-3d-btn");
if (explore3dBtn) {
  explore3dBtn.addEventListener("click", e => {
    e.stopPropagation();
    e.preventDefault();
    if (window.PrototypeViewer) window.PrototypeViewer.open();
  });
}

// "Launch Interactive 3D Viewer" panel button → open the 3D viewer
// Add this inside your openSection() function, in the [data-action="open-3d"] handler:
/*
    panelItems.querySelectorAll('[data-action="open-3d"]').forEach(btn => {
      btn.addEventListener("click", () => {
        if (window.PrototypeViewer) return window.PrototypeViewer.open();
        let note = btn.nextElementSibling;
        if (!note || !note.classList.contains("item__note")) {
          note = document.createElement("p");
          note.className = "item__note";
          btn.after(note);
        }
        note.textContent = location.protocol === "file:"
          ? "The 3D viewer needs a local web server — it can't run from a file:// address. Run `npx serve public` in the project folder."
          : "The 3D engine (three.js from cdn.jsdelivr.net) didn't load. Check your internet connection or ad-blocker, then reload. Details are in the browser console (F12).";
      });
    });
*/