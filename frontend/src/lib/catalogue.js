import { api } from './api';

/**
 * The shop's products and categories, held once for the whole app.
 *
 * Memory first, then localStorage, then the network. Home and Explore share the
 * same answer, and one request, instead of each asking the API every time they
 * open.
 */
const CACHE_KEY = 'timeless-baazar-catalogue';
const CACHE_VERSION = 1;

/** A price the shop changes reaches someone already browsing within this long. */
const FRESH_MS = 60 * 1000;

let memory = null;
let fetchedAt = 0;
let inFlight = null;
let generation = 0;

const readStorage = () => {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    return cached?.version === CACHE_VERSION ? cached : null;
  } catch {
    // Private windows and cleared site data both land here. Not an error.
    return null;
  }
};

/** Whatever is already on the phone, or null. */
export const peekCatalogue = () => {
  memory = memory ?? readStorage();
  return memory;
};

/** True when this visit has already heard from the API recently. */
export const catalogueIsFresh = () => Date.now() - fetchedAt < FRESH_MS;

/** The two answers `index.html` asked for while the app was downloading. */
const takeEarly = () => {
  const early = window.__early;
  delete window.__early;
  return early ? Promise.all(early) : Promise.reject(new Error('none'));
};

const ask = () =>
  Promise.all([
    // Public, so no sign-in token: waiting for one, and the extra permission
    // check browsers make when it is attached, only slows the shop down.
    api.get('/products?limit=100', { auth: false }),
    api.get('/categories', { auth: false }),
  ]);

export const fetchCatalogue = () => {
  if (inFlight) return inFlight;

  const mine = generation;
  const request = takeEarly()
    .catch(ask)
    .then(([{ products }, { categories }]) => {
      const next = { version: CACHE_VERSION, at: Date.now(), products, categories };
      // Edited while this was on its way: hand it over, but do not keep it.
      if (mine !== generation) return next;
      memory = next;
      fetchedAt = next.at;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(next));
      } catch {
        // Quota exceeded, or storage disabled. The app works without it.
      }
      return next;
    })
    .finally(() => {
      if (inFlight === request) inFlight = null;
    });
  inFlight = request;
  return request;
};

/** The owner just changed something, so the next screen must ask again. */
export const expireCatalogue = () => {
  generation += 1;
  fetchedAt = 0;
  inFlight = null;
};
