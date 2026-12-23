/**
 * A form hides its own properties behind controls with such names. The unit DOM does not do that, so this does it here.
 * It ends an endless walk between the form and its control with an error.
 */
export function hideBehind(control: Element, form: Element, ...names: string[]) {
  let reads = 0;
  const get = () => {
    if (++reads > 100) {
      throw new Error("Endless walk between a form and its control");
    }
    return control;
  };
  for (const name of names) {
    Object.defineProperty(form, name, { get });
  }
}
