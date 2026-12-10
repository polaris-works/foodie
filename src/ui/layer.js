import { $ } from '#ui/context';

// The modal layers: the sheets, What's new and the account screens (LYR-1). A layer makes the rest of
// the page inert, keeps Tab inside it, closes with Escape and Back, and gives the focus back.
const BACKGROUND = '.skip-link, .app-header, main, .fab, .nav-bar, #toast';
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

// The open layers, the top one last: { layer, close, trigger, pushed }.
const stack = [];
// The popstate of the Back that a close of ours asked for: it changes nothing else.
let popping = false;

const setInert = (inert) => document.querySelectorAll(BACKGROUND).forEach((node) => (node.inert = inert));

const shows = (node) => node?.isConnected && node !== document.body && node.getClientRects().length > 0;

export const openLayer = (layer, { close, focus }) => {
  if (!stack.some((entry) => entry.layer === layer)) {
    stack.push({ layer, close, trigger: document.activeElement, pushed: true });
    setInert(true);
    // An entry of its own with the same address: Back closes the layer and the view stays.
    history.pushState({ sheet: true }, '');
  }
  layer.hidden = false;
  focus.focus();
};

export const closeLayer = (layer) => {
  const index = stack.findIndex((entry) => entry.layer === layer);
  if (index === -1) return;
  const [{ trigger, pushed }] = stack.splice(index, 1);
  if (!stack.length) setInert(false);
  if (pushed) {
    popping = true;
    history.back();
  }
  // A render can replace the control with a new node of the same id.
  const back = trigger?.isConnected || !trigger?.id ? trigger : document.getElementById(trigger.id);
  if (shows(back)) back.focus();
  else $('title').focus();
};

// Registered at import, so before the popstate of the router: the router never sees these.
window.addEventListener('popstate', (event) => {
  if (popping) {
    popping = false;
    event.stopImmediatePropagation();
    return;
  }
  const top = stack.at(-1);
  if (!top) return;
  event.stopImmediatePropagation();
  top.pushed = false;
  top.close();
  // A layer that does not close (an account screen that must stay) goes forward to its own entry
  // again: a push inside popstate would add an entry (UX NAV-4).
  if (stack.includes(top)) {
    top.pushed = true;
    popping = true;
    history.forward();
  }
});

document.addEventListener('keydown', (event) => {
  const top = stack.at(-1);
  if (!top) return;
  if (event.key === 'Escape') {
    event.stopImmediatePropagation();
    top.close();
    return;
  }
  if (event.key !== 'Tab') return;
  const nodes = [...top.layer.querySelectorAll(FOCUSABLE)].filter((node) => !node.disabled && shows(node));
  if (!nodes.length) return;
  const first = nodes[0];
  const last = nodes.at(-1);
  const inside = top.layer.contains(document.activeElement);
  if (event.shiftKey && (!inside || document.activeElement === first)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
    event.preventDefault();
    first.focus();
  }
});
