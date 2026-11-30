// CustomSelect renders its search input in a portal on document.body, but React
// still bubbles the keydown through the component tree to the form. The old
// guard looked for ".custom-select", a class the component never uses, so
// Enter inside a select's search advanced the step.
const SELECT_AREAS = [
  ".custom-select-container",
  ".custom-select-search",
  ".custom-select-portal-wrapper",
  "[role='combobox']",
  "[role='listbox']",
].join(", ");

export function shouldSkipEnterAdvance(target) {
  if (!target) return true;
  if (target.tagName === "TEXTAREA") return true;
  return typeof target.closest === "function" && target.closest(SELECT_AREAS) !== null;
}
