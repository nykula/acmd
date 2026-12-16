exports.Class = class Class {};

/** @type {any[]} */
exports.EmptyArray = [];

let description = "";
function setDescription(x) {
  description = x;
}
exports.setDescription = setDescription;

function expect(value) {
  return {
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
    toEqual(equal) {
      if (JSON.stringify(value) != JSON.stringify(equal)) {
        throw new Error("\n" + value + "\n!=\n" + equal);
      }
    },
    toHaveBeenCalled() {
      if (!value.calls.length) {
        throw new Error();
      }
    },
    toHaveBeenCalledWith(...args) {
      for (const call of value.calls) {
        if (JSON.stringify(call.arguments) == JSON.stringify(args)) {
          return;
        }
      }
      throw new Error(
        "\n" +
          JSON.stringify(args) +
          "\nnot in\n" +
          value.calls.map((call) => JSON.stringify(call.arguments)).join("\n"),
      );
    },
    toNotBe(equal) {
      if (value == equal) {
        throw new Error("\n" + value + "\n==\n" + equal);
      }
    },
    toNotExist(value) {
      if (value != undefined) {
        throw new Error("\n" + value + "\n!=\nundefined");
      }
    },
  };
}
expect.createSpy = () => {
  const calls = [];
  let callback;
  let value;
  const fun = (...args) => {
    calls.push({ arguments: args });
    return callback ? callback(...args) : value;
  };
  fun.andCall = (x) => {
    callback = x;
    return fun;
  };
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

  print(title + " STARTED");

  try {
    callback();
  } catch (error) {
    print(title + " ERROR");
    throw error;
  }

  print(title + " SUCCESS");
}
exports.test = test;
