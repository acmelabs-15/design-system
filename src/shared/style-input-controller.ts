import type { ReadonlyAtom } from "@tanstack/lit-store";
import type { ReactiveElement } from "lit";
import { createOrderedStyleInputs } from "./ordered-style-inputs";
import type { ResponsiveInput } from "./responsive";
import { copyResponsiveInput, parseResponsiveAttribute, type ResponsiveAttributeDiagnostic } from "./responsive-input";
import { StoreSelector } from "./store-connection";
import { attachStyleInputTarget } from "./style-input-binding";
import { isAuthoredStyleScalar, isStyleScalar, type StyleDisplayMode, type StyleInputKey, type StyleScalar, type StyleSupports, styleInputSchema } from "./style-input-schema";

type Validators<Key extends StyleInputKey> = { [Property in Key]: (value: unknown, supports: StyleSupports) => ResponsiveInput<StyleScalar<Property>> };
type Entry<Key extends StyleInputKey> = { [Property in Key]: readonly [Property, Exclude<ResponsiveInput<StyleScalar<Property>>, undefined>] }[Key];
type Options<Key extends StyleInputKey> = Readonly<{
  supports: StyleSupports;
  displayModes?: readonly StyleDisplayMode[];
  diagnostic?: (diagnostic: ResponsiveAttributeDiagnostic & Readonly<{ property: Key; attribute: string }>) => void;
}>;

type StyleInputRules<Key extends StyleInputKey> = Readonly<{
  keys: ReadonlySet<Key>;
  attributes: ReadonlyMap<string, Key>;
  displayModes?: readonly StyleDisplayMode[];
  validators: Validators<Key>;
}>;
const classRules = new WeakMap<typeof ReactiveElement, StyleInputRules<StyleInputKey>>();

/**
 * Builds the rules at the first element of each class. Lit has the complete metadata of the class at that time.
 * A subclass never takes the rules of its parent, because it can add properties, style keys or display modes.
 * The rules live as long as the class, so nothing here may refer to an element or to its document.
 */
function styleInputRules<Key extends StyleInputKey>(hostClass: typeof ReactiveElement, properties: readonly Key[], displayModes?: readonly StyleDisplayMode[]): StyleInputRules<Key> {
  const known = classRules.get(hostClass);
  if (known) {
    return known as unknown as StyleInputRules<Key>;
  }
  const attributes = new Map<string, Key>();
  for (const property of properties) {
    if (!Object.hasOwn(styleInputSchema, property)) {
      throw new TypeError("Unknown style input: " + property);
    }
    if (hostClass.elementProperties.has(property)) {
      throw new TypeError("Style inputs must stay outside Lit property metadata: " + property);
    }
    attributes.set(styleInputSchema[property].attribute, property);
  }
  const modes = displayModes && Object.freeze([...displayModes]);
  const validators = Object.freeze(
    Object.fromEntries(
      properties.map((key) => [key, (value: unknown, supports: StyleSupports) => copyResponsiveInput(value, (leaf): leaf is StyleScalar<Key> => isAuthoredStyleScalar(key, leaf, supports, modes))]),
    ),
  ) as Validators<Key>;
  const rules: StyleInputRules<Key> = Object.freeze({ keys: new Set(properties), attributes, displayModes: modes, validators });
  classRules.set(hostClass, rules as unknown as StyleInputRules<StyleInputKey>);
  return rules;
}

/**
 * Construct once during host construction. Host accessors delegate to get/set; its composed
 * observedAttributes and attributeChangedCallback forward the schema's attribute names here.
 * Keep these accessors out of Lit property metadata so own-property order survives upgrade.
 * Property/attribute annotations for generated documentation belong to the host's declarations.
 * Every element of one class must pass the same properties and display modes.
 */
export class StyleInputController<Key extends StyleInputKey> {
  private readonly values: ReturnType<typeof createOrderedStyleInputs<Validators<Key>, StyleSupports>>;
  /** Shared by every element of the host class. */
  readonly rules: StyleInputRules<Key>;
  private readonly initialAttributes = new Map<string, string>();
  private readonly supports: StyleSupports;
  private readonly diagnostic: Options<Key>["diagnostic"];

  constructor(host: ReactiveElement, properties: readonly Key[], options: Options<Key>) {
    this.rules = styleInputRules(host.constructor as typeof ReactiveElement, properties, options.displayModes);
    this.supports = options.supports;
    this.diagnostic = options.diagnostic;
    this.values = createOrderedStyleInputs<Validators<Key>, StyleSupports>(this.rules.validators, this.supports);

    const own = Reflect.ownKeys(host)
      .filter((key): key is Key => typeof key === "string" && this.rules.keys.has(key as Key))
      .map((key) => {
        const descriptor = Object.getOwnPropertyDescriptor(host, key)!;
        if (!descriptor.configurable || !Object.hasOwn(descriptor, "value")) {
          throw new TypeError("Pre-upgrade style inputs must be configurable data properties: " + key);
        }
        return [key, descriptor.value] as const;
      });
    for (const attribute of host.attributes) {
      if (!this.rules.attributes.has(attribute.name)) {
        continue;
      }
      this.initialAttributes.set(attribute.name, attribute.value);
      this.readAttribute(attribute.name, attribute.value);
    }
    for (const [key, value] of own) {
      this.values.set(key, value);
    }
    for (const [key] of own) {
      Reflect.deleteProperty(host, key);
    }
    new StoreSelector(host, () => this.values.entries);
    attachStyleInputTarget(host, (inputs, previousKeys) => this.apply(inputs, previousKeys as readonly Key[]), this.rules.keys);
  }

  get entries(): ReadonlyAtom<readonly Entry<Key>[]> {
    return this.values.entries as unknown as ReadonlyAtom<readonly Entry<Key>[]>;
  }

  get<Property extends Key>(property: Property): ResponsiveInput<StyleScalar<Property>> {
    return this.values.get(property) as ResponsiveInput<StyleScalar<Property>>;
  }

  set(property: Key, value: unknown): void {
    this.values.set(property, value);
  }

  apply(inputs: Readonly<{ [Property in Key]?: unknown }>, previousKeys: readonly Key[] = []): readonly Key[] {
    return this.values.apply(inputs, previousKeys);
  }

  /** Returns false for attributes that belong to another host behavior. */
  attributeChanged(name: string, oldValue: string | null, value: string | null): boolean {
    if (!this.rules.attributes.has(name)) {
      return false;
    }
    // Each queued upgrade callback consumes only its own captured value. Reentrant changes can
    // arrive before other initial callbacks, or connect the host before an outer callback returns.
    if (oldValue === null && this.initialAttributes.get(name) === value) {
      this.initialAttributes.delete(name);
      return true;
    }
    this.readAttribute(name, value);
    return true;
  }

  private readAttribute(name: string, value: string | null): void {
    const property = this.rules.attributes.get(name)!;
    const scalar = (leaf: unknown): leaf is StyleScalar<Key> => isStyleScalar(property, leaf, this.supports, this.rules.displayModes);
    const result = parseResponsiveAttribute(value, scalar, { numbers: styleInputSchema[property].numeric !== "none" });
    this.values.set(property, result.value);
    if (result.diagnostic) {
      this.diagnostic?.({ ...result.diagnostic, property, attribute: name });
    }
  }
}
