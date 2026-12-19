// Phones show password, card and address buttons above the keyboard when the
// browser or a password manager thinks a field can be filled. MIMO has no
// such fields (sign-in goes through Google or ArjenHub), so every text box
// opts out.
export const NO_FILL = {
  autoComplete: "off",
  "data-1p-ignore": "true",
  "data-lpignore": "true",
  "data-bwignore": "true",
  "data-form-type": "other",
} as const;
