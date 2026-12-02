import { mount } from "svelte";
import App from "./App.svelte";
import { startKeyboardInsetTracking } from "./lib/keyboard-inset";
import "./app.css";

// Keep bottom sheets above the on-screen keyboard.
startKeyboardInsetTracking();

const app = mount(App, {
  target: document.getElementById("app")!,
});

export default app;