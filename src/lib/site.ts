/** Site-wide settings shared by the layout and pages. */

export type SocialLink = {
  label: string;
  href: string;
};

/** Social profiles linked from the footer, in display order. Add a network here. */
export const SOCIAL: SocialLink[] = [
  { label: "Instagram", href: "https://www.instagram.com/jl_racing_lines/" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/jos%C3%A9-luis-nicol%C3%A1s-rubio/" },
];
