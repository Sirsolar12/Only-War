/**
 * Minimal Foundry VTT v14 runtime mock for Node unit tests of TypeDataModels,
 * Documents, Rolls, Chat Cards, Scene Regions, and ApplicationV2 Sheets.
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

function applyDotUpdate(doc, patch) {
  for (const [dotPath, val] of Object.entries(patch)) {
    const parts = dotPath.split(".");
    let cur = doc;
    let srcCur = doc._source;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const p = parts[i];
      if (cur && typeof cur === "object" && p in cur) cur = cur[p];
      if (srcCur && typeof srcCur === "object") {
        if (!(p in srcCur) || typeof srcCur[p] !== "object" || srcCur[p] === null) srcCur[p] = {};
        srcCur = srcCur[p];
      }
    }
    const leaf = parts.at(-1);
    const unwrapped = val && typeof val === "object" && "__owReplace" in val ? val.__owReplace : val;
    if (cur && typeof cur === "object") cur[leaf] = structuredClone(unwrapped);
    if (srcCur && typeof srcCur === "object") srcCur[leaf] = structuredClone(unwrapped);
  }
  if (typeof doc.prepareData === "function") doc.prepareData();
  if (doc.actor && typeof doc.actor.prepareData === "function") doc.actor.prepareData();
}

class TypeDataModel {
  static LOCALIZATION_PREFIXES = [];

  static defineSchema() {
    return {};
  }

  /** Mirrors `DataModel.migrateData`: run before the source is cleaned. */
  static migrateData(source) {
    return source;
  }

  constructor(data = {}, options = {}) {
    data = this.constructor.migrateData(structuredClone(data ?? {})) ?? data;
    const schemaFields = this.constructor.defineSchema();
    const defaults = new SchemaField(schemaFields).getInitialValue();
    applySource(schemaFields, defaults, data);
    const rawSnapshot = structuredClone(defaults);
    Object.assign(this, defaults);
    this.parent = options.parent ?? null;
    Object.defineProperty(this, "schema", { value: new SchemaField(schemaFields), enumerable: false });
    Object.defineProperty(this, "_source", { value: rawSnapshot, enumerable: false });
  }

  prepareBaseData() {}
  prepareDerivedData() {}
}

class MockDocumentSheetV2 {
  #renderState = 0;

  constructor(options = {}) {
    this.document = options.document ?? null;
    this.isEditable = options.isEditable ?? true;
    this.options = this._initializeApplicationOptions({
      classes: [...(this.constructor.DEFAULT_OPTIONS?.classes ?? [])],
      document: this.document
    });
  }

  // Foundry VTT v14 ApplicationV2 read-only getters (assigning `this.state = ...` throws TypeError in strict ESM!)
  get state() {
    return this.#renderState;
  }

  get rendered() {
    return this.#renderState === 2;
  }

  async render(_options = {}) {
    this.#renderState = 1;
    await this._prepareContext(_options);
    this.#renderState = 2;
    return this;
  }

  async close() {
    this.#renderState = -2;
    return this;
  }

  _initializeApplicationOptions(options) {
    return options;
  }

  _createContextMenu() {}

  async _prepareContext(_options = {}) {
    return {
      document: this.document,
      source: this.document?._source ?? {},
      editable: this.isEditable,
      tabs: {}
    };
  }

  async _preparePartContext(_partId, context, _options = {}) {
    return context;
  }

  async _onDropActor(_event, actor) {
    return actor;
  }
}

class MockActorSheetV2 extends MockDocumentSheetV2 {
  get actor() {
    return this.document;
  }
}

class MockItemSheetV2 extends MockDocumentSheetV2 {
  get item() {
    return this.document;
  }
}

export function installFoundryMock() {
  if (globalThis.__onlyWarMockInstalled) return globalThis.__onlyWarHooks;

  const hookCallbacks = new Map();
  const registeredSettings = new Map();
  const registeredSheets = [];
  const preloadCalls = [];
  const createdMessages = [];
  const uuidRegistry = new Map();
  const queuedRollResults = [];
  const socketListeners = new Map();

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
    TOKEN_DISPOSITIONS: { HOSTILE: -1, NEUTRAL: 0, FRIENDLY: 1, SECRET: -2 },
    REGION_VISIBILITY: { ALWAYS: 2 },
    DOCUMENT_OWNERSHIP_LEVELS: { OWNER: 3 },
    CHAT_MESSAGE_STYLES: { OTHER: 0, OOC: 1, IC: 2, EMOTE: 3 }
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
      },
      operators: {
        _del: { __owDel: true },
        _replace: val => ({ __owReplace: val })
      }
    },
    applications: {
      api: {
        ApplicationV2: MockDocumentSheetV2,
        HandlebarsApplicationMixin: Base => class extends Base {},
        DialogV2: {
          prompt: async () => null,
          confirm: async () => true,
          wait: async () => null
        }
      },
      sheets: {
        ActorSheetV2: MockActorSheetV2,
        ItemSheetV2: MockItemSheetV2
      },
      apps: {
        DocumentSheetConfig: {
          registerSheet(docCls, scope, sheetCls, opts) {
            registeredSheets.push({ docCls, scope, sheetCls, opts });
          }
        }
      },
      handlebars: {
        renderTemplate: async (path, ctx) => `<div class="only-war-mock-tpl" data-tpl="${path}">${JSON.stringify(ctx.title ?? ctx.weaponName ?? ctx.powerName ?? ctx.itemName ?? "")}</div>`,
        loadTemplates: paths => {
          preloadCalls.push(...paths);
          return Promise.resolve(paths);
        }
      },
      ux: {
        TextEditor: {
          implementation: {
            enrichHTML: async html => String(html ?? "")
          }
        }
      }
    },
    utils: {
      deepClone: obj => structuredClone(obj),
      mergeObject: (target, source) => Object.assign({}, target, source),
      randomID: (len = 16) => "x".repeat(len)
    }
  };

  globalThis.CONFIG = {
    Actor: { documentClass: null, dataModels: {} },
    Item: { documentClass: null, dataModels: {} },
    ActiveEffect: { documentClass: null, dataModels: {} },
    Combatant: { documentClass: null, dataModels: {} },
    ChatMessage: { modes: { public: {}, gm: {}, blind: {}, self: {}, ic: {} } },
    statusEffects: {},
    specialStatusEffects: {}
  };

  globalThis.ui = {
    notifications: {
      info: () => {},
      warn: () => {},
      error: () => {}
    }
  };

  globalThis.game = {
    user: {
      id: "userGM0000000001",
      color: "#c59b38",
      isGM: true,
      isActiveGM: true,
      targets: new Set()
    },
    i18n: {
      localize: (key, data) => {
        if (!data) return key;
        return `${key}:${JSON.stringify(data)}`;
      }
    },
    socket: {
      on(channel, fn) {
        socketListeners.set(channel, fn);
      },
      emit(channel, payload) {
        const fn = socketListeners.get(channel);
        if (fn) fn(payload);
      }
    },
    settings: {
      register(namespace, key, cfg) {
        registeredSettings.set(`${namespace}.${key}`, cfg);
      },
      get(namespace, key) {
        if (namespace === "core" && key === "messageMode") return "public";
        return registeredSettings.get(`${namespace}.${key}`)?.default;
      }
    }
  };

  globalThis.Roll = class MockRoll {
    constructor(formula, data = {}) {
      this.formula = formula;
      this.data = data;
      this.total = 0;
    }

    async evaluate() {
      const next = queuedRollResults.length > 0 ? queuedRollResults.shift() : 42;
      if (Array.isArray(next)) {
        this.total = next.reduce((a, b) => a + b, 0);
        this.dice = [{ results: next.map(r => ({ result: r })) }];
      } else {
        this.total = next;
        this.dice = [{ results: [{ result: next }] }];
      }
      return this;
    }

    async toMessage(messageData = {}, options = {}) {
      const msg = {
        id: `msg${createdMessages.length + 1}`,
        rolls: [this],
        flags: messageData.flags ?? {},
        content: messageData.content ?? "",
        speaker: messageData.speaker ?? {},
        messageMode: options.messageMode ?? "public"
      };
      createdMessages.push(msg);
      return msg;
    }
  };

  globalThis.ChatMessage = class MockChatMessage {
    static implementation = MockChatMessage;
    static getSpeaker({ actor } = {}) {
      return { actor: actor?.id ?? null, alias: actor?.name ?? "" };
    }
    static applyMode(data, mode) {
      return { ...data, messageMode: mode };
    }
    static async create(data) {
      const msg = { id: `msg${createdMessages.length + 1}`, ...data };
      createdMessages.push(msg);
      return msg;
    }
  };

  globalThis.fromUuid = async uuid => uuidRegistry.get(uuid) ?? null;

  globalThis.Actor = class BaseMockActor {
    static documentName = "Actor";
    static implementation = null;
    constructor({ id = `actor${Math.random().toString(36).slice(2, 13)}`, name = "Test Actor", type, system = {}, items = [] }) {
      this.documentName = "Actor";
      this.id = id;
      this.uuid = `Actor.${id}`;
      this.name = name;
      this.type = type;
      this.img = "icons/svg/mystery-man.svg";
      this.isOwner = true;
      this.flags = {};
      this.prototypeToken = {};
      this.effects = new Map();
      const itemMap = new Map();
      this.items = {
        get: itemId => itemMap.get(itemId),
        filter: fn => [...itemMap.values()].filter(fn),
        find: fn => [...itemMap.values()].find(fn),
        some: fn => [...itemMap.values()].some(fn),
        map: fn => [...itemMap.values()].map(fn),
        [Symbol.iterator]: () => itemMap.values()
      };
      const ModelCls = CONFIG.Actor.dataModels[type];
      this.system = new ModelCls(system, { parent: this });
      this._source = { name, type, system: structuredClone(this.system._source) };
      for (const itemSpec of items) {
        const ItemCls = CONFIG.Item.documentClass;
        const embedded = new ItemCls({ ...itemSpec, parent: this });
        itemMap.set(embedded.id, embedded);
      }
      this.prepareData();
      uuidRegistry.set(this.uuid, this);
    }

    getFlag(scope, key) {
      return this.flags?.[scope]?.[key];
    }

    async setFlag(scope, key, value) {
      this.flags ??= {};
      this.flags[scope] ??= {};
      this.flags[scope][key] = structuredClone(value);
      return this;
    }

    async _preCreate() {
      return true;
    }

    updateSource(patch) {
      Object.assign(this, patch);
    }

    async update(patch) {
      applyDotUpdate(this, patch);
      return this;
    }

    async createEmbeddedDocuments(embeddedName, dataList) {
      if (embeddedName === "Item") {
        const created = [];
        for (const spec of dataList) {
          const ItemCls = CONFIG.Item.documentClass;
          const embedded = new ItemCls({ ...spec, parent: this });
          created.push(embedded);
        }
        return created;
      }
      return [];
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
    static implementation = null;
    constructor({ id = `item${Math.random().toString(36).slice(2, 14)}`, name = "Test Item", type, system = {}, parent = null }) {
      this.documentName = "Item";
      this.id = id;
      this.uuid = parent ? `${parent.uuid}.Item.${id}` : `Item.${id}`;
      this.name = name;
      this.type = type;
      this.img = "icons/svg/item-bag.svg";
      this.isOwner = true;
      this.parent = parent;
      this.effects = new Map();
      const ModelCls = CONFIG.Item.dataModels[type];
      this.system = new ModelCls(system, { parent: this });
      this._source = { name, type, system: structuredClone(this.system._source) };
      this.prepareData();
      uuidRegistry.set(this.uuid, this);
    }

    get actor() {
      return this.parent?.documentName === "Actor" ? this.parent : null;
    }

    async update(patch) {
      applyDotUpdate(this, patch);
      return this;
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
    static implementation = BaseMockActiveEffect;
    constructor({ id = "eff1", name = "Effect", disabled = false, parent = null, system = { changes: [] } } = {}) {
      this.documentName = "ActiveEffect";
      this.id = id;
      this.name = name;
      this.disabled = disabled;
      this.parent = parent;
      this.system = system;
    }
    get isSuppressed() {
      return false;
    }
    static async create(data, { parent } = {}) {
      return new BaseMockActiveEffect({ ...data, parent });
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

  globalThis.__onlyWarHooks = {
    hookCallbacks,
    registeredSettings,
    registeredSheets,
    preloadCalls,
    createdMessages,
    uuidRegistry,
    queuedRollResults,
    queueRolls(...nums) {
      queuedRollResults.push(...nums);
    }
  };
  globalThis.__onlyWarMockInstalled = true;
  return globalThis.__onlyWarHooks;
}
