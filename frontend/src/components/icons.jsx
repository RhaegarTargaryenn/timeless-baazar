/**
 * The app's icon set, for the shop and the admin panel.
 *
 * Every icon comes from here, so changing the set is one line: point the
 * two exports below at another file in `iconSets/`. The names are this app's own vocabulary, not
 * the icon set's.
 *
 * Lines are thin (1.5 on a 24 grid). `weight="fill"` gives the filled drawing
 * where a set has one: the selected tab uses it.
 *
 * `Loader2` is the in-button spinner and still needs `animate-spin`.
 */
export * from './iconSets/solar';

/** Same drawing under a second name; the words beside it make the difference. */
export {
  Basket as ShoppingCart,
  Basket as ShoppingBag,
  Package as PackageX,
  Search as SearchX,
  Mail as MailCheck,
} from './iconSets/solar';
