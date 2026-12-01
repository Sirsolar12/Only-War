/**
 * Minimal Foundry VTT v14 runtime mock for Node unit tests of TypeDataModels and Document classes.
 */

class MockDataField {
  constructor(options = {}) {
    this.options = options;
    this.required = options.required ?? false;
    this.nullable = options.nullable ?? true;
    this.gmOnly = options.gmOnly ?? false;
  }

  getInitialValue() {
    if ("initial" in this.options) {
      return typeof this.options.initial === "function"
        ? this.options.initial()
        : structuredClone(this.options.initial);
    }
    return this.nullable ? null : undefined;
  }
}

class NumberField extends MockDataField {
  constructor(options = {}) {
    super({ nullable: true, ...options });
  }
  getInitialValue() {
    if ("initial" in this.options) return this.options.initial;
    return this.options.nullable === false ? 0 : null;
  }
}

class StringField extends MockDataField {
  constructor(options = {}) {
    super({ nullable: false, initial: "", ...options });
  }
}

class BooleanField extends MockDataField {
  constructor(options = {}) {
    super({ nullable: false, initial: false, ...options });
  }
}

class HTMLField extends StringField {}

class DocumentIdField extends MockDataField {
  constructor(options = {}) {
    super({ nullable: true, initial: null, ...options });
  }
}

class DocumentUUIDField extends MockDataField {
  constructor(options = {}) {
    super({ nullable: true, initial: null, ...options });
  }
}

class ArrayField extends MockDataField {
  constructor(element, options = {}) {
    super({ nullable: false, initial: [], ...options });
    this.element = element;
  }
  getInitialValue() {
    return Array.isArray(this.options.initial) ? structuredClone(this.options.initial) : [];
  }
}

class SetField extends MockDataField {
  constructor(element, options = {}) {
    super({ nullable: false, ...options });
    this.element = element;
  }
  getInitialValue() {
    return new Set(this.options.initial ?? []);
  }
}

class TypedObjectField extends MockDataField {
  constructor(element, options = {}) {
    super({ nullable: false, initial: {}, ...options });
    this.element = element;
  }
  getInitialValue() {
    return {};
  }
}

class SchemaField extends MockDataField {
  constructor(fields, options = {}) {
    super({ nullable: false, ...options });
    this.fields = fields;
  }

  getInitialValue() {
    const out = {};
    for (const [k, field] of Object.entries(this.fields)) {
      out[k] = field.getInitialValue();
    }
    return out;
  }
}

function applySource(schemaFields, target, source = {}) {
  for (const [key, field] of Object.entries(schemaFields)) {
    if (!(key in source) || source[key] === undefined) continue;
    const incoming = source[key];
    if (field instanceof SchemaField && incoming && typeof incoming === "object") {
      applySource(field.fields, target[key], incoming);
    } else if (field instanceof SetField) {
      target[key] = incoming instanceof Set ? new Set(incoming) : new Set(incoming);
    } else {
      target[key] = structuredClone(incoming);
    }
  }
}

class TypeDataModel {
  static LOCALIZATION_PREFIXES = [];

  static defineSchema() {
    return {};
  }

  constructor(data = {}, options = {}) {
    this.parent = options.parent ?? null;
    const schemaFields = this.constructor.defineSchema();
    Object.defineProperty(this, "schema", { value: new SchemaField(schemaFields), enumerable: false });
    const defaults = this.schema.getInitialValue();
    Object.assign(this, defaults);
    applySource(schemaFields, this, data);
    Object.defineProperty(this, "_source", { value: structuredClone(data), enumerable: false });
  }

  prepareBaseData() {}
  prepareDerivedData() {}
}

export function installFoundryMock() {
  if (globalThis.__onlyWarMockInstalled) return globalThis.__onlyWarHooks;

  const hookCallbacks = new Map();
  globalThis.Hooks = {
    once(name, fn) {
      if (!hookCallbacks.has(name)) hookCallbacks.set(name, []);
      hookCallbacks.get(name).push(fn);
    },
    on(name, fn) {
      if (!hookCallbacks.has(name)) hookCallbacks.set(name, []);
      hookCallbacks.get(name).push(fn);
    }
  };

  globalThis.CONST = {
    TOKEN_DISPOSITIONS: { HOSTILE: -1, NEUTRAL: 0, FRIENDLY: 1, SECRET: -2 }
  };

  globalThis.foundry = {
    abstract: { TypeDataModel },
    data: {
      fields: {
        ArrayField,
        BooleanField,
        DocumentIdField,
        DocumentUUIDField,
        HTMLField,
        NumberField,
        SchemaField,
        SetField,
        StringField,
        TypedObjectField
      }
    },
    utils: {
      deepClone: obj => structuredClone(obj)
    }
  };

  globalThis.CONFIG = {
    Actor: { documentClass: null, dataModels: {} },
    Item: { documentClass: null, dataModels: {} },
    ActiveEffect: { documentClass: null, dataModels: {} },
    Combatant: { documentClass: null, dataModels: {} },
    statusEffects: {},
    specialStatusEffects: {}
  };

  const registeredSettings = new Map();
  globalThis.game = {
    settings: {
      register(namespace, key, cfg) {
        registeredSettings.set(`${namespace}.${key}`, cfg);
      },
      get(namespace, key) {
        return registeredSettings.get(`${namespace}.${key}`)?.default;
      }
    }
  };

  globalThis.Actor = class BaseMockActor {
    static documentName = "Actor";
    constructor({ id = "actor00000000001", name = "Test Actor", type, system = {}, items = [] }) {
      this.documentName = "Actor";
      this.id = id;
      this.name = name;
      this.type = type;
      this.prototypeToken = {};
      const itemMap = new Map();
      this.items = {
        get: itemId => itemMap.get(itemId),
        [Symbol.iterator]: () => itemMap.values()
      };
      const ModelCls = CONFIG.Actor.dataModels[type];
      this.system = new ModelCls(system, { parent: this });
      for (const itemSpec of items) {
        const ItemCls = CONFIG.Item.documentClass;
        const embedded = new ItemCls({ ...itemSpec, parent: this });
        itemMap.set(embedded.id, embedded);
      }
      this.prepareData();
    }

    async _preCreate() {
      return true;
    }

    updateSource(patch) {
      Object.assign(this, patch);
    }

    prepareData() {
      this.system.prepareBaseData();
      for (const item of this.items) {
        item.prepareData();
      }
      this.system.prepareDerivedData();
    }

    getRollData() {
      return { ...this.system };
    }
  };

  globalThis.Item = class BaseMockItem {
    static documentName = "Item";
    constructor({ id = `item${Math.random().toString(36).slice(2, 14)}`, name = "Test Item", type, system = {}, parent = null }) {
      this.documentName = "Item";
      this.id = id;
      this.name = name;
      this.type = type;
      this.parent = parent;
      const ModelCls = CONFIG.Item.dataModels[type];
      this.system = new ModelCls(system, { parent: this });
      this.prepareData();
    }

    get actor() {
      return this.parent?.documentName === "Actor" ? this.parent : null;
    }

    prepareData() {
      this.system.prepareBaseData();
      this.system.prepareDerivedData();
    }

    getRollData() {
      return { ...this.system };
    }
  };

  globalThis.ActiveEffect = class BaseMockActiveEffect {
    constructor({ disabled = false, parent = null, system = { changes: [] } } = {}) {
      this.documentName = "ActiveEffect";
      this.disabled = disabled;
      this.parent = parent;
      this.system = system;
    }
    get isSuppressed() {
      return false;
    }
  };

  globalThis.Combatant = class BaseMockCombatant {
    constructor({ actor = null } = {}) {
      this.actor = actor;
    }
    _getInitiativeFormula() {
      return "1d10 + @initiative.totalBonus";
    }
  };

  globalThis.__onlyWarHooks = { hookCallbacks, registeredSettings };
  globalThis.__onlyWarMockInstalled = true;
  return globalThis.__onlyWarHooks;
}
