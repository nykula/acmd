/** @type {{ [location: string]: number }} */
const perf = {};

let throttle = Date.now();
/**
 * @param {any} self
 * @param {any} prototype
 * @param {string} filename
 */
function autoBind(self, prototype, filename) {
  for (const key of Object.getOwnPropertyNames(prototype)) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, key);

    if (descriptor && descriptor.get) {
      // MobX.
      continue;
    }

    const val = prototype[key];

    if (key !== "constructor" && typeof val === "function") {
      self[key] = val.bind(self);

      if (process.env["NODE_ENV"] === "development") {
        const bound = self[key];

        self[key] = function () {
          const args = Array.prototype.slice.call(arguments);
          const match = /([^/]*).js$/.exec(filename) || ["", filename];
          const perfKey = `${match[1]}.${key}`;

          const start = Date.now();
          const result = bound.apply(self, args);
          perf[perfKey] = (perf[perfKey] || 0) + Date.now() - start;

          reportPerf();

          return result;
        };
      }
    }
  }
}

function reportPerf() {
  const now = Date.now();
  if (now - throttle > 10000) {
    console.error(
      JSON.stringify(
        Object.keys(perf)
          .map((location) => ({ location, time: perf[location] || 0 }))
          .sort((a, b) => b.time - a.time)
          .slice(0, 10),
      ),
    );
    throttle = now;
  }
}
exports.autoBind = autoBind;
