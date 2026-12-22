/** Shared by the BigTextToggle (client) and the root layout (server). */
export const BIG_TEXT_KEY = "big-text";

/**
 * Runs in <head> before the page paints, so a saved big-text choice never
 * flashes small first. Wrapped in try/catch because some phones block
 * localStorage.
 */
export const BIG_TEXT_BOOT_SCRIPT = `try{if(localStorage.getItem("${BIG_TEXT_KEY}")==="1")document.documentElement.dataset.text="big"}catch(e){}`;
