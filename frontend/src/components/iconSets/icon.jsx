import React from 'react';

/**
 * One icon: a thin line drawing, and for the few that can be "selected" (the
 * tabs) a filled one, shown with `weight="fill"`.
 *
 * `1em` keeps the Tailwind `w-*` / `h-*` at each call site in charge of size.
 * The markup is ours, from the generated files beside this one, never a user's.
 */
export const icon = (line, fill) =>
  function Icon({ weight, ...props }) {
    return (
      <svg
        viewBox="0 0 24 24"
        width="1em"
        height="1em"
        fill="none"
        aria-hidden="true"
        {...props}
        dangerouslySetInnerHTML={{ __html: weight === 'fill' && fill ? fill : line }}
      />
    );
  };
