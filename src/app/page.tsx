"use client";

import dynamic from "next/dynamic";

// The app routes on window.location.hash and reads localStorage, so it only runs in the browser.
const App = dynamic(() => import("@/components/App"), { ssr: false });

export default function Home() {
  return <App />;
}
