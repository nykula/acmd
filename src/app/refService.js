const { extendObservable, observable } = require("mobx");

const { autoBind } = require("../lib/autoBind");

class RefService {
  constructor() {
    autoBind(this, RefService.prototype, __filename);
    extendObservable(this, { refs: undefined }, { refs: observable.ref });

    /**
     * @private
     * @type {{ [key: string]: any }}
     */
    this.refs = {};

    /**
     * @private
     * @type {{ [key: string]: ((node: any) => void) }}
     */
    this.setters = {};
  }

  /**
   * @deprecated TODO: Private when app-wide types are stronger.
   * @param {string} key
   */
  get(key) {
    return this.refs[key];
  }

  /** @param {string} key */
  property(key) {
    return {
      get: () => this.get(key),
      set: this.set(key),
    };
  }

  /**
   * @deprecated TODO: Private when app-wide types are stronger.
   * @param {string} key
   */
  set(key) {
    if (!this.setters[key]) {
      this.setters[key] = (node) => {
        this.refs = { ...this.refs, [key]: node };
      };
    }
    return this.setters[key];
  }
}
exports.refService = new RefService();
