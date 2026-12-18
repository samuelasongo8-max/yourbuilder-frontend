import { useEffect, useState } from "react";
import workspaceVideoUrl from "../../assets/community/8632485-uhd_2160_3840_25fps.mp4";
import secondWorkspaceVideoUrl from "../../assets/second video.mp4";
import yourBuilderLogoUrl from "../../assets/community/logo.PNG?url";

if (typeof window !== "undefined") window.YB_WORKSPACE_VIDEO_URL = workspaceVideoUrl;
if (typeof window !== "undefined") window.YB_SECOND_WORKSPACE_VIDEO_URL = secondWorkspaceVideoUrl;
if (typeof window !== "undefined") window.YB_YOURBUILDER_LOGO_URL = yourBuilderLogoUrl;
if (typeof window !== "undefined") window.YB_DEV_DIAGNOSTICS = import.meta.env.DEV;

const scripts = [
  "/js/premium-subpage-diagnostics.js",
  "/js/backend-api.js",
  "/js/community-stories-data.js",
  "/js/community-updates.js",
  "/templates/registry.js",
  "/templates/content-normalizer.js",
  "/templates/nonprofit/free/dashboard.js",
  "/templates/nonprofit/premium/dashboard.js",
  "/templates/dashboard-configs.js",
  "/templates/template-data.js",
  "/js/template-dashboard.js",
  "/js/app.js"
];

const loadedScripts = new Map();
let startupPromise;

function loadScript(src) {
  if (loadedScripts.has(src)) return loadedScripts.get(src);

  const promise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load application script: ${src}`));
    document.head.appendChild(script);
  });

  loadedScripts.set(src, promise);
  return promise;
}

function startLegacyBuilder() {
  if (!startupPromise) {
    startupPromise = scripts.reduce(
      (pending, src) => pending.then(() => loadScript(src)),
      Promise.resolve()
    );
  }
  return startupPromise;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    startLegacyBuilder()
      .catch(cause => {
        if (active) setError(cause.message || "The website builder could not start.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      {loading && <p className="app-startup-status" role="status">Starting YourBuilder…</p>}
      {error && <p className="app-startup-error" role="alert">{error}</p>}
      <div id="app" />
    </>
  );
}
