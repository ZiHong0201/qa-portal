// Classes for a <Link> that holds a <PressFeedback /> (components/press-feedback):
// it shrinks a touch while pressed. Kept out of the client file so server
// pages can use it.
export const PRESSABLE =
  "group relative overflow-hidden transition-transform duration-100 active:scale-[0.98] select-none";
