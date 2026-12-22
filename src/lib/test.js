exports.Class = class Class {};

/** @type {any[]} */
exports.EmptyArray = [];

let description = "";
/** @param {string} x */
function setDescription(x) {
  description = x;
}
exports.setDescription = setDescription;

/**
 * @template T
 * @param {T} value
 */
function expect(value) {
  const calls = /** @type {{ arguments: any[] }[]}/ */ (
    /** @type {any} */ (value || { calls: [] }).calls
  );
  return {
    /** @param {T} equal */
    toBe(equal) {
      if (value != equal) {
        throw new Error("\n" + value + "\n!=\n" + equal);
      }
    },
    toBeTruthy() {
      if (!value) {
        throw new Error();
      }
    },
    /** @param {T} equal */
    toEqual(equal) {
      if (JSON.stringify(value) != JSON.stringify(equal)) {
        throw new Error("\n" + value + "\n!=\n" + equal);
      }
    },
    toHaveBeenCalled() {
      if (!calls.length) {
        throw new Error();
      }
    },
    /** @param {number} count */
    toHaveBeenCalledTimes(count) {
      if (calls.length != count) {
        throw new Error(`${calls.length} != ${count}`);
      }
    },
    /** @param {any[]} args */
    toHaveBeenCalledWith(...args) {
      for (const call of calls) {
        if (JSON.stringify(call.arguments) == JSON.stringify(args)) {
          return;
        }
      }
      throw new Error(
        "\n" +
          JSON.stringify(args) +
          "\nnot in\n" +
          calls.map((call) => JSON.stringify(call.arguments)).join("\n"),
      );
    },
    /** @param {any} equal */
    toNotBe(equal) {
      if (value == equal) {
        throw new Error("\n" + value + "\n==\n" + equal);
      }
    },
    toNotExist() {
      if (value != undefined) {
        throw new Error("\n" + value + "\n!=\nundefined");
      }
    },
  };
}
expect.createSpy = () => {
  /** @type {{ arguments: any[] }[]} */
  const calls = [];
  /** @type {(...args: any[]) => any} */
  let callback;
  /** @type {any} */
  let value;
  /** @param {any[]} args */
  const fun = (...args) => {
    calls.push({ arguments: args });
    return callback ? callback(...args) : value;
  };
  /** @param {(...args: any[]) => any} x */
  fun.andCall = (x) => {
    callback = x;
    return fun;
  };
  /** @param {any} x */
  fun.andReturn = (x) => {
    value = x;
    return fun;
  };
  fun.calls = calls;
  return fun;
};
exports.expect = expect;

/**
 * @param {string} title
 * @param {() => void} callback
 */
function test(title, callback) {
  if (description) {
    title = description ? `${description}: ${title}` : title;
  }

  console.error(title + " STARTED");

  try {
    callback();
  } catch (error) {
    console.error(title + " ERROR");
    throw error;
  }

  console.error(title + " SUCCESS");
}
exports.test = test;
